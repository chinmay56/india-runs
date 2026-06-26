# TalentLens AI — Build Progress

## Status: Fully Built & Running ✅

Backend live at `http://localhost:8000`
Frontend live at `http://localhost:3000`
Database: PostgreSQL 18 @ `localhost:5432/talentlens`

---

## Phase 1 — Foundation ✅

### Folder Structure
```
talentlens-ai/
├── backend/app/        api, controllers, services, models, schemas, config, utils
├── backend/data/       raw, processed, embeddings, submissions
├── backend/scripts/
├── frontend/src/       app (5 pages), components, hooks, services, types, lib
├── docs/
└── requirements.txt
```

### `services/data_loader.py` — updated to match actual dataset schema
- Handles `.jsonl` (one JSON per line), `.json`, `.csv`
- Maps nested structure: `profile{}` → flat fields, `redrob_signals{}` → behavioral/logistics
- Field mappings: `open_to_work_flag` → `open_to_work`, `saved_by_recruiters_30d` → `saved_by_recruiters`, `profile_completeness_score / 100` → `profile_completeness`
- `github_activity_score` and `offer_acceptance_rate` -1 values treated as 0

### `services/feature_extractor.py`
- Maps `CandidateRecord` → `CandidateFeatures` dataclass
- Derives 8 domain experience flags by scanning career text (not skill tags)
- Detects product vs consulting company background

### `config/`
- `reward_weights.json`, `penalty_weights.json`, `scoring_weights.json` — all scoring configurable

### `requirements.txt`
FastAPI, uvicorn, pydantic, pandas, numpy, sentence-transformers, faiss-cpu, sqlalchemy, psycopg2-binary

---

## Phase 2 — Scoring Engines ✅

### `services/evidence_engine.py`
- Scans career history text only — never raw skill tags
- `EvidenceBundle` with `Evidence(signal, source, excerpt)` per match
- 8 signals: retrieval, ranking, recommendation, embeddings, production ML, search, Python, AI

### `services/reward_engine.py`
- Points awarded only when career evidence exists
- All weights from `reward_weights.json`
- Output: `RewardResult` → list of `RewardItem(name, points, evidence)`

### `services/penalty_engine.py`
- 6 penalties with evidence text
- All weights from `penalty_weights.json`
- Output: `PenaltyResult` → list of `PenaltyItem(name, points, evidence)`

---

## Phase 3 — Embedding Engine ✅

### `services/embedding_engine.py`
- Singleton `SentenceTransformer` (all-MiniLM-L6-v2) — CPU-only, offline
- L2-normalised vectors, cosine similarity → 0–100
- `build_candidate_embeddings()` — precompute + save to `data/embeddings/`
- `embed_jd()` + `compute_semantic_score()` — JD embedded once, reused per candidate

### `scripts/build_embeddings.py`
```powershell
python scripts/build_embeddings.py --data ..\India_runs_data_and_ai_challenge\candidates.jsonl
```

---

## Phase 4 — Ranking Engine ✅

### `services/behavior_score.py`
- 7 signals weighted → `behavior_score` 0–100 with per-signal breakdown

### `services/consistency_detector.py`
- 5 checks: timeline overlap, impossible chronology, experience inflation, title mismatch, skill gap
- Deductions from 100 → `consistency_score`

### `services/confidence_engine.py`
- Evidence count + consistency + behavior + semantic → `confidence_score` 0–100%

### `services/ranker.py`
- Weighted composite: career 35%, reward 20%, behavior 15%, semantic 15%, skill 10%, logistics 5%
- Penalties post-composite, floored at 0, normalised 0–100
- Returns `list[CandidateRankResult]` sorted by `(final_score, confidence_score)`

---

## Phase 5 — Explanation + Submission ✅

### `services/explanation_engine.py`
- `explain()` → `Explanation(strengths, weaknesses, recommendation, summary)`
- 4-tier: Strongly Recommend / Recommend / Consider / Not Recommended

### `services/submission_generator.py`
- Writes `data/submissions/submission.csv`: `candidate_id, rank, score`

---

## Phase 6 — FastAPI Backend ✅

### `services/jd_parser.py`
- CPU-only regex/keyword parser
- Extracts role, must-have, preferred, experience, negative signals

