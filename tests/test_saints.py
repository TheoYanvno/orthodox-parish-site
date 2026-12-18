"""The saints Leaf knows (tools/saints.py), with the cases the site's tests use too."""
import json
import sys
import unittest
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import saints  # noqa: E402

C = json.loads((HERE / "saints_cases.json").read_text(encoding="utf-8"))
ALL = saints.parse(saints.SOURCE.read_text(encoding="utf-8"))


class SaintsTest(unittest.TestCase):
    def test_every_line_is_complete_and_dated(self):
        self.assertGreater(len(ALL), 150)
        for s in ALL:
            self.assertTrue(1 <= s["month"] <= 12 and 1 <= s["day"] <= 31 and s["name"] and s["about"], s)
            date(2024, s["month"], s["day"])  # a real day

    def test_the_built_file_matches_the_list(self):
        self.assertEqual(json.loads(saints.OUT.read_text(encoding="utf-8")), ALL)

    def test_finding_saints(self):
        for q, want in C["find"]:
            self.assertEqual([s["name"] for s in saints.find(q, ALL)], want, q)

    def test_saints_of_a_day(self):
        for when, cal, want in C["day"]:
            self.assertEqual([s["name"] for s in saints.on_day(ALL, date.fromisoformat(when), cal)], want, when)


if __name__ == "__main__":
    unittest.main()
