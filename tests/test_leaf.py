"""Checks that Leaf picks the right answer for common questions (the site's test uses the same cases)."""

import json
import re
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))

import build_leaf as leaf  # noqa: E402

CASES = json.loads((HERE / "leaf_cases.json").read_text(encoding="utf-8"))
PLACEHOLDERS = {"outsideHelp", "safeguarding", "parishName", "notice", "reportingDuty", "nextService", "schedule", "address", "mapsLink", "phone", "email", "officeHours", "currentFast",
                "nextFeast", "pascha", "saint", "streamInfo", "priest", "announcements", "commands", "today", "readingsLink"}


class LeafTest(unittest.TestCase):
    def test_questions_find_the_right_answer(self):
        for question, topic in CASES:
            self.assertEqual(leaf.best_topic(question), topic, question)

    def test_every_placeholder_is_one_the_site_fills_in(self):
        texts = [t["answer"] for t in leaf.TOPICS + leaf.COMMANDS] + [leaf.FALLBACK]
        for text in texts:
            for name in re.findall(r"\{(\w+)\}", text):
                self.assertIn(name, PLACEHOLDERS, text[:40])

    def test_commands_start_with_a_slash(self):
        for c in leaf.COMMANDS:
            self.assertRegex(c["command"], r"^/[a-z]+$")

    def test_topic_ids_are_unique(self):
        ids = [t["id"] for t in leaf.TOPICS]
        self.assertEqual(len(ids), len(set(ids)))


if __name__ == "__main__":
    unittest.main()
