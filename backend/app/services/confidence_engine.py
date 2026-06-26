"""
Confidence Engine — estimates how reliable the ranking score is (0-100).

Based on:
  - evidence_count   : how many career-backed evidence items were found
  - consistency_score: from consistency_detector
  - behavior_score   : from behavior_score
  - semantic_score   : from embedding_engine
"""
from __future__ import annotations

from dataclasses import dataclass

_EVIDENCE_CAP = 20      # saturates at this many evidence items → full contribution
_EVIDENCE_WEIGHT    = 0.35
_CONSISTENCY_WEIGHT = 0.30
_BEHAVIOR_WEIGHT    = 0.20
_SEMANTIC_WEIGHT    = 0.15


@dataclass
class ConfidenceResult:
    candidate_id: str
    confidence_score: float     # 0-100
    breakdown: dict[str, float]


def compute_confidence(
    candidate_id: str,
    evidence_count: int,
    consistency_score: float,   # 0-100
    behavior_score: float,      # 0-100
    semantic_score: float,      # 0-100
) -> ConfidenceResult:

    evidence_norm = min(evidence_count / _EVIDENCE_CAP, 1.0) * 100

    breakdown = {
        "evidence":    round(evidence_norm    * _EVIDENCE_WEIGHT,    2),
        "consistency": round(consistency_score * _CONSISTENCY_WEIGHT, 2),
        "behavior":    round(behavior_score    * _BEHAVIOR_WEIGHT,    2),
        "semantic":    round(semantic_score    * _SEMANTIC_WEIGHT,    2),
    }

    score = round(min(sum(breakdown.values()), 100.0), 2)

    return ConfidenceResult(
        candidate_id=candidate_id,
        confidence_score=score,
        breakdown=breakdown,
    )
