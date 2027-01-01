import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { collectFor, devotionFor, lessonSearch, readingsFor, sectionPlace } from '../lectionary.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/lectionary.json', import.meta.url)));
const collects = JSON.parse(fs.readFileSync(new URL('../data/collects.json', import.meta.url)));
const read = (y, m, d) => readingsFor(data, y, m, d);
const refs = (choices) => choices.map((c) => c.ref);
const collect = (y, m, d) => collectFor(data, collects, y, m, d);

test('weekdays follow the week of the church year', () => {
  // Easter 2027 is 28 March, so Septuagesima is 24 January and two Sundays after Epiphany are kept.
  const r = read(2027, 1, 18);
  assert.equal(r.title, '');
  assert.deepEqual(r.notes, ['Week of the Second Sunday after Epiphany']);
  assert.deepEqual(refs(r.mp.l1), ['Jonah 1–2']);
  assert.equal(r.mp.ps, '90–92');
  assert.equal(read(2027, 1, 24).title, 'Septuagesima');
  assert.deepEqual(refs(read(2027, 1, 7).mp.l1), ['Hosea 11']);
  assert.deepEqual(read(2027, 1, 7).notes, ['Before the First Sunday after Epiphany']);
});

test('Sundays list every alternative lesson', () => {
  const r = read(2026, 11, 29);
  assert.equal(r.title, 'Advent Sunday');
  assert.deepEqual(refs(r.mp.l2), ['John 3:1–21', '1 Thessalonians 4:13–5:11']);
  assert.deepEqual(refs(read(2027, 1, 31).ep.l1), ['Genesis 6:5–end', 'Genesis 8:15–9:17', 'Ecclesiasticus 15:11–end']);
});

test('special days keep their names, proper Psalms and Ember notes', () => {
  assert.equal(read(2027, 2, 10).title, 'Ash Wednesday');
  assert.equal(read(2027, 2, 10).mp.ps, '6, 32, 38');
  assert.equal(read(2027, 3, 26).title, 'Good Friday');
  assert.deepEqual(read(2027, 3, 29).notes, ['Easter Week']);
  assert.equal(read(2027, 5, 6).title, 'Ascension Day');
  assert.equal(read(2027, 5, 16).ep.ps, '104, 145');
  assert.deepEqual(read(2026, 12, 16).notes, ['Week of the Third Sunday in Advent', 'Ember Day']);
});

test('the Sunday next before Advent is always the last Sunday after Trinity', () => {
  // 2027 has 26 Sundays after Trinity: the 25th keeps its own lessons and the 26th becomes the last.
  assert.equal(read(2027, 11, 14).title, 'Twenty-Fifth Sunday after Trinity');
  assert.equal(read(2027, 11, 21).title, 'Sunday next before Advent');
  assert.deepEqual(read(2027, 11, 23).notes, ['Week next before Advent']);
  assert.deepEqual(refs(read(2027, 11, 23).mp.l1), ['Wisdom 3:1–9']);
  // 2038, with Easter on 25 April, has only 22.
  assert.equal(read(2038, 11, 14).title, 'Twenty-First Sunday after Trinity');
  assert.equal(read(2038, 11, 21).title, 'Sunday next before Advent');
});

test('Christmas Eve joins the week’s morning lessons to its own evening lessons', () => {
  const friday = read(2027, 12, 24);
  assert.equal(friday.title, 'Christmas Eve');
  assert.deepEqual(refs(friday.mp.l1), ['Isaiah 56:1–8']);
  assert.deepEqual(refs(friday.ep.l1), ['Zechariah 2:10–end']);
  const sunday = read(2028, 12, 24);
  assert.equal(sunday.title, 'Fourth Sunday in Advent');
  assert.deepEqual(sunday.notes, ['Christmas Eve']);
  assert.deepEqual(refs(sunday.mp.l1), ['Isaiah 32:1–18']);
  assert.deepEqual(refs(sunday.ep.l2), ['Titus 2:11–3:7']);
});

