"""Leaf's private reply to a message about self-harm (tools/support.py), checked against tests/support_cases.json."""
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import support  # noqa: E402

CASES = json.loads((HERE / "support_cases.json").read_text(encoding="utf-8"))


class SupportTest(unittest.TestCase):
    def test_the_prayer_fits_the_message(self):
        for message, title in CASES:
            self.assertEqual(support.pick(message)["title"], title, message)

    def test_crisis_resources_come_before_the_prayer(self):
        text = support.response("I want to die", ["clergy", "parent"])
        self.assertLess(text.index("988"), text.index("🙏"))
        self.assertIn("741741", text)
        self.assertIn("the clergy and your parent", text)


if __name__ == "__main__":
    unittest.main()
