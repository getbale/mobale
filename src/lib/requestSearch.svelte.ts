// What the server's request search finds for a text: movies and series the library may not have, a page at a time (spec
// behavior-spec PM-Search-3).
import { api, passing, query } from './api.svelte.ts';
import { reach } from './reach.svelte.ts';
import { requests } from './requestCalls.svelte.ts';
import { searchCards } from './requests.ts';
import type { FoundPage, MediaRequest, Requestable } from './types.ts';

export class RequestSearch {
  #found = $state.raw<Requestable[]>([]);
  /** This profile's requests as known when the search answered: a list read later is newer than the answer. */
  #known = $state.raw<MediaRequest[]>([]);
  /** The first page is on its way. */
  reading = $state(false);
  /** Why the first page didn't come. */
  failed = $state.raw<unknown>(null);
  more = $state(false);
  cards = $derived(searchCards(this.#found, requests.own === this.#known ? [] : requests.own));

  #asked = { q: '', media_type: '' };
  #page = 0;
  #busy = false;
  #stop = new AbortController();

  /** Finds titles for `q`, of one kind or of `all`; nothing for an empty one. */
  ask(q: string, media_type: string) {
    this.#stop.abort();
    this.#stop = new AbortController();
    this.#asked = { q, media_type };
    this.#found = [];
    this.#page = 0;
    this.#busy = this.more = false;
    this.failed = null;
    this.reading = !!q;
    if (q) void this.next();
  }
  again = () => this.ask(this.#asked.q, this.#asked.media_type);
  /** The next page. One that doesn't come is asked for when the list's end comes into view again. */
  async next() {
    if (this.#busy) return;
    this.#busy = true;
    const stop = this.#stop, page = this.#page + 1;
    try {
      const r = await api<FoundPage>(`/requests/search?${query({ ...this.#asked, page })}`, { signal: stop.signal });
      if (stop !== this.#stop) return;
      if (page === 1) this.#known = requests.own;
      this.#page = page;
      this.#found = [...this.#found, ...r.results];
      this.more = page < r.total_pages;
    } catch (e) {
      if (stop !== this.#stop) return;
      if (page === 1) this.failed = e;
      else if (passing(e)) void reach.look(); // is the server away?
    }
    if (stop === this.#stop) this.#busy = this.reading = false;
  }
}
