"""Checks the rules for youth accounts that parents create."""

import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from accounts import check_child  # noqa: E402

TODAY = date(2026, 12, 16)
TEEN = date(2011, 5, 5)  # 15


class ChildAccountTest(unittest.TestCase):
    def test_a_good_account(self):
        self.assertEqual(check_child("theo_d", "Mustard-seed-77", "Mustard-seed-77", TEEN, TODAY, set()), [])

    def test_username_rules(self):
        self.assertTrue(check_child("7up", "Mustard-seed-77", "Mustard-seed-77", TEEN, TODAY, set()))
        self.assertTrue(check_child("theo d", "Mustard-seed-77", "Mustard-seed-77", TEEN, TODAY, set()))
        self.assertIn("That username is taken. Try another.",
                      check_child("theo_d", "Mustard-seed-77", "Mustard-seed-77", TEEN, TODAY, {"theo_d"}))

    def test_password_rules(self):
        self.assertTrue(check_child("theo_d", "short", "short", TEEN, TODAY, set()))
        self.assertTrue(check_child("theo_d", "password1", "password1", TEEN, TODAY, set()))
        self.assertTrue(check_child("theo_d", "theo_d2011", "theo_d2011", TEEN, TODAY, set()))
        self.assertIn("The two passwords don't match.", check_child("theo_d", "Mustard-seed-77", "Mustard-seed-78", TEEN, TODAY, set()))

    def test_ages_13_to_17_only(self):
        self.assertTrue(check_child("theo_d", "Mustard-seed-77", "Mustard-seed-77", date(2015, 1, 1), TODAY, set()))
        self.assertTrue(check_child("theo_d", "Mustard-seed-77", "Mustard-seed-77", date(2007, 1, 1), TODAY, set()))
        self.assertEqual(check_child("theo_d", "Mustard-seed-77", "Mustard-seed-77", date(2013, 12, 16), TODAY, set()), [])


if __name__ == "__main__":
    unittest.main()
