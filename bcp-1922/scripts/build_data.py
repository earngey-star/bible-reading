"""Convert data/BCP_1922_Lectionary.xls into data/lectionary.json for the app.

Run from bcp-1922/: uv run --with xlrd python3 scripts/build_data.py
"""
import json
import re
from pathlib import Path

import xlrd

ROOT = Path(__file__).resolve().parent.parent
book = xlrd.open_workbook(ROOT / "data" / "BCP_1922_Lectionary.xls")
WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
# Day names in the table that stand for a weekday and name the day itself.
SPECIAL_DAYS = {
    "Ash Wednesday": "Wednesday",
    "Monday in Holy Week": "Monday",
    "Tuesday in Holy Week": "Tuesday",
    "Wednesday in Holy Week": "Wednesday",
    "Maundy Thursday": "Thursday",
    "Good Friday": "Friday",
    "Easter Eve": "Saturday",
    "Ascension Day": "Thursday",
}


def rows(sheet_name, header_row):
    sheet = book.sheet_by_name(sheet_name)
    for r in range(header_row + 1, sheet.nrows):
        values = [sheet.cell_value(r, c) for c in range(1, sheet.ncols)]
        yield [v.strip() if isinstance(v, str) else v for v in values]


def month_day(serial):
    d = xlrd.xldate_as_datetime(serial, book.datemode)
    return f"{d.month:02d}-{d.day:02d}"


def choices(cell):
    """A lesson cell lists alternatives on separate lines, each after "or"."""
    if cell in ("", "Not appointed"):
        return []
    return [re.sub(r"^or ", "", line.strip()) for line in cell.split("\n")]


def lessons(mp1, mp2, ep1, ep2):
    return {"mp1": choices(mp1), "mp2": choices(mp2), "ep1": choices(ep1), "ep2": choices(ep2)}


weeks = {}
fixed = {}
for date, _mp_ps, mp1, mp2, _ep_ps, ep1, ep2, week, day in rows("Daily Office", 6):
    if not week:
        continue
    entry = lessons(mp1, mp2, ep1, ep2)
    if date != "":
        # Dated rows run from Christmas Eve to the Epiphany, then the Part X holy days,
        # which come from Proper Lessons below with their First Evensong.
        md = month_day(date)
        if md >= "12-24" or md <= "01-06":
            fixed[md] = {"name": week, **entry}
        continue
    if day in SPECIAL_DAYS:
        entry["title"] = day
        day = SPECIAL_DAYS[day]
    elif day.endswith(" (Ember Day)"):
        entry["ember"] = True
        day = day.removesuffix(" (Ember Day)")
    assert day in WEEKDAYS, day
    weeks.setdefault(week, {})[day] = entry

holy_days = {}
for occasion, _day, date, mp1, mp2, ep1, ep2, eve1, eve2 in rows("Proper Lessons", 6):
    if eve1:
        holy_days[month_day(date)] = {
            "name": occasion, **lessons(mp1, mp2, ep1, ep2), "eve1": choices(eve1), "eve2": choices(eve2),
        }

psalter = {}
proper_psalms = {}
in_proper = False
for values in rows("Psalter", 6):
    if values[0] == "Proper Psalms":
        in_proper = True
    elif in_proper and values[0] and values[0] != "Occasion":
        proper_psalms[values[0]] = {"mpPs": values[1], "epPs": values[2]}
    elif not in_proper and values[0] != "":
        psalter[str(int(values[0]))] = {"mpPs": values[1], "epPs": values[2]}

# Every week of the sequence has all seven days, apart from these pairs, which split
# a week between its Sunday and the weekdays that follow.
split = {"Palm Sunday": "Holy Week", "Easter Day": "Easter Week", "Whitsunday": "Whitsun Week",
         "Sunday next before Advent": "Week next before Advent"}
for sunday, week in split.items():
    assert list(weeks[sunday]) == ["Sunday"] and len(weeks[week]) == 6, sunday
assert len(weeks["Before the First Sunday after Epiphany"]) == 6
christmas = {"Sunday after Christmas Day", "Second Sunday after Christmas"}
assert all(list(weeks[sunday]) == ["Sunday"] for sunday in christmas)
uneven = {*split, *split.values(), *christmas, "Before the First Sunday after Epiphany"}
assert all(len(days) == 7 for name, days in weeks.items() if name not in uneven)
assert len(weeks) == 62, len(weeks)
assert len(fixed) == 14 and len(holy_days) == 20 and len(psalter) == 31 and len(proper_psalms) == 6
# Christmas Eve has no morning lessons and the Saturday before it no evening ones: the app joins them.
assert not fixed["12-24"]["mp1"] and not weeks["Fourth Sunday in Advent"]["Saturday"]["ep1"]

out = {"weeks": weeks, "fixed": fixed, "holyDays": holy_days, "psalter": psalter, "properPsalms": proper_psalms}
(ROOT / "data" / "lectionary.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(f"{len(weeks)} weeks, {len(fixed)} Christmas and Epiphany days, {len(holy_days)} holy days")
