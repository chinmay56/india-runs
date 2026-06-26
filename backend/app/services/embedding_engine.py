"""
Embedding Engine — local CPU-only semantic embeddings using all-MiniLM-L6-v2.

Responsibilities:
- Embed JD text
- Embed candidate (summary + career descriptions + skills)
- Compute cosine semantic_similarity score (0-100)
- Precompute and persist candidate embeddings to disk
- Load embeddings from disk to avoid re-computation
"""
from __future__ import annotations

import json
import logging
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

from app.services.feature_extractor import CandidateFeatures

logger = logging.getLogger(__name__)

_MODEL_NAME    = "sentence-transformers/all-MiniLM-L6-v2"
_EMBEDDINGS_DIR = Path(__file__).parent.parent.parent / "data" / "embeddings"
_STORE_FILE     = _EMBEDDINGS_DIR / "candidate_embeddings.npz"
_META_FILE      = _EMBEDDINGS_DIR / "candidate_meta.json"

# Singleton model — loaded once, reused across calls
_model: SentenceTransformer | None = None


def _get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        logger.info("Loading embedding model: %s", _MODEL_NAME)
        _model = SentenceTransformer(_MODEL_NAME, local_files_only=True)
    return _model


# ---------------------------------------------------------------------------
# Text construction
# ---------------------------------------------------------------------------

def _candidate_text(features: CandidateFeatures) -> str:
    """Combine summary, career descriptions, and skills into one text block."""
    parts = [features.summary, features.headline]
    parts += features.career_descriptions
    parts += features.skills
    return " ".join(p for p in parts if p).strip()


def _jd_text(jd: dict) -> str:
    """Flatten JD dict into a single text block for embedding."""
    parts = [jd.get("role", "")]
    parts += jd.get("must_have", [])
    parts += jd.get("preferred", [])
    parts.append(jd.get("experience", ""))
    return " ".join(p for p in parts if p).strip()


# ---------------------------------------------------------------------------
# Core embed / similarity
# ---------------------------------------------------------------------------

def embed(texts: list[str]) -> np.ndarray:
    """Return L2-normalised embeddings, shape (N, D)."""
    model = _get_model()
    vecs = model.encode(texts, convert_to_numpy=True, show_progress_bar=False)
    norms = np.linalg.norm(vecs, axis=1, keepdims=True)
    return vecs / np.where(norms == 0, 1, norms)


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    """Cosine similarity between two 1-D normalised vectors → [0, 100]."""
    score = float(np.dot(a, b))
    return round(max(0.0, min(100.0, (score + 1) / 2 * 100)), 4)


# ---------------------------------------------------------------------------
# Precompute & persist
# ---------------------------------------------------------------------------

def build_candidate_embeddings(candidates: list[CandidateFeatures]) -> None:
    """
    Compute embeddings for all candidates and save to disk.
    Safe to re-run — overwrites existing store.
    """
    _EMBEDDINGS_DIR.mkdir(parents=True, exist_ok=True)

    texts = [_candidate_text(c) for c in candidates]
    ids   = [c.candidate_id for c in candidates]

    logger.info("Embedding %d candidates…", len(candidates))
    vecs = embed(texts)

    np.savez_compressed(_STORE_FILE, embeddings=vecs)
    _META_FILE.write_text(json.dumps(ids))
    logger.info("Saved embeddings → %s", _STORE_FILE)


def load_candidate_embeddings() -> tuple[list[str], np.ndarray]:
    """
    Load precomputed embeddings from disk.
    Returns (candidate_ids, embeddings_matrix).
    Raises FileNotFoundError if build_candidate_embeddings() hasn't been run.
    """
    if not _STORE_FILE.exists() or not _META_FILE.exists():
        raise FileNotFoundError(
            "Candidate embeddings not found. Run scripts/build_embeddings.py first."
        )
    ids  = json.loads(_META_FILE.read_text())
    vecs = np.load(_STORE_FILE)["embeddings"]
    return ids, vecs


# ---------------------------------------------------------------------------
# Scoring API
# ---------------------------------------------------------------------------

def compute_semantic_score(
    features: CandidateFeatures,
    jd: dict,
    jd_embedding: np.ndarray | None = None,
) -> float:
    """
    Compute semantic similarity score (0-100) between a candidate and the JD.
    Pass jd_embedding to avoid re-embedding the JD for every candidate.
    """
    if jd_embedding is None:
        jd_embedding = embed([_jd_text(jd)])[0]

    candidate_text = _candidate_text(features)
    if not candidate_text:
        return 0.0

    candidate_vec = embed([candidate_text])[0]
    return cosine_similarity(jd_embedding, candidate_vec)


def embed_jd(jd: dict) -> np.ndarray:
    """Embed the JD once; pass the result to compute_semantic_score for efficiency."""
    return embed([_jd_text(jd)])[0]
