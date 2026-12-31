import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { collectFor, easter, readingsFor } from '../lectionary.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/lectionary.json', import.meta.url)));
const iso = (t) => new Date(t).toISOString().slice(0, 10);

test('Easter dates', () => {
  assert.equal(iso(easter(2025)), '2025-04-20');
  assert.equal(iso(easter(2027)), '2027-03-28');
  assert.equal(iso(easter(2038)), '2038-04-25');
  assert.equal(iso(easter(2285)), '2285-03-22');
});

test('Sundays take their proper lessons and keep blank ones from the calendar', () => {
  const r = readingsFor(data, 2027, 1, 24);
  assert.equal(r.title, 'Septuagesima');
  assert.deepEqual(r.mp, { ps: '116–118', l1: 'Genesis 1', l2: 'Matthew 22' });
  assert.deepEqual(r.ep, { ps: '119:1–32', l1: 'Genesis 2', l2: '1 Corinthians 6' });
});

test('a fixed holy day outranks an ordinary Sunday', () => {
  const r = readingsFor(data, 2027, 4, 25);
  assert.equal(r.title, 'St Mark');
  assert.deepEqual(r.notes, ['Fourth Sunday after Easter']);
  assert.equal(r.mp.l1, 'Ecclesiasticus 4');
});

test('Holy Week outranks a fixed holy day', () => {
  const r = readingsFor(data, 2027, 3, 25);
  assert.equal(r.title, 'Thursday before Easter');
  assert.deepEqual(r.notes, ['Annunciation of the Virgin Mary']);
  assert.deepEqual(r.ep, { ps: '119:73–104', l1: 'Jeremiah 31', l2: '2 Timothy 3' });
});

test('proper Psalms replace the monthly Psalter', () => {
  const r = readingsFor(data, 2027, 2, 10);
  assert.equal(r.title, 'Ash Wednesday');
  assert.equal(r.mp.ps, '6, 32, 38');
  assert.equal(r.mp.l1, 'Exodus 33');
});

test('Sundays after Trinity and Advent fall on the right dates', () => {
  assert.equal(readingsFor(data, 2027, 11, 21).title, '26th Sunday after Trinity');
  assert.equal(readingsFor(data, 2027, 11, 28).title, 'First Sunday of Advent');
  assert.equal(readingsFor(data, 2028, 12, 3).title, 'First Sunday of Advent');
  assert.equal(readingsFor(data, 2024, 12, 29).title, 'First Sunday after Christmas');
});

test('the leap day reading appears only in leap years', () => {
  assert.equal(readingsFor(data, 2028, 2, 29).mp.l1, 'Deuteronomy 13');
  assert.deepEqual(readingsFor(data, 2028, 2, 29).notes, []);
});

const collects = JSON.parse(fs.readFileSync(new URL('../data/collects.json', import.meta.url)));
const collect = (y, m, d) => collectFor(data, collects, y, m, d);

test('every date has a collect', () => {
  for (const year of [2027, 2028, 2035]) {
    for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 86400000) {
      const d = new Date(t);
      const c = collect(year, d.getUTCMonth() + 1, d.getUTCDate());
      assert.ok(c.texts?.length, `${iso(t)} has no collect (${c.name})`);
    }
  }
});

test('weekdays keep the collect of the Sunday or feast before them', () => {
  assert.equal(collect(2027, 1, 13).name, 'First Sunday after Epiphany');
  assert.equal(collect(2027, 1, 8).name, 'Epiphany of our Lord');
  assert.equal(collect(2027, 5, 7).name, 'Ascension Day');
  assert.equal(collect(2027, 3, 30).name, 'Easter Day');
  assert.equal(collect(2027, 4, 26).name, 'Fourth Sunday after Easter');
  assert.equal(collect(2027, 12, 29).name, 'Christmas Day (Nativity of Christ)');
});

test('holy days use their own collect', () => {
  assert.equal(collect(2027, 4, 25).name, 'St Mark');
  assert.equal(collect(2027, 7, 22).name, 'St Mary Magdalen');
  assert.equal(collect(2027, 3, 26).texts.length, 3);
});

test('the Sunday next before Advent always takes the 25th Sunday after Trinity', () => {
  assert.equal(collect(2027, 11, 14).name, 'Sixth Sunday after Epiphany');
  assert.equal(collect(2027, 11, 21).name, '25th Sunday after Trinity');
  assert.equal(collect(2027, 11, 23).name, '25th Sunday after Trinity');
});

test('Advent and Lent add their seasonal collect', () => {
  assert.equal(collect(2027, 3, 3).name, 'Third Sunday in Lent');
  assert.equal(collect(2027, 3, 3).also.name, 'Ash Wednesday');
  assert.equal(collect(2027, 2, 11).also, undefined);
  assert.equal(collect(2027, 12, 8).also.name, 'First Sunday of Advent');
  assert.equal(collect(2027, 3, 28).also, undefined);
});
