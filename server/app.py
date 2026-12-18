"""The parish server: one small program that every parish website talks to.

Each parish's website stays independent (its own address, its own chat, its own parish office); they share this
server and its database, each row marked with its parish. One account signs in on every parish's website, but a
person belongs to one parish at a time (tools/transfer.py). Every rule the website shows is checked again here,
with the same Python files the site's tests use (tools/permissions.py, safeguarding.py, transfer.py,
chat_access.py, moderation.py, retention.py), because a browser can be made to send anything.

It uses only Python's standard library, so it runs the same on Windows and Linux. It is a WSGI app:
`python -m server` serves it for trying out; on the real server waitress or gunicorn serve it (deploy/).
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import chat_access  # noqa: E402
import moderation  # noqa: E402
import permissions  # noqa: E402
import retention  # noqa: E402
import safeguarding  # noqa: E402
import transfer  # noqa: E402
from accounts import COMMON, USERNAME  # noqa: E402

from .db import Database, loads  # noqa: E402

DEFAULTS = json.loads((ROOT / "src" / "data" / "parish.json").read_text(encoding="utf-8"))
DEFAULTS.pop("headDeacon", None)  # the sample site's head deacon; each parish names its own
EVIDENCE = {"report", "alert", "contact", "concern"}
SESSION_DAYS = 30
PUBLIC_FORMS = {"prayer", "message", "newcomer", "bulletin", "pastoral"}
PASTORAL_STATUS = ("new", "scheduled", "done")
MAX_TEXT = 2000
LETTER_DAYS = 365  # letters between the head clergy are deleted after a year


def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(d: datetime | None = None) -> str:
    return (d or now()).isoformat(timespec="seconds")


def new_id(prefix: str = "") -> str:
    return prefix + secrets.token_hex(8)


# ---------- passwords ----------

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2 ** 14, r=8, p=1, dklen=32)
    return f"scrypt$16384$8$1${salt.hex()}${digest.hex()}"


def check_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        got = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(got.hex(), digest)
    except (ValueError, TypeError):
        return False


def password_problem(username: str, password: str) -> str | None:
    if len(password) < 8:
        return "The password needs at least 8 characters."
    if password.lower() in COMMON or username.lower() in password.lower():
        return "Choose a password that is harder to guess (not a common word or the username)."
    return None


# ---------- two-step sign-in (an authenticator app's six-digit codes, RFC 6238) ----------

def totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp_code(secret: str, at: float | None = None, step: int = 30) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    counter = int((time.time() if at is None else at) // step)
    digest = hmac.new(key, counter.to_bytes(8, "big"), hashlib.sha1).digest()
    offset = digest[-1] & 15
    return f"{(int.from_bytes(digest[offset:offset + 4], 'big') & 0x7FFFFFFF) % 1_000_000:06d}"


def totp_ok(secret: str | None, code: str, at: float | None = None) -> bool:
    """A code from now, or 30 seconds either side (phone clocks drift)."""
    code = re.sub(r"\D", "", str(code or ""))
    t = time.time() if at is None else at
    return bool(secret) and len(code) == 6 and any(hmac.compare_digest(totp_code(secret, t + d), code) for d in (-30, 0, 30))


class HTTPError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


def need(ok: bool, status: int, message: str) -> None:
    if not ok:
        raise HTTPError(status, message)


# ---------- the app ----------

class ParishServer:
    def __init__(self, db: Database | None = None, mail=None, turnstile_secret: str | None = None, require_two_step: bool | None = None):
        self.db = db or Database()
        # Clergy, staff and the safeguarding person get their part of the parish office only after turning on
        # two-step sign-in (PARISH_REQUIRE_TWO_STEP=0 turns the rule off, for trying the server out).
        self.require_two_step = (os.environ.get("PARISH_REQUIRE_TWO_STEP", "1") != "0") if require_two_step is None else require_two_step
        self.mail = mail  # server.mail.Mailer, or None to only queue email in the outbox table
        self.turnstile_secret = turnstile_secret if turnstile_secret is not None else os.environ.get("TURNSTILE_SECRET", "")
        self.attempts: dict[str, list[float]] = {}
        self.routes = [
            ("GET", r"/api/health", self.health),
            ("GET", r"/api/parish", self.get_parish),
            ("PUT", r"/api/parish/settings", self.put_settings),
            ("POST", r"/api/signup", self.signup),
            ("POST", r"/api/login", self.login),
            ("POST", r"/api/logout", self.logout),
            ("GET", r"/api/me", self.get_me),
            ("PATCH", r"/api/me", self.patch_me),
            ("POST", r"/api/children", self.add_child),
            ("POST", r"/api/me/two-step", self.two_step),
            ("GET", r"/api/me/reports", self.my_reports),
            ("PATCH", r"/api/children/(?P<id>[\w-]+)", self.patch_child),
            ("GET", r"/api/people", self.people),
            ("PATCH", r"/api/people/(?P<id>[\w-]+)", self.patch_person),
            ("POST", r"/api/approvals/(?P<id>[\w-]+)", self.decide_account),
            ("POST", r"/api/join", self.request_join),
            ("POST", r"/api/join/(?P<id>[\w-]+)", self.decide_join),
            ("GET", r"/api/chat/(?P<room>network|youth|trunk)", self.read_chat),
            ("POST", r"/api/chat/(?P<room>network|youth|trunk)", self.post_chat),
            ("PATCH", r"/api/chat/(?P<room>trunk)/(?P<id>[\w-]+)", self.pin_message),
            ("DELETE", r"/api/chat/(?P<room>network|youth|trunk)/(?P<id>[\w-]+)", self.remove_message),
            ("POST", r"/api/forms/(?P<kind>\w+)", self.public_form),
            ("GET", r"/api/inbox", self.read_inbox),
            ("PATCH", r"/api/inbox/(?P<id>[\w-]+)", self.patch_inbox),
            ("DELETE", r"/api/inbox/(?P<id>[\w-]+)", self.delete_inbox),
            ("GET", r"/api/concerns", self.read_concerns),
            ("PATCH", r"/api/concerns/(?P<id>[\w-]+)", self.patch_concern),
            ("POST", r"/api/archive", self.open_archive),
            ("GET", r"/api/activity", self.read_activity),
            ("POST", r"/api/leaf/missed", self.add_missed),
            ("GET", r"/api/leaf/missed", self.read_missed),
            ("GET", r"/api/letters/parishes", self.letter_parishes),
            ("GET", r"/api/letters", self.read_letters),
            ("POST", r"/api/letters", self.send_letter),
            ("POST", r"/api/letters/read", self.letters_read),
            ("DELETE", r"/api/leaf/missed", self.dismiss_missed),
        ]
        self.compiled = [(m, re.compile(p + "$"), h) for m, p, h in self.routes]

    # WSGI entry point
    def __call__(self, environ, start_response):
        method = environ["REQUEST_METHOD"]
        path = environ.get("PATH_INFO", "")
        origin = environ.get("HTTP_ORIGIN", "")
        headers = [("Content-Type", "application/json; charset=utf-8"), ("Cache-Control", "no-store"),
                   ("X-Content-Type-Options", "nosniff")]
        if origin and self.origin_allowed(origin):
            headers += [("Access-Control-Allow-Origin", origin), ("Vary", "Origin"),
                        ("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Parish"),
                        ("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS"),
                        ("Access-Control-Max-Age", "600")]
        if method == "OPTIONS":
            start_response("204 No Content", headers)
            return [b""]
        try:
            status, body = self.dispatch(method, path, environ)
        except HTTPError as e:
            status, body = e.status, {"error": e.message}
        except Exception as e:  # never show a stack trace to a visitor
            print(f"[server] {method} {path}: {e!r}", file=sys.stderr)
            status, body = 500, {"error": "Something went wrong on the server. Please try again."}
        reason = {200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 401: "Unauthorized",
                  403: "Forbidden", 404: "Not Found", 409: "Conflict", 429: "Too Many Requests"}.get(status, "Error")
        start_response(f"{status} {reason}", headers)
        return [json.dumps(body, default=str).encode()]

    def origin_allowed(self, origin: str) -> bool:
        for row in self.db.query("SELECT origins FROM parishes"):
            if origin in loads(row["origins"], []):
                return True
        return False

    def dispatch(self, method: str, path: str, environ) -> tuple[int, dict]:
        for m, pattern, handler in self.compiled:
            match = pattern.match(path)
            if match and m == method:
                ctx = self.context(environ, match.groupdict())
                return handler(ctx)
        raise HTTPError(404, "Not found.")

    def context(self, environ, params: dict) -> dict:
        size = int(environ.get("CONTENT_LENGTH") or 0)
        need(size <= 64_000, 400, "That is too long.")
        raw = environ["wsgi.input"].read(size) if size else b""
        try:
            body = json.loads(raw) if raw else {}
        except ValueError:
            raise HTTPError(400, "The request wasn't understood.")
        query = dict(urllib.parse.parse_qsl(environ.get("QUERY_STRING", "")))
        slug = environ.get("HTTP_X_PARISH") or query.get("parish") or ""
        parish = self.db.one("SELECT * FROM parishes WHERE slug = ?", slug) if slug else None
        token = (environ.get("HTTP_AUTHORIZATION") or "").removeprefix("Bearer ").strip()
        account = self.account_for(token) if token else None
        ip = (environ.get("HTTP_X_FORWARDED_FOR") or environ.get("REMOTE_ADDR") or "").split(",")[0].strip()
        return {"body": body if isinstance(body, dict) else {}, "query": query, "params": params, "parish": parish,
                "account": account, "token": token, "ip": ip}

    # ---------- helpers ----------

    def settings(self, parish: dict) -> dict:
        """This parish's settings: what it saved in the parish office over the template's defaults."""
        out = json.loads(json.dumps(DEFAULTS))
        out.pop("demo", None)
        out.update(loads(parish["settings"], {}))
        out["name"], out["shortName"] = parish["name"], parish["short_name"]
        return out

    def account_for(self, token: str) -> dict | None:
        row = self.db.one("SELECT a.* FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ? AND s.expires > ?",
                          hashlib.sha256(token.encode()).hexdigest(), iso())
        return row if row and not row["deactivated"] else None

    @staticmethod
    def rules_person(a: dict | None) -> dict | None:
        """An account in the shape the shared rules use."""
        if not a:
            return None
        return {"id": a["id"], "role": a["role"], "home": a["home"], "approved": bool(a["approved"]),
                "deactivated": bool(a["deactivated"]), "parentId": a["parent_id"], "paused": bool(a["paused"])}

    def here(self, ctx) -> dict | None:
        """The signed-in person as this parish sees them: a member of another parish is a visitor with no role
        here (the bishop excepted), the same as asSeenHere in src/lib/transfer.ts. Someone whose role opens part of
        the parish office has it only with two-step sign-in turned on."""
        p = self.rules_person(ctx["account"])
        if p and ctx["parish"] and transfer.is_visitor(p, ctx["parish"]["short_name"]) and p["role"] != "bishop":
            p = {**p, "role": "member", "visiting": True}
        if p and self.needs_two_step(ctx["account"], p):
            p = {**p, "role": "member", "needsTwoStep": True}
        return p

    def office_role(self, a: dict, p: dict) -> bool:
        g = self.settings(self.db.one("SELECT * FROM parishes WHERE short_name = ?", a["home"]) or {"settings": "{}", "name": "", "short_name": ""}).get("safeguarding", {}) if a else {}
        return permissions.can_open(p, "home") or permissions.can_open(p, "inbox") or (bool(g.get("memberId")) and g.get("memberId") == a["id"])

    def needs_two_step(self, a: dict | None, p: dict | None) -> bool:
        return bool(self.require_two_step and a and p and not a.get("totp_on") and self.office_role(a, p))

    def require(self, ctx, section: str | None = None) -> dict:
        need(ctx["parish"] is not None, 400, "Which parish? Send the X-Parish header.")
        p = self.here(ctx)
        need(p is not None, 401, "Please sign in.")
        if section:
            need(permissions.can_open(p, section), 403, "That part of the parish office isn't yours.")
        return p

    def public(self, a: dict, full: bool = False) -> dict:
        out = {"id": a["id"], "name": a["name"], "avatar": a["avatar"], "role": a["role"], "title": a["title"],
               "home": a["home"], "since": a["since"], "approved": bool(a["approved"]), "paused": bool(a["paused"]),
               "parentId": a["parent_id"]}
        if full:
            out.update({"username": a["username"], "email": a["email"], "birthdate": a["birthdate"],
                        "parentConsent": bool(a["parent_consent"]), "deactivated": bool(a["deactivated"]),
                        "movedFrom": a["moved_from"], "movedOn": a["moved_on"]})
        return out

    def log(self, parish: str, who: str, what: str, kind: str) -> None:
        self.db.run("INSERT INTO activity (id, parish, at, who, what, kind) VALUES (?, ?, ?, ?, ?, ?)",
                    new_id(), parish, iso(), who, what, kind)

    def inbox_add(self, parish: str, kind: str, data: dict) -> str:
        item_id = new_id()
        self.db.run("INSERT INTO inbox (id, parish, kind, at, data) VALUES (?, ?, ?, ?, ?)",
                    item_id, parish, kind, iso(), json.dumps(data))
        return item_id

    def inbox_rows(self, parish: str, kinds: set[str] | None = None) -> list[dict]:
        rows = self.db.query("SELECT * FROM inbox WHERE parish = ? ORDER BY at DESC", parish)
        out = [{**loads(r["data"], {}), "id": r["id"], "kind": r["kind"], "at": r["at"], "done": bool(r["done"])} for r in rows]
        return [i for i in out if kinds is None or i["kind"] in kinds]

    def email(self, parish: str, to: str, subject: str, body: str) -> None:
        if not to:
            return
        self.db.run("INSERT INTO outbox (id, parish, at, to_addr, subject, body) VALUES (?, ?, ?, ?, ?, ?)",
                    new_id(), parish, iso(), to, subject, body)
        if self.mail:
            self.mail.send_pending(self.db)

    def limited(self, key: str, most: int = 10, seconds: int = 900) -> bool:
        t = time.time()
        recent = [x for x in self.attempts.get(key, []) if t - x < seconds]
        self.attempts[key] = recent + [t]
        return len(recent) >= most

    def human(self, ctx) -> None:
        """The sign-up checks: a hidden field bots fill in, and Cloudflare Turnstile when the parish uses it."""
        b = ctx["body"]
        need(not b.get("website"), 400, "Please try again.")
        if self.turnstile_secret:
            data = urllib.parse.urlencode({"secret": self.turnstile_secret, "response": b.get("captcha", ""), "remoteip": ctx["ip"]}).encode()
            try:
                with urllib.request.urlopen("https://challenges.cloudflare.com/turnstile/v0/siteverify", data, timeout=8) as r:
                    ok = json.loads(r.read()).get("success")
            except OSError:
                ok = False
            need(bool(ok), 400, "Please complete the check that you're not a robot.")

    # ---------- handlers ----------

    def health(self, ctx):
        self.db.one("SELECT 1 AS ok")
        return 200, {"ok": True}

    def get_parish(self, ctx):
        need(ctx["parish"] is not None, 404, "No such parish.")
        s = self.settings(ctx["parish"])
        s.pop("clergyCalendar", None)  # the clergy calendar is for the parish office only
        return 200, s

    def put_settings(self, ctx):
        me = self.require(ctx, "settings")
        slug = ctx["parish"]["slug"]
        current = loads(ctx["parish"]["settings"], {})
        change = ctx["body"].get("settings")
        need(isinstance(change, dict), 400, "Send the settings to save.")
        for key in ("name", "shortName", "demo"):
            change.pop(key, None)
        old, new = current.get("safeguarding", {}), change.get("safeguarding", current.get("safeguarding", {}))
        if (old.get("memberId"), old.get("person")) != (new.get("memberId"), new.get("person")):
            need(permissions.role_of(me)["id"] in ("bishop", "rector"), 403, "Only the rector or the bishop appoints the safeguarding person.")
            need(safeguarding.may_replace_safeguarding(self.inbox_rows(slug, {"concern"})), 409,
                 "A safeguarding concern is open, so the safeguarding person can't be changed until they close it.")
            self.log(slug, ctx["account"]["name"], f"Appointed {new.get('person') or new.get('name')} as safeguarding person, in place of {old.get('person') or old.get('name') or 'no one'}", "settings")
        if "leaf" in change:
            # Safety answers and the crisis prayers can't be turned off or edited by anyone at the parish.
            responses = change["leaf"].get("responses", {})
            locked = {e for e in _safety_ids()}
            responses["disabled"] = [i for i in responses.get("disabled", []) if i not in locked]
            responses["edited"] = {k: v for k, v in responses.get("edited", {}).items() if k not in locked}
            change["leaf"]["responses"] = responses
        merged = {**current, **change}
        self.db.run("UPDATE parishes SET settings = ? WHERE slug = ?", json.dumps(merged), slug)
        self.log(slug, ctx["account"]["name"], "Saved " + ", ".join(sorted(change)), "settings")
        return 200, {"ok": True}

    def signup(self, ctx):
        need(ctx["parish"] is not None, 400, "Which parish?")
        self.human(ctx)
        b = ctx["body"]
        s = self.settings(ctx["parish"])
        need(bool(s.get("terms", {}).get("approvedOn")), 403, "New accounts open once the clergy approve the terms.")
        need(str(b.get("termsVersion")) == str(s["terms"].get("version")), 400, "Please read and accept the terms.")
        username = str(b.get("username", "")).strip().lower()
        password = str(b.get("password", ""))
        name = str(b.get("name", "")).strip()[:60]
        need(bool(USERNAME.match(username)), 400, "The username needs 3 to 20 letters, numbers, dots or underscores, starting with a letter.")
        need(bool(name), 400, "Add your name.")
        problem = password_problem(username, password)
        need(problem is None, 400, problem or "")
        try:
            born = date.fromisoformat(str(b.get("birthdate", "")))
        except ValueError:
            raise HTTPError(400, "Add your date of birth.")
        need(chat_access.age_on(born, date.today()) >= s["chat"]["adultMinAge"], 400,
             f"Accounts are for adults {s['chat']['adultMinAge']} and older. A parent can add a {s['chat']['youth']['name']} account for a teenager.")
        need(self.db.one("SELECT id FROM accounts WHERE username = ?", username) is None, 409, "That username is taken. Try another.")
        account_id = new_id("a-")
        self.db.run("""INSERT INTO accounts (id, username, password, name, email, birthdate, avatar, home, role, approved,
                       since, terms_version, terms_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'member', 0, ?, ?, ?)""",
                    account_id, username, hash_password(password), name, str(b.get("email", ""))[:120], born.isoformat(),
                    str(b.get("avatar", "tree-1"))[:20], ctx["parish"]["short_name"], iso(), str(s["terms"]["version"]), iso())
        self.email(ctx["parish"]["slug"], s.get("email", ""), f"New member to approve: {name}",
                   f"{name} (@{username}) created an account on the website. Approve them in the parish office, under Inbox.")
        return 201, {"id": account_id, "approved": False}

    def login(self, ctx):
        need(ctx["parish"] is not None, 400, "Which parish?")
        b = ctx["body"]
        username = str(b.get("username", "")).strip().lower()
        need(not self.limited(f"{ctx['ip']}|{username}"), 429, "Too many tries. Please wait 15 minutes and try again.")
        a = self.db.one("SELECT * FROM accounts WHERE username = ?", username)
        need(a is not None and not a["deactivated"] and check_password(str(b.get("password", "")), a["password"]), 401,
             "That username and password don't match.")
        if a["totp_on"]:
            if not b.get("code"):
                return 200, {"needCode": True}  # the password was right; now the code from the app
            need(totp_ok(a["totp_secret"], b["code"]), 401, "That code didn't match. Use the newest code in your authenticator app.")
        token = secrets.token_urlsafe(32)
        self.db.run("INSERT INTO sessions (token, account_id, created, expires) VALUES (?, ?, ?, ?)",
                    hashlib.sha256(token.encode()).hexdigest(), a["id"], iso(), iso(now() + timedelta(days=SESSION_DAYS)))
        ctx["account"] = a
        return 200, {"token": token, "me": self.me_view(ctx)}

    def logout(self, ctx):
        if ctx["token"]:
            self.db.run("DELETE FROM sessions WHERE token = ?", hashlib.sha256(ctx["token"].encode()).hexdigest())
        return 200, {"ok": True}

    def me_view(self, ctx) -> dict:
        a = ctx["account"]
        p = self.here(ctx)
        out = self.public(a, full=True)
        out.update({"role": p["role"], "homeRole": a["role"], "visiting": bool(p.get("visiting")),
                    "twoStep": bool(a["totp_on"]), "needsTwoStep": bool(p.get("needsTwoStep"))})
        if ctx["parish"]:
            out["join"] = transfer.join_check(self.rules_person(a), ctx["parish"]["short_name"], self.inbox_rows(ctx["parish"]["slug"]))
            out["office"] = [s for s in ("home", "inbox", "approve", "news", "services", "people", "leaf", "settings", "activity", "archive")
                             if permissions.can_open(p, s)]
            g = self.settings(ctx["parish"]).get("safeguarding", {})
            out["safeguardingPerson"] = bool(g.get("memberId")) and g.get("memberId") == a["id"] and not p.get("needsTwoStep")
        return out

    def get_me(self, ctx):
        need(ctx["account"] is not None, 401, "Please sign in.")
        return 200, self.me_view(ctx)

    def patch_me(self, ctx):
        need(ctx["account"] is not None, 401, "Please sign in.")
        b, a = ctx["body"], ctx["account"]
        if "avatar" in b:
            self.db.run("UPDATE accounts SET avatar = ? WHERE id = ?", str(b["avatar"])[:20], a["id"])
        if "password" in b:
            need(check_password(str(b.get("current", "")), a["password"]), 403, "Your current password isn't right.")
            problem = password_problem(a["username"], str(b["password"]))
            need(problem is None, 400, problem or "")
            self.db.run("UPDATE accounts SET password = ? WHERE id = ?", hash_password(str(b["password"])), a["id"])
            self.db.run("DELETE FROM sessions WHERE account_id = ? AND token <> ?", a["id"], hashlib.sha256(ctx["token"].encode()).hexdigest())
        return 200, {"ok": True}

    def my_reports(self, ctx):
        """The reports and concerns this person sent, and whether each has been dealt with; nothing about who
        else was involved or what was decided."""
        self.require(ctx)
        out = []
        for i in self.inbox_rows(ctx["parish"]["slug"], {"pastoral"}):
            if i.get("account") == ctx["account"]["id"]:
                out.append({"id": i["id"], "kind": "pastoral", "at": i["at"], "done": i.get("status") == "done", "status": i.get("status", "new"), "about": i.get("type", "")})
        for i in self.inbox_rows(ctx["parish"]["slug"], {"report", "concern"}):
            mine = i.get("account") == ctx["account"]["id"]
            sent = i["kind"] == "concern" or i.get("category") in (None, "reported by a member")  # not the moderator's own reports about them
            if mine and sent:
                done = bool(i.get("closed")) if i["kind"] == "concern" else i["done"]
                out.append({"id": i["id"], "kind": i["kind"], "at": i["at"], "done": done, "about": (i.get("about") or i.get("text") or "")[:120]})
        return 200, {"reports": out}

    def two_step(self, ctx):
        """Turning two-step sign-in on: "start" gives a new secret for the authenticator app, "confirm" with a code
        from the app turns it on. "off" with a current code turns it off."""
        need(ctx["account"] is not None, 401, "Please sign in.")
        a, b = ctx["account"], ctx["body"]
        action = b.get("action")
        if action == "start":
            need(not a["totp_on"], 409, "Two-step sign-in is already on.")
            secret = totp_secret()
            self.db.run("UPDATE accounts SET totp_secret = ? WHERE id = ?", secret, a["id"])
            label = urllib.parse.quote(f"{(ctx['parish'] or {}).get('short_name', 'Parish')}:{a['username']}")
            return 200, {"secret": secret, "url": f"otpauth://totp/{label}?secret={secret}&issuer={urllib.parse.quote('Parish website')}"}
        if action == "confirm":
            need(totp_ok(a["totp_secret"], b.get("code", "")), 400, "That code didn't match. Check the key you typed and try the newest code.")
            self.db.run("UPDATE accounts SET totp_on = 1 WHERE id = ?", a["id"])
            return 200, {"twoStep": True}
        if action == "off":
            need(totp_ok(a["totp_secret"], b.get("code", "")), 400, "That code didn't match.")
            self.db.run("UPDATE accounts SET totp_on = 0, totp_secret = NULL WHERE id = ?", a["id"])
            return 200, {"twoStep": False}
        raise HTTPError(400, "Say start, confirm or off.")

    def add_child(self, ctx):
        me = self.require(ctx)
        need(not me.get("visiting") and not me.get("parentId") and me["approved"], 403, "Only an approved adult member of this parish can add a youth account.")
        s = self.settings(ctx["parish"])
        need(bool(s["features"].get("youth")), 403, f"{s['chat']['youth']['name']} is closed for now.")
        b = ctx["body"]
        username = str(b.get("username", "")).strip().lower()
        try:
            born = date.fromisoformat(str(b.get("birthdate", "")))
        except ValueError:
            born = None
        from accounts import check_child
        taken = {r["username"] for r in self.db.query("SELECT username FROM accounts WHERE username = ?", username)}
        problems = check_child(username, str(b.get("password", "")), str(b.get("confirm", b.get("password", ""))), born, date.today(),
                               taken, s["chat"]["youth"]["minAge"], s["chat"]["youth"]["maxAge"])
        need(not problems, 400, " ".join(problems))
        need(bool(b.get("consent")), 400, "Please agree to the guardian's agreement.")
        child_id = new_id("y-")
        self.db.run("""INSERT INTO accounts (id, username, password, name, birthdate, avatar, home, role, parent_id, parent_consent,
                       approved, since) VALUES (?, ?, ?, ?, ?, ?, ?, 'youth', ?, 1, 0, ?)""",
                    child_id, username, hash_password(str(b["password"])), str(b.get("name", "")).strip()[:60] or username,
                    born.isoformat(), str(b.get("avatar", "tree-1"))[:20], ctx["parish"]["short_name"], ctx["account"]["id"], iso())
        return 201, {"id": child_id, "approved": False}

    def patch_child(self, ctx):
        self.require(ctx)
        child = self.db.one("SELECT * FROM accounts WHERE id = ?", ctx["params"]["id"])
        need(child is not None and child["parent_id"] == ctx["account"]["id"], 403, "That isn't your child's account.")
        b = ctx["body"]
        if "paused" in b:
            self.db.run("UPDATE accounts SET paused = ? WHERE id = ?", int(bool(b["paused"])), child["id"])
        if b.get("deactivated"):
            need(not safeguarding.is_frozen({"id": child["id"]}, self.inbox_rows(ctx["parish"]["slug"], {"concern"})), 409,
                 "This account can't be closed right now. Please contact the parish office.")
            self.db.run("UPDATE accounts SET deactivated = 1 WHERE id = ?", child["id"])
        return 200, {"ok": True}

    def people(self, ctx):
        me = self.require(ctx)
        need(permissions.can_open(me, "people") or permissions.can_open(me, "approve") or me["role"] == "youthLeader", 403, "Not yours to see.")
        rows = self.db.query("SELECT * FROM accounts WHERE home = ? ORDER BY name", ctx["parish"]["short_name"])
        frozen = safeguarding.frozen_ids(self.inbox_rows(ctx["parish"]["slug"], {"concern"}))
        out = []
        for a in rows:
            v = self.public(a, full=permissions.can_open(me, "people"))
            v["canEdit"] = permissions.can_edit(me, self.rules_person(a)) and a["id"] not in frozen
            v["paused_by_safeguarding"] = a["id"] in frozen and permissions.can_edit(me, self.rules_person(a))
            out.append(v)
        return 200, {"people": out}

    def patch_person(self, ctx):
        me = self.require(ctx, "people")
        a = self.db.one("SELECT * FROM accounts WHERE id = ?", ctx["params"]["id"])
        need(a is not None, 404, "No such person.")
        target = self.rules_person(a)
        need(permissions.can_edit(me, target), 403, "You can change only the people below you in your own parish.")
        need(not safeguarding.is_frozen(target, self.inbox_rows(ctx["parish"]["slug"], {"concern"})), 409,
             "Changes to this account are paused by the safeguarding person.")
        b = ctx["body"]
        if "role" in b:
            need(b["role"] in permissions.assignable(me), 403, "You can't give that role.")
        fields = {"role": "role", "name": "name", "title": "title", "avatar": "avatar", "approved": "approved",
                  "paused": "paused", "deactivated": "deactivated"}
        changed = []
        for key, col in fields.items():
            if key in b:
                value = int(bool(b[key])) if key in ("approved", "paused", "deactivated") else str(b[key])[:60]
                self.db.run(f"UPDATE accounts SET {col} = ? WHERE id = ?", value, a["id"])
                changed.append(key)
        self.log(ctx["parish"]["slug"], ctx["account"]["name"], f"Changed {a['name']}: {', '.join(changed) or 'nothing'}", "people")
        return 200, {"ok": True}

    def decide_account(self, ctx):
        me = self.require(ctx)
        a = self.db.one("SELECT * FROM accounts WHERE id = ? AND home = ?", ctx["params"]["id"], ctx["parish"]["short_name"])
        need(a is not None and not a["approved"], 404, "No one by that name is waiting.")
        youth = bool(a["parent_id"])
        need(permissions.can_open(me, "approve") if not youth else (me["role"] == "youthLeader" or permissions.is_clergy(me)), 403,
             "Approving this account isn't yours to do.")
        ok = bool(ctx["body"].get("approve"))
        self.db.run("UPDATE accounts SET approved = ?, deactivated = ?, approved_by = ? WHERE id = ?",
                    int(ok), int(not ok), ctx["account"]["name"] if ok else None, a["id"])
        self.log(ctx["parish"]["slug"], ctx["account"]["name"], f"{'Approved' if ok else 'Declined'} the account of {a['name']}", "approval")
        return 200, {"ok": True}

    def request_join(self, ctx):
        self.require(ctx)
        site = ctx["parish"]["short_name"]
        a = ctx["account"]
        check = transfer.join_check(self.rules_person(a), site, self.inbox_rows(ctx["parish"]["slug"]))
        need(check == "ok", 409, {"member": "You're already a member here.", "child": "Your account moves with your parent's.",
                                  "pending": "Your request is already waiting.", "frozen": "Your account can't move to another parish right now. Please contact the parish office.",
                                  "waiting-approval": "Your account is still waiting for your parish to approve it."}.get(check, "Not possible."))
        kids = self.db.query("SELECT name FROM accounts WHERE parent_id = ? AND deactivated = 0", a["id"])
        self.inbox_add(ctx["parish"]["slug"], "join", {"who": a["id"], "from": a["name"], "home": site, "fromParish": a["home"],
                                                       "homeRole": a["role"], "text": str(ctx["body"].get("text", ""))[:MAX_TEXT],
                                                       "children": [k["name"] for k in kids]})
        return 201, {"ok": True}

    def decide_join(self, ctx):
        me = self.require(ctx, "approve")
        row = self.db.one("SELECT * FROM inbox WHERE id = ? AND parish = ? AND kind = 'join' AND done = 0", ctx["params"]["id"], ctx["parish"]["slug"])
        need(row is not None, 404, "No such request.")
        item = loads(row["data"], {})
        a = self.db.one("SELECT * FROM accounts WHERE id = ?", item["who"])
        ok = bool(ctx["body"].get("approve")) and a is not None
        if ok:
            # Checked again: someone may have been named in a concern since they asked.
            need(not safeguarding.is_frozen({"id": a["id"]}, self.all_concerns()), 409, "This account can't move right now.")
            kids = self.db.query("SELECT * FROM accounts WHERE parent_id = ?", a["id"])
            moves = transfer.transfer_changes(self.rules_person(a), ctx["parish"]["short_name"], [self.rules_person(k) for k in kids], date.today().isoformat())
            for account_id, c in moves.items():
                self.db.run("UPDATE accounts SET home = ?, moved_from = ?, moved_on = ?, approved = ? WHERE id = ?",
                            c["home"], c["movedFrom"], c["movedOn"], int(c["approved"]), account_id)
                if "role" in c:
                    self.db.run("UPDATE accounts SET role = ?, paused = 0, title = '' WHERE id = ?", c["role"], account_id)
        self.db.run("UPDATE inbox SET done = 1, data = ? WHERE id = ?",
                    json.dumps({**item, "decision": "approved" if ok else "declined", "decidedBy": ctx["account"]["name"]}), row["id"])
        self.log(ctx["parish"]["slug"], ctx["account"]["name"], f"{'Welcomed' if ok else 'Declined'} {item['from']} from {item['fromParish']}", "approval")
        return 200, {"ok": True}

    def all_concerns(self) -> list[dict]:
        rows = self.db.query("SELECT * FROM inbox WHERE kind = 'concern'")
        return [{**loads(r["data"], {}), "kind": "concern"} for r in rows]

    # chat
    def room_access(self, ctx, room: str) -> str:
        a = ctx["account"]
        if not a or not ctx["parish"]:
            return "none"
        s = self.settings(ctx["parish"])
        if room == "youth" and not s["features"].get("youth"):
            return "none"
        if room == "trunk" and s["features"].get("trunk") is False:
            return "none"
        p = self.here(ctx)  # an office role without two-step sign-in is a plain member: no Trunk
        return chat_access.access(room, date.fromisoformat(a["birthdate"]), date.today(), approved=bool(a["approved"]),
                                  parent_consent=bool(a["parent_consent"]), youth_leader=p["role"] == "youthLeader" or permissions.is_clergy(p),
                                  paused=bool(a["paused"]), chat=s["chat"], home=a["home"], site=ctx["parish"]["short_name"],
                                  clergy=permissions.is_clergy(p))

    def read_chat(self, ctx):
        room = ctx["params"]["room"]
        can = self.room_access(ctx, room)
        need(can != "none", 403, "This room isn't open to you.")
        s = self.settings(ctx["parish"])
        since = iso(now() - timedelta(days=s["chat"].get("keepDays", 30)))
        rows = self.db.query("SELECT m.*, a.name, a.avatar FROM messages m LEFT JOIN accounts a ON a.id = m.author "
                             "WHERE m.parish = ? AND m.room = ? AND m.removed = 0 AND m.at > ? AND (m.only_for IS NULL OR m.only_for = ?) ORDER BY m.at",
                             ctx["parish"]["slug"], room, since, ctx["account"]["id"])
        return 200, {"access": can, "messages": [{"id": r["id"], "by": r["author"], "name": r["name"] or "Leaf", "avatar": r["avatar"],
                                                  "text": r["text"], "at": r["at"], "only": r["only_for"], "pinned": bool(r.get("pinned"))} for r in rows]}

    def post_chat(self, ctx):
        room = ctx["params"]["room"]
        need(self.room_access(ctx, room) == "post", 403, "You can read this room but not post in it." if self.room_access(ctx, room) == "monitor" else "This room isn't open to you.")
        a, slug = ctx["account"], ctx["parish"]["slug"]
        text = str(ctx["body"].get("text", "")).strip()[:MAX_TEXT]
        need(bool(text), 400, "Write something first.")
        verdict = moderation.check_message(text, ("contact",) if room == "trunk" else ())  # the clergy may share numbers
        if not verdict.allowed:
            youth = room == "youth"
            told = moderation.alert_recipients(verdict.category, youth, bool(a["parent_id"]))
            kind = "alert" if verdict.action == "support" else "contact" if verdict.category == "contact" else "report"
            self.inbox_add(slug, kind, {"who": a["name"], "from": a["name"], "account": a["id"], "room": room, "category": verdict.category,
                                        "text": text, "to": told, "parentId": a["parent_id"]})
            if verdict.action == "support":
                import support
                reply = support.response(text, told)
                self.db.run("INSERT INTO messages (id, parish, room, author, text, at, only_for) VALUES (?, ?, ?, 'leaf', ?, ?, ?)",
                            new_id("m-"), slug, room, reply, iso(), a["id"])
                g = self.settings(ctx["parish"]).get("safeguarding", {})
                self.email(slug, self.settings(ctx["parish"]).get("email", ""), "A member may be at risk",
                           f"{a['name']} wrote something in the chat that sounds like they may be at risk. Please reach out today.")
                if youth and g.get("email"):
                    self.email(slug, g["email"], "A Seedlings member may be at risk", f"{a['name']} wrote something in Seedlings that sounds like they may be at risk.")
                return 200, {"posted": False, "support": True, "reply": reply}
            if kind == "contact" and youth:
                self.copy_outside(ctx, f"{a['name']} tried to share contact details in Seedlings.")
            return 200, {"posted": False, "blocked": True, "reply": verdict.message}
        message_id = new_id("m-")
        pinned = 1 if room == "trunk" and ctx["body"].get("pin") else 0  # an announcement, kept at the top of the Trunk
        self.db.run("INSERT INTO messages (id, parish, room, author, text, at, pinned) VALUES (?, ?, ?, ?, ?, ?, ?)", message_id, slug, room, a["id"], text, iso(), pinned)
        return 201, {"posted": True, "id": message_id}

    def pin_message(self, ctx):
        """Pins a message in the Trunk as an announcement, or takes it down. Any of the parish's clergy can."""
        room = ctx["params"]["room"]
        need(self.room_access(ctx, room) == "post", 403, "This room isn't open to you.")
        self.db.run("UPDATE messages SET pinned = ? WHERE id = ? AND parish = ? AND room = ?", 1 if ctx["body"].get("pinned") else 0,
                    ctx["params"]["id"], ctx["parish"]["slug"], room)
        return 200, {"ok": True}

    def remove_message(self, ctx):
        room = ctx["params"]["room"]
        me = self.require(ctx)
        can = self.room_access(ctx, room)
        need(can == "monitor" or permissions.is_clergy(me), 403, "Only a moderator can remove messages.")
        self.db.run("UPDATE messages SET removed = 1 WHERE id = ? AND parish = ? AND room = ?", ctx["params"]["id"], ctx["parish"]["slug"], room)
        self.log(ctx["parish"]["slug"], ctx["account"]["name"], f"Removed a message in {room}", "people")
        return 200, {"ok": True}

    def copy_outside(self, ctx, text: str) -> str | None:
        g = self.settings(ctx["parish"]).get("safeguarding", {})
        outside = g.get("outside") or {}
        if outside.get("email"):
            self.email(ctx["parish"]["slug"], outside["email"], f"Safeguarding notice from {ctx['parish']['name']}", text)
        return outside.get("name")

    # forms and the inbox
    def public_form(self, ctx):
        kind = ctx["params"]["kind"]
        need(kind in PUBLIC_FORMS or kind in ("concern", "private", "report"), 404, "No such form.")
        need(ctx["parish"] is not None, 400, "Which parish?")
        need(not ctx["body"].get("website"), 400, "Please try again.")
        need(not self.limited(f"form|{ctx['ip']}", most=20, seconds=3600), 429, "Too many messages. Please try again later.")
        b = ctx["body"]
        text = str(b.get("text", "")).strip()[:MAX_TEXT]
        need(bool(text), 400, "Write something first.")
        data = {"from": str(b.get("from", ""))[:80], "contact": str(b.get("contact", ""))[:120], "text": text}
        if kind in ("concern", "private", "report"):  # from members in the chat: signed in
            self.require(ctx)
            a = ctx["account"]
            data.update({"from": a["name"], "who": a["name"], "account": a["id"], "room": str(b.get("room", ""))[:20], "about": str(b.get("about", ""))[:400]})
            if kind == "concern":
                data.update({"named": [], "notes": []})
                if data["room"] == "youth":
                    data["copiedTo"] = self.copy_outside(ctx, "A confidential concern came in from Seedlings. The parish's safeguarding person has it.")
                g = self.settings(ctx["parish"]).get("safeguarding", {})
                self.email(ctx["parish"]["slug"], g.get("email", ""), "A confidential concern", "A member sent a confidential concern. Open the Safeguarding page in the parish office.")
        else:
            data["prayerList"] = bool(b.get("prayerList"))
            if kind == "pastoral":  # a sacrament or a visit: what and when only, never what's confessed or medical
                data.update({"type": str(b.get("type", ""))[:60], "when": str(b.get("when", ""))[:200], "status": "new"})
                if ctx["account"]:
                    data.update({"account": ctx["account"]["id"], "from": data["from"] or ctx["account"]["name"]})
        self.inbox_add(ctx["parish"]["slug"], kind, data)
        return 201, {"ok": True}

    def read_inbox(self, ctx):
        me = self.require(ctx)
        need(permissions.can_open(me, "inbox") or me["role"] == "youthLeader", 403, "The inbox isn't yours.")
        items = [i for i in self.inbox_rows(ctx["parish"]["slug"]) if i["kind"] != "concern"]
        if not permissions.is_clergy(me):  # requests for sacraments and visits are for the clergy only
            items = [i for i in items if i["kind"] != "pastoral"]
        if not permissions.can_open(me, "inbox"):  # a youth leader sees the youth room's reports only
            items = [i for i in items if i["kind"] in ("report", "contact") and i.get("room") == "youth"]
        if not permissions.can_open(me, "approve"):
            items = [i for i in items if i["kind"] != "join"]
        waiting = [self.public(a, full=True) for a in self.db.query(
            "SELECT * FROM accounts WHERE home = ? AND approved = 0 AND deactivated = 0", ctx["parish"]["short_name"])]
        return 200, {"items": items, "waiting": waiting}

    def patch_inbox(self, ctx):
        me = self.require(ctx, "inbox")
        row = self.db.one("SELECT * FROM inbox WHERE id = ? AND parish = ? AND kind <> 'concern'", ctx["params"]["id"], ctx["parish"]["slug"])
        need(row is not None, 404, "No such item.")
        if row["kind"] == "pastoral":
            need(permissions.is_clergy(me), 403, "Pastoral requests are for the clergy.")
            status = ctx["body"].get("status") or ("done" if ctx["body"].get("done") else None)
            if status in PASTORAL_STATUS:
                data = {**loads(row["data"], {}), "status": status}
                self.db.run("UPDATE inbox SET data = ?, done = ? WHERE id = ?", json.dumps(data), int(status == "done"), row["id"])
            return 200, {"ok": True}
        self.db.run("UPDATE inbox SET done = ? WHERE id = ?", int(bool(ctx["body"].get("done", True))), row["id"])
        return 200, {"ok": True}

    def delete_inbox(self, ctx):
        self.require(ctx, "inbox")
        row = self.db.one("SELECT * FROM inbox WHERE id = ? AND parish = ?", ctx["params"]["id"], ctx["parish"]["slug"])
        need(row is not None, 404, "No such item.")
        need(row["kind"] not in EVIDENCE, 403, "Reports, safety alerts and concerns can't be removed by anyone. They're kept a year.")
        need(bool(row["done"]), 409, "Mark it done first.")
        self.db.run("DELETE FROM inbox WHERE id = ?", row["id"])
        return 200, {"ok": True}

    # safeguarding: the safeguarding person only, never the clergy or the bishop
    def safeguarding_person(self, ctx) -> dict:
        me = self.require(ctx)
        g = self.settings(ctx["parish"]).get("safeguarding", {})
        need(bool(g.get("memberId")) and g["memberId"] == ctx["account"]["id"] and not me.get("visiting"), 403,
             "Only the parish's safeguarding person can open this.")
        need(not me.get("needsTwoStep"), 403, "Turn on two-step sign-in in your profile first.")
        return me

    def read_concerns(self, ctx):
        self.safeguarding_person(ctx)
        slug = ctx["parish"]["slug"]
        openings = self.db.query("SELECT at, who, what FROM activity WHERE parish = ? AND kind = 'archive' ORDER BY at DESC LIMIT 20", slug)
        return 200, {"concerns": self.inbox_rows(slug, {"concern"}), "alerts": [i for i in self.inbox_rows(slug, {"contact", "alert"}) if i.get("room") == "youth"],
                     "archiveOpenings": openings}

    def patch_concern(self, ctx):
        self.safeguarding_person(ctx)
        slug, who = ctx["parish"]["slug"], ctx["account"]["name"]
        row = self.db.one("SELECT * FROM inbox WHERE id = ? AND parish = ? AND kind = 'concern'", ctx["params"]["id"], slug)
        need(row is not None, 404, "No such concern.")
        c = loads(row["data"], {})
        need(not c.get("closed"), 409, "This concern is closed.")
        b, today = ctx["body"], date.today().isoformat()
        notes = list(c.get("notes", []))
        if "named" in b:
            ids = [str(x) for x in b["named"]][:20]
            here = {r["id"]: r for r in self.db.query("SELECT * FROM accounts WHERE home = ?", ctx["parish"]["short_name"])}
            need(all(i in here for i in ids), 400, "Name only people of this parish.")
            for i in set(ids) - set(c.get("named", [])):
                notes.append({"by": who, "on": today, "text": f"Named {here[i]['name']}; their account is frozen", "auto": True})
            for i in set(c.get("named", [])) - set(ids):
                notes.append({"by": who, "on": today, "text": f"Removed {here[i]['name'] if i in here else 'someone'} from the concern", "auto": True})
            c["named"] = ids
            people = [self.rules_person(here[i]) for i in ids]
            if safeguarding.needs_outside_copy({**c, "kind": "concern"}, people) and not c.get("copiedTo"):
                c["copiedTo"] = self.copy_outside(ctx, f"A safeguarding concern at {ctx['parish']['name']} names a member of the clergy. The parish's safeguarding person has it.")
        if b.get("note"):
            notes.append({"by": who, "on": today, "text": str(b["note"])[:MAX_TEXT]})
        if b.get("close"):
            outcome = str(b.get("outcome", "")).strip()
            need(len(outcome) >= 10, 400, "Say what was done before closing the concern.")
            c["closed"] = {"by": who, "on": today, "outcome": outcome[:MAX_TEXT]}
            notes.append({"by": who, "on": today, "text": f"Closed: {outcome[:MAX_TEXT]}"})
        c["notes"] = notes
        self.db.run("UPDATE inbox SET data = ?, done = ? WHERE id = ?", json.dumps(c), int(bool(c.get("closed"))), row["id"])
        return 200, {"concern": {**c, "id": row["id"]}}

    def open_archive(self, ctx):
        me = self.require(ctx)
        g = self.settings(ctx["parish"]).get("safeguarding", {})
        sg_person = bool(g.get("memberId")) and g["memberId"] == ctx["account"]["id"] and not me.get("needsTwoStep")
        allowed = safeguarding.may_open_archive(me, permissions.can_open(me, "archive") or sg_person, self.inbox_rows(ctx["parish"]["slug"], {"concern"}))
        need(allowed, 403, "The chat archive isn't open to you.")
        reason = str(ctx["body"].get("reason", "")).strip()
        need(len(reason) >= 10, 400, "Say why you're opening the archive (at least 10 characters).")
        slug = ctx["parish"]["slug"]
        self.log(slug, ctx["account"]["name"], f"Opened the chat archive: {reason[:300]}", "archive")
        rows = self.db.query("SELECT ar.*, a.name FROM archive ar LEFT JOIN accounts a ON a.id = ar.author WHERE ar.parish = ? ORDER BY ar.at DESC LIMIT 2000", slug)
        return 200, {"messages": [{"id": r["id"], "room": r["room"], "by": r["author"], "name": r["name"] or "Leaf", "text": r["text"], "at": r["at"]} for r in rows]}

    # Letters between parishes: a directory of parishes (with each one's patron icon), and for each one a private
    # conversation between the head clergy of the two parishes (the bishop, the rectors, the head deacons). Each
    # parish is otherwise separate; no one else can read these, Leaf doesn't read them, and they go after a year.
    def head_deacon_of(self, home: str) -> str | None:
        row = self.db.one("SELECT * FROM parishes WHERE short_name = ?", home)
        return self.settings(row).get("headDeacon") if row else None

    def is_head_listed(self, a: dict) -> bool:
        return bool(a["approved"]) and not a["deactivated"] and permissions.is_head_clergy(self.rules_person(a), self.head_deacon_of(a["home"]))

    def is_head(self, a: dict | None) -> bool:
        p = self.rules_person(a)
        if not p or self.needs_two_step(a, p):  # the head clergy write only once two-step sign-in is on
            return False
        return permissions.is_head_clergy(p, self.head_deacon_of(a["home"]))

    def heads(self) -> dict[str, list[dict]]:
        """Every parish's (and diocese's) head clergy, by home."""
        out: dict[str, list[dict]] = {}
        for a in self.db.query("SELECT * FROM accounts WHERE role IN ('bishop', 'rector', 'deacon') AND approved = 1 AND deactivated = 0"):
            if self.is_head_listed(a):
                out.setdefault(a["home"], []).append({"id": a["id"], "name": a["name"], "role": a["role"], "avatar": a["avatar"]})
        return out

    def require_head(self, ctx) -> dict:
        need(ctx["account"] is not None, 401, "Please sign in.")
        need(self.is_head(ctx["account"]), 403, "Letters are for the bishop, the rectors and the head deacons.")
        return ctx["account"]

    def letter_parishes(self, ctx):
        a = self.require_head(ctx)
        rows = {r["short_name"]: r for r in self.db.query("SELECT * FROM parishes")}
        out = []
        for home, people in self.heads().items():
            if home == a["home"]:
                continue
            row = rows.get(home)
            s = loads(row["settings"], {}) if row else {}  # what the parish set itself, not the template's samples
            out.append({"home": home, "name": row["name"] if row else home, "city": (s.get("address") or {}).get("city", ""),
                        "icon": ((s.get("about") or {}).get("patron") or {}).get("icon", ""),
                        "diocese": any(p["role"] == "bishop" for p in people), "heads": people})
        return 200, {"parishes": sorted(out, key=lambda p: (not p["diocese"], p["name"]))}

    def read_letters(self, ctx):
        a = self.require_head(ctx)
        home = a["home"]
        rows = self.db.query("SELECT l.*, s.name AS sender_name FROM letters l LEFT JOIN accounts s ON s.id = l.sender "
                             "WHERE (l.from_home = ? OR l.to_home = ?) AND l.at > ? ORDER BY l.at", home, home, iso(now() - timedelta(days=LETTER_DAYS)))
        seen = {r["home"]: r["at"] for r in self.db.query("SELECT * FROM letter_seen WHERE account = ?", a["id"])}
        return 200, {"letters": [{"id": r["id"], "by": r["sender"], "byName": r["sender_name"], "from": r["from_home"], "to": r["to_home"],
                                  "text": r["text"], "at": r["at"]} for r in rows], "seen": seen}

    def send_letter(self, ctx):
        a = self.require_head(ctx)
        need(not self.limited(f"letter|{a['id']}", most=60, seconds=3600), 429, "Too many letters this hour.")
        to = str(ctx["body"].get("to", ""))
        need(to != a["home"] and to in self.heads(), 400, "Letters go to another parish's head clergy.")
        text = str(ctx["body"].get("text", "")).strip()[:MAX_TEXT]
        need(bool(text), 400, "Write something first.")
        letter_id = new_id("l-")
        self.db.run("INSERT INTO letters (id, sender, from_home, to_home, text, at) VALUES (?, ?, ?, ?, ?, ?)", letter_id, a["id"], a["home"], to, text, iso())
        self.mark_seen(a["id"], to)
        their = self.db.one("SELECT slug FROM parishes WHERE short_name = ?", to)
        for p in self.heads().get(to, []):  # a short note by email, never the letter itself
            acc = self.db.one("SELECT email FROM accounts WHERE id = ?", p["id"])
            if acc and acc["email"] and their:
                self.email(their["slug"], acc["email"], f"A letter from {a['home']}", f"{a['name']} of {a['home']} wrote to your parish's clergy. Sign in to read it.")
        return 201, {"id": letter_id}

    def mark_seen(self, account: str, home: str) -> None:
        self.db.run("DELETE FROM letter_seen WHERE account = ? AND home = ?", account, home)
        self.db.run("INSERT INTO letter_seen (account, home, at) VALUES (?, ?, ?)", account, home, iso())

    def letters_read(self, ctx):
        a = self.require_head(ctx)
        self.mark_seen(a["id"], str(ctx["body"].get("with", ""))[:120])
        return 200, {"ok": True}

    # Questions Leaf couldn't answer: the words only, no name or account, for the clergy to teach him.
    def add_missed(self, ctx):
        need(ctx["parish"] is not None, 400, "Which parish?")
        need(not self.limited(f"missed|{ctx['ip']}", most=30, seconds=3600), 429, "Too many.")
        q = _missed_key(str(ctx["body"].get("q", "")))
        need(len(q) >= 3, 400, "Nothing to note.")
        slug = ctx["parish"]["slug"]
        if self.db.one("SELECT q FROM leaf_missed WHERE parish = ? AND q = ?", slug, q):
            self.db.run("UPDATE leaf_missed SET count = count + 1, at = ? WHERE parish = ? AND q = ?", iso(), slug, q)
        else:
            self.db.run("INSERT INTO leaf_missed (parish, q, at) VALUES (?, ?, ?)", slug, q, iso())
        return 201, {"ok": True}

    def read_missed(self, ctx):
        self.require(ctx, "leaf")
        since = iso(now() - timedelta(days=60))
        rows = self.db.query("SELECT q, at, count FROM leaf_missed WHERE parish = ? AND at > ? ORDER BY count DESC, at DESC LIMIT 200", ctx["parish"]["slug"], since)
        return 200, {"missed": rows}

    def dismiss_missed(self, ctx):
        self.require(ctx, "leaf")
        self.db.run("DELETE FROM leaf_missed WHERE parish = ? AND q = ?", ctx["parish"]["slug"], _missed_key(ctx["query"].get("q", "")))
        return 200, {"ok": True}

    def read_activity(self, ctx):
        self.require(ctx, "activity")
        rows = self.db.query("SELECT at, who, what, kind FROM activity WHERE parish = ? ORDER BY at DESC LIMIT 500", ctx["parish"]["slug"])
        return 200, {"activity": rows}


