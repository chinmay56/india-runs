"""
scripts/build_embeddings.py

Precomputes and saves candidate embeddings to data/embeddings/.

Usage:
    python scripts/build_embeddings.py --data data/raw/candidates.csv
"""
import argparse
import logging
import sys
from pathlib import Path

# Ensure backend root is on the path when running as a script
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.services.data_loader import load_candidates
from app.services.feature_extractor import extract_all
from app.services.embedding_engine import build_candidate_embeddings

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


def main():
    parser = argparse.ArgumentParser(description="Build candidate embeddings")
    parser.add_argument("--data", required=True, help="Path to candidate CSV or JSON")
    args = parser.parse_args()

    candidates = load_candidates(args.data)
    if not candidates:
        logging.error("No valid candidates loaded from %s", args.data)
        sys.exit(1)

    features = extract_all(candidates)
    build_candidate_embeddings(features)
    logging.info("Done. %d embeddings saved.", len(features))


if __name__ == "__main__":
    main()
