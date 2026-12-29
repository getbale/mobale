import type { IconName } from './icons.ts';
import { aheadTitle, titleOf } from './ahead.ts';
import { api, explain, query } from './api.svelte.ts';
import { screen } from './screen.svelte.ts';
import type { RequestCard } from './requests.ts';
import type { Item, UserState } from './types.ts';
import type { Pick } from './versions.ts';

// ---- pages. Landing pages and the pages under the current one stay in place, hidden, so Back finds them as they were.
export const LANDINGS = ['home', 'library', 'foryou', 'calendar'] as const;
export type Landing = (typeof LANDINGS)[number];
export interface Route {
  name: Landing | 'title' | 'person' | 'section' | 'collection' | 'history' | 'requests' | 'request' | 'search' | 'settings' | 'licences' | 'privacy'; /** Of a title to request: "movie/123". */ id: string;
  season?: number; episode?: number; title?: string;
  /** The library a title was picked from (spec PM-Home-5), or a collection's or a Home row's. */ library?: string; /** A profile's own collection. */ user?: boolean;
}
export interface Page { key: string; route: Route; depth: number; landing: boolean }

function parse(): Route {
  const [path = '', q = ''] = location.hash.slice(2).split('?');
  const [name = '', id = '', tmdb = ''] = path.split('/');
  const p = new URLSearchParams(q);
  if ((name === 'title' || name === 'person' || name === 'section') && id)
    return { name, id: decodeURIComponent(id), season: p.has('s') ? Number(p.get('s')) : undefined, episode: p.has('e') ? Number(p.get('e')) : undefined, title: p.get('t') ?? undefined, library: p.get('l') ?? undefined };
  if (name === 'collection' && id)
    return { name, id: decodeURIComponent(id), title: p.get('t') ?? undefined, library: p.get('l') ?? undefined, user: p.get('u') === '1' };
  if (name === 'request' && (id === 'movie' || id === 'series') && /^\d+$/.test(tmdb)) return { name, id: `${id}/${tmdb}` };
  if (name === 'history' || name === 'requests' || name === 'search' || name === 'settings' || name === 'licences' || name === 'privacy') return { name, id: '' };
  return { name: (LANDINGS as readonly string[]).includes(name) ? (name as Landing) : 'home', id: '' };
}

/** `value`: the current choice, shown at the end with ›. `on`: a choice in a list of them (two lines with `note`; ✓ when on). */
export interface Row { icon?: IconName; label: string; run: () => void; value?: string; note?: string; on?: boolean }
export interface Sheet { title: string; text?: string; rows: Row[]; /** A last line, in caption size. */ hint?: string; /** Drawn instead of the title. */ body?: import('svelte').Snippet }

/** A short message that needs no answer (spec ui-components B.3 item 6). `done`: a check, else an i. */
export interface Toast { text: string; sub?: string; done?: boolean }

/** What the player opens with; it asks the server for the rest. */
export interface Play { id: string; title: string; logo?: string; backdrop?: string; fromStart?: boolean; /** Edition and version chosen on the page. */ pick?: Pick; /** The library it was picked from. */ library?: string }

class Ui {
  pages = $state.raw<Page[]>([]);
  current = $state('');
  sheet = $state.raw<Sheet | null>(null);
  /** The last one stays while it fades out. */
  toast = $state.raw<Toast>({ text: '' });
  toasting = $state(false);
  player = $state.raw<Play | null>(null);
  /** Rises when something has been played, so pages can show the new progress. */
  played = $state(0);
  /** Rises when a title's page or the player opens, so a page can tell what it comes back from. */
  opened = $state(0);
  /** Back, inside the player: true when there was something of its own to close. */
  inPlayer: (() => boolean) | null = null;
  /** Rises when the current tab is tapped again. */
  toTop = $state(0);
  get page() { return this.pages.find((p) => p.key === this.current); }

  #depth = 0;
  #closed: (() => void) | null = null;
  #toastTimer = 0;