def _missed_key(q: str) -> str:
    return " ".join(q.lower().split())[:300]


def _safety_ids() -> list[str]:
    try:
        data = json.loads((ROOT / "src" / "data" / "leaf.json").read_text(encoding="utf-8"))
        return [e["id"] for e in data.get("knowledge", []) if e.get("priority")]
    except (OSError, ValueError):
        return []


def nightly(db: Database, at: datetime | None = None) -> dict:
    """What the server does every night for each parish: messages past keepDays leave the chat for the private
    archive; the archive past archiveDays is deleted; reports, alerts and concerns past reportKeepDays are deleted;
    old sessions go. The same rules as tools/retention.py and src/lib/retention.ts."""
    at = at or now()
    counts = {"archived": 0, "deleted": 0, "evidence": 0}
    for parish in db.query("SELECT * FROM parishes"):
        chat = {**DEFAULTS["chat"], **loads(parish["settings"], {}).get("chat", {})}
        slug = parish["slug"]
        rows = db.query("SELECT * FROM messages WHERE parish = ?", slug)
        keep, old = retention.to_archive(rows, at, chat.get("keepDays", 30))
        for m in old:
            if not m.get("only_for"):  # Leaf's private replies to one person aren't archived
                db.run("INSERT INTO archive (id, parish, room, author, text, at, archived) VALUES (?, ?, ?, ?, ?, ?, ?)",
                       m["id"], slug, m["room"], m["author"], m["text"], m["at"], iso(at))
            db.run("DELETE FROM messages WHERE id = ?", m["id"])
            counts["archived"] += 1
        archived = db.query("SELECT * FROM archive WHERE parish = ?", slug)
        kept = {m["id"] for m in retention.keep_archive(archived, at, chat.get("archiveDays", 365))}
        for m in archived:
            if m["id"] not in kept:
                db.run("DELETE FROM archive WHERE id = ?", m["id"])
                counts["deleted"] += 1
        items = db.query("SELECT * FROM inbox WHERE parish = ?", slug)
        kept = {i["id"] for i in retention.keep_evidence(items, at, chat.get("reportKeepDays", 365))}
        for i in items:
            # Open concerns are never deleted, however old.
            if i["id"] not in kept and not (i["kind"] == "concern" and not loads(i["data"], {}).get("closed")):
                db.run("DELETE FROM inbox WHERE id = ?", i["id"])
                counts["evidence"] += 1
    db.run("DELETE FROM sessions WHERE expires < ?", iso(at))
    db.run("DELETE FROM leaf_missed WHERE at < ?", iso(at - timedelta(days=60)))
    db.run("DELETE FROM letters WHERE at < ?", iso(at - timedelta(days=LETTER_DAYS)))
    return counts
