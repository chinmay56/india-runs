# TalentLens AI — Performance Report

**Date:** 2026-06-24  
**Environment:** CPU-only (no GPU), Windows 11, local machine  
**Dataset:** `candidates.jsonl` (487MB, ~100k candidates)

---

## Performance Profile

### Pipeline Stages

| Stage | Estimated Time (100k candidates) | Estimated Time (sample 1k) | Bottleneck |
|---|---|---|---|
| Data Loading (JSONL parse) | 30–60 sec | < 1 sec | I/O, JSON parse |
| Feature Extraction | 15–30 sec | < 1 sec | Pure Python loops |
| Evidence Extraction | 20–40 sec | < 1 sec | String matching |
| Embedding (per candidate) | 5–15 min | ~5 sec | CPU inference |
| Reward + Penalty scoring | 10–20 sec | < 1 sec | Simple logic |
| Consistency Detection | 5–10 sec | < 1 sec | Date parsing |
| DB persistence (top 100) | < 1 sec | < 1 sec | SQLAlchemy upsert |
| **Total (embedding path)** | **~20–25 min** | **~10 sec** | Embedding is #1 |

---

## Critical Bottleneck: Embedding Inference

The dominant bottleneck is `compute_semantic_score()` which calls:
```python
candidate_vec = embed([candidate_text])[0]
```
…for every candidate during ranking. On CPU, `all-MiniLM-L6-v2` processes roughly:
- Single encode: ~2–5ms
- Batch of 32: ~20–40ms (3–6ms per item)
- 100k candidates: 100,000 × 3ms = **~5 minutes minimum** (single thread)

### Existing Mitigation: Precomputed Embeddings

`scripts/build_embeddings.py` exists and can precompute all candidate embeddings to disk.

**The embedding pipeline does NOT currently load precomputed embeddings during ranking.**  
`compute_semantic_score()` ignores `backend/data/embeddings/` even if it exists.

**Recommended fix in `ranker.py`:**
```python
# Before the candidate loop
try:
    cached_ids, cached_vecs = load_candidate_embeddings()
    embed_cache = dict(zip(cached_ids, cached_vecs))
except FileNotFoundError:
    embed_cache = {}

# In the per-candidate loop
if features.candidate_id in embed_cache:
    candidate_vec = embed_cache[features.candidate_id]
    semantic = float(np.dot(jd_vec, candidate_vec)) * 50 + 50
else:
    semantic = compute_semantic_score(features, jd, jd_embedding=jd_vec)
```

With precomputed embeddings, embedding time drops from ~5 minutes to **< 1 second** (just vector lookups).

---

## Memory Profile

| Component | Memory Estimate |
|---|---|
| Raw JSONL loaded (100k candidates) | ~1–2 GB |
| CandidateFeatures objects (100k) | ~200–400 MB |
| Embedding matrix (100k × 384 dims, float32) | ~147 MB |
| DB results (top 100) | < 1 MB |

**Total peak memory: ~1.5–3 GB**  
Most modern developer machines have 8–16GB RAM, so this is within range but tight.

---

## Optimisations

### Priority 1: Use Precomputed Embeddings (Impact: High)

Run once before demo:
```powershell
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
python scripts/build_embeddings.py --data ..\India_runs_data_and_ai_challenge\candidates.jsonl
```

Then wire embedding cache into `ranker.py`. Saves ~5–15 minutes per ranking run.

### Priority 2: Batch Embedding (Impact: Medium)

Replace per-candidate `embed([text])[0]` with batched:
```python
# Before loop
texts = [_candidate_text(f) for f in candidates]
all_vecs = embed(texts)  # single batched inference call

# In loop
semantic = cosine_similarity(jd_vec, all_vecs[i])
```
Batch inference on CPU is 3–5× faster than individual calls due to vectorised matrix ops.

### Priority 3: Streaming Data Load (Impact: Low-Medium)

Current loader reads all 100k candidates into memory. For hackathon, use sample or top-N:
```python
# data_loader.py: add limit parameter
def load_candidates(path, limit=None):
    ...
    if limit and len(records) >= limit:
        break
```

### Priority 4: Evidence Extraction Caching (Impact: Low)

Evidence patterns are checked against the same candidate text multiple times across engines. A simple dict cache `{candidate_id: evidence_bundle}` in the controller avoids re-extraction if ranking is run multiple times with different JD weights.

---

## Hackathon Demo Recommendations

For a live demo, use the **sample dataset** to avoid performance issues:

```
backend/data/sample_candidates.json  — or —
India_runs_data_and_ai_challenge/sample_candidates.json
```

For the actual submission CSV, run the full pipeline overnight or precompute embeddings.

### Fast Demo Path (< 30 seconds end-to-end):
1. Load sample data via `/load-data`
2. Upload JD via `/upload-jd`
3. POST `/rank` — completes in < 30 sec on sample
4. Navigate to `/top-candidate` and `/compare` for judge demo

---

## Benchmark Results (Sample Dataset — Expected)

| Stage | Expected Time |
|---|---|
| Load sample (1000 candidates) | < 2 sec |
| Feature extraction | < 1 sec |
| Evidence extraction | < 1 sec |
| Embedding (1000 × no cache) | ~5–10 sec |
| Scoring + ranking | < 1 sec |
| DB save | < 1 sec |
| **Total** | **~10–15 sec** |

This is well within hackathon demo constraints.
