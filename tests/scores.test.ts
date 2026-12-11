import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scores } from '../src/lib/text.ts';
import type { Item } from '../src/lib/types.ts';

test('at most two scores, a perfect one as "10"', () => {
  const show = (i: object) => scores(i as Item).map((r) => `${r.look}: ${r.text}`);
  assert.deepEqual(show({ ratings: [{ source: 'imdb', display: '10.0' }, { source: 'tmdb', display: '7.0' }, { source: 'x', display: '1' }] }), ['imdb: 10', 'tmdb: 7.0']);
  assert.deepEqual(show({ rating_imdb: 9.96, rating_tmdb: 6.1 }), ['imdb: 10', 'tmdb: 6.1']);
});

test('a score shows its source by colour, and by name only when colour can not', () => {
  const show = (...ratings: object[]) => scores({ ratings } as Item).map((r) => `${r.look}: ${r.text}`);
  const critic = { source: 'rt_critic', name: 'RT', display: '95%' };
  assert.deepEqual(show(critic, { source: 'trakt', name: 'Trakt', display: '80%' }), ['rt: 95%', 'trakt: 80%']);
  assert.deepEqual(show(critic, { source: 'rt_audience', name: 'RT Audience', display: '88%' }), ['rt: RT 95%', 'rt: RT Audience 88%']);
  assert.deepEqual(show({ source: 'kinopoisk', name: 'Kinopoisk', display: '7.9' }, { source: 'imdb', display: ' ' }), ['other: Kinopoisk 7.9']);
  assert.deepEqual(show({ source: 'constructor', display: '5' }), ['other: constructor 5']);
});
