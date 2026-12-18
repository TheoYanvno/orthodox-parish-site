"""The saints Leaf knows (content/synaxarion.txt): who a saint is, when their feast is, name days, and the saints
of a given day. The site does the same in src/lib/saints.ts, tested with tests/saints_cases.json.

    python tools/saints.py "St. Nicholas"     who St. Nicholas is and when his feast is
"""
from __future__ import annotations

import json
import re
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "content" / "synaxarion.txt"
OUT = ROOT / "src" / "data" / "synaxarion.json"
DROP = {"st", "saint", "sts", "saints", "the", "of", "and", "holy", "great", "martyr", "apostle", "prophet", "venerable",
        "righteous", "hieromartyr", "equal", "to", "apostles", "glorious", "protomartyr", "archdeacon", "evangelist", "s"}


def parse(text: str) -> list[dict]:
    out = []
    for line in text.splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        month, day = (int(x) for x in parts[0].split("-"))
        out.append({"month": month, "day": day, "name": parts[1], "kind": parts[2], "lived": parts[3], "about": parts[4],
                    "names": [n.strip() for n in parts[5].split(",") if n.strip()] if len(parts) > 5 else []})
    return out


def norm(text: str) -> str:
    return " " + re.sub(r"[^a-z0-9]+", " ", text.lower().replace("’", "'").replace("'", "")).strip() + " "


def keys(s: dict) -> list[str]:
    """What a saint may be asked by: their full name without "St." and the like, the first name with its "of …",
    and each other form of the name (for name days)."""
    words = [w for w in norm(s["name"].split(";")[0]).split() if w not in DROP]
    out = [" ".join(words)] if words else []
    return out + [norm(n).strip() for n in s["names"]]


def find(question: str, saints: list[dict]) -> list[dict]:
    """The saints a question names, best first: the longest matching name wins, and the "St. …" entries come before
    other feasts with the same name."""
    q = norm(question)
    best, length = [], 0
    for s in saints:
        for k in keys(s):
            if k and f" {k} " in q:
                if len(k) > length:
                    best, length = [s], len(k)
                elif len(k) == length and s not in best:
                    best.append(s)
    return best


def on_day(saints: list[dict], when: date, calendar: str = "new") -> list[dict]:
    """The saints of a day. On the Julian ("old") calendar a feast falls 13 days later on the civil calendar."""
    d = when - timedelta(days=13) if calendar == "old" else when
    return [s for s in saints if (s["month"], s["day"]) == (d.month, d.day)]


def main() -> None:
    saints = parse(SOURCE.read_text(encoding="utf-8"))
    if len(sys.argv) > 1:
        for s in find(" ".join(sys.argv[1:]), saints):
            print(f"{s['name']} ({s['kind']}, {s['lived']}): {s['month']}/{s['day']}. {s['about']}")
        return
    OUT.write_text(json.dumps(saints, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)} ({len(saints)} saints and feasts)")


if __name__ == "__main__":
    main()
