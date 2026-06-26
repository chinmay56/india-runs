"""
Data Loader — loads candidates from .jsonl / .json / .csv files.

Handles the actual Redrob dataset schema:
  { candidate_id, profile{...}, career_history[...], skills[...],
    certifications[...], languages[...], redrob_signals{...} }
"""
from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field, field_validator

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Schema matching the actual dataset
# ---------------------------------------------------------------------------

class CandidateRecord(BaseModel):
    candidate_id: str

    # flattened from profile{}
    headline: str = ""
    summary: str = ""
    current_title: str = ""
    current_company: str = ""
    years_experience: float = 0.0
    location: str = ""

    # lists
    skills: list[str] = Field(default_factory=list)           # just names
    certifications: list[str] = Field(default_factory=list)   # just names
    languages: list[str] = Field(default_factory=list)        # just names
    career_history: list[dict[str, Any]] = Field(default_factory=list)

    # behavioral — from redrob_signals{}
    recruiter_response_rate: float = 0.0
    interview_completion_rate: float = 0.0
    offer_acceptance_rate: float = 0.0
    open_to_work: bool = False
    profile_completeness: float = 0.0      # normalised 0-1
    github_activity_score: float = 0.0     # normalised 0-1
    saved_by_recruiters: int = 0

    # logistics — from redrob_signals{}
    notice_period: int = 0
    relocation_preference: bool = False
    expected_salary: float = 0.0
    location_match: bool = False


def _parse_raw(raw: dict[str, Any]) -> CandidateRecord:
    """Map the nested dataset structure to a flat CandidateRecord."""
    profile  = raw.get("profile", {})
    signals  = raw.get("redrob_signals", {})

    skills = [s["name"] for s in raw.get("skills", []) if isinstance(s, dict)]
    certs  = [c["name"] for c in raw.get("certifications", []) if isinstance(c, dict)]
    langs  = [l["language"] for l in raw.get("languages", []) if isinstance(l, dict)]

    # offer_acceptance_rate: -1 means no history → treat as 0
    oar = float(signals.get("offer_acceptance_rate", 0) or 0)
    if oar < 0:
        oar = 0.0

    # github_activity_score: -1 means not linked → 0; else normalise 0-100 → 0-1
    gas = float(signals.get("github_activity_score", 0) or 0)
    gas = 0.0 if gas < 0 else gas / 100.0

    salary_range = signals.get("expected_salary_range_inr_lpa", {}) or {}
    salary_mid = (float(salary_range.get("min", 0) or 0) +
                  float(salary_range.get("max", 0) or 0)) / 2

    return CandidateRecord(
        candidate_id=raw["candidate_id"],
        headline=profile.get("headline", ""),
        summary=profile.get("summary", ""),
        current_title=profile.get("current_title", ""),
        current_company=profile.get("current_company", ""),
        years_experience=float(profile.get("years_of_experience", 0) or 0),
        location=profile.get("location", ""),
        skills=skills,
        certifications=certs,
        languages=langs,
        career_history=raw.get("career_history", []),
        recruiter_response_rate=float(signals.get("recruiter_response_rate", 0) or 0),
        interview_completion_rate=float(signals.get("interview_completion_rate", 0) or 0),
        offer_acceptance_rate=oar,
        open_to_work=bool(signals.get("open_to_work_flag", False)),
        profile_completeness=float(signals.get("profile_completeness_score", 0) or 0) / 100.0,
        github_activity_score=gas,
        saved_by_recruiters=int(signals.get("saved_by_recruiters_30d", 0) or 0),
        notice_period=int(signals.get("notice_period_days", 0) or 0),
        relocation_preference=bool(signals.get("willing_to_relocate", False)),
        expected_salary=salary_mid,
        location_match=False,   # set externally if JD specifies location
    )


def load_candidates(path: str | Path) -> list[CandidateRecord]:
    path   = Path(path)
    suffix = path.suffix.lower()

    if not path.exists():
        raise FileNotFoundError(f"Dataset not found: {path}")

    if suffix == ".jsonl":
        raw_records = []
        with path.open(encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    raw_records.append(json.loads(line))
    elif suffix == ".json":
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
        raw_records = data if isinstance(data, list) else list(data.values())
    elif suffix == ".csv":
        import pandas as pd
        raw_records = pd.read_csv(path, dtype=str).fillna("").to_dict(orient="records")
    else:
        raise ValueError(f"Unsupported format: {suffix}")

    records, skipped = [], 0
    for i, raw in enumerate(raw_records):
        try:
            records.append(_parse_raw(raw))
        except Exception as exc:
            logger.warning("Row %d skipped: %s", i, exc)
            skipped += 1

    logger.info("Loaded %d candidates (%d skipped) from %s", len(records), skipped, path)
    return records