test('the Sundays after Christmas follow the calendar rules', () => {
  assert.equal(read(2027, 12, 26).title, 'St Stephen');
  const dec29 = read(2030, 12, 29);
  assert.equal(dec29.title, 'Sunday after Christmas Day');
  assert.deepEqual(refs(dec29.ep.l1), ['Isaiah 40:12–end', 'Isaiah 41:1–20']);
  // On 31 December and 5 January the Sunday lessons are read in the morning only.
  const dec31 = read(2028, 12, 31);
  assert.deepEqual(refs(dec31.mp.l1), ['Isaiah 40:1–11']);
  assert.deepEqual(refs(dec31.ep.l1), ['Deuteronomy 10:12–11:1']);
  assert.equal(read(2027, 1, 3).title, 'Second Sunday after Christmas');
  assert.deepEqual(refs(read(2031, 1, 5).ep.l1), ['Isaiah 49:1–13']);
  assert.deepEqual(read(2027, 1, 4).notes, ['Before Epiphany']);
  assert.equal(read(2027, 1, 1).mp.ps, '1–5');
});

test('holy days outrank ordinary Sundays but not principal days', () => {
  const stMark = read(2027, 4, 25);
  assert.equal(stMark.title, 'St Mark');
  assert.deepEqual(stMark.notes, ['Fourth Sunday after Easter']);
  assert.deepEqual(refs(stMark.mp.l1), ['Ecclesiasticus 51:13–end']);
  const maundy = read(2027, 3, 25);
  assert.equal(maundy.title, 'Maundy Thursday');
  assert.deepEqual(maundy.notes, ['Annunciation of our Lady']);
  assert.deepEqual(refs(maundy.mp.l1), ['Exodus 24:1–11']);
});

test('the eve of a holy day offers its First Evensong lessons', () => {
  const eve = read(2027, 11, 29);
  assert.deepEqual(eve.ep.l1, [{ ref: 'Isaiah 4:2–end' }, { ref: 'Ecclesiasticus 14:20–end', eve: 'St Andrew' }]);
  assert.deepEqual(eve.ep.l2.at(-1), { ref: 'John 1:35–42', eve: 'St Andrew' });
  // No eve when the holy day gives way, as the Annunciation does to Maundy Thursday in 2027.
  assert.ok(read(2027, 3, 24).ep.l1.every((c) => !c.eve));
});

test('every date has lessons, Psalms and a collect', () => {
  for (const year of [2026, 2027, 2028, 2035, 2038]) {
    for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 86400000) {
      const d = new Date(t);
      const [m, day] = [d.getUTCMonth() + 1, d.getUTCDate()];
      const r = read(year, m, day);
      const where = d.toISOString().slice(0, 10);
      for (const lesson of [r.mp.l1, r.mp.l2, r.ep.l1, r.ep.l2]) assert.ok(lesson.length, `${where} is missing a lesson`);
      assert.ok(r.mp.ps && r.ep.ps, `${where} has no Psalms`);
      const c = collect(year, m, day);
      assert.ok(c.texts?.length, `${where} has no collect (${c.name})`);
    }
  }
});

test('collects follow the Sunday or feast that began the week', () => {
  assert.equal(collect(2027, 1, 1).name, 'Circumcision of our Lord');
  assert.equal(collect(2027, 1, 4).name, 'Circumcision of our Lord');
  assert.equal(collect(2027, 1, 8).name, 'Epiphany of our Lord');
  assert.equal(collect(2027, 2, 12).name, 'Ash Wednesday');
  assert.equal(collect(2027, 3, 23).name, 'Sixth Sunday in Lent (Palm Sunday)');
  assert.equal(collect(2027, 3, 27).name, 'Easter Even (Holy Saturday)');
  assert.equal(collect(2027, 5, 7).name, 'Ascension Day');
  assert.equal(collect(2027, 4, 25).name, 'St Mark');
  assert.equal(collect(2027, 11, 14).name, 'Sixth Sunday after Epiphany');
  assert.equal(collect(2027, 11, 23).name, '25th Sunday after Trinity');
  assert.equal(collect(2027, 12, 24).name, 'Fourth Sunday of Advent');
  assert.equal(collect(2030, 12, 29).name, 'Christmas Day (Nativity of Christ)');
  assert.equal(collect(2027, 12, 8).also.name, 'First Sunday of Advent');
  assert.equal(collect(2027, 3, 3).also.name, 'Ash Wednesday');
});

