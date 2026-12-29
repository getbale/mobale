// How a request stands, in words, and what the Requests page and a title's request page show of it (spec ui-pages B.2 items
// 11 and 12, behavior-spec PM-Req and PM-ReqList). The rules are Bale's (request_presentation.rs, request_detail.rs,
// request_calls/rows.rs), which follow Silo's own apps.
import { say, today } from './days.ts';
import type { IconName } from './icons.ts';
import { DOT } from './text.ts';
import type { Discovery, MediaRequest, Requestable, RequestDetail, RequestState } from './types.ts';

/** `moving`: approved, and not in the library yet. `gone`: cancelled, or it can't be requested. */
export type Stand = 'pending' | 'moving' | 'landed' | 'declined' | 'failed' | 'gone';
export interface Progress { stand: Stand; label: string; /** Why it ended so, in the server's word. */ reason?: string }

const STATES = new Map<string | undefined, Stand>([
  ['pending', 'pending'], ['approved', 'moving'], ['processing', 'moving'], ['partially_available', 'moving'],
  ['available', 'landed'], ['declined', 'declined'], ['failed', 'failed'], ['cancelled', 'gone'],
]);
const OUTCOMES = new Map<string | undefined, Stand>([['declined', 'declined'], ['failed', 'failed'], ['cancelled', 'gone']]);
const STATUSES = new Map<string | undefined, Stand>([['pending', 'pending'], ['completed', 'landed'], ['failed', 'failed']]);

const REASONS: Record<string, string> = {
  already_requested: 'Already requested', already_available: 'Already in your library',
  quota_exceeded: 'Request limit reached', limit_reached: 'Request limit reached',
  requests_disabled: 'Requests are turned off', blocked: 'You can’t request media right now', requesting_blocked: 'You can’t request media right now',
  validation_failed: 'That request couldn’t be submitted', invalid_state: 'This request can no longer be changed',
  not_found: 'This title is no longer available', request_unconfirmed: 'Not confirmed yet',
};
/** The words for a server's reason. An unknown token has none; other text is somebody's own words. */
export function reasonWords(reason?: string): string {
  const said = reason?.trim() ?? '';
  if (Object.hasOwn(REASONS, said)) return REASONS[said]!;
  return /^[a-z0-9_]*$/.test(said) ? '' : said[0]!.toUpperCase() + said.slice(1);
}

function progress(state?: string, status?: string, outcome?: string, reason?: string): Progress {
  const stand = STATES.get(state) ?? OUTCOMES.get(outcome) ?? STATUSES.get(status) ?? 'moving';
  if (stand === 'pending') return { stand, label: 'Pending' };
  if (stand === 'landed') return { stand, label: 'In your library' };
  if (stand === 'declined') return { stand, label: 'Declined', reason };
  if (stand === 'failed') return { stand, label: 'Failed', reason };
  if (stand === 'gone') return { stand, label: reasonWords(reason) || 'Unavailable' };
  return { stand, label: state === 'partially_available' ? 'Partly in your library' : status === 'completed' ? 'Adding to your library'
    : status === 'downloading' ? 'Downloading' : status === 'approved' || status === 'queued' ? 'Queued for download' : 'On the way' };
}
/** How a request stands. A decision shows why it was made; anything else its last error first. */
export function requestProgress(r: MediaRequest): Progress {
  const decided = ['declined', 'cancelled'].includes(r.state ?? r.outcome ?? '');
  return progress(r.state, r.status, r.outcome, decided ? r.outcome_reason : r.last_error?.trim() || r.outcome_reason);
}
/** How a title stands; null: it can be requested, and nobody has. */
export function titleProgress(availability?: string, request?: RequestState): Progress | null {
  // First: a request for missing seasons outranks the series that is in the library already.
  if (STATES.has(request?.state)) return progress(request?.state, request?.status);
  if (availability === 'available') return progress('available');
  if (request?.status?.trim()) return progress(undefined, request.status);
  return request?.requestable ? null : progress('cancelled', undefined, undefined, request?.reason);
}
const ended = (p: Progress | null) => p?.stand === 'declined' || p?.stand === 'failed';
const inMotion = (p: Progress | null) => p?.stand === 'pending' || p?.stand === 'moving';
/** The status alone, as a card has room for. */
export const shortStatus = (p: Progress) => (p.stand === 'moving' ? 'On the way' : p.label);
/** The status in full, an ended request's with its reason. */
const longStatus = (p: Progress) => (p.stand === 'pending' ? `Requested${DOT}Pending` : [p.label, ended(p) ? reasonWords(p.reason) : ''].filter(Boolean).join(DOT));

