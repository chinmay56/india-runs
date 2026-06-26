# TalentLens AI — Codebase Audit Report

**Date:** 2026-06-24  
**Auditor:** Kiro AI  
**Scope:** Full backend + frontend codebase review

---

## 1. Critical Issues

### 1.1 Penalty Application is Broken (HIGH)
**File:** `backend/app/services/ranker.py`, lines ~115–120

The penalty is applied raw (already a negative integer in config, e.g. -20) but is added directly to the composite score that ranges 0–100. The `_MAX_PENALTY = 100` cap means a candidate with `career_mismatch (-20) + profile_inconsistency (-20) + skill_career_contradiction (-15) = -55 pts` can have their final score reduced by 55 points. While mathematically correct, the scaling is inconsistent: reward points are renormalised through `_MAX_REWARD = 110`, but penalties are **not renormalised** — they are applied directly in the 0–100 composite space. This means penalties have disproportionate impact.

**Fix:** Either renormalise penalties through `_MAX_PENALTY` before application, or document clearly that penalties are in the same 0–100 space. Current behaviour likely over-penalises edge cases.

---

### 1.2 Double Penalty Risk: career_mismatch + skill_career_contradiction
**File:** `backend/app/services/penalty_engine.py`

Both `career_mismatch` (-20) and `skill_career_contradiction` (-15) fire on essentially the same condition: no relevant domain evidence in career text. A candidate without ML/search experience in their descriptions will absorb -35 points from two penalties for one root cause. This creates a cliff effect in scoring.

**Fix:** Make `skill_career_contradiction` conditional on `career_mismatch` NOT firing, or reduce weight of one.

---

### 1.3 Reward Score Normalisation: _MAX_REWARD is Hardcoded
**File:** `backend/app/services/ranker.py`, line ~110

```python
_MAX_REWARD = 110
```

The actual max from `reward_weights.json` is 110 (20+15+15+15+10+10+10+5+5+5 = 110). This is correctly calculated but is **not derived from the config** — it will silently be wrong if reward weights change.

**Fix:** Derive `_MAX_REWARD` dynamically: `_MAX_REWARD = sum(weights.values())` in `ranker.py`.

---

### 1.4 behavior_score github_activity_score Scaling Assumption
**File:** `backend/app/services/behavior_score.py`

```python
"github_activity_score": features.github_activity_score,  # assumed 0-1
```

The schema shows `github_activity_score: 9.2` (sample data in CHAT_CONTEXT.md), meaning it's a 0–10 scale, not 0–1. Using it raw inflates behavior scores by 10× for this signal.

**Fix:** Normalise: `features.github_activity_score / 10.0` before passing to the weights.

---

### 1.5 Submission CSV Does Not Match Spec
**File:** `backend/app/services/submission_generator.py`

Output columns: `candidate_id, rank, score`

The `validate_submission.py` in the challenge directory may require different column names or ordering. The submission spec (`submission_spec.docx`) needs verification.

---

## 2. Ranking Weaknesses

### 2.1 Career Score Caps at 15 Years Experience
```python
exp_score = min(features.years_experience / 15, 1.0) * 60
```
A candidate with 8 years gets 32/60 for experience. A candidate with 20 years gets the same as one with 15 years (60/60). This is acceptable but creates a plateau — senior candidates aren't differentiated.

### 2.2 Skill Score Uses Substring Matching
```python
matched = sum(1 for s in jd_skills if s in candidate_skills)
```
`candidate_skills` is a joined string. The string `"machine learning"` will match `"machine learning engineer"`. However, `"python"` will also match `"cpython"` — false positives from substring collisions.

**Fix:** Match on word boundaries or check against individual skill tokens.

