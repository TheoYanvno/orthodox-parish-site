"""Checks the chat moderator against tests/moderation_cases.json (the site's JavaScript test uses the same cases)."""

import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))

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


if __name__ == "__main__":
    unittest.main()
