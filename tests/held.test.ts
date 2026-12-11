import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changes, heldAs, type Way } from '../src/lib/held.ts';

test('reads how the phone is held', () => {
  assert.equal(heldAs(0, 9.8), 'portrait');
  assert.equal(heldAs(-9.8, 0.5), 'landscape');
  assert.equal(heldAs(7, 7), null);
  assert.equal(heldAs(1, 1), null); // on a table
});
test('follows only a steady change', () => {
  const got: Way[] = [];
  const see = changes((w, first) => { if (!first) got.push(w); });
  let now = 0;
  const hold = (x: number, y: number, ms: number) => { for (const end = now + ms; now < end; now += 50) see(x, y, now); };
  hold(0, 9.8, 1000); assert.deepEqual(got, []); // as it was held at the start
  hold(9.8, 0, 300); hold(0, 9.8, 1000); assert.deepEqual(got, []); // a wobble
  hold(9.8, 0, 1000); assert.deepEqual(got, ['landscape']);
  hold(0, 0, 3000); hold(9.8, 0, 1000); assert.deepEqual(got, ['landscape']); // laid flat and back
  hold(0, 9.8, 1000); assert.deepEqual(got, ['landscape', 'portrait']);
});
