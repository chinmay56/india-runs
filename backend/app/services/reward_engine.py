"""
Reward Engine — assigns evidence-backed reward points to a candidate.

All weights come from config/reward_weights.json.
No reward is granted without a supporting Evidence item.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.services.evidence_engine import EvidenceBundle
from app.services.feature_extractor import CandidateFeatures

_CONFIG_PATH = Path(__file__).parent.parent / "config" / "reward_weights.json"


def _load_weights() -> dict[str, int]:
    with _CONFIG_PATH.open() as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------

@dataclass
class RewardItem:
    name: str
    points: int
    evidence: str   # human-readable excerpt backing this reward


@dataclass
class RewardResult:
    candidate_id: str
    rewards: list[RewardItem]
    total: int


# ---------------------------------------------------------------------------
# Behavioral reward thresholds (no career evidence needed — these are signals)
# ---------------------------------------------------------------------------
_HIGH_RESPONSE_THRESHOLD    = 0.75
_HIGH_COMPLETION_THRESHOLD  = 0.75


def _first_excerpt(bundle: EvidenceBundle, signal: str) -> str:
    items = bundle.for_signal(signal)
    if not items:
        return ""
    e = items[0]
    return f"[{e.source}] {e.excerpt}"


# ---------------------------------------------------------------------------
# Engine
# ---------------------------------------------------------------------------

def compute_rewards(
    features: CandidateFeatures,
    bundle: EvidenceBundle,
    weights: dict[str, int] | None = None,
) -> RewardResult:
    if weights is None:
        weights = _load_weights()

    rewards: list[RewardItem] = []

    def _add(name: str, signal: str | None, condition: bool, evidence_text: str):
        if condition and name in weights:
            rewards.append(RewardItem(
                name=name,
                points=weights[name],
                evidence=evidence_text,
            ))

    # --- career-evidence-backed rewards ---
    _add(
        "retrieval_experience",
        "retrieval_experience",
        bundle.has_signal("retrieval_experience"),
        _first_excerpt(bundle, "retrieval_experience"),
    )
    _add(
        "ranking_experience",
        "ranking_experience",
        bundle.has_signal("ranking_experience"),
        _first_excerpt(bundle, "ranking_experience"),
    )
    _add(
        "recommendation_experience",
        "recommendation_experience",
        bundle.has_signal("recommendation_experience"),
        _first_excerpt(bundle, "recommendation_experience"),
    )
    _add(
        "production_ml_experience",
        "production_ml_experience",
        bundle.has_signal("production_ml_experience"),
        _first_excerpt(bundle, "production_ml_experience"),
    )
    _add(
        "embeddings_experience",
        "embeddings_experience",
        bundle.has_signal("embeddings_experience"),
        _first_excerpt(bundle, "embeddings_experience"),
    )
    _add(
        "python_experience",
        "python_experience",
        bundle.has_signal("python_experience"),
        _first_excerpt(bundle, "python_experience"),
    )

    # product company: derived from feature extractor (company names), not skill tags
    _add(
        "product_company_experience",
        None,
        features.product_company_experience,
        f"Company background: {features.current_company or ', '.join(features.career_companies[:2])}",
    )

    # --- behavioral rewards (no career evidence needed) ---
    _add(
        "open_to_work",
        None,
        features.open_to_work,
        "Candidate marked as open to work",
    )
    _add(
        "high_recruiter_response",
        None,
        features.recruiter_response_rate >= _HIGH_RESPONSE_THRESHOLD,
        f"Recruiter response rate: {features.recruiter_response_rate:.0%}",
    )
    _add(
        "high_interview_completion",
        None,
        features.interview_completion_rate >= _HIGH_COMPLETION_THRESHOLD,
        f"Interview completion rate: {features.interview_completion_rate:.0%}",
    )

    return RewardResult(
        candidate_id=features.candidate_id,
        rewards=rewards,
        total=sum(r.points for r in rewards),
    )
