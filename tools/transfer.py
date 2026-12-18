"""Moving to another parish, the same as src/lib/transfer.ts (tests/transfer_cases.json).

One account works on every parish website built from the template, but a person belongs to one parish at a time.
Signed in on another parish's site they are a visitor and can ask to join; once that parish approves, it becomes
their parish: they get its chat and leave their old parish's. Seedlings children move with them and are approved
again by a youth leader there. Roles stay behind, except the bishop's. Someone named in an open safeguarding
concern can't move until it is closed.
"""
from __future__ import annotations

from safeguarding import is_frozen


def is_visitor(p: dict | None, site: str) -> bool:
    return bool(p) and bool(p.get("home")) and p["home"] != site


def join_check(p: dict | None, site: str, items: list[dict]) -> str:
    if not p or p.get("deactivated"):
        return "signed-out"
    if not is_visitor(p, site):
        return "member"
    if p.get("parentId"):
        return "child"
    if p.get("approved") is False:
        return "waiting-approval"
    if any(i.get("kind") == "join" and i.get("who") == p["id"] and i.get("home") == site and not i.get("done") for i in items):
        return "pending"
    if is_frozen(p, items):
        return "frozen"
    return "ok"


def transfer_changes(p: dict, site: str, children: list[dict], on: str) -> dict:
    out = {p["id"]: {"home": site, "role": "bishop" if p.get("role") == "bishop" else "member", "approved": True,
                     "paused": False, "movedFrom": p.get("home"), "movedOn": on}}
    for c in children:
        if c.get("parentId") == p["id"] and not c.get("deactivated"):
            out[c["id"]] = {"home": site, "approved": False, "movedFrom": c.get("home"), "movedOn": on}
    return out
