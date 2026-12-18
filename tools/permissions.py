"""Who can do what, following the order of an Orthodox parish (src/data/roles.json).

A person can change only the people below them in their own parish. The rector (the parish priest) can change
everything about anyone in his parish, himself included; the bishop, anyone in his diocese. The site uses the
same rules (src/lib/permissions.ts); tests/permission_cases.json checks both. Confidential safeguarding concerns
are never opened this way: they go only to the safeguarding person.

    python tools/permissions.py          prints the roles, in order, and what each can open
"""

from __future__ import annotations

import json
from pathlib import Path

DATA = json.loads((Path(__file__).resolve().parent.parent / "src" / "data" / "roles.json").read_text(encoding="utf-8"))
ROLES = DATA["roles"]
BY_ID = {r["id"]: r for r in ROLES}


def role_of(p: dict | None) -> dict:
    """The role a person holds (old accounts said "clergy" for the parish priest; a child's account is Seedlings)."""
    p = p or {}
    rid = "youth" if p.get("parentId") else DATA["aliases"].get(p.get("role") or "", p.get("role") or "member")
    return BY_ID.get(rid, BY_ID["member"])


def _active(p: dict | None) -> bool:
    return bool(p) and p.get("approved", True) is not False and not p.get("deactivated")


def is_clergy(p: dict | None) -> bool:
    return bool(p) and role_of(p)["clergy"]


def is_head_clergy(p: dict | None, head_deacon: str | None = None) -> bool:
    """The head clergy, who can write privately to the head clergy of other parishes: the bishop, each parish's
    rector, and the deacon each parish names as its head deacon (head_deacon: that parish's setting)."""
    if not _active(p):
        return False
    rid = role_of(p)["id"]
    return rid in ("bishop", "rector") or (rid == "deacon" and bool(head_deacon) and p.get("id") == head_deacon)


def can_open(p: dict | None, section: str) -> bool:
    """Whether this person may open this part of the parish office."""
    if not _active(p):
        return False
    office = role_of(p)["office"]
    return "*" in office or section in office


def can_edit(actor: dict | None, target: dict | None) -> bool:
    """The bishop anyone; the rector anyone in his parish but the bishop; anyone else with People in the office,
    only people of lower rank in their own parish."""
    if not _active(actor) or not target:
        return False
    a = role_of(actor)
    if a["id"] == "bishop":
        return True
    if actor.get("home") != target.get("home") or role_of(target)["id"] == "bishop":
        return False
    if a["id"] == "rector":
        return True
    return can_open(actor, "people") and a["rank"] > role_of(target)["rank"]


def assignable(actor: dict | None) -> list[str]:
    """The roles this person may give someone."""
    if not _active(actor):
        return []
    a = role_of(actor)
    if a["id"] == "bishop":
        return [r["id"] for r in ROLES]
    if a["id"] == "rector":
        return [r["id"] for r in ROLES if r["id"] != "bishop"]
    if not can_open(actor, "people"):
        return []
    return [r["id"] for r in ROLES if r["rank"] < a["rank"]]


def main() -> None:
    for r in ROLES:
        office = "everything" if "*" in r["office"] else ", ".join(r["office"]) or "no parish office"
        print(f'{r["rank"]:>3}  {r["name"]:<26} {office}')


if __name__ == "__main__":
    main()
