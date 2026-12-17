"""Checks the chat moderator against tests/moderation_cases.json (the site's JavaScript test uses the same cases)."""

import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))

import moderation  # noqa: E402
from moderation import check_message  # noqa: E402

CASES = json.loads((HERE / "moderation_cases.json").read_text(encoding="utf-8"))


class ModerationTest(unittest.TestCase):
    def test_ordinary_messages_are_allowed(self):
        for text in CASES["allowed"]:
            v = check_message(text)
            self.assertTrue(v.allowed, f"{text!r} was blocked as {v.category} ({v.match})")

    def test_bad_messages_are_caught(self):
        for text, category in CASES["blocked"]:
            v = check_message(text)
            self.assertFalse(v.allowed, f"{text!r} got through")
            self.assertEqual(v.category, category, text)

    def test_self_harm_points_to_help(self):
        v = check_message("I want to end my life")
        self.assertEqual(v.action, "support")
        self.assertIn("988", v.message)

    def test_self_harm_goes_to_the_clergy_and_a_youth_members_parent(self):
        self.assertEqual(moderation.alert_recipients("selfHarm", youth=False, has_parent=False), ["clergy"])
        self.assertEqual(moderation.alert_recipients("selfHarm", youth=True, has_parent=True), ["clergy", "parent"])
        self.assertEqual(moderation.alert_recipients("selfHarm", youth=True, has_parent=False), ["clergy"])
        self.assertEqual(moderation.alert_recipients("profanity", youth=True, has_parent=True), [])

    def test_contact_details_and_moving_off_the_site_are_blocked(self):
        for text in ["text me at 407-555-0199", "my email is kid123@gmail.com", "add me on snapchat",
                     "dm me later", "don't tell your parents", "(904) 294 8013"]:
            self.assertEqual(check_message(text).category, "contact", text)
        for text in ["Vespers is at 6:30 on Saturday", "Psalm 34:18", "We raised $1,250 for the food pantry"]:
            self.assertTrue(check_message(text).allowed, text)
        self.assertEqual(moderation.alert_recipients("contact", youth=True, has_parent=True), ["safeguarding", "moderators"])
        self.assertEqual(moderation.alert_recipients("contact", youth=False, has_parent=False), ["moderators"])


if __name__ == "__main__":
    unittest.main()
