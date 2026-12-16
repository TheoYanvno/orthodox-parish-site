"""The prayer Leaf picks for a request (tools/prayers.py), checked against tests/prayer_cases.json."""
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import prayers  # noqa: E402

CASES = json.loads((HERE / "prayer_cases.json").read_text(encoding="utf-8"))


class PrayerTest(unittest.TestCase):
    def test_requests_find_the_right_prayer(self):
        data = prayers.load()
        for request, title in CASES:
            found = prayers.pick(request, data)
            self.assertEqual(found["title"] if found else None, title, request)

    def test_every_occasion_has_a_prayer_and_an_intercession(self):
        data = prayers.load()
        self.assertEqual(len(data["occasions"]), 250)
        for o in data["occasions"]:
            self.assertTrue(o["prayer"].endswith("Amen.") and o["intercession"].endswith("Amen."), o["title"])

    def test_intercessions_name_the_member(self):
        data = prayers.load()
        cases = json.loads((HERE / "intercession_cases.json").read_text(encoding="utf-8"))
        for title, name, expected in cases:
            occasion = next(o for o in data["occasions"] if o["title"] == title)
            self.assertIn(expected, prayers.intercession_for(occasion, name), title)


if __name__ == "__main__":
    unittest.main()
