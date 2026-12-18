"""Sends the email the server queues (new members to approve, safety alerts, concerns, copies to the outside
safeguarding contact). Any SMTP service works; Amazon SES's SMTP is the cheapest on AWS. Set SMTP_HOST,
SMTP_PORT (587), SMTP_USER, SMTP_PASSWORD and MAIL_FROM. Without them, email waits in the outbox table."""
from __future__ import annotations

import os
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage

from .db import Database


class Mailer:
    def __init__(self, host: str | None = None, port: int | None = None, user: str | None = None,
                 password: str | None = None, sender: str | None = None):
        self.host = host or os.environ.get("SMTP_HOST", "")
        self.port = port or int(os.environ.get("SMTP_PORT", "587"))
        self.user = user or os.environ.get("SMTP_USER", "")
        self.password = password or os.environ.get("SMTP_PASSWORD", "")
        self.sender = sender or os.environ.get("MAIL_FROM", "")

    @property
    def ready(self) -> bool:
        return bool(self.host and self.sender)

    def send_pending(self, db: Database) -> int:
        if not self.ready:
            return 0
        sent = 0
        for m in db.query("SELECT * FROM outbox WHERE sent IS NULL ORDER BY at LIMIT 50"):
            msg = EmailMessage()
            msg["From"], msg["To"], msg["Subject"] = self.sender, m["to_addr"], m["subject"]
            msg.set_content(m["body"] + "\n\n(Sent by your parish website.)")
            try:
                with smtplib.SMTP(self.host, self.port, timeout=15) as s:
                    s.starttls()
                    if self.user:
                        s.login(self.user, self.password)
                    s.send_message(msg)
                db.run("UPDATE outbox SET sent = ? WHERE id = ?", datetime.now(timezone.utc).isoformat(timespec="seconds"), m["id"])
                sent += 1
            except (OSError, smtplib.SMTPException) as e:
                db.run("UPDATE outbox SET error = ? WHERE id = ?", str(e)[:300], m["id"])
        return sent