  start() {
    this.#depth = history.state?.d ?? 0;
    // Reloaded inside the player: its step is gone.
    if (history.state?.player) history.back();
    else history.replaceState({ ...history.state, d: this.#depth }, '');
    addEventListener('popstate', (e) => {
      if (this.sheet) {
        this.sheet = null;
        const done = this.#closed;
        this.#closed = null;
        done?.();
        return;
      }
      if (this.player) {
        if (this.inPlayer?.()) history.pushState({ d: this.#depth, player: true }, '');
        else { this.player = null; screen.held = false; }
        return;
      }
      this.#depth = e.state?.d ?? 0;
      this.#sync();
    });
    this.#sync();
    document.addEventListener('fullscreenchange', upright);
    addEventListener('resize', upright);
    upright();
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
  go(hash: string, similar = false) {
    this.#depth++;
    history.pushState({ d: this.#depth, similar }, '', hash);
    this.#sync();
  }
  /** A title chosen in More Like This: a chain of them adds one page (spec PM-Movie-4). The first opens on top; one chosen
   * on a page opened that way takes its place, and choosing the title the chain started on goes back to it. */
  goSimilar(id: string, hash: string) {
    if (!history.state?.similar) return this.go(hash, true);
    if (this.pages.some((p) => p.depth === this.#depth - 1 && p.route.name === 'title' && p.route.id === id)) return this.back();
    history.replaceState({ d: this.#depth, similar: true }, '', hash);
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
  /** Opens the player. Full screen and turning need the tap itself, so they start here. */
  play(what: Play) {
    if (this.player) return;
    screen.held = true;
    this.opened++;
    this.player = what;
    history.pushState({ d: this.#depth, player: true }, '');
    if (matchMedia('(pointer: coarse)').matches) void turnTo('landscape');
  }
  endPlay() {
    this.inPlayer = null;
    if (this.player) history.back();
  }
  say(text: string, { sub, done }: Omit<Toast, 'text'> = {}) {
    this.toast = { text, sub, done };
    this.toasting = true;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = window.setTimeout(() => (this.toasting = false), 4000); // TM-17
  }
}
export const ui = new Ui();

/** Full screen, held sideways or upright. An iPhone allows neither to a page; the player then fills the page as it is. */
export async function turnTo(way: 'landscape' | 'portrait'): Promise<boolean> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch { /* an installed app can still turn */ }
  let turned = false;
  try {
    if (ui.player) await (window.screen.orientation as any).lock(way);
    turned = true;
  } catch { /* as it is held */ }
  // Closed before the browser had answered.
  if (!ui.player) {
    try { window.screen.orientation.unlock(); if (document.fullscreenElement) await document.exitFullscreen(); await upright(); } catch { /* neither was on */ }
  }
  return turned;
}

/** Installed, Android lets a page hold the phone's menus upright. Leaving full screen ends that, so it is asked for again. */
export async function upright() {
  if (ui.player || document.fullscreenElement || !matchMedia('(display-mode: standalone)').matches) return;
  try {
    if (Math.min(window.screen.width, window.screen.height) < 600) await (window.screen.orientation as any).lock('portrait');
    else window.screen.orientation.unlock();
  } catch { /* a message asks for it instead */ }
}

// ---- titles
/** `library`: the one whose page or row the card is in. `similar`: the card is in a title's More Like This. */
export interface Place { library?: string; similar?: boolean }
export const openTitle = (i: Item, { library, similar }: Place = {}) => {
  aheadTitle(i, library); // asked at once and side by side, while the page opens
  const series = i.type === 'episode' || i.type === 'season' ? i.series_id : undefined;
  const at = query({ ...(series && i.season_number !== undefined ? { s: i.season_number, e: i.episode_number || undefined } : {}), l: library });
  const hash = `#/title/${encodeURIComponent(titleOf(i))}${at && `?${at}`}`;
  ui.opened++;
  if (similar) ui.goSimilar(titleOf(i), hash); else ui.go(hash);
};
/** Opens the page of a title that was found by its request, in the library now. */
export const openLanded = (t: { library: string; media_type: string; title: string }) => openTitle({ content_id: t.library, type: t.media_type, title: t.title });
/** A card of a title that can be requested: its own page once it is in the library, else its request page. */
export const openRequestable = ({ library, media_type, title, at }: RequestCard) =>
  library ? openLanded({ library, media_type, title }) : ui.go(`#/request/${at}`);
export const openPerson = (id: string) => ui.go(`#/person/${encodeURIComponent(id)}`);
/** Plays a title: a series plays where it was left, unless one episode is named. */
export const play = (i: Item, { episode, fromStart = false, pick, library }: { episode?: string; fromStart?: boolean; pick?: Pick; library?: string } = {}) => ui.play({
  id: episode ?? i.play_content_id ?? i.content_id, title: i.series_title ?? i.title, logo: i.logo_url,
  backdrop: i.backdrop_url ?? i.series_backdrop_url ?? i.poster_url, fromStart, pick, library,
});

// ---- favorite, watchlist, watched: what was changed here wins over what a page loaded earlier
const PATH = { is_favorite: '/favorites/', in_watchlist: '/watchlist/', played: '/watched/' };
export type Mark = keyof typeof PATH;
class Marks {
  #mine = $state<Record<string, UserState>>({});
  /** Rises when the server has taken a change, so lists and rows can be read again. */
  changed = $state(0);
  get(i: { content_id: string; user_state?: UserState }, k: Mark) {
    return this.#mine[i.content_id]?.[k] ?? i.user_state?.[k] ?? false;
  }
  /** `fail`: where the message goes when the server refuses it; the mark is then back as it was. */
  async toggle(i: { content_id: string; user_state?: UserState }, k: Mark, fail = (text: string) => ui.say(text)) {
    const on = !this.get(i, k);
    const set = (v: boolean) => (this.#mine[i.content_id] = { ...this.#mine[i.content_id], [k]: v });
    set(on);
    try {
      await api(PATH[k] + encodeURIComponent(i.content_id), { method: on ? (k === 'played' ? 'POST' : 'PUT') : 'DELETE' });
      this.changed++;
    } catch (e) {
      set(!on);
      fail(explain(e));
    }
  }
  clear() { this.#mine = {}; }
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
/** The watchlist row. The watchlist is kept at the title level, as on Silo's web app: an episode offers no Add, only
 *  Remove when another app already put it on the list (owner 2026-12-16; web MediaItemMenu canAddToPersonalLists). */
export function watchlistRow(listed: boolean, run: () => void): Row {
  return { icon: listed ? 'check' : 'plus', label: listed ? 'Remove from watchlist' : 'Add to watchlist', run };
}
/** The row that takes a card out of Home's progress rows, as Silo's apps and Bale do (HomeDismissal.kt): an episode takes
 * its whole show along, until it is watched again. `gone`: the server has taken it. */
export function removeRow(i: Item, gone: () => void): Row | undefined {
  const [surface, label, body] = i.progress_updated_at ? ['continue_watching', 'Remove from Continue Watching', { progress_updated_at: i.progress_updated_at }] as const
    : i.series_id ? ['next_up', 'Remove from Next Up', { series_id: i.series_id }] as const : [];
  if (!surface) return;
  return { icon: 'x', label, run: () => void api(`/home/dismissals/${surface}/${encodeURIComponent(i.content_id)}`, { method: 'PUT', body })
    .then(() => { gone(); marks.changed++; }, () => ui.say('Couldn’t remove that. Try again.')) };
}
export function cardMenu(i: Item, place: Place = {}, remove?: Row) {
  const open = () => openTitle(i, place), { library } = place;
  const rows: Row[] = [
    { icon: 'play', label: i.position_seconds ? 'Resume' : 'Play', run: () => ((i.type === 'series' || i.type === 'season') && !i.play_content_id ? open() : play(i, { library })) },
    ...(i.position_seconds ? [{ icon: 'restart' as const, label: 'Play from the start', run: () => play(i, { fromStart: true, library }) }] : []),
    { icon: 'info', label: i.type === 'movie' ? 'Go to movie' : 'Go to series', run: open },
  ];
  const listed = marks.get(i, 'in_watchlist');
  if (listed || i.type !== 'episode') rows.push(watchlistRow(listed, () => marks.toggle(i, 'in_watchlist')));
  const seen = marks.get(i, 'played');
  rows.push({ icon: 'eye', label: seen ? 'Mark as unwatched' : 'Mark as watched', run: () => marks.toggle(i, 'played') });
  if (remove) rows.push(remove);
  // An episode's menu is headed by the episode, as on its series page, so its rows plainly act on the episode (owner
  // 2026-12-16).
  const episode = i.type === 'episode' ? (i.episode_number != null ? `${i.episode_number}. ${i.title}` : i.title) : null;
  ui.open({ title: episode ?? i.series_title ?? i.title, rows });
}
