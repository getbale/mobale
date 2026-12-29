import { answers } from './api.svelte.ts';
import { Watch } from './watch.ts';

/** Whether the signed-in server is out of reach (spec ui-components B.3 item 8, the offline pill). */
class Reach {
  away = $state(false);
  #watch = new Watch(answers, (away) => { this.away = away; });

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
