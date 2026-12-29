import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openingEpisode } from '../src/lib/episodes.ts';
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