### API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/load-data` | POST | Load `.jsonl` dataset into memory |
| `/upload-jd` | POST | Parse JD text → structured signals |
| `/rank` | POST | Run full ranking pipeline → saves to DB |
| `/candidate/{id}` | GET | Full detail: scores, evidence, explanation |
| `/top-candidates` | GET | Top N from DB |
| `/analytics` | GET | Score distribution, recommendation breakdown |
| `/health` | GET | Status + candidates loaded + rankings available |

---

## Phase 7 — Next.js Frontend ✅

### Stack
Next.js 15, React 18, TanStack Query, Recharts, Lucide, TailwindCSS, Framer Motion

### Pages

| Page | Route | Description |
|---|---|---|
| Dashboard | `/dashboard` | Stats, recommendation breakdown, top 5 table |
| Upload JD | `/upload` | 3-step wizard: Load Dataset → Parse JD → Run Ranking |
| Rankings | `/ranking` | Top 100 table with search, filter, sort, compare |
| Candidate Detail | `/candidates/[id]` | All scores, rewards/penalties with evidence, strengths/weaknesses |
| Analytics | `/analytics` | Bar chart, pie chart, hiring readiness grid |
| Top Candidate | `/top-candidate` | Rank #1 full breakdown + vs Rank #2 comparison |
| Compare | `/compare` | Side-by-side score diff table for any two candidates |

### Upload Page (3-step wizard)
1. **Load Dataset** — path pre-filled with challenge dataset, shows candidate count on success
2. **Parse JD** — paste text, shows extracted skills/role as tag chips, locked until step 1 done
3. **Run Ranking** — shows candidate count, redirects to `/ranking` on complete, locked until step 2 done

---

## Phase 8 — UI Polish ✅

### Theme
Bright white / blue / yellow colour grade throughout.

### `components/ParticleBackground.tsx`
- 70 animated canvas particles in white, blue-300/400/600, yellow-300/400 palette
- Each particle has a radial glow halo
- Blue-tinted connection lines between nearby particles
- Fixed to viewport behind all content

### `tailwind.config.ts`
- Added `accent`, `bg.1/2/3`, `ok`, `warn`, `danger`, `line` colour tokens
- `2xs` font size utility

### `globals.css`
- CSS variables for all colour tokens (`--ok`, `--danger`, `--warn`, `--blue`, `--yellow`)
- Components: `card`, `card-inner`, `card-raised`, `btn`, `btn-accent`, `btn-yellow`, `field`, `trow`, `tag`

### Components updated
- `Nav` — sidebar with animated active pill, status pills, logo
- `StatCard` — animated entry, hover lift, icon slot
- `ScoreBadge` / `RecBadge` — colour-coded by tier
- `RecruiterCard` — hiring readiness bar, strengths/risks summary

---

## Database — PostgreSQL ✅

**Version:** PostgreSQL 18
**Host:** localhost:5432
**Database:** talentlens
**User:** postgres / 989081

### `models/database.py`
- `RankingResult` table — all scores, rewards, penalties, strengths, weaknesses, recommendation
- `init_db()` — auto-creates tables on startup
- `get_db()` — SQLAlchemy session

### `services/db_service.py`
- `save_results()` — upserts all ranking results after each run
- `load_results()` — reads from DB, sorted by rank
- `load_result()` — single candidate by ID

### Behaviour
- Candidate features: in-memory (reload after restart with `POST /load-data`)
- Ranking results: persisted in PostgreSQL — **survive server restarts**

---

## Dataset

Location: `talentlens-ai/India_runs_data_and_ai_challenge/`

| File | Description |
|---|---|
| `candidates.jsonl` | Full dataset (~487MB), one JSON per line |
| `sample_candidates.json` | Small sample for testing |
| `candidate_schema.json` | Full field schema |
| `job_description.docx` | Target JD — paste this into the Upload page |
| `sample_submission.csv` | Expected output format |
| `submission_spec.docx` | Challenge rules |
| `validate_submission.py` | Validates submission CSV |

---

## How to Run (Current Setup)

```powershell
# Terminal 1 — Backend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
uvicorn app.main:app --reload

# Terminal 2 — Frontend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\frontend"
npm run dev
```

Open **http://localhost:3000/upload** → load data → paste JD → run ranking.

---

## Remaining Steps

- [ ] Open `job_description.docx`, copy text, paste into Upload JD page
- [ ] Run ranking on full `candidates.jsonl`
- [ ] Validate: `python validate_submission.py --submission ..\backend\data\submissions\submission.csv`
- [ ] Tune scoring weights in `config/scoring_weights.json` if needed
