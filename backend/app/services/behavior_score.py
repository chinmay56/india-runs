"""
Behavioral Intelligence Engine — computes a 0-100 behavior score.

Signals used:
  recruiter_response_rate, interview_completion_rate, offer_acceptance_rate,
  open_to_work, github_activity_score, profile_completeness, saved_by_recruiters
"""
from __future__ import annotations

from dataclasses import dataclass

from app.services.feature_extractor import CandidateFeatures

# ---------------------------------------------------------------------------
# Signal weights (must sum to 1.0)
# ---------------------------------------------------------------------------
_WEIGHTS = {
    "recruiter_response_rate":   0.25,
    "interview_completion_rate": 0.20,
    "offer_acceptance_rate":     0.15,
    "profile_completeness":      0.15,
    "github_activity_score":     0.10,
    "open_to_work":              0.10,
    "saved_by_recruiters":       0.05,
}

# saved_by_recruiters is a raw count — cap it for normalisation
_SAVED_CAP = 50


@dataclass
class BehaviorResult:
    candidate_id: str
    behavior_score: float           # 0-100
    breakdown: dict[str, float]     # signal → contribution points


def compute_behavior_score(features: CandidateFeatures) -> BehaviorResult:
    raw: dict[str, float] = {
        "recruiter_response_rate":   features.recruiter_response_rate,
        "interview_completion_rate": features.interview_completion_rate,
        "offer_acceptance_rate":     features.offer_acceptance_rate,
        "profile_completeness":      features.profile_completeness,
        "github_activity_score":     features.github_activity_score,  # already 0-1 (data_loader divides by 100)
        "open_to_work":              1.0 if features.open_to_work else 0.0,
        "saved_by_recruiters":       min(features.saved_by_recruiters, _SAVED_CAP) / _SAVED_CAP,
    }

    breakdown: dict[str, float] = {}
    total = 0.0
    for signal, weight in _WEIGHTS.items():
        contribution = round(raw[signal] * weight * 100, 2)
        breakdown[signal] = contribution
        total += contribution

    return BehaviorResult(
        candidate_id=features.candidate_id,
        behavior_score=round(min(total, 100.0), 2),
        breakdown=breakdown,
    )
