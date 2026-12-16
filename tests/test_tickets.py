"""Checks support tickets: numbers, required fields, priorities and the order of the queue."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import tickets  # noqa: E402

GOOD = {"kind": "content", "name": "Fr. Sample", "email": "office@example.org", "details": "Please add the Lenten schedule."}


class TicketTest(unittest.TestCase):
    def test_numbers(self):
        self.assertEqual(tickets.ticket_number(1), "PS-1001")

    def test_a_good_ticket_has_no_problems(self):
        self.assertEqual(tickets.check(GOOD), [])

    def test_missing_fields_are_explained(self):
        problems = tickets.check({"kind": "x", "name": "", "email": "nope", "details": "hi"})
        self.assertEqual(len(problems), 4)

    def test_priority_comes_from_the_kind(self):
        self.assertEqual(tickets.priority({**GOOD, "kind": "broken"}), "urgent")
        self.assertEqual(tickets.priority(GOOD), "normal")
        self.assertEqual(tickets.answer_time("normal"), "within 3 business days")

    def test_today_and_sunday_move_up(self):
        self.assertEqual(tickets.priority({**GOOD, "details": "The schedule for this Sunday is wrong"}), "urgent")
        self.assertEqual(tickets.priority({**GOOD, "kind": "idea", "details": "an idea for today"}), "low")

    def test_queue_order(self):
        queue = tickets.queue([
            {**GOOD, "number": "PS-1001", "kind": "idea", "created": "2026-12-01"},
            {**GOOD, "number": "PS-1002", "created": "2026-12-02"},
            {**GOOD, "number": "PS-1003", "kind": "broken", "created": "2026-12-03"},
            {**GOOD, "number": "PS-1004", "created": "2026-12-01"},
            {**GOOD, "number": "PS-1005", "kind": "broken", "created": "2026-12-04", "status": "closed"},
        ])
        self.assertEqual([t["number"] for t in queue], ["PS-1003", "PS-1004", "PS-1002", "PS-1001"])


if __name__ == "__main__":
    unittest.main()
