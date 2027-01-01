// Works out the 1922 Revised Tables of Lessons for any date from data/lectionary.json.
// The table follows the church year from Advent, one week at a time, except from
// Christmas Eve to the Epiphany, which go by date.

const DAY = 86400000;
const WEEK = 7 * DAY;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth',
  'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth',
  'Nineteenth', 'Twentieth', 'Twenty-First', 'Twenty-Second', 'Twenty-Third', 'Twenty-Fourth', 'Twenty-Fifth',
  'Twenty-Sixth'];
const ADVENT = ['Advent Sunday', 'Second Sunday in Advent', 'Third Sunday in Advent', 'Fourth Sunday in Advent'];
// Sundays from Septuagesima (nine weeks before Easter) to Trinity Sunday.
const EASTER_CYCLE = ['Septuagesima', 'Sexagesima', 'Quinquagesima',
  ...ORDINALS.slice(0, 5).map((o) => `${o} Sunday in Lent`), 'Palm Sunday', 'Easter Day',
  ...ORDINALS.slice(0, 5).map((o) => `${o} Sunday after Easter`), 'Sunday after Ascension', 'Whitsunday',
  'Trinity Sunday'];
// Weeks whose weekdays the table lists under another name.
const WEEK_AFTER = {
  'Palm Sunday': 'Holy Week',
  'Easter Day': 'Easter Week',
  Whitsunday: 'Whitsun Week',
  'Sunday next before Advent': 'Week next before Advent',
};
// Days that keep their own lessons when a holy day falls on them.
const PRINCIPAL_SUNDAYS = new Set(['Advent Sunday', 'Palm Sunday', 'Easter Day', 'Whitsunday', 'Trinity Sunday']);
// Collect names in data/collects.json, where they differ from the table's names.
const COLLECTS = {
  'Advent Sunday': 'First Sunday of Advent',
  'Second Sunday in Advent': 'Second Sunday of Advent',
  'Third Sunday in Advent': 'Third Sunday of Advent',
  'Fourth Sunday in Advent': 'Fourth Sunday of Advent',
  'Christmas Day': 'Christmas Day (Nativity of Christ)',
  'After Christmas Day': 'Christmas Day (Nativity of Christ)',
  'Sunday after Christmas Day': 'Christmas Day (Nativity of Christ)',
  'St John Evangelist': 'St John the Evangelist',
  'Innocents’ Day': 'Holy Innocents’ Day',
  'Before Epiphany': 'Circumcision of our Lord',
  'Second Sunday after Christmas': 'Circumcision of our Lord',
  Epiphany: 'Epiphany of our Lord',
  'Before the First Sunday after Epiphany': 'Epiphany of our Lord',
  'Palm Sunday': 'Sixth Sunday in Lent (Palm Sunday)',
  'Easter Eve': 'Easter Even (Holy Saturday)',
  'Sunday after Ascension': 'Sunday after Ascension Day',
  Whitsunday: 'Whitsunday (Pentecost)',
  'St Thomas': 'St Thomas the Apostle',
  'Annunciation of our Lady': 'Annunciation of the Virgin Mary',
  'St John Baptist': 'Nativity of St John the Baptist',
  Transfiguration: 'Transfiguration of our Lord',
  'St Michael': 'St Michael and All Angels',
  'All Saints': 'All Saints’ Day',
};

