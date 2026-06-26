"""
submission_validator.py — Validate submission.csv against hackathon requirements.

Usage:
    python submission_validator.py
    python submission_validator.py --csv path/to/submission.csv
    python submission_validator.py --csv submission.csv --out docs/VALIDATION_REPORT.md

Checks:
    1. File exists and is readable
    2. Column names match spec (candidate_id, rank, score)
    3. Exactly 100 candidates
    4. No duplicate candidate IDs
    5. Rank ordering (rank 1..100, no gaps)
    6. Scores in range [0, 100]
    7. No missing values
    8. candidate_id format matches expected pattern (CAND_XXXXXXX)
"""
from __future__ import annotations

import argparse
import csv
import re
import sys
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

EXPECTED_COLUMNS = ["candidate_id", "rank", "score", "reasoning"]
EXPECTED_COUNT   = 100
CANDIDATE_PATTERN = re.compile(r"^CAND_\d+$")


@dataclass
class ValidationResult:
    passed: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return len(self.errors) == 0


def validate(csv_path: Path) -> ValidationResult:
    result = ValidationResult()

    # 1. File exists
    if not csv_path.exists():
        result.errors.append(f"File not found: {csv_path}")
        return result
    result.passed.append(f"File exists: {csv_path}")

    # Load file
    try:
        with csv_path.open(encoding="utf-8") as f:
            reader = csv.DictReader(f)
            rows = list(reader)
            fieldnames = reader.fieldnames or []
    except Exception as e:
        result.errors.append(f"Failed to read CSV: {e}")
        return result

    # 2. Columns
    missing_cols = [c for c in EXPECTED_COLUMNS if c not in fieldnames]
    extra_cols   = [c for c in fieldnames if c not in EXPECTED_COLUMNS]
    if missing_cols:
        result.errors.append(f"Missing columns: {missing_cols}")
    else:
        result.passed.append(f"All required columns present: {EXPECTED_COLUMNS}")
    if extra_cols:
        result.warnings.append(f"Extra columns (ignored): {extra_cols}")

    if missing_cols:
        return result  # can't proceed without required columns

    # 3. Row count
    if len(rows) != EXPECTED_COUNT:
        result.errors.append(f"Expected {EXPECTED_COUNT} candidates, found {len(rows)}")
    else:
        result.passed.append(f"Correct candidate count: {len(rows)}")

    # 4. Missing values
    missing_vals = [
        f"Row {i+1}: missing '{col}'"
        for i, row in enumerate(rows)
        for col in EXPECTED_COLUMNS
        if not row.get(col, "").strip()
    ]
    if missing_vals:
        result.errors.extend(missing_vals[:5])  # cap at 5
        if len(missing_vals) > 5:
            result.errors.append(f"... and {len(missing_vals)-5} more missing values")
    else:
        result.passed.append("No missing values")

    # 5. Duplicate candidate IDs
    ids = [row["candidate_id"] for row in rows]
    seen: set[str] = set()
    dupes = [cid for cid in ids if cid in seen or seen.add(cid)]  # type: ignore[func-returns-value]
    if dupes:
        result.errors.append(f"Duplicate candidate IDs: {list(set(dupes))[:5]}")
    else:
        result.passed.append("No duplicate candidate IDs")

    # 6. Rank ordering
    ranks: list[int] = []
    for i, row in enumerate(rows):
        try:
            ranks.append(int(row["rank"]))
        except (ValueError, TypeError):
            result.errors.append(f"Row {i+1}: invalid rank value '{row['rank']}'")
            ranks.append(-1)

    valid_ranks = [r for r in ranks if r > 0]
    if sorted(valid_ranks) != list(range(1, len(valid_ranks) + 1)):
        result.errors.append(
            f"Ranks are not sequential 1..{len(rows)}. "
            f"Found range: {min(valid_ranks) if valid_ranks else '?'}..{max(valid_ranks) if valid_ranks else '?'}"
        )
    else:
        result.passed.append(f"Ranks are sequential 1..{len(rows)}")

    # Check rows are sorted by rank
    if valid_ranks != sorted(valid_ranks):
        result.warnings.append("Rows are not sorted by rank ascending")
    else:
        result.passed.append("Rows sorted by rank ascending")

    # 7. Scores in [0, 100]
    score_errors = []
    scores: list[float] = []
    for i, row in enumerate(rows):
        try:
            s = float(row["score"])
            scores.append(s)
            if not (0 <= s <= 100):
                score_errors.append(f"Row {i+1}: score {s} out of range [0, 100]")
        except (ValueError, TypeError):
            score_errors.append(f"Row {i+1}: invalid score '{row['score']}'")
    if score_errors:
        result.errors.extend(score_errors[:5])
    else:
        result.passed.append(
            f"All scores in [0, 100]. Range: {min(scores):.2f}..{max(scores):.2f}"
        )

    # 8. candidate_id format
    bad_ids = [cid for cid in ids if not CANDIDATE_PATTERN.match(cid)]
    if bad_ids:
        result.warnings.append(
            f"{len(bad_ids)} candidate IDs don't match CAND_XXXXXXX pattern: {bad_ids[:3]}"
        )
    else:
        result.passed.append("All candidate IDs match CAND_XXXXXXX format")

    # Bonus: check score is descending (rank 1 should have highest score)
    if len(scores) >= 2 and scores[0] < scores[-1]:
        result.warnings.append(
            "Scores appear to be ascending — rank 1 has lower score than rank 100. "
            "Verify ordering is correct."
        )
    elif len(scores) >= 2:
        result.passed.append("Scores descend with rank (rank 1 = highest score)")

    return result