### 2.3 Location Match Logic Not Visible
`features.location_match` is used in logistics score but it's not clear where it's computed in `feature_extractor.py` or `data_loader.py`. If it defaults to `False` for all candidates (because JD location isn't passed to the extractor), logistics scores will be systematically low.

### 2.4 No Weight for Evidence Depth
Two candidates can both have `retrieval_experience = True`, but one has 1 evidence item and the other has 8. The reward engine grants the same reward regardless. A depth bonus for multiple evidence items would improve discrimination.

### 2.5 Tiebreaker Only Uses Confidence
```python
results.sort(key=lambda r: (r.final_score, r.confidence_score), reverse=True)
```
With many candidates at similar scores, this is fine. But for judges, adding `career_score` as a third tiebreaker would more reliably surface the most experienced candidates at equal final scores.

---

## 3. Performance Risks

### 3.1 Embedding Computed Per Candidate at Ranking Time
`compute_semantic_score()` calls `embed([candidate_text])[0]` for every candidate during ranking. On 100k candidates this is the dominant bottleneck (each embedding call ~1–5ms on CPU = 2–8 minutes for full dataset).

The `build_candidate_embeddings.py` script exists but is **not integrated into the ranking pipeline**. If pre-computed embeddings exist, they are not loaded in `rank_candidates()`.

**Risk:** Full dataset ranking will time out or be too slow for a live demo.

### 3.2 Data Loading: 487MB JSONL File
The `load_candidates()` function loads the entire file into memory. On a demo machine with limited RAM, this could OOM or take 30–60 seconds.

### 3.3 No Caching in API Layer
Every call to `GET /analytics` and `GET /top-candidates` hits the database. For demo purposes, a simple in-memory cache on the controller layer would make the frontend feel instant.

### 3.4 SQLite vs PostgreSQL
`CHAT_CONTEXT.md` says PostgreSQL, but `talentlens.db` (SQLite file) exists in `backend/`. The `main.py` initialises via `init_db()`. It's unclear which is actually active without checking `database.py`.

---

## 4. Frontend Improvements

### 4.1 No Loading State on Ranking Page After Filtering
When the user filters by recommendation type, the table re-renders immediately with no feedback. If the result count drops to 0, the "No results found" message appears but there's no indication of why.

### 4.2 Candidate ID-Only Display
The ranking table shows only `candidate_id` (e.g., `CAND_0000001`). Judges reviewing the demo see no human-readable information (title, company, years of experience) without clicking through. This is a missed UX opportunity.

### 4.3 Analytics Page Missing Score Distribution Chart Label
The analytics page renders Recharts components but the score distribution uses generic bucket labels (`0-20`, `20-40`, etc.) with no explanation of what's "good" vs "bad".

### 4.4 No "Compare" Feature (Identified in Task 5)
Judges will want to see why Candidate A outranks Candidate B. This is the most common recruiter scenario and is entirely missing.

### 4.5 No Direct Link to /top-candidate Demo Page
The dashboard/navigation doesn't include a link to a dedicated "Top Candidate" spotlight, which is the most compelling demo entry point for judges.

### 4.6 Evidence count shown but evidence items not listed
`candidate_id` detail page shows `evidence_count` but doesn't display the actual evidence items (what text was found, where). This is a missed explainability opportunity for judges.

---

## 5. Submission Risks

### 5.1 submission.csv Not Pre-generated
`submission.csv` is only created after a full ranking run. If the ranking hasn't been run on the full dataset before submission, the file will be empty or missing.

**Mitigation:** Run ranking on full dataset before deadline; verify file exists and has 100 rows.

### 5.2 validate_submission.py Not Run
The challenge provides a `validate_submission.py`. There is no evidence it has been run against the generated `submission.csv`. It may enforce column names, value ranges, or ordering that differ from current implementation.

### 5.3 submission_metadata_template.yaml Not Filled
`India_runs_data_and_ai_challenge/submission_metadata_template.yaml` exists but has not been filled with team info, model description, etc.

### 5.4 No Error Handling on /rank for Empty JD
If a judge POSTs `/rank` with a minimal JD (`must_have: []`, `preferred: []`), `_skill_score()` returns 50.0 for every candidate — flattening skill score discrimination entirely.

---

## 6. Judge Presentation Improvements

### 6.1 Add "Why Ranked #1" Page
A dedicated page showing the top candidate with full breakdown, comparison to #2, and narrative explanation is the single highest-impact demo addition.

### 6.2 Add Recruiter Decision Card
A compact card showing `Recommendation | Confidence | Strengths | Risks | Hiring Readiness` per candidate. Judges are recruiters — this is their language.

### 6.3 Explanation Narratives Are Mechanical
Current summaries: *"Candidate scored 72.3/100 (strong) with 65.4% confidence. Key strengths include retrieval experience..."*

These are factual but lack narrative reasoning. Upgrading to include "Why Ranked" (causal chain), a structured Strengths/Risks list, and a Confidence Reasoning paragraph would be far more compelling.

### 6.4 Add Comparison View (/compare)
Judges will ask "why is #3 ranked above #7?" A side-by-side comparison view with explicit reasoning ("Candidate A outranks B because: higher career score (+18), 3 more evidence items, no penalties vs 2 penalties") directly addresses this question.

### 6.5 Demo Flow Is Not Documented
There is no documented demo script. Judges should see: Upload JD → Load Data → Run Ranking → View Top Candidate → Compare Two Candidates → View Analytics. A clear demo path prevents wasted time during the live presentation.

---

## Summary

| Category | Issues Found | Critical | Medium | Low |
|---|---|---|---|---|
| Ranking Logic | 5 | 2 | 2 | 1 |
| Penalty/Reward | 2 | 1 | 1 | 0 |
| Performance | 4 | 1 | 2 | 1 |
| Frontend UX | 6 | 0 | 3 | 3 |
| Submission | 4 | 2 | 1 | 1 |
| Presentation | 5 | 0 | 3 | 2 |

**Top 3 actions before submission:**
1. Fix `github_activity_score` scaling bug (behavior score is inflated by ~10×)
2. Run official `validate_submission.py` and fix any column/format issues
3. Fill `submission_metadata_template.yaml`
