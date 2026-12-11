import type { IconName } from './icons.ts';
import { api, explain } from './api.svelte.ts';
import type { Item, UserState } from './types.ts';

// ---- pages. Landing pages and the pages under the current one stay in place, hidden, so Back finds them as they were.
export const LANDINGS = ['home', 'library', 'foryou', 'calendar'] as const;
export type Landing = (typeof LANDINGS)[number];
export interface Route { name: Landing | 'title' | 'section' | 'search'; id: string; season?: number; episode?: number; title?: string }
export interface Page { key: string; route: Route; depth: number; landing: boolean }

function parse(): Route {
  const [path = '', q = ''] = location.hash.slice(2).split('?');
  const [name = '', id = ''] = path.split('/');
  const p = new URLSearchParams(q);
  if ((name === 'title' || name === 'section') && id)
    return { name, id: decodeURIComponent(id), season: p.has('s') ? Number(p.get('s')) : undefined, episode: p.has('e') ? Number(p.get('e')) : undefined, title: p.get('t') ?? undefined };
  if (name === 'search') return { name, id: '' };
  return { name: (LANDINGS as readonly string[]).includes(name) ? (name as Landing) : 'home', id: '' };
}

export interface Row { icon?: IconName; label: string; run: () => void }
export interface Sheet { title: string; text?: string; rows: Row[] }

class Ui {
  pages = $state.raw<Page[]>([]);
  current = $state('');
  sheet = $state.raw<Sheet | null>(null);
  toast = $state('');
  /** Rises when the current tab is tapped again. */
  toTop = $state(0);
  get page() { return this.pages.find((p) => p.key === this.current); }

  #depth = 0;
  #closed: (() => void) | null = null;
  #toastTimer = 0;

  start() {
    this.#depth = history.state?.d ?? 0;
    history.replaceState({ d: this.#depth }, '');
    addEventListener('popstate', (e) => {
      if (this.sheet) {
        this.sheet = null;
        const done = this.#closed;
        this.#closed = null;
        done?.();
        return;
      }
      this.#depth = e.state?.d ?? 0;
      this.#sync();
    });
    this.#sync();
  }
  reset() { this.pages = []; this.sheet = null; this.#depth = 0; history.replaceState({ d: 0 }, '', '#/home'); this.#sync(); }

  #sync() {
    const route = parse();
    const landing = (LANDINGS as readonly string[]).includes(route.name);
    const key = landing ? route.name : `${this.#depth}:${location.hash}`;
    const kept = this.pages.filter((p) => p.landing || p.depth < this.#depth || p.key === key);
    this.pages = kept.some((p) => p.key === key) ? kept : [...kept, { key, route, depth: this.#depth, landing }];
    this.current = key;
  }
  go(hash: string) {
    this.#depth++;
    history.pushState({ d: this.#depth }, '', hash);
    this.#sync();
  }
  tab(name: Landing) {
    const at = this.page;
    if (at?.route.name === name) { this.toTop++; return; }
    if (at?.route.name === 'home') return this.go(`#/${name}`);
    if (name === 'home' && this.#depth > 0) return history.back();
    history.replaceState({ d: this.#depth }, '', `#/${name}`);
    this.#sync();
  }
  back() {
    if (this.#depth > 0) history.back();
    else { history.replaceState({ d: 0 }, '', '#/home'); this.#sync(); }
  }
  /** The phone's Back closes a sheet, so an open one is a step in the history. */
  open(sheet: Sheet) {
    if (!this.sheet) history.pushState({ d: this.#depth }, '');
    this.sheet = sheet;
  }
  close() {
    return new Promise<void>((done) => {
      if (!this.sheet) return done();
      this.#closed = done;
      history.back();
    });
  }
  say(text: string) {
    this.toast = text;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = window.setTimeout(() => (this.toast = ''), 2200);
  }
}
export const ui = new Ui();

// ---- titles
export const openTitle = (i: Item) => {
  const series = i.type === 'episode' || i.type === 'season' ? i.series_id : undefined;
  const id = encodeURIComponent(series ?? i.content_id);
  const at = series && i.season_number !== undefined ? `?s=${i.season_number}${i.episode_number ? `&e=${i.episode_number}` : ''}` : '';
  ui.go(`#/title/${id}${at}`);
};
export const noPlayback = () => ui.say('Playback isn’t ready yet');

// ---- favorite, watchlist, watched: what was changed here wins over what a page loaded earlier
const PATH = { is_favorite: '/favorites/', in_watchlist: '/watchlist/', played: '/watched/' };
export type Mark = keyof typeof PATH;
class Marks {
  #changed = $state<Record<string, UserState>>({});
  get(i: { content_id: string; user_state?: UserState }, k: Mark) {
    return this.#changed[i.content_id]?.[k] ?? i.user_state?.[k] ?? false;
  }
  async toggle(i: { content_id: string; user_state?: UserState }, k: Mark) {
    const on = !this.get(i, k);
    const set = (v: boolean) => (this.#changed[i.content_id] = { ...this.#changed[i.content_id], [k]: v });
    set(on);
    try {
      await api(PATH[k] + encodeURIComponent(i.content_id), { method: on ? (k === 'played' ? 'POST' : 'PUT') : 'DELETE' });
    } catch (e) {
      set(!on);
      ui.say(explain(e));
    }
  }
  clear() { this.#changed = {}; }
}
export const marks = new Marks();

// ---- press and hold
export function hold(node: HTMLElement, run: (() => void) | undefined) {
  let timer = 0, x = 0, y = 0, held = false;
  const stop = () => clearTimeout(timer);
  const down = (e: PointerEvent) => {
    held = false;
    if (!run || e.button !== 0) return;
    x = e.clientX; y = e.clientY;
    timer = window.setTimeout(() => { held = true; run?.(); }, 450);
  };
  const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 8) stop(); };
  const menu = (e: Event) => e.preventDefault();
  // The tap that ends a hold lands on whatever is there by then, such as the sheet.
  const click = (e: Event) => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } };
  const up = () => { stop(); if (held) setTimeout(() => (held = false), 50); };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('contextmenu', menu);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', stop);
  addEventListener('click', click, true);
  return {
    update(next: (() => void) | undefined) { run = next; },
    destroy() {
      stop();
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', stop);
      removeEventListener('click', click, true);
    },
  };
}
export function cardMenu(i: Item) {
  const rows: Row[] = [
    { icon: 'play', label: i.position_seconds ? 'Resume' : 'Play', run: noPlayback },
    { icon: 'info', label: i.type === 'movie' ? 'Go to movie' : 'Go to series', run: () => openTitle(i) },
  ];
  if (i.type !== 'episode') {
    const listed = marks.get(i, 'in_watchlist');
    rows.push({ icon: listed ? 'check' : 'plus', label: listed ? 'Remove from watchlist' : 'Add to watchlist', run: () => marks.toggle(i, 'in_watchlist') });
  }
  const seen = marks.get(i, 'played');
  rows.push({ icon: 'eye', label: seen ? 'Mark as unwatched' : 'Mark as watched', run: () => marks.toggle(i, 'played') });
  ui.open({ title: i.series_title ?? i.title, rows });
}
