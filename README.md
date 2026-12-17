# ☦️ Orthodox Parish Site

A website for Orthodox parishes, in deep red and gold: the next service and the address on the front page, a Plan a Visit page for newcomers, the weekly schedule with the Great Feasts and fasting seasons, the parish livestream playing right on the site, parish life, and a network of nearby parishes. Each parish gets its own site from the same template, set up from one settings file.

**Live demo:** [theoyanvno.github.io/orthodox-parish-site](https://theoyanvno.github.io/orthodox-parish-site/) (a sample parish, "St. Example Orthodox Church"; names, address and schedule are placeholders)

## What it does

- **Seven tabs:** Home, Plan a Visit, Services, Watch Live, About, Parish Life and Contact, plus **Give**, **Nearby Parishes** and **Members** buttons on every page. On a phone the tabs fold into a menu.
- **Home:** the next service worked out from the weekly schedule, the address with directions, a "Live now" card while a streamed service is on (the next livestream the rest of the week), this week's fasting season and next Great Feast, announcements, the saint of the week and a bulletin sign-up.
- **Plan a Visit:** what to expect at an Orthodox service (when to arrive, what to wear, Holy Communion and the blessed bread, children, coffee hour) and an "I'm new" form.
- **Services:** the weekly schedule, the coming Great Feasts and fasting seasons for the **New or Old Calendar**, and how to arrange confession, baptisms, weddings, funerals and house blessings.
- **Watch Live:** the parish's YouTube livestream plays on the site whenever the parish goes live, with past services below.
- **Parish Life:** announcements, ministries, recommended reading and the bulletin sign-up.
- **Nearby Parishes:** the other parishes in the network, with who is streaming right now.
- **Members' chat:** Branches, a network chat for adults 18 and older and a youth room, Seedlings, for ages 13 to 17 that no one 18 or older can join. Youth leaders the priest appoints and the parish screens can read Seedlings and remove messages but cannot post. Every account is approved by the parish, and members under 18 need a parent's consent. **Seedlings is on**, and the clergy can turn it off at any time from the parish office page (youth accounts are kept while it is closed). It needs a safeguarding contact to be on.
- **Languages:** a language picker on every page lists 29 languages of the Orthodox Churches (Greek, Russian, Ukrainian, Serbian, Romanian, Bulgarian, Georgian, Arabic, Albanian, Finnish, Japanese, Swahili and more, in `src/data/languages.json`). The menu switches to that language, and a Google Translate link opens the whole page in it. A first visit opens in the browser's language when the site offers it. Leaf changes the language when asked ("Switch to Greek", "Ελληνικά", `/language Spanish`), and when someone writes to Leaf in another language it notices and switches the page for them. The parish office also picks the languages its services are sung in (Church Slavonic, Koine Greek and the rest), shown on the Services page.
- **Leaf and Scripture:** Leaf answers questions about the Bible from *Abraham's Tree*: a passage ("What does John 3:16 say?", "Psalm 23", "1 Cor 13:4-7", from the World English Bible, loaded only when asked), a book ("What is the book of Ruth about?"), a person ("Who was Moses?"), what the Orthodox Church believes ("What do Orthodox Christians believe about icons?") and topics ("What does the Bible say about fear?"). `tools/import_scripture.py` imports them from the AbrahamsTree project; `tools/scripture.py` and `src/lib/scripture.ts` answer the same way.
- **Music on request:** nothing ever plays by itself. When someone asks Leaf to "play some music" (or `/music`), a small player in the corner plays Orthodox chant from the parish's chosen YouTube playlist or channel (the demo uses the official channel of the Choir of Simonopetra Monastery, Mount Athos); "stop the music" or Stop closes it. The parish office sets the choir and link.
- **First-visit tour:** on someone's first visit Leaf offers a one-minute walkthrough. Leaf walks across the screen to each part of the site, lights it up, and explains it in a thought bubble above his head (`src/TourGuide.tsx`), on phones too; "give me a tour" starts it again any time.
- **Terms, safeguarding and sign-up:** every member agrees to the terms and agreements (`src/data/terms.json`), which stay a draft until a member of the clergy approves them on the parish office page; new accounts open only then. Sign-up has a captcha (Cloudflare Turnstile, free) plus a hidden bot trap and a timing check. There are no private messages: Leaf blocks phone numbers, email addresses and invitations to other apps, and in Seedlings tells the safeguarding team. `/concern` reaches an independent safeguarding team in confidence. Parents get a guardian dashboard for each youth account (activity, safety notices, reports, pause or close the account).
- **Leaf, the parish helper:** an "Ask Leaf" button on every page answers questions from the parish's own information: the next service, directions, the livestream, today's fast, the next feast, a first visit, the sacraments, giving and more. In the chat rooms Leaf welcomes new members, answers "@Leaf" questions and takes commands: /help, /resources, /study, /rules, /new, /report (flag the last message for a moderator) and /prayer (share a prayer request), and gives moderators a summary of what to review. Each morning Leaf posts a prayer and the saint of the day (or week) in each room, reminds the room of services in the next day and Great Feasts in the next three days, and introduces new members. Leaf answers every prayer request with the fitting intercession, reworded to name the member who asked ("sustain Maria while they seek new work"; "this member" when shared without a name), from the *Abraham's Tree* collection of 500 prayers (250 occasions, each with a personal prayer and an intercession, in `src/data/prayers.json`; `tools/import_prayers.py` imports the .docx and `tools/prayers.py` picks the prayer, mirrored in `src/lib/prayers.ts`), and Ask Leaf gives a personal prayer when someone asks ("a prayer for my exam"). `/anonymous` has Leaf share a prayer request without the person's name, with a prayer; the clergy can do the same for a private request, with the person's blessing. `tools/build_leaf.py` builds what Leaf knows (`src/data/leaf.json`), and answers are filled in from the parish settings and calendar when someone asks.
- **Network accounts:** one account works on every parish site in the network. Adults pick a home parish and a profile picture (five tree designs), and their home parish approves the account. Youth accounts (13 to 17) are created by a parent from their own account, with a username and password for the child (`tools/accounts.py` checks them); teens can't sign themselves up. Profiles and chat names show the member's title if the parish has given one (Bishop, Priest, Deacon, Youth leader, Choir director, Parish council or Moderator), how long they have been a member, with one icon beside their name in the chat for the membership year they are in, and each year a member shares in the chat earns a badge for their profile, from 🌱 Mustard Seed to 🏕️ Oak of Mamre (`src/data/badges.json`, with the rules in `tools/membership.py`).
- **Python and TypeScript:** the site is React written in TypeScript (`src/**/*.tsx`, `src/lib/*.ts`, checked by `npm run typecheck`), and the parish tools are Python. Each rule set the site uses (chat moderation, age rules, accounts, badges, tickets) is in both, reading the same JSON files, and the tests check that they agree.
- **Chat moderator (Leaf) in Python and TypeScript:** `tools/moderation.py` and `src/lib/moderation.ts` check every message against the same word lists (`src/data/moderation.json`). Curse words are blocked; hurtful messages and threats are blocked and reported to a moderator; a message about self-harm is never posted to the room: it goes to the clergy (and, for a Seedlings member, to the parent who set up their account), and Leaf sends the person a private reply with crisis resources first (988, Crisis Text Line, Veterans Crisis Line, 911), then the fitting prayer from *Abraham's Tree: 10 Prayers for Those Struggling With Self-Harm* (`tools/support.py`, mirrored in `src/lib/support.ts`). Look-alike spellings ("sh1t", "f u c k", "fuuuck") are caught, and whole-word matching keeps words like "class" or "assume" from being blocked.
- **Parish office page:** the parish updates announcements, weekly services, the calendar, clergy, contact details and the livestream channel itself, with no code. It can give members a title (Priest, Youth leader, Choir director and so on) and set a member's badge by hand, for someone who belonged to the parish before accounts existed. It can also turn the Members area and support tickets on or off, so a parish can start with just the website, and download its settings as `parish.json`.
- **Today:** the front page shows today's fast for the parish's calendar (fasting seasons, Wednesdays and Fridays, strict fast days such as the Eve of Theophany, and fast-free weeks such as Bright Week and the Twelve Days of Christmas) with a link to the day's Scripture readings and lives of the saints (OCA for the New Calendar, Holy Trinity Monastery for the Old; a parish can set its own).
- **Serve:** Parish Life lists the parish's own outreach ministries; if it has none yet, it shows local volunteer groups and events that fit the faith (FOCUS North America, IOCC, food pantries and the like), kept in `parish.json` under `volunteer`.
- **Prayer requests:** a private prayer request form for the clergy on the Contact page, and `/private` in the chat, which reaches only the clergy. `/prayer` still shares a request with the room.
- **Readable without JavaScript:** `npm run build` also pre-builds every page as plain HTML (`docs/visit/index.html` and so on), so search engines, link previews and screen readers see the full content.
- **Support tickets:** a Support page (linked in the footer, on Contact and by Leaf) to report a problem or request an update. Each ticket gets a number (PS-1001…), a priority from its kind (something broken is urgent; anything about today or this Sunday moves up) and a promised answer time. `tools/tickets.py` checks tickets and lists the queue in the order to work it.
- **Church calendar in Python:** `tools/build_calendar.py` works out Pascha, the movable and fixed Great Feasts and the four fasting seasons for every year from 2025 to 2032, on both calendars.
- **Chat age rules in Python:** `tools/chat_access.py` decides who can post, monitor or not see each room; the site uses the same rules.
- **Settings check in Python:** `tools/check_site.py` checks a parish's settings and pictures before a build.


## Hosting plan

The public pages run on GitHub Pages for free. Accounts, the members' chat, tickets and the parish office need a server: the plan is one small FastAPI (Python) server on Amazon Lightsail ($5 a month, shared by every parish) with Neon's free Postgres database. Until then those features are a demo that keeps its data in each visitor's browser.

## Set up a parish

Edit `src/data/parish.json`: the name, jurisdiction, `"calendar": "new"` or `"old"`, address, phone, email, clergy, weekly schedule (`day` 0 is Sunday), the chat age limits, announcements, ministries, nearby parishes and the parish's YouTube channel ID (it starts with `UC`). Then build.

## Run it (Windows, macOS or Linux)

Needs [Node.js](https://nodejs.org) 18 or newer and [Python](https://www.python.org/downloads/) 3.9 or newer. In PowerShell, Command Prompt or a terminal:

```bash
npm install
npm start        # serves the site at http://localhost:8000 and rebuilds on every change
npm test         # type check, then Python and site tests for the calendar, Leaf, the chat moderator and the age rules
npm run moderate -- "a message"   # try the chat moderator on any message
npm run leaf     # rebuild what Leaf knows after changing tools/build_leaf.py
npm run build    # builds the calendar and Leaf, checks the settings, builds the site into docs/ and pre-builds every page as HTML
```

## Credits

Built with help from AI coding tools; every feature is reviewed and tested before it ships. Pictures are the same public-domain art used in AbrahamsTree: Bible engravings by Gustave Doré from *La Grande Bible de Tours* (1866), and saints' portraits by Jacques Callot (CC0, Metropolitan Museum of Art) and other public-domain icons and paintings from Wikimedia Commons, each listed on the site's Image credits page.

## License

MIT. See [LICENSE](LICENSE).
