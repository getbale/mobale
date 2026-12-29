// The playback settings: what the server says counts for this profile on this phone, and how a choice is stored there
// (spec behavior-spec PL-10 to PL-12, PM-Settings-7; ui-pages Settings).
import type { IntroMode } from './skips.ts';

/** The next episode: started when its countdown is over, offered without one, or neither. */
export type NextMode = 'auto' | 'ask' | 'off';
/** `own`: this phone's choice, before the profile's. */
export interface Setting<T> { value: T; own: boolean }
/** `credits`: skip them by itself. `language`: of the sound; empty for each title's original one. */
export interface PlaySettings { next: Setting<NextMode>; intros: Setting<IntroMode>; credits: Setting<boolean>; language: Setting<string> }
/** What this server can be asked for, and the languages it has seen in its libraries. */
export interface Offers { off: boolean; original: boolean; languages: string[] }

const set = <T>(value: T, own = false): Setting<T> => ({ value, own });
/** Silo's own defaults, until the profile's settings are read. */
export const DEFAULTS: PlaySettings = { next: set<NextMode>('auto'), intros: set<IntroMode>('Ask'), credits: set(false), language: set('') };
export const NO_OFFERS: Offers = { off: false, original: false, languages: [] };

const AUTO = 'playback.auto_play_next', INTROS = 'playback.intro_skip_mode', CREDITS = 'playback.auto_skip_credits', LANGUAGE = 'playback.audio_language';
export const KEYS = [AUTO, INTROS, CREDITS, LANGUAGE];
/** Servers before contract revision 33 refuse a request that names it. */
export const NEXT_KEY = 'playback.next_up_enabled';
/** Since this revision no language means the title's original one. */
const ORIGINAL_SINCE = 35;
/** The value that stands for it. */
const ORIGINAL = 'x-silo-original';
const DEVICE = 'profile_device';
const MODES: Record<string, IntroMode> = { never: 'Never', ask: 'Ask', always: 'Always' };

export interface Effective { revision?: number; items: { key: string; value: unknown; scope?: string; suggested_values?: unknown[] | null }[] }
export function settingsFrom({ revision, items }: Effective): { settings: PlaySettings; offers: Offers } {
  const row = (key: string) => items.find((x) => x.key === key);
  const own = (key: string) => row(key)?.scope === DEVICE;
  return {
    settings: {
      next: set<NextMode>(row(NEXT_KEY)?.value === false ? 'off' : row(AUTO)?.value === false ? 'ask' : 'auto', own(AUTO) || own(NEXT_KEY)),
      intros: set(MODES[`${row(INTROS)?.value}`] ?? DEFAULTS.intros.value, own(INTROS)),
      credits: set(row(CREDITS)?.value === true, own(CREDITS)),
      language: set(tag(row(LANGUAGE)?.value), own(LANGUAGE)),
    },
    offers: { off: !!row(NEXT_KEY), original: (revision ?? 0) >= ORIGINAL_SINCE, languages: (row(LANGUAGE)?.suggested_values ?? []).map(tag).filter(Boolean) },
  };
}

/** What a choice changes on the server, one after another; no value: this phone's own goes, so the profile's counts. */
export function writes<K extends keyof PlaySettings>(k: K, value: PlaySettings[K]['value'] | null, offers: Offers): { path: string; value?: unknown }[] {
  const put = (key: string, v: unknown) => ({ path: `/settings/values/${key}?scope=${DEVICE}`, ...(value === null ? {} : { value: v }) });
  switch (k) {
    case 'next': return [...(offers.off ? [put(NEXT_KEY, value !== 'off')] : []), put(AUTO, value === 'auto')];
    case 'intros': return [put(INTROS, `${value}`.toLowerCase())];
    case 'credits': return [put(CREDITS, value)];
    default: return [put(LANGUAGE, value || ORIGINAL)];
  }
}

// ---- languages
/** A language tag, not what stands for none or for the title's own. */
function tag(v: unknown): string {
  const t = typeof v === 'string' ? v.trim() : '';
  return /^[a-z]{2,3}([-_][a-z0-9]{1,8})*$/i.test(t) && !/^(off|und)$/i.test(t) ? t : '';
}
/** "eng" and "en" are one language, "pt" and "pt-BR" two. */
const same = (t: string) => { try { return Intl.getCanonicalLocales(t.replaceAll('_', '-'))[0]!.toLowerCase(); } catch { return t.toLowerCase(); } };
/** The server's own list (its manifest's playback_audio_languages); a region's comes after its language. */
const KNOWN = ('ar bn bg zh zh-Hans zh-Hant hr cs da nl en en-US en-GB fi fr fr-CA de el he hi hu id it ja ko ms no fa pl pt pt-BR pt-PT ro ru sk sl '
  + 'es es-419 es-ES sv ta te th tr uk vi').split(' ');
/** The languages to choose from: the known ones, those of the server's libraries, and the chosen one in its own spelling. */
export function languages(seen: string[], own: string): string[] {
  const list = new Map<string, string>();
  for (const t of [...KNOWN, ...seen]) if (!list.has(same(t))) list.set(same(t), t);
  if (own) list.set(same(own), own);
  return [...list.values()];
}

/** A resume starts a little before the place, to find back into the story; one left in its first 30 s goes on there. */
export const resumeAt = (saved: number) => (saved <= 30 ? saved : saved - 7);
