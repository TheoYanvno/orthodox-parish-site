import json
import sys
import unittest
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from seasons import DATA, pascha, season  # noqa: E402

CASES = json.loads((ROOT / "tests" / "seasons_cases.json").read_text(encoding="utf-8"))


class Seasons(unittest.TestCase):
    def test_cases(self):
        for c in CASES:
            with self.subTest(c["why"]):
                self.assertEqual(season(date.fromisoformat(c["date"]), c["calendar"], c["patron"], c["settings"]), c["theme"])

    def test_pascha(self):
        self.assertEqual([pascha(y) for y in (2026, 2027, 2028)], [date(2026, 4, 12), date(2027, 5, 2), date(2028, 4, 16)])

    def test_every_day_has_a_theme(self):
        d = date(2026, 1, 1)
        while d.year < 2031:
            for cal in ("new", "old"):
                self.assertIn(season(d, cal, "12-12"), DATA["themes"])
            d = date.fromordinal(d.toordinal() + 1)

    def test_palettes_readable(self):
        def lum(h):
            r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
            f = lambda x: x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
        def contrast(a, b):
            x, y = sorted((lum(a), lum(b)), reverse=True)
            return (x + 0.05) / (y + 0.05)
        for name, t in DATA["themes"].items():
            c = t["colors"]
            with self.subTest(name):
                self.assertGreaterEqual(contrast(c["primary"], "#ffffff"), 7, "white on the header")
                self.assertGreaterEqual(contrast(c["primary"], c["paper"]), 7, "headings on cards")
                self.assertGreaterEqual(contrast(c["ink"], c["cream"]), 7, "text on the page")
                self.assertGreaterEqual(contrast(c["muted"], c["paper"]), 4.5, "small text")
                self.assertGreaterEqual(contrast(c["goldLight"], c["primary"]), 4.5, "gold text on the header")
                self.assertGreaterEqual(contrast(c["primaryDark"], c["gold"]), 4.5, "dark text on gold buttons")


if __name__ == "__main__":
    unittest.main()
