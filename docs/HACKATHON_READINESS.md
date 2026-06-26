# TalentLens AI — Hackathon Readiness

**Date:** 2026-06-24  
**Challenge:** India Runs Data & AI Challenge  
**Status:** 🟡 READY WITH PENDING ITEMS

---

## 1. What Is Completed

### Core Pipeline ✅
- [x] FastAPI backend with full REST API
- [x] Next.js 15 frontend
- [x] JSONL data loader (handles 487MB dataset)
- [x] Feature extraction from candidate profiles
- [x] Evidence engine (career-text-only evidence, no keyword tag shortcuts)
- [x] Reward engine (10 reward signals, evidence-backed)
- [x] Penalty engine (6 penalty signals)
- [x] Behavior intelligence score (7 signal types)
- [x] Consistency detector (5 check types including timeline overlaps)
- [x] Confidence engine (multi-signal confidence score)
- [x] Semantic similarity via `all-MiniLM-L6-v2` (CPU-only)
- [x] Weighted composite scoring formula
- [x] Explanation engine (strengths, risks, recommendation, why_ranked, confidence_reasoning)
- [x] PostgreSQL persistence (rankings survive restarts)
- [x] Submission CSV generator

### Frontend ✅
- [x] Dashboard with live stats
- [x] Upload JD wizard (3-step)
- [x] Rankings table (filterable, sortable)
- [x] Candidate detail page (full score breakdown, rewards, penalties, strengths, weaknesses)
- [x] Analytics page (score distribution, recommendation breakdown)
- [x] **Top Candidate page** (`/top-candidate`) — NEW
- [x] **Candidate Compare page** (`/compare`) — NEW
- [x] **RecruiterCard component** — NEW

### Demo Features ✅
- [x] `/compare?a=CAND_X&b=CAND_Y` — side-by-side comparison with explanation
- [x] `/top-candidate` — spotlight on rank #1 with vs-rank-2 breakdown
- [x] Why Ranked narrative in explanation engine
- [x] Confidence Reasoning narrative

### Documentation ✅
- [x] AUDIT_REPORT.md
- [x] SCORING_RECOMMENDATIONS.md
- [x] PERFORMANCE_REPORT.md
- [x] VALIDATION_REPORT.md (template; re-run after ranking)
- [x] submission_validator.py
- [x] top100_audit.py

---

## 2. What Remains

### Critical (must do before submission)
- [ ] **Fix `github_activity_score` bug** — divide by 10 in `behavior_score.py`
- [ ] **Apply recommended scoring weights** — update `scoring_weights.json`
- [ ] **Fix double-penalty** — `skill_career_contradiction` when `career_mismatch` also fires
- [ ] **Run full ranking** on `candidates.jsonl` (or precompute embeddings first)
- [ ] **Run official `validate_submission.py`** against generated `submission.csv`
- [ ] **Fill `submission_metadata_template.yaml`** with team name, model description, approach

### Should Do
- [ ] Precompute embeddings: `python scripts/build_embeddings.py` (saves ~5–15 min on demo)
- [ ] Wire embedding cache into `ranker.py` (see PERFORMANCE_REPORT.md)
- [ ] Run `python scripts/submission_validator.py` and fix any issues
- [ ] Run `python scripts/top100_audit.py` to generate TOP100_AUDIT.md
- [ ] DB schema migration for new `why_ranked`/`confidence_reasoning` columns (restart backend clears + re-runs ranking)

### Nice to Have
- [ ] Add `why_ranked` and `confidence_reasoning` display to candidate detail page
- [ ] Pre-fill compare page with top 2 candidates for demo convenience

---

## 3. Technical Strengths

1. **Evidence-based ranking** — rewards are only granted when career text contains matching keywords. No inflation from skill tags.
2. **Multi-signal confidence** — every ranking decision comes with a calibrated confidence score, not just a rank.
3. **Explainability-first** — every candidate gets a "Why Ranked" narrative, strengths list, risks list, and confidence reasoning.
4. **Penalty transparency** — judges can see exactly which flags reduced a candidate's score and why.
5. **Production-grade stack** — FastAPI + Next.js + PostgreSQL + sentence-transformers. Real tech, not notebook demos.
6. **Consistency detection** — timeline overlaps, experience inflation, skill-career contradictions all detected automatically.
7. **CPU-only, no cloud deps** — runs entirely locally, no API keys, no rate limits.

