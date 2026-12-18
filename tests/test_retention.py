"""Checks that chat messages over a month old are deleted (the same cases as tests/retention.test.mjs)."""

import json
import sys
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from retention import archive_days, keep_archive, keep_days, keep_evidence, keep_recent, report_keep_days, to_archive  # noqa: E402

CASES = json.loads((Path(__file__).resolve().parent / "retention_cases.json").read_text(encoding="utf-8"))


class RetentionTest(unittest.TestCase):
    def test_month_old_messages_go(self):
        now = datetime.fromisoformat(CASES["now"].replace("Z", "+00:00"))
        kept = [m["id"] for m in keep_recent(CASES["messages"], now, CASES["days"])]
        self.assertEqual(kept, CASES["kept"])

    def test_the_parish_keeps_a_month(self):
        self.assertEqual(keep_days(), 30)
        self.assertEqual(report_keep_days(), 365)

    def test_old_messages_go_to_the_archive_for_a_year(self):
        now = datetime.fromisoformat(CASES["now"].replace("Z", "+00:00"))
        a = CASES["archive"]
        keep, archived = to_archive(CASES["messages"], now, CASES["days"])
        self.assertEqual([m["id"] for m in keep], a["chatKept"])
        self.assertEqual([m["id"] for m in archived], a["archived"])
        self.assertEqual([m["id"] for m in keep_archive(archived, now)], a["archiveKept"])
        self.assertEqual(archive_days(), a["archiveDays"])

    def test_reported_messages_outlive_the_chat(self):
        now = datetime.fromisoformat(CASES["now"].replace("Z", "+00:00"))
        e = CASES["evidence"]
        self.assertEqual([m["id"] for m in keep_recent(e["chat"], now)], e["chatKept"])
        self.assertEqual([i["id"] for i in keep_evidence(e["inbox"], now)], e["inboxKept"])


if __name__ == "__main__":
    unittest.main()
