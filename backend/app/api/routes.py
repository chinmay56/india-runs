"""
API Routes
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from app.controllers import ranking_controller as ctrl
from app.schemas.schemas import (
    AnalyticsResponse,
    CandidateDetailResponse,
    CandidateSummary,
    CompareResponse,
    ConsistencyFlagSchema,
    JDUploadRequest,
    JDUploadResponse,
    PenaltyItemSchema,
    RankJobResponse,
    RankRequest,
    RankResponse,
    RewardItemSchema,
    ScoreBucket,
    TopCandidateResponse,
    TopCandidatesResponse,
)

router = APIRouter()


def _detail_from_row(r) -> CandidateDetailResponse:
    return CandidateDetailResponse(
        candidate_id=r.candidate_id,
        rank=r.rank,
        final_score=r.final_score,
        confidence_score=r.confidence_score,
        career_score=r.career_score,
        reward_score=r.reward_score,
        behavior_score=r.behavior_score,
        semantic_score=r.semantic_score,
        skill_score=r.skill_score,
        logistics_score=r.logistics_score,
        penalty_total=r.penalty_total,
        evidence_count=r.evidence_count or 0,
        rewards=[RewardItemSchema(**x) for x in (r.rewards or [])],
        penalties=[PenaltyItemSchema(**x) for x in (r.penalties or [])],
        consistency_flags=[ConsistencyFlagSchema(**x) for x in (r.consistency_flags or [])],
        strengths=r.strengths or [],
        weaknesses=r.weaknesses or [],
        recommendation=r.recommendation or "N/A",
        summary=r.summary or "",
        why_ranked=r.why_ranked or "",
        confidence_reasoning=r.confidence_reasoning or "",
    )


def _summary_from_row(r) -> CandidateSummary:
    return CandidateSummary(
        candidate_id=r.candidate_id,
        rank=r.rank,
        final_score=r.final_score,
        confidence_score=r.confidence_score,
        recommendation=r.recommendation or "N/A",
    )


def _compare_explanation(a: CandidateDetailResponse, b: CandidateDetailResponse) -> str:
    """Generate a plain-language explanation of why a outranks b."""
    winner, loser = (a, b) if a.rank < b.rank else (b, a)
    reasons: list[str] = []

    score_diff = winner.final_score - loser.final_score
    if score_diff > 0.1:
        reasons.append(f"higher overall score ({winner.final_score:.1f} vs {loser.final_score:.1f})")

    career_diff = winner.career_score - loser.career_score
    if abs(career_diff) >= 5:
        reasons.append(f"{'stronger' if career_diff > 0 else 'weaker'} career score "
                       f"({winner.career_score:.0f} vs {loser.career_score:.0f})")

    reward_diff = winner.reward_score - loser.reward_score
    if abs(reward_diff) >= 5:
        reasons.append(f"{'more' if reward_diff > 0 else 'fewer'} verified rewards "
                       f"(reward score {winner.reward_score:.0f} vs {loser.reward_score:.0f})")

    semantic_diff = winner.semantic_score - loser.semantic_score
    if abs(semantic_diff) >= 5:
        reasons.append(f"{'better' if semantic_diff > 0 else 'worse'} JD semantic match "
                       f"({winner.semantic_score:.0f} vs {loser.semantic_score:.0f})")

    ev_diff = (winner.evidence_count or 0) - (loser.evidence_count or 0)
    if ev_diff > 0:
        reasons.append(f"{ev_diff} more career evidence items "
                       f"({winner.evidence_count} vs {loser.evidence_count})")

    pen_diff = (loser.penalty_total or 0) - (winner.penalty_total or 0)
    if pen_diff > 5:
        reasons.append(f"{loser.candidate_id} carries heavier penalties "
                       f"({loser.penalty_total} pts)")

    if not reasons:
        reasons.append(f"marginally higher composite score")

    return (
        f"{winner.candidate_id} (Rank #{winner.rank}) outranks "
        f"{loser.candidate_id} (Rank #{loser.rank}) because: "
        + "; ".join(reasons) + "."
    )


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

# POST /upload-jd
@router.post("/upload-jd", response_model=JDUploadResponse)
async def upload_jd(request: JDUploadRequest):
    return JDUploadResponse(**ctrl.parse_jd_text(request.text))


# POST /rank  → starts background job, returns job_id immediately
@router.post("/rank", response_model=RankJobResponse)
async def rank(request: RankRequest):
    try:
        job_id = ctrl.start_ranking(request.jd.model_dump(), top_n=request.top_n)
    except RuntimeError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return RankJobResponse(job_id=job_id, status="pending")


# GET /rank/status/{job_id}
@router.get("/rank/status/{job_id}", response_model=RankJobResponse)
async def rank_status(job_id: str):
    job = ctrl.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return RankJobResponse(job_id=job.job_id, status=job.status, total=job.total, error=job.error)


# GET /candidate/{id}
@router.get("/candidate/{candidate_id}", response_model=CandidateDetailResponse)
async def get_candidate(candidate_id: str):
    r = ctrl.get_result(candidate_id)
    if not r:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return _detail_from_row(r)


# GET /top-candidates
@router.get("/top-candidates", response_model=TopCandidatesResponse)
async def top_candidates(limit: int = 10):
    results = ctrl.get_results()
    if not results:
        raise HTTPException(status_code=404, detail="No ranking results available")
    return TopCandidatesResponse(candidates=[_summary_from_row(r) for r in results[:limit]])


# GET /analytics
@router.get("/analytics", response_model=AnalyticsResponse)
async def analytics():
    results = ctrl.get_results()
    if not results:
        raise HTTPException(status_code=404, detail="No ranking results available")

    scores = [r.final_score for r in results]
    buckets = [
        ("0-20",   lambda s: s < 20),
        ("20-40",  lambda s: 20 <= s < 40),
        ("40-60",  lambda s: 40 <= s < 60),
        ("60-80",  lambda s: 60 <= s < 80),
        ("80-100", lambda s: s >= 80),
    ]
    distribution = [
        ScoreBucket(range=l, count=sum(1 for s in scores if fn(s)))
        for l, fn in buckets
    ]

    rec_breakdown: dict[str, int] = {}
    for r in results:
        rec = r.recommendation or "N/A"
        rec_breakdown[rec] = rec_breakdown.get(rec, 0) + 1

    return AnalyticsResponse(
        total_candidates=len(results),
        average_score=round(sum(scores) / len(scores), 2),
        top_score=max(scores),
        high_risk_count=sum(1 for s in scores if s < 40),
        score_distribution=distribution,
        recommendation_breakdown=rec_breakdown,
    )


# GET /compare?a=CAND_X&b=CAND_Y
@router.get("/compare", response_model=CompareResponse)
async def compare(
    a: str = Query(..., description="First candidate ID"),
    b: str = Query(..., description="Second candidate ID"),
):
    ra = ctrl.get_result(a)
    rb = ctrl.get_result(b)
    if not ra:
        raise HTTPException(status_code=404, detail=f"Candidate {a} not found")
    if not rb:
        raise HTTPException(status_code=404, detail=f"Candidate {b} not found")

    detail_a = _detail_from_row(ra)
    detail_b = _detail_from_row(rb)

    winner = a if ra.rank <= rb.rank else b
    explanation = _compare_explanation(detail_a, detail_b)

    return CompareResponse(
        candidate_a=detail_a,
        candidate_b=detail_b,
        winner=winner,
        explanation=explanation,
    )


# GET /top-candidate
@router.get("/top-candidate", response_model=TopCandidateResponse)
async def top_candidate():
    results = ctrl.get_results()
    if not results:
        raise HTTPException(status_code=404, detail="No ranking results available")

    top = _detail_from_row(results[0])
    vs_rank2 = None

    if len(results) >= 2:
        rank2 = _detail_from_row(results[1])
        vs_rank2 = CompareResponse(
            candidate_a=top,
            candidate_b=rank2,
            winner=top.candidate_id,
            explanation=_compare_explanation(top, rank2),
        )

    return TopCandidateResponse(candidate=top, vs_rank2=vs_rank2)
