import { untrack } from 'svelte';
import { answers, offline, passing } from './api.svelte.ts';
import { Watch } from './watch.ts';

/** Whether the signed-in server can be reached. */
class Reach {
  /** It doesn't answer (spec ui-components B.3 item 8, the offline pill). */
  away = $state(false);
  /** Rises when it answers after it didn't, or after Mobale was off the screen: what failed to load is read again. */
  back = $state(0);
  #here = false;
  #short = 0; // when a gap that was over before anybody noticed last counted
  #watch = new Watch(answers, (answers) => {
    this.away = answers === false;
    if (answers && !this.#here) this.back++;
    this.#here = !!answers;
  });

  /** Watches the server while Mobale is on screen, until the function it gives is called. */
  start() {
    const seen = () => { if (document.hidden) this.#watch.stop(); else this.#watch.start(); };
    const now = () => this.#watch.anew(); // the phone lost its connection, or has one again
    document.addEventListener('visibilitychange', seen);
    addEventListener('online', now);
    addEventListener('offline', now);
    seen();
    return () => {
      document.removeEventListener('visibilitychange', seen);
      removeEventListener('online', now);
      removeEventListener('offline', now);
      this.#watch.stop();
    };
  }
  /** Asks now; true when it answers. */
  look() { return this.#watch.look(); }
  /** A load failed: the server is asked at once whether it is there. When it is after all, a load that got no answer counts
   * that as its return, at most once a minute (spec behavior-spec ST-2). */
  async missed(why: unknown) {
    if (!passing(why)) return;
    const here = this.#here;
    if (!(await this.look()) || !here || !this.#here || !offline(why) || Date.now() - this.#short < 60_000) return;
    this.#short = Date.now();
    this.back++;
  }
}
export const reach = new Reach();

/** Runs `then` each time the server is back, as long as the component that calls this is there. */
export function whenBack(then: () => void) {
  let seen = reach.back;
  $effect(() => {
    if (reach.back === seen) return;
    seen = reach.back;
    untrack(then);
  });
}
/** For the parts a page goes without when they can't be read: what this gives takes a part's name, how to read it and why
 * it failed, and reads it again once the server is back, when the failure can pass. `clear()`: the page reads them all anew. */
export function parts() {
  const lacking = new Map<string, () => unknown>();
  whenBack(() => {
    const all = [...lacking.values()];
    lacking.clear();
    for (const read of all) void read();
  });
  const lacks = (name: string, read: () => unknown, why: unknown) => {
    if (!passing(why)) return;
    lacking.set(name, read);
    void reach.missed(why);
  };
  return Object.assign(lacks, { clear: () => lacking.clear() });
}
