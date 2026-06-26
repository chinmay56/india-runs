# TalentLens AI — System Workflow

## Overview

TalentLens AI ranks candidates against a Job Description using an evidence-first pipeline. Instead of keyword matching, it mimics how an experienced recruiter evaluates profiles — rewarding what candidates have actually built, penalising red flags, and explaining every decision.

---

## Full Pipeline

```
candidates.jsonl
      ↓
 Data Loader          parse nested JSON → flat CandidateRecord
      ↓
Feature Extractor     profile + career + behavioral + domain flags
      ↓
Evidence Engine       scan career text → EvidenceBundle (never skill tags)
      ↓
 ┌────┴────┐
Reward   Penalty      +/- points backed by evidence
Engine   Engine
 └────┬────┘
      ↓
Behavior Score        recruiter signals → 0-100
      ↓
Embedding Engine      all-MiniLM-L6-v2, cosine sim vs JD → 0-100
      ↓
Consistency Detector  timeline / inflation / contradiction checks → 0-100
      ↓
Confidence Engine     evidence + consistency + behavior + semantic → 0-100%
      ↓
 Ranking Engine       weighted composite → penalties → normalise 0-100
      ↓
Explanation Engine    strengths / weaknesses / recommendation / summary
      ↓
  PostgreSQL DB       persisted ranking_results table
      ↓
REST API + Frontend   dashboard, rankings, candidate detail, analytics
      ↓
 submission.csv       Top 100: candidate_id, rank, score
```

---

## Data Loader — Schema Mapping

The dataset uses a nested JSON structure. `data_loader.py` flattens it:

| Dataset field | Mapped to |
|---|---|
| `profile.headline` | `headline` |
| `profile.summary` | `summary` |
| `profile.years_of_experience` | `years_experience` |
| `profile.current_title` | `current_title` |
| `redrob_signals.open_to_work_flag` | `open_to_work` |
| `redrob_signals.profile_completeness_score / 100` | `profile_completeness` |
| `redrob_signals.recruiter_response_rate` | `recruiter_response_rate` |
| `redrob_signals.interview_completion_rate` | `interview_completion_rate` |
| `redrob_signals.github_activity_score / 100` | `github_activity_score` |
| `redrob_signals.saved_by_recruiters_30d` | `saved_by_recruiters` |
| `redrob_signals.notice_period_days` | `notice_period` |
| `redrob_signals.willing_to_relocate` | `relocation_preference` |
| `skills[].name` | `skills` (list of names) |
| `career_history` | `career_history` (kept as-is) |

---

## Scoring Weights

All configurable in `backend/app/config/`:

### `scoring_weights.json` — final composite
| Component | Weight |
|---|---|
| Career Score | 35% |
| Reward Score | 20% |
| Behavior Score | 15% |
| Semantic Score | 15% |
| Skill Score | 10% |
| Logistics Score | 5% |

### `reward_weights.json`
| Reward | Points |
|---|---|
| Retrieval Experience | +20 |
| Ranking / Recommendation / Production ML | +15 each |
| Product Company / Embeddings / Python | +10 each |
| Open To Work / High Response / High Completion | +5 each |

### `penalty_weights.json`
| Penalty | Points |
|---|---|
| Consulting-only / Career Mismatch / Profile Inconsistency | −20 each |
| Inactive / Skill-Career Contradiction | −15 each |
| Long Notice Period | −10 |

---

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/load-data` | Load `.jsonl` into memory |
| POST | `/upload-jd` | Parse JD text → structured signals |
| POST | `/rank` | Run full pipeline → save to DB |
| GET | `/candidate/{id}` | Full scores + evidence + explanation |
| GET | `/top-candidates?limit=N` | Top N from DB |
| GET | `/analytics` | Aggregated stats |
| GET | `/health` | Status check |

---

## Database

**PostgreSQL 18** @ `localhost:5432/talentlens`

Table: `ranking_results`
- Primary key: `candidate_id`
- Stores all scores, rewards (JSON), penalties (JSON), strengths (JSON), weaknesses (JSON), recommendation, summary
- Upserted on every `/rank` call
- Read by `/top-candidates`, `/candidate/{id}`, `/analytics`

Candidate features are **in-memory** — reload after restart:
```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:8000/load-data" `
  -ContentType "application/json" `
  -Body '{"path": "../India_runs_data_and_ai_challenge/candidates.jsonl"}'
```

---

## Running the System

```powershell
# Terminal 1 — Backend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
uvicorn app.main:app --reload

# Terminal 2 — Frontend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\frontend"
npm run dev
```

Open **http://localhost:3000/upload**

1. Click **Load** (path pre-filled with `candidates.jsonl`)
2. Paste job description from `job_description.docx`
3. Click **Parse JD** → review extracted signals
4. Click **Run Ranking** → redirects to rankings

---

## Validate & Submit

```powershell
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\India_runs_data_and_ai_challenge"
python validate_submission.py --submission ..\backend\data\submissions\submission.csv
```
