"""Builds what Leaf, the parish helper, knows: the questions people ask and the answers it gives.

Writes src/data/leaf.json. Answers can hold placeholders such as {nextService} or {address}, which
the site fills in from the parish settings and the Church calendar at the moment someone asks, so
Leaf's answers are never out of date. Links are written [like this](#/visit).

    python tools/build_leaf.py            builds src/data/leaf.json   (or: npm run leaf)
    python tools/build_leaf.py "question" shows which answer Leaf would give
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import leaf_knowledge  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "leaf.json"

# Each topic: keywords (a phrase counts double, "weak" words half), the answer, and buttons for what people often ask next.
TOPICS = [
    {
        "id": "greeting",
        "keywords": ["hi", "hello", "hey", "good morning", "good evening", "christ is risen", "bless", "leaf"],
        "answer": "Hello, I'm Leaf, the parish's automated helper. Ask me about service times, directions, the livestream, "
                  "fasting and feasts, or what to expect on a first visit.",
    },
    {
        "id": "abilities",
        "keywords": ["what can you do", "what do you do", "who are you", "what are you", "what can i ask", "how do you work",
                     "what can you help", "how can you help", "your name", "commands", "abilities", "what can leaf do",
                     "what does leaf do", "how do i use you"],
        "weak": ["help"],
        "answer": "I'm Leaf, the parish's automated helper (a computer program, not a person). Here's what I can do:\n"
                  "- **Answer questions** about service times, directions, the livestream, fasting, feasts, confession and Communion\n"
                  "- **Scripture:** ask \"What does John 3:16 say?\" or \"Who was Moses?\"\n"
                  "- **Show you around:** say \"give me a tour\"\n"
                  "- **Report a problem or request an update** to the website: I'll walk you through it on the page\n"
                  "- **Change the language:** write to me in your language, or say \"switch to Greek\"\n"
                  "- **Play Orthodox chant:** say \"play some music\"\n"
                  "- **In the members' chat:** I keep the rooms kind, post the daily prayer and saint, and share prayer requests (type /help there)\n"
                  "- **For the clergy:** say \"give me an update\" and I'll walk you through what's new",
    },
    {
        "id": "services",
        "keywords": ["service", "services", "liturgy", "schedule", "sunday", "vespers", "matins", "orthros", "mass",
                     "worship", "akathist"],
        "weak": ["when", "time", "times", "start", "begin", "starts", "today", "tonight"],
        "answer": "The next service is **{nextService}**.\n\nEvery week:\n{schedule}\n\nFeast days have their own "
                  "services, listed in the bulletin. [All service times](#/services)",
    },
    {
        "id": "location",
        "keywords": ["where", "address", "directions", "location", "located", "parking", "park", "map", "find you",
                     "get there", "drive"],
        "answer": "We're at **{address}**. [Get directions]({mapsLink})\n\nParking is free beside the church, and the "
                  "entrance has no steps.",
    },
    {
        "id": "livestream",
        "keywords": ["livestream", "live stream", "stream", "streamed", "watch", "online", "youtube", "live", "video",
                     "from home", "homebound"],
        "answer": "{streamInfo} It plays right on the [Watch Live page](#/live), with no account needed. If you are "
                  "sick or homebound, the priest is glad to bring you Holy Communion: call {phone}.",
    },
    {
        "id": "fasting",
        "keywords": ["fast", "fasting", "fasts", "lent", "eat", "food", "meat", "dairy", "diet", "wednesday", "friday"],
        "answer": "Today: **{today}**. {currentFast}\n\nMost Wednesdays and Fridays are also fast days. How to keep the fast is something "
                  "to work out with the priest, who can help you fit it to your health and family. "
                  "[Fasting seasons](#/services)",
    },
    {
        "id": "feasts",
        "keywords": ["feast", "feasts", "holiday", "holidays", "christmas", "nativity", "pascha", "easter",
                     "theophany", "epiphany", "annunciation", "pentecost", "ascension", "dormition",
                     "transfiguration", "calendar"],
        "answer": "The next Great Feast is **{nextFeast}**. Pascha this year is **{pascha}**. "
                  "[Coming feasts](#/services)",
    },
    {
        "id": "visit",
        "keywords": ["first time", "first visit", "visit", "visiting", "visitor", "new", "newcomer", "expect", "wear",
                     "dress", "clothes", "stand", "not orthodox", "curious", "come"],
        "answer": "You're very welcome! Come about 10 minutes early. Most people stand during the services, but there "
                  "are seats for anyone who needs one. Wear modest, comfortable clothes. Join in as much or as little "
                  "as you like, and stay for coffee hour afterward. [Plan a visit](#/visit)",
    },
    {
        "id": "communion",
        "keywords": ["communion", "eucharist", "receive", "antidoron", "blessed bread", "take communion", "receive communion"],
        "answer": "Holy Communion is received by Orthodox Christians who have prepared for it. Everyone is welcome to "
                  "come forward at the end of the Liturgy for a blessing and the blessed bread (antidoron). If you "
                  "have questions about receiving, please speak with the priest.",
    },
    {
        "id": "confession",
        "keywords": ["confession", "confess", "repentance", "spiritual father", "spiritual advice", "counsel"],
        "answer": "Confession is heard after Saturday Vespers, or by appointment with the priest. For anything about "
                  "your spiritual life, the priest is the right person to talk to: {phone} or {email}.",
    },
    {
        "id": "sacraments",
        "keywords": ["baptism", "baptize", "baptized", "christening", "chrismation", "convert", "become orthodox",
                     "join the church", "wedding", "marry", "married", "marriage", "funeral", "memorial", "died",
                     "death", "house blessing", "bless my house", "catechumen"],
        "answer": "For baptisms, becoming Orthodox, weddings, funerals, memorials and house blessings, please talk with "
                  "the priest, who will walk you through each step. For a death in the family, call {phone} at any "
                  "hour. [More about the sacraments](#/services)",
    },
    {
        "id": "contact",
        "keywords": ["priest", "father", "contact", "phone", "call", "email", "office", "talk to", "speak to",
                     "reach", "hours", "deacon", "clergy"],
        "answer": "{priest} You can reach the parish office at {phone} or {email}. Office hours: {officeHours}. "
                  "[Send a message](#/contact)",
    },
    {
        "id": "give",
        "keywords": ["give", "giving", "donate", "donation", "tithe", "offering", "pledge", "stewardship", "support",
                     "money", "pay"],
        "answer": "Thank you for wanting to support the parish! You can [give online](#/give), use the offering basket "
                  "at any service, or mail a check to the parish office.",
    },
    {
        "id": "saint",
        "keywords": ["saint", "saints", "saint of the day", "saint of the week", "patron", "name day"],
        "answer": "The saint of the week is **{saint}**.",
    },
    {
        "id": "announcements",
        "keywords": ["announcement", "announcements", "bulletin", "news", "newsletter", "events", "event",
                     "happening", "coffee hour", "volunteer"],
        "answer": "This week:\n{announcements}\n\n[Sign up for the bulletin](#/life)",
    },
    {
        "id": "children",
        "keywords": ["children", "child", "kids", "kid", "baby", "church school", "sunday school", "teens", "youth",
                     "family", "families"],
        "answer": "Children are welcome in the services, and church school meets after Holy Communion on Sundays. "
                  "Seedlings is the youth chat for ages 13 to 17. A parent sets up each account from their own, and the clergy can close the room at any time. [Parish life](#/life)",
    },
    {
        "id": "members",
        "keywords": ["chat", "members", "member", "sign in", "log in", "login", "account", "join the chat",
                     "youth group", "age", "rules", "branches", "seedlings"],
        "answer": "Branches, the parish's own chat, is for adults 18 and older, and only this parish's members can join. Seedlings, the youth chat, is for ages 13 to 17: "
                  "a parent sets up each youth account, and the clergy can close the room at any time. The clergy approve adult accounts and a youth leader approves each Seedlings account, and I check every message for bad language "
                  "and hurtful words. [Account](#/account)",
    },
    {
        "id": "nearby",
        "keywords": ["nearby", "other parishes", "other churches", "near me", "traveling", "travelling", "another church"],
        "answer": "Every parish has its own website. [See nearby parishes](#/nearby)",
    },
    {
        "id": "support",
        "keywords": ["problem", "broken", "bug", "error", "not working", "isnt working", "is broken", "doesnt work", "report a problem", "website", "site", "update the",
                     "change the", "ticket", "fix", "typo", "wrong"],
        "answer": "Sorry about that! Just tell me **\"I'd like to report a problem\"** or **\"I'd like to request an update\"**, "
                  "and I'll send it to the right person with a ticket number to follow it.",
    },
    {
        "id": "readings",
        "keywords": ["readings", "reading today", "todays reading", "epistle", "gospel", "scripture", "lectionary",
                     "daily readings", "lives of the saints"],
        "answer": "Today's Epistle and Gospel and the lives of the saints are in the [daily readings]({readingsLink}). "
                  "Today: **{today}**.",
    },
    {
        "id": "orthodoxy",
        "keywords": ["orthodox", "orthodoxy", "believe", "beliefs", "faith", "icons", "icon", "creed", "catholic",
                     "protestant", "difference"],
        "answer": "The Orthodox Church traces its life without a break to Christ and the apostles, and its faith is "
                  "summed up in the Nicene Creed. The best way to learn is to come and see, and the priest is always "
                  "glad to answer questions. [What is Orthodoxy?](#/about)",
    },
    {
        "id": "language",
        "keywords": ["language", "languages", "translate", "translation", "english only", "what languages", "translate the", "other language"],
        "answer": "I can switch this website to any of 29 languages of the Orthodox Churches, from Greek, Russian and "
                  "Arabic to Georgian, Romanian and Japanese. Just ask, for example \"Switch to Greek\", "
                  "\"Ελληνικά\" or \"/language Spanish\", and say \"English\" to switch back.",
    },
    {
        "id": "reading",
        "keywords": ["book", "books", "read", "reading", "bible", "study bible", "learn more", "recommend"],
        "answer": "A few good places to start: *The Orthodox Church* by Timothy Ware, *For the Life of the World* by "
                  "Fr. Alexander Schmemann, and the *AbrahamsTree Study Bible* by Theo Yanvno, which reads the whole "
                  "Bible week by week. There are twenty in all, with where to buy each. [Recommended reading](#/resources)",
    },
]

# Commands members can type in the chat rooms or in the Ask Leaf box.
COMMANDS = [
    {"command": "/help", "about": "Show what I can do",
     "answer": "Here's what I can do:\n{commands}\n\nYou can also ask me a question, like \"@Leaf when is confession?\""},
    {"command": "/resources", "about": "Recommended reading and where to buy it",
     "answer": "Twenty recommended books on prayer, the saints, the Church Fathers and the Bible, with where to buy each "
               "one: the parish bookstore first, then Orthodox publishers and any bookseller. "
               "[Recommended reading](#/resources)"},
    {"command": "/study", "about": "The AbrahamsTree Study Bible",
     "answer": "The *AbrahamsTree Study Bible* by Theo Yanvno reads the whole Bible, with every book of the Orthodox Old "
               "Testament, week by week, with a saint, a prayer to learn and a map for each week. "
               "It's sold on Amazon. [Recommended reading](#/resources)"},
    {"command": "/language", "about": "Show the website in another language, e.g. /language Greek",
     "answer": "Type the language after the command, for example: /language Greek, /language Русский or /language English"},
    {"command": "/music", "about": "Play Orthodox chant (say \"stop the music\" to turn it off)",
     "answer": "Ask me to \"play some music\" and I'll play Orthodox chant in a small player in the corner."},
    {"command": "/rules", "about": "Community guidelines",
     "answer": "Our guidelines:\n- Speak to one another with love (Ephesians 4:29): no cursing, insults or mocking anyone's faith.\n"
               "- No phone numbers, email addresses or other apps in the chat, and don't ask anyone for theirs. There are no private messages here; the parish office can put people in touch.\n- Stay on topic: faith, the parishes and parish life.\n"
               "- Disagree kindly, and leave hard questions about faith to the clergy.\n"
               "- Use /report if something is wrong. A moderator will look at it."},
    {"command": "/new", "about": "Information for new members",
     "answer": "Welcome! A few good places to start: [Plan a visit](#/visit), [What is Orthodoxy?](#/about), "
               "[service times](#/services) and [nearby parishes](#/nearby). Type /rules to read the guidelines."},
    {"command": "/report", "about": "Flag the last message for a moderator",
     "answer": "Thank you. I've flagged the last message for a moderator to review."},
    {"command": "/prayer", "about": "Share a prayer request with the room, e.g. /prayer for my mother's surgery",
     "answer": "Your prayer request has been shared. Lord, have mercy."},
    {"command": "/anonymous", "about": "Ask Leaf to share a prayer request with the room without your name",
     "answer": "I shared your prayer request with the room without your name, and offered a prayer with it. Lord, have mercy."},
    {"command": "/concern", "about": "Tell the safeguarding team about something that worried you, in confidence",
     "answer": "Thank you for telling us. Only the parish's safeguarding person can see this: not the room, not other "
               "members, not the clergy and not your parents. Someone will look into it. You can also go outside the parish "
               "at any time:\n{outsideHelp}"},
    {"command": "/private", "about": "Send a prayer request privately to the clergy only",
     "answer": "Your prayer request was sent privately to the clergy. No one else can see it. Lord, have mercy."},
]

FALLBACK = ("I'm not sure about that one. The parish office can help: {phone} or {email}, or "
            "[send a message](#/contact). You can also ask me about service times, directions, the livestream, "
            "fasting, feasts or a first visit.")

SUGGESTIONS = ["When is the next service?", "Where are you?", "Is there a livestream?", "What should I expect?",
               "Is it a fast day?"]


def tokens(text: str) -> tuple[str, list[str]]:
    clean = " " + re.sub(r"[^a-z]+", " ", text.lower().replace("'", "")).strip() + " "
    return clean, clean.split()


def best_topic(question: str, topics: list[dict] = TOPICS) -> str | None:
    return best_topic_scored(question, topics)[0]


def best_topic_scored(question: str, topics: list[dict] = TOPICS) -> tuple[str | None, float]:
    """The topic whose keywords match best, with its score: a phrase is worth 2, a word 1 and a common "weak" word
    like "when" 0.5 (plural 's' allowed). Ties go to the earlier topic."""
    clean, words = tokens(question)
    best, best_score = None, 0
    for t in topics:
        score = 0
        for k in t["keywords"]:
            k = k.replace("'", "")
            if " " in k:
                score += 2 if f" {k} " in clean else 0
            elif k in words or f"{k}s" in words:
                score += 1
        score += sum(0.5 for k in t.get("weak", []) if k in words)
        if score > best_score:
            best, best_score = t["id"], score
    return best, best_score


# Short traditional prayers Leaf shares in the chat rooms, one each day in turn.
PRAYERS = [
    {"name": "The Trisagion", "text": "Holy God, Holy Mighty, Holy Immortal, have mercy on us. (Three times)"},
    {"name": "Prayer to the Holy Spirit", "text": "O Heavenly King, the Comforter, the Spirit of Truth, who art everywhere present and "
                                                  "fillest all things, Treasury of blessings and Giver of life: come and abide in us, and "
                                                  "cleanse us from every impurity, and save our souls, O Good One."},
    {"name": "The Jesus Prayer", "text": "Lord Jesus Christ, Son of God, have mercy on me, a sinner."},
    {"name": "A morning prayer", "text": "O Lord, grant me to greet the coming day in peace. Help me in all things to rely upon "
                                         "Thy holy will. Teach me to treat all people with firmness and love, without embittering "
                                         "or embarrassing anyone."},
    {"name": "Before meals", "text": "The eyes of all look to Thee, O Lord, and Thou givest them their food in due season. "
                                     "Thou openest Thy hand and fillest every living thing with good pleasure. (Psalm 144)"},
    {"name": "Hymn to the Theotokos", "text": "It is truly meet to bless thee, O Theotokos, ever-blessed and most pure, and the "
                                              "Mother of our God. More honorable than the Cherubim, and more glorious beyond compare "
                                              "than the Seraphim, without defilement thou gavest birth to God the Word. True "
                                              "Theotokos, we magnify thee."},
    {"name": "The Song of Simeon", "text": "Lord, now lettest Thou Thy servant depart in peace, according to Thy word; for mine "
                                           "eyes have seen Thy salvation, which Thou hast prepared before the face of all people: "
                                           "a light to enlighten the Gentiles, and the glory of Thy people Israel."},
]

# The prayer Leaf offers when it shares someone's prayer request.
PRAYER_FOR_REQUEST = ("O Lord our God, look down with mercy on Thy servants and on this need. Grant them healing, comfort "
                      "and peace, and do with them according to Thy great mercy, for Thou art good and lovest mankind. Amen.")


def main() -> None:
    if len(sys.argv) > 1:
        print(best_topic(" ".join(sys.argv[1:])) or "fallback")
        return
    OUT.write_text(json.dumps({"name": "Leaf", "topics": TOPICS, "commands": COMMANDS, "fallback": FALLBACK,
                               "suggestions": SUGGESTIONS, "prayers": PRAYERS,
                               "prayerForRequest": PRAYER_FOR_REQUEST, "knowledge": leaf_knowledge.load()},
                              indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote src/data/leaf.json ({len(TOPICS)} topics, {len(leaf_knowledge.load())} knowledge-base answers)")


if __name__ == "__main__":
    main()
