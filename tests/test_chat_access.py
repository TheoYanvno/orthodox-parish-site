"""Checks the chat age rules."""

import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from chat_access import access, age_on  # noqa: E402

TODAY = date(2026, 12, 16)
CHAT = {"adultMinAge": 18, "youth": {"minAge": 13, "maxAge": 17}, "youthMonitors": True}


def born(years_ago, days_after=0):
    d = date(TODAY.year - years_ago, TODAY.month, TODAY.day)
    return date.fromordinal(d.toordinal() + days_after)


class AccessTest(unittest.TestCase):
    def test_age_counts_birthdays(self):
        self.assertEqual(age_on(born(18), TODAY), 18)
        self.assertEqual(age_on(born(18, 1), TODAY), 17)  # turns 18 tomorrow

    def test_trunk_is_for_the_clergy_only(self):
        self.assertEqual(access("trunk", born(45), TODAY, approved=True, chat=CHAT, clergy=True), "post")
        self.assertEqual(access("trunk", born(45), TODAY, approved=True, chat=CHAT), "none")
        self.assertEqual(access("trunk", born(45), TODAY, approved=True, chat=CHAT, youth_leader=True), "none")
        self.assertEqual(access("trunk", born(45), TODAY, approved=True, chat=CHAT, clergy=True, paused=True), "none")
        self.assertEqual(access("trunk", born(45), TODAY, approved=True, chat=CHAT, clergy=True, home="St. Other", site="St. Example"), "none")

    def test_network_chat_is_adults_only(self):
        self.assertEqual(access("network", born(18), TODAY, approved=True, chat=CHAT), "post")
        self.assertEqual(access("network", born(18, 1), TODAY, approved=True, chat=CHAT), "none")
        self.assertEqual(access("network", born(15), TODAY, approved=True, chat=CHAT), "none")

    def test_youth_group_has_no_adult_members(self):
        self.assertEqual(access("youth", born(15), TODAY, approved=True, parent_consent=True, chat=CHAT), "post")
        self.assertEqual(access("youth", born(18), TODAY, approved=True, parent_consent=True, chat=CHAT), "none")
        self.assertEqual(access("youth", born(40), TODAY, approved=True, chat=CHAT), "none")

    def test_youth_need_a_parents_consent_and_must_be_13(self):
        self.assertEqual(access("youth", born(15), TODAY, approved=True, parent_consent=False, chat=CHAT), "none")
        self.assertEqual(access("youth", born(12), TODAY, approved=True, parent_consent=True, chat=CHAT), "none")

    def test_youth_leaders_can_only_monitor(self):
        self.assertEqual(access("youth", born(35), TODAY, approved=True, youth_leader=True, chat=CHAT), "monitor")
        off = {**CHAT, "youthMonitors": False}
        self.assertEqual(access("youth", born(35), TODAY, approved=True, youth_leader=True, chat=off), "none")

    def test_paused_accounts_get_nothing(self):
        teen = date(TODAY.year - 15, 1, 1)
        self.assertEqual(access("youth", teen, TODAY, approved=True, parent_consent=True, paused=True), "none")

    def test_unapproved_accounts_get_nothing(self):
        self.assertEqual(access("network", born(30), TODAY, approved=False, chat=CHAT), "none")


if __name__ == "__main__":
    unittest.main()
