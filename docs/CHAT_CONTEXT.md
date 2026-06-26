# TalentLens AI — Chat Context

Use this file to resume work in a future AI chat session. Paste it as context.

---

## What This Project Is

TalentLens AI is an **Explainable Recruiter Intelligence Platform** built for the India Runs Data & AI Challenge. It ranks candidates for a Job Description using career evidence analysis, semantic similarity, behavioral signals, and explainable scoring — not keyword matching.

---

## Current State

**Fully built and running.** All 7 phases complete.

- Backend: FastAPI running at `http://localhost:8000`
- Frontend: Next.js 15 running at `http://localhost:3000`
- Database: PostgreSQL 18 at `localhost:5432/talentlens` (password: `989081`)

---

## Project Location

```
C:\Users\chinm\Documents\india runs\talentlens-ai\
```

---

## Folder Structure

```
talentlens-ai/
├── backend/
│   ├── app/
│   │   ├── api/routes.py
│   │   ├── controllers/ranking_controller.py
│   │   ├── models/database.py          ← PostgreSQL SQLAlchemy models
│   │   ├── services/
│   │   │   ├── data_loader.py          ← loads .jsonl dataset
│   │   │   ├── feature_extractor.py
│   │   │   ├── jd_parser.py
│   │   │   ├── evidence_engine.py
│   │   │   ├── reward_engine.py
│   │   │   ├── penalty_engine.py
│   │   │   ├── behavior_score.py
│   │   │   ├── embedding_engine.py
│   │   │   ├── consistency_detector.py
│   │   │   ├── confidence_engine.py
│   │   │   ├── ranker.py
│   │   │   ├── explanation_engine.py
│   │   │   ├── submission_generator.py
│   │   │   └── db_service.py           ← save/load from PostgreSQL
│   │   ├── schemas/schemas.py
│   │   ├── config/
│   │   │   ├── scoring_weights.json
│   │   │   ├── reward_weights.json
│   │   │   └── penalty_weights.json
│   │   └── main.py
│   ├── scripts/build_embeddings.py
│   └── data/submissions/submission.csv ← generated after ranking
│
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── dashboard/page.tsx
│       │   ├── upload/page.tsx         ← 3-step wizard
│       │   ├── ranking/page.tsx        ← top 100 with search/filter/compare
│       │   ├── top-candidate/page.tsx  ← rank #1 breakdown + vs rank #2
│       │   ├── compare/page.tsx        ← side-by-side score diff
│       │   ├── candidates/[id]/page.tsx
│       │   └── analytics/page.tsx
│       ├── components/
│       │   ├── Nav.tsx                 ← sidebar with animated active pill
│       │   ├── ParticleBackground.tsx  ← animated canvas (white/blue/yellow glow particles)
│       │   ├── StatCard.tsx
│       │   ├── ScoreBadge.tsx          ← ScoreBadge + RecBadge
│       │   └── RecruiterCard.tsx
│       ├── services/api.ts
│       ├── types/index.ts
│       └── lib/utils.ts
│
├── India_runs_data_and_ai_challenge/
│   ├── candidates.jsonl                ← full dataset ~487MB
│   ├── sample_candidates.json          ← small sample for testing
│   ├── job_description.docx            ← target JD to paste into app
│   ├── validate_submission.py
│   └── candidate_schema.json
│
├── docs/
│   ├── PROGRESS.md
│   ├── WORKFLOW.md
│   ├── DATABASE.md
│   └── CHAT_CONTEXT.md                 ← this file
│
└── requirements.txt
```

---

## Key Technical Decisions

### Why not keyword matching?
Evidence engine scans career descriptions only. A skill listed in the skills array without any career text backing it is ignored.

### Scoring formula
```
final_score = (
  career_score   * 0.35 +
  reward_score   * 0.20 +
  behavior_score * 0.15 +
  semantic_score * 0.15 +
  skill_score    * 0.10 +
  logistics_score* 0.05
) + penalty_total   # penalties are negative, floored at 0
```

### Database persistence
- Candidate features: in-memory (lost on restart, reload via POST /load-data)
- Ranking results: PostgreSQL (survive restarts, accessible immediately on frontend)

### Embeddings
- Model: `sentence-transformers/all-MiniLM-L6-v2`
- CPU-only, no cloud, no OpenAI
- JD embedded once per ranking run, reused for all candidates

---

## Dataset Schema (key fields)

```json
{
  "candidate_id": "CAND_0000001",
  "profile": {
    "headline": "...",
    "summary": "...",
    "years_of_experience": 6.9,
    "current_title": "Backend Engineer",
    "current_company": "Mindtree",
    "location": "Toronto"
  },
  "career_history": [
    {
      "company": "Mindtree",
      "title": "Backend Engineer",
      "start_date": "2024-03-08",
      "end_date": null,
      "duration_months": 27,
      "description": "..."
    }
  ],
  "skills": [{ "name": "Python", "proficiency": "advanced", "endorsements": 10 }],
  "redrob_signals": {
    "profile_completeness_score": 86.9,
    "open_to_work_flag": true,
    "recruiter_response_rate": 0.34,
    "interview_completion_rate": 0.71,
    "offer_acceptance_rate": 0.58,
    "github_activity_score": 9.2,
    "saved_by_recruiters_30d": 4,
    "notice_period_days": 60,
    "willing_to_relocate": false
  }
}
```

---

## Commands to Start

```powershell
# Terminal 1 — Backend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
uvicorn app.main:app --reload

# Terminal 2 — Frontend
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\frontend"
npm run dev
```

Open **http://localhost:3000/upload**

---

## What Still Needs Doing

- [ ] Paste `job_description.docx` content into Upload JD page and run ranking
- [ ] Run `validate_submission.py` against `backend/data/submissions/submission.csv`
- [ ] Tune `scoring_weights.json` / `reward_weights.json` based on results
- [ ] Optionally precompute embeddings: `python scripts/build_embeddings.py --data ..\India_runs_data_and_ai_challenge\candidates.jsonl`

---

## Known Issues / Notes

- `candidates.jsonl` is 487MB — loading takes ~30-60 seconds on first load
- Ranking on full dataset is CPU-intensive (embedding inference) — may take several minutes
- Use `sample_candidates.json` for fast testing
- React 18 used (not 19) due to Recharts peer dependency
- PostgreSQL password is `989081`, database name is `talentlens`

## UI Notes

- Theme: bright white / blue / yellow — all tokens defined in `tailwind.config.ts` and `globals.css`
- Particle background: `ParticleBackground.tsx` — 70 canvas particles, glow halos, blue connection lines
- All pages use Framer Motion for entry animations
- `card`, `card-inner`, `btn-accent`, `btn-yellow`, `field`, `trow`, `tag` are global CSS component classes
