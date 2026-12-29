// Requests started before the page that needs them: a title's details as its card is pressed or opened, and the next
// episode's as its card appears in the player. Only small answers, and only for what is about to be opened, so a phone
// on mobile data never fetches what nobody asked for. Each early answer is used once, while fresh.
import { api, query, store } from './api.svelte.ts';
import { px, screen } from './screen.svelte.ts';
import type { Item, Season } from './types.ts';

/** How long an early answer stands in for asking again. */
const FRESH = 30_000;
const kept = new Map<string, { at: number; answer: Promise<unknown> }>();
// The person's, so an answer for another profile is never used.
const key = (path: string) => `${store.session?.base} ${store.session?.profile?.id} ${path}`;

/** Starts `path` now, unless it was started a moment ago; the answer on its way. */
export function early<T>(path: string): Promise<T> {
  const now = Date.now();
  for (const [k, v] of kept) if (now - v.at >= FRESH) kept.delete(k);
  const k = key(path), got = kept.get(k);
  if (got) return got.answer as Promise<T>;
  const answer = api<T>(path);
  answer.catch(() => { if (kept.get(k)?.answer === answer) kept.delete(k); });
  kept.set(k, { at: now, answer });
  return answer;
}

/** `path`'s answer: the one started early when there is a fresh one, else a new request. */
export function ask<T>(path: string): Promise<T> {
  const k = key(path), got = kept.get(k);
  kept.delete(k);
  return got && Date.now() - got.at < FRESH ? (got.answer as Promise<T>) : api<T>(path);
}

/** Drops what was started early: a setting changed that the server answers by. */
export const forgetEarly = () => kept.clear();

// ---- a title's page asks for these (Title.svelte). `library`: the one it was picked from (spec PM-Home-5): the server then
// answers with that library's language and, where its administrator chose so, only its versions.
export const detailPath = (id: string, library?: string) => {
  const s = screen.at;
  return `/catalog/items/${encodeURIComponent(id)}?${query({ backdrop_width: px(Math.min(1280, Math.max(s.w, (s.detailArt * 16) / 9))), logo_width: px(320), photo_width: px(s.cast), library_id: library })}`;
};
export const seasonsPath = (id: string, library?: string) => `/catalog/series/${encodeURIComponent(id)}/seasons?${query({ include_artwork: 'false', library_id: library })}`;
export const episodesPath = (id: string, season: number, library?: string) =>
  `/catalog/series/${encodeURIComponent(id)}/seasons/${season}/episodes?${query({ still_width: px(screen.at.wide), library_id: library })}`;
/** A season's episodes without a file, by the season's own id. A server that can't name them refuses. */
export const gapsPath = (season: string, library?: string) =>
  `/catalog/items/${encodeURIComponent(season)}/unavailable-episodes?${query({ still_width: px(screen.at.wide), library_id: library })}`;
export const watchPath = (id: string, library?: string) => `/watch/${encodeURIComponent(id)}${library ? `?${query({ library_id: library })}` : ''}`;

/** The title a card opens: an episode's or a season's series, else the item itself. */
export const titleOf = (i: Item) => (i.type === 'episode' || i.type === 'season' ? i.series_id : undefined) ?? i.content_id;

/** Starts what the title page of `i` will ask for: its details, and for a series its seasons and, when the card says
 * which, that season's episodes. */
export function aheadTitle(i: Item, library?: string) {
  const id = titleOf(i);
  kinds.set(id, id !== i.content_id || i.type === 'series' ? 'series' : i.type);
  early(detailPath(id, library));
  if (i.type !== 'series' && !i.series_id) return;
  const seasons = early<{ items: Season[] }>(seasonsPath(id, library));
  if ((i.type !== 'episode' && i.type !== 'season') || i.season_number === undefined) return;
  early(episodesPath(id, i.season_number, library));
  void seasons.then((r) => { const s = r.items.find((x) => x.season_number === i.season_number); if (s) early(gapsPath(s.content_id, library)); }, () => {});
}
/** What the cards said of the titles pressed so far, for the shape of a page that is still loading. */
const kinds = new Map<string, string>();
export const kindOf = (id: string) => kinds.get(id);

/** For a card: starts its title's requests once a finger rests on it, not when a scroll begins on it. */
export function pressAhead(node: HTMLElement, at: { item: Item; library?: string }) {
  let timer = 0, x = 0, y = 0;
  const stop = () => clearTimeout(timer);
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    x = e.clientX; y = e.clientY;
    stop();
    timer = window.setTimeout(() => aheadTitle(at.item, at.library), 50);
  };
  const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 8) stop(); };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointercancel', stop);
  node.addEventListener('click', stop); // a tap quicker than the wait: the card itself asks
  return {
    update(next: { item: Item; library?: string }) { at = next; },
    destroy() { stop(); node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointercancel', stop); node.removeEventListener('click', stop); },
  };
}
