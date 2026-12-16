"""Checks the Church calendar against known dates. Run with:  python -m unittest discover tests"""

import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import build_calendar as cal  # noqa: E402


class PaschaTest(unittest.TestCase):
    def test_known_dates(self):
        known = {
            2024: date(2024, 5, 5),
            2025: date(2025, 4, 20),
            2026: date(2026, 4, 12),
            2027: date(2027, 5, 2),
            2028: date(2028, 4, 16),
        }
        for year, expected in known.items():
            self.assertEqual(cal.pascha(year), expected, year)

    def test_always_a_sunday(self):
        for year in range(1950, 2100):
            self.assertEqual(cal.pascha(year).weekday(), 6, year)


class CalendarTest(unittest.TestCase):
    def test_old_calendar_nativity_is_january_7(self):
        names = {f["date"]: f["name"] for f in cal.feasts(2027, "old")}
        self.assertEqual(names.get("2027-01-07"), "The Nativity of Christ")

    def test_new_calendar_nativity_is_december_25(self):
        names = {f["date"]: f["name"] for f in cal.feasts(2026, "new")}
        self.assertEqual(names.get("2026-12-25"), "The Nativity of Christ")

    def test_nativity_fast(self):
        new = {f["name"]: f for f in cal.fasts(2026, "new")}["The Nativity Fast"]
        old = {f["name"]: f for f in cal.fasts(2026, "old")}["The Nativity Fast"]
        self.assertEqual((new["start"], new["end"]), ("2026-11-15", "2026-12-24"))
        self.assertEqual((old["start"], old["end"]), ("2026-11-28", "2027-01-06"))

    def test_great_lent_starts_on_clean_monday(self):
        lent = cal.fasts(2026, "new")[0]
        self.assertEqual(lent["start"], "2026-02-23")
        self.assertEqual(date.fromisoformat(lent["start"]).weekday(), 0)

    def test_every_year_has_twelve_or_more_great_feasts(self):
        for style in ("new", "old"):
            for year in range(cal.FIRST_YEAR, cal.LAST_YEAR + 1):
                self.assertGreaterEqual(len(cal.feasts(year, style)), 12, (style, year))


class FastingTest(unittest.TestCase):
    def test_days(self):
        self.assertEqual(cal.fasting_on(date(2026, 12, 16), "new"), "Fast day: The Nativity Fast")
        self.assertEqual(cal.fasting_on(date(2026, 12, 30), "new"), "No fast: The Twelve Days of Christmas")
        self.assertEqual(cal.fasting_on(date(2027, 1, 5), "new"), "Strict fast: The Eve of Theophany")
        self.assertEqual(cal.fasting_on(date(2026, 4, 15), "new"), "No fast: Bright Week")
        self.assertEqual(cal.fasting_on(date(2026, 10, 14), "new"), "Fast day: Wednesday")
        self.assertEqual(cal.fasting_on(date(2026, 10, 13), "new"), "No fast today")

    def test_old_calendar_christmas_week(self):
        self.assertEqual(cal.fasting_on(date(2027, 1, 6), "old"), "Fast day: The Nativity Fast")
        self.assertEqual(cal.fasting_on(date(2027, 1, 13), "old"), "No fast: The Twelve Days of Christmas")


if __name__ == "__main__":
    unittest.main()
