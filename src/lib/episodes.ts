import type { Episode } from './types.ts';

/** The episode a page opened on a season chooses (spec PM-Series-1, PM-Series-10): the one it was opened with, else the
    one the season suggests, as Bale does: the started one, else the first not yet watched, else the first. */
export const openingEpisode = (season: Episode[], number?: number): Episode | undefined =>
  (number !== undefined ? season.find((e) => e.episode_number === number) : undefined)
  ?? season.find((e) => e.user_data?.is_in_progress) ?? season.find((e) => !e.user_data?.played) ?? season[0];
