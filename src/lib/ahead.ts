// Requests started before the page that needs them: a title's details as its card is pressed or opened, and the next
// episode's as its card appears in the player. Only small answers, and only for what is about to be opened, so a phone
// on mobile data never fetches what nobody asked for. Each early answer is used once, while fresh.
import { api, query, store } from './api.svelte.ts';
import { px, screen } from './screen.svelte.ts';
import type { Item } from './types.ts';

/** How long an early answer stands in for asking again. */
const FRESH = 30_000;
const kept = new Map<string, { at: number; answer: Promise<unknown> }>();
// The person's, so an answer for another profile is never used.
const key = (path: string) => `${store.session?.base} ${store.session?.profile?.id} ${path}`;

/** Starts `path` now, unless it was started a moment ago. */
export function early(path: string) {
  const now = Date.now();
  for (const [k, v] of kept) if (now - v.at >= FRESH) kept.delete(k);
  const k = key(path);
  if (kept.has(k)) return;
  const answer = api(path);
  answer.catch(() => { if (kept.get(k)?.answer === answer) kept.delete(k); });
  kept.set(k, { at: now, answer });
}

/** `path`'s answer: the one started early when there is a fresh one, else a new request. */
export function ask<T>(path: string): Promise<T> {
  const k = key(path), got = kept.get(k);
  kept.delete(k);
  return got && Date.now() - got.at < FRESH ? (got.answer as Promise<T>) : api<T>(path);
}

// ---- a title's page asks for these (Title.svelte)
export const detailPath = (id: string) => {
  const s = screen.at;
  return `/catalog/items/${encodeURIComponent(id)}?${query({ backdrop_width: px(Math.min(1280, Math.max(s.w, (s.detailArt * 16) / 9))), logo_width: px(320), photo_width: px(s.cast) })}`;
};
export const seasonsPath = (id: string) => `/catalog/series/${encodeURIComponent(id)}/seasons?include_artwork=false`;
export const episodesPath = (id: string, season: number) =>
  `/catalog/series/${encodeURIComponent(id)}/seasons/${season}/episodes?still_width=${px(screen.at.wide)}`;

/** The title a card opens: an episode's or a season's series, else the item itself. */
export const titleOf = (i: Item) => (i.type === 'episode' || i.type === 'season' ? i.series_id : undefined) ?? i.content_id;

/** Starts what the title page of `i` will ask for: its details, and for a series its seasons and, when the card says
 * which, that season's episodes. */
export function aheadTitle(i: Item) {
  const id = titleOf(i);
  early(detailPath(id));
  if (i.type !== 'series' && !i.series_id) return;
  early(seasonsPath(id));
  if ((i.type === 'episode' || i.type === 'season') && i.season_number !== undefined) early(episodesPath(id, i.season_number));
}

/** For a card: starts its title's requests once a finger rests on it, not when a scroll begins on it. */
export function pressAhead(node: HTMLElement, item: Item) {
  let timer = 0, x = 0, y = 0;
  const stop = () => clearTimeout(timer);
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    x = e.clientX; y = e.clientY;
    stop();
    timer = window.setTimeout(() => aheadTitle(item), 50);
  };
  const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 8) stop(); };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointercancel', stop);
  return {
    update(next: Item) { item = next; },
    destroy() { stop(); node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointercancel', stop); },
  };
}