---

## 4. Innovation Points

| Innovation | Description |
|---|---|
| Career Evidence Engine | Extracts ranked evidence from free-text career history — not keyword lists |
| Reward/Penalty Transparency | Every score adjustment comes with a human-readable evidence string |
| Confidence Scoring | Quantified confidence tells judges when to trust the AI vs manually review |
| Consistency Detection | Flags impossible timelines, experience inflation, skill-career contradictions |
| JD-Semantic Alignment | Cosine similarity to JD text via dense embeddings — not keyword overlap |
| Behavioral Intelligence | Combines 7 recruiter engagement signals into a composite behavior score |

---

## 5. Judge Talking Points

**Opening:**
> "TalentLens doesn't keyword-match. It reads career history the way a recruiter does — looking for evidence of what you've actually built, not what you say you know."

**On Evidence Engine:**
> "Every reward point is backed by a text excerpt from the candidate's actual job description. You can see exactly what we found and where."

**On Confidence:**
> "We don't just give you a rank — we tell you how confident we are. A candidate with 2 evidence items at rank #15 gets a different confidence score than a rank #15 with 12 evidence items."

**On Penalties:**
> "If someone claims ML expertise in their skills list but their career descriptions mention none of it, we flag that contradiction. The system rewards honesty."

**On Comparison:**
> "Judges can ask 'why is #3 ranked above #7?' and get a specific answer: better career score by 18 points, 5 more evidence items, and no penalties vs 2 penalties."

---

## 6. Demo Flow (Live)

```
Step 1: Open http://localhost:3000/upload
        → Paste JD text → Parse → Review extracted signals

Step 2: Upload JD → Trigger ranking
        → Show "Ranking 1000 candidates..." progress

Step 3: Navigate to /top-candidate
        → Show rank #1 breakdown
        → Show "Why Ranked #1" narrative
        → Show rewards with evidence excerpts

Step 4: Navigate to /compare
        → Enter CAND_0000001 vs CAND_0000005
        → Show score comparison table
        → Show "Winner: X because: ..."

Step 5: Navigate to /ranking
        → Filter by "Strongly Recommend"
        → Sort by confidence

Step 6: Navigate to /analytics
        → Show score distribution
        → Show recommendation breakdown

Step 7: Navigate to /candidates/{top_id}
        → Show full detail: evidence count, consistency flags, summary
```

**Demo time estimate: ~5 minutes**

---

## 7. Risks Before Submission

| Risk | Severity | Mitigation |
|---|---|---|
| submission.csv not generated | CRITICAL | Run POST /rank on full dataset before deadline |
| Official validator fails (column mismatch) | CRITICAL | Run validate_submission.py and fix |
| github_activity_score bug inflates scores | HIGH | Fix /10 normalisation in behavior_score.py |
| metadata YAML not filled | HIGH | Fill before submission |
| Backend not running during demo | MEDIUM | Test startup sequence; have sample data path ready |
| Full dataset ranking too slow for live demo | MEDIUM | Use precomputed embeddings or sample dataset |
| PostgreSQL not running | MEDIUM | Backend falls back? No — test DB connection before demo |
| Double penalty hurts good candidates | LOW | Apply fix from SCORING_RECOMMENDATIONS.md |

---

## Quick Start (Demo Ready)

```powershell
# 1. Start backend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
uvicorn app.main:app --reload

# 2. Start frontend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\frontend"
npm run dev

# 3. Load sample data
curl -X POST http://localhost:8000/load-data -H "Content-Type: application/json" -d "{\"path\": \"../India_runs_data_and_ai_challenge/sample_candidates.json\"}"

# 4. Open browser
# http://localhost:3000/upload
```
