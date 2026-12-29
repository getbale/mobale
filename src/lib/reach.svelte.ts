import { answers } from './api.svelte.ts';
import { Watch } from './watch.ts';

/** Whether the signed-in server can be reached. */
class Reach {
  /** It doesn't answer (spec ui-components B.3 item 8, the offline pill). */
  away = $state(false);
  /** Rises when it answers after it didn't, or after Mobale was off the screen: what failed to load is read again. */
  back = $state(0);
  #here = false;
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
}
export const reach = new Reach();
