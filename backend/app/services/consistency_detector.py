"""
Consistency Detector — detects profile inconsistencies and returns a 0-100 score.

Checks:
  - timeline_mismatch    : overlapping or impossible date ranges in career history
  - impossible_chronology: end date before start date
  - experience_inflation : claimed years_experience > actual career span
  - title_mismatch       : current_title absent from any career entry
  - skill_gap            : skills list non-empty but zero career descriptions
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

from app.services.feature_extractor import CandidateFeatures

_DATE_FORMATS = ("%Y-%m", "%Y-%m-%d", "%Y", "%b %Y", "%B %Y")


def _parse_date(value: str | None) -> datetime | None:
    if not value:
        return None
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(value.strip(), fmt)
        except ValueError:
            continue
    return None


@dataclass
class ConsistencyFlag:
    check: str
    detail: str
    penalty: int    # points deducted from 100


@dataclass
class ConsistencyResult:
    candidate_id: str
    consistency_score: float            # 0-100
    flags: list[ConsistencyFlag] = field(default_factory=list)


def _check_timeline(entries: list[dict]) -> list[ConsistencyFlag]:
    flags: list[ConsistencyFlag] = []
    periods: list[tuple[datetime, datetime]] = []

    for entry in entries:
        start = _parse_date(entry.get("start_date"))
        end   = _parse_date(entry.get("end_date")) or datetime.now()

        if start is None:
            continue

        if end < start:
            flags.append(ConsistencyFlag(
                check="impossible_chronology",
                detail=f"{entry.get('title','?')} @ {entry.get('company','?')}: "
                       f"end ({entry.get('end_date')}) before start ({entry.get('start_date')})",
                penalty=20,
            ))
            continue

        # Check overlap with previous periods
        for prev_start, prev_end in periods:
            overlap_start = max(start, prev_start)
            overlap_end   = min(end, prev_end)
            if overlap_start < overlap_end:
                overlap_months = (overlap_end.year - overlap_start.year) * 12 + \
                                 (overlap_end.month - overlap_start.month)
                if overlap_months > 3:   # allow small overlaps (transition periods)
                    flags.append(ConsistencyFlag(
                        check="timeline_mismatch",
                        detail=f"Roles overlap by ~{overlap_months} months",
                        penalty=15,
                    ))
                    break

        periods.append((start, end))

    return flags


def _check_experience_inflation(
    features: CandidateFeatures,
    entries: list[dict],
) -> ConsistencyFlag | None:
    starts = [_parse_date(e.get("start_date")) for e in entries]
    valid  = [d for d in starts if d]
    if not valid or features.years_experience == 0:
        return None

    earliest     = min(valid)
    actual_years = (datetime.now() - earliest).days / 365.25

    if features.years_experience > actual_years + 3:
        return ConsistencyFlag(
            check="experience_inflation",
            detail=f"Claimed {features.years_experience:.0f} yrs; "
                   f"career history spans ~{actual_years:.1f} yrs",
            penalty=15,
        )
    return None


def _check_title_mismatch(features: CandidateFeatures) -> ConsistencyFlag | None:
    if not features.current_title or not features.career_titles:
        return None
    title_lower   = features.current_title.lower()
    career_lower  = " ".join(features.career_titles).lower()
    # Accept if any word from current title appears in career titles
    words = [w for w in title_lower.split() if len(w) > 3]
    if words and not any(w in career_lower for w in words):
        return ConsistencyFlag(
            check="title_mismatch",
            detail=f"Current title '{features.current_title}' not reflected in career history",
            penalty=10,
        )
    return None


def _check_skill_gap(features: CandidateFeatures) -> ConsistencyFlag | None:
    has_skills = bool(features.skills)
    has_desc   = any(d.strip() for d in features.career_descriptions)
    if has_skills and not has_desc:
        return ConsistencyFlag(
            check="skill_gap",
            detail="Skills listed but no career descriptions to support them",
            penalty=10,
        )
    return None


def detect_consistency(features: CandidateFeatures) -> ConsistencyResult:
    flags: list[ConsistencyFlag] = []

    flags += _check_timeline(features.career_history)

    inflation = _check_experience_inflation(features, features.career_history)
    if inflation:
        flags.append(inflation)

    title_flag = _check_title_mismatch(features)
    if title_flag:
        flags.append(title_flag)

    skill_flag = _check_skill_gap(features)
    if skill_flag:
        flags.append(skill_flag)

    total_penalty = sum(f.penalty for f in flags)
    score = max(0.0, round(100.0 - total_penalty, 2))

    return ConsistencyResult(
        candidate_id=features.candidate_id,
        consistency_score=score,
        flags=flags,
    )
