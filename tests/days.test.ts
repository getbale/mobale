import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monday, monthDays, nextMonth, plus, today, week } from '../src/lib/days.ts';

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
