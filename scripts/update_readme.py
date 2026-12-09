"""Rebuild README.md status sections from live GitHub issues/PRs (or local YAML with --offline).

Usage:
    python -m scripts.update_readme              # sync from live GitHub via `gh`
    python -m scripts.update_readme --offline    # render from docs/issue_cards.yaml only
    python -m scripts.update_readme --check      # exit 1 if README.md is out of date
    python -m scripts.update_readme --summary    # print live progress without editing files
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
README = ROOT / "README.md"
CARDS_FILE = ROOT / "docs" / "issue_cards.yaml"

STATUS = {
    "review": ("in_review", "1f4e79", "a pull request for it is open"),
    "merged": ("implemented,_verify_%26_close", "2e7d32", "code is ready; owner verifies and closes"),
    "partly": ("partly_done", "d4a72c", "partial evidence exists; owner finishes"),
    "todo": ("to_do", "9aa0a6", "not started"),
    "urgent": ("start_now", "b03a2e", "start today"),
}

LINK_RE = re.compile(r"\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?|refs?)\s+#(\d+)", re.I)


def badge(status: str) -> str:
    label, colour, meaning = STATUS[status]
    return f'<img alt="{meaning}" src="https://img.shields.io/badge/-{label}-{colour}?style=flat-square">'


def fetch_github(repo: str) -> tuple[dict[int, dict], dict[int, list[int]]]:
    issues_raw = subprocess.run(
        ["gh", "issue", "list", "-R", repo, "--state", "all", "--limit", "500", "--json", "number,title,state,labels,assignees"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    prs_raw = subprocess.run(
        ["gh", "pr", "list", "-R", repo, "--state", "open", "--limit", "100", "--json", "number,title,body"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    issues = {i["number"]: i for i in json.loads(issues_raw or "[]")}
    refs: dict[int, list[int]] = {}
    for pr in json.loads(prs_raw or "[]"):
        text = f"{pr.get('title', '')}\n{pr.get('body') or ''}"
        for num in {int(m) for m in LINK_RE.findall(text)}:
            if num != pr["number"]:
                refs.setdefault(num, []).append(pr["number"])
    return issues, refs


def replace_block(content: str, marker: str, body: str) -> str:
    start = f"<!-- status:{marker} -->"
    end = f"<!-- /status:{marker} -->"
    pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    replacement = f"{start}{body}{end}"
    if not pattern.search(content):
        raise ValueError(f"Marker {start} not found in README.md")
    return pattern.sub(replacement, content, count=1)


def render_sections(cfg: dict, gh_issues: dict[int, dict] | None, refs: dict[int, list[int]]) -> tuple[str, str, str]:
    repo = cfg["repo"]
    url = f"https://github.com/{repo}"
    cards = cfg["cards"]
    parts = cfg["parts"]
    members = cfg["members"]
    today = dt.date.today().strftime("%d %b %Y")

    def is_closed(num: int) -> bool:
        if gh_issues and num in gh_issues:
            return gh_issues[num]["state"] == "CLOSED"
        return False

    total = len(cards)
    closed_count = sum(1 for c in cards if is_closed(c["issue"]))
    badge_color = "2e7d32" if closed_count == total else "d4a72c"
    badge_html = f'<img alt="Issues" src="https://img.shields.io/badge/issues-{closed_count}_of_{total}_closed-{badge_color}?style=flat-square">'

    # Progress bar and remaining work
    filled = 20 * closed_count // total if total else 0
    bar = "█" * filled + "░" * (20 - filled)
    progress = f"{closed_count / total:.1%}" if total else "No issues tracked"
    prog_lines = [
        f"\n**{progress}** · **{closed_count}/{total} project issues closed**\n\n",
        f"{bar}\n\n",
        f"Updated **{today}** · [Latest progress runs]({url}/actions/workflows/project-progress.yml). "
        "Each issue in the project scope counts once. Open and in-review issues remain below. "
        "GitHub refreshes the run summary on pushes, issue closures and reopenings, and PR status changes.\n\n",
        "| Part | Focus | Closed | Open issues |\n",
        "| --- | :---: | :---: | --- |\n",
    ]
    for p in parts:
        p_cards = [c for c in cards if c["part"] == p["label"]]
        p_closed = sum(1 for c in p_cards if is_closed(c["issue"]))
        p_color = "2e7d32" if p_closed == len(p_cards) else ("9aa0a6" if p_closed == 0 else "d4a72c")
        open_links = []
        for card in p_cards:
            issue = card["issue"]
            if is_closed(issue):
                continue
            links = f"[#{issue}]({url}/issues/{issue})"
            if issue in refs:
                pull_requests = ", ".join(f"[PR #{pr}]({url}/pull/{pr})" for pr in sorted(refs[issue]))
                links += f" (⏳ {pull_requests})"
            open_links.append(links)
        prog_lines.append(
            f"| **{p['name']}** | {p['rubric']} | "
            f"![{p_closed}/{len(p_cards)}](https://img.shields.io/badge/{p_closed}%2F{len(p_cards)}-closed-{p_color}?style=flat-square) | "
            f"{' '.join(open_links) or '—'} |\n"
        )
    prog_lines.append(
        "\n⏳ means an open pull request references the issue. To close an issue, "
        "verify its acceptance steps, link the evidence and record Liza's testing sign-off "
        "for any feature update. Carry the closing reference into the default-branch "
        "release PR or close the verified issue explicitly.\n"
    )

    # People summary + collapsible cards
    people_lines = [
        "\nFind your name, expand each issue card, and follow the acceptance steps. "
        f"Reference the issue in development PRs. GitHub uses `Closes #<number>` "
        f"for automatic closure when the PR targets and merges into the default branch. "
        f"[View your assigned issues on GitHub]({url}/issues?q=is%3Aopen+assignee%3A%40me).\n\n",
        "<sub>"
        + " &nbsp; ".join(f"{badge(k)} {v[2]}" for k, v in STATUS.items())
        + "</sub>\n\n",
        "| | Person | Open | Ready to verify | Not started | Jump to |\n",
        "| :---: | --- | :---: | :---: | :---: | --- |\n",
    ]
    for m in members:
        h = m["handle"]
        m_open = [c for c in cards if c["owner"] == h and not is_closed(c["issue"])]
        m_ready = sum(1 for c in m_open if c["status"] in ("merged", "review") or c["issue"] in refs)
        m_todo = sum(1 for c in m_open if c["status"] in ("todo", "urgent") and c["issue"] not in refs)
        anchor = h.lower()
        people_lines.append(
            f'| <img src="https://github.com/{h}.png?size=60" width="28"> | '
            f'**{m["name"]}** · {m["role"]} | {len(m_open)} | {m_ready} | {m_todo} | '
            f'[{m["name"].split()[0]}\'s issues](#{anchor}) |\n'
        )

    people_lines.append(
        "\n### How to pick up an issue\n\n"
        "```bash\n"
        "git switch development && git pull\n"
        "git switch -c feature/10-driver-map\n"
        "# ... complete the steps on your card and run tests ...\n"
        "git add -A && git commit -m \"feat: implement driver map (#10)\"\n"
        "git push -u origin feature/10-driver-map\n"
        "gh pr create --base development --fill   # include: Closes #10\n"
        "```\n\n"
    )

    for m in members:
        h = m["handle"]
        anchor = h.lower()
        m_open = [c for c in cards if c["owner"] == h and not is_closed(c["issue"])]
        people_lines.append(
            f'<h3 id="{anchor}"><img src="https://github.com/{h}.png?size=60" width="32" align="center"> {m["name"]}</h3>\n\n'
            f'{m["role"]} · [`{h}`](https://github.com/{h}) · **{len(m_open)} open** · '
            f'[Assigned issues on GitHub]({url}/issues?q=is%3Aopen+assignee%3A{h})\n\n'
        )
        for c in m_open:
            st = "review" if c["issue"] in refs else c["status"]
            steps_md = "\n".join(f"{i}. {s}" for i, s in enumerate(c["steps"], start=1))
            people_lines.append(
                f"<details>\n"
                f"<summary>{badge(st)} <b>#{c['issue']} · {c['title']}</b></summary>\n\n"
                f"| | |\n| --- | --- |\n"
                f"| **What it is** | {c['what']} |\n"
                f"| **Why it matters** | {c['why']} |\n"
                f"| **Already done** | {c['already_done']} |\n"
                f"| **Where to work** | {c['where']} |\n"
                f"| **How to run** | `{c['how_to_run']}` |\n"
                f"| **Done when** | {c['done_when']} |\n\n"
                f"**Steps**\n\n{steps_md}\n\n"
                f"[Open issue #{c['issue']} on GitHub →]({url}/issues/{c['issue']})\n\n"
                f"</details>\n\n"
            )

    return badge_html, "".join(prog_lines), "".join(people_lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true", help="Render from YAML without calling gh")
    parser.add_argument("--check", action="store_true", help="Exit 1 if README.md differs")
    parser.add_argument("--summary", action="store_true", help="Print a live project progress summary")
    args = parser.parse_args()
    if args.summary and (args.offline or args.check):
        parser.error("--summary requires live GitHub data and cannot be combined with --check")

    cfg = yaml.safe_load(CARDS_FILE.read_text(encoding="utf-8"))
    gh_issues: dict[int, dict] | None = None
    refs: dict[int, list[int]] = {}
    if not args.offline:
        try:
            gh_issues, refs = fetch_github(cfg["repo"])
        except (OSError, subprocess.CalledProcessError, ValueError) as exc:
            print(f"Could not refresh project progress from GitHub: {exc}", file=sys.stderr)
            return 1
        missing = sorted({card["issue"] for card in cfg["cards"]} - gh_issues.keys())
        if missing:
            print(f"GitHub did not return tracked issues {missing}.", file=sys.stderr)
            return 1

    badge_html, progress_md, people_md = render_sections(cfg, gh_issues, refs)
    if args.summary:
        print("# Project progress\n" + progress_md)
        return 0

    original = README.read_text(encoding="utf-8")
    updated = replace_block(original, "badge", badge_html)
    updated = replace_block(updated, "progress", progress_md)
    updated = replace_block(updated, "people", people_md)

    if args.check:
        return 0 if updated == original else 1

    README.write_text(updated, encoding="utf-8")
    print("README.md updated.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
