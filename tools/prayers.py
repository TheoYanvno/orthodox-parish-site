"""Picks the prayer from the Abraham's Tree collection (src/data/prayers.json) that fits a request.

    python tools/prayers.py "for my mother's surgery on Friday"

A phrase that matches counts 2, a word 1, and a weak word ("~mom") 0.5, so "my mother's surgery" finds
Surgery rather than Parents. The site picks the same way (src/lib/prayers.ts); tests/prayer_cases.json
holds the requests both are checked against.
"""
import json
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "src" / "data" / "prayers.json"


def load() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


def normalize(text: str) -> str:
    text = text.lower().replace("’", "'")
    text = re.sub(r"'s\b", "", text)  # "mother's" -> "mother"
    return " " + re.sub(r"[^a-z0-9.\- ]+", " ", text) + " "


def score(request: str, keywords: list[str]) -> float:
    text = normalize(request)
    total = 0.0
    for k in keywords:
        weak = k.startswith("~")
        word = normalize(k.lstrip("~")).strip()
        if word and re.search(r"(?<![a-z0-9])" + re.escape(word) + r"(?![a-z0-9])", text):
            total += 0.5 if weak else (2 if " " in word else 1)
    return total


def pick(request: str, data: dict | None = None) -> dict | None:
    """The occasion that best fits the request, or None when nothing fits."""
    data = data or load()
    best, best_score = None, 0.0
    for o in data["occasions"]:
        s = score(request, o["keywords"])
        if s > best_score:
            best, best_score = o, s
    return best


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    o = pick(" ".join(sys.argv[1:]))
    if not o:
        print("No fitting prayer; Leaf offers its general prayer.")
        return
    print(f"{o['number']:03}. {o['title']}\n\n{o['prayer']}\n\nIntercession:\n{o['intercession']}")


if __name__ == "__main__":
    main()
