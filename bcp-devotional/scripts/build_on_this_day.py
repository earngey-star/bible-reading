"""Convert data/On-This-Day.docx into data/on-this-day.json for the app.

Run from bcp-devotional/: uv run --with python-docx python3 scripts/build_on_this_day.py

The document has a heading for each date ("1 Jan", "24 June") and then one paragraph per
event, written as posts: "1 Jan 1484: b. Huldrych Zwingli, a leader of the #Swiss
Reformation #otd". The app shows each event's year and text, without hashtags, handles,
or links. A paragraph that does not start with a date continues the event before it.
"""
import json
import re
from pathlib import Path

import docx

ROOT = Path(__file__).resolve().parent.parent
MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
MONTH = r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?"
HEADING = re.compile(rf"(\d{{1,2}}) ({MONTH})", re.I)
# Export stamps between a heading and its events: "31 January 2020", "00:00", "11:31 PM".
STAMP = re.compile(r"(?:[A-Z][a-z]+day, )?\d{1,2} [A-Z][a-z]+ 20\d\d|\d{1,2}:\d\d(?: [AP]M)?|\.")
EVENT = re.compile(rf"^(?:[A-Z][a-z]+day,? )?(?:(?P<day>\d{{1,2}}) (?P<month>{MONTH}),? |(?:on this day )?in )"
                   rf"(?P<year>\d{{1,4}}) ?(?P<bc>BC)?\b\s*[:,.–-]?\s*", re.I)
# A date with no year, such as "13 Jan:" before a feast day, or "25:".
DATE_ONLY = re.compile(rf"^\d{{1,2}}(?: {MONTH}| [A-Z][a-z]+)?[?.]*\s*[:,–-]?\s*(?=\D)", re.I)
HANDLES = {
    "SydneyCathedral": "St Andrew’s Cathedral, Sydney",
    "SydAnglicans": "Sydney Anglicans",
    "StPaulsLondon": "St Paul’s Cathedral, London",
    "MooreCollege": "Moore College",
    "wabbey": "Westminster Abbey",
    "durhamcathedral": "Durham Cathedral",
}
# Family birthdays in the document are private and stay out of the public app.
PRIVATE = re.compile(r"^Birth of .* Earngey \(")


def month_day(day, month):
    return f"{MONTHS.index(month[:3].lower()) + 1:02d}-{int(day):02d}"


def clean(text):
    text = text.replace("&amp;", "&").replace("\u00a0", " ")
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"#(?:otd|onthisday)\b|#\d+years\b", "", text, flags=re.I)
    text = re.sub(r"@(\w+)", lambda m: HANDLES.get(m.group(1), ""), text)
    text = re.sub(r"(\s#[a-z]\w*)+\s*$", "", text)  # trailing tags such as "#histmed"
    # "#TrafalgarDay" reads "Trafalgar Day"; "#Swiss" reads "Swiss".
    text = re.sub(r"#(\w+)", lambda m: re.sub(r"(?<=[a-z])(?=[A-Z])", " ", m.group(1)), text)
    text = re.sub(r"\s+([.,;:!?)])", r"\1", text)
    text = re.sub(r"\s*\($", "", text)  # a caption cut off in the document
    return re.sub(r"\s{2,}", " ", text).strip(" -–*")





days = {}
current = None
for paragraph in docx.Document(ROOT / "data" / "On-This-Day.docx").paragraphs:
    text = paragraph.text.strip()
    if not text or STAMP.fullmatch(text):
        continue
    if paragraph.style.name == "Normal (Web)" and (heading := HEADING.fullmatch(text)):
        md = month_day(*heading.groups())
        current = days.setdefault(md, [])
        continue
    original = text
    text = clean(text)
    if not text or PRIVATE.match(text):
        continue
    day, month = int(md[3:]), MONTHS[int(md[:2]) - 1]
    event = EVENT.match(text)
    # An event dated for another day, such as a death filed under the birthday, keeps its
    # whole text and takes the year from this day's date inside it.
    if event and (not event["day"] or month_day(event["day"], event["month"]) == md):
        year = f"{int(event['year'])} BC" if event["bc"] else str(int(event["year"]))
        body = re.sub(r"^\(\d+ years ago\):?\s*", "", text[event.end():])
        body = re.sub(r"^b\. ", "Birth of ", re.sub(r"^d\. ", "Death of ", body))
        current.append({"year": year, "text": body[:1].upper() + body[1:]})
        continue
    # A paragraph the document marks as its own post starts a new event; any other continues the last.
    marked = event or re.search(rf"#otd|#onthisday|^\W*{day}\b", original, re.I)
    if current and not marked:
        current[-1]["text"] += "\n" + text
        continue
    year = re.search(rf"(?:#otd|#onthisday|\bin|\b{day} {month}[a-z]*\.?)\s+(\d{{4}})\b", original, re.I)
    text = text if event else DATE_ONLY.sub("", text, count=1)
    current.append({"year": year.group(1) if year else None, "text": text[:1].upper() + text[1:]})

for events in days.values():
    events.sort(key=lambda e: -int(e["year"][:-3]) if e["year"] and e["year"].endswith("BC") else int(e["year"] or 9999))
days = {md: events for md, events in sorted(days.items()) if events}
(ROOT / "data" / "on-this-day.json").write_text(json.dumps(days, ensure_ascii=False, indent=1) + "\n")
print(f"{len(days)} dates, {sum(map(len, days.values()))} events")
