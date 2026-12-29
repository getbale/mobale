// Whether the server answers, found out as Silo's apps do (ServerReachabilityMonitor): while Mobale is on screen the server
// is asked every 20 s, and every 8 s once it didn't answer. What was asked before Mobale left the screen counts for nothing.

/** How long until it is asked again, in ms. */
export const WAITS = { answers: 20_000, silent: 8_000 };
/** The first waits after the phone's connection changed: the first question may come before it works. */
const SOON = [1_000, 2_000, 4_000];

export class Watch {
  #ask: () => Promise<boolean>;
  #told: (answers: boolean | null) => void;
  /** One stay on screen; null while off it. */
  #stay: object | null = null;
  #asking: Promise<boolean> | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #soon: number[] = [];

  /** `ask`: whether the server answers. `told`: hears that each time, and null (nobody knows) once Mobale leaves the screen. */
  constructor(ask: () => Promise<boolean>, told: (answers: boolean | null) => void) { this.#ask = ask; this.#told = told; }

  start() {
    if (this.#stay) return;
    this.#stay = {};
    void this.look();
  }
  stop() {
    this.#stay = this.#asking = null;
    clearTimeout(this.#timer);
    this.#soon = [];
    this.#told(null);
  }
  /** The phone's connection changed: the question on its way counts for nothing, and the server is asked again. */
  anew() {
    if (!this.#stay) return;
    this.#stay = {};
    this.#asking = null;
    this.#soon = [...SOON];
    void this.look();
  }
  /** Asks now, and says whether the server answers. One question at a time: with one on its way, that one's answer. */
  look(): Promise<boolean> {
    const stay = this.#stay;
    if (!stay) return Promise.resolve(true);
    return (this.#asking ??= (async () => {
      clearTimeout(this.#timer);
      const answers = await this.#ask();
      if (this.#stay !== stay) return true;
      this.#asking = null;
      this.#told(answers);
      if (answers) this.#soon = [];
      this.#timer = setTimeout(() => void this.look(), answers ? WAITS.answers : this.#soon.shift() ?? WAITS.silent);
      return answers;
    })());
  }
}
