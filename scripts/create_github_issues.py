"""Create GitHub labels and detailed issues from docs/issue_cards.yaml using `gh`.

Usage:
    python -m scripts.create_github_issues --dry-run
    python -m scripts.create_github_issues
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
CARDS_FILE = ROOT / "docs" / "issue_cards.yaml"

LABEL_COLORS = {
    "part-data": "1f4e79",
    "part-mapreduce": "b03a2e",
    "part-estimation": "6a1b9a",
    "part-backend": "00695c",
    "part-frontend": "1565c0",
    "part-cloud": "e65100",
    "part-qa": "8e24aa",
    "part-docs": "2e7d32",
}


def run_gh(args: list[str], dry_run: bool = False) -> str:
    cmd = ["gh", *args]
    if dry_run:
        print("[dry-run]", " ".join(cmd))
        return ""
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return res.stdout.strip()


def format_body(card: dict) -> str:
    steps_md = "\n".join(f"{i}. {s}" for i, s in enumerate(card["steps"], start=1))
    return (
        f"| Field | Details |\n"
        f"| --- | --- |\n"
        f"| **What it is** | {card['what']} |\n"
        f"| **Why it matters** | {card['why']} |\n"
        f"| **Already done** | {card['already_done']} |\n"
        f"| **Where to work** | {card['where']} |\n"
        f"| **How to run** | `{card['how_to_run']}` |\n"
        f"| **Done when** | {card['done_when']} |\n\n"
        f"### Acceptance Steps\n{steps_md}\n"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed GitHub labels and issues from docs/issue_cards.yaml")
    parser.add_argument("--dry-run", action="store_true", help="Print commands without executing")
    args = parser.parse_args()

    cfg = yaml.safe_load(CARDS_FILE.read_text(encoding="utf-8"))
    repo = cfg["repo"]

    for part in cfg["parts"]:
        label = part["label"]
        color = LABEL_COLORS.get(label, "546e7a")
        desc = f"{part['name']} ({part['rubric']})"
        run_gh(
            ["label", "create", label, "-R", repo, "--color", color, "--description", desc, "--force"],
            dry_run=args.dry_run,
        )

    existing_titles: set[str] = set()
    if not args.dry_run:
        out = run_gh(["issue", "list", "-R", repo, "--state", "all", "--limit", "200", "--json", "title"])
        existing_titles = {item["title"] for item in json.loads(out or "[]")}

    for card in cfg["cards"]:
        if card["title"] in existing_titles:
            print(f"[skip] Issue already exists: {card['title']}")
            continue
        body = format_body(card)
        run_gh(
            [
                "issue",
                "create",
                "-R",
                repo,
                "--title",
                card["title"],
                "--body",
                body,
                "--label",
                card["part"],
                "--assignee",
                card["owner"],
            ],
            dry_run=args.dry_run,
        )
        print(f"[ok] Created issue #{card['issue']}: {card['title']} -> @{card['owner']}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
