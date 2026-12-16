// The server's branding (accent colour, name) and the profile's own accent (Bale's spec, ui-tokens.md "Accent").
import { apply, hex } from './accent.ts';
import { store } from './api.svelte.ts';

const KEY = 'mobale.accent';
const NAMES = 'mobale.server-name';
const OVERRIDES = 'mobale.accent.profile';
const read = (key: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { return {}; } };
const write = (key: string, value: Record<string, string>) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing */ } };

/** Last time's colour for a server, for the first paint. */
export const known = (base: string) => read(KEY)[base] ?? null;
/** The server's own name from its branding, when it has one. */
export const serverName = (base: string) => read(NAMES)[base] || null;

/** Who the override belongs to: the spec keeps it per profile, on this device (Silo profiles carry no accent). */
const who = () => { const s = store.session; return s?.profile ? `${s.base} ${s.user} ${s.profile.id}` : ''; };
/** This profile's chosen accent (Settings → Accent colour), or null to follow the server. */
export const chosen = () => read(OVERRIDES)[who()] ?? null;
export function choose(colour: string | null) {
  const all = read(OVERRIDES), key = who();
  if (!key) return;
  if (colour) all[key] = colour; else delete all[key];
  write(OVERRIDES, all);
  apply(colour ?? (store.session ? known(store.session.base) : null));
}

/** Rises with every server Mobale turns to (or leaves), so a branding answer that comes late for a server no longer in
 * use is kept for next time but never painted over the current one's. */
let turn = 0;

/** No server any more (signed out, or Change server): the spec's default colour, whatever is still on its way. */
export function leaveServer() {
  turn++;
  apply(null);
}

/**
 * Takes a server's accent from its public branding (`/api/v2/theme/branding`, no sign-in needed). The spec caches it
 * per server so nothing changes colour after launch: a known server keeps last time's colour until the next start;
 * a new one takes its colour as soon as it is known. A profile's own choice wins over both.
 */
export async function useServer(base: string) {
  const mine = ++turn;
  const had = base in read(KEY);
  apply(chosen() ?? known(base));
  let colour = '', name = '';
  try {
    const r = await fetch(`${base}/api/v2/theme/branding`, { credentials: 'omit', signal: AbortSignal.timeout(6000) });
    if (!r.ok) return;
    const j = await r.json();
    colour = hex(typeof j?.accent_color === 'string' ? j.accent_color : '') ?? '';
    name = typeof j?.server_name === 'string' ? j.server_name.trim() : '';
  } catch { return; }
  write(KEY, { ...read(KEY), [base]: colour });
  write(NAMES, { ...read(NAMES), [base]: name });
  if (!had && mine === turn) apply(chosen() ?? colour);
}
