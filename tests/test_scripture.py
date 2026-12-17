"""Leaf's Scripture answers (tools/scripture.py), checked against tests/scripture_cases.json."""
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import scripture  # noqa: E402

CASES = json.loads((HERE / "scripture_cases.json").read_text(encoding="utf-8"))


class ScriptureTest(unittest.TestCase):
    def test_questions_are_understood(self):
        data = scripture.load()
        for question, kind, key in CASES:
            found = scripture.classify(question, data)
            self.assertEqual(list(found) if found else [None, None], [kind, key], question)

    def test_passages_quote_the_world_english_bible(self):
        data = scripture.load()
        bible = json.loads(scripture.BIBLE.read_text(encoding="utf-8"))
        label, text = scripture.passage(scripture.reference("John 3:16", data), bible)
        self.assertEqual(label, "John 3:16")
        self.assertIn("For God so loved the world", text)
        label, text = scripture.passage(scripture.reference("John 1", data), bible)
        self.assertEqual(label, "John 1:1-8")
        self.assertTrue(text.endswith("…"))


if __name__ == "__main__":
    unittest.main()
