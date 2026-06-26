# TalentLens AI — Scoring Recommendations

**Date:** 2026-06-24  
**Based on:** AUDIT_REPORT.md findings + scoring formula analysis

---

## Current Weight Distribution

| Component | Current Weight | Current Max Points |
|---|---|---|
| Career Score | 35% | 100 |
| Reward Score | 20% | 100 (normalised) |
| Behavior Score | 15% | 100 |
| Semantic Score | 15% | 100 |
| Skill Score | 10% | 100 |
| Logistics Score | 5% | 100 |
| **Total** | **100%** | **100** |

Penalties applied after: range -100 to 0 (raw pts added to composite).

---

## Recommendations

### REC-1: Increase Semantic Score — 15% → 20%

**Rationale:**  
The semantic score (via `all-MiniLM-L6-v2` cosine similarity) is the most JD-specific signal in the system. It directly measures how well a candidate's profile language aligns with the target role description. At 15%, it has the same weight as behavior score — but behavior signals (recruiter response rate, open-to-work flag) are generic signals applicable to any job, not specific to this JD.

For a retrieval/ranking/recommendation systems role, a candidate who discusses "semantic search", "LTR", and "RAG" in their career text will score high on semantic similarity even if the keyword patterns miss some signals. This is a complementary signal to evidence-based career scoring.

**Expected Impact:**  
Candidates whose career text is semantically relevant to ML/search engineering will move up. Generic software engineers with impressive behavioral signals but unrelated experience will move down. This improves ranking quality for the specific JD.

**Offset:** Reduce Logistics Score from 5% → 0%. Logistics (notice period, relocation) is valuable operationally but has minimal bearing on candidate quality ranking for a hackathon evaluation. The signal is already partially captured by penalties (`long_notice_period = -10`).

---

### REC-2: Reduce Career Score — 35% → 30%

**Rationale:**  
Career score is computed as:
```
exp_score  = min(years / 15, 1.0) * 60   # up to 60 pts
domain_score = (domain_flags_true / 6) * 40  # up to 40 pts
```
The 60-point experience component rewards tenure heavily. A candidate with 15 years of irrelevant experience (e.g., Java enterprise development) can score 60 on experience alone, outweighing a 5-year ML engineer with 5 domain flags (33 exp + 33 domain = 66 career score vs 60 + 0 = 60).

Additionally, domain_flags are derived from career **text** keywords — which is already captured more precisely by the evidence engine (which feeds reward_score). There is redundancy between career_score's domain flags and reward_score's evidence-backed signals.

**Expected Impact:**  
Marginal redistribution — better ML practitioners with fewer total years will move up relative to senior generalists. Reduces redundancy with reward_score domain signals.

**Offset:** Combine with REC-1 redistribution.

---

### REC-3: Increase Reward Score — 20% → 25%

**Rationale:**  
The reward engine is the most rigorous component: it requires career-text evidence for every claim. A reward is only granted if a keyword pattern matches in actual job descriptions, not skill tags. This makes reward_score the highest-integrity signal in the system.

At 20%, it has equal weight to behavior score (which includes generic signals like `open_to_work`). Given the JD targets retrieval/ranking/recommendation systems expertise, evidence-backed rewards (`retrieval_experience: 20pts`, `ranking_experience: 15pts`, `production_ml_experience: 15pts`) should carry more weight.

**Expected Impact:**  
Candidates with genuine, verifiable domain experience rise. Candidates who inflate skills without career backing fall. This is the core differentiation of TalentLens vs keyword-matching systems.

---

### REC-4: Skill Score — Keep at 10% but Fix Matching Logic

**Current Issue:**  
Skill score uses substring matching on a joined string — `"python" in "cpython sklearn"` returns true, which is a false positive. The signal is still directionally useful.

**Recommendation:**  
Keep weight at 10% but fix the matching to word-boundary checking:
```python
import re
matched = sum(1 for s in jd_skills if re.search(rf"\b{re.escape(s)}\b", candidate_skills))
```

**Expected Impact:**  
Small correction — reduces false positives for short skill names. Net effect is likely to slightly lower scores for candidates who currently benefit from substring collisions, improving accuracy.

---

### REC-5: Penalty Rebalancing

**Current penalties:**
| Penalty | Points |
|---|---|
| career_mismatch | -20 |
| consulting_only_career | -20 |
| profile_inconsistency | -20 |
| skill_career_contradiction | -15 |
| inactive_candidate | -15 |
| long_notice_period | -10 |

**Issue:** `career_mismatch` and `skill_career_contradiction` double-fire on the same condition (no domain evidence in career text). Combined = -35 points, which is a severe cliff.

**Recommendation:**  
Reduce `skill_career_contradiction` to -5 when `career_mismatch` is also active. Implement in `penalty_engine.py`:
```python
# If career_mismatch already fired, skill_career_contradiction is redundant
if "career_mismatch" not in [p.name for p in penalties]:
    _add("skill_career_contradiction", ...)
else:
    # Lighter version — candidate already penalised for the root cause
    if bool(claimed_domain_skills):
        penalties.append(PenaltyItem("skill_career_contradiction", -5, ...))
```

**Expected Impact:**  
Reduces maximum double-penalty from -35 to -25. Prevents good candidates with unrelated careers but honest skill listings from being over-penalised.

---

## Recommended Final Weights

| Component | Old Weight | New Weight | Change |
|---|---|---|---|
| Career Score | 35% | 30% | -5% |
| Reward Score | 20% | 25% | +5% |
| Behavior Score | 15% | 15% | — |
| Semantic Score | 15% | 20% | +5% |
| Skill Score | 10% | 10% | — |
| Logistics Score | 5% | 0% | -5% |

**Updated `scoring_weights.json`:**
```json
{
  "career_score":    0.30,
  "reward_score":    0.25,
  "behavior_score":  0.15,
  "semantic_score":  0.20,
  "skill_score":     0.10,
  "logistics_score": 0.00
}
```

---

## Expected Ranking Impact

| Candidate Type | Current Rank Effect | After Change |
|---|---|---|
| Senior ML engineer, strong domain career text | Top 10 | Top 10 (slight boost from reward) |
| Junior ML engineer, high semantic match | Mid-ranked | Moves up (semantic +5%) |
| Senior Java dev, 15yr experience | Inflated by career score | Moves down (-5% career) |
| Strong behavioral signals, unrelated career | Inflated | Moves down (logistics removed) |
| Verifiable retrieval/ranking experience | Slightly undervalued | Moves up (reward +5%) |

---

## Priority

1. **Fix github_activity_score bug first** (critical, 10× inflation in behavior score)
2. **Apply recommended weights** (moderate improvement)
3. **Fix double-penalty** (quality improvement for edge cases)
4. **Fix skill substring matching** (minor accuracy improvement)
