"""
DB Service — persist and retrieve ranking results.
"""
from __future__ import annotations

import logging
from sqlalchemy.orm import Session

from app.models.database import RankingResult
from app.services.explanation_engine import Explanation
from app.services.ranker import CandidateRankResult

logger = logging.getLogger(__name__)


def save_results(
    session: Session,
    results: list[CandidateRankResult],
    explanations: dict[str, Explanation],
) -> None:
    """Replace all ranking results in the DB with fresh data."""
    session.query(RankingResult).delete()
    for r in results:
        expl = explanations.get(r.candidate_id)
        row  = RankingResult(
            candidate_id         = r.candidate_id,
            rank                 = r.rank,
            final_score          = r.final_score,
            confidence_score     = r.confidence_score,
            career_score         = r.career_score,
            behavior_score       = r.behavior_score,
            semantic_score       = r.semantic_score,
            reward_score         = r.reward_score,
            skill_score          = r.skill_score,
            logistics_score      = r.logistics_score,
            penalty_total        = r.penalty_total,
            evidence_count       = r.evidence_count,
            rewards              = [rv.__dict__ for rv in r.rewards],
            penalties            = [p.__dict__ for p in r.penalties],
            consistency_flags    = [f.__dict__ for f in r.consistency_flags],
            strengths            = expl.strengths            if expl else [],
            weaknesses           = expl.weaknesses           if expl else [],
            recommendation       = expl.recommendation       if expl else "N/A",
            summary              = expl.summary              if expl else "",
            why_ranked           = expl.why_ranked           if expl else "",
            confidence_reasoning = expl.confidence_reasoning if expl else "",
        )
        session.add(row)
    session.commit()
    logger.info("Saved %d ranking results to DB", len(results))


def load_results(session: Session) -> list[RankingResult]:
    return session.query(RankingResult).order_by(RankingResult.rank).all()


def load_result(session: Session, candidate_id: str) -> RankingResult | None:
    return session.get(RankingResult, candidate_id)
