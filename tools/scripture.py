"""Leaf's answers to questions about Scripture, from AbrahamsTree (src/data/scripture.json) and the
World English Bible (public/scripture/bible.json). Both files come from tools/import_scripture.py.

    python tools/scripture.py "What does John 3:16 say?"
    python tools/scripture.py "What is the book of Ruth about?"
    python tools/scripture.py "Who was Moses?"
    python tools/scripture.py "What does the Bible say about fear?"
    python tools/scripture.py "What do Orthodox Christians believe about the saints?"

The site answers the same way (src/lib/scripture.ts); tests/scripture_cases.json checks that both find the
same thing for the same question.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data" / "scripture.json"
BIBLE = ROOT / "public" / "scripture" / "bible.json"
MAX_VERSES = 8
NUMBER_WORDS = {"first": "1", "1st": "1", "i": "1", "second": "2", "2nd": "2", "ii": "2", "third": "3", "3rd": "3", "iii": "3"}


def load() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


def book_names(data: dict) -> list[tuple[str, str]]:
    """Every way to name a book, longest first: ("1 john", "1 John"), ("john", "John"), ("jn", "John")..."""
    names = []
    short: dict[str, list[str]] = {}
    for b in data["books"]:
        for n in [b["name"], *b["aliases"]]:
            names.append((n.lower(), b["name"]))
        m = re.match(r"^(\d )?([A-Za-z]{3})", b["name"])  # "1 Cor", "Gen": the first three letters, if no other book shares them
        if m:
            short.setdefault((m[1] or "") + m[2].lower(), []).append(b["name"])
    names += [(s, books[0]) for s, books in short.items() if len(books) == 1]
    return sorted(names, key=lambda x: -len(x[0]))


def clean(text: str) -> str:
    t = " " + text.lower().replace("’", "'").replace("–", "-").replace("—", "-") + " "
    return re.sub(r"\b(first|1st|second|2nd|third|3rd|iii|ii|i)\s+(?=(samuel|kings|chronicles|esdras|maccabees|corinthians|"
                  r"thessalonians|timothy|peter|john)\b)", lambda m: NUMBER_WORDS[m[1]] + " ", t)


def reference(text: str, data: dict) -> dict | None:
    """A Bible reference in the question: "John 3:16", "Psalm 23", "1 Cor 13:4-7", "first John 4:8"."""
    t = clean(text)
    for name, book in book_names(data):
        m = re.search(r"(?<![a-z0-9])" + re.escape(name) + r"\.?\s+(\d{1,3})(?::(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?(?![\d:])", t)
        if m:
            start = int(m[2]) if m[2] else None
            return {"book": book, "chapter": int(m[1]), "from": start, "to": int(m[3]) if m[3] else start}
    return None


def mentions_book(text: str, data: dict) -> str | None:
    t = clean(text)
    for name, book in book_names(data):
        if len(name) > 3 and re.search(r"(?<![a-z0-9])" + re.escape(name) + r"(?![a-z])", t):
            return book
    return None


def person_names(name: str) -> set[str]:
    """"King David" -> {"king david", "david"}; "The Theotokos (Mary)" -> {"theotokos", "mary", ...}."""
    n = name.lower()
    out = {n}
    for part in re.split(r" \(|\)", n):
        part = part.strip()
        if part:
            out.add(part)
            out.add(re.sub(r"^(the|king|st\.|saint) ", "", part))
    return out


def classify(question: str, data: dict | None = None) -> tuple[str, str] | None:
    """What kind of Scripture question this is, and what it is about: ("reference", "John 3:16"),
    ("book", "Ruth"), ("person", "Moses"), ("belief", "One God in Trinity"), ("topic", "fear"), or None."""
    data = data or load()
    t = clean(question)
    ref = reference(question, data)
    if ref:
        verses = f":{ref['from']}" + (f"-{ref['to']}" if ref["to"] != ref["from"] else "") if ref["from"] else ""
        return "reference", f"{ref['book']} {ref['chapter']}{verses}"
    if re.search(r"\b(book of|what is .+ about|summary of|summarize)\b", t):
        book = mentions_book(question, data)
        if book:
            return "book", book
    who = re.search(r"\bwho (was|were|is) ([a-z' ]+?)(?: in the bible)?\s*\??\s*$", t.strip() + " ")
    if who:
        name = who[2].strip().removeprefix("the ").removeprefix("st. ").removeprefix("saint ")
        for p in data["people"]:
            if name in person_names(p["name"]):
                return "person", p["name"]
    if re.search(r"\b(orthodox|church)\b.*\b(believe|belief|teach|teaching)|\bwhat do we believe\b", t):
        best, score = None, 0
        for b in data["beliefs"]:
            words = [w for w in re.findall(r"[a-z]+", b["title"].lower()) if len(w) > 3 and w not in ("holy", "with", "come")]
            s = sum(1 for w in words if re.search(r"\b" + w + r"s?\b", t))
            if s > score:
                best, score = b["title"], s
        if best:
            return "belief", best
    if re.search(r"\b(bible|scripture|scriptures|verse|verses|passage|god's word)\b", t):
        for topic in data["topics"]:
            for w in topic["words"]:
                if re.search(r"(?<![a-z])" + re.escape(w) + r"(?![a-z])", t):
                    return "topic", topic["words"][0]
    return None


def passage(ref: dict, bible: dict) -> tuple[str, str]:
    """The reference as written and its text, at most MAX_VERSES verses."""
    verses = bible[ref["book"]][str(ref["chapter"])]
    start = ref["from"] or 1
    end = ref["to"] or (start + MAX_VERSES - 1 if not ref["from"] else start)
    chosen = [(n, v) for n, v in verses if start <= n <= min(end, start + MAX_VERSES - 1)]
    label = f"{ref['book']} {ref['chapter']}" + (f":{start}" + (f"-{chosen[-1][0]}" if chosen[-1][0] != start else "") if ref["from"] or len(verses) > MAX_VERSES else "")
    more = len([n for n, _ in verses if start <= n <= end]) > len(chosen) or (not ref["from"] and len(verses) > MAX_VERSES)
    return label, " ".join(f"[{n}] {v}" for n, v in chosen) + (" …" if more else "")


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    q = " ".join(sys.argv[1:])
    data = load()
    found = classify(q, data)
    if not found:
        print("Not a Scripture question Leaf can answer from AbrahamsTree.")
        return
    kind, key = found
    if kind == "reference":
        label, text = passage(reference(q, data), json.loads(BIBLE.read_text(encoding="utf-8")))
        print(f"{label} (World English Bible)\n{text}")
    else:
        print(kind, "→", key)


if __name__ == "__main__":
    main()
