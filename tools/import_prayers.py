"""Imports the Abraham's Tree prayer collection (a .docx) into src/data/prayers.json for Leaf.

Run:  python tools/import_prayers.py "path/to/Abrahams_Tree_500_Prayers.docx"

Uses only Python's own modules (zipfile and xml), so it works the same on Windows, macOS and Linux.
Each occasion has a personal prayer and an intercession. Leaf picks the occasion that fits what the
person asks for (tools/prayers.py), using the occasion's title, its category and the extra words below.
"""
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "prayers.json"

# Extra words people use when asking, for occasions whose title alone would miss them.
EXTRA = {
    "Morning": ["morning", "start my day", "wake up"],
    "Before sleep": ["sleep", "bedtime", "night", "insomnia", "can't sleep", "cant sleep"],
    "After sinning": ["sinned", "sin", "guilt", "guilty", "ashamed"],
    "Confession preparation": ["confession", "confess"],
    "Habitual sin": ["habit", "keep falling", "same sin"],
    "Anger": ["angry", "temper", "rage", "furious"],
    "Doubt": ["doubting", "losing my faith", "unbelief"],
    "Discernment": ["decision", "decide", "choice", "guidance", "direction"],
    "Patience": ["patient", "waiting"],
    "Gratitude": ["thankful", "thanks", "grateful", "thanksgiving"],
    "Hope": ["hopeless", "hopeful"],
    "Before Communion": ["communion", "eucharist", "receiving communion"],
    "Preparing for baptism": ["baptism", "baptized", "being baptized", "getting baptized"],
    "Preparing for marriage": ["wedding", "getting married"],
    "Holy Unction": ["unction", "anointing"],
    "A funeral": ["funeral", "memorial", "burial"],
    # "~" marks a weak word: it only decides when nothing more specific is asked ("my mother" vs "my mother's surgery").
    "Parents": ["~mom", "~dad", "~mother", "~father", "my parents"],
    "Children": ["~my kids", "~my children", "~son", "~daughter"],
    "Siblings": ["~brother", "~sister"],
    "Grandparents": ["~grandma", "~grandpa", "~grandmother", "~grandfather"],
    "Family arguments": ["family fight", "fighting at home", "arguing"],
    "Estranged relatives": ["estranged", "not speaking", "cut off"],
    "Seeking a spouse": ["husband", "wife", "find a spouse", "single", "dating"],
    "Marriage conflict": ["marriage problems", "fighting with my husband", "fighting with my wife"],
    "Infidelity": ["cheated", "cheating", "affair", "unfaithful"],
    "Divorce": ["divorcing", "divorced"],
    "Widowhood": ["widow", "widower"],
    "Newborn": ["new baby", "baby was born", "infant"],
    "Bullying": ["bullied", "bully"],
    "Teenage years": ["teen", "teenager"],
    "Examinations": ["exam", "exams", "test", "finals", "sat"],
    "Online safety": ["internet", "social media", "online"],
    "Hoping to conceive": ["trying to conceive", "get pregnant", "trying for a baby"],
    "Pregnancy": ["pregnant", "expecting"],
    "High-risk pregnancy": ["complications", "high risk"],
    "Childbirth": ["labor", "delivery", "giving birth", "due date"],
    "Miscarriage": ["lost the baby", "lost our baby"],
    "Infertility": ["infertile", "can't have children"],
    "Postpartum struggles": ["postpartum", "after the birth"],
    "Making friends": ["new friends", "no friends"],
    "Betrayal": ["betrayed", "stabbed in the back"],
    "Moving away": ["moving", "moved away"],
    "Illness": ["sick", "~ill", "illness", "unwell", "covid", "flu", "infection", "hospital", "hospitalized"],
    "Fever": ["fever", "temperature"],
    "Chronic pain": ["pain", "back pain", "migraine", "arthritis"],
    "Surgery": ["operation", "surgery", "procedure", "operated"],
    "Recovery": ["recovering", "healing", "rehab"],
    "Cancer diagnosis": ["cancer", "tumor", "chemo", "chemotherapy", "radiation", "oncology"],
    "Heart disease": ["heart attack", "heart", "cardiac", "stroke"],
    "Diabetes": ["diabetic", "blood sugar"],
    "Disability": ["disabled", "wheelchair"],
    "Medical uncertainty": ["test results", "biopsy", "scan", "waiting for results", "diagnosis"],
    "Anxiety": ["anxious", "worried", "worry", "nervous", "stress", "stressed", "afraid", "fear"],
    "Depression": ["depressed", "sad", "sadness", "~down"],
    "Panic": ["panic attack", "panic attacks"],
    "Trauma": ["ptsd", "traumatic"],
    "Burnout": ["exhausted", "burned out", "worn out", "tired"],
    "Low self-worth": ["worthless", "self esteem", "self-esteem", "not good enough"],
    "Therapy": ["counseling", "therapist", "counselor"],
    "Death of a parent": ["mother died", "father died", "mom died", "dad died", "mom passed", "dad passed",
                          "mother passed", "father passed", "lost my mom", "lost my dad", "lost my mother", "lost my father"],
    "Death of a child": ["son died", "daughter died", "lost my son", "lost my daughter", "child died"],
    "Death of a spouse": ["husband died", "wife died", "lost my husband", "lost my wife"],
    "Death of a friend": ["friend died", "friend passed", "lost a friend"],
    "Sudden death": ["sudden", "unexpectedly"],
    "Anniversary of death": ["anniversary of", "year since", "memory eternal"],
    "Loss of a pet": ["~dog", "~cat", "~pet", "pet died", "dog died", "cat died"],
    "Loss of a home": ["lost our home", "house burned", "evicted", "eviction", "homeless"],
    "Anticipatory grief": ["hospice", "dying", "end of life", "terminal"],
    "Alcohol dependence": ["alcohol", "drinking", "alcoholic", "sober", "sobriety"],
    "Drug dependence": ["drugs", "addicted", "opioid", "overdose"],
    "Gambling": ["gambling", "betting"],
    "Compulsive pornography": ["pornography", "porn"],
    "Nicotine dependence": ["smoking", "vaping", "cigarettes", "quit smoking"],
    "Relapse": ["relapsed"],
    "Job search": ["job", "looking for work", "unemployed", "~work", "employment", "new job"],
    "Interview": ["job interview", "interview"],
    "Difficult coworker": ["coworker", "boss", "manager"],
    "Job loss": ["laid off", "fired", "lost my job", "lost his job", "lost her job", "layoff"],
    "Retirement": ["retiring", "retired"],
    "Unpaid caregiving": ["caregiver", "caring for my"],
    "Debt": ["debts", "owe", "loans"],
    "Rent": ["rent", "landlord"],
    "Financial hardship": ["money", "finances", "bills", "broke", "struggling financially"],
    "Beginning studies": ["school year", "college", "university", "start school"],
    "Graduation": ["graduating", "graduate"],
    "Road travel": ["driving", "road trip", "car trip", "travels", "travel", "trip", "safe travels"],
    "Air travel": ["flight", "flying", "plane"],
    "Moving house": ["moving house", "new house", "new home"],
    "Immigration": ["visa", "green card", "citizenship", "immigrant", "asylum"],
    "Pilgrimage": ["pilgrim", "monastery visit", "holy land"],
    "Hurricane": ["storm", "hurricanes"],
    "Accident": ["car accident", "crash", "injured"],
    "Domestic violence": ["abuse", "abusive", "violence at home"],
    "Missing person": ["missing"],
    "War": ["ukraine", "soldiers", "military", "deployment", "deployed"],
    "Persecution": ["persecuted", "christians in"],
    "Prisoners": ["prison", "jail", "incarcerated"],
    "Court hearing": ["court", "trial", "lawsuit", "custody"],
    "Refugees": ["refugee"],
    "Parish priest": ["our priest", "the priest", "fr."],
    "Catechumens": ["catechumen", "becoming orthodox", "inquirer"],
    "Feeding the hungry": ["hungry", "food pantry", "soup kitchen"],
    "Sheltering the homeless": ["homeless", "shelter"],
    "Caring for elders": ["elderly", "nursing home", "aging parent"],
    "Pascha": ["easter"],
    "Nativity": ["christmas"],
    "Great Lent": ["lent", "lenten"],
    "Name day": ["nameday", "name's day"],
}


