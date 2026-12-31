import { collectFor, readingsFor } from './lectionary.js';

const PROGRESS_KEY = 'bcp1662.progress';
const SETTINGS_KEY = 'bcp1662.settings';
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
const APOCRYPHA = ['Tobit', 'Judith', 'Wisdom', 'Ecclesiasticus', 'Baruch', 'Susanna', 'Bel and the Dragon'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const view = document.getElementById('view');
const [data, collects] = await Promise.all(['data/lectionary.json', 'data/collects.json'].map(async (url) => (await fetch(url)).json()));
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
  } else {
    search = ref === 'Baruch 6' ? 'Letter of Jeremiah' : ref.replace(/^2 & 3 John$/, '2 John; 3 John');
    if (APOCRYPHA.some((book) => ref.startsWith(book)) && !WITH_APOCRYPHA.has(translation)) translation = 'NRSVUE';
  }
  search = search.replaceAll('–', '-');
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

function renderDay(iso) {
  const d = parseDate(iso);
  const r = readings(iso);
  const done = new Set(progress[iso] || []);
  const stats = yearStats(d.getFullYear());
  const collect = collectFor(data, collects, d.getFullYear(), d.getMonth() + 1, d.getDate());
  const prayers = (texts) => texts.map((t) => `<p>${escape(t)}</p>`).join('');
  const office = (key, name) => `
    <section class="office">
      <h2>${name}</h2>
      <ol>
        ${SLOTS.filter(([o]) => o === key).map(([o, slot, label]) => {
          const id = `${o}.${slot}`;
          const ref = r[o][slot];
          const checked = done.has(id);
          return `
          <li class="reading${checked ? ' done' : ''}">
            <button class="check" data-slot="${id}" role="checkbox" aria-checked="${checked}" aria-label="Mark ${label.toLowerCase()} as read">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>
            </button>
            <a class="ref" href="${passageUrl(slot, ref)}" target="_blank" rel="noopener">
              <span class="label">${label}</span>
              <span class="passage">${escape(ref)}</span>
            </a>
            <svg class="out" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6L7 17"/></svg>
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
    ${r.notes.length ? `<p class="notes">${r.notes.map((n) => escape(n === 'Fast' ? 'Fast day' : n)).join(' · ')}</p>` : ''}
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
    <footer class="year">
      <div class="bar"><span style="width:${(100 * stats.read) / stats.total}%"></span></div>
      <p><strong>${percent(stats)}</strong> of ${d.getFullYear()} read · ${stats.days} ${stats.days === 1 ? 'day' : 'days'} complete</p>
    </footer>`;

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

function renderCalendar(ym) {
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
  view.innerHTML = `
    <h1 class="page-title">Settings</h1>
    <section class="panel">
      <label for="translation">Bible translation</label>
      <select id="translation">
        ${Object.entries(TRANSLATIONS).map(([code, name]) => `<option value="${code}"${code === settings.translation ? ' selected' : ''}>${name}</option>`).join('')}
      </select>
      <p class="hint">Readings open on Bible Gateway. Lessons from the Apocrypha, such as Wisdom and Ecclesiasticus, open in the New Revised Standard Version unless you choose a translation that includes them.</p>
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
      <p>The daily Psalms and lessons follow the Kalendar and Table of Lessons of the 1662 Book of Common Prayer. On Sundays and movable holy days the app puts in the proper lessons, keeping the day’s calendar lesson where none is appointed.</p>
      <p>When a fixed holy day falls on a Sunday, the holy day’s lessons are read, except in Holy Week, Easter and Whitsun weeks, on Advent Sunday, Ascension Day and Trinity Sunday.</p>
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
    a.download = `pbs-bible-reading-backup-${today()}.json`;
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
