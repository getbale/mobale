import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scores } from '../src/lib/text.ts';
import type { Item } from '../src/lib/types.ts';

test('at most two scores, a perfect one as "10"', () => {
  const show = (i: object) => scores(i as Item).map((r) => r.display);
  assert.deepEqual(show({ ratings: [{ source: 'imdb', display: '10.0' }, { source: 'tmdb', display: '7.0' }, { source: 'x', display: '1' }] }), ['10', '7.0']);
  assert.deepEqual(show({ rating_imdb: 9.96, rating_tmdb: 6.1 }), ['10', '6.1']);
});
