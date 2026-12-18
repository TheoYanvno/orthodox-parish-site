"""Where the server keeps everything: one database shared by every parish, each row marked with its parish.

SQLite (a single file, nothing to install) when DATABASE_URL is unset or starts with sqlite:///, which is what the
tests and a small server use. PostgreSQL (for example Neon's free tier) when DATABASE_URL starts with postgres://
or postgresql://, through the psycopg package. The SQL here is written to run on both.
"""
from __future__ import annotations

import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path

SCHEMA = [
    """CREATE TABLE IF NOT EXISTS parishes (
        slug TEXT PRIMARY KEY, name TEXT NOT NULL, short_name TEXT NOT NULL, origins TEXT NOT NULL DEFAULT '[]',
        settings TEXT NOT NULL DEFAULT '{}', created TEXT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password TEXT NOT NULL, name TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '', birthdate TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT 'tree-1',
        home TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', title TEXT NOT NULL DEFAULT '',
        parent_id TEXT, parent_consent INTEGER NOT NULL DEFAULT 0, approved INTEGER NOT NULL DEFAULT 0,
        approved_by TEXT, paused INTEGER NOT NULL DEFAULT 0, deactivated INTEGER NOT NULL DEFAULT 0,
        since TEXT NOT NULL, moved_from TEXT, moved_on TEXT, terms_version TEXT, terms_on TEXT,
        totp_secret TEXT, totp_on INTEGER NOT NULL DEFAULT 0)""",
    """CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, account_id TEXT NOT NULL, created TEXT NOT NULL, expires TEXT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY, parish TEXT NOT NULL, room TEXT NOT NULL, author TEXT NOT NULL, text TEXT NOT NULL,
        at TEXT NOT NULL, only_for TEXT, removed INTEGER NOT NULL DEFAULT 0)""",
    """CREATE TABLE IF NOT EXISTS archive (
        id TEXT PRIMARY KEY, parish TEXT NOT NULL, room TEXT NOT NULL, author TEXT NOT NULL, text TEXT NOT NULL,
        at TEXT NOT NULL, archived TEXT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS inbox (
        id TEXT PRIMARY KEY, parish TEXT NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL, data TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0)""",
    """CREATE TABLE IF NOT EXISTS activity (
        id TEXT PRIMARY KEY, parish TEXT NOT NULL, at TEXT NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL,
        kind TEXT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY, parish TEXT NOT NULL, at TEXT NOT NULL, to_addr TEXT NOT NULL, subject TEXT NOT NULL,
        body TEXT NOT NULL, sent TEXT, error TEXT)""",
    """CREATE TABLE IF NOT EXISTS leaf_missed (
        parish TEXT NOT NULL, q TEXT NOT NULL, at TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (parish, q))""",
    # Private letters between the head clergy of different parishes (the bishop, rectors, head deacons).
    # Each conversation is between two parishes (or a parish and its diocese); both sides' head clergy share it.
    """CREATE TABLE IF NOT EXISTS letters (
        id TEXT PRIMARY KEY, sender TEXT NOT NULL, from_home TEXT NOT NULL, to_home TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL)""",
    "CREATE INDEX IF NOT EXISTS letters_homes ON letters (from_home, to_home, at)",
    """CREATE TABLE IF NOT EXISTS letter_seen (
        account TEXT NOT NULL, home TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (account, home))""",
    "CREATE INDEX IF NOT EXISTS messages_room ON messages (parish, room, at)",
    "CREATE INDEX IF NOT EXISTS inbox_parish ON inbox (parish, kind, at)",
    "CREATE INDEX IF NOT EXISTS accounts_home ON accounts (home)",
]


# Columns added after the first version, for databases made before them (an error means the column is there).
MIGRATIONS = [
    "ALTER TABLE accounts ADD COLUMN totp_secret TEXT",
    "ALTER TABLE accounts ADD COLUMN totp_on INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE messages ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0",
]


class Database:
    """A thin layer over SQLite or PostgreSQL: query() returns rows as dicts, run() changes rows."""

    def __init__(self, url: str | None = None):
        self.url = url if url is not None else os.environ.get("DATABASE_URL", "")
        self.postgres = self.url.startswith(("postgres://", "postgresql://"))
        self._local = threading.local()
        if not self.postgres:
            path = self.url.replace("sqlite:///", "", 1) if self.url else str(Path(__file__).parent / "parish.db")
            self.path = path
            self._memory = sqlite3.connect(":memory:", check_same_thread=False) if path == ":memory:" else None
        with self.connection() as c:
            for statement in SCHEMA:
                c.execute(statement)
        for statement in MIGRATIONS:
            try:
                self.run(statement)
            except Exception:  # the column is already there
                pass

    def _connect(self):
        if self.postgres:
            import psycopg  # installed on the server by deploy/cloud-init.sh
            from psycopg.rows import dict_row
            return psycopg.connect(self.url, row_factory=dict_row, autocommit=False)
        if self._memory is not None:
            self._memory.row_factory = sqlite3.Row
            return self._memory
        c = sqlite3.connect(self.path, timeout=15)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA foreign_keys=ON")
        return c

    @contextmanager
    def connection(self):
        c = getattr(self._local, "c", None)
        if c is not None:  # already inside a transaction on this thread
            yield _Cursor(c, self.postgres)
            return
        c = self._connect()
        self._local.c = c
        try:
            yield _Cursor(c, self.postgres)
            c.commit()
        except Exception:
            c.rollback()
            raise
        finally:
            self._local.c = None
            if c is not self._memory:
                c.close()

    def close(self) -> None:
        if not self.postgres and self._memory is not None:
            self._memory.close()

    def query(self, sql: str, *args) -> list[dict]:
        with self.connection() as c:
            return c.query(sql, *args)

    def one(self, sql: str, *args) -> dict | None:
        rows = self.query(sql, *args)
        return rows[0] if rows else None

    def run(self, sql: str, *args) -> None:
        with self.connection() as c:
            c.execute(sql, *args)


class _Cursor:
    def __init__(self, c, postgres: bool):
        self.c, self.postgres = c, postgres

    def _sql(self, sql: str) -> str:
        return sql.replace("?", "%s") if self.postgres else sql

    def execute(self, sql: str, *args) -> None:
        self.c.execute(self._sql(sql), args)

    def query(self, sql: str, *args) -> list[dict]:
        cur = self.c.execute(self._sql(sql), args)
        return [dict(r) for r in cur.fetchall()]


def loads(text: str | None, default):
    try:
        return json.loads(text) if text else default
    except ValueError:
        return default