const utc = (year, month, day) => Date.UTC(year, month - 1, day);
const monthDay = (month, day) => `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

// Gregorian Easter (anonymous algorithm), as a UTC timestamp.
export function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(year, month, day);
}

// Advent Sunday is the Sunday nearest St Andrew (30 November).
function adventSunday(year) {
  const nov27 = utc(year, 11, 27);
  return nov27 + ((7 - new Date(nov27).getUTCDay()) % 7) * DAY;
}

// Where a date falls in the weekly table: the Sunday that began its week, the week's
// name in the table, the weekday, and for weeks after Trinity, which Sunday it is and
// how many there are this year.
function placeInWeeks(year, month, day) {
  const t = utc(year, month, day);
  const weekday = WEEKDAYS[new Date(t).getUTCDay()];
  let sunday;
  let trinity;
  const advent = adventSunday(year);
  const fromEaster = Math.round((t - easter(year)) / DAY);
  if (t >= advent) {
    sunday = ADVENT[Math.floor((t - advent) / WEEK)];
  } else if (fromEaster < -63) {
    const jan7 = utc(year, 1, 7);
    const first = jan7 + ((7 - new Date(jan7).getUTCDay()) % 7) * DAY;
    if (t < first) return { sunday: null, week: 'Before the First Sunday after Epiphany', weekday };
    sunday = `${ORDINALS[Math.floor((t - first) / WEEK)]} Sunday after Epiphany`;
  } else {
    const n = Math.floor(fromEaster / 7) + 9;
    if (n < EASTER_CYCLE.length) {
      sunday = EASTER_CYCLE[n];
    } else {
      // The last Sunday before Advent always takes the Sunday next before Advent.
      const k = n - EASTER_CYCLE.length + 1;
      const last = (advent - easter(year)) / WEEK - 9;
      trinity = { k, last };
      sunday = k === last ? 'Sunday next before Advent' : `${ORDINALS[k - 1]} Sunday after Trinity`;
    }
  }
  const week = weekday === 'Sunday' ? sunday : WEEK_AFTER[sunday] ?? sunday;
  return { sunday, week, weekday, trinity };
}

function isPrincipal(place, entry) {
  if (entry.title) return true;
  if (place.weekday === 'Sunday') return PRINCIPAL_SUNDAYS.has(place.week);
  return ['Easter Week', 'Whitsun Week'].includes(place.week) && ['Monday', 'Tuesday'].includes(place.weekday);
}

// The holy day from Part X of the table kept on this date, if one falls on it and
// the day does not keep its own lessons.
function holyDayOn(data, year, month, day) {
  const holy = data.holyDays[monthDay(month, day)];
  if (!holy) return null;
  const place = placeInWeeks(year, month, day);
  return isPrincipal(place, data.weeks[place.week][place.weekday]) ? null : holy;
}

// The name of a weekday's week, such as "Week of the Third Sunday in Advent" or "Easter Week".
function weekName({ sunday, week }) {
  if (week !== sunday) return week;
  return new RegExp(`^(Sunday|${ORDINALS.join('|')}) `).test(week) ? `Week of the ${week}` : `Week of ${week}`;
}

// Readings for a date: { title, notes, mp: { ps, l1, l2 }, ep: { ps, l1, l2 } }, where each
// lesson is a list of choices, { ref, eve? }, the first being the one printed first.
export function readingsFor(data, year, month, day) {
  const md = monthDay(month, day);
  const place = placeInWeeks(year, month, day);
  const isSunday = place.weekday === 'Sunday';
  const fixedDay = data.fixed[md];
  let entry = data.weeks[place.week]?.[place.weekday];
  let title = '';
  const notes = [];
  let lessons;

  if (fixedDay && md !== '12-24') {
    // From Christmas Day to the Epiphany the table goes by date, with a Sunday's
    // lessons on the Sundays after Christmas. On 31 December and 5 January the
    // Sunday lessons are read only in the morning.
    const sundayEntry = isSunday && md >= '12-29' ? data.weeks['Sunday after Christmas Day'].Sunday
      : isSunday && md >= '01-02' && md <= '01-05' ? data.weeks['Second Sunday after Christmas'].Sunday : null;
    const dayName = fixedDay.name.startsWith('After') || fixedDay.name.startsWith('Before') ? '' : fixedDay.name;
    if (sundayEntry) {
      title = md >= '12-29' ? 'Sunday after Christmas Day' : 'Second Sunday after Christmas';
      lessons = md === '12-31' || md === '01-05'
        ? { mp1: sundayEntry.mp1, mp2: sundayEntry.mp2, ep1: fixedDay.ep1, ep2: fixedDay.ep2 } : sundayEntry;
    } else {
      title = dayName;
      if (!dayName) notes.push(fixedDay.name);
      lessons = fixedDay;
    }
    entry = null;
  } else {
    const holy = holyDayOn(data, year, month, day);
    if (holy) {
      title = holy.name;
      if (isSunday) notes.push(place.week);
      lessons = holy;
    } else {
      title = isSunday ? place.week : entry.title ?? '';
      if (!isSunday && !entry.title) notes.push(weekName(place));
      if (entry.ember) notes.push('Ember Day');
      if (data.holyDays[md]) notes.push(data.holyDays[md].name);
      lessons = entry;
    }
    // Christmas Eve has evening lessons only; its morning keeps the week's lessons.
    if (md === '12-24') {
      if (title) notes.push('Christmas Eve');
      else title = 'Christmas Eve';
      lessons = { ...lessons, ep1: fixedDay.ep1, ep2: fixedDay.ep2 };
    }
  }

  const list = (refs) => refs.map((ref) => ({ ref }));
  const result = {
    title,
    notes,
    mp: { ps: '', l1: list(lessons.mp1), l2: list(lessons.mp2) },
    ep: { ps: '', l1: list(lessons.ep1), l2: list(lessons.ep2) },
  };

  // On the eve of a holy day, its First Evensong lessons may be read instead.
  const next = new Date(utc(year, month, day) + DAY);
  const eve = holyDayOn(data, next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  if (eve) {
    result.ep.l1.push(...eve.eve1.map((ref) => ({ ref, eve: eve.name })));
    result.ep.l2.push(...eve.eve2.map((ref) => ({ ref, eve: eve.name })));
  }

  // Proper Psalms are named by the day they belong to; other days read the monthly Psalter.
  const psalms = data.properPsalms[title] ?? data.psalter[day];
  result.mp.ps = psalms.mpPs;
  result.ep.ps = psalms.epPs;
  return result;
}

// The collect a Sunday after Trinity takes. The Prayer Book keeps the 25th Sunday after
// Trinity for the Sunday next before Advent and fills extra Sundays with omitted Epiphany ones.
function trinityCollect({ k, last }) {
  const suffix = k % 10 === 1 && k !== 11 ? 'st' : k % 10 === 2 && k !== 12 ? 'nd' : k % 10 === 3 && k !== 13 ? 'rd' : 'th';
  if (k === last) return '25th Sunday after Trinity';
  if (k <= 24) return `${k}${suffix} Sunday after Trinity`;
  return `${ORDINALS[5 - (last - 1 - k)]} Sunday after Epiphany`;
}

// The Collect for the Day: { name, texts, also? } where also is the Advent or Lent
// collect the Prayer Book adds every day of that season.
export function collectFor(data, collects, year, month, day) {
  const t = utc(year, month, day);
  const md = monthDay(month, day);
  const place = placeInWeeks(year, month, day);
  const entry = data.weeks[place.week]?.[place.weekday];
  const holy = holyDayOn(data, year, month, day);
  let name;

  if (holy) name = holy.name;
  else if (data.fixed[md] && md !== '12-24') {
    const isSunday = place.weekday === 'Sunday';
    name = isSunday && md >= '12-29' ? 'Sunday after Christmas Day'
      : isSunday && md >= '01-02' && md <= '01-05' ? 'Second Sunday after Christmas' : data.fixed[md].name;
  } else if (entry.title && collects[COLLECTS[entry.title] ?? entry.title]) name = entry.title;
  // A weekday keeps the collect of the Sunday or feast that began its week.
  else if (place.week === 'Quinquagesima' && ['Thursday', 'Friday', 'Saturday'].includes(place.weekday)) name = 'Ash Wednesday';
  else if (place.week === 'Fifth Sunday after Easter' && ['Friday', 'Saturday'].includes(place.weekday)) name = 'Ascension Day';
  else if (place.trinity) name = trinityCollect(place.trinity);
  else name = place.sunday ?? place.week;
  name = COLLECTS[name] ?? name;

  const result = { name, texts: collects[name] };
  const fromEaster = Math.round((t - easter(year)) / DAY);
  const season = t >= adventSunday(year) && t < utc(year, 12, 25) ? ['Advent', 'First Sunday of Advent']
    : fromEaster >= -46 && fromEaster < 0 ? ['Lent', 'Ash Wednesday'] : null;
  if (season && season[1] !== name) result.also = { season: season[0], name: season[1], texts: collects[season[1]] };
  return result;
}

const APOCRYPHA = ['Tobit', 'Judith', 'Wisdom', 'Ecclesiasticus', 'Baruch', '1 Maccabees', '2 Maccabees',
  'Prayer of Manasses', 'Song of the Three Children', 'Susanna', 'Bel and the Dragon'];
const ONE_CHAPTER = ['Obadiah', 'Philemon', '2 John', '3 John', 'Jude'];

// The search Bible Gateway understands for a lesson, and whether it is in the Apocrypha.
// Bible Gateway reads "end" and verse numbers after a comma or semicolon unreliably,
// so every part gets its book and chapter, and "end" becomes an open verse number.
export function lessonSearch(ref) {
  const apocrypha = APOCRYPHA.some((b) => ref.startsWith(b));
  ref = ref.replaceAll('–', '-');
  if (ref === 'Prayer of Manasses') return { search: 'Prayer of Manasseh', apocrypha };
  if (ref === 'Baruch 6') return { search: 'Letter of Jeremiah', apocrypha };
  ref = ref.replace(/^Song of the Three Children /, 'Prayer of Azariah 1:');
  const match = ref.match(/^(.*?[A-Za-z]) (\d.*)$/);
  if (!match) return { search: ref, apocrypha };
  const [, book, rest] = match;
  let chapter = null;
  const parts = rest.split(/(?=[,;] )/).map((part) => {
    const separator = part[0];
    let text = part.replace(/^[,;] /, '');
    if (ONE_CHAPTER.includes(book) && !text.includes(':')) text = `1:${text}`;
    // After a comma a bare number is a verse of the same chapter; after a semicolon, a chapter.
    else if (separator === ',' && !/^\d+:/.test(text)) text = `${chapter}:${text}`;
    const chapters = [...text.matchAll(/(\d+):/g)];
    chapter = chapters.length ? chapters.at(-1)[1] : text.split('-').at(-1);
    return `${book} ${text.replaceAll('end', '999')}`;
  });
  return { search: parts.join('; '), apocrypha };
}

const GOSPEL = /^(Matthew|Mark|Luke|John) (\d+)(?::(\d+))?/;
const GOSPELS = ['Matthew', 'Mark', 'Luke', 'John'];
// The Prayer Book's Communion Gospel for days whose lessons include no Gospel.
const COMMUNION_GOSPELS = {
  'Circumcision of our Lord': 'Luke 2:15',
  'St Stephen': 'Matthew 23:34',
  'Conversion of St Paul': 'Matthew 19:27',
  'Purification of the Virgin Mary': 'Luke 2:22',
  'St Mark': 'John 15:1',
  Whitsunday: 'John 14:15',
  'St Barnabas': 'John 15:12',
  Transfiguration: 'Luke 9:28',
  'St Luke': 'Luke 10:1',
  'All Saints': 'Matthew 5:1',
};

// The first Gospel among a day's lessons, or else its Communion Gospel.
function gospelOn(data, year, month, day) {
  const r = readingsFor(data, year, month, day);
  const lessons = [r.mp.l2, r.ep.l2, r.mp.l1, r.ep.l1];
  const choices = [...lessons.map((l) => l[0]), ...lessons.flatMap((l) => l.slice(1))];
  const lesson = choices.find((c) => GOSPEL.test(c.ref))?.ref;
  return lesson ? { ref: lesson, why: 'lesson' } : COMMUNION_GOSPELS[r.title] && { ref: COMMUNION_GOSPELS[r.title], why: 'holy day' };
}

// The Gospel passage for the day's devotional reading: { book, chapter, verse, step, why }.
// On a weekday with no Gospel of its own, the reading carries on from Sunday's passage,
// one section a day, so step counts the sections to move on.
export function devotionFor(data, year, month, day) {
  let found = gospelOn(data, year, month, day);
  let step = 0;
  const weekday = new Date(utc(year, month, day)).getUTCDay();
  if (!found) {
    const sunday = new Date(utc(year, month, day) - weekday * DAY);
    found = { ...gospelOn(data, sunday.getUTCFullYear(), sunday.getUTCMonth() + 1, sunday.getUTCDate()), why: 'continuing' };
    step = weekday;
  }
  const [, book, chapter, verse = '1'] = found.ref.match(GOSPEL);
  return { book, chapter: Number(chapter), verse: Number(verse), step, why: found.why };
}

// Where the day's section is: { book, index } into that Gospel's sections, given the
// sections of the passage's Gospel. Moving on past the end of a Gospel goes into the next.
export function sectionPlace(sections, { book, chapter, verse, step }) {
  const at = sections.findIndex((s) => s.end[0] > chapter || (s.end[0] === chapter && s.end[1] >= verse));
  const index = at + step;
  if (index < sections.length) return { book, index };
  return { book: GOSPELS[(GOSPELS.indexOf(book) + 1) % 4], index: index - sections.length };
}
