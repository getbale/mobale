// What the server says of requests, and the changes this profile makes to its own. A change is sent once: an answer that
// never came may still have done its work, so for a minute it stands as not confirmed (Silo's RequestMutations.kt).
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { api, ApiError, explain, query } from './api.svelte.ts';
import { ownRequest, titleKey } from './requests.ts';
import type { Discovery, MediaRequest, RequestDetail, RequestsStatus, RequestState } from './types.ts';

/** How a change ended, and what there is to say of it. */
export interface End { done: boolean; message?: string }
const HOLD = 60_000;
/** How long the server's word on what a profile may do counts. */
const FRESH = 300_000;

/** The server may have made a change that ended in `e`: no answer came, or something on the way gave up waiting. */
const maybe = (e: unknown) => !(e instanceof ApiError) || (e.status === 0 ? navigator.onLine : e.status < 400 || (e.status >= 502 && e.status <= 504 && !e.kind));
function refusal(e: unknown, own: string): string {
  if (!(e instanceof ApiError)) return own;
  if (e.kind === 'validation_failed') return 'That request couldn’t be submitted';
  if (e.kind.startsWith('capability_')) return 'Requests are turned off';
  return e.said || e.status === 0 ? explain(e) : own;
}

class Requests {
  /** What this profile may do; nothing until the server has said so. */
  may = $state.raw({ request: false, follow: false, remove: false });
  /** Its own requests, as last read or answered. */
  own = $state.raw<MediaRequest[]>([]);
  /** Changes on their way: a title's key, or a request's id. */
  busy = new SvelteSet<string>();
  /** Requests nobody confirmed, by the title's key; cancellations, by the request's id, with its `updated_at` then. */
  #unsure = new SvelteMap<string, string | undefined>();
  #person = 0;
  #changes = 0;
  #looked = 0;

  /** Another profile's: nothing of it stays, and answers still coming are left alone. */
  clear() {
    this.#person++;
    this.#looked = 0;
    this.may = { request: false, follow: false, remove: false };
    this.own = [];
    this.busy.clear();
    this.#unsure.clear();
  }
  /** Asks what this profile may do, when that isn't known or is some minutes old. */
  async look() {
    if (Date.now() - this.#looked < FRESH) return;
    this.#looked = Date.now();
    const person = this.#person;
    try {
      const s = await api<RequestsStatus>('/requests/status');
      const request = !!s.requests_enabled && !!s.allowed && s.state === 'available';
      if (person === this.#person) this.may = { request, follow: request && !!s.follow_supported, remove: request && !!s.remove_failed_supported };
    } catch { if (person === this.#person) this.#looked = 0; }
  }
  async readOwn() {
    const person = this.#person, changes = this.#changes, list: MediaRequest[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 40; page++) {
      const r = await api<{ items: MediaRequest[]; page: { has_more: boolean; next_cursor?: string } }>(`/requests/mine?${query({ limit: 50, cursor })}`);
      list.push(...r.items);
      if (!r.page.has_more || !r.page.next_cursor || r.page.next_cursor === cursor) break;
      cursor = r.page.next_cursor;
    }
    // A change confirmed meanwhile may be missing in it.
    if (person === this.#person && changes === this.#changes) this.own = list;
  }
  discover = () => api<Discovery>('/requests/discover');
  title = (key: string) => api<RequestDetail>(`/requests/detail/${key}`);

  /** This title's request was sent and nobody confirmed it. */
  unsure = (key: string) => this.#unsure.has(key);
  /** The same for the cancellation of `r`, until `r` changes. */
  cancelUnsure = (r?: MediaRequest) => !!r && this.#unsure.has(r.id) && this.#unsure.get(r.id) === r.updated_at;
  #hold(key: string, mark?: string) {
    const person = this.#person;
    this.#unsure.set(key, mark);
    setTimeout(() => { if (person === this.#person) this.#unsure.delete(key); }, HOLD);
  }
  #keep(r: MediaRequest) {
    this.#changes++;
    this.own = [...this.own.filter((x) => x.id !== r.id), r];
  }
  /** One change at a time for each `key`; `fail` says how one that went wrong ended. Undefined: another profile came. */
  async #change(key: string, run: () => Promise<End>, fail: (e: unknown) => End): Promise<End | undefined> {
    if (this.busy.has(key)) return;
    const person = this.#person;
    this.busy.add(key);
    try {
      const end = await run();
      if (person === this.#person) return end;
    } catch (e) {
      if (person === this.#person) return fail(e);
    } finally { if (person === this.#person) this.busy.delete(key); }
  }

  request(d: RequestDetail) {
    const key = titleKey(d), person = this.#person;
    const { media_type, tmdb_id, title, year, overview, poster_path, backdrop_path, imdb_id, tvdb_id } = d;
    return this.#change(key, async () => {
      const r = await api<MediaRequest | null>('/requests', { method: 'POST', body: { media_type, tmdb_id, title, year, overview, poster_path, backdrop_path, imdb_id, tvdb_id } });
      if (!r?.id) throw new Error('No request in the answer');
      if (person === this.#person) this.#keep(r);
      return { done: true };
    }, (e) => {
      if (!maybe(e)) return { done: false, message: refusal(e, 'The request couldn’t be sent') };
      this.#hold(key);
      return { done: false, message: 'We couldn’t confirm the request. Check your requests before trying again.' };
    });
  }
  cancel(r: MediaRequest) {
    const person = this.#person;
    return this.#change(r.id, async () => {
      const now = await api<MediaRequest | null>(`/requests/${encodeURIComponent(r.id)}/cancel`, { method: 'POST', body: {} });
      if (!now?.id) throw new Error('No request in the answer');
      if (person === this.#person) this.#keep(now);
      return { done: true };
    }, (e) => {
      if (!maybe(e)) return { done: false, message: refusal(e, 'Couldn’t cancel the request') };
      this.#hold(r.id, r.updated_at);
      return { done: false, message: 'We couldn’t confirm the cancellation. Check your requests in a minute.' };
    });
  }
  /** Takes a failed request off the list. */
  remove(r: MediaRequest) {
    const gone = () => { this.#changes++; this.own = this.own.filter((x) => x.id !== r.id); };
    return this.#change(r.id, async () => {
      await api(`/requests/${encodeURIComponent(r.id)}`, { method: 'DELETE' });
      gone();
      return { done: true, message: 'Request removed' };
    }, (e) => {
      // Another device had removed it.
      if (e instanceof ApiError && e.status === 404) { gone(); return { done: true }; }
      if (e instanceof ApiError && e.status === 409 && e.kind === 'conflict') return { done: false, message: 'This request has changed, so it wasn’t removed.' };
      return { done: false, message: maybe(e) ? 'We couldn’t confirm the removal. Check your requests in a minute.' : refusal(e, 'Couldn’t remove the request') };
    });
  }
  /** Asks to be told when a title someone else requested is there, or no longer. `now`: how the title stands after it. */
  async follow(d: RequestDetail, on: boolean, now: (state: RequestState) => void) {
    const key = titleKey(d);
    return this.#change(key, async () => {
      const state = await api<RequestState | null>(`/requests/follows/${key}`, { method: on ? 'PUT' : 'DELETE' });
      now(on ? { ...d.request, ...state, following: state?.following ?? true } : { ...d.request, following: false });
      return { done: true, message: on ? 'We’ll let you know when it’s available' : 'Notification turned off' };
    }, (e) => ({ done: false, message: refusal(e, 'Couldn’t change the notification') }));
  }
  /** The profile's own request for a title. */
  for = (key: string) => ownRequest(this.own, key);
}
export const requests = new Requests();
