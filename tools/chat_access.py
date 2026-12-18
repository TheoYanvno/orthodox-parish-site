"""Who may use which chat room. The rules live in src/data/parish.json under "chat", and the site
applies the same rules (src/lib/access.ts).

- Branches, the network chat, is for adults: members 18 or older.
- Seedlings, the youth room, is for members 13 to 17. Nobody 18 or older can join or post there.
- Youth leaders, adults the priest appoints and the parish has screened under its diocese's
  safe-environment policy, can read the youth room and remove messages, but cannot post in it.
  Set "youthMonitors" to false to turn this off.
- The Trunk is the clergy's own room: the parish's priests and deacons, to talk with one another and
  share announcements. No one else can read it.
- Every account is approved by the parish, which confirms the person's age; members under 18
  also need a parent's or guardian's consent.
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

PARISH = Path(__file__).resolve().parent.parent / "src" / "data" / "parish.json"


def age_on(birthdate: date, today: date) -> int:
    return today.year - birthdate.year - ((today.month, today.day) < (birthdate.month, birthdate.day))


def rules() -> dict:
    return json.loads(PARISH.read_text(encoding="utf-8"))["chat"]


def access(room: str, birthdate: date, today: date, *, approved: bool, parent_consent: bool = False,
           youth_leader: bool = False, paused: bool = False, chat: dict | None = None,
           home: str | None = None, site: str | None = None, clergy: bool = False) -> str:
    """Returns "post", "monitor" (read and remove only) or "none". A paused or closed account (by a guardian
    or a moderator) gets nothing."""
    chat = chat or rules()
    if not approved or paused:
        return "none"
    if home and site and home != site:  # a member of another parish, visiting with their account
        return "none"
    age = age_on(birthdate, today)
    if room == "trunk":
        return "post" if clergy and age >= chat["adultMinAge"] else "none"
    if room == "network":
        return "post" if age >= chat["adultMinAge"] else "none"
    if room == "youth":
        youth = chat["youth"]
        if youth["minAge"] <= age <= youth["maxAge"]:
            return "post" if parent_consent else "none"
        if youth_leader and age >= chat["adultMinAge"] and chat.get("youthMonitors", True):
            return "monitor"
        return "none"
    return "none"
