import assert from 'node:assert/strict';
import { test } from 'node:test';
import { languages, NO_OFFERS, settingsFrom, writes, type Offers } from '../src/lib/playRules.ts';

const of = (o: Record<string, unknown>, scope = 'profile', revision = 39) => settingsFrom({ revision, items: Object.entries(o).map(([key, value]) => ({ key: `playback.${key}`, value, scope })) });
const NEW: Offers = { ...NO_OFFERS, off: true, original: true };

test('the server’s settings', () => {
  const s = (o: Record<string, unknown>) => { const { next, intros, credits } = of(o).settings; return [next.value, intros.value, credits.value]; };
  assert.deepEqual(s({}), ['auto', 'Ask', false]);
  assert.equal(s({ auto_play_next: false })[0], 'ask');
  assert.equal(s({ auto_play_next: false, next_up_enabled: true })[0], 'ask');
  assert.equal(s({ auto_play_next: true, next_up_enabled: false })[0], 'off');
  assert.deepEqual(s({ intro_skip_mode: 'always', auto_skip_credits: true }), ['auto', 'Always', true]);
});
test('a choice of this phone is told from the profile’s', () => {
  const all = { auto_play_next: true, next_up_enabled: true, intro_skip_mode: 'ask', auto_skip_credits: false, audio_language: 'ja' };
  assert.deepEqual(Object.values(of(all).settings).map((x) => x.own), [false, false, false, false]);
  assert.deepEqual(Object.values(of(all, 'profile_device').settings).map((x) => x.own), [true, true, true, true]);
  // Either of the two behind Next episode.
  const next = (a: string, b: string) => settingsFrom({ items: [{ key: 'playback.auto_play_next', value: true, scope: a }, { key: 'playback.next_up_enabled', value: true, scope: b }] }).settings.next.own;
  assert.deepEqual([next('default', 'profile_device'), next('profile_device', 'profile'), next('profile', 'default')], [true, true, false]);
});
test('what a server offers', () => {
  assert.equal(of({ next_up_enabled: true }).offers.off, true);
  assert.equal(of({ auto_play_next: true }).offers.off, false);
  assert.deepEqual([of({}, '', 34).offers.original, of({}, '', 35).offers.original, settingsFrom({ items: [] }).offers.original], [false, true, false]);
  assert.deepEqual(settingsFrom({ items: [{ key: 'playback.audio_language', value: null, suggested_values: ['en', 'und', '', null, 'tlh', 'x-silo-original'] }] }).offers.languages, ['en', 'tlh']);
});
test('the sound’s language: none, and the title’s own, are empty', () => {
  const l = (v: unknown) => of({ audio_language: v }).settings.language.value;
  assert.deepEqual([l('ja'), l('pt-BR'), l(' eng '), l(null), l('x-silo-original'), l('und'), l('off'), l('')], ['ja', 'pt-BR', 'eng', '', '', '', '', '']);
});
test('what a choice changes on the server', () => {
  const short = (list: { path: string; value?: unknown }[]) => list.map((w) => [w.path.replace(/^\/settings\/values\/playback\.(.*)\?scope=profile_device$/, '$1'), ...('value' in w ? [w.value] : [])]);
  assert.deepEqual(short(writes('next', 'auto', NEW)), [['next_up_enabled', true], ['auto_play_next', true]]);
  assert.deepEqual(short(writes('next', 'ask', NEW)), [['next_up_enabled', true], ['auto_play_next', false]]);
  assert.deepEqual(short(writes('next', 'off', NEW)), [['next_up_enabled', false], ['auto_play_next', false]]);
  assert.deepEqual(short(writes('next', 'ask', NO_OFFERS)), [['auto_play_next', false]]);
  assert.deepEqual(short(writes('next', null, NEW)), [['next_up_enabled'], ['auto_play_next']]);
  assert.deepEqual(short(writes('intros', 'Never', NEW)), [['intro_skip_mode', 'never']]);
  assert.deepEqual(short(writes('credits', false, NEW)), [['auto_skip_credits', false]]);
  assert.deepEqual(short(writes('language', 'ja', NEW)), [['audio_language', 'ja']]);
  assert.deepEqual(short(writes('language', '', NEW)), [['audio_language', 'x-silo-original']]);
  assert.deepEqual(short(writes('language', null, NEW)), [['audio_language']]);
});
test('the languages to choose from, each once', () => {
  const known = languages([], '');
  assert.equal(new Set(known).size, 46);
  assert.deepEqual(languages(['eng', 'pt_BR', 'tlh', 'tlh'], ''), [...known, 'tlh']);
  // The chosen one is there in its own spelling, in its language's place.
  assert.equal(languages([], 'jpn').indexOf('jpn'), known.indexOf('ja'));
  assert.equal(languages([], 'cy').at(-1), 'cy');
});