test('lessons become searches Bible Gateway reads correctly', () => {
  const search = (ref) => lessonSearch(ref).search;
  assert.equal(search('Isaiah 11:10–12:end'), 'Isaiah 11:10-12:999');
  assert.equal(search('Exodus 1:1–14, 22–2:10'), 'Exodus 1:1-14; Exodus 1:22-2:10');
  assert.equal(search('Ezra 1:1–8; 3'), 'Ezra 1:1-8; Ezra 3');
  assert.equal(search('Numbers 9:15, 10:29–end'), 'Numbers 9:15; Numbers 10:29-999');
  assert.equal(search('Jude 17–end'), 'Jude 1:17-999');
  assert.equal(search('2 John'), '2 John');
  assert.equal(search('Song of the Three Children 29–37'), 'Prayer of Azariah 1:29-37');
  assert.deepEqual(lessonSearch('Prayer of Manasses'), { search: 'Prayer of Manasseh', apocrypha: true });
  assert.equal(lessonSearch('1 Maccabees 2:1–28').apocrypha, true);
  assert.equal(lessonSearch('Ecclesiastes 11–12').apocrypha, false);
});

const ryle = Object.fromEntries(['Matthew', 'Mark', 'Luke', 'John'].map((book) => [book,
  JSON.parse(fs.readFileSync(new URL(`../data/ryle/${book.toLowerCase()}.json`, import.meta.url)))]));
const devotion = (y, m, d) => {
  const passage = devotionFor(data, y, m, d);
  const place = sectionPlace(ryle[passage.book], passage);
  return { ...passage, ...place, section: ryle[place.book][place.index] };
};

test('the devotional reading follows the day’s Gospel lesson', () => {
  // 18 January 2027 reads Matthew 12:22–end in the morning; Ryle takes Matthew 12:22–37 first.
  const d = devotion(2027, 1, 18);
  assert.equal(d.why, 'lesson');
  assert.deepEqual([d.book, d.section.start, d.section.end], ['Matthew', [12, 22], [12, 37]]);
  // Easter Day 2027: the first Gospel is John 20:1–23, the evening lesson.
  assert.deepEqual(devotion(2027, 3, 28).section.start, [20, 1]);
});

test('days without a Gospel lesson take the Prayer Book Gospel or carry on from Sunday', () => {
  const circumcision = devotion(2027, 1, 1);
  assert.equal(circumcision.why, 'holy day');
  assert.deepEqual([circumcision.book, circumcision.section.start], ['Luke', [2, 8]]);
  assert.deepEqual(devotion(2027, 5, 16).section.start, [14, 12]); // Whitsunday's John 14:15 is in Ryle's 14:12–17
  // The Monday after Whitsunday moves on one section, and Friday five.
  const monday = devotion(2027, 5, 17);
  assert.equal(monday.why, 'continuing');
  assert.deepEqual(monday.section.start, [14, 18]);
  assert.deepEqual(devotion(2027, 5, 21).section.start, [15, 7]);
  // After Easter 2027 Sunday's Luke 24:13 runs out by Friday, so the reading goes on into John.
  assert.deepEqual([devotion(2027, 4, 9).book, devotion(2027, 4, 9).section.start], ['John', [1, 6]]);
});

test('every date has a devotional reading', () => {
  for (const year of [2026, 2027, 2028, 2035, 2038]) {
    for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 86400000) {
      const d = new Date(t);
      assert.ok(devotion(year, d.getUTCMonth() + 1, d.getUTCDate()).section?.paras.length, d.toISOString());
    }
  }
});

test('On This Day events read cleanly', () => {
  const days = JSON.parse(fs.readFileSync(new URL('../data/on-this-day.json', import.meta.url)));
  assert.deepEqual(days['01-01'][0], { year: '1484', text: 'Birth of Huldrych Zwingli, a leader of the Swiss Reformation, he had memorialist views of the Eucharist, pastor' });
  assert.equal(days['01-10'][0].year, '49 BC');
  // A death filed under the birthday takes the birth year; a story in three paragraphs stays one event.
  assert.ok(days['10-21'].some((e) => e.year === '1833' && e.text.includes('Alfred Nobel')));
  assert.equal(days['06-19'].filter((e) => e.text.includes('Prophezei')).length, 2);
  const all = Object.values(days).flat();
  assert.ok(all.every((e) => !/[#@]|&amp;|https?:/.test(e.text)));
  assert.ok(all.every((e) => !/Earngey \(/.test(e.text)));
});
