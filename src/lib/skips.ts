// The player's skip button: Skip intro, Skip recap, Skip credits, and Watch intro after an intro that was skipped by
// itself (spec behavior-spec PL-12). One at a time, each for 10 s of playing. After Silo's Android app
// (IntroAutoSkipController.kt) and Bale (skip_markers.rs).
import type { Marker } from './types.ts';

export type IntroMode = 'Never' | 'Ask' | 'Always';
export const OFFER_MS = 10_000;

/** What the player knows at one beat. */
export interface Now {
  t: number; marks: Marker[]; /** Skip intros. */ intros: IntroMode; /** Skip credits: by itself. */ credits: boolean;
  /** The next episode's card is in the button's place. */ covered: boolean;
  /** The picture moves: a pause, a wait or a jump holds the time, and none of them begins an offer. */ playing: boolean;
  /** The controls show, and nothing covers them. */ up: boolean;
  /** Milliseconds. */ at: number;
}
/** `run` is new with every offer; `timed` is false once its time has run out and it is back with the controls. */
export interface SkipButton { label: string; undo: boolean; timed: boolean; moving: boolean; run: number }

interface Offer { key: string; mark: Marker; undo: boolean; left: number }
const keyOf = (m: Marker) => `${m.kind} ${m.start_seconds} ${m.end_seconds}`;
const inside = (m: Marker, t: number) => t >= m.start_seconds && t < m.end_seconds;

/** One kind of offer: the intro's, or the recap's and credits'. */
class Prompt {
  offer: Offer | null = null;
  /** The part whose time ran out while it still plays: only with the controls, and offered anew on coming back to it. */
  spent: Offer | null = null;
  run = 0;
  #decided = new Set<string>();
  #mode: IntroMode | null = null;

  /** Where to go when a part was just skipped by itself, else null. */
  update(mark: Marker | null, mode: IntroMode, silent: boolean, playing: boolean, ms: number): number | null {
    if (mode !== this.#mode) { this.#mode = mode; this.#clear(); }
    // Watch intro stays for its time, though the skip itself has left the intro; another intro takes it down.
    if (this.offer?.undo && (!mark || keyOf(mark) === this.offer.key)) { this.#count(playing, ms); return null; }
    const key = mark && keyOf(mark);
    if (this.offer && this.offer.key !== key) this.offer = null;
    if (this.spent && this.spent.key !== key) this.spent = null;
    if (!mark || !key) return null;
    if (mode === 'Never' || this.#decided.has(key)) { this.#clear(); return null; }
    if (silent) {
      if (!playing) return null;
      this.#decided.add(key);
      this.#clear();
      return mark.end_seconds;
    }
    if (this.offer) { this.#count(playing, ms); return null; }
    if (this.spent || !playing) return null;
    this.offer = { key, mark, undo: mode === 'Always', left: OFFER_MS };
    this.run++;
    return this.offer.undo ? mark.end_seconds : null;
  }
  #count(playing: boolean, ms: number) {
    const o = this.offer!;
    if (playing) o.left -= ms;
    if (o.left > 0) return;
    this.offer = null;
    if (o.undo) this.#decided.add(o.key); else this.spent = o;
  }
  #clear() { this.offer = this.spent = null; }
  /** Decides the part for good. */
  settle() {
    const o = this.offer ?? this.spent;
    if (o) this.#decided.add(o.key);
    this.#clear();
    return o;
  }
}

export class Skips {
  #intro = new Prompt();
  #other = new Prompt();
  #shown: Prompt | null = null;
  #last: number | null = null;
  button: SkipButton | null = null;

  /** Where the player must go now when a part is skipped by itself, else null. `button` is up to date afterwards. */
  update(n: Now): number | null {
    const ms = this.#last === null ? 0 : Math.max(0, n.at - this.#last);
    this.#last = n.at;
    const find = (...kinds: Marker['kind'][]) => n.marks.find((m) => kinds.includes(m.kind) && inside(m, n.t)) ?? null;
    const intro = this.#intro.update(find('intro'), n.intros, false, n.playing, ms);
    // The intro's goes first, and the next episode's card before the others: they wait, their time too.
    const waits = n.covered || !!this.#intro.offer;
    const part = find('recap', 'credits');
    const other = waits ? null : this.#other.update(part, 'Ask', part?.kind === 'credits' && n.credits, n.playing, ms);
    this.#shown = this.#intro.offer ? this.#intro : n.covered ? null : this.#other.offer ? this.#other
      : !n.up ? null : this.#intro.spent ? this.#intro : this.#other.spent ? this.#other : null;
    this.#draw(n.playing);
    return intro ?? other;
  }
  #draw(moving: boolean) {
    const p = this.#shown, o = p && (p.offer ?? p.spent);
    if (!p || !o) { this.button = null; return; }
    const next = { label: o.undo ? 'Watch intro' : `Skip ${o.mark.kind}`, undo: o.undo, timed: !!p.offer, moving: moving && !!p.offer, run: p.run };
    const was = this.button;
    // The same object while nothing changes, so the page draws it once.
    if (!was || was.label !== next.label || was.timed !== next.timed || was.moving !== next.moving || was.run !== next.run) this.button = next;
  }
  /** The button is pressed: where to go. */
  press(): number | null {
    const o = this.#shown?.settle();
    this.#shown = this.button = null;
    return o ? (o.undo ? o.mark.start_seconds : o.mark.end_seconds) : null;
  }
  /** Back takes a timed button down for good; false when there is none. */
  dismiss(): boolean {
    if (!this.button?.timed) return false;
    this.#shown?.settle();
    this.#shown = this.button = null;
    return true;
  }
}
