"""The cover-up protections (tools/safeguarding.py), with the cases the site's tests use too."""
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import safeguarding as sg  # noqa: E402

C = json.loads((HERE / "safeguarding_cases.json").read_text(encoding="utf-8"))


class SafeguardingTest(unittest.TestCase):
    def test_named_people_are_frozen_while_open(self):
        self.assertEqual(sorted(sg.frozen_ids(C["items"])), C["frozen"])

    def test_named_people_cannot_open_the_archive(self):
        for pid, allowed, want in C["archive"]:
            self.assertEqual(sg.may_open_archive({"id": pid}, allowed, C["items"]), want, pid)

    def test_safeguarding_person_stays_while_a_concern_is_open(self):
        self.assertEqual(sg.may_replace_safeguarding(C["items"]), C["replaceWithOpen"])
        closed = [{**i, "closed": True} for i in C["items"]]
        self.assertEqual(sg.may_replace_safeguarding(closed), C["replaceWhenClosed"])

    def test_youth_and_clergy_concerns_go_outside(self):
        for concern, want in C["outside"]:
            self.assertEqual(sg.needs_outside_copy(concern, C["people"]), want, concern)


if __name__ == "__main__":
    unittest.main()
