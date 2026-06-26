"""
JD Intelligence Engine — parses a raw job description into structured signals.

Uses keyword heuristics (CPU-only, no external API).
"""
from __future__ import annotations

import re

# ---------------------------------------------------------------------------
# Keyword lists
# ---------------------------------------------------------------------------

_PREFERRED_SIGNALS = [
    "preferred", "nice to have", "nice-to-have", "bonus", "plus", "advantage",
    "good to have", "desirable", "beneficial",
]
_NEGATIVE_SIGNALS = [
    "no experience in", "avoid", "not required", "not looking for",
    "do not apply if",
]

_SKILL_TOKENS = re.compile(
    r'\b('
    r'python|java|scala|go|golang|rust|c\+\+|c#|typescript|javascript|'
    r'machine learning|deep learning|nlp|llm|rag|'
    r'retrieval|ranking|recommendation|search|embeddings|'
    r'fastapi|django|flask|spring|rails|'
    r'spark|kafka|airflow|flink|'
    r'aws|gcp|azure|docker|kubernetes|terraform|'
    r'sql|postgres|postgresql|mysql|mongodb|redis|elasticsearch|cassandra|'
    r'pytorch|tensorflow|sklearn|scikit-learn|xgboost|'
    r'faiss|pinecone|weaviate|qdrant|chroma|'
    r'langchain|hugging face|transformers|openai|'
    r'react|next\.?js|vue|angular|node\.?js|'
    r'git|ci/cd|jenkins|github actions'
    r')\b',
    re.IGNORECASE,
)

_EXPERIENCE_RE = re.compile(r'(\d+\+?\s*(?:to\s*\d+)?\s*years?)', re.IGNORECASE)

_ROLE_RE = re.compile(
    r'\b(senior|staff|lead|principal|junior|mid[-\s]?level)?\s*'
    r'(software\s+)?(engineer|scientist|developer|architect|analyst|manager|researcher)\b',
    re.IGNORECASE,
)


def _extract_skills(text: str) -> list[str]:
    return list({m.group().lower() for m in _SKILL_TOKENS.finditer(text)})


def _preferred_skills(text: str) -> list[str]:
    """Extract skills from lines/sentences that contain preferred-signal words."""
    preferred: set[str] = set()
    # Split on newlines and sentence boundaries
    for line in re.split(r'[\n.;]', text):
        if any(p in line.lower() for p in _PREFERRED_SIGNALS):
            preferred.update(_extract_skills(line))
    return list(preferred)


def parse_jd(text: str) -> dict:
    # All skills mentioned anywhere in the JD
    all_skills = _extract_skills(text)

    # Skills mentioned in preferred/nice-to-have context
    preferred = _preferred_skills(text)

    # Must-have = all skills minus purely-preferred ones
    preferred_set = set(preferred)
    must_have = [s for s in all_skills if s not in preferred_set]
    # If everything ended up in preferred, treat all as must-have
    if not must_have:
        must_have = all_skills

    negative = [
        line.strip()
        for line in text.splitlines()
        if any(p in line.lower() for p in _NEGATIVE_SIGNALS) and line.strip()
    ]

    experience_match = _EXPERIENCE_RE.search(text)
    experience = experience_match.group(0) if experience_match else ""

    role_match = _ROLE_RE.search(text)
    role = role_match.group(0).strip() if role_match else ""

    return {
        "role": role,
        "must_have": must_have,
        "preferred": preferred,
        "experience": experience,
        "negative_signals": negative,
    }
