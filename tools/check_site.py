"""Checks a parish's settings before the site is built: required fields, the calendar setting,
the weekly schedule and that every picture the site refers to exists.

Run it with:  python tools/check_site.py      (or: npm run check)
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
IMG = ROOT / "public" / "img"

REQUIRED = ["name", "shortName", "calendar", "address", "phone", "email", "schedule"]


# Reminders that don't stop a build (the demo runs before the clergy approve), but must be done before going live.
notes: list[str] = []


def check() -> list[str]:
    problems: list[str] = []
    notes.clear()
    parish = json.loads((DATA / "parish.json").read_text(encoding="utf-8"))

    for key in REQUIRED:
        if not parish.get(key):
            problems.append(f"parish.json is missing '{key}'")

    if parish.get("calendar") not in ("new", "old"):
        problems.append("parish.json 'calendar' must be \"new\" or \"old\"")

    for i, s in enumerate(parish.get("schedule", [])):
        if s.get("day") not in range(7):
            problems.append(f"schedule {i + 1}: 'day' must be 0 (Sunday) to 6 (Saturday)")
        if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(s.get("time", ""))):
            problems.append(f"schedule {i + 1}: 'time' must look like 09:30 or 17:00")
        if not s.get("name"):
            problems.append(f"schedule {i + 1}: needs a 'name'")

    for key in ("members", "tickets"):
        if not isinstance(parish.get("features", {}).get(key), bool):
            problems.append(f"parish.json 'features' needs \"{key}\": true or false")

    for i, v in enumerate(parish.get("volunteer", [])):
        if not v.get("name") or not v.get("what"):
            problems.append(f"volunteer {i + 1}: needs a 'name' and 'what'")
        if v.get("url") and not str(v["url"]).startswith("https://"):
            problems.append(f"volunteer {i + 1}: 'url' should start with https://")

    terms = parish.get("terms", {})
    if parish.get("features", {}).get("members") and not (terms.get("approvedBy") and terms.get("approvedOn")):
        notes.append("The terms and agreements for accounts are not yet approved by the clergy (parish office page). "
                     "Approve them before the site goes live.")
    if parish.get("features", {}).get("youth") and not parish.get("safeguarding", {}).get("email"):
        problems.append("Seedlings is on but there is no safeguarding contact: add one under 'safeguarding'.")

    titles = parish.get("chat", {}).get("titles", [])
    if not all(isinstance(t, str) and 0 < len(t) <= 24 for t in titles):
        problems.append("parish.json chat 'titles' must be short names such as \"Priest\" or \"Youth leader\"")

    channel = parish.get("youtubeChannelId", "")
    if channel and not re.fullmatch(r"UC[\w-]{22}", channel):
        problems.append("parish.json 'youtubeChannelId' should start with UC and be 24 characters long")

    for m in parish.get("ministries", []):
        if m.get("image") and not (IMG / f"{m['image']}.jpg").exists():
            problems.append(f"ministry '{m['name']}': picture public/img/{m['image']}.jpg not found")

    for name in json.loads((DATA / "engravings.json").read_text(encoding="utf-8")):
        if not (IMG / f"{name}.jpg").exists():
            problems.append(f"engraving public/img/{name}.jpg not found")

    for saint in json.loads((DATA / "saints.json").read_text(encoding="utf-8")):
        if not (IMG / "saints" / f"{saint['id']}.webp").exists():
            problems.append(f"saint picture public/img/saints/{saint['id']}.webp not found")

    if not (DATA / "leaf.json").exists():
        problems.append("src/data/leaf.json is missing: run  python tools/build_leaf.py")

    if not (DATA / "calendar.json").exists():
        problems.append("src/data/calendar.json is missing: run  python tools/build_calendar.py")

    return problems


def main() -> None:
    problems = check()
    if problems:
        print("Found problems:")
        for p in problems:
            print("  -", p)
        sys.exit(1)
    print("Parish settings look good.")
    for n in notes:
        print("  Before going live:", n)


if __name__ == "__main__":
    main()
