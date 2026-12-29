import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { Watch } from '../src/lib/watch.ts';

const settled = () => new Promise<void>((done) => setImmediate(done));
/** A server that answers or not, and what was asked and told. */
function made(up = true) {
  const at = { up, asked: 0, told: [] as (boolean | null)[], held: null as Promise<void> | null };
  const watch = new Watch(async () => { at.asked++; const { up } = at; await at.held; return up; }, (answers) => at.told.push(answers));
  return { at, watch };
}

test('asked every 20 s while it answers, every 8 s while it does not', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { at, watch } = made();
  watch.start();
  await settled();
  assert.deepEqual([at.asked, at.told], [1, [true]]);
  mock.timers.tick(19_999); await settled();
  assert.equal(at.asked, 1);
  at.up = false;
  mock.timers.tick(1); await settled();
  assert.deepEqual([at.asked, at.told], [2, [true, false]]);
  mock.timers.tick(8_000); await settled();
  at.up = true;
  mock.timers.tick(8_000); await settled();
  assert.deepEqual([at.asked, at.told], [4, [true, false, false, true]]);
  watch.stop();
  mock.timers.reset();
});

test('asking now starts the wait anew, and joins a question on its way', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { at, watch } = made(false);
  watch.start();
  await settled();
  mock.timers.tick(7_000);
  assert.equal(await watch.look(), false);
  mock.timers.tick(7_999); await settled();
  assert.equal(at.asked, 2);
  let release = () => {};
  at.held = new Promise((done) => (release = done));
  at.up = true;
  const both = [watch.look(), watch.look()];
  release();
  assert.deepEqual([await Promise.all(both), at.asked], [[true, true], 3]);
  watch.stop();
  mock.timers.reset();
});

test('off the screen nothing is asked, and an answer that comes then counts for nothing', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { at, watch } = made(false);
  assert.equal(await watch.look(), true);
  let release = () => {};
  at.held = new Promise((done) => (release = done));
  watch.start();
  watch.stop();
  assert.deepEqual(at.told, [null]);
  // Back on screen before the old answer came: only the new one counts.
  at.held = null; at.up = true;
  watch.start();
  await settled();
  release();
  await settled();
  assert.deepEqual([at.asked, at.told], [2, [null, true]]);
  watch.stop();
  mock.timers.tick(60_000); await settled();
  assert.equal(at.asked, 2);
  mock.timers.reset();
});

test('a changed connection asks anew: the question on its way counts for nothing', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { at, watch } = made(false);
  let release = () => {};
  at.held = new Promise((done) => (release = done));
  watch.start();
  const tapped = watch.look();
  at.held = null; at.up = true;
  watch.anew();
  await settled();
  assert.deepEqual([at.asked, at.told], [2, [true]]);
  release();
  assert.equal(await tapped, true);
  await settled();
  assert.deepEqual([at.asked, at.told], [2, [true]]);
  watch.stop();
  watch.anew();
  assert.equal(at.asked, 2);
  mock.timers.reset();
});
