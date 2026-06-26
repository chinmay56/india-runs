"""
API schemas — request / response models for all endpoints.
"""
from __future__ import annotations

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Shared
# ---------------------------------------------------------------------------

class RewardItemSchema(BaseModel):
    name: str
    points: int
    evidence: str


class PenaltyItemSchema(BaseModel):
    name: str
    points: int
    evidence: str


class ConsistencyFlagSchema(BaseModel):
    check: str
    detail: str
    penalty: int


# ---------------------------------------------------------------------------
# POST /upload-jd
# ---------------------------------------------------------------------------

class JDUploadRequest(BaseModel):
    text: str = Field(..., min_length=20, description="Raw job description text")


class JDUploadResponse(BaseModel):
    role: str
    must_have: list[str]
    preferred: list[str]
    experience: str
    negative_signals: list[str]


# ---------------------------------------------------------------------------
# POST /rank
# ---------------------------------------------------------------------------

class RankRequest(BaseModel):
    jd: JDUploadResponse
    top_n: int = Field(default=100, ge=1, le=500)


class CandidateSummary(BaseModel):
    candidate_id: str
    rank: int
    final_score: float
    confidence_score: float
    recommendation: str


class RankResponse(BaseModel):
    total_candidates: int
    ranked: list[CandidateSummary]


class RankJobResponse(BaseModel):
    job_id: str
    status: str          # pending | running | done | error
    total: int = 0
    error: str | None = None


# ---------------------------------------------------------------------------
# GET /candidate/{id}
# ---------------------------------------------------------------------------

class CandidateDetailResponse(BaseModel):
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
    rewards: list[RewardItemSchema]
    penalties: list[PenaltyItemSchema]
    consistency_flags: list[ConsistencyFlagSchema]
    evidence_count: int
    strengths: list[str]
    weaknesses: list[str]
    recommendation: str
    summary: str
    why_ranked: str = ""
    confidence_reasoning: str = ""


# ---------------------------------------------------------------------------
# GET /compare
# ---------------------------------------------------------------------------

class CompareRequest(BaseModel):
    candidate_a: str
    candidate_b: str


class CompareResponse(BaseModel):
    candidate_a: CandidateDetailResponse
    candidate_b: CandidateDetailResponse
    winner: str           # candidate_id of higher-ranked candidate
    explanation: str      # "Why Candidate A outranks Candidate B"


# ---------------------------------------------------------------------------
# GET /top-candidate
# ---------------------------------------------------------------------------

class TopCandidateResponse(BaseModel):
    candidate: CandidateDetailResponse
    vs_rank2: CompareResponse | None = None


# ---------------------------------------------------------------------------
# GET /top-candidates
# ---------------------------------------------------------------------------

class TopCandidatesResponse(BaseModel):
    candidates: list[CandidateSummary]


# ---------------------------------------------------------------------------
# GET /analytics
# ---------------------------------------------------------------------------

class ScoreBucket(BaseModel):
    range: str
    count: int


class AnalyticsResponse(BaseModel):
    total_candidates: int
    average_score: float
    top_score: float
    high_risk_count: int        # final_score < 40
    score_distribution: list[ScoreBucket]
    recommendation_breakdown: dict[str, int]
