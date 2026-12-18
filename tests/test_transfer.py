"""Moving to another parish (tools/transfer.py), with the cases the site's tests use too."""
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import transfer  # noqa: E402

C = json.loads((HERE / "transfer_cases.json").read_text(encoding="utf-8"))


class TransferTest(unittest.TestCase):
    def test_who_may_ask_to_join(self):
        for person, want in C["checks"]:
            self.assertEqual(transfer.join_check(person, C["site"], C["items"]), want, person)

    def test_moving_takes_the_children_and_leaves_the_role(self):
        m = C["move"]
        self.assertEqual(transfer.transfer_changes(m["person"], C["site"], m["children"], m["on"]), m["want"])
        self.assertEqual(transfer.transfer_changes(C["bishop"], C["site"], [], m["on"])["b"]["role"], "bishop")


if __name__ == "__main__":
    unittest.main()
