"""Leaf's knowledge base: the same routing as the site (tests/leaf_kb_cases.json), safety answers first and locked."""
import json
import re
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
import build_leaf  # noqa: E402
import leaf_knowledge as kb  # noqa: E402

CASES = json.loads((HERE / "leaf_kb_cases.json").read_text(encoding="utf-8"))
ENTRIES = kb.load()
KNOWN = {"schedule", "readingsLink", "streamInfo", "parishName", "reportingDuty", "phone", "mapsLink", "email",
         "safeguarding", "nextService", "priest", "officeHours", "outsideHelp", "notice", "today", "pascha",
         "currentFast", "address"}


def routed(q, entries=ENTRIES):
    r = kb.route(q, entries, build_leaf.best_topic_scored(q))
    return f"{r[0]}:{r[1]}" if r else None


class KnowledgeTest(unittest.TestCase):
    def test_all_250_answers(self):
        self.assertEqual(len(ENTRIES), 250)
        self.assertEqual(len({e["id"] for e in ENTRIES}), 250)
        for e in ENTRIES:
            self.assertEqual(len(e["examples"]), 4, e["id"])

    def test_questions_route_like_the_site(self):
        for q, want in CASES:
            self.assertEqual(routed(q), want, q)

    def test_every_placeholder_is_filled_and_no_other_brand(self):
        for e in ENTRIES:
            self.assertTrue(set(re.findall(r"\{(\w+)\}", e["answer"])) <= KNOWN, e["id"])
            self.assertNotIn("Abraham", e["answer"] + e["subject"], e["id"])

    def test_the_four_source_phrasings_find_their_answer(self):
        missed = [q for e in ENTRIES for q in e["examples"]
                  if routed(q) not in (f"kb:{e['id']}", f"topic:{e.get('defer')}") and not routed(q, [e])]
        self.assertLess(len(missed), 60, missed[:10])

    def test_safety_answers_cannot_be_turned_off_or_edited(self):
        review = {"disabled": [e["id"] for e in ENTRIES], "edited": {e["id"]: {"answer": "x"} for e in ENTRIES}}
        kept = kb.reviewed_knowledge(ENTRIES, review, only_approved=True, humor=False)
        self.assertTrue(kept and all(e["priority"] and e["answer"] != "x" for e in kept))
        self.assertIn("kb-0645", {e["id"] for e in kept})
        self.assertEqual(routed("How do I report a priest?", kept), "kb:kb-0645")

    def test_review_edits_disables_and_humor(self):
        r = kb.reviewed_knowledge(ENTRIES, {"disabled": ["kb-0045"], "edited": {"kb-0061": {"answer": "Sit if you need to."}}}, humor=False)
        ids = {e["id"]: e for e in r}
        self.assertNotIn("kb-0045", ids)
        self.assertNotIn("kb-0981", ids)
        self.assertEqual(ids["kb-0061"]["answer"], "Sit if you need to.")
        only = kb.reviewed_knowledge(ENTRIES, {"approved": ["kb-0061"]}, only_approved=True)
        self.assertIn("kb-0061", {e["id"] for e in only})
        self.assertNotIn("kb-0045", {e["id"] for e in only})


class TyposAndFollowUpsTest(unittest.TestCase):
    """The same typo fixes, follow-ups and near misses as the site (tests/leaf_typo_cases.json)."""
    C = json.loads((HERE / "leaf_typo_cases.json").read_text(encoding="utf-8"))
    V = kb.vocabulary(ENTRIES, [k for t in build_leaf.TOPICS for k in t["keywords"]])

    def test_typos(self):
        for q, want in self.C["typos"]:
            self.assertEqual(kb.correct(q, self.V), want, q)

    def test_follow_ups(self):
        for q, want in self.C["followUps"]:
            self.assertEqual(kb.is_follow_up(q), want, q)

    def test_near_misses(self):
        for q, want in self.C["near"]:
            self.assertEqual([e["id"] for e in kb.near_misses(q, ENTRIES)], want, q)


if __name__ == "__main__":
    unittest.main()
