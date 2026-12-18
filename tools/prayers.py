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


def reviewed(occasions: list[dict], review: dict | None = None, only_approved: bool = False) -> list[dict]:
    """The prayers Leaf may use, the same as src/lib/prayers.ts: removed ones go, edits apply, the clergy's own
    are added (their words are the intercession), and with only_approved only approved prayers and their own stay."""
    review = review or {}
    removed = set(review.get("removed", []))
    approved = set(review.get("approved", []))
    edited = review.get("edited", {})
    kept = []
    for o in occasions:
        if o["number"] in removed or (only_approved and o["number"] not in approved):
            continue
        e = edited.get(str(o["number"]))
        if e:
            o = {**o, "title": e.get("title") or o["title"], "prayer": e.get("prayer") or o["prayer"],
                 "intercession": e.get("prayer") or o["intercession"]}
        kept.append(o)
    own = [{**a, "intercession": a["prayer"], "own": True} for a in review.get("added", []) if a["number"] not in removed]
    return kept + own


def pick(request: str, data: dict | None = None, review: dict | None = None, only_approved: bool = False) -> dict | None:
    """The occasion that best fits the request, or None when nothing fits."""
    data = data or load()
    best, best_score = None, 0.0
    for o in reviewed(data["occasions"], review, only_approved):
        s = score(request, o["keywords"])
        if s > best_score:
            best, best_score = o, s
    return best


INTENTION = re.compile(r"(Receive this intention before You: )(.*?)(\. Grant)")


def for_person(intention: str, name: str) -> str:
    """Rewords a first-person intention for someone else: the first mention becomes their name
    ("sustain me" -> "sustain Maria", "my tongue" -> "Maria's tongue"), later ones "they", "them" and "their"."""
    named = False
    words = re.split(r"(\W+)", intention)
    out = []
    i = 0
    while i < len(words):
        w = words[i]
        if w in ("me", "my", "I", "myself"):
            if w == "myself":
                out.append("themselves")
            elif not named:
                named = True
                out.append(name if w in ("me", "I") else f"{name}'s")
                if w == "I" and i + 2 < len(words) and re.fullmatch(r"[a-z]+", words[i + 2]):
                    out.append(words[i + 1])
                    verb = words[i + 2]
                    out.append(verb + ("es" if verb.endswith(("s", "sh", "ch", "x")) else "s"))
                    i += 3
                    continue
            else:
                out.append({"me": "them", "my": "their", "I": "they"}[w])
        else:
            out.append(w)
        i += 1
    return "".join(out)


def intercession_for(occasion: dict, name: str) -> str:
    """The occasion's intercession, prayed for a member by name, with the whole room asking to serve ("Show us")."""
    text = INTENTION.sub(lambda m: m[1] + for_person(m[2], name) + m[3], occasion["intercession"])
    return text.replace("Show me how", "Show us how")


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
