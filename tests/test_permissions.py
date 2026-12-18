"""Checks who can change whom in the parish's order (the same cases as tests/permissions.test.mjs)."""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import permissions  # noqa: E402

CASES = json.loads((Path(__file__).resolve().parent / "permission_cases.json").read_text(encoding="utf-8"))
P = CASES["people"]


class PermissionTest(unittest.TestCase):
    def test_who_can_change_whom(self):
        for actor, target, want in CASES["canEdit"]:
            self.assertEqual(permissions.can_edit(P[actor], P[target]), want, f"{actor} -> {target}")

    def test_parish_office_sections(self):
        for who, section, want in CASES["canOpen"]:
            self.assertEqual(permissions.can_open(P[who], section), want, f"{who}: {section}")

    def test_roles_each_can_give(self):
        for who, count in CASES["assignable"]:
            self.assertEqual(len(permissions.assignable(P[who])), count, who)

    def test_no_one_raises_themselves(self):
        for who in CASES["noSelfPromotion"]["people"]:
            me = P[who]
            self.assertFalse(permissions.can_edit(me, me), f"{who} can edit themselves")
            rank = permissions.role_of(me)["rank"]
            for rid in permissions.assignable(me):
                self.assertLess(permissions.BY_ID[rid]["rank"], rank, f"{who} can give {rid}")

    def test_clergy(self):
        for who, want in CASES["clergy"]:
            self.assertEqual(permissions.is_clergy(P[who]), want, who)
        for who, want in CASES["headClergy"]:  # the parish names "dn-head" as its head deacon
            self.assertEqual(permissions.is_head_clergy(P[who], "dn-head"), want, who)


if __name__ == "__main__":
    unittest.main()
