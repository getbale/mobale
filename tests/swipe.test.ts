import assert from 'node:assert/strict';
import { test } from 'node:test';
import { next } from '../src/lib/swipe.ts';

test('one swipe, one row', () => {
  const stops = [0, 192, 454, 717];
  assert.equal(next(stops, 192, 230, true), 454);
  assert.equal(next(stops, 454, 400, false), 192);
  assert.equal(next(stops, 0, 440, true), 454); // dragged past the first
  assert.equal(next(stops, 717, 717, true), undefined);
  assert.equal(next(stops, 100, 60, false), 0);
  assert.equal(next([0, 164, 238], 238, 60, false, true), 164); // a day at a time
});
