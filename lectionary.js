// Works out the 1662 Prayer Book readings for any date from data/lectionary.json.

const DAY = 86400000;

// Days that keep their own lessons even when a fixed holy day falls on them.
const PRINCIPAL = new Set([
  'First Sunday of Advent',
  'Sixth Sunday in Lent (Palm Sunday)',
  'Wednesday before Easter',
  'Thursday before Easter',
  'Good Friday',
  'Easter Even (Holy Saturday)',
  'Easter Day',
  'Monday in Easter Week',
  'Tuesday in Easter Week',
  'Ascension Day',
  'Whitsunday (Pentecost)',
  'Monday in Whitsun Week',
  'Tuesday in Whitsun Week',
  'Trinity Sunday',
]);

const PROPER_PSALMS = {
  'Ash Wednesday': 'Ash Wednesday',
  'Good Friday': 'Good Friday',
  'Easter Day': 'Easter Day',
  'Ascension Day': 'Ascension Day',
  'Whitsunday (Pentecost)': 'Whitsunday',
};

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];

function utc(year, month, day) {
  return Date.UTC(year, month - 1, day);
}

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

function trinityOrdinal(n) {
  const suffix = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  return `${n}${suffix} Sunday after Trinity`;
}

// The Sunday or movable holy day that falls on this date, if any.
export function movableOccasion(year, month, day) {
  const t = utc(year, month, day);
  const fromEaster = Math.round((t - easter(year)) / DAY);
  const weekday = new Date(t).getUTCDay();

  const fixedOffsets = {
    '-46': 'Ash Wednesday',
    '-4': 'Wednesday before Easter',
    '-3': 'Thursday before Easter',
    '-2': 'Good Friday',
    '-1': 'Easter Even (Holy Saturday)',
    1: 'Monday in Easter Week',
    2: 'Tuesday in Easter Week',
    39: 'Ascension Day',
    50: 'Monday in Whitsun Week',
    51: 'Tuesday in Whitsun Week',
  };
  if (fixedOffsets[fromEaster]) return fixedOffsets[fromEaster];
  if (weekday !== 0) return null;

  // Advent Sunday is the Sunday nearest St Andrew (30 November).
  const nov27 = utc(year, 11, 27);
  const advent1 = nov27 + ((7 - new Date(nov27).getUTCDay()) % 7) * DAY;
  if (t >= advent1 && t < advent1 + 28 * DAY) {
    return `${ORDINALS[(t - advent1) / (7 * DAY)]} Sunday of Advent`;
  }
  if (month === 12 && day >= 26) return 'First Sunday after Christmas';
  if (month === 1 && day >= 2 && day <= 5) return 'Second Sunday after Christmas';

  const named = {
    '-63': 'Septuagesima',
    '-56': 'Sexagesima',
    '-49': 'Quinquagesima',
    '-42': 'First Sunday in Lent',
    '-35': 'Second Sunday in Lent',
    '-28': 'Third Sunday in Lent',
    '-21': 'Fourth Sunday in Lent',
    '-14': 'Fifth Sunday in Lent',
    '-7': 'Sixth Sunday in Lent (Palm Sunday)',
    0: 'Easter Day',
    7: 'First Sunday after Easter',
    14: 'Second Sunday after Easter',
    21: 'Third Sunday after Easter',
    28: 'Fourth Sunday after Easter',
    35: 'Fifth Sunday after Easter',
    42: 'Sunday after Ascension Day',
    49: 'Whitsunday (Pentecost)',
    56: 'Trinity Sunday',
  };
  if (named[fromEaster]) return named[fromEaster];

  if (fromEaster < -63) {
    if (month === 1 && day <= 6) return null;
    const n = Math.floor((t - utc(year, 1, 7)) / (7 * DAY)) + 1;
    return `${ORDINALS[n - 1]} Sunday after Epiphany`;
  }
  // Sundays after Trinity. The table stops at 26; an extra Sunday borrows an
  // Epiphany Sunday that was omitted that year, as the 1662 rubric directs.
  const n = (fromEaster - 56) / 7;
  return n <= 26 ? trinityOrdinal(n) : 'Sixth Sunday after Epiphany';
}

// Readings for a date: { title, notes, mp: { ps, l1, l2 }, ep: { ps, l1, l2 } }.
export function readingsFor(data, year, month, day) {
  const key = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const base = data.days[key];
  const office = (ps, l1, l2) => ({ ps, l1, l2 });
  const result = {
    title: '',
    notes: [],
    mp: office(base.mpPs, base.mp1, base.mp2),
    ep: office(base.epPs, base.ep1, base.ep2),
  };
  const commemoration = base.obs === 'Leap day only' ? '' : base.obs;
  const occasion = movableOccasion(year, month, day);
  const lessons = occasion && data.movable[occasion];

  if (lessons && (!base.holy || PRINCIPAL.has(occasion))) {
    result.title = occasion;
    if (commemoration) result.notes.push(commemoration);
    if (lessons.mp1) result.mp.l1 = lessons.mp1;
    if (lessons.mp2) result.mp.l2 = lessons.mp2;
    if (lessons.ep1) result.ep.l1 = lessons.ep1;
    if (lessons.ep2) result.ep.l2 = lessons.ep2;
  } else if (base.holy) {
    result.title = base.obs;
    if (occasion) result.notes.push(occasion);
  } else {
    if (occasion) result.title = occasion;
    if (commemoration) result.notes.push(commemoration);
  }

  const psalms = occasion && data.properPsalms[PROPER_PSALMS[occasion]];
  if (psalms) {
    result.mp.ps = psalms.mpPs;
    result.ep.ps = psalms.epPs;
  }
  return result;
}
