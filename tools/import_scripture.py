"""Imports what Leaf needs to answer questions about Scripture from the AbrahamsTree project.

Run:  python tools/import_scripture.py "path/to/abrams-tree"

Writes two files, using only Python's own modules, so it works the same on Windows, macOS and Linux:
- public/scripture/bible.json: the World English Bible (public domain), every book of the Orthodox Old
  Testament and the New Testament. The site loads it only when someone asks Leaf for a passage.
- src/data/scripture.json: an introduction to each book, people of the Bible, what the Orthodox Church
  believes, and topics ("What does the Bible say about fear?") with the verses Leaf quotes for each.
tools/scripture.py and src/lib/scripture.ts answer the questions from these files.
"""
import ast
import gzip
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BIBLE_OUT = ROOT / "public" / "scripture" / "bible.json"
DATA_OUT = ROOT / "src" / "data" / "scripture.json"

# Book names as people say them, beyond the name itself and its first three letters.
ALIASES = {
    "Genesis": ["gen", "gn"], "Exodus": ["exod", "ex"], "Leviticus": ["lev"], "Numbers": ["num"],
    "Deuteronomy": ["deut", "dt"], "Joshua": ["josh"], "Judges": ["judg"], "Psalms": ["psalm", "ps", "psa"],
    "Proverbs": ["prov", "prv"], "Ecclesiastes": ["eccl", "eccles", "qoheleth"],
    "Song of Solomon": ["song of songs", "song", "canticles"], "Wisdom": ["wisdom of solomon", "wis"],
    "Sirach": ["ecclesiasticus", "sir", "wisdom of sirach"], "Isaiah": ["isa"], "Jeremiah": ["jer"],
    "Lamentations": ["lam"], "Ezekiel": ["ezek"], "Daniel": ["dan"], "Matthew": ["matt", "mt"], "Mark": ["mk"],
    "Luke": ["lk"], "John": ["jn"], "Acts": ["acts of the apostles"], "Romans": ["rom"],
    "Galatians": ["gal"], "Ephesians": ["eph"], "Philippians": ["phil"], "Colossians": ["col"],
    "Hebrews": ["heb"], "James": ["jas"], "Revelation": ["rev", "apocalypse", "revelations"],
    "Philemon": ["philem"], "Prayer of Manasses": ["prayer of manasseh"], "Susanna": ["sus"],
}

# Topics people ask about, with verses Leaf quotes (checked against the Bible when importing).
TOPICS = [
    {"words": ["fear", "afraid", "anxiety", "anxious", "worry", "worried", "scared"],
     "refs": ["Isaiah 41:10", "Philippians 4:6-7", "Matthew 6:34"]},
    {"words": ["peace", "rest", "calm", "stress"], "refs": ["John 14:27", "Matthew 11:28-30"]},
    {"words": ["grief", "mourning", "sorrow", "death", "dying", "loss"],
     "refs": ["Matthew 5:4", "John 11:25-26", "Revelation 21:4"]},
    {"words": ["forgive", "forgiveness", "mercy", "repent", "repentance", "confession"],
     "refs": ["1 John 1:9", "Matthew 6:14-15", "Psalms 51:10"]},
    {"words": ["love", "loving", "charity"], "refs": ["1 Corinthians 13:4-7", "John 13:34-35", "1 John 4:7-8"]},
    {"words": ["faith", "believe", "trust", "doubt"], "refs": ["Hebrews 11:1", "Proverbs 3:5-6", "Mark 9:24"]},
    {"words": ["hope", "hopeless", "despair"], "refs": ["Romans 15:13", "Lamentations 3:22-23", "Jeremiah 29:11"]},
    {"words": ["prayer", "pray", "praying"], "refs": ["Matthew 6:9-13", "1 Thessalonians 5:16-18", "Luke 18:1"]},
    {"words": ["healing", "sick", "sickness", "illness", "health"], "refs": ["James 5:14-15", "Psalms 147:3"]},
    {"words": ["money", "wealth", "rich", "poor", "poverty", "greed"], "refs": ["Matthew 6:19-21", "1 Timothy 6:10", "Proverbs 19:17"]},
    {"words": ["work", "job", "labor"], "refs": ["Colossians 3:23", "Proverbs 16:3"]},
    {"words": ["marriage", "husband", "wife", "married"], "refs": ["Genesis 2:24", "Ephesians 5:25", "1 Corinthians 13:4-7"]},
    {"words": ["children", "parents", "family", "father", "mother"], "refs": ["Ephesians 6:1-4", "Proverbs 22:6", "Mark 10:14"]},
    {"words": ["anger", "angry", "temper"], "refs": ["James 1:19-20", "Ephesians 4:26", "Proverbs 15:1"]},
    {"words": ["temptation", "tempted", "sin"], "refs": ["1 Corinthians 10:13", "James 1:12", "Matthew 26:41"]},
    {"words": ["joy", "happiness", "rejoice"], "refs": ["Philippians 4:4", "Nehemiah 8:10", "John 15:11"]},
    {"words": ["thanks", "thankful", "gratitude", "grateful"], "refs": ["1 Thessalonians 5:18", "Psalms 107:1"]},
    {"words": ["strength", "weak", "weakness", "tired"], "refs": ["Philippians 4:13", "Isaiah 40:31", "2 Corinthians 12:9"]},
    {"words": ["lonely", "alone", "loneliness", "abandoned"], "refs": ["Deuteronomy 31:6", "Psalms 34:18", "Matthew 28:20"]},
    {"words": ["salvation", "saved", "eternal life", "heaven"], "refs": ["John 3:16", "Ephesians 2:8-9", "John 14:2-3"]},
    {"words": ["resurrection", "risen", "pascha", "easter"], "refs": ["1 Corinthians 15:20-22", "John 11:25-26", "Matthew 28:5-6"]},
    {"words": ["humility", "humble", "pride"], "refs": ["James 4:6", "Philippians 2:3-4", "Micah 6:8"]},
    {"words": ["neighbor", "serve", "service", "helping", "help the poor"], "refs": ["Matthew 25:35-40", "Luke 10:27", "Galatians 6:2"]},
    {"words": ["fasting", "fast"], "refs": ["Matthew 6:16-18", "Isaiah 58:6-7"]},
    {"words": ["wisdom", "decision", "guidance", "direction"], "refs": ["James 1:5", "Proverbs 3:5-6", "Psalms 119:105"]},
    {"words": ["holy spirit", "spirit", "pentecost"], "refs": ["John 14:26", "Acts 2:1-4", "Galatians 5:22-23"]},
    {"words": ["theotokos", "virgin mary", "mother of god"], "refs": ["Luke 1:46-49", "Luke 1:28", "John 19:26-27"]},
    {"words": ["communion", "eucharist", "body and blood"], "refs": ["John 6:53-56", "1 Corinthians 11:23-26"]},
]


