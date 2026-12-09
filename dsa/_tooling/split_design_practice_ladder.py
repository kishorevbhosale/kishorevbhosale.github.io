#!/usr/bin/env python3
"""Split design/pages/dsa/dsa-practice-ladder.html into per-topic files."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LADDER = ROOT / "design/pages/dsa/dsa-practice-ladder.html"

SECTIONS = [
    ("practice-arrays-strings.html", "concept-arrays-strings", "Arrays &amp; Strings"),
    ("practice-hashing.html", "concept-hashing", "Hashing"),
    ("practice-two-pointers.html", "concept-two-pointers", "Two Pointers"),
    ("practice-sliding-window.html", "concept-sliding-window", "Sliding Window"),
    ("practice-binary-search.html", "concept-binary-search", "Binary Search"),
    ("practice-prefix-sum.html", "concept-prefix-sum-difference-array", "Prefix Sum &amp; Difference Array"),
    ("practice-linked-list.html", "concept-linked-list", "Linked List"),
    ("practice-sorting-greedy.html", "concept-sorting-greedy", "Sorting &amp; Greedy"),
    ("practice-trees-bst.html", "concept-trees-bst", "Trees &amp; BST"),
    ("practice-bfs-dfs.html", "concept-bfs-dfs", "BFS &amp; DFS"),
    ("practice-heap.html", "concept-heap-priority-queue", "Heap &amp; Priority Queue"),
    ("practice-monotonic-stack.html", "concept-monotonic-stack-queue", "Monotonic Stack &amp; Queue"),
]

def split_head(html: str) -> str:
    return re.match(r"(.*?)</head>\s*", html, re.DOTALL).group(1) + "</head>\n"


def split_scripts(html: str) -> str:
    m = re.search(r"(<script>\s*\(\(\) => \{.*?</script>\s*<script type=\"module\">.*?</script>)", html, re.DOTALL)
    return m.group(1) if m else ""


def build_section_toc(section_html: str) -> str:
    lines = ['<nav id="TOC" role="doc-toc">\n<ul>\n']
    for h3 in re.finditer(r'<h3 id="([^"]+)">(Practice Ladder: [^<]+)</h3>', section_html):
        lid, ltitle = h3.group(1), h3.group(2)
        start = h3.end()
        next_h3 = re.search(r'<h3 id="', section_html[start:])
        end = start + next_h3.start() if next_h3 else len(section_html)
        block = section_html[start:end]
        lines.append(f'<li><a href="#{lid}" id="toc-{lid}">{ltitle}</a>\n<ul>\n')
        for pid, ptitle in re.findall(r'<h4 id="([^"]+)">(P\d+\. [^<]+)</h4>', block):
            lines.append(f'<li><a href="#{pid}" id="toc-{pid}">{ptitle}</a></li>\n')
        lines.append("</ul></li>\n")
    lines.append("</ul>\n</nav>\n")
    return "".join(lines)


def problem_numbers(section_html: str) -> set[int]:
    nums = set()
    for m in re.finditer(r"<h4[^>]*>P(\d+)\.", section_html):
        nums.add(int(m.group(1)))
    return nums


def extract_sections(html: str) -> dict[str, str]:
    body_m = re.search(r"<body>\s*", html)
    prog_m = re.search(r'<h2 id="progress-tracker">', html)
    script_m = re.search(r"<script>\s*\(\(\) =>", html)
    if not body_m:
        raise SystemExit("Could not locate body")
    if prog_m:
        main_end = prog_m.start()
    elif script_m:
        main_end = script_m.start()
    else:
        raise SystemExit("Could not locate section boundary")
    main = html[body_m.end() : main_end]
    out: dict[str, str] = {}
    for i, (fname, cid, _label) in enumerate(SECTIONS):
        pat = f'<h2 id="{cid}">'
        start = main.find(pat)
        if start < 0:
            raise SystemExit(f"Missing section {cid}")
        if i + 1 < len(SECTIONS):
            next_cid = SECTIONS[i + 1][1]
            end = main.find(f'<h2 id="{next_cid}">')
        else:
            end = len(main)
        out[fname] = main[start:end].rstrip()
    return out


def title_for(label: str) -> str:
    plain = label.replace("&amp;", "&")
    return f"DSA Practice — {plain}"


def build_hub_body() -> str:
    items = []
    for fname, _cid, label in SECTIONS:
        link = f'index.html#design/pages/dsa/{fname}'
        items.append(
            f'<li><a href="{link}" onclick="loadPage(event)"><strong>{label}</strong> — Level 1 &amp; Level 2 problems</a></li>'
        )
    return f"""
<h1 id="dsa-practice-ladder">DSA Practice Ladder</h1>
<p>151 unique interview problems grouped by topic. Each page keeps <strong>Level 1 (Easy)</strong> and <strong>Level 2 (Medium)</strong> together with the same hints and solutions as the original ladder.</p>
<hr />
<h2 id="topics">Topics</h2>
<ol class="topic-index">
{''.join(items)}
</ol>
"""


def main() -> None:
    html = LADDER.read_text(encoding="utf-8")
    head = split_head(html)
    scripts = split_scripts(html)
    sections = extract_sections(html)

    for fname, cid, label in SECTIONS:
        sec = sections[fname]
        toc = build_section_toc(sec)
        nums = problem_numbers(sec)
        title = title_for(label)
        new_head = re.sub(r"<title>[^<]*</title>", f"<title>{title}</title>", head, count=1)
        body = (
            "<body>\n"
            + toc
            + f'<h1 id="topic-{cid}">DSA Practice — {label}</h1>\n'
            + f'<p>Part of the <a href="index.html#design/pages/dsa/dsa-practice-ladder.html" onclick="loadPage(event)">DSA Practice Ladder</a>. '
            + "Level 1 and Level 2 problems for this topic are on this page.</p>\n"
            + "<hr />\n"
            + sec
            + "\n"
            + scripts
            + "\n</body>\n</html>\n"
        )
        out_path = LADDER.parent / fname
        out_path.write_text(new_head + body, encoding="utf-8")
        print(f"Wrote {out_path.name} ({len(nums)} problems)")

    hub_head = re.sub(
        r"<title>[^<]*</title>",
        "<title>DSA Practice Ladder — All Topics</title>",
        head,
        count=1,
    )
    hub_body = "<body>\n" + build_hub_body() + "\n" + scripts + "\n</body>\n</html>\n"
    LADDER.write_text(hub_head + hub_body, encoding="utf-8")
    print("Updated hub dsa-practice-ladder.html")


if __name__ == "__main__":
    main()