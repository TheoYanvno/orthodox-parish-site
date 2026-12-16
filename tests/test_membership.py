"""Checks membership length and yearly badges."""

import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from membership import badge, badges_earned, member_for, membership_year, tenure_badge  # noqa: E402

TODAY = date(2026, 12, 16)


class MembershipTest(unittest.TestCase):
    def test_member_for(self):
        self.assertEqual(member_for(date(2026, 12, 1), TODAY), "New member")
        self.assertEqual(member_for(date(2026, 7, 16), TODAY), "Member for 5 months")
        self.assertEqual(member_for(date(2025, 12, 16), TODAY), "Member for 1 year")
        self.assertEqual(member_for(date(2023, 10, 1), TODAY), "Member for 3 years, 2 months")

    def test_membership_years(self):
        since = date(2024, 3, 10)
        self.assertEqual(membership_year(since, date(2024, 3, 10)), 1)
        self.assertEqual(membership_year(since, date(2025, 3, 9)), 1)
        self.assertEqual(membership_year(since, date(2025, 3, 10)), 2)
        self.assertEqual(membership_year(since, date(2024, 1, 1)), 0)

    def test_a_badge_for_each_year_with_a_message(self):
        since = date(2023, 3, 1)
        posts = [date(2023, 5, 2), date(2023, 9, 9), date(2024, 7, 19), date(2026, 12, 1)]  # years 1, 2 and 4
        earned = [b["year"] for b in badges_earned(since, posts, TODAY)]
        self.assertEqual(earned, [1, 2, 4])

    def test_one_icon_for_how_long_someone_has_been_a_member(self):
        self.assertEqual(tenure_badge(date(2026, 3, 1), date(2026, 12, 16))["name"], "Mustard Seed")
        self.assertEqual(tenure_badge(date(2022, 9, 1), date(2026, 12, 16))["year"], 5)
        self.assertEqual(tenure_badge(date(2026, 12, 16), date(2026, 12, 16))["year"], 1)
        self.assertEqual(tenure_badge(date(2026, 3, 1), date(2026, 12, 16), badge_year=10)["name"], "Oak of Mamre")

    def test_no_messages_no_badges(self):
        self.assertEqual(badges_earned(date(2020, 1, 1), [], TODAY), [])

    def test_badges_keep_going_after_ten_years(self):
        self.assertEqual(badge(10)["name"], "Oak of Mamre")
        self.assertEqual(badge(12)["name"], "Year 12 Tree")


if __name__ == "__main__":
    unittest.main()
