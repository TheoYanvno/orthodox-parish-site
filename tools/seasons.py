"""Which seasonal theme the website shows on a given day.

The same rule as src/lib/seasons.ts, checked by tests/seasons_cases.json. Fixed feasts and fasts are
written by their day in the Church's calendar; a parish on the Julian calendar keeps them 13 days later
on the civil calendar (1900 to 2099). Pascha, and everything that moves with it, is the same for both.

When several apply, the first group in the priority list wins (by default: Holy Week and Pascha, then the
major feasts, then the parish's patronal feast, then the fasting and festive seasons). A theme the clergy
turned off is skipped, and the next one that applies is used; with nothing left, the ordinary theme.
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

DATA = json.loads((Path(__file__).resolve().parent.parent / "src" / "data" / "seasons.json").read_text(encoding="utf-8"))
JULIAN_OFFSET = 13


def pascha(year: int) -> date:
    """Orthodox Pascha as a civil date (Meeus's Julian computus plus 13 days, valid 1900 to 2099)."""
    a, b, c = year % 4, year % 7, year % 19
    d = (19 * c + 15) % 30
    e = (2 * a + 4 * b - d + 34) % 7
    month, day = divmod(d + e + 114, 31)
    return date(year, month, day + 1) + timedelta(days=JULIAN_OFFSET)


def _between(md: tuple[int, int], start: tuple[int, int], end: tuple[int, int]) -> bool:
    """A month-day inside a range of the Church year; a range can run over New Year (Dec 25 to Jan 4)."""
    return start <= md <= end if start <= end else md >= start or md <= end


# Fixed days by the Church calendar: (theme, group, first day, last day), the feast through its leave-taking.
FIXED = [
    ("nativity", "feasts", (12, 25), (1, 4)),
    ("theophany", "feasts", (1, 5), (1, 14)),
    ("theotokos", "feasts", (3, 25), (3, 26)),     # the Annunciation
    ("transfiguration", "feasts", (8, 6), (8, 13)),
    ("theotokos", "feasts", (8, 15), (8, 23)),     # the Dormition
    ("theotokos", "feasts", (9, 8), (9, 12)),      # the Nativity of the Theotokos
    ("cross", "feasts", (9, 14), (9, 21)),
    ("theotokos", "feasts", (11, 21), (11, 25)),   # the Entry into the Temple
    ("dormitionFast", "seasons", (8, 1), (8, 14)),
    ("nativityFast", "seasons", (11, 15), (12, 24)),
]

# Days that move with Pascha: (theme, group, first, last), counted in days from Pascha.
MOVABLE = [
    ("lazarusPalm", "holy", -8, -7),
    ("holyWeek", "holy", -6, -1),
    ("pascha", "holy", 0, 38),          # Bright Week and the Paschal season, to the leave-taking
    ("ascension", "feasts", 39, 48),
    ("pentecost", "feasts", 49, 56),    # through the Sunday of All Saints
    ("preLent", "seasons", -70, -49),   # the Publican and the Pharisee to Forgiveness Sunday
    ("greatLent", "seasons", -48, -9),  # Clean Monday to the Friday before Lazarus Saturday
]


def candidates(day: date, calendar: str = "new", patron: str | None = None) -> list[tuple[str, str]]:
    """Every theme that applies on this civil day, as (theme, group)."""
    church = day - timedelta(days=JULIAN_OFFSET) if calendar == "old" else day
    md = (church.month, church.day)
    n = (day - pascha(day.year)).days
    out = [(t, g) for t, g, a, b in MOVABLE if a <= n <= b]
    out += [(t, g) for t, g, a, b in FIXED if _between(md, a, b)]
    # The Apostles' Fast: from the Monday after All Saints to the day before Sts. Peter and Paul (June 29).
    # In a year when Pascha comes late it is short, and on the Revised Julian calendar it can vanish.
    if n >= 57 and md <= (6, 28):
        out.append(("apostlesFast", "seasons"))
    if patron:
        try:
            pm, pd = (int(x) for x in str(patron).split("-"))
            if md == (pm, pd):
                out.append(("patronal", "patronal"))
        except ValueError:
            pass
    return out


def season(day: date, calendar: str = "new", patron: str | None = None, settings: dict | None = None) -> str:
    """The theme to show: settings is parish.json's "seasons" ({"on", "off", "priority"})."""
    settings = settings or {}
    if settings.get("on") is False:
        return "ordinary"
    off = set(settings.get("off") or [])
    order = list(settings.get("priority") or DATA["priority"])
    order += [g for g in DATA["priority"] if g not in order]
    found = [c for c in candidates(day, calendar, patron) if c[0] not in off]
    for group in order:
        for theme, g in found:
            if g == group:
                return theme
    return "ordinary"


if __name__ == "__main__":
    import sys
    when = date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else date.today()
    style = sys.argv[2] if len(sys.argv) > 2 else "new"
    print(when, style, season(when, style))
