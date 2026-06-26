# TalentLens AI — Presentation Notes

**Challenge:** India Runs Data & AI Challenge  
**Project:** TalentLens AI — Explainable Recruiter Intelligence Platform

---

## Problem Statement

Hiring teams receive hundreds to thousands of applications for a single role. Existing ATS and ranking tools rely on keyword matching — they rank candidates by how many words from the job description appear in their resume. This produces rankings that:

- Favour candidates who keyword-stuff their resumes
- Miss qualified candidates who describe their work in different terms
- Give recruiters no reason for a ranking — just a number
- Can't detect profile inconsistencies or fabricated experience

The result: good candidates get missed, bad candidates get interviewed, and recruiters don't trust the AI.

---

## Why Existing Systems Fail

| System Type | Failure Mode |
|---|---|
| Keyword matching ATS | Rewards resume manipulation, misses semantic equivalents |
| TF-IDF ranking | Treats "Python" the same whether in skill tag or 3 years of work |
| Simple ML models | Black box — no explanation, no recruiter trust |
| LLM-based scoring | Expensive, cloud-dependent, inconsistent, hallucination risk |

**Root cause:** Existing systems score what candidates *claim*, not what they *demonstrate*.

---

## Our Innovation

TalentLens introduces an **Evidence Engine** that reads career history the way a senior recruiter does.

> "I don't care what's in your skills list. Show me where you actually built this."

Every score component in TalentLens is backed by:
- **A text excerpt** from actual career descriptions
- **A source attribution** (which role, which company)
- **A reasoning statement** ("why this matters for the JD")

This makes the system **transparent, auditable, and trustworthy**.

---

## Evidence Engine

The Evidence Engine scans career history — not skill tags — for domain signal patterns.

**Signals tracked:**
- `retrieval_experience` — RAG, FAISS, Elasticsearch, vector search
- `ranking_experience` — LTR, reranking, search ranking models
- `recommendation_experience` — collaborative filtering, personalization
- `embeddings_experience` — BERT, sentence transformers, dense retrieval
- `production_ml_experience` — deployed, serving, A/B testing, MLflow
- `search_experience` — Solr, Lucene, query understanding
- `python_experience` — Django, Flask, FastAPI, pandas, PyTorch
- `ai_experience` — LLM, generative AI, fine-tuning, transformers

**Why it matters:**
A candidate can list "Machine Learning" as a skill with zero career evidence. Our system ignores the tag and scans the career text. If they built a recommendation engine at Flipkart, we find and surface that evidence.

---

## Reward & Penalty Engine

### Rewards
10 reward signals, each requiring career-text evidence:

| Reward | Points | Requires |
|---|---|---|
| Retrieval experience | 20 | Career text with retrieval keywords |
| Ranking experience | 15 | Career text with ranking/LTR keywords |
| Recommendation experience | 15 | Career text with recommender keywords |
| Production ML | 15 | Evidence of deployed ML systems |
| Embeddings | 10 | Dense vector / embedding experience |
| Product company | 10 | Career background at product company |
| Python | 10 | Python framework usage in career |
| Open to work | 5 | Availability signal |
| High recruiter response | 5 | >75% response rate |
| High interview completion | 5 | >75% completion rate |

### Penalties
6 penalty signals with explainable evidence:

| Penalty | Points | Condition |
|---|---|---|
| Career mismatch | -20 | Multiple roles, zero domain evidence |
| Consulting-only career | -20 | No product company background |
| Profile inconsistency | -20 | Completeness < 40% |
| Skill-career contradiction | -15 | Claims domain skills, zero career backing |
| Inactive candidate | -15 | Low response rate + not open to work |
| Long notice period | -10 | > 60 days |

---

## Behavior Intelligence

7 recruiter engagement signals combined into a 0–100 behavior score:

| Signal | Weight |
|---|---|
| Recruiter response rate | 25% |
| Interview completion rate | 20% |
| Offer acceptance rate | 15% |
| Profile completeness | 15% |
| GitHub activity score | 10% |
| Open to work flag | 10% |
| Saved by recruiters (30d) | 5% |

Behavior score captures candidate *engagement quality* — a strong signal that the candidate is actively seeking and will respond to outreach.

---

## Consistency Detection

TalentLens automatically detects profile red flags:

