"""
top100_audit.py — Inspect Top 100 ranked candidates and generate TOP100_AUDIT.md.

Usage:
    python top100_audit.py                         # reads from DB (default)
    python top100_audit.py --csv path/to/submission.csv  # reads from CSV + DB for detail
    python top100_audit.py --out docs/TOP100_AUDIT.md

Requires:
    Backend DB populated via POST /rank endpoint.
    Run from: backend/
"""
from __future__ import annotations

import argparse
import sys
from datetime import datetime
from pathlib import Path

# Allow running from backend/ directory
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy.orm import Session
from app.models.database import engine
from app.services.db_service import load_results


# ---------------------------------------------------------------------------
# Flags
# ---------------------------------------------------------------------------

_LOW_CONFIDENCE  = 40.0
_MEDIUM_CONFIDENCE = 60.0
_SUSPICIOUS_SCORE_FLOOR = 20.0   # very low final score in top 100 is suspicious
_HIGH_PENALTY_THRESHOLD = -30    # total penalties worse than this = flag


def _flag_candidate(r) -> list[str]:
    """Return list of warning strings for suspicious candidates."""
    flags: list[str] = []

    if r.confidence_score < _LOW_CONFIDENCE:
        flags.append(f"LOW CONFIDENCE ({r.confidence_score:.1f}%)")

    if r.final_score < _SUSPICIOUS_SCORE_FLOOR:
        flags.append(f"VERY LOW SCORE ({r.final_score:.1f}) — should not be in top 100")

    if r.penalty_total and r.penalty_total < _HIGH_PENALTY_THRESHOLD:
        flags.append(f"HEAVY PENALTIES ({r.penalty_total} pts)")

    # Contradiction: high reward score but also high penalties
    if r.reward_score and r.reward_score > 60 and r.penalty_total and r.penalty_total < -20:
        flags.append("CONTRADICTION: high reward + heavy penalties")

    # Low evidence despite high career score
    evidence_count = r.evidence_count or 0
    if r.career_score and r.career_score > 60 and evidence_count == 0:
        flags.append("MISSING EVIDENCE: high career score but 0 evidence items")

    # Consistency flags
    consistency_flags = r.consistency_flags or []
    if consistency_flags:
        checks = [f.get("check", "?") if isinstance(f, dict) else getattr(f, "check", "?")
                  for f in consistency_flags]
        flags.append(f"CONSISTENCY: {', '.join(checks)}")

    return flags


def _rec_label(r) -> str:
    rec = r.recommendation or "N/A"
    return {
        "Strongly Recommend": "✅ Strongly Recommend",
        "Recommend":          "✔  Recommend",
        "Consider":           "⚠  Consider",
        "Not Recommended":    "❌ Not Recommended",
    }.get(rec, rec)


def _rewards_summary(r) -> str:
    rewards = r.rewards or []
    if not rewards:
        return "None"
    items = [
        (item["name"] if isinstance(item, dict) else item.name,
         item["points"] if isinstance(item, dict) else item.points)
        for item in rewards
    ]
    return ", ".join(f"{n.replace('_',' ')} (+{p})" for n, p in sorted(items, key=lambda x: -x[1]))


def _penalties_summary(r) -> str:
    penalties = r.penalties or []
    if not penalties:
        return "None"
    items = [
        (item["name"] if isinstance(item, dict) else item.name,
         item["points"] if isinstance(item, dict) else item.points)
        for item in penalties
    ]
    return ", ".join(f"{n.replace('_',' ')} ({p})" for n, p in items)


# ---------------------------------------------------------------------------
# Report generation
# ---------------------------------------------------------------------------

