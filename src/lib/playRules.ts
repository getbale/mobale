// What the player does by itself, from the profile's own settings (spec behavior-spec PL-10 to PL-12).
import type { IntroMode } from './skips.ts';

/** The next episode: started when its countdown is over, offered without one, or neither. */
export type NextMode = 'auto' | 'ask' | 'off';
export interface PlayRules { next: NextMode; intros: IntroMode; /** Skip credits by itself. */ credits: boolean }
/** Silo's own defaults, until the profile's settings are read. */
export const RULES: PlayRules = { next: 'auto', intros: 'Ask', credits: false };

export const RULE_KEYS = ['playback.auto_play_next', 'playback.intro_skip_mode', 'playback.auto_skip_credits'];
/** Servers before contract revision 33 refuse a request that names it. */
export const NEXT_KEY = 'playback.next_up_enabled';

export function rulesFrom(items: { key: string; value: unknown }[]): PlayRules {
  const v = (key: string) => items.find((x) => x.key === key)?.value;
  const intros = ({ never: 'Never', ask: 'Ask', always: 'Always' } as Record<string, IntroMode>)[`${v(RULE_KEYS[1]!)}`];
  return {
    next: v(NEXT_KEY) === false ? 'off' : v(RULE_KEYS[0]!) === false ? 'ask' : 'auto',
    intros: intros ?? RULES.intros, credits: v(RULE_KEYS[2]!) === true,
  };
}

/** A resume starts a little before the place, to find back into the story; one left in its first 30 s goes on there. */
export const resumeAt = (saved: number) => (saved <= 30 ? saved : saved - 7);
