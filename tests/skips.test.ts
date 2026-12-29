import assert from 'node:assert/strict';
import test from 'node:test';
import { resumeAt, rulesFrom } from '../src/lib/playRules.ts';
import { Skips, type Now } from '../src/lib/skips.ts';
import type { Marker } from '../src/lib/types.ts';

const marks: Marker[] = [
  { kind: 'recap', start_seconds: 0, end_seconds: 60 }, { kind: 'intro', start_seconds: 60, end_seconds: 120 },
  { kind: 'credits', start_seconds: 1000, end_seconds: 1100 },
];
/** Plays from `t` for `seconds`, a tenth at a time; returns the place of a skip that happened by itself. */
function player(over: Partial<Now> = {}) {
  const skips = new Skips();
  const now: Now = { t: 0, marks, intros: 'Ask', credits: false, covered: false, playing: true, up: false, at: 0, ...over };
  const run = (seconds: number, change: Partial<Now> = {}) => {
    Object.assign(now, change);
    for (let k = 0; k < Math.round(seconds * 10); k++) {
      const to = skips.update(now);
      if (to !== null) return to;
      now.at += 100;
      if (now.playing) now.t += 0.1;
    }
    return null;
  };
  return { skips, run };
}

test('each skip button shows for 10 s of playing', () => {
  for (const [t, label] of [[60, 'Skip intro'], [0, 'Skip recap'], [1000, 'Skip credits']] as const) {
    const { skips, run } = player({ t });
    run(9.9);
    assert.equal(skips.button?.label, label);
    assert.equal(skips.button?.timed, true);
    run(0.4);
    assert.equal(skips.button, null);
  }
});
test('a pause holds the time, and none begins during one', () => {
  const { skips, run } = player({ t: 60, playing: false });
  run(3);
  assert.equal(skips.button, null);
  run(5, { playing: true });
  run(60, { playing: false });
  assert.equal(skips.button?.moving, false);
  run(4.5, { playing: true });
  assert.ok(skips.button);
  run(1);
  assert.equal(skips.button, null);
});
test('after its time it is back with the controls, and anew on coming back into the part', () => {
  const { skips, run } = player({ t: 60 });
  run(11);
  assert.equal(skips.button, null);
  run(0.1, { up: true });
  assert.deepEqual([skips.button?.label, skips.button?.timed], ['Skip intro', false]);
  assert.equal(skips.dismiss(), false); // Back hides the controls instead
  run(0.2, { up: false, t: 130 });
  run(0.2, { t: 65 });
  assert.equal(skips.button?.timed, true);
});
test('pressing skips to the end, Back takes it down for good', () => {
  const a = player({ t: 60 });
  a.run(1);
  assert.equal(a.skips.press(), 120);
  const b = player({ t: 60 });
  b.run(1);
  assert.equal(b.skips.dismiss(), true);
  b.run(0.5, { up: true });
  assert.equal(b.skips.button, null);
  b.run(0.2, { t: 200 });
  b.run(0.5, { t: 60 });
  assert.equal(b.skips.button, null);
});
test('Always skips an intro and offers Watch intro; recaps still ask', () => {
  const { skips, run } = player({ t: 60, intros: 'Always' });
  assert.equal(run(1), 120);
  run(5, { t: 120 });
  assert.deepEqual([skips.button?.label, skips.button?.undo], ['Watch intro', true]);
  assert.equal(skips.press(), 60);
  assert.equal(run(5, { t: 60 }), null); // watched after all
  assert.equal(skips.button, null);
  const recap = player({ t: 0, intros: 'Always' });
  assert.equal(recap.run(1), null);
  assert.equal(recap.skips.button?.label, 'Skip recap');
});
test('Never offers no intro, but recaps and credits', () => {
  const { skips, run } = player({ t: 60, intros: 'Never' });
  run(1);
  assert.equal(skips.button, null);
  run(1, { t: 1000 });
  assert.equal(skips.button?.label, 'Skip credits');
});
test('credits are skipped by themselves only when asked for, and once', () => {
  const { run } = player({ t: 1000, credits: true });
  assert.equal(run(1), 1100);
  assert.equal(run(1, { t: 1000 }), null);
});
test('the next episode’s card comes before the credits’ button', () => {
  const { skips, run } = player({ t: 1000, credits: true, covered: true });
  assert.equal(run(2), null);
  assert.equal(skips.button, null);
  assert.equal(run(1, { covered: false }), 1100);
});
test('one at a time: the intro’s first', () => {
  const both: Marker[] = [{ kind: 'recap', start_seconds: 0, end_seconds: 60 }, { kind: 'intro', start_seconds: 0, end_seconds: 30 }];
  const { skips, run } = player({ marks: both });
  run(1);
  assert.equal(skips.button?.label, 'Skip intro');
  run(9.5);
  assert.equal(skips.button?.label, 'Skip recap');
});
test('the profile’s settings', () => {
  const of = (o: Record<string, unknown>) => rulesFrom(Object.entries(o).map(([key, value]) => ({ key: `playback.${key}`, value })));
  assert.deepEqual(of({}), { next: 'auto', intros: 'Ask', credits: false });
  assert.equal(of({ auto_play_next: false }).next, 'ask');
  assert.equal(of({ auto_play_next: false, next_up_enabled: true }).next, 'ask');
  assert.equal(of({ auto_play_next: true, next_up_enabled: false }).next, 'off');
  assert.deepEqual(of({ intro_skip_mode: 'always', auto_skip_credits: true }), { next: 'auto', intros: 'Always', credits: true });
});
test('a resume starts 7 s before', () => {
  assert.deepEqual([0, 12, 30, 31, 600].map(resumeAt), [0, 12, 30, 24, 593]);
});
