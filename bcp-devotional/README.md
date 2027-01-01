# Prayer Book Society (NSW) BCP Readings & Devotions

The 1922 Bible Reading app in `bcp-1922/`, with two more sections on each day: a devotional reading from J.C. Ryle's *Expository Thoughts on the Gospels*, and On This Day, events in church history on that date. It is a separate app that installs under its own name and icon and keeps its own reading progress.

The lessons come from `data/BCP_1922_Lectionary.xls` and the Collects from `data/collects.json`, as in the 1922 app. `lectionary.js` works out the readings and also picks the devotional passage: the first Gospel among the day's lessons; on a holy day with no Gospel lesson, the Prayer Book's Gospel for the day; and on other weekdays with no Gospel lesson, the next of Ryle's sections after Sunday's passage. Check it with `node --test tests/`.

Rebuild the data from this folder after changing a source:

```sh
uv run --with xlrd python3 scripts/build_data.py                                      # the lectionary spreadsheet
uv run --with python-docx python3 scripts/build_on_this_day.py                        # data/On-This-Day.docx
uv run --with beautifulsoup4 --with html5lib python3 scripts/fetch_ryle.py            # Ryle, from Grace Gems
```

`build_on_this_day.py` turns the document's posts into events with a year, removing hashtags, handles and links. It leaves out the family birthdays in the document. `fetch_ryle.py` keeps only Ryle's commentary: the Bible text on Grace Gems is a modern translation under copyright, so the app links to each passage on Bible Gateway instead. The downloaded pages stay out of the repository.

The app is static files with no build step. Serve this folder, or the repository root and open `bcp-devotional/`, with any web server.
