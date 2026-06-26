"""
Feature Extractor — derives structured features from a CandidateRecord.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from app.services.data_loader import CandidateRecord

# ---------------------------------------------------------------------------
# Domain keyword maps (used to derive experience flags from career text)
# ---------------------------------------------------------------------------

_DOMAIN_KEYWORDS: dict[str, list[str]] = {
    "ai_experience":             ["machine learning", "deep learning", "neural network",
                                   "llm", "generative ai", "ai", "artificial intelligence"],
    "ml_experience":             ["machine learning", "ml", "xgboost", "random forest",
                                   "gradient boosting", "sklearn", "scikit"],
    "retrieval_experience":      ["retrieval", "rag", "vector search", "semantic search",
                                   "elasticsearch", "opensearch", "faiss", "annoy"],
    "ranking_experience":        ["ranking", "learning to rank", "ltr", "reranking",
                                   "candidate ranking", "search ranking"],
    "recommendation_experience": ["recommendation", "recommender", "collaborative filtering",
                                   "content-based filtering", "personalization"],
    "search_experience":         ["search", "information retrieval", "query understanding",
                                   "indexing", "solr", "elasticsearch"],
    "product_company_experience":    [],   # resolved via company names, see below
    "consulting_company_experience": [],
}

_PRODUCT_SIGNALS    = {"product", "saas", "platform", "startup", "tech", "software"}
_CONSULTING_SIGNALS = {"consulting", "consultancy", "accenture", "deloitte", "infosys",
                       "wipro", "tcs", "capgemini", "cognizant", "hcl"}


def _career_text(candidate: CandidateRecord) -> str:
    """Concatenate all career description text into a single lowercase string."""
    parts = [candidate.summary, candidate.headline]
    for entry in candidate.career_history:
        parts.append(entry.get("description", ""))
        parts.append(entry.get("title", ""))
    return " ".join(parts).lower()


def _flag(text: str, keywords: list[str]) -> bool:
    return any(kw in text for kw in keywords)


def _company_flag(candidate: CandidateRecord, signals: set[str]) -> bool:
    companies = (
        [candidate.current_company]
        + [e.get("company", "") for e in candidate.career_history]
    )
    combined = " ".join(companies).lower()
    return any(s in combined for s in signals)


def _total_career_months(candidate: CandidateRecord) -> float:
    """Sum duration_months across career entries if present, else use years_experience."""
    total = sum(
        float(e.get("duration_months", 0)) for e in candidate.career_history
    )
    return total if total > 0 else candidate.years_experience * 12


# ---------------------------------------------------------------------------
# Output dataclass
# ---------------------------------------------------------------------------

@dataclass
class CandidateFeatures:
    # --- profile ---
    candidate_id: str
    headline: str
    summary: str
    current_title: str
    current_company: str
    years_experience: float
    location: str

    # --- skills ---
    skills: list[str]
    certifications: list[str]
    languages: list[str]

    # --- career ---
    career_titles: list[str]
    career_companies: list[str]
    career_descriptions: list[str]
    career_duration_months: float

    # --- derived domain flags ---
    ai_experience: bool
    ml_experience: bool
    retrieval_experience: bool
    ranking_experience: bool
    recommendation_experience: bool
    search_experience: bool
    product_company_experience: bool
    consulting_company_experience: bool

    # --- behavioral ---
    recruiter_response_rate: float
    interview_completion_rate: float
    offer_acceptance_rate: float
    open_to_work: bool
    profile_completeness: float
    github_activity_score: float
    saved_by_recruiters: int

    # --- logistics ---
    notice_period: int
    relocation_preference: bool
    expected_salary: float
    location_match: bool

    # --- raw career entries (kept for downstream engines) ---
    career_history: list[dict[str, Any]] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Extractor
# ---------------------------------------------------------------------------

def extract_features(candidate: CandidateRecord) -> CandidateFeatures:
    text = _career_text(candidate)

    career_titles       = [e.get("title", "")       for e in candidate.career_history]
    career_companies    = [e.get("company", "")     for e in candidate.career_history]
    career_descriptions = [e.get("description", "") for e in candidate.career_history]

    domain_flags = {
        domain: _flag(text, keywords)
        for domain, keywords in _DOMAIN_KEYWORDS.items()
        if keywords
    }

    return CandidateFeatures(
        candidate_id=candidate.candidate_id,
        headline=candidate.headline,
        summary=candidate.summary,
        current_title=candidate.current_title,
        current_company=candidate.current_company,
        years_experience=candidate.years_experience,
        location=candidate.location,
        skills=candidate.skills,
        certifications=candidate.certifications,
        languages=candidate.languages,
        career_titles=career_titles,
        career_companies=career_companies,
        career_descriptions=career_descriptions,
        career_duration_months=_total_career_months(candidate),
        ai_experience=domain_flags.get("ai_experience", False),
        ml_experience=domain_flags.get("ml_experience", False),
        retrieval_experience=domain_flags.get("retrieval_experience", False),
        ranking_experience=domain_flags.get("ranking_experience", False),
        recommendation_experience=domain_flags.get("recommendation_experience", False),
        search_experience=domain_flags.get("search_experience", False),
        product_company_experience=_company_flag(candidate, _PRODUCT_SIGNALS),
        consulting_company_experience=_company_flag(candidate, _CONSULTING_SIGNALS),
        recruiter_response_rate=candidate.recruiter_response_rate,
        interview_completion_rate=candidate.interview_completion_rate,
        offer_acceptance_rate=candidate.offer_acceptance_rate,
        open_to_work=candidate.open_to_work,
        profile_completeness=candidate.profile_completeness,
        github_activity_score=candidate.github_activity_score,
        saved_by_recruiters=candidate.saved_by_recruiters,
        notice_period=candidate.notice_period,
        relocation_preference=candidate.relocation_preference,
        expected_salary=candidate.expected_salary,
        location_match=candidate.location_match,
        career_history=candidate.career_history,
    )


def extract_all(candidates: list[CandidateRecord]) -> list[CandidateFeatures]:
    return [extract_features(c) for c in candidates]
