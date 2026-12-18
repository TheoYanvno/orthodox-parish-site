"""Protections against a concern being covered up, the same as src/lib/safeguarding.ts (tests/safeguarding_cases.json).

- People named in an open concern are frozen: no one, the rector and the bishop included, can change their role
  or account, or close it, until the safeguarding person closes the concern.
- People named in an open concern can't open the chat archive (a conflict of interest).
- The safeguarding person can't be replaced while any concern is open.
- A concern from the youth room, or one that names a member of the clergy, is copied to the outside
  safeguarding contact (the diocese), so it never rests with the parish alone.
"""
from __future__ import annotations

import json
from pathlib import Path

DATA = json.loads((Path(__file__).resolve().parent.parent / "src" / "data" / "roles.json").read_text(encoding="utf-8"))
CLERGY = {r["id"] for r in DATA["roles"] if r.get("clergy")} | set(DATA["aliases"])


def open_concerns(items: list[dict]) -> list[dict]:
    return [i for i in items if i.get("kind") == "concern" and not i.get("closed")]


def frozen_ids(items: list[dict]) -> set[str]:
    return {n for c in open_concerns(items) for n in c.get("named", [])}


def is_frozen(person: dict | None, items: list[dict]) -> bool:
    return bool(person and person.get("id")) and person["id"] in frozen_ids(items)


def may_open_archive(person: dict | None, allowed: bool, items: list[dict]) -> bool:
    return allowed and not is_frozen(person, items)


def may_replace_safeguarding(items: list[dict]) -> bool:
    return not open_concerns(items)


def needs_outside_copy(concern: dict, people: list[dict]) -> bool:
    if concern.get("room") == "youth":
        return True
    by_id = {p.get("id"): p for p in people}
    return any(n in by_id and not by_id[n].get("parentId") and (by_id[n].get("role") or "") in CLERGY
               for n in concern.get("named", []))
