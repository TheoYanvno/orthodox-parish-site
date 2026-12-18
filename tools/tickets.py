"""Support tickets: problems and update requests that Leaf takes down on a parish site.

A problem goes to the site maker. An update request goes to the clergy to approve first; one from the clergy
goes straight to the site maker (ticket_intent, ticket_route).

Each ticket gets a number (PS-1001, PS-1002, ...), a priority from its kind (src/data/tickets.json),
and a promised answer time. The queue is worked urgent first, then oldest first.

    python tools/tickets.py queue tickets.json    show a saved list of tickets in the order to work them
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime
from pathlib import Path

RULES = json.loads((Path(__file__).resolve().parent.parent / "src" / "data" / "tickets.json").read_text(encoding="utf-8"))
KINDS = {k["id"]: k for k in RULES["kinds"]}
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def ticket_number(n: int) -> str:
    return f"{RULES['prefix']}-{1000 + n}"


def check(ticket: dict) -> list[str]:
    """What is missing or wrong with a ticket before it is sent."""
    problems = []
    if ticket.get("kind") not in KINDS:
        problems.append("Choose what kind of request this is.")
    if not ticket.get("name", "").strip():
        problems.append("Add your name.")
    if not EMAIL.match(ticket.get("email", "")):
        problems.append("Add an email address so we can reply.")
    if len(ticket.get("details", "").strip()) < 10:
        problems.append("Tell us a little more about it (at least a sentence).")
    return problems


def priority(ticket: dict) -> str:
    """The kind sets the priority; anything that mentions Sunday, today or the livestream being down moves up to urgent."""
    level = KINDS[ticket["kind"]]["priority"]
    text = ticket.get("details", "").lower()
    if level in ("high", "normal") and re.search(r"\b(today|tonight|this sunday|livestream (is )?down|can'?t log ?in)\b", text):
        return "urgent"
    return level


def answer_time(level: str) -> str:
    return RULES["priorities"][level]["answer"]


def queue(tickets: list[dict]) -> list[dict]:
    """Open tickets, most urgent first, then oldest first."""
    rank = {p: i for i, p in enumerate(RULES["order"])}
    open_ones = [t for t in tickets if t.get("status", "open") == "open"]
    return sorted(open_ones, key=lambda t: (rank[priority(t)], t.get("created", "")))


UPDATE = [re.compile(p, re.I) for p in RULES["leaf"]["update"]]
PROBLEM = [re.compile(p, re.I) for p in RULES["leaf"]["problem"]]


def ticket_intent(text: str) -> str | None:
    """"update", "problem" or None: whether a message asks Leaf to file a ticket."""
    t = text.lower()
    if any(r.search(t) for r in UPDATE):
        return "update"
    if any(r.search(t) for r in PROBLEM):
        return "problem"
    return None


CLERGY = {"clergy", "bishop", "rector", "priest", "deacon"}  # the roles in src/data/roles.json marked clergy


def ticket_route(kind: str, role: str = "") -> str:
    """Who receives it: "site" (the site maker) or "clergy" (to approve an update first)."""
    return "clergy" if kind == "update" and role not in CLERGY else "site"


def ticket_kind(kind: str, details: str) -> str:
    """The ticket kind (and so its priority) for what Leaf was told."""
    if kind == "problem":
        return RULES["leaf"]["kinds"]["problem"]
    return RULES["leaf"]["kinds"]["schedule"] if re.search(RULES["leaf"]["scheduleWords"], details, re.I) else RULES["leaf"]["kinds"]["update"]


def main() -> None:
    if len(sys.argv) == 3 and sys.argv[1] == "queue":
        tickets = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
        for t in queue(tickets):
            level = priority(t)
            print(f"{t.get('number', '?'):8} {RULES['priorities'][level]['name']:7} {KINDS[t['kind']]['name']}: {t['details'][:60]}")
        return
    print(__doc__)


if __name__ == "__main__":
    main()
