// The playback settings of this profile on this phone, shared by Settings and the player. The server decides by them and
// keeps this phone's own choices for it, never only the app (spec PM-Settings-7).
import { forgetEarly } from './ahead.ts';
import { api, ApiError, explain } from './api.svelte.ts';
import { DEFAULTS, KEYS, NEXT_KEY, NO_OFFERS, settingsFrom, writes, type Effective, type Offers, type PlaySettings } from './playRules.ts';
import type { IntroMode } from './skips.ts';
import { demoRefusal } from './trackPrefs.ts';
import { ui } from './ui.svelte.ts';

type Key = keyof PlaySettings;
/** Where Mobale itself kept the player's Skip intros until the server did. */
const OLD_INTROS = 'mobale.intros';

class PlaybackSettings {
  now = $state.raw<PlaySettings>(DEFAULTS);
  offers = $state.raw<Offers>(NO_OFFERS);
  /** The server has said what counts. */
  read = $state(false);
  #person = 0;
  #changes = 0;
  /** When each was last changed here: an answer to an older question leaves it alone. */
  #changed: Partial<Record<Key, number>> = {};
  /** Choices made in the player that the server didn't take: they stay until the app closes. */
  #held: Partial<PlaySettings> = {};
  #queue: Promise<unknown> = Promise.resolve();

  /** Another profile's: nothing of it stays. */
  clear() {
    this.#person++;
    this.now = DEFAULTS; this.offers = NO_OFFERS; this.read = false;
    this.#changed = {}; this.#held = {};
  }

  /** Reads them again. */
  async look() {
    const person = this.#person, began = this.#changes;
    const get = (keys: string[]) => api<Effective>(`/settings/values/effective?${keys.map((k) => `keys=${k}`).join('&')}`);
    const { settings, offers } = settingsFrom(await get([...KEYS, NEXT_KEY]).catch((e) => {
      if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return get(KEYS);
      throw e;
    }));
    if (person !== this.#person) return;
    const newer = (Object.keys(settings) as Key[]).filter((k) => (this.#changed[k] ?? 0) > began).map((k) => [k, this.now[k]]);
    this.now = { ...settings, ...Object.fromEntries(newer), ...this.#held };
    this.offers = offers;
    this.read = true;
    void this.#bringIntros();
  }

  /** Stores this phone's choice; null: the profile's setting counts again. `playing`: made in the player, where it counts
   * at once and stays even when it can't be stored. */
  async choose<K extends Key>(k: K, value: PlaySettings[K]['value'] | null, playing = false) {
    const person = this.#person, before = this.now[k], mine = ++this.#changes;
    this.#changed[k] = mine;
    delete this.#held[k];
    if (k === 'intros') localStorage.removeItem(OLD_INTROS);
    if (value !== null) this.#put(k, { value, own: true } as PlaySettings[K]);
    try {
      await (this.#queue = this.#queue.catch(() => {}).then(async () => {
        for (const w of writes(k, value, this.offers)) if (person === this.#person) await store(w);
      }));
      // What was read with the setting before is no longer so.
      if (k === 'language') forgetEarly();
    } catch (e) {
      if (person !== this.#person) return;
      if (!playing || !demoRefusal(e)) ui.say('Not saved', { sub: explain(e) });
      if (this.#changed[k] !== mine) return;
      if (playing) { this.#held[k] = this.now[k]; return; }
      this.#put(k, before);
    }
    if (person !== this.#person || this.#changed[k] !== mine) return;
    this.#changed[k] = ++this.#changes;
    // The profile's own value, or what a failure left on the server.
    if (value === null || this.now[k] === before) await this.look().catch(() => {});
  }
  #put<K extends Key>(k: K, setting: PlaySettings[K]) { this.now = { ...this.now, [k]: setting }; }

  /** The player's Skip intros from before the server kept it. */
  async #bringIntros() {
    const old = localStorage.getItem(OLD_INTROS);
    if (!old || 'intros' in this.#held) return;
    if (this.now.intros.own || !['Never', 'Ask', 'Always'].includes(old)) return localStorage.removeItem(OLD_INTROS);
    await this.choose('intros', old as IntroMode, true);
    // Not taken: it counts here, and is brought again another time.
    if (this.#held.intros?.value === old) localStorage.setItem(OLD_INTROS, old);
  }
}
/** 404 when there was no value to remove, which is what was asked for. */
const store = ({ path, value }: { path: string; value?: unknown }) => (value === undefined
  ? api(path, { method: 'DELETE' }).catch((e) => { if (!(e instanceof ApiError && e.status === 404)) throw e; })
  : api(path, { method: 'PUT', body: { value } }));

export const playSettings = new PlaybackSettings();
