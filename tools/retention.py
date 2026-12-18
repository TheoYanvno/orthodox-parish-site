"""Chat messages are deleted automatically a month after they are posted (parish.json chat.keepDays, 30).
Reports, safety alerts and concerns are evidence, kept a year (chat.reportKeepDays) after the message is gone.
Every message that leaves the chat goes to a private archive kept a year (chat.archiveDays) for safety or legal
needs, then is deleted; only the rector, the bishop and the safeguarding person can open it.

The live server runs this every night; the site applies the same rule (src/lib/retention.ts). Reports to the
moderators and safety alerts are kept separately and are not touched.

    python tools/retention.py chat.json    prints how many messages would be deleted from a saved chat
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

PARISH = json.loads((Path(__file__).resolve().parent.parent / "src" / "data" / "parish.json").read_text(encoding="utf-8"))


def keep_days() -> int:
    return PARISH["chat"].get("keepDays", 30)


def _when(text: str) -> datetime:
    d = datetime.fromisoformat(text.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def keep_recent(messages: list[dict], now: datetime | None = None, days: int | None = None) -> list[dict]:
    """The messages to keep: those posted within the last `days` days (a message with no date is kept)."""
    now = now or datetime.now(timezone.utc)
    cutoff = now - timedelta(days=keep_days() if days is None else days)
    return [m for m in messages if not m.get("at") or _when(m["at"]) >= cutoff]


EVIDENCE = {"report", "alert", "contact", "concern"}


def report_keep_days() -> int:
    return PARISH["chat"].get("reportKeepDays", 365)


def keep_evidence(items: list[dict], now: datetime | None = None, days: int | None = None) -> list[dict]:
    """The parish office's items to keep: reports, safety alerts, blocked contact details and concerns for `days`
    days (a year), longer than the chat; everything else is left as it is."""
    now = now or datetime.now(timezone.utc)
    cutoff = now - timedelta(days=report_keep_days() if days is None else days)
    return [i for i in items if i.get("kind") not in EVIDENCE or not i.get("at") or _when(i["at"]) >= cutoff]


def archive_days() -> int:
    return PARISH["chat"].get("archiveDays", 365)


def to_archive(messages: list[dict], now: datetime | None = None, days: int | None = None) -> tuple[list[dict], list[dict]]:
    """Splits a room's messages into those that stay in the chat and those that go to the archive."""
    keep = keep_recent(messages, now, days)
    return keep, [m for m in messages if m not in keep]


def keep_archive(archived: list[dict], now: datetime | None = None, days: int | None = None) -> list[dict]:
    """The archive after its own clean-up: a year of messages stays; older ones are deleted."""
    return keep_recent(archived, now, archive_days() if days is None else days)


def main() -> None:
    if len(sys.argv) != 2:
        print(__doc__)
        return
    rooms = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    for room, messages in rooms.items():
        kept = keep_recent(messages)
        print(f"{room}: {len(messages) - len(kept)} of {len(messages)} messages are over {keep_days()} days old")


if __name__ == "__main__":
    main()
