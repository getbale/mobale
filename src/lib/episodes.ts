import { plus, say } from './days.ts';
import type { Episode } from './types.ts';

/** The episode a page opened on a season chooses (spec PM-Series-1, PM-Series-10): the one it was opened with, else the
    one the season suggests, as Bale does: the started one, else the first not yet watched, else the first. */
export const openingEpisode = (season: Episode[], number?: number): Episode | undefined =>
  (number !== undefined ? season.find((e) => e.episode_number === number) : undefined)
  ?? season.find((e) => e.user_data?.is_in_progress) ?? season.find((e) => !e.user_data?.played) ?? season[0];

// ---- upcoming and missing episodes (spec PM-Series-11; look: ui-components B.4)
/** An episode no file is here for, with the day it airs or aired. */
export type Gap = Episode & { air_date: string };
/** A card of the rail: an episode, or `gaps`: one that isn't here, or several missing ones in one card. */
export type RailCard = { id: string; episode: Episode; gaps?: undefined } | { id: string; gaps: Gap[]; episode?: undefined };

/** So many missing episodes in a row keep a card each. */
const LOOSE = 3;
export const isUpcoming = (gap: Gap, today: string) => gap.air_date >= today;

/** The server's list by number. One without a number or a day has no place in the rail. */
export function gapsFrom(listed: Partial<Gap>[]): Gap[] {
  const known = new Set<string>();
  return listed.filter((g): g is Gap => !!g?.content_id && (g.episode_number ?? 0) > 0 && !!g.air_date && !known.has(g.content_id) && !!known.add(g.content_id))
    .map((g) => ({ ...g, air_date: g.air_date.slice(0, 10) })).sort((a, b) => a.episode_number - b.episode_number);
}

/** A season's cards: its episodes in the server's order, each gap before the first one with a higher number. `shown`: the
 * episodes of the runs that were opened. A season without any episode here stays without. */
export function railCards(episodes: Episode[], gaps: Gap[], today: string, shown: ReadonlySet<string>): RailCard[] {
  if (!episodes.length) return [];
  // The list of the gaps may be older than a file.
  const here = (g: Gap) => episodes.some((e) => e.content_id === g.content_id || (g.episode_number >= e.episode_number && g.episode_number <= (e.episode_number_end ?? e.episode_number)));
  const left = gaps.filter((g) => !here(g));
  const cards: RailCard[] = [];
  let run: Gap[] = [];
  const loose = (list: Gap[]) => cards.push(...list.map((g) => ({ id: g.content_id, gaps: [g] })));
  const flush = () => {
    if (run.length > LOOSE && !run.some((g) => shown.has(g.content_id))) cards.push({ id: `missing:${run[0]!.content_id}`, gaps: run });
    else loose(run);
    run = [];
  };
  const take = (before: number) => {
    while (left.length && left[0]!.episode_number < before) {
      const g = left.shift()!;
      if (isUpcoming(g, today)) { flush(); loose([g]); } else run.push(g);
    }
  };
  for (const e of episodes) { take(e.episode_number); flush(); cards.push({ id: e.content_id, episode: e }); }
  take(Infinity);
  flush();
  return cards;
}

const SHORT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
const LONG: Intl.DateTimeFormatOptions = { ...SHORT, month: 'long' };
/** What the card of `gaps` says: two lines on its picture, the caption's number and name, and all of it read aloud. */
export function gapWords(gaps: Gap[], today: string): { heading: string; date: string; number: string; name: string; spoken: string } {
  const first = gaps[0]!, last = gaps.at(-1)!;
  if (gaps.length > 1) {
    const days = gaps.map((g) => g.air_date).sort();
    const from = days[0]!, to = days.at(-1)!;
    const start = from.slice(0, 4) === to.slice(0, 4) ? say(from, { month: 'short', day: 'numeric' }) : say(from, SHORT);
    return {
      heading: `${gaps.length} missing`, date: from === to ? say(to, SHORT) : `${start} – ${say(to, SHORT)}`,
      number: `${first.episode_number}–${last.episode_number}`, name: 'Show all',
      spoken: `${gaps.length} missing episodes, ${first.episode_number} to ${last.episode_number}, show all`,
    };
  }
  const { air_date: day, episode_number: n, title } = first;
  const named = { number: `${n}`, name: title };
  if (!isUpcoming(first, today)) return { ...named, heading: 'Missing', date: `Aired ${say(day, SHORT)}`, spoken: `${n}. ${title}, missing, aired ${say(day, LONG)}` };
  const away = Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
  // The day alone would be this year's.
  const far = day >= `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return {
    ...named, heading: day === today ? 'Today' : day === plus(today, 1) ? 'Tomorrow' : `In ${away} days`,
    date: say(day, { weekday: 'short', month: 'short', day: 'numeric', ...(far ? { year: 'numeric' } : {}) }), spoken: `${n}. ${title}, airs ${say(day, LONG)}`,
  };
}
