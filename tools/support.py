"""What Leaf sends privately to someone whose message talks about self-harm: crisis resources first,
then the Abraham's Tree prayer that fits (src/data/support_prayers.json), and an encouragement to
reach out to people. The message itself is never posted to the room.

    python tools/support.py "I feel so alone"

A message about wanting to die always gets "A Prayer for the Courage to Keep Living". Otherwise the
prayer whose words match best is chosen (a phrase counts 2, a word 1), or the first prayer if none do.
The site picks the same way (src/lib/support.ts), checked against tests/support_cases.json.
"""
import json
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "src" / "data" / "support_prayers.json"
KEEP_LIVING = 10


def load() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


def _matches(text: str, phrase: str) -> bool:
    return re.search(r"(?<![a-z])" + re.escape(phrase) + r"(?![a-z])", text) is not None


def reviewed_support(prayers: list[dict], review: dict | None = None, only_approved: bool = False) -> list[dict]:
    """The support prayers after the clergy's review, the same as src/lib/support.ts: edits apply, and with
    only_approved only approved ones are used. They can't be removed, and if none is approved all are used,
    because no one who may be at risk is ever left without a prayer."""
    review = review or {}
    edited = review.get("edited", {})
    every = [{**p, "text": edited[str(p["number"])]["text"]} if edited.get(str(p["number"]), {}).get("text") else p for p in prayers]
    approved = [p for p in every if p["number"] in review.get("approved", [])]
    return approved if only_approved and approved else every


def pick(message: str, data: dict | None = None, review: dict | None = None, only_approved: bool = False) -> dict:
    data = data or load()
    text = message.lower().replace("’", "'")
    prayers = reviewed_support(data["prayers"], review, only_approved)
    by_number = {p["number"]: p for p in prayers}
    keep_living = by_number.get(KEEP_LIVING) or next(p for p in data["prayers"] if p["number"] == KEEP_LIVING)
    if any(_matches(text, k) for k in keep_living["keywords"]):
        return keep_living
    best, best_score = by_number.get(data["default"], prayers[0]), 0
    for p in prayers:
        score = sum(2 if " " in k else 1 for k in p["keywords"] if _matches(text, k))
        if score > best_score:
            best, best_score = p, score
    return best


def response(message: str, told: list[str] | None = None, data: dict | None = None) -> str:
    """Leaf's private reply: resources, who has been told, the prayer and a closing word."""
    data = data or load()
    p = pick(message, data)
    told = told or []
    who = " and ".join({"clergy": "the clergy", "parent": "your parent"}[t] for t in told)
    lines = ["💚 **You are not alone, and you did the right thing by saying something.** Your message was not posted to "
             "the room, so you can talk about this safely with people who care.",
             "**If you are thinking about hurting yourself, reach out now:**"]
    lines += [f"- {r['name']}: {r['how']}" for r in data["resources"]]
    lines += [f"- {s}" for s in data["safety"]]
    if who:
        lines.append(f"I've let {who} know, so someone can reach out to you.")
    lines.append(f"🙏 **{p['title']}** ({p['scripture']})\n{p['text']}")
    lines.append(data["closing"])
    return "\n\n".join(lines)


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    print(response(" ".join(sys.argv[1:]), ["clergy"]))


if __name__ == "__main__":
    main()
