"""
Penalty Engine — assigns evidence-backed penalties to a candidate.

All weights come from config/penalty_weights.json.
Every penalty stores the evidence that triggered it.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.services.evidence_engine import EvidenceBundle
from app.services.feature_extractor import CandidateFeatures

_CONFIG_PATH = Path(__file__).parent.parent / "config" / "penalty_weights.json"


def _load_weights() -> dict[str, int]:
    with _CONFIG_PATH.open() as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------

@dataclass
class PenaltyItem:
    name: str
    points: int     # negative value
    evidence: str


@dataclass
class PenaltyResult:
    candidate_id: str
    penalties: list[PenaltyItem]
    total: int      # sum of negative points


# ---------------------------------------------------------------------------
# Thresholds
# ---------------------------------------------------------------------------
_LONG_NOTICE_DAYS        = 60
_INACTIVE_RESPONSE_RATE  = 0.20   # below this → inactive signal
_LOW_COMPLETENESS        = 0.40   # below this → incomplete profile
_MIN_CAREER_ENTRIES_FOR_MISMATCH = 2


def _has_career_evidence(bundle: EvidenceBundle, *signals: str) -> bool:
    return any(bundle.has_signal(s) for s in signals)


# ---------------------------------------------------------------------------
# Engine
# ---------------------------------------------------------------------------

def compute_penalties(
    features: CandidateFeatures,
    bundle: EvidenceBundle,
    weights: dict[str, int] | None = None,
) -> PenaltyResult:
    if weights is None:
        weights = _load_weights()

    penalties: list[PenaltyItem] = []

    def _add(name: str, condition: bool, evidence_text: str):
        if condition and name in weights:
            penalties.append(PenaltyItem(
                name=name,
                points=weights[name],   # already negative in config
                evidence=evidence_text,
            ))

    # Consulting-only: consulting background with NO product company evidence
    _add(
        "consulting_only_career",
        features.consulting_company_experience and not features.product_company_experience,
        f"Career appears consulting-only: {', '.join(features.career_companies[:3])}",
    )

    # Inactive candidate: very low recruiter response and no open_to_work signal
    _add(
        "inactive_candidate",
        (features.recruiter_response_rate < _INACTIVE_RESPONSE_RATE
         and not features.open_to_work),
        f"Recruiter response rate: {features.recruiter_response_rate:.0%}, not open to work",
    )

    # Career mismatch: has multiple roles but zero relevant domain evidence
    relevant_signals = (
        "retrieval_experience", "ranking_experience",
        "recommendation_experience", "search_experience",
        "ai_experience", "ml_experience",
    )
    career_entries = len(features.career_history)
    _add(
        "career_mismatch",
        (career_entries >= _MIN_CAREER_ENTRIES_FOR_MISMATCH
         and not _has_career_evidence(bundle, *relevant_signals)),
        "No relevant domain evidence found in career history",
    )

    # Long notice period
    _add(
        "long_notice_period",
        features.notice_period > _LONG_NOTICE_DAYS,
        f"Notice period: {features.notice_period} days",
    )

    # Profile inconsistency: very low completeness score
    _add(
        "profile_inconsistency",
        features.profile_completeness < _LOW_COMPLETENESS,
        f"Profile completeness: {features.profile_completeness:.0%}",
    )

    # Skill-career contradiction: skills list claims domain expertise but
    # zero supporting evidence found in career text.
    # Reduced to -5 if career_mismatch already fired (same root cause, avoid double penalty).
    claimed_domain_skills = {
        s.lower() for s in features.skills
        if any(kw in s.lower() for kw in
               ("machine learning", "ml", "nlp", "retrieval", "ranking",
                "recommendation", "search", "embedding", "llm"))
    }
    career_mismatch_fired = any(p.name == "career_mismatch" for p in penalties)
    if bool(claimed_domain_skills) and not _has_career_evidence(bundle, *relevant_signals):
        if career_mismatch_fired:
            # Lighter penalty — root cause already captured by career_mismatch
            penalties.append(PenaltyItem(
                name="skill_career_contradiction",
                points=-5,
                evidence=(
                    f"Claimed skills ({', '.join(list(claimed_domain_skills)[:3])}) "
                    "not supported by career descriptions (reduced: career_mismatch already applied)"
                ),
            ))
        else:
            _add(
                "skill_career_contradiction",
                True,
                f"Claimed skills ({', '.join(list(claimed_domain_skills)[:3])}) "
                "not supported by career descriptions",
            )

    return PenaltyResult(
        candidate_id=features.candidate_id,
        penalties=penalties,
        total=sum(p.points for p in penalties),
    )
