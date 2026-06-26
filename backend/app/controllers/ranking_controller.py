"""
Ranking Controller — orchestration layer with DB persistence.
"""
from __future__ import annotations

import logging
import threading
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

from sqlalchemy.orm import Session

from app.models.database import engine
from app.services.data_loader import load_candidates
from app.services.db_service import load_result, load_results, save_results
from app.services.explanation_engine import explain_all
from app.services.feature_extractor import extract_all
from app.services.jd_parser import parse_jd
from app.services.ranker import rank_candidates
from app.services.submission_generator import generate_submission

logger = logging.getLogger(__name__)

# In-memory features (candidates) — not persisted, must reload on restart
_features: list = []

# ---------------------------------------------------------------------------
# Job store
# ---------------------------------------------------------------------------

@dataclass
class RankJob:
    job_id: str
    status: Literal["pending", "running", "done", "error"] = "pending"
    error: str | None = None
    total: int = 0


_jobs: dict[str, RankJob] = {}
_jobs_lock = threading.Lock()


def _run_ranking_bg(job_id: str, jd: dict, top_n: int) -> None:
    with _jobs_lock:
        _jobs[job_id].status = "running"
    try:
        results      = rank_candidates(_features, jd, top_n=top_n)
        explanations = explain_all(results)
        expl_map     = {e.candidate_id: e for e in explanations}

        with Session(engine) as session:
            save_results(session, results, expl_map)

        generate_submission(results, explanations=expl_map, top_n=top_n)

        with _jobs_lock:
            _jobs[job_id].status = "done"
            _jobs[job_id].total  = len(results)
    except Exception as exc:
        logger.exception("Ranking job %s failed", job_id)
        with _jobs_lock:
            _jobs[job_id].status = "error"
            _jobs[job_id].error  = str(exc)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def start_ranking(jd: dict, top_n: int = 100) -> str:
    if not _features:
        raise RuntimeError("No candidate data loaded. POST /load-data first.")
    job_id = uuid.uuid4().hex
    with _jobs_lock:
        _jobs[job_id] = RankJob(job_id=job_id)
    threading.Thread(target=_run_ranking_bg, args=(job_id, jd, top_n), daemon=True).start()
    return job_id


def get_job(job_id: str) -> RankJob | None:
    return _jobs.get(job_id)


def load_data(data_path: str | Path) -> int:
    global _features
    candidates = load_candidates(data_path)
    _features  = extract_all(candidates)
    logger.info("Loaded %d candidates", len(_features))
    return len(_features)


def get_results() -> list:
    with Session(engine) as session:
        return load_results(session)


def get_result(candidate_id: str):
    with Session(engine) as session:
        return load_result(session, candidate_id)


def candidates_loaded() -> int:
    return len(_features)


def parse_jd_text(text: str) -> dict:
    return parse_jd(text)
