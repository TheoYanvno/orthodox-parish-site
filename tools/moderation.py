"""The members' chat moderator: checks a message for curse words and harmful or hurtful language
before it is posted. The word lists live in src/data/moderation.json, which the site reads too.

    python tools/moderation.py "your message here"

On a parish's live chat this check runs on the server, where a user cannot switch it off,
and the website runs the same rules first so people see the answer straight away.
"""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

RULES_FILE = Path(__file__).resolve().parent.parent / "src" / "data" / "moderation.json"


@dataclass
class Verdict:
    allowed: bool
    category: str | None = None
    action: str | None = None  # "block", "block_and_report" or "support"
    message: str | None = None
    match: str | None = None


def normalize(text: str, lookalikes: dict[str, str]) -> str:
    """Lowercase, undo look-alike characters, drop apostrophes and turn everything else that is not a letter into spaces."""
    text = text.lower().replace("’", "'")
    text = "".join(lookalikes.get(ch, ch) for ch in text)
    text = text.replace("'", "")
    text = re.sub(r"[^a-z]+", " ", text)
    # Join letters typed with spaces or dots between them ("f u c k" or "f.u.c.k") back into one word.
    text = re.sub(r"\b(?:[a-z] ){2,}[a-z]\b", lambda m: m.group(0).replace(" ", ""), text)
    return " " + " ".join(text.split()) + " "


def phrase_pattern(phrase: str) -> re.Pattern:
    """Whole-word pattern in which every letter may be repeated ("fuuuck", "stuuupid")."""
    words = re.sub(r"[^a-z ]", "", phrase.lower().replace("'", "")).split()
    body = r" +".join("".join(re.escape(c) + "+" for c in w) for w in words)
    return re.compile(r"(?<![a-z])" + body + r"(?![a-z])")


@lru_cache(maxsize=1)
def load_rules() -> tuple[dict, list]:
    rules = json.loads(RULES_FILE.read_text(encoding="utf-8"))
    compiled = []
    for name in rules["order"]:
        cat = rules["categories"][name]
        terms = cat.get("phrases", []) + cat.get("words", [])
        raw = [(p, re.compile(p)) for p in cat.get("patterns", [])]  # checked on the message as typed
        compiled.append((name, cat, [(t, phrase_pattern(t)) for t in terms], raw))
    return rules, compiled


def check_message(text: str, allow: tuple[str, ...] = ()) -> Verdict:
    """allow: categories this room permits (the clergy's Trunk allows "contact": phone numbers and emails)."""
    rules, compiled = load_rules()
    clean = normalize(text, rules["lookalikes"])
    for name, cat, patterns, raw in compiled:
        if name in allow:
            continue
        for term, pattern in patterns:
            if pattern.search(clean):
                return Verdict(False, name, cat["action"], cat["message"], term)
        for term, pattern in raw:
            if pattern.search(text):
                return Verdict(False, name, cat["action"], cat["message"], term)
    return Verdict(True)


def alert_recipients(category: str | None, youth: bool, has_parent: bool) -> list[str]:
    """Who Leaf tells about a message. Self-harm goes to the clergy, and for a Seedlings (youth) member also to
    the parent whose Branches account set theirs up. Sharing contact details goes to the moderators, and in
    Seedlings also to the safeguarding team."""
    alerts = json.loads(RULES_FILE.read_text(encoding="utf-8"))["alerts"]
    if not category:
        return []
    who = alerts.get(category + "Youth" if youth else category, alerts.get(category, []))
    return [r for r in who if r != "parent" or has_parent]


def main() -> None:
    text = " ".join(sys.argv[1:]) or input("Message: ")
    v = check_message(text)
    print("Allowed." if v.allowed else f"Not posted ({v.category}: '{v.match}'). {v.message}")


if __name__ == "__main__":
    main()
