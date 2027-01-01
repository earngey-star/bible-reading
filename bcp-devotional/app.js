import { collectFor, devotionFor, lessonSearch, readingsFor, sectionPlace } from './lectionary.js';

const PROGRESS_KEY = 'bcpdevotions.progress';
const SETTINGS_KEY = 'bcpdevotions.settings';
const SLOTS = [
  ['mp', 'ps', 'Psalms'], ['mp', 'l1', 'First lesson'], ['mp', 'l2', 'Second lesson'],
  ['ep', 'ps', 'Psalms'], ['ep', 'l1', 'First lesson'], ['ep', 'l2', 'Second lesson'],
];
const TRANSLATIONS = {
  KJV: 'King James Version',
  NKJV: 'New King James Version',
  ESV: 'English Standard Version',
  NIV: 'New International Version',
  RSV: 'Revised Standard Version',
  NRSVUE: 'New Revised Standard Version (Updated)',
};
// Bible Gateway carries the Apocrypha only in some translations.
const WITH_APOCRYPHA = new Set(['RSV', 'NRSVUE']);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const view = document.getElementById('view');
const [data, collects, onThisDay] = await Promise.all(['data/lectionary.json', 'data/collects.json', 'data/on-this-day.json'].map(async (url) => (await fetch(url)).json()));
// Ryle's commentary on each Gospel, fetched the first time a day needs it.
const commentaries = {};
const commentary = (book) => (commentaries[book] ??= fetch(`data/ryle/${book.toLowerCase()}.json`).then((r) => r.json()));
let progress = load(PROGRESS_KEY, {});
let settings = { translation: 'KJV', ...load(SETTINGS_KEY, {}) };

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save() {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => isoDate(new Date());
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function readings(iso) {
  const d = parseDate(iso);
  return readingsFor(data, d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function doneCount(iso) {
  return (progress[iso] || []).length;
}

function percent({ read, total }) {
  const p = (100 * read) / total;
  return read && p < 1 ? 'under 1%' : `${Math.round(p)}%`;
}

function passageUrl(slot, ref) {
  let search;
  let translation = settings.translation;
  if (slot === 'ps') {
    search = ref.split(',').map((p) => `Psalm ${p.trim()}`).join('; ');
    search = search.replaceAll('–', '-');
  } else {
    const lesson = lessonSearch(ref);
    search = lesson.search;
    if (lesson.apocrypha && !WITH_APOCRYPHA.has(translation)) translation = 'NRSVUE';
  }
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(search)}&version=${translation}`;
}

function formatLong(d) {
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function yearStats(year) {
  let read = 0;
  let days = 0;
  let total = 0;
  for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = addDays(d, 1)) {
    const n = doneCount(isoDate(d));
    read += n;
    total += SLOTS.length;
    if (n === SLOTS.length) days++;
  }
  return { read, days, total };
}

let shownDay;

function renderDay(iso) {
  shownDay = iso;
  const d = parseDate(iso);
  const r = readings(iso);
  const done = new Set(progress[iso] || []);
  const stats = yearStats(d.getFullYear());
  const collect = collectFor(data, collects, d.getFullYear(), d.getMonth() + 1, d.getDate());
  const prayers = (texts) => texts.map((t) => `<p>${escape(t)}</p>`).join('');
  const events = onThisDay[iso.slice(5)] ?? [];
  const office = (key, name) => `
    <section class="office">
      <h2>${name}</h2>
      <ol>
        ${SLOTS.filter(([o]) => o === key).map(([o, slot, label]) => {
          const id = `${o}.${slot}`;
          const choices = slot === 'ps' ? [{ ref: r[o].ps }] : r[o][slot];
          const checked = done.has(id);
          const check = `
            <button class="check" data-slot="${id}" role="checkbox" aria-checked="${checked}" aria-label="Mark ${label.toLowerCase()} as read">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>
            </button>`;
          if (choices.length === 1) {
            return `
          <li class="reading${checked ? ' done' : ''}">
            ${check}
            <a class="ref" href="${passageUrl(slot, choices[0].ref)}" target="_blank" rel="noopener">
              <span class="label">${label}</span>
              <span class="passage">${escape(choices[0].ref)}</span>
            </a>
            <svg class="out" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6L7 17"/></svg>
          </li>`;
          }
          // Alternatives each get their own link; ticking the lesson covers whichever is read.
          const link = ({ ref }, cls) => `<a class="${cls}" href="${passageUrl(slot, ref)}" target="_blank" rel="noopener">${escape(ref)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6L7 17"/></svg></a>`;
          return `
          <li class="reading choices${checked ? ' done' : ''}">
            ${check}
            <div class="ref">
              <span class="label">${label}</span>
              ${link(choices[0], 'passage')}
              ${choices.slice(1).map((c) => `<span class="alt"><span class="or">${c.eve ? `or, for the eve of ${escape(c.eve)}` : 'or'}</span>${link(c, 'alt-ref')}</span>`).join('')}
            </div>
          </li>`;
        }).join('')}
      </ol>
    </section>`;

  view.innerHTML = `
    <header class="day-head">
      <a class="nav-day" href="#/day/${isoDate(addDays(d, -1))}" aria-label="Previous day">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
      </a>
      <div class="when">
        <p class="date">${formatLong(d)}</p>
        ${iso === today() ? '<p class="today-tag">Today</p>' : `<a class="today-tag link" href="#/">Back to today</a>`}
      </div>
      <a class="nav-day" href="#/day/${isoDate(addDays(d, 1))}" aria-label="Next day">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
      </a>
    </header>
    ${r.title ? `<h1 class="occasion">${escape(r.title)}</h1>` : ''}
    ${r.notes.length ? `<p class="notes">${r.notes.map(escape).join(' · ')}</p>` : ''}
    <div class="day-progress" aria-label="${done.size} of 6 readings done">
      ${SLOTS.map(([o, s]) => `<span class="${done.has(`${o}.${s}`) ? 'on' : ''}"></span>`).join('')}
    </div>
    ${office('mp', 'Morning Prayer')}
    ${office('ep', 'Evening Prayer')}
    <section class="collect">
      <h2>The Collect for the Day</h2>
      ${collect.name === r.title ? '' : `<p class="source">${escape(collect.name)}</p>`}
      ${prayers(collect.texts)}
      ${collect.also ? `<p class="source">Also said every day in ${collect.also.season}</p>${prayers(collect.also.texts)}` : ''}
    </section>
    <section class="devotion" aria-busy="true">
      <h2>Devotional Reading</h2>
      <p class="source">J.C. Ryle, <cite>Expository Thoughts on the Gospels</cite></p>
    </section>
    ${events.length ? `
    <section class="on-this-day">
      <h2>On This Day</h2>
      <ol>
        ${events.map((e) => `<li>${e.year ? `<span class="event-year">${escape(e.year)}</span>` : ''}${e.text.split('\n').map((t) => `<p>${escape(t)}</p>`).join('')}</li>`).join('')}
      </ol>
    </section>` : ''}
    <footer class="year">
      <div class="bar"><span style="width:${(100 * stats.read) / stats.total}%"></span></div>
      <p><strong>${percent(stats)}</strong> of ${d.getFullYear()} read · ${stats.days} ${stats.days === 1 ? 'day' : 'days'} complete</p>
    </footer>`;

  showDevotion(iso);

  view.querySelectorAll('.check').forEach((button) => {
    button.addEventListener('click', () => {
      const slot = button.dataset.slot;
      const set = new Set(progress[iso] || []);
      set.has(slot) ? set.delete(slot) : set.add(slot);
      if (set.size) progress[iso] = [...set];
      else delete progress[iso];
      save();
      navigator.vibrate?.(8);
      renderDay(iso);
    });
  });
}

// Ryle's section on the day's Gospel: his opening and first point, with the rest to expand.
async function showDevotion(iso) {
  const d = parseDate(iso);
  const passage = devotionFor(data, d.getFullYear(), d.getMonth() + 1, d.getDate());
  const place = sectionPlace(await commentary(passage.book), passage);
  const section = (await commentary(place.book))[place.index];
  const card = view.querySelector('.devotion');
  if (!card || shownDay !== iso) return;
  const [start, end] = [section.start, section.end];
  const ref = `${place.book} ${start[0]}:${start[1]}–${end[0] === start[0] ? '' : `${end[0]}:`}${end[1]}`.replace(/(\d+)–\1$/, '$1');
  const why = { lesson: 'On today’s Gospel lesson', 'holy day': 'On the Gospel for the day', continuing: 'Continuing from Sunday’s Gospel' }[passage.why];
  // A new point starts with a paragraph that leads with Ryle's bold heading.
  const points = section.paras.map((p, i) => (i && p.includes('**') ? i : -1)).filter((i) => i > 0);
  const cut = points[1] ?? Math.min(3, section.paras.length);
  const para = (p) => `<p>${escape(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`;
  card.removeAttribute('aria-busy');
  card.innerHTML = `
    <h2>Devotional Reading</h2>
    <p class="source">${why} · J.C. Ryle, <cite>Expository Thoughts on ${place.book}</cite></p>
    <a class="devotion-ref" href="${passageUrl('l1', ref)}" target="_blank" rel="noopener">${escape(ref)}${section.title ? ` · ${escape(section.title)}` : ''}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6L7 17"/></svg></a>
    ${section.paras.slice(0, cut).map(para).join('')}
    ${cut < section.paras.length ? `<details><summary>Continue reading</summary>${section.paras.slice(cut).map(para).join('')}</details>` : ''}`;
}

function renderCalendar(ym) {
  shownDay = null;
  const [year, month] = ym.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const prev = new Date(year, month - 2, 1);
  const next = new Date(year, month, 1);
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push('<span class="cell empty"></span>');
  for (let d = first; d.getMonth() === month - 1; d = addDays(d, 1)) {
    const iso = isoDate(d);
    const n = doneCount(iso);
    const r = readings(iso);
    const state = n === SLOTS.length ? 'full' : n ? 'part' : '';
    const classes = ['cell', state, iso === today() ? 'is-today' : '', r.title ? 'feast' : ''].join(' ');
    cells.push(`<a class="${classes}" href="#/day/${iso}" aria-label="${formatLong(d)}${r.title ? `, ${escape(r.title)}` : ''}, ${n} of 6 read">
      <span class="num">${d.getDate()}</span>
      ${state === 'part' ? `<span class="pie" style="--p:${(n / SLOTS.length) * 360}deg"></span>` : ''}
    </a>`);
  }
  const stats = yearStats(year);
  const upcoming = [];
  for (let d = first; d.getMonth() === month - 1; d = addDays(d, 1)) {
    const r = readings(isoDate(d));
    if (r.title) upcoming.push(`<li><a href="#/day/${isoDate(d)}"><span>${d.getDate()} ${WEEKDAYS[d.getDay()].slice(0, 3)}</span>${escape(r.title)}</a></li>`);
  }

  view.innerHTML = `
    <header class="month-head">
      <a class="nav-day" href="#/calendar/${prev.getFullYear()}-${pad(prev.getMonth() + 1)}" aria-label="Previous month">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
      </a>
      <h1>${MONTHS[month - 1]} <span>${year}</span></h1>
      <a class="nav-day" href="#/calendar/${next.getFullYear()}-${pad(next.getMonth() + 1)}" aria-label="Next month">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
      </a>
    </header>
    <div class="grid">
      ${WEEKDAYS.map((w) => `<span class="wd">${w[0]}</span>`).join('')}
      ${cells.join('')}
    </div>
    <p class="legend"><span class="key full"></span>All read <span class="key part"></span>Some read <span class="key feast"></span>Sunday or holy day</p>
    <footer class="year">
      <div class="bar"><span style="width:${(100 * stats.read) / stats.total}%"></span></div>
      <p><strong>${stats.days}</strong> of ${stats.total / SLOTS.length} days complete in ${year}</p>
    </footer>
    <h2 class="list-head">Sundays and holy days</h2>
    <ul class="feasts">${upcoming.join('')}</ul>`;
}

function renderSettings() {
  shownDay = null;
  view.innerHTML = `
    <h1 class="page-title">Settings</h1>
    <section class="panel">
      <label for="translation">Bible translation</label>
      <select id="translation">
        ${Object.entries(TRANSLATIONS).map(([code, name]) => `<option value="${code}"${code === settings.translation ? ' selected' : ''}>${name}</option>`).join('')}
      </select>
      <p class="hint">Readings open on Bible Gateway. Lessons from the Apocrypha, such as Wisdom, Ecclesiasticus and Maccabees, open in the New Revised Standard Version unless you choose a translation that includes them.</p>
    </section>
    <section class="panel">
      <h2>Your progress</h2>
      <p class="hint">Progress is saved on this device only. Download a backup to move it to another phone or browser.</p>
      <div class="buttons">
        <button id="export" class="button">Download backup</button>
        <label class="button">Restore backup<input id="import" type="file" accept="application/json,.json" hidden></label>
      </div>
      <p id="import-status" class="hint" role="status"></p>
    </section>
    <section class="panel about">
      <h2>About these readings</h2>
      <p>The lessons follow the Revised Tables of Lessons of 1922, which run through the church year week by week from Advent Sunday. The Psalms follow the monthly Psalter, with proper Psalms on Christmas Day, Ash Wednesday, Good Friday, Easter Day, Ascension Day and Whitsunday.</p>
      <p>Where the table gives a choice, every lesson is listed: choose one and keep to that sequence where you can. On Sundays, read at least one of the Gospel lessons. On the eve of a holy day, the lessons for its First Evensong are offered as another choice.</p>
      <p>A holy day’s lessons replace the day’s own, even on a Sunday, except on Advent Sunday, Palm Sunday, Easter Day, Whitsunday and Trinity Sunday, on Ash Wednesday, in Holy Week, on the Monday and Tuesday of Easter and Whitsun weeks, and on Ascension Day.</p>
      <p>In long years the table allows the lessons omitted after the Epiphany in place of weeks 23 to 26 after Trinity. The app keeps the Trinity lessons and always reads the Sunday and week next before Advent last.</p>
      <p>The devotional reading is from J.C. Ryle’s <em>Expository Thoughts on the Gospels</em> (1856–1873), written for family prayers and private reading. It follows the first Gospel among the day’s lessons. On a holy day with no Gospel lesson it follows the Prayer Book’s Gospel for the day, and on a weekday with no Gospel lesson it carries on from Sunday’s passage. Ryle’s text is from Grace Gems.</p>
      <p>On This Day notes events in the history of the church, the Reformation and Anglicanism in England and Australia on each date.</p>
      <p>To keep the app on your home screen, open it in your browser and choose <em>Add to Home Screen</em>.</p>
    </section>`;

  view.querySelector('#translation').addEventListener('change', (e) => {
    settings.translation = e.target.value;
    save();
  });
  view.querySelector('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ progress, settings }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pbs-readings-devotions-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  view.querySelector('#import').addEventListener('change', async (e) => {
    const status = view.querySelector('#import-status');
    try {
      const backup = JSON.parse(await e.target.files[0].text());
      if (typeof backup.progress !== 'object') throw new Error();
      progress = backup.progress;
      settings = { ...settings, ...backup.settings };
      save();
      status.textContent = `Restored progress for ${Object.keys(progress).length} days.`;
    } catch {
      status.textContent = 'That file is not a backup from this app.';
    }
  });
}

function route() {
  const [, page = '', arg] = location.hash.split('/');
  const tab = page === 'calendar' || page === 'settings' ? page : 'day';
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  if (page === 'calendar') renderCalendar(/^\d{4}-\d{2}$/.test(arg) ? arg : today().slice(0, 7));
  else if (page === 'settings') renderSettings();
  else renderDay(/^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : today());
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
// Move on to the new day when the app is reopened after midnight.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !location.hash.includes('/day/')) route();
});
route();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