| Check | What It Detects |
|---|---|
| Timeline mismatch | Overlapping job periods (> 3 months) |
| Impossible chronology | End date before start date |
| Experience inflation | Claimed years > actual career span by > 3 years |
| Title mismatch | Current title absent from any career history entry |
| Skill gap | Skills listed with zero career descriptions to back them |

Each flag reduces the candidate's consistency score and is flagged in the explanation.

---

## Explainable Ranking

For every candidate, TalentLens generates:

### Why Ranked
> "Ranked #3: demonstrated verified retrieval experience, ranking experience, production ML experience through career descriptions; strong career trajectory (career score 78/100); 12 independent career evidence items backing the ranking."

### Strengths
- Retrieval Experience — [role: ML Engineer @ Swiggy] ...built FAISS-based vector search pipeline serving 2M queries/day...
- Production ML Experience — [role: Senior Engineer @ Flipkart] ...deployed recommendation model to production, serving 500k users...
- Strong career trajectory (78/100)

### Risks
- Long Notice Period (-10 pts) — Notice period: 90 days
- Low semantic match to JD (38/100)

### Recommendation
**Recommend** — Score 68.4/100, Confidence 71.2%

### Confidence Reasoning
> "High confidence (71%) — supported by 12 career evidence items, strong consistency signals, and behavioral engagement data."

---

## Technical Architecture

```
Input: candidates.jsonl (487MB, ~100k profiles)
         ↓
Data Loader → CandidateRecord structs
         ↓
Feature Extractor → CandidateFeatures (50+ fields)
         ↓
┌─────────────────────────────────────────────┐
│  Parallel Scoring Engines                    │
│                                              │
│  Evidence Engine → EvidenceBundle           │
│  Reward Engine   → RewardResult             │
│  Penalty Engine  → PenaltyResult            │
│  Behavior Engine → BehaviorResult           │
│  Consistency     → ConsistencyResult        │
│  Embedding Engine→ SemanticScore (0-100)    │
└─────────────────────────────────────────────┘
         ↓
Ranker: weighted composite → final_score
         ↓
Confidence Engine → confidence_score
         ↓
Explanation Engine → why_ranked, strengths, risks, recommendation
         ↓
PostgreSQL persistence (survives restarts)
         ↓
FastAPI REST API → Next.js Frontend
```

**Stack:**
- Backend: FastAPI + SQLAlchemy + PostgreSQL
- ML: `sentence-transformers/all-MiniLM-L6-v2` (CPU-only)
- Frontend: Next.js 15 + Tailwind + React Query + Recharts
- No cloud dependencies, no API keys

---

## Results

On sample dataset (1000 candidates):
- **Pipeline time:** < 15 seconds end-to-end
- **Ranking quality:** Evidence-backed differentiation between ML specialists and generalists
- **Explainability:** 100% of top 100 candidates have full narrative explanations
- **Confidence coverage:** Every ranking decision has a quantified confidence score
- **Anomaly detection:** Consistency engine flags profile red flags automatically

---

## Future Scope

| Feature | Description |
|---|---|
| LLM-enhanced explanation | GPT/Mistral to generate richer narrative explanations |
| Precomputed embedding pipeline | Cache all candidate embeddings for sub-second semantic scoring |
| Skill taxonomy alignment | Map informal skill names to canonical taxonomy |
| Comparative industry benchmarks | "Top 5% of ML candidates in dataset" |
| Recruiter feedback loop | Let recruiters mark good/bad hires, fine-tune weights |
| Multi-JD support | Rank same candidate pool against multiple open roles simultaneously |
| Bias detection | Statistical parity checks across demographic signals |
| Resume PDF ingestion | Direct PDF parsing instead of structured JSON |

---

## Demo Script (3 Minutes)

```
0:00 — Problem: Show a resume, ask "how would you rank this?"
       → Current tools: keyword count. Ours: evidence.

0:30 — Upload JD: Paste job_description.docx content
       → Show parsed signals: must_have, preferred, experience

1:00 — Run ranking: Click Rank
       → Rankings appear, filter by "Strongly Recommend"

1:30 — Top Candidate: Navigate to /top-candidate
       → Show WHY they're #1: evidence excerpts, score breakdown
       → "This is what makes a trustworthy AI system"

2:00 — Compare: Navigate to /compare
       → Compare #1 vs #5
       → Show score table, winner explanation

2:30 — Analytics: Show score distribution, recommendation breakdown

3:00 — Close: "Every rank is explainable. Every score is evidenced.
         That's TalentLens."
```
