import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { easter, readingsFor } from '../lectionary.js';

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
