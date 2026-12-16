"""Builds the Church calendar the site uses: Pascha, the Great Feasts and the fasting seasons.

Writes src/data/calendar.json with every year from FIRST_YEAR to LAST_YEAR, worked out twice:
for parishes on the New (Revised Julian) Calendar and for parishes on the Old (Julian) Calendar.
All dates are civil (Gregorian) dates, so an Old Calendar Nativity shows as January 7.

Run it with:  python tools/build_calendar.py      (or: npm run calendar)
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

FIRST_YEAR = 2025
LAST_YEAR = 2032

# Between 1900 and 2099 the Julian calendar runs 13 days behind the civil calendar.
JULIAN_OFFSET = 13

OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "calendar.json"

# The fixed Great Feasts, by their day in the Church's calendar.
FIXED_FEASTS = [
    (1, 6, "Theophany"),
    (2, 2, "The Meeting of the Lord in the Temple"),
    (3, 25, "The Annunciation"),
    (8, 6, "The Transfiguration"),
    (8, 15, "The Dormition of the Theotokos"),
    (9, 8, "The Nativity of the Theotokos"),
    (9, 14, "The Elevation of the Holy Cross"),
    (11, 21, "The Entry of the Theotokos into the Temple"),
    (12, 25, "The Nativity of Christ"),
]

# Feasts that move with Pascha, as days after (or before) Pascha.
MOVABLE_FEASTS = [
    (-7, "Palm Sunday"),
    (0, "Holy Pascha"),
    (39, "The Ascension"),
    (49, "Pentecost"),
]


def pascha(year: int) -> date:
    """Orthodox Pascha as a civil date (Meeus's Julian computus, valid 1900 to 2099)."""
    a, b, c = year % 4, year % 7, year % 19
    d = (19 * c + 15) % 30
    e = (2 * a + 4 * b - d + 34) % 7
    month, day = divmod(d + e + 114, 31)
    return date(year, month, day + 1) + timedelta(days=JULIAN_OFFSET)


def church_day(year: int, month: int, day: int, style: str) -> date:
    """The civil date of a fixed Church day: as written on the New Calendar, 13 days later on the Old."""
    d = date(year, month, day)
    return d + timedelta(days=JULIAN_OFFSET) if style == "old" else d


def feasts(year: int, style: str) -> list[dict]:
    p = pascha(year)
    items = [
        {"date": (p + timedelta(days=n)).isoformat(), "name": name, "great": True}
        for n, name in MOVABLE_FEASTS
    ]
    # Fixed feasts of this church year, plus those of the next year that fall in this civil year
    # (on the Old Calendar the Nativity of a church year lands on January 7 of the next).
    for y in (year - 1, year):
        for m, dd, name in FIXED_FEASTS:
            d = church_day(y, m, dd, style)
            if d.year == year:
                items.append({"date": d.isoformat(), "name": name, "great": True})
    return sorted(items, key=lambda f: f["date"])


def fasts(year: int, style: str) -> list[dict]:
    p = pascha(year)
    out = [
        {
            "name": "Great Lent and Holy Week",
            "start": (p - timedelta(days=48)).isoformat(),  # Clean Monday
            "end": (p - timedelta(days=1)).isoformat(),  # Holy Saturday
        }
    ]
    # The Apostles' Fast starts the Monday after All Saints and ends the day before Sts. Peter and Paul.
    apostles_start = p + timedelta(days=57)
    apostles_end = church_day(year, 6, 28, style)
    if apostles_start <= apostles_end:
        out.append({"name": "The Apostles' Fast", "start": apostles_start.isoformat(), "end": apostles_end.isoformat()})
    out.append({
        "name": "The Dormition Fast",
        "start": church_day(year, 8, 1, style).isoformat(),
        "end": church_day(year, 8, 14, style).isoformat(),
    })
    out.append({
        "name": "The Nativity Fast",
        "start": church_day(year, 11, 15, style).isoformat(),
        "end": church_day(year, 12, 24, style).isoformat(),
    })
    return sorted(out, key=lambda f: f["start"])


def build() -> dict:
    data: dict = {"firstYear": FIRST_YEAR, "lastYear": LAST_YEAR, "new": {}, "old": {}}
    for style in ("new", "old"):
        for year in range(FIRST_YEAR, LAST_YEAR + 1):
            data[style][str(year)] = {
                "pascha": pascha(year).isoformat(),
                "feasts": feasts(year, style),
                "fasts": fasts(year, style),
            }
    return data


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(build(), indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote {OUT.relative_to(OUT.parent.parent.parent)} ({FIRST_YEAR} to {LAST_YEAR}, New and Old Calendar)")


if __name__ == "__main__":
    main()
