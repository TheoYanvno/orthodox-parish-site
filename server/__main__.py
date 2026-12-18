"""Run the parish server.

    python -m server                      serves on http://127.0.0.1:8000 (for trying it out)
    python -m server add-parish SLUG "Full name" "Short name" https://parish-site.org [more origins...]
    python -m server add-account SLUG username "Full Name" role birthdate      asks for a password
    python -m server nightly              the nightly clean-up (the server runs it by itself at 3 AM)
    python -m server mail                 sends email waiting in the outbox
    python -m server backup               copies the database into the backups folder now
    python -m server restore FILE         puts a backup back (stop the server first)

On the real server, deploy/cloud-init.sh runs it with waitress behind Caddy (HTTPS) as a systemd service.
"""
from __future__ import annotations

import getpass
import json
import os
import sys
import threading
import time
from datetime import date, datetime

from .app import ParishServer, hash_password, iso, new_id, nightly
from .db import Database
from .backup import backup, restore
from .mail import Mailer


def nightly_loop(db: Database, mail: Mailer) -> None:
    """Runs the clean-up once a night at 3 AM server time, and sends queued email every minute."""
    last = None
    while True:
        try:
            if datetime.now().hour == 3 and last != date.today():
                print("[nightly]", nightly(db), "backup:", backup(db), flush=True)
                last = date.today()
            mail.send_pending(db)
        except Exception as e:  # keep the loop alive
            print("[nightly] error:", e, file=sys.stderr, flush=True)
        time.sleep(60)


def main(argv: list[str]) -> None:
    db = Database()
    mail = Mailer()
    if argv[:1] == ["add-parish"]:
        slug, name, short, *origins = argv[1:]
        db.run("INSERT INTO parishes (slug, name, short_name, origins, settings, created) VALUES (?, ?, ?, ?, '{}', ?)",
               slug, name, short, json.dumps(origins), iso())
        print(f"Added {name} ({slug}), allowed from: {', '.join(origins) or 'nowhere yet'}")
    elif argv[:1] == ["add-account"]:
        slug, username, name, role, born = argv[1:6]
        parish = db.one("SELECT * FROM parishes WHERE slug = ?", slug)
        if not parish:
            sys.exit(f"No parish {slug}. Add it first with add-parish.")
        password = getpass.getpass(f"Password for {username}: ")
        db.run("""INSERT INTO accounts (id, username, password, name, birthdate, home, role, approved, since)
                  VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)""", new_id("a-"), username.lower(), hash_password(password), name, born,
               parish["short_name"], role, iso())
        print(f"Added {name} (@{username}) as {role} at {parish['short_name']}.")
    elif argv[:1] == ["nightly"]:
        print(nightly(db))
    elif argv[:1] == ["backup"]:
        print(f"Backed up to {backup(db) or 'nowhere (PostgreSQL: use Neon point-in-time restore)'}")
    elif argv[:1] == ["restore"]:
        restore(db, argv[1])
        print(f"Restored {argv[1]}. The previous database was kept beside it as .before-restore.db. Start the server again.")
    elif argv[:1] == ["mail"]:
        print(f"Sent {mail.send_pending(db)} emails.")
    else:
        app = ParishServer(db, mail if mail.ready else None)
        threading.Thread(target=nightly_loop, args=(db, mail), daemon=True).start()
        host, port = os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", "8000"))
        try:
            from waitress import serve  # the real server
            print(f"Parish server on http://{host}:{port} (waitress)")
            serve(app, host=host, port=port, threads=8)
        except ImportError:
            from wsgiref.simple_server import make_server
            print(f"Parish server on http://{host}:{port} (for trying out; install waitress for real use)")
            make_server(host, port, app).serve_forever()


if __name__ == "__main__":
    main(sys.argv[1:])
