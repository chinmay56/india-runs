"""
Evidence Engine — extracts career-backed evidence for scoring signals.

Evidence must come from actual career history, project descriptions, and
behavioral signals — never from raw skill tags alone.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.services.feature_extractor import CandidateFeatures

# ---------------------------------------------------------------------------
# Evidence item
# ---------------------------------------------------------------------------

@dataclass
class Evidence:
    signal: str          # what capability is evidenced
    source: str          # where it was found (e.g. "job: Senior Engineer @ Google")
    excerpt: str         # the exact text fragment that supports the signal


# ---------------------------------------------------------------------------
# Signal → keyword patterns
# Patterns are matched against career text, not skill tags.
# ---------------------------------------------------------------------------

_SIGNAL_PATTERNS: dict[str, list[str]] = {
    "retrieval_experience":      ["retrieval", "semantic search", "vector search",
                                   "rag", "faiss", "elasticsearch", "opensearch",
                                   "information retrieval", "annoy", "hnsw"],
    "ranking_experience":        ["ranking", "learning to rank", "ltr", "reranking",
                                   "search ranking", "candidate ranking", "rank model"],
    "recommendation_experience": ["recommendation", "recommender", "collaborative filtering",
                                   "content-based", "personalization", "suggest"],
    "embeddings_experience":     ["embedding", "embeddings", "sentence transformer",
                                   "word2vec", "bert", "dense retrieval", "vector"],
    "production_ml_experience":  ["production", "deployed", "serving", "mlflow",
                                   "model serving", "inference", "productionized",
                                   "a/b test", "real-time"],
    "search_experience":         ["search", "query understanding", "indexing",
                                   "solr", "lucene", "inverted index"],
    "python_experience":         ["python", "django", "flask", "fastapi", "pandas",
                                   "numpy", "pytorch", "tensorflow"],
    "ai_experience":             ["machine learning", "deep learning", "neural network",
                                   "llm", "generative ai", "transformer", "fine-tuning"],
}


def _career_sources(features: CandidateFeatures) -> list[dict[str, str]]:
    """
    Build a list of searchable text sources from career history.
    Each item has 'label' (for source attribution) and 'text'.
    """
    sources: list[dict[str, str]] = []

    # summary / headline
    if features.summary:
        sources.append({"label": "profile summary", "text": features.summary})
    if features.headline:
        sources.append({"label": "headline", "text": features.headline})

    # each career entry
    for entry in features.career_history:
        title   = entry.get("title", "")
        company = entry.get("company", "")
        desc    = entry.get("description", "")
        label   = f"role: {title} @ {company}".strip(" @")
        if desc:
            sources.append({"label": label, "text": desc})
        elif title:
            sources.append({"label": label, "text": title})

    return sources


def _find_excerpt(text: str, keyword: str, window: int = 60) -> str:
    """Return a short excerpt around the keyword hit."""
    idx = text.lower().find(keyword)
    if idx == -1:
        return ""
    start = max(0, idx - window)
    end   = min(len(text), idx + len(keyword) + window)
    return ("..." if start > 0 else "") + text[start:end].strip() + ("..." if end < len(text) else "")


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

@dataclass
class EvidenceBundle:
    candidate_id: str
    evidence: list[Evidence] = field(default_factory=list)

    def for_signal(self, signal: str) -> list[Evidence]:
        return [e for e in self.evidence if e.signal == signal]

    def has_signal(self, signal: str) -> bool:
        return any(e.signal == signal for e in self.evidence)


def extract_evidence(features: CandidateFeatures) -> EvidenceBundle:
    """
    Scan career history for each signal and return evidence items.
    Only career-text matches produce evidence — skill list matches are ignored.
    """
    bundle  = EvidenceBundle(candidate_id=features.candidate_id)
    sources = _career_sources(features)

    for signal, keywords in _SIGNAL_PATTERNS.items():
        for src in sources:
            text_lower = src["text"].lower()
            for kw in keywords:
                if kw in text_lower:
                    excerpt = _find_excerpt(src["text"], kw)
                    bundle.evidence.append(Evidence(
                        signal=signal,
                        source=src["label"],
                        excerpt=excerpt,
                    ))
                    break   # one evidence item per (signal, source) pair

    return bundle
