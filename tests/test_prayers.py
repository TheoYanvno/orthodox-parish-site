"""The prayer Leaf picks for a request (tools/prayers.py), checked against tests/prayer_cases.json."""
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import prayers  # noqa: E402
import support  # noqa: E402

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


REVIEW = json.loads((Path(__file__).resolve().parent / "prayer_review_cases.json").read_text(encoding="utf-8"))


class ReviewTest(unittest.TestCase):
    """The clergy's review in the parish office: the same cases as tests/prayers.test.mjs."""

    def test_removed_edited_and_added(self):
        data = prayers.load()
        got = prayers.reviewed(data["occasions"], REVIEW["review"])
        numbers = {o["number"] for o in got}
        self.assertTrue(set(REVIEW["allNumbersInclude"]) <= numbers)
        self.assertFalse(set(REVIEW["allNumbersExclude"]) & numbers)
        e = next(o for o in got if o["number"] == REVIEW["edited"]["number"])
        self.assertEqual(e["title"], REVIEW["edited"]["title"])
        self.assertEqual(e["intercession"], REVIEW["edited"]["intercession"])

    def test_only_approved(self):
        got = prayers.reviewed(prayers.load()["occasions"], REVIEW["review"], True)
        self.assertEqual(sorted(o["number"] for o in got), REVIEW["onlyApprovedNumbers"])

    def test_own_prayers_are_picked(self):
        for request, number in REVIEW["pick"]:
            self.assertEqual(prayers.pick(request, review=REVIEW["review"])["number"], number)

    def test_support_prayers_are_never_all_taken_away(self):
        sup = support.load()["prayers"]
        r = REVIEW["support"]
        self.assertEqual([p["number"] for p in support.reviewed_support(sup, r["review"], True)], r["onlyApprovedNumbers"])
        self.assertEqual(len(support.reviewed_support(sup, {}, True)), r["noneApprovedCount"])
        self.assertEqual(support.reviewed_support(sup, r["review"])[9]["text"], r["editedText"])


if __name__ == "__main__":
    unittest.main()