def bible(src: Path) -> dict:
    """{book: {chapter: [[verse, text], ...]}} from AbrahamsTree's World English Bible."""
    raw = json.load(gzip.open(src / "tools" / "data" / "web.json.gz", "rt", encoding="utf-8"))
    out = {}
    for book, chapters in raw.items():
        name = "Susanna" if book == "sus" else book
        book = {}
        for ch, paras in chapters.items():
            merged = []  # a verse of poetry can be split over several lines; join them back into one verse
            for _, verses in paras:
                for n, text in verses:
                    if merged and merged[-1][0] == n:
                        merged[-1][1] += " " + text
                    else:
                        merged.append([n, text])
            book[ch] = merged
        out[name] = book
    return out


def js_rows(text: str, name: str) -> list:
    """The one-line arrays inside `export const NAME = [ ... ];` (or a `name: [` list in an object)."""
    m = re.search(r"(?:export const " + name + r" = |\b" + name + r": )\[\n(.*?)\n\s*\][,;]?\n", text, re.S)
    rows = []
    for line in m.group(1).splitlines():
        line = line.strip().rstrip(",")
        if line.startswith("["):
            line = re.sub(r"\bnull\b", "None", re.sub(r"\btrue\b", "True", re.sub(r"\bfalse\b", "False", line)))
            rows.append(ast.literal_eval(line))
    return rows


def intros(src: Path) -> dict:
    text = (src / "src" / "data" / "study.js").read_text(encoding="utf-8")
    block = re.search(r"export const INTROS = \{\n(.*?)\n\};", text, re.S).group(1)
    out = {}
    for line in block.splitlines():
        m = re.match(r"\s*'((?:[^'\\]|\\.)+)': ('(?:[^'\\]|\\.)*'),?$", line)
        if m:
            out[m.group(1)] = ast.literal_eval(m.group(2))
    return out


def people(src: Path) -> list:
    text = (src / "src" / "data" / "people.js").read_text(encoding="utf-8")
    out = {}
    for name in ("GENESIS_LINE", "GENESIS_OTHERS", "LATER"):
        for row in js_rows(text, name):
            person = {"name": row[1], "book": row[5], "chapter": row[6], "note": row[7]}
            seen = out.get(row[0])
            if not seen:
                out[row[0]] = person
            elif row[7] and row[7] not in seen["note"]:  # someone in two lists: keep both notes
                seen["note"] = f"{seen['note']} {row[7]}".strip()
    return list(out.values())


def beliefs(src: Path) -> list:
    text = (src / "src" / "data" / "orthodoxy.js").read_text(encoding="utf-8")
    return [{"title": t, "text": body, "scripture": refs[0], "fathers": refs[1]} for t, body, refs in js_rows(text, "beliefs")]


def check_ref(ref: str, bib: dict) -> bool:
    m = re.match(r"^(.+?) (\d+):(\d+)(?:-(\d+))?$", ref)
    if not m or m[1] not in bib or m[2] not in bib[m[1]]:
        return False
    numbers = {v for v, _ in bib[m[1]][m[2]]}
    return int(m[3]) in numbers and (not m[4] or int(m[4]) in numbers)


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    src = Path(sys.argv[1])
    bib = bible(src)
    bad = [r for t in TOPICS for r in t["refs"] if not check_ref(r, bib)]
    if bad:
        sys.exit(f"These topic verses are not in the Bible file: {', '.join(bad)}")
    intro = intros(src)
    books = [{"name": b, "aliases": ALIASES.get(b, []), "chapters": len(bib[b]), "intro": intro.get(b, "")} for b in bib]
    BIBLE_OUT.parent.mkdir(parents=True, exist_ok=True)
    BIBLE_OUT.write_text(json.dumps(bib, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    data = {"about": "From AbrahamsTree (Theo Yanvno): book introductions, people of the Bible and what the Orthodox Church "
                     "believes; Scripture from the World English Bible (public domain). Imported by tools/import_scripture.py.",
            "books": books, "people": people(src), "beliefs": beliefs(src), "topics": TOPICS}
    DATA_OUT.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote public/scripture/bible.json ({len(bib)} books) and src/data/scripture.json "
          f"({len(data['people'])} people, {len(data['beliefs'])} beliefs, {len(TOPICS)} topics)")


if __name__ == "__main__":
    main()
