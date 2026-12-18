"""Backups of the server's data can be made and put back (server/backup.py)."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from server.app import iso  # noqa: E402
from server.backup import backup, restore  # noqa: E402
from server.db import Database  # noqa: E402


class BackupTest(unittest.TestCase):
    def test_backup_then_restore_brings_the_data_back(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "parish.db"
            db = Database(f"sqlite:///{path}")
            db.run("INSERT INTO parishes (slug, name, short_name, settings, created) VALUES ('a', 'A Parish', 'A', '{}', ?)", iso())
            first = backup(db, keep=2)
            db.run("DELETE FROM parishes")  # something goes wrong
            self.assertEqual(db.query("SELECT * FROM parishes"), [])
            restore(db, first)
            self.assertEqual([r["slug"] for r in Database(f"sqlite:///{path}").query("SELECT slug FROM parishes")], ["a"])
            self.assertTrue((Path(tmp) / "parish.before-restore.db").exists())

    def test_only_the_newest_are_kept_and_others_are_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = Database(f"sqlite:///{Path(tmp) / 'parish.db'}")
            import time
            for _ in range(3):
                backup(db, keep=2)
                time.sleep(1.05)
            self.assertEqual(len(list((Path(tmp) / "backups").glob("parish-*.db"))), 2)
            other = Path(tmp) / "other.db"
            import sqlite3
            sqlite3.connect(other).execute("CREATE TABLE x (y)").connection.commit()
            with self.assertRaises(ValueError):
                restore(db, other)


if __name__ == "__main__":
    unittest.main()
