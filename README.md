# Prayer Book Society (NSW) BCP Bible Reading App

A phone-friendly web app for reading the Bible through the year with the Morning and Evening Prayer lectionary of the 1662 Book of Common Prayer. It opens on today's Psalms and lessons, links each one to Bible Gateway, and remembers what you have read on your device.

The readings come from `data/BCP_1662_Lectionary.xls`. After changing the spreadsheet, rebuild the app's data:

```sh
uv run --with xlrd python3 scripts/build_data.py
```

The Collect for the Day comes from `data/collects.json`, taken from `data/Collects_AAPB_1978.pdf`.

`lectionary.js` places the Sundays and movable holy days for any year. Check it with `node --test tests/`.

The app is static files with no build step: serve the repository root with any web server, for example `python3 -m http.server`.

A separate app for the 1922 Revised Tables of Lessons lives in `bcp-1922/`, and `bcp-devotional/` adds a devotional reading and On This Day to it; see their READMEs.
