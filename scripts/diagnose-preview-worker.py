#!/usr/bin/env python3
"""Compare public compiled Worker snapshots; no secrets, network or deployment."""
import difflib
import hashlib
import json
import pathlib
import re
import sys


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compare(left, right):
    a = left.decode("utf-8").splitlines(keepends=True)
    b = right.decode("utf-8").splitlines(keepends=True)
    groups = []
    for tag, i, j, k, l in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        changed = a[i:j] + b[k:l]
        # Only recognize ordinary full-line comments; do not infer JS semantics.
        comment_lines = all(not x.strip() or x.lstrip().startswith("//") for x in changed)
        generated_path_comments = bool(changed) and all(
            re.fullmatch(r"\s*//\s+[^\r\n]*?(?:\.wrangler[/\\]tmp[/\\]|pages-functions|functionsRoutes|pages-)[^\r\n]*\s*", x)
            for x in changed
        )
        groups.append({
            "leftLines": [i + 1, j], "rightLines": [k + 1, l],
            "leftCount": j - i, "rightCount": l - k,
            "commentLinesOnly": comment_lines,
            "generatedPathCommentPattern": generated_path_comments,
            "leftSha256": digest("".join(a[i:j]).encode()),
            "rightSha256": digest("".join(b[k:l]).encode()),
        })
    return {
        "leftSha256": digest(left), "rightSha256": digest(right),
        "leftBytes": len(left), "rightBytes": len(right),
        "exactlyEqual": left == right,
        "changedGroups": len(groups),
        "commentLinesOnly": bool(groups) and all(g["commentLinesOnly"] for g in groups),
        "generatedPathCommentPatternOnly": bool(groups) and all(g["generatedPathCommentPattern"] for g in groups),
        "groups": groups[:100],
    }


if __name__ == "__main__":
    root = pathlib.Path(sys.argv[1])
    baseline = (root / "baseline.js").read_bytes()
    candidate = (root / "candidate.js").read_bytes()
    repeat = (root / "repeat.js").read_bytes()
    report = {"baselineToCandidate": compare(baseline, candidate),
              "candidateToRepeat": compare(candidate, repeat)}
    # This is diagnostic evidence, not an alternative release gate.
    with (root / "report.json").open("x", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, separators=(",", ":")))
