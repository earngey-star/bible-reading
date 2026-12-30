"""Convert data/BCP_1662_Lectionary.xls into data/lectionary.json for the app.

Run: uv run --with xlrd python3 scripts/build_data.py
"""
import json
from pathlib import Path

import xlrd

ROOT = Path(__file__).resolve().parent.parent
book = xlrd.open_workbook(ROOT / "data" / "BCP_1662_Lectionary.xls")


def rows(sheet_name, header_row):
    sheet = book.sheet_by_name(sheet_name)
    for r in range(header_row + 1, sheet.nrows):
        values = [sheet.cell_value(r, c) for c in range(1, sheet.ncols)]
        yield [v.strip() if isinstance(v, str) else v for v in values]


def month_day(serial):
    d = xlrd.xldate_as_datetime(serial, book.datemode)
    return f"{d.month:02d}-{d.day:02d}"


fixed_holy_days = {}
movable = {}
for occasion, kind, date, mp1, mp2, ep1, ep2 in rows("Proper Lessons", 6):
    if not occasion:
        continue
    lessons = {"mp1": mp1, "mp2": mp2, "ep1": ep1, "ep2": ep2}
    if kind == "Fixed holy day":
        fixed_holy_days[occasion] = month_day(date)
    else:
        movable[occasion] = lessons

days = {}
for date, mp_ps, mp1, mp2, ep_ps, ep1, ep2, observance in rows("Daily Office", 6):
    if date == "":
        continue
    days[month_day(date)] = {
        "mpPs": mp_ps, "mp1": mp1, "mp2": mp2,
        "epPs": ep_ps, "ep1": ep1, "ep2": ep2,
        "obs": observance,
        "holy": observance in fixed_holy_days,
    }

proper_psalms = {}
in_proper = False
for values in rows("Psalter", 6):
    if values[0] == "Proper Psalms":
        in_proper = True
    elif in_proper and values[0] and values[0] != "Occasion":
        proper_psalms[values[0]] = {"mpPs": values[1], "epPs": values[2]}

assert len(days) == 366, len(days)
assert all(md in days and days[md]["holy"] for md in fixed_holy_days.values())
out = {"days": days, "movable": movable, "properPsalms": proper_psalms}
(ROOT / "data" / "lectionary.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(f"{len(days)} days, {len(movable)} Sundays and movable days, {len(proper_psalms)} proper psalm sets")
