"""
Explanation Engine — generates human-readable explanations for ranking decisions.

For each candidate produces:
  - why_ranked      : causal narrative of the ranking decision
  - strengths       : evidence-backed capability list
  - risks           : penalty-backed concerns + low-score signals
  - recommendation  : Strongly Recommend / Recommend / Consider / Not Recommended
  - confidence_reasoning : plain-language confidence explanation
  - summary         : one-paragraph narrative (backwards-compatible)
"""
from __future__ import annotations

from dataclasses import dataclass, field

from app.services.ranker import CandidateRankResult

# ---------------------------------------------------------------------------
# Thresholds
# ---------------------------------------------------------------------------
_STRONG_SCORE     = 70.0
_WEAK_SCORE       = 40.0
_HIGH_CONFIDENCE  = 65.0
_LOW_CONFIDENCE   = 40.0


@dataclass
class Explanation:
    candidate_id: str
    why_ranked: str
    strengths: list[str]
    risks: list[str]
    recommendation: str   # "Strongly Recommend" | "Recommend" | "Consider" | "Not Recommended"
    confidence_reasoning: str
    # backwards-compatible alias
    weaknesses: list[str] = field(default_factory=list)
    summary: str = ""

    def __post_init__(self) -> None:
        # weaknesses is an alias for risks
        if not self.weaknesses:
            self.weaknesses = self.risks
        if not self.summary:
            self.summary = self._build_summary()

    def _build_summary(self) -> str:
        score_desc = _score_label(self.why_ranked)
        return (
            f"{self.why_ranked} "
            f"Recommendation: {self.recommendation}. "
            f"{self.confidence_reasoning}"
        )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _score_label(text: str) -> str:
    # kept for backward compat — now unused internally
    return text


def _score_band(score: float) -> str:
    if score >= 80: return "excellent"
    if score >= 65: return "strong"
    if score >= 50: return "moderate"
    if score >= 35: return "below average"
    return "weak"


def _build_why_ranked(result: CandidateRankResult) -> str:
    """Produce a causal narrative explaining the rank position."""
    parts: list[str] = []

    # Lead with the strongest signal
    reward_names = [
        r.name.replace("_", " ")
        for r in result.rewards
        if r.points >= 15
    ]
    if reward_names:
        parts.append(
            f"Candidate demonstrated verified {', '.join(reward_names[:3])} "
            f"through career descriptions"
        )

    if result.career_score >= 65:
        parts.append(
            f"strong career trajectory (career score {result.career_score:.0f}/100)"
        )

    if result.semantic_score >= 65:
        parts.append(
            f"high semantic alignment with the target JD "
            f"(semantic score {result.semantic_score:.0f}/100)"
        )

    if result.evidence_count >= 5:
        parts.append(
            f"{result.evidence_count} independent career evidence items backing the ranking"
        )
    elif result.evidence_count > 0:
        parts.append(f"{result.evidence_count} career evidence items found")

    if result.penalty_total < -20:
        parts.append(
            f"score was reduced by {abs(result.penalty_total)} penalty points "
            f"({', '.join(p.name.replace('_',' ') for p in result.penalties[:2])})"
        )

    if not parts:
        band = _score_band(result.final_score)
        parts.append(f"overall {band} profile score of {result.final_score:.1f}/100")

    return "Ranked #%d: %s." % (result.rank, "; ".join(parts))


def _build_strengths(result: CandidateRankResult) -> list[str]:
    strengths: list[str] = []

    # Evidence-backed rewards first (most credible)
    for reward in sorted(result.rewards, key=lambda r: -r.points):
        label = reward.name.replace("_", " ").title()
        if reward.evidence:
            strengths.append(f"{label} — {reward.evidence}")
        else:
            strengths.append(label)

    # High component scores
    if result.career_score >= 70:
        strengths.append(f"Strong career trajectory ({result.career_score:.0f}/100)")
    if result.semantic_score >= 70:
        strengths.append(f"High semantic relevance to JD ({result.semantic_score:.0f}/100)")
    if result.behavior_score >= 70:
        strengths.append(f"Strong recruiter engagement signals ({result.behavior_score:.0f}/100)")
    if result.skill_score >= 70:
        strengths.append(f"Good JD skill alignment ({result.skill_score:.0f}/100)")

    return strengths or ["No standout strengths identified"]


