"""
Submission Generator — exports Top 100 ranked candidates to submission.csv.

Output format per challenge spec:
  candidate_id, rank, score, reasoning
  - score non-increasing by rank
  - tie-break: equal scores → candidate_id ascending
"""
from __future__ import annotations

import csv
import logging
from pathlib import Path

from app.services.ranker import CandidateRankResult

logger = logging.getLogger(__name__)

_DEFAULT_OUTPUT = Path(__file__).parent.parent.parent / "data" / "submissions" / "submission.csv"


def generate_submission(
    results: list[CandidateRankResult],
    explanations: dict | None = None,
    output_path: Path | str | None = None,
    top_n: int = 100,
) -> Path:
    output_path = Path(output_path) if output_path else _DEFAULT_OUTPUT
    output_path.parent.mkdir(parents=True, exist_ok=True)

    # Sort: score descending, then candidate_id ascending for ties (spec requirement)
    top = sorted(results, key=lambda r: (-r.final_score, r.candidate_id))[:top_n]

    # Re-assign ranks after correct sort
    for i, r in enumerate(top, start=1):
        r.rank = i

    with output_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["candidate_id", "rank", "score", "reasoning"])
        for r in top:
            # Build reasoning string from explanation if available, else summary
            reasoning = ""
            if explanations and r.candidate_id in explanations:
                expl = explanations[r.candidate_id]
                reasoning = getattr(expl, "summary", "") or ""
            if not reasoning:
                # Compact fallback: top rewards + penalties
                reward_parts = [
                    f"{rw.name.replace('_',' ')} +{rw.points}"
                    for rw in r.rewards[:3]
                ] if r.rewards else []
                penalty_parts = [
                    f"{p.name.replace('_',' ')} {p.points}"
                    for p in r.penalties[:2]
                ] if r.penalties else []
                parts = reward_parts + penalty_parts
                reasoning = "; ".join(parts) if parts else f"score={r.final_score:.2f}"
            # Truncate to keep CSV manageable
            reasoning = reasoning[:500].replace("\n", " ")
            writer.writerow([r.candidate_id, r.rank, round(r.final_score, 4), reasoning])

    logger.info("Submission written → %s (%d candidates)", output_path, len(top))
    return output_path
