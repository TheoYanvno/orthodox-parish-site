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
- **Church calendar in Python:** `tools/build_calendar.py` works out Pascha, the movable and fixed Great Feasts and the four fasting seasons for every year from 2025 to 2032, on both calendars.
- **Settings check in Python:** `tools/check_site.py` checks a parish's settings and pictures before a build.

## Set up a parish

Edit `src/data/parish.json`: the name, jurisdiction, `"calendar": "new"` or `"old"`, address, phone, email, clergy, weekly schedule (`day` 0 is Sunday), announcements, ministries, nearby parishes and the parish's YouTube channel ID (it starts with `UC`). Then build.

## Run it (Windows, macOS or Linux)

Needs [Node.js](https://nodejs.org) 18 or newer and [Python](https://www.python.org/downloads/) 3.9 or newer. In PowerShell, Command Prompt or a terminal:

```bash
npm install
npm start        # serves the site at http://localhost:8000 and rebuilds on every change
npm test         # Python tests for the Church calendar
npm run build    # builds the calendar, checks the settings and builds the site into docs/ for GitHub Pages
```

## Credits

Built with help from AI coding tools; every feature is reviewed and tested before it ships. Pictures are the same public-domain art used in AbrahamsTree: Bible engravings by Gustave Doré from *La Grande Bible de Tours* (1866), and saints' portraits by Jacques Callot (CC0, Metropolitan Museum of Art) and other public-domain icons and paintings from Wikimedia Commons, each listed on the site's Image credits page.

## License

MIT. See [LICENSE](LICENSE).
