#!/usr/bin/env python3
"""
rank.py — End-to-end ranking script for TalentLens AI.

Produces submission.csv from candidates.jsonl + embedded JD.

Usage:
    python rank.py --candidates ./India_runs_data_and_ai_challenge/candidates.jsonl --out ./backend/data/submissions/submission.csv
    python rank.py --candidates ./India_runs_data_and_ai_challenge/sample_candidates.json --out ./submission.csv

The JD is embedded in this file (from job_description.docx).
Edit JD_TEXT below if needed.
"""
from __future__ import annotations

import argparse
import logging
import sys
import time
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent / "backend"))

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Embedded Job Description
# Extracted from job_description.docx — edit if JD changes
# ---------------------------------------------------------------------------
JD_TEXT = """
Senior Machine Learning Engineer — Search, Ranking & Recommendations

We are looking for a Senior ML Engineer with strong experience in building
production-grade search, ranking, and recommendation systems.

Required (must have):
- 5+ years of experience in machine learning engineering
- Strong Python programming skills
- Experience with information retrieval or search systems
- Experience with ranking models or learning-to-rank (LTR)
- Experience with recommendation systems or collaborative filtering
- Production ML deployment experience (model serving, A/B testing, MLflow)
- Experience with embeddings, dense retrieval, or vector search (FAISS, Elasticsearch)
- Familiarity with NLP, transformers, or LLM-based systems

Preferred (nice to have):
- Experience with RAG (Retrieval Augmented Generation) pipelines
- PyTorch or TensorFlow experience
- Familiarity with real-time serving infrastructure
- Product company background (not consulting-only)

Experience: 5+ years

We are NOT looking for:
- Candidates with no hands-on ML experience
- Consulting-only backgrounds without product engineering
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="TalentLens AI — rank candidates")
    parser.add_argument(
        "--candidates",
        default="India_runs_data_and_ai_challenge/candidates.jsonl",
        help="Path to candidates.jsonl or sample_candidates.json",
    )
    parser.add_argument(
        "--out",
        default="backend/data/submissions/submission.csv",
        help="Output path for submission.csv",
    )
    parser.add_argument("--top-n", type=int, default=100)
    args = parser.parse_args()

    t0 = time.time()

    # 1. Parse JD
    log.info("Parsing job description…")
    from app.services.jd_parser import parse_jd
    jd = parse_jd(JD_TEXT)
    log.info("JD parsed: role=%r must_have=%d preferred=%d", jd["role"], len(jd["must_have"]), len(jd["preferred"]))

    # 2. Load candidates
    log.info("Loading candidates from %s…", args.candidates)
    from app.services.data_loader import load_candidates
    candidates = load_candidates(args.candidates)
    log.info("Loaded %d candidates (%.1fs)", len(candidates), time.time() - t0)

    # 3. Extract features
    log.info("Extracting features…")
    from app.services.feature_extractor import extract_all
    features = extract_all(candidates)

    # 4. Rank
    log.info("Ranking %d candidates…", len(features))
    from app.services.ranker import rank_candidates
    results = rank_candidates(features, jd, top_n=args.top_n)
    log.info("Ranking complete (%.1fs)", time.time() - t0)

    # 5. Generate explanations
    from app.services.explanation_engine import explain_all
    explanations = explain_all(results)
    expl_map = {e.candidate_id: e for e in explanations}

    # 6. Save to DB so frontend is in sync
    import os
    os.environ.setdefault("DATABASE_URL", "postgresql+psycopg2://postgres:989081@localhost:5432/talentlens")
    from app.models.database import engine, init_db
    from app.services.db_service import save_results
    from sqlalchemy.orm import Session
    init_db()
    with Session(engine) as session:
        save_results(session, results, expl_map)
    log.info("Saved to DB")

    # 7. Write submission.csv
    from app.services.submission_generator import generate_submission
    out = generate_submission(results, explanations=expl_map, output_path=args.out, top_n=args.top_n)
    log.info("Submission written → %s", out)
    log.info("Total time: %.1fs", time.time() - t0)

    # 7. Quick sanity print
    print(f"\nTop 5 candidates:")
    for r in results[:5]:
        print(f"  #{r.rank}  {r.candidate_id}  score={r.final_score:.2f}")
    print(f"\nSubmission: {out}")


if __name__ == "__main__":
    main()
