"""The parish server (server/app.py), called the way a parish website calls it, with an in-memory database."""
import io
import json
import sys
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from server.app import ParishServer, hash_password, iso, new_id, nightly  # noqa: E402
from server.db import Database  # noqa: E402

TERMS = {"terms": {"version": "1.0", "approvedOn": "2026-12-01", "approvedBy": "Fr. Test"}}


class Client:
    def __init__(self, app, parish="st-example", origin="https://stexample.org"):
        self.app, self.parish, self.origin, self.token = app, parish, origin, None

    def call(self, method, path, body=None, parish=None):
        raw = json.dumps(body).encode() if body is not None else b""
        env = {"REQUEST_METHOD": method, "PATH_INFO": path.split("?")[0], "QUERY_STRING": path.partition("?")[2],
               "CONTENT_LENGTH": str(len(raw)), "wsgi.input": io.BytesIO(raw), "REMOTE_ADDR": "203.0.113.9",
               "HTTP_X_PARISH": parish or self.parish, "HTTP_ORIGIN": self.origin}
        if self.token:
            env["HTTP_AUTHORIZATION"] = f"Bearer {self.token}"
        out = {}

        def start(status, headers):
            out["status"], out["headers"] = int(status.split()[0]), dict(headers)
        body = b"".join(self.app(env, start))
        return out["status"], json.loads(body or b"{}"), out["headers"]

    def login(self, username, password="good-password-1", parish=None):
        status, data, _ = self.call("POST", "/api/login", {"username": username, "password": password}, parish)
        assert status == 200, data
        self.token = data["token"]
        return data["me"]


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.db = Database("sqlite:///:memory:")
        self.app = ParishServer(self.db, turnstile_secret="", require_two_step=False)
        for slug, name, short, origin in [("st-example", "St. Example Orthodox Church", "St. Example", "https://stexample.org"),
                                          ("holy-trinity", "Holy Trinity Mission", "Holy Trinity", "https://holytrinity.org")]:
            settings = {**TERMS, "email": f"office@{slug}.org", "safeguarding": {"memberId": "sg", "person": "Helen", "email": "sg@example.org",
                                                                                 "outside": {"name": "Diocese Safeguarding Office", "email": "diocese@example.org"}}}
            self.db.run("INSERT INTO parishes (slug, name, short_name, origins, settings, created) VALUES (?, ?, ?, ?, ?, ?)",
                        slug, name, short, json.dumps([origin]), json.dumps(settings), iso())
        people = [("rector", "frtest", "Fr. Test", "rector", "St. Example", None, 1980),
                  ("deacon", "deacon", "Dn. Test", "deacon", "St. Example", None, 1985),
                  ("leader", "peter", "Peter", "youthLeader", "St. Example", None, 1990),
                  ("maria", "maria", "Maria", "member", "St. Example", None, 1988),
                  ("theo", "theodora", "Theodora", "youth", "St. Example", "maria", date.today().year - 15),
                  ("sg", "helen", "Helen", "council", "St. Example", None, 1970),
                  ("nina", "nina", "Nina", "member", "Holy Trinity", None, 1987),
                  ("luke", "luke", "Luke", "youth", "Holy Trinity", "nina", date.today().year - 14),
                  ("otherrector", "frother", "Fr. Other", "rector", "Holy Trinity", None, 1975)]
        for pid, user, name, role, home, parent, year in people:
            self.db.run("""INSERT INTO accounts (id, username, password, name, birthdate, home, role, parent_id, parent_consent, approved, since)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)""", pid, user, PASSWORD_HASH, name, f"{year}-01-01", home, role, parent,
                        int(bool(parent)), iso())
        self.c = Client(self.app)

    def tearDown(self):
        self.db.close()

    # accounts
    def test_signup_needs_an_adult_a_good_password_and_the_terms(self):
        base = {"name": "New Person", "username": "newperson", "password": "a-good-pass-9", "birthdate": "1990-05-05", "termsVersion": "1.0"}
        self.assertEqual(self.c.call("POST", "/api/signup", {**base, "birthdate": f"{date.today().year - 15}-01-01"})[0], 400)
        self.assertEqual(self.c.call("POST", "/api/signup", {**base, "password": "password"})[0], 400)
        self.assertEqual(self.c.call("POST", "/api/signup", {**base, "termsVersion": "0.9"})[0], 400)
        self.assertEqual(self.c.call("POST", "/api/signup", {**base, "website": "spam"})[0], 400)
        status, data, _ = self.c.call("POST", "/api/signup", base)
        self.assertEqual(status, 201)
        self.assertEqual(self.c.call("POST", "/api/signup", base)[0], 409)  # the username is taken
        self.assertEqual(self.db.one("SELECT home, approved FROM accounts WHERE id = ?", data["id"]), {"home": "St. Example", "approved": 0})
        self.assertTrue(self.db.one("SELECT * FROM outbox WHERE to_addr = 'office@st-example.org'"))

    def test_passwords_are_hashed_and_tries_are_limited(self):
        stored = self.db.one("SELECT password FROM accounts WHERE id = 'maria'")["password"]
        self.assertTrue(stored.startswith("scrypt$") and "good-password-1" not in stored)
        for _ in range(10):
            self.assertEqual(self.c.call("POST", "/api/login", {"username": "maria", "password": "wrong"})[0], 401)
        self.assertEqual(self.c.call("POST", "/api/login", {"username": "maria", "password": "good-password-1"})[0], 429)

    def test_cors_only_for_registered_parish_sites(self):
        _, _, headers = self.c.call("GET", "/api/health")
        self.assertEqual(headers.get("Access-Control-Allow-Origin"), "https://stexample.org")
        _, _, headers = Client(self.app, origin="https://evil.example").call("GET", "/api/health")
        self.assertNotIn("Access-Control-Allow-Origin", headers)

    def test_the_clergy_calendar_stays_private(self):
        self.db.run("UPDATE parishes SET settings = ? WHERE slug = 'st-example'", json.dumps({**TERMS, "clergyCalendar": [{"who": "x", "reason": "Sick"}]}))
        self.assertNotIn("clergyCalendar", self.c.call("GET", "/api/parish")[1])

    # one account, one parish at a time
    def test_a_visitor_gets_no_role_no_office_and_no_chat(self):
        me = self.c.login("frother")
        self.assertTrue(me["visiting"])
        self.assertEqual((me["role"], me["homeRole"], me["office"]), ("member", "rector", []))
        self.assertEqual(self.c.call("GET", "/api/chat/network")[0], 403)
        self.assertEqual(self.c.call("GET", "/api/people")[0], 403)
        self.assertEqual(self.c.call("GET", "/api/chat/network", parish="holy-trinity")[0], 200)  # at home it works

    def test_joining_another_parish_moves_the_account_and_its_children(self):
        self.c.login("nina")
        self.assertEqual(self.c.call("POST", "/api/join", {"text": "We moved here."})[0], 201)
        self.assertEqual(self.c.call("POST", "/api/join", {})[0], 409)  # already waiting
        rector = Client(self.app)
        rector.login("frtest")
        item = next(i for i in rector.call("GET", "/api/inbox")[1]["items"] if i["kind"] == "join")
        self.assertEqual(item["children"], ["Luke"])
        self.assertEqual(rector.call("POST", f"/api/join/{item['id']}", {"approve": True})[0], 200)
        self.assertEqual(self.db.one("SELECT home, role, moved_from FROM accounts WHERE id = 'nina'"),
                         {"home": "St. Example", "role": "member", "moved_from": "Holy Trinity"})
        self.assertEqual(self.db.one("SELECT home, approved FROM accounts WHERE id = 'luke'"), {"home": "St. Example", "approved": 0})
        self.assertEqual(self.c.call("GET", "/api/chat/network")[0], 200)
        self.assertEqual(self.c.call("GET", "/api/chat/network", parish="holy-trinity")[0], 403)  # the old parish's chat is closed
        deacon = Client(self.app)
        deacon.login("deacon")
        self.assertEqual(deacon.call("POST", f"/api/join/{item['id']}", {"approve": True})[0], 403)

    def test_a_rector_who_moves_leaves_his_role_behind(self):
        self.c.login("frother")
        self.c.call("POST", "/api/join", {})
        rector = Client(self.app)
        rector.login("frtest")
        item = next(i for i in rector.call("GET", "/api/inbox")[1]["items"] if i["kind"] == "join")
        rector.call("POST", f"/api/join/{item['id']}", {"approve": True})
        self.assertEqual(self.db.one("SELECT role FROM accounts WHERE id = 'otherrector'")["role"], "member")

    # permissions
    def test_people_can_change_only_those_below_them(self):
        self.c.login("deacon")
        self.assertEqual(self.c.call("PATCH", "/api/people/rector", {"paused": True})[0], 403)
        rector = Client(self.app)
        rector.login("frtest")
        self.assertEqual(rector.call("PATCH", "/api/people/deacon", {"title": "Protodeacon"})[0], 200)
        self.assertEqual(rector.call("PATCH", "/api/people/maria", {"role": "bishop"})[0], 403)
        self.assertEqual(rector.call("PATCH", "/api/people/nina", {"paused": True})[0], 403)  # another parish's member

    # chat
    def test_chat_moderation_blocks_and_supports(self):
        self.c.login("maria")
        self.assertEqual(self.c.call("POST", "/api/chat/network", {"text": "Christ is born!"})[0], 201)
        status, data, _ = self.c.call("POST", "/api/chat/network", {"text": "call me at 407-555-0123"})
        self.assertFalse(data["posted"])
        status, data, _ = self.c.call("POST", "/api/chat/network", {"text": "I want to kill myself"})
        self.assertTrue(data["support"])
        texts = [m["text"] for m in self.c.call("GET", "/api/chat/network")[1]["messages"]]
        self.assertIn("Christ is born!", texts)
        self.assertNotIn("I want to kill myself", texts)
        other = Client(self.app)
        other.login("deacon")
        self.assertFalse(any(m["only"] for m in other.call("GET", "/api/chat/network")[1]["messages"]))  # Leaf's reply is private

    def test_letters_between_the_head_clergy_of_parishes(self):
        rector = Client(self.app)
        rector.login("frtest")
        parishes = rector.call("GET", "/api/letters/parishes")[1]["parishes"]
        self.assertEqual([(p["home"], [h["id"] for h in p["heads"]]) for p in parishes], [("Holy Trinity", ["otherrector"])])
        self.assertEqual(rector.call("POST", "/api/letters", {"to": "Holy Trinity", "text": "Could your deacon serve with us at Theophany?"})[0], 201)
        self.assertEqual(rector.call("POST", "/api/letters", {"to": "St. Example", "text": "to ourselves"})[0], 400)
        self.assertEqual(rector.call("POST", "/api/letters", {"to": "Nowhere", "text": "hello"})[0], 400)
        self.c.login("maria")
        self.assertEqual(self.c.call("GET", "/api/letters")[0], 403)
        self.assertEqual(self.c.call("POST", "/api/letters", {"to": "Holy Trinity", "text": "hi"})[0], 403)
        deacon = Client(self.app)
        deacon.login("deacon")
        self.assertEqual(deacon.call("GET", "/api/letters")[0], 403)
        # The parish names him head deacon: now he shares the parish's conversations.
        row = self.db.one("SELECT settings FROM parishes WHERE slug = 'st-example'")
        self.db.run("UPDATE parishes SET settings = ? WHERE slug = 'st-example'", json.dumps({**json.loads(row["settings"]), "headDeacon": "deacon"}))
        self.assertEqual([l["text"] for l in deacon.call("GET", "/api/letters")[1]["letters"]], ["Could your deacon serve with us at Theophany?"])
        other = Client(self.app, parish="holy-trinity", origin="https://holytrinity.org")
        other.login("frother", parish="holy-trinity")
        mine = other.call("GET", "/api/letters/parishes", parish="holy-trinity")[1]["parishes"]
        self.assertEqual({h["id"] for h in mine[0]["heads"]}, {"rector", "deacon"})
        data = other.call("GET", "/api/letters", parish="holy-trinity")[1]
        self.assertEqual((data["letters"][0]["by"], data["seen"]), ("rector", {}))
        other.call("POST", "/api/letters/read", {"with": "St. Example"}, parish="holy-trinity")
        self.assertIn("St. Example", other.call("GET", "/api/letters", parish="holy-trinity")[1]["seen"])
        self.assertEqual(other.call("POST", "/api/letters", {"to": "St. Example", "text": "Yes, he can come."}, parish="holy-trinity")[0], 201)
        self.assertEqual(len(rector.call("GET", "/api/letters")[1]["letters"]), 2)
        self.assertEqual(self.app.db.one("SELECT COUNT(*) AS n FROM letters")["n"], 2)

    def test_the_trunk_is_for_the_clergy(self):
        self.c.login("maria")
        self.assertEqual(self.c.call("GET", "/api/chat/trunk")[0], 403)
        self.assertEqual(self.c.call("POST", "/api/chat/trunk", {"text": "hello"})[0], 403)
        rector = Client(self.app)
        rector.login("frtest")
        status, data, _ = rector.call("POST", "/api/chat/trunk", {"text": "Lenten schedule: Presanctified on Wednesdays at 6 PM.", "pin": True})
        self.assertEqual(status, 201)
        self.assertEqual(rector.call("POST", "/api/chat/trunk", {"text": "Call me at 407-555-0123 about the hospital visit"})[0], 201)
        deacon = Client(self.app)
        deacon.login("deacon")
        msgs = deacon.call("GET", "/api/chat/trunk")[1]["messages"]
        self.assertEqual([m["pinned"] for m in msgs], [True, False])
        self.assertEqual(deacon.call("PATCH", f"/api/chat/trunk/{data['id']}", {"pinned": False})[0], 200)
        self.assertFalse(deacon.call("GET", "/api/chat/trunk")[1]["messages"][0]["pinned"])
        self.assertEqual(self.c.call("PATCH", f"/api/chat/trunk/{data['id']}", {"pinned": True})[0], 403)
        # still checked for crisis and abuse
        self.assertTrue(deacon.call("POST", "/api/chat/trunk", {"text": "I want to kill myself"})[1]["support"])

    def test_teens_only_in_seedlings_and_reports_cannot_be_deleted(self):
        teen = Client(self.app)
        teen.login("theodora")
        self.assertEqual(teen.call("GET", "/api/chat/network")[0], 403)
        self.assertEqual(teen.call("POST", "/api/chat/youth", {"text": "add me on snapchat"})[1]["posted"], False)
        rector = Client(self.app)
        rector.login("frtest")
        report = next(i for i in rector.call("GET", "/api/inbox")[1]["items"] if i["kind"] in ("contact", "report"))
        rector.call("PATCH", f"/api/inbox/{report['id']}", {"done": True})
        self.assertEqual(rector.call("DELETE", f"/api/inbox/{report['id']}")[0], 403)
        self.assertTrue(self.db.one("SELECT * FROM outbox WHERE to_addr = 'diocese@example.org'"))  # copied outside

    # safeguarding
    def test_only_the_safeguarding_person_reads_concerns(self):
        teen = Client(self.app)
        teen.login("theodora")
        self.assertEqual(teen.call("POST", "/api/forms/concern", {"text": "Someone asked me to keep a secret.", "room": "youth"})[0], 201)
        for who in ("frtest", "deacon"):
            other = Client(self.app)
            other.login(who)
            self.assertEqual(other.call("GET", "/api/concerns")[0], 403)
            self.assertFalse(any(i["kind"] == "concern" for i in other.call("GET", "/api/inbox")[1].get("items", [])))
        sg = Client(self.app)
        sg.login("helen")
        concern = sg.call("GET", "/api/concerns")[1]["concerns"][0]
        self.assertEqual(concern["copiedTo"], "Diocese Safeguarding Office")

    def test_naming_someone_freezes_them_until_the_concern_closes(self):
        Client(self.app).login("maria")
        m = Client(self.app)
        m.login("maria")
        m.call("POST", "/api/forms/concern", {"text": "The deacon said something that worried me."})
        sg = Client(self.app)
        sg.login("helen")
        cid = sg.call("GET", "/api/concerns")[1]["concerns"][0]["id"]
        sg.call("PATCH", f"/api/concerns/{cid}", {"named": ["deacon"]})
        rector = Client(self.app)
        rector.login("frtest")
        self.assertEqual(rector.call("PATCH", "/api/people/deacon", {"paused": True})[0], 409)
        self.assertEqual(rector.call("PUT", "/api/parish/settings", {"settings": {"safeguarding": {"memberId": "maria", "person": "Maria"}}})[0], 409)
        self.assertTrue(self.db.one("SELECT * FROM outbox WHERE to_addr = 'diocese@example.org'"))  # names clergy: copied outside
        self.assertEqual(sg.call("PATCH", f"/api/concerns/{cid}", {"close": True, "outcome": "short"})[0], 400)
        self.assertEqual(sg.call("PATCH", f"/api/concerns/{cid}", {"close": True, "outcome": "Spoke with both; the diocese reviewed it."})[0], 200)
        self.assertEqual(rector.call("PATCH", "/api/people/deacon", {"paused": True})[0], 200)

    def test_the_archive_needs_a_reason_and_is_logged(self):
        rector = Client(self.app)
        rector.login("frtest")
        self.assertEqual(rector.call("POST", "/api/archive", {"reason": "why"})[0], 400)
        self.assertEqual(rector.call("POST", "/api/archive", {"reason": "A parent asked about a message."})[0], 200)
        sg = Client(self.app)
        sg.login("helen")
        self.assertEqual(len(sg.call("GET", "/api/concerns")[1]["archiveOpenings"]), 1)

    def test_safety_answers_stay_locked_when_settings_are_saved(self):
        rector = Client(self.app)
        rector.login("frtest")
        rector.call("PUT", "/api/parish/settings", {"settings": {"leaf": {"responses": {"disabled": ["kb-0645", "kb-0045"]}}}})
        saved = json.loads(self.db.one("SELECT settings FROM parishes WHERE slug = 'st-example'")["settings"])
        self.assertEqual(saved["leaf"]["responses"]["disabled"], ["kb-0045"])

    def test_unanswered_questions_are_kept_without_names_for_the_leaf_page(self):
        for _ in range(2):
            self.assertEqual(self.c.call("POST", "/api/leaf/missed", {"q": "Is there a  Greek festival?"})[0], 201)
        self.assertEqual(self.c.call("GET", "/api/leaf/missed")[0], 401)
        rector = Client(self.app)
        rector.login("frtest")
        missed = rector.call("GET", "/api/leaf/missed")[1]["missed"]
        self.assertEqual([(m["q"], m["count"]) for m in missed], [("is there a greek festival?", 2)])
        rector.call("DELETE", "/api/leaf/missed?q=Is%20there%20a%20greek%20festival%3F")
        self.assertEqual(rector.call("GET", "/api/leaf/missed")[1]["missed"], [])

    def test_office_accounts_need_two_step_sign_in(self):
        from server.app import totp_code
        app = ParishServer(self.db, turnstile_secret="", require_two_step=True)
        c = Client(app)
        me = c.login("frtest")
        self.assertEqual((me["office"], me["needsTwoStep"]), ([], True))
        self.assertEqual(c.call("GET", "/api/inbox")[0], 403)
        secret = c.call("POST", "/api/me/two-step", {"action": "start"})[1]["secret"]
        self.assertEqual(c.call("POST", "/api/me/two-step", {"action": "confirm", "code": "000000"})[0], 400)
        self.assertEqual(c.call("POST", "/api/me/two-step", {"action": "confirm", "code": totp_code(secret)})[0], 200)
        c.token = None
        status, data, _ = c.call("POST", "/api/login", {"username": "frtest", "password": "good-password-1"})
        self.assertEqual(data, {"needCode": True})
        status, data, _ = c.call("POST", "/api/login", {"username": "frtest", "password": "good-password-1", "code": totp_code(secret)})
        self.assertEqual(status, 200)
        c.token = data["token"]
        self.assertIn("inbox", data["me"]["office"])
        self.assertEqual(c.call("GET", "/api/inbox")[0], 200)
        member = Client(app)
        self.assertFalse(member.login("maria")["needsTwoStep"])  # members don't need it

    def test_pastoral_requests_go_to_the_clergy_only_and_show_their_status(self):
        self.c.login("maria")
        self.assertEqual(self.c.call("POST", "/api/forms/pastoral", {"text": "House blessing", "type": "House blessing", "when": "Evenings"})[0], 201)
        helen = Client(self.app)
        helen.login("helen")  # council: has the inbox, but not pastoral requests
        self.assertFalse(any(i["kind"] == "pastoral" for i in helen.call("GET", "/api/inbox")[1].get("items", [])))
        rector = Client(self.app)
        rector.login("frtest")
        item = next(i for i in rector.call("GET", "/api/inbox")[1]["items"] if i["kind"] == "pastoral")
        self.assertEqual(helen.call("PATCH", f"/api/inbox/{item['id']}", {"status": "done"})[0], 403)
        rector.call("PATCH", f"/api/inbox/{item['id']}", {"status": "scheduled"})
        mine = self.c.call("GET", "/api/me/reports")[1]["reports"]
        self.assertEqual([(r["about"], r["status"]) for r in mine], [("House blessing", "scheduled")])

    def test_members_see_their_own_reports_and_when_they_are_reviewed(self):
        self.c.login("maria")
        self.c.call("POST", "/api/forms/report", {"text": "unkind", "about": "Someone: unkind", "room": "network"})
        self.assertEqual([r["done"] for r in self.c.call("GET", "/api/me/reports")[1]["reports"]], [False])
        rector = Client(self.app)
        rector.login("frtest")
        rid = next(i["id"] for i in rector.call("GET", "/api/inbox")[1]["items"] if i["kind"] == "report")
        rector.call("PATCH", f"/api/inbox/{rid}", {"done": True})
        self.assertEqual([r["done"] for r in self.c.call("GET", "/api/me/reports")[1]["reports"]], [True])

    def test_totp_codes_match_the_standard(self):
        from server.app import totp_code
        # RFC 6238's test key ("12345678901234567890"), at 59 seconds: 94287082, of which an app shows the last six
        self.assertEqual(totp_code("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", at=59), "287082")

    # the nightly clean-up
    def test_nightly_archives_old_messages_and_keeps_open_concerns(self):
        old = iso(datetime.now(timezone.utc) - timedelta(days=45))
        ancient = iso(datetime.now(timezone.utc) - timedelta(days=400))
        self.db.run("INSERT INTO messages (id, parish, room, author, text, at) VALUES ('m1', 'st-example', 'network', 'maria', 'old', ?)", old)
        self.db.run("INSERT INTO messages (id, parish, room, author, text, at) VALUES ('m2', 'st-example', 'network', 'maria', 'new', ?)", iso())
        self.db.run("INSERT INTO archive (id, parish, room, author, text, at, archived) VALUES ('a1', 'st-example', 'network', 'maria', 'x', ?, ?)", ancient, ancient)
        self.db.run("INSERT INTO inbox (id, parish, kind, at, data) VALUES ('c1', 'st-example', 'concern', ?, '{}')", ancient)
        self.db.run("INSERT INTO inbox (id, parish, kind, at, data) VALUES ('r1', 'st-example', 'report', ?, '{}')", ancient)
        counts = nightly(self.db)
        self.assertEqual(counts, {"archived": 1, "deleted": 1, "evidence": 1})
        self.assertEqual([r["id"] for r in self.db.query("SELECT id FROM messages")], ["m2"])
        self.assertTrue(self.db.one("SELECT * FROM archive WHERE id = 'm1'"))
        self.assertTrue(self.db.one("SELECT * FROM inbox WHERE id = 'c1'"))  # an open concern is never deleted


PASSWORD_HASH = hash_password("good-password-1")

if __name__ == "__main__":
    unittest.main()
