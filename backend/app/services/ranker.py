"""
Ranking Engine — orchestrates all scoring engines and produces a ranked list.

Scoring formula (weights from config/scoring_weights.json):
  career_score   30%
  reward_score   25%
  behavior_score 15%
  semantic_score 20%
  skill_score    10%
  logistics_score 0%

Penalties applied after weighted sum. Final score clipped to [0, 100].
Embeddings computed in one batched call for efficiency.
"""
from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from app.services.behavior_score import compute_behavior_score
from app.services.confidence_engine import compute_confidence
from app.services.consistency_detector import detect_consistency
from app.services.embedding_engine import embed, embed_jd, _candidate_text, cosine_similarity
from app.services.evidence_engine import extract_evidence
from app.services.feature_extractor import CandidateFeatures
from app.services.penalty_engine import compute_penalties
from app.services.reward_engine import compute_rewards

logger = logging.getLogger(__name__)

_CONFIG_PATH = Path(__file__).parent.parent / "config" / "scoring_weights.json"
_REWARD_CONFIG_PATH = Path(__file__).parent.parent / "config" / "reward_weights.json"
_EMBED_BATCH = 256   # tune for available RAM; larger = faster


def _load_weights() -> dict[str, float]:
    with _CONFIG_PATH.open() as f:
        return json.load(f)


def _load_reward_weights() -> dict[str, int]:
    with _REWARD_CONFIG_PATH.open() as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Sub-scores
# ---------------------------------------------------------------------------

def _career_score(features: CandidateFeatures) -> float:
    exp_score = min(features.years_experience / 15, 1.0) * 60
    domain_flags = [
        features.ai_experience, features.ml_experience,
        features.retrieval_experience, features.ranking_experience,
        features.recommendation_experience, features.search_experience,
    ]
    domain_score = (sum(domain_flags) / len(domain_flags)) * 40
    return round(exp_score + domain_score, 2)


def _skill_score(features: CandidateFeatures, jd: dict) -> float:
    jd_skills = [s.lower() for s in jd.get("must_have", []) + jd.get("preferred", [])]
    if not jd_skills:
        return 50.0
    candidate_skills = " ".join(features.skills).lower()
    matched = sum(1 for s in jd_skills if s in candidate_skills)
    return round((matched / len(jd_skills)) * 100, 2)


def _logistics_score(features: CandidateFeatures) -> float:
    score = 0.0
    if features.location_match:
        score += 50
    if features.relocation_preference:
        score += 20
    if features.notice_period <= 30:
        score += 30
    elif features.notice_period <= 60:
        score += 15
    return min(score, 100.0)


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------

@dataclass
class CandidateRankResult:
    candidate_id: str
    rank: int
    final_score: float
    confidence_score: float
    career_score: float
    reward_score: float
    behavior_score: float
    semantic_score: float
    skill_score: float
    logistics_score: float
    penalty_total: int
    rewards: list = field(default_factory=list)
    penalties: list = field(default_factory=list)
    consistency_flags: list = field(default_factory=list)
    evidence_count: int = 0


# ---------------------------------------------------------------------------
# Main ranking function
# ---------------------------------------------------------------------------

def rank_candidates(
    candidates: list[CandidateFeatures],
    jd: dict,
    weights: dict[str, float] | None = None,
    top_n: int = 100,
) -> list[CandidateRankResult]:
    if weights is None:
        weights = _load_weights()

    _MAX_REWARD = max(sum(_load_reward_weights().values()), 1)
    _MAX_PENALTY = 100

    # --- Batch embed all candidates + JD in one shot ---
    jd_vec = embed_jd(jd)
    logger.info("Embedding %d candidates in batches of %d…", len(candidates), _EMBED_BATCH)
    candidate_texts = [_candidate_text(f) for f in candidates]

    # Process in batches to avoid OOM
    all_vecs: list[np.ndarray] = []
    for start in range(0, len(candidate_texts), _EMBED_BATCH):
        batch = candidate_texts[start: start + _EMBED_BATCH]
        all_vecs.append(embed(batch))
        if (start // _EMBED_BATCH) % 10 == 0:
            logger.info("  Embedded %d / %d", min(start + _EMBED_BATCH, len(candidates)), len(candidates))

    candidate_vecs = np.vstack(all_vecs)  # (N, D)
    logger.info("Embeddings done. Scoring…")

    results: list[CandidateRankResult] = []

    for i, features in enumerate(candidates):
        semantic = cosine_similarity(jd_vec, candidate_vecs[i])

        evidence       = extract_evidence(features)
        reward_result  = compute_rewards(features, evidence)
        penalty_result = compute_penalties(features, evidence)
        behavior       = compute_behavior_score(features)
        consistency    = detect_consistency(features)

        c_score   = _career_score(features)
        sk_score  = _skill_score(features, jd)
        log_score = _logistics_score(features)
        r_score   = min(reward_result.total / _MAX_REWARD * 100, 100.0)

        composite = (
            c_score                  * weights["career_score"]   +
            r_score                  * weights["reward_score"]   +
            behavior.behavior_score  * weights["behavior_score"] +
            semantic                 * weights["semantic_score"] +
            sk_score                 * weights["skill_score"]    +
            log_score                * weights["logistics_score"]
        )

        penalty_impact = max(penalty_result.total, -_MAX_PENALTY)
        final = round(max(0.0, min(composite + penalty_impact, 100.0)), 2)

        confidence = compute_confidence(
            candidate_id=features.candidate_id,
            evidence_count=len(evidence.evidence),
            consistency_score=consistency.consistency_score,
            behavior_score=behavior.behavior_score,
            semantic_score=semantic,
        )

        results.append(CandidateRankResult(
            candidate_id=features.candidate_id,
            rank=0,
            final_score=final,
            confidence_score=confidence.confidence_score,
            career_score=c_score,
            reward_score=r_score,
            behavior_score=behavior.behavior_score,
            semantic_score=semantic,
            skill_score=sk_score,
            logistics_score=log_score,
            penalty_total=penalty_result.total,
            rewards=reward_result.rewards,
            penalties=penalty_result.penalties,
            consistency_flags=consistency.flags,
            evidence_count=len(evidence.evidence),
        ))

    # Sort: score desc, candidate_id asc for equal scores (spec tie-break)
    results.sort(key=lambda r: (-r.final_score, r.candidate_id))

    for i, r in enumerate(results[:top_n], start=1):
        r.rank = i

    logger.info("Ranked %d candidates; returning top %d", len(results), top_n)
    return results[:top_n]