def paragraphs(docx: Path):
    root = ElementTree.fromstring(zipfile.ZipFile(docx).read("word/document.xml"))
    for p in root.iter(W + "p"):
        style = p.find(f"{W}pPr/{W}pStyle")
        text = "".join(t.text or "" for t in p.iter(W + "t")).strip()
        if text:
            yield (style.get(W + "val") if style is not None else ""), text


def parse(docx: Path) -> dict:
    categories, occasions = [], {}
    category = None
    current = None
    for style, text in paragraphs(docx):
        head = re.match(r"^(\d{2}) (.+)$", text)
        entry = re.match(r"^(\d{3})\. (Intercession — )?(.+)$", text)
        if style == "Heading1" and head:
            category = next((c for c in categories if c["id"] == int(head[1])), None)
            if not category:
                category = {"id": int(head[1]), "name": head[2].strip(), "scripture": ""}
                categories.append(category)
        elif text.startswith("Scripture for reflection:") and category:
            category["scripture"] = text.split(":", 1)[1].strip()
        elif entry and style.startswith("Heading"):
            title = entry[3]
            o = occasions.setdefault(title, {"title": title, "category": category["id"], "prayer": "", "intercession": ""})
            current = (o, "intercession" if entry[2] else "prayer")
            if not entry[2]:
                o["number"] = int(entry[1])
        elif current and not current[0][current[1]]:
            current[0][current[1]] = text
            current = None
    out = []
    for o in sorted(occasions.values(), key=lambda x: x["number"]):
        words = [o["title"].lower()] + EXTRA.get(o["title"], [])
        out.append({**o, "keywords": words})
    return {"about": "Abraham's Tree prayer collection by Theo Yanvno: original devotional prayers, each with a personal "
                     "prayer and an intercession. Imported by tools/import_prayers.py; Leaf picks one with tools/prayers.py "
                     "and src/lib/prayers.ts.",
            "categories": categories, "occasions": out}


def check_extra(occasions: list[dict]) -> list[str]:
    titles = {o["title"] for o in occasions}
    return [t for t in EXTRA if t not in titles]


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    data = parse(Path(sys.argv[1]))
    unknown = check_extra(data["occasions"])
    if unknown:
        sys.exit(f"These extra-word titles are not in the collection: {', '.join(unknown)}")
    missing = [o["title"] for o in data["occasions"] if not o["prayer"] or not o["intercession"]]
    if missing:
        sys.exit(f"Some occasions are missing a prayer or intercession: {', '.join(missing[:5])}")
    OUT.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote src/data/prayers.json ({len(data['occasions'])} occasions in {len(data['categories'])} categories)")


if __name__ == "__main__":
    main()
