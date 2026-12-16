"""Network accounts: how long someone has been a member, and the badges they have earned.

One account works on every parish site in the network; the member's home parish approves it.
A member earns a badge for each year of membership in which they shared at least one message
in the chat (src/data/badges.json names the badges). The site uses the same rules
(src/lib/membership.ts).

    python tools/membership.py 2023-03-01 2023-05-02 2024-07-19 2026-12-01
        (joined 2023-03-01, with chat messages on the other dates)
"""

from __future__ import annotations

import json
import sys
from datetime import date
from pathlib import Path

BADGES = Path(__file__).resolve().parent.parent / "src" / "data" / "badges.json"


def months_between(start: date, end: date) -> int:
    months = (end.year - start.year) * 12 + (end.month - start.month)
    return months - 1 if end.day < start.day else months


def member_for(since: date, today: date) -> str:
    """'Member for 3 years, 2 months', 'Member for 5 months' or 'New member'."""
    months = max(0, months_between(since, today))
    years, rest = divmod(months, 12)
    parts = []
    if years:
        parts.append(f"{years} year{'s' if years != 1 else ''}")
    if rest:
        parts.append(f"{rest} month{'s' if rest != 1 else ''}")
    return "Member for " + ", ".join(parts) if parts else "New member"


def membership_year(since: date, day: date) -> int:
    """1 for the first twelve months after joining, 2 for the next twelve, and so on (0 before joining)."""
    if day < since:
        return 0
    return months_between(since, day) // 12 + 1


def badge(year: int) -> dict:
    data = json.loads(BADGES.read_text(encoding="utf-8"))
    for b in data["badges"]:
        if b["year"] == year:
            return b
    after = data["after"]
    return {"year": year, "name": after["name"].replace("{n}", str(year)), "icon": after["icon"], "verse": after["verse"]}


def badges_earned(since: date, post_dates: list[date], today: date) -> list[dict]:
    """One badge for every membership year with at least one chat message, oldest first."""
    years = sorted({membership_year(since, d) for d in post_dates if since <= d <= today})
    return [badge(y) for y in years if y > 0]


def tenure_badge(since: date, today: date, badge_year: int | None = None) -> dict:
    """The one icon shown beside a member's name: the badge for the membership year they are in now.
    The parish office can set the year by hand (badge_year), for someone who was a member long before
    the website had accounts."""
    if badge_year and badge_year > 0:
        return badge(int(badge_year))
    return badge(max(membership_year(since, today), 1))


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    since, *posts = (date.fromisoformat(a) for a in sys.argv[1:])
    today = date.today()
    print(member_for(since, today), tenure_badge(since, today)["icon"])
    for b in badges_earned(since, posts, today):
        print(f"  {b['icon']} Year {b['year']}: {b['name']}")


if __name__ == "__main__":
    main()
