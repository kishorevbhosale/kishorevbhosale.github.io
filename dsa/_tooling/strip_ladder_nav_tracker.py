#!/usr/bin/env python3
"""Remove Topics nav bar and Progress Tracker from design/pages/dsa ladder HTML."""
from __future__ import annotations

import re
from pathlib import Path

DSA_PAGES = Path(__file__).resolve().parents[2] / "design/pages/dsa"

NAV_CSS = re.compile(
    r"\n\s*\.dsa-section-nav \{.*?\n\s*\.dsa-section-nav strong \{[^}]+\}\n",
    re.DOTALL,
)
NAV_HTML = re.compile(
    r'\n?<nav class="dsa-section-nav"[^>]*>.*?</nav>\n?',
    re.DOTALL,
)
TOC_PROGRESS = re.compile(
    r'<li><a href="#progress-tracker" id="toc-progress-tracker">Progress Tracker</a></li>\n',
)
PROGRESS_SECTION = re.compile(
    r"(?:\s*<hr />\s*)*"
    r'<h2 id="progress-tracker">Progress Tracker</h2>\s*'
    r"<table>.*?</table>\s*",
    re.DOTALL,
)
TRACKER_JS = re.compile(
    r"\n\s*// Editable, remembered progress-tracker cells\n"
    r"\s*const cells = load\(':tracker'\);\n"
    r"\s*document\.querySelectorAll\('h2\[id\]'\)\.forEach\(\(h\) => \{.*?\n\s*\}\);\n",
    re.DOTALL,
)


def clean_html(text: str, *, is_hub: bool) -> str:
    text = NAV_CSS.sub("\n", text)
    text = NAV_HTML.sub("\n", text)
    text = TOC_PROGRESS.sub("", text)
    text = PROGRESS_SECTION.sub("\n", text)
    text = TRACKER_JS.sub("\n", text)
    if is_hub:
        text = text.replace(
            "with the same hints, solutions, and progress tracker format as the original ladder.",
            "with the same hints and solutions as the original ladder.",
        )
        text = re.sub(
            r'<p class="topic-note">.*?</p>\n?',
            "",
            text,
            flags=re.DOTALL,
        )
    return text


def main() -> None:
    targets = sorted(DSA_PAGES.glob("practice-*.html")) + [DSA_PAGES / "dsa-practice-ladder.html"]
    for path in targets:
        if not path.is_file():
            continue
        original = path.read_text(encoding="utf-8")
        cleaned = clean_html(original, is_hub=path.name == "dsa-practice-ladder.html")
        if cleaned != original:
            path.write_text(cleaned, encoding="utf-8")
            print(f"Updated {path.name}")
        else:
            print(f"No changes {path.name}")


if __name__ == "__main__":
    main()