def generate_report(csv_path: Path, result: ValidationResult, output_path: Path) -> None:
    lines: list[str] = [
        "# TalentLens AI — Submission Validation Report",
        f"\n**Generated:** {datetime.now().strftime('%Y-%m-%d %H:%M')}  ",
        f"**File:** `{csv_path}`  ",
        f"**Status:** {'✅ VALID' if result.is_valid else '❌ INVALID'}\n",
        "---\n",
    ]

    if result.passed:
        lines.append("## ✅ Passed Checks\n")
        for p in result.passed:
            lines.append(f"- {p}")
        lines.append("")

    if result.warnings:
        lines.append("## ⚠️ Warnings\n")
        for w in result.warnings:
            lines.append(f"- {w}")
        lines.append("")

    if result.errors:
        lines.append("## ❌ Errors\n")
        for e in result.errors:
            lines.append(f"- {e}")
        lines.append("")

    lines.append("---\n")
    if result.is_valid:
        lines.append("**Submission is valid and ready for submission.**")
    else:
        lines.append(
            f"**Submission has {len(result.errors)} error(s) that must be fixed before submission.**"
        )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate TalentLens submission CSV")
    parser.add_argument(
        "--csv",
        default="data/submissions/submission.csv",
        help="Path to submission CSV",
    )
    parser.add_argument(
        "--out",
        default="docs/VALIDATION_REPORT.md",
        help="Path to write validation report",
    )
    args = parser.parse_args()

    csv_path = Path(args.csv)
    out_path = Path(args.out)

    print(f"Validating: {csv_path}")
    result = validate(csv_path)

    for p in result.passed:
        print(f"  OK  {p}")
    for w in result.warnings:
        print(f"  WARN  {w}")
    for e in result.errors:
        print(f"  ERR  {e}")

    generate_report(csv_path, result, out_path)
    print(f"\nReport written -> {out_path}")

    if result.is_valid:
        print("\nSubmission is VALID")
    else:
        print(f"\nSubmission INVALID -- {len(result.errors)} error(s)")
        sys.exit(1)


if __name__ == "__main__":
    main()