/** "1080p downloading · 4K queued" for several qualities, else the quality alone. */
export function qualities(targets: MediaRequest['targets'] = []): string {
  const WORDS: Record<string, string> = { completed: 'done', downloading: 'downloading', approved: 'queued', queued: 'queued', pending: 'pending', failed: 'failed' };
  const named = targets.flatMap((t) => (t.quality?.trim() ? [{ name: t.quality === '2160p' ? '4K' : t.quality, word: WORDS[t.status ?? ''] }] : []));
  const each = targets.length > 1 ? named.filter((t) => t.word).map((t) => `${t.name} ${t.word}`) : [];
  return (each.length ? each : named.map((t) => t.name)).join(DOT);
}
/** The day a request was made: "today", "Dec 14", or with its year when that is another one. */
export function requestDay(r: MediaRequest, now = new Date()): string {
  const at = new Date(r.created_at ?? '');
  if (Number.isNaN(at.getTime())) return '';
  const day = today(at);
  return day === today(now) ? 'today' : say(day, { month: 'short', day: 'numeric', year: at.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
const requestedOn = (r: MediaRequest, now?: Date) => ['Requested', requestDay(r, now)].filter(Boolean).join(' ');
/** The last line of a request's menu: "Requested Dec 14 · Pending · 1080p". */
export const menuLine = (r: MediaRequest, now?: Date) => [requestedOn(r, now), shortStatus(requestProgress(r)), qualities(r.targets)].filter(Boolean).join(DOT);

/** It failed and delivered nothing: the server's rule for taking a request off the list. */
export const removable = (r: MediaRequest) => r.outcome === 'failed' && !r.targets?.some((t) => t.status === 'completed');
export const titleKey = (t: { media_type: string; tmdb_id: number }) => `${t.media_type}/${t.tmdb_id}`;
const video = (t: { media_type: string }) => t.media_type === 'movie' || t.media_type === 'series';
const made = (r: MediaRequest) => Date.parse(r.created_at ?? '') || 0;
/** The profile's own request for a title: the active one, else the newest. */
export const ownRequest = (own: MediaRequest[], key: string): MediaRequest | undefined =>
  own.filter((r) => titleKey(r) === key).sort((a, b) => Number(b.outcome === 'active') - Number(a.outcome === 'active') || made(b) - made(a))[0];

// ---- the Requests page
export interface RequestCard {
  key: string; title: string; at: string; media_type: string; poster?: string; landed: boolean;
  /** The title's page in the library, when it is there. */ library?: string;
  /** On a card of Your requests. */ own?: MediaRequest; status?: Progress;
  /** Found by Search, and this profile's request for it is under way: how it stands. */ asked?: string;
}
export interface RequestRow { key: string; title: string; cards: RequestCard[] }

function card(t: Requestable | MediaRequest, p: Progress | null): RequestCard {
  const landed = p?.stand === 'landed', at = titleKey(t);
  return { key: at, at, title: t.title, media_type: t.media_type, poster: t.poster_path, landed, library: (landed && t.library_content_id?.trim()) || undefined };
}
/** Movies and series, each once. */
function distinct(titles: Requestable[]): Requestable[] {
  const seen = new Set<string>();
  return titles.filter((t) => video(t) && !seen.has(titleKey(t)) && seen.add(titleKey(t)));
}
/** The cards of a row of titles, each title once. */
export const titleCards = (titles: Requestable[] = []): RequestCard[] => distinct(titles).map((t) => card(t, titleProgress(t.availability, t.request)));
/** What the request search found and the library doesn't have (spec ui-pages B.2 item 5). `own`: this profile's requests, when
 *  they were read after the search answered; they say then how a title stands. */
export const searchCards = (found: Requestable[], own: MediaRequest[] = []): RequestCard[] =>
  distinct(found.filter((t) => t.availability !== 'available')).map((t) => {
    const r = ownRequest(own, titleKey(t));
    const p = r ? requestProgress(r) : titleProgress(t.availability, t.request);
    const under = (!!r || !!t.request?.requested_by_viewer) && inMotion(p);
    return { ...card({ ...t, library_content_id: r?.library_content_id ?? t.library_content_id }, p), asked: under ? longStatus(p!) : undefined };
  });
/** Your requests: those in motion, then the ended ones, then those that landed; the newest first in each. */
function ownCards(own: MediaRequest[]): RequestCard[] {
  const PLACE: Partial<Record<Stand, number>> = { pending: 0, moving: 0, declined: 1, failed: 1, landed: 2 };
  return own.filter(video).map((r) => ({ r, p: requestProgress(r) })).filter(({ p }) => p.stand in PLACE)
    .sort((a, b) => PLACE[a.p.stand]! - PLACE[b.p.stand]! || made(b.r) - made(a.r))
    .map(({ r, p }) => ({ ...card(r, p), key: r.id, own: r, status: p }));
}
/** The server's rows in its order. An older server gives no order: its four charts make two rows, movies and series in turn. */
function discoverRows({ items, row_order: order }: Discovery): RequestRow[] {
  const find = (key: string) => items.find((x) => x.key === key);
  if (order?.length)
    return order.filter((x) => !['studios', 'networks', 'genres'].includes(x.type ?? '')).map((x) => find(x.key)).filter((x) => !!x)
      .map((x) => ({ key: x.key, title: x.title, cards: titleCards(x.results) }));
  const both = (key: string, title: string) => {
    const [movies = [], series = []] = [find(`${key}_movies`)?.results, find(`${key}_series`)?.results];
    const turns = Array.from({ length: Math.max(movies.length, series.length) }, (_, k) => [movies[k], series[k]]).flat();
    return { key, title, cards: titleCards(turns.filter((t) => !!t)) };
  };
  return [both('trending', 'Trending now'), both('popular', 'Crowd favorites')];
}
export const requestRows = (own: MediaRequest[], found: Discovery): RequestRow[] =>
  [{ key: 'mine', title: 'Your requests', cards: ownCards(own) }, ...discoverRows(found)].filter((x) => x.cards.length);

// ---- a title's request page
export interface Action { does: 'request' | 'open' | 'cancel' | 'follow' | 'unfollow' | null; icon: IconName; label: string; /** White. */ main?: boolean }
/** What the page knows of its title. */
export interface Asked {
  title: RequestDetail; /** The profile's own request for it. */ own?: MediaRequest; /** The server can tell when a title is there. */ follow: boolean;
  /** The request is on its way to the server. */ sending: boolean; /** Sent, and nobody confirmed it. */ unsure: boolean; /** The same for its cancellation. */ cancelUnsure: boolean;
}
/** `first` and `second`: the two places of the action row. `credit` and `facts`: the details line. */
export interface AskedPage { first: Action; second?: Action; credit: string; facts: string; /** The title's page in the library. */ library?: string }

export function askedPage({ title: d, own: record, follow, sending, unsure, cancelUnsure }: Asked, now?: Date): AskedPage {
  const request = d.request, title = titleProgress(d.availability, request);
  const mine = record ? requestProgress(record) : null;
  // The own request counts while it is active, or while nothing newer stands in its place.
  const active = record?.outcome === 'active';
  const stands = active || (title?.stand !== 'landed' && !(request?.request_id && request.request_id !== record?.id)) ? mine : null;
  const underWay = active && inMotion(mine);
  const over = ended(stands) ? stands : null;
  const others = !request?.requested_by_viewer && request?.reason === 'already_requested';
  const library = (title?.stand === 'landed' && d.library_content_id?.trim()) || undefined;
  const free = !library && !underWay && (!title || (ended(title) && !!request?.requestable));

  const first = (): Action => {
    if (library) return { does: 'open', icon: 'film', label: 'Open in Library', main: true };
    if (sending) return { does: null, icon: 'plus', label: 'Requesting…', main: true };
    if (free && unsure) return { does: null, icon: 'clock', label: 'Not confirmed yet' };
    if (free) return { does: 'request', icon: over ? 'restart' : 'plus', label: over ? 'Request Again' : 'Request', main: true };
    const same = request?.request_id === record?.id;
    const p = (stands && (underWay || over || same) ? stands : title) ?? title;
    return { does: null, icon: p?.stand === 'pending' ? 'clock' : p?.stand === 'moving' ? 'download' : 'info', label: p ? longStatus(p) : 'Unavailable' };
  };
  const second = (): Action | undefined => {
    if (mine?.stand === 'pending' && !cancelUnsure) return { does: 'cancel', icon: 'x', label: 'Cancel request' };
    if (!follow || !others || request?.requestable || !title || title.stand === 'landed' || title.stand === 'gone') return;
    return request?.following ? { does: 'unfollow', icon: 'bell-off', label: 'Stop notifying me' } : { does: 'follow', icon: 'bell', label: 'Notify me when available' };
  };
  const facts = over ? longStatus(over)
    : underWay ? [requestedOn(record!, now), qualities(record!.targets)].filter(Boolean).join(DOT)
    : ended(title) ? longStatus(title!)
    : inMotion(title) && others ? 'Requested by another member' : '';
  const credit = d.director?.trim() ? `Directed by ${d.director}` : d.creators?.length ? `Created by ${d.creators.slice(0, 2).join(', ')}` : '';
  return { first: first(), second: second(), credit, facts, library };
}