def generate_audit(results: list, output_path: Path) -> None:
    suspicious_count = 0
    low_confidence_count = 0
    lines: list[str] = []

    lines.append("# TalentLens AI — Top 100 Candidate Audit")
    lines.append(f"\n**Generated:** {datetime.now().strftime('%Y-%m-%d %H:%M')}  ")
    lines.append(f"**Candidates Audited:** {len(results)}\n")
    lines.append("---\n")

    # Summary stats
    scores = [r.final_score for r in results]
    confidences = [r.confidence_score for r in results]

    lines.append("## Summary Statistics\n")
    lines.append(f"| Metric | Value |")
    lines.append(f"|---|---|")
    lines.append(f"| Average Score | {sum(scores)/len(scores):.2f} |")
    lines.append(f"| Top Score | {max(scores):.2f} |")
    lines.append(f"| Lowest Score (rank 100) | {min(scores):.2f} |")
    lines.append(f"| Average Confidence | {sum(confidences)/len(confidences):.2f}% |")
    lines.append(f"| Low Confidence (<40%) | {sum(1 for c in confidences if c < _LOW_CONFIDENCE)} |")
    lines.append(f"| Medium Confidence (40-60%) | {sum(1 for c in confidences if _LOW_CONFIDENCE <= c < _MEDIUM_CONFIDENCE)} |")
    lines.append(f"| High Confidence (>60%) | {sum(1 for c in confidences if c >= _MEDIUM_CONFIDENCE)} |")

    # Recommendation breakdown
    rec_counts: dict[str, int] = {}
    for r in results:
        rec = r.recommendation or "N/A"
        rec_counts[rec] = rec_counts.get(rec, 0) + 1

    lines.append(f"\n**Recommendation Breakdown:**\n")
    for rec, count in sorted(rec_counts.items(), key=lambda x: -x[1]):
        lines.append(f"- {rec}: {count}")

    lines.append("\n---\n")
    lines.append("## Candidate-by-Candidate Audit\n")

    for r in results:
        flags = _flag_candidate(r)
        if flags:
            suspicious_count += 1
        if r.confidence_score < _LOW_CONFIDENCE:
            low_confidence_count += 1

        flag_str = ""
        if flags:
            flag_str = "  🚨 **FLAGS:** " + " | ".join(flags)

        lines.append(f"### Rank #{r.rank} — {r.candidate_id}{flag_str}\n")
        lines.append(f"| Field | Value |")
        lines.append(f"|---|---|")
        lines.append(f"| Final Score | **{r.final_score:.2f}** |")
        lines.append(f"| Confidence | {r.confidence_score:.1f}% |")
        lines.append(f"| Career Score | {r.career_score:.1f} |")
        lines.append(f"| Reward Score | {r.reward_score:.1f} |")
        lines.append(f"| Behavior Score | {r.behavior_score:.1f} |")
        lines.append(f"| Semantic Score | {r.semantic_score:.1f} |")
        lines.append(f"| Skill Score | {r.skill_score:.1f} |")
        lines.append(f"| Logistics Score | {r.logistics_score:.1f} |")
        lines.append(f"| Penalty Total | {r.penalty_total or 0} pts |")
        lines.append(f"| Evidence Items | {r.evidence_count or 0} |")
        lines.append(f"| Rewards | {_rewards_summary(r)} |")
        lines.append(f"| Penalties | {_penalties_summary(r)} |")
        lines.append(f"| Recommendation | {_rec_label(r)} |")

        if flags:
            lines.append(f"\n> ⚠️ **Suspicious Flags:** {' | '.join(flags)}")

        lines.append("")

    # Executive summary of suspicious candidates
    lines.insert(
        lines.index("---\n") + 1,
        f"**Suspicious Candidates:** {suspicious_count}  \n"
        f"**Low Confidence Candidates:** {low_confidence_count}\n"
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"TOP100_AUDIT.md written -> {output_path} ({len(results)} candidates, {suspicious_count} flagged)")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Audit top 100 ranked candidates")
    parser.add_argument("--out", default="docs/TOP100_AUDIT.md", help="Output path for audit report")
    parser.add_argument("--limit", type=int, default=100, help="Number of candidates to audit")
    args = parser.parse_args()

    print("Loading ranking results from DB…")
    with Session(engine) as session:
        results = load_results(session)

    if not results:
        print("❌ No ranking results found. Run POST /rank first.")
        sys.exit(1)

    results = results[:args.limit]
    print(f"Loaded {len(results)} candidates")

    generate_audit(results, Path(args.out))


if __name__ == "__main__":
    main()
