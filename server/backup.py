"""Backups of the parish server's data, and putting one back.

With SQLite (the default), the server copies its database every night at 3 AM into a backups folder beside it,
keeping the last 14 (PARISH_BACKUP_KEEP), using SQLite's own online backup so it's safe while the server runs.
Lightsail's daily snapshots of the whole server are a second copy. With PostgreSQL (Neon), use Neon's own
point-in-time restore instead.

    python -m server backup                  makes a backup now
    python -m server restore FILE            puts a backup back (stop the server first: sudo systemctl stop parish-server)
"""
from __future__ import annotations

import os
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from .db import Database


def backup_dir(db: Database) -> Path:
    return Path(os.environ.get("PARISH_BACKUP_DIR") or Path(db.path).with_name("backups"))


def backup(db: Database, keep: int | None = None) -> Path | None:
    """Copies the database to backups/parish-YYYYMMDD-HHMMSS.db and keeps only the newest `keep`."""
    if db.postgres or db.path == ":memory:":
        return None
    keep = keep or int(os.environ.get("PARISH_BACKUP_KEEP", "14"))
    folder = backup_dir(db)
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"parish-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}.db"
    source, copy = sqlite3.connect(db.path), sqlite3.connect(target)
    try:
        source.backup(copy)
    finally:  # closed, not just committed, so no file stays open
        copy.close()
        source.close()
    for old in sorted(folder.glob("parish-*.db"))[:-keep]:
        old.unlink()
    return target


def restore(db: Database, file: str | Path) -> None:
    """Puts a backup back in place of the database, after checking it opens and has the server's tables."""
    file = Path(file)
    check = sqlite3.connect(file)
    try:
        tables = {r[0] for r in check.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    finally:
        check.close()
    missing = {"parishes", "accounts", "inbox"} - tables
    if missing:
        raise ValueError(f"{file} isn't a parish server backup (no {', '.join(sorted(missing))}).")
    current = Path(db.path)
    if current.exists():  # kept, in case the wrong backup was chosen (a full copy, including what's in its log)
        keep = sqlite3.connect(current)
        old = sqlite3.connect(current.with_suffix(".before-restore.db"))
        try:
            keep.backup(old)
        finally:
            old.close()
            keep.close()
    for extra in (current.with_name(current.name + "-wal"), current.with_name(current.name + "-shm")):
        if extra.exists():
            extra.unlink()
    shutil.copy2(file, current)
