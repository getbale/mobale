import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gapsFrom, gapWords, openingEpisode, railCards, type Gap } from '../src/lib/episodes.ts';
import type { Episode } from '../src/lib/types.ts';

const season = (...data: Episode['user_data'][]): Episode[] => data.map((user_data, k) => ({ content_id: `e${k + 1}`, season_number: 2, episode_number: k + 1, title: '', user_data }));
const seen = { played: true }, begun = { is_in_progress: true };

test('a page opened on a season chooses the episode it was opened with, else the one the season suggests', () => {
  assert.equal(openingEpisode(season({}, {}, {}), 2)?.content_id, 'e2');
  assert.equal(openingEpisode(season({}, {}, {}))?.content_id, 'e1');
  assert.equal(openingEpisode(season(seen, seen, {}))?.content_id, 'e3');
  assert.equal(openingEpisode(season({}, seen, begun))?.content_id, 'e3');
  assert.equal(openingEpisode(season(seen, seen))?.content_id, 'e1');
  // The one it was opened with isn't here.
  assert.equal(openingEpisode(season(seen, undefined), 9)?.content_id, 'e2');
  assert.equal(openingEpisode([], 1), undefined);
});

// ---- upcoming and missing episodes: Bale's own cases (episode_gaps/tests.rs)
const gap = (n: number, air_date: string): Gap => ({ content_id: `g${n}`, season_number: 1, episode_number: n, title: `T${n}`, air_date });
const here = (...list: [number, number?][]): Episode[] => list.map(([n, end]) => ({ content_id: `e${n}`, season_number: 1, episode_number: n, episode_number_end: end, title: '' }));
const ids = (episodes: Episode[], gaps: Gap[], today: string, shown: string[] = []) => railCards(episodes, gaps, today, new Set(shown)).map((c) => c.id).join(' ');

test('a gap needs an id, a number and a day, and counts once', () => {
  const listed = [gap(4, '2027-01-08'), gap(3, '2027-01-01'), gap(3, '2027-01-02'), { content_id: 'undated', episode_number: 5 }, { content_id: 'unnumbered', air_date: '2027-01-01' }, { episode_number: 6, air_date: '2027-01-01' }];
  assert.deepEqual(gapsFrom(listed).map((g) => [g.content_id, g.air_date]), [['g3', '2027-01-01'], ['g4', '2027-01-08']]);
});
test('gaps stand among the episodes by number', () => {
  const gaps = [gap(1, '2026-10-01'), gap(3, '2026-10-15'), gap(6, '2026-12-25'), gap(7, '2027-01-01')];
  assert.equal(ids(here([2], [4, 5]), gaps, '2026-12-25'), 'g1 e2 g3 e4 g6 g7');
  // A file has come since: also one that plays several.
  assert.equal(ids(here([1], [2, 6]), gaps, '2026-12-25'), 'e1 e2 g7');
  assert.equal(ids([], gaps, '2026-12-25'), '');
});
test('more than three missing in a row are one card until it is opened', () => {
  const aired = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => gap(from + k, '2026-10-01'));
  assert.equal(ids(here([1]), aired(2, 4), '2026-12-25'), 'e1 g2 g3 g4');
  assert.equal(ids(here([1]), aired(2, 7), '2026-12-25'), 'e1 missing:g2');
  // An episode between them parts them, and so does an upcoming one after them.
  assert.equal(ids(here([4]), aired(2, 7), '2026-12-25'), 'g2 g3 e4 g5 g6 g7');
  const withNext = [...aired(2, 5), gap(6, '2027-01-01')];
  assert.equal(ids(here([1]), withNext, '2026-12-25'), 'e1 missing:g2 g6');
  // Once that has aired it is missing too.
  assert.equal(ids(here([1]), withNext, '2027-01-02'), 'e1 missing:g2');
  assert.equal(ids(here([1]), withNext, '2026-12-25', ['g2', 'g3']), 'e1 g2 g3 g4 g5 g6');
});
test('a card says when its episode airs', () => {
  const words = (day: string) => { const w = gapWords([gap(5, day)], '2026-12-25'); assert.deepEqual([w.number, w.name], ['5', 'T5']); return [w.heading, w.date, w.spoken]; };
  assert.deepEqual(words('2026-12-25'), ['Today', 'Fri, Dec 25', '5. T5, airs December 25, 2026']);
  assert.deepEqual(words('2026-12-26'), ['Tomorrow', 'Sat, Dec 26', '5. T5, airs December 26, 2026']);
  assert.deepEqual(words('2027-01-01'), ['In 7 days', 'Fri, Jan 1', '5. T5, airs January 1, 2027']);
  assert.equal(words('2027-12-24')[1], 'Fri, Dec 24');
  assert.equal(words('2027-12-25')[1], 'Sat, Dec 25, 2027');
  assert.deepEqual(words('2024-10-04'), ['Missing', 'Aired Oct 4, 2024', '5. T5, missing, aired October 4, 2024']);
});
test('a run says how many are missing and when they aired', () => {
  const run = (from: string, to: string) => gapWords([gap(4, from), gap(5, from), gap(6, from), gap(9, to)], '2026-12-25');
  assert.deepEqual(run('2024-10-18', '2024-11-22'), { heading: '4 missing', date: 'Oct 18 – Nov 22, 2024', number: '4–9', name: 'Show all', spoken: '4 missing episodes, 4 to 9, show all' });
  assert.equal(run('2023-12-20', '2024-01-05').date, 'Dec 20, 2023 – Jan 5, 2024');
  assert.equal(run('2024-10-18', '2024-10-18').date, 'Oct 18, 2024');
});