def _build_risks(result: CandidateRankResult) -> list[str]:
    risks: list[str] = []

    # Penalty-backed risks
    for penalty in result.penalties:
        label = penalty.name.replace("_", " ").title()
        risks.append(f"{label} ({penalty.points} pts) — {penalty.evidence}")

    # Consistency flags
    for flag in result.consistency_flags:
        detail = flag["detail"] if isinstance(flag, dict) else getattr(flag, "detail", str(flag))
        risks.append(f"Profile inconsistency: {detail}")

    # Low component scores
    if result.career_score < 40:
        risks.append(f"Limited career relevance ({result.career_score:.0f}/100)")
    if result.semantic_score < 40:
        risks.append(f"Low semantic match to JD ({result.semantic_score:.0f}/100)")
    if result.behavior_score < 40:
        risks.append(f"Weak recruiter engagement signals ({result.behavior_score:.0f}/100)")
    if result.evidence_count == 0:
        risks.append("No career evidence found — claims unverified")

    return risks or ["No significant concerns identified"]


def _recommendation(result: CandidateRankResult) -> str:
    if result.final_score >= 75 and result.confidence_score >= _HIGH_CONFIDENCE:
        return "Strongly Recommend"
    if result.final_score >= 60:
        return "Recommend"
    if result.final_score >= _WEAK_SCORE:
        return "Consider"
    return "Not Recommended"


def _build_confidence_reasoning(result: CandidateRankResult) -> str:
    """Plain-language explanation of why confidence is high/medium/low."""
    evidence_count = result.evidence_count or 0
    score = result.confidence_score

    if score >= _HIGH_CONFIDENCE:
        return (
            f"High confidence ({score:.0f}%) — supported by {evidence_count} career evidence items, "
            f"strong consistency signals, and behavioral engagement data."
        )
    if score >= _LOW_CONFIDENCE:
        reasons: list[str] = []
        if evidence_count < 3:
            reasons.append(f"limited career evidence ({evidence_count} items)")
        if result.consistency_flags:
            reasons.append(f"{len(result.consistency_flags)} profile inconsistency flag(s)")
        if result.behavior_score < 50:
            reasons.append("below-average behavioral signals")
        reason_str = "; ".join(reasons) if reasons else "mixed signal quality"
        return f"Medium confidence ({score:.0f}%) — {reason_str}."
    else:
        return (
            f"Low confidence ({score:.0f}%) — insufficient career evidence "
            f"({evidence_count} items). Ranking may not reflect true capability. "
            f"Manual review recommended."
        )


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def explain(result: CandidateRankResult) -> Explanation:
    why_ranked          = _build_why_ranked(result)
    strengths           = _build_strengths(result)
    risks               = _build_risks(result)
    recommendation      = _recommendation(result)
    confidence_reasoning = _build_confidence_reasoning(result)

    # Build one-paragraph summary
    score_band = _score_band(result.final_score)
    reward_names = [r.name.replace("_", " ") for r in result.rewards if r.points >= 10]
    reward_str = f"Key strengths: {', '.join(reward_names[:3])}. " if reward_names else ""
    penalty_str = (
        f"Concerns: {result.penalties[0].name.replace('_', ' ')}. "
        if result.penalties else ""
    )
    summary = (
        f"Candidate scored {result.final_score:.1f}/100 ({score_band}). "
        f"{reward_str}{penalty_str}"
        f"Recommendation: {recommendation}. "
        f"{confidence_reasoning}"
    )

    return Explanation(
        candidate_id=result.candidate_id,
        why_ranked=why_ranked,
        strengths=strengths,
        risks=risks,
        recommendation=recommendation,
        confidence_reasoning=confidence_reasoning,
        weaknesses=risks,
        summary=summary,
    )


def explain_all(results: list[CandidateRankResult]) -> list[Explanation]:
    return [explain(r) for r in results]
