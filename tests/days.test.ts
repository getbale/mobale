import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayAt, monday, monthDays, nextMonth, plus, today, week } from '../src/lib/days.ts';

test('days, weeks and months', () => {
  assert.equal(today(new Date(2026, 11, 11, 23, 59)), '2026-12-11');
  assert.equal(monday('2026-12-13'), '2026-12-07');
  assert.equal(monday('2026-12-07'), '2026-12-07');
  assert.deepEqual([week('2026-12-31')[0], week('2026-12-31')[6]], ['2026-12-28', '2027-01-03']);
  assert.equal(plus('2028-02-28', 1), '2028-02-29');
  assert.equal(nextMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(nextMonth('2026-01-31', -1), '2025-12-01');
  const d = monthDays('2026-12-11');
  assert.deepEqual([d.length, d[0], d.at(-1)], [42, '2026-11-30', '2027-01-10']);
  assert.equal(nextMonth('2026-12-01', -120), '2016-12-01');
});
test('every day of a week can be scrolled to, its first at the top and its last at the end', () => {
  const tops = [0, 80, 370, 660, 950, 1240, 1320];
  assert.equal(dayAt(tops, 0, 900), 0);
  assert.equal(dayAt(tops, 900, 900), 6);
  assert.deepEqual([...new Set(Array.from({ length: 901 }, (_, y) => dayAt(tops, y, 900)))], [0, 1, 2, 3, 4, 5, 6]);
  // With room for all, a day is marked once it is under the header.
  assert.equal(dayAt(tops, 370, 2000), 2);
});
