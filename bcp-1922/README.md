# Prayer Book Society (NSW) BCP Bible Reading App (1922 lessons)

A phone-friendly web app for reading the Bible with the Morning and Evening Prayer lessons of the 1922 Revised Tables of Lessons. It is a separate app from the 1662 one in the repository root: it installs with its own icon and keeps its own reading progress, with the same look and the Collect for the Day.

The 1922 table follows the church year week by week from Advent Sunday, so `lectionary.js` works out which week and day of the table each date falls on, along with the Christmas and Epiphany dates, the holy days and their eves, and the monthly Psalter. Check it with `node --test tests/`.

The readings come from `data/BCP_1922_Lectionary.xls`. After changing the spreadsheet, rebuild the app's data from this folder:

```sh
uv run --with xlrd python3 scripts/build_data.py
```

The Collect for the Day comes from `data/collects.json`, the same collects as the 1662 app.

After the Collect, a devotional reading gives J.C. Ryle's *Expository Thoughts on the Gospels* on the first Gospel among the day's lessons. On a holy day without a Gospel lesson it uses the Prayer Book's Gospel for the day, and on other weekdays without one it carries on from Sunday's passage. `data/ryle/` holds Ryle's commentary, built with `uv run --with beautifulsoup4 --with html5lib python3 scripts/fetch_ryle.py` from this folder.

The app is static files with no build step. Serve this folder, or the repository root and open `bcp-1922/`, with any web server.
