declare const __FIXED_SERVER__: boolean;
declare const __DEMO__: boolean;
declare const __VERSION__: string;
/** Mobale's version, and the commit it was built from when known. */
export const VERSION = __VERSION__;
/** True when this copy of Mobale passes /api on to one server, so no address is asked for. */
export const FIXED_SERVER = __FIXED_SERVER__;
/** Mobale's source (AGPL-3.0: a copy served over a network offers its source to the people using it). */
export const SOURCE = 'https://github.com/getbale/mobale';
/** True in the public copy, whose own /api leads to Silo's public demo server (functions/api). */
export const DEMO = __DEMO__;

interface Session {
  base: string; access: string; refresh: string; expires: number; user: string;
  profile?: { id: string; name: string; token?: string; picture?: string };
}
const KEY = 'mobale.session';

function read(): Session | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}
class Store { session = $state<Session | null>(read()); notice = $state('') }
export const store = new Store();

function save(session: Session | null) {
  store.session = session;
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch { /* private browsing: signed in until the page closes */ }
  // Signed out: nothing of this person's stays behind (the last Home, and artwork kept by the service worker).
  if (!session) forget();
}
/** What Mobale keeps of the signed-in person's server between visits. */
export const HOME = 'mobale.home';
function forget() {
  try { localStorage.removeItem(HOME); } catch { /* not kept */ }
  if (typeof caches !== 'undefined') void caches.delete('mobale-art').catch(() => {});
}

export class ApiError extends Error {
  /** `said`: the message is the server's own. */
  constructor(public status: number, message: string, public kind = '', public said = false) { super(message); }
}
export const offline = (e: unknown) => e instanceof ApiError && e.status === 0;
/** A failure that can pass by itself: no answer or half of one, a busy server, or its own fault. */
export const passing = (e: unknown) => !(e instanceof ApiError) || (e.status === 0 || e.status === 429 || e.status >= 500);
/** What to tell someone about a failure. */
export const explain = (e: unknown) =>
  offline(e) ? 'Can’t reach the server.' : e instanceof ApiError ? e.message : 'Something went wrong.';

function deviceId() {
  try {
    let id = localStorage.getItem('mobale.device');
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('mobale.device', id);
    }
    return id;
  } catch { return 'mobale'; }
}

interface Options { method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean }

async function send<T>(base: string, path: string, o: Options, headers: Record<string, string> = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${base}/api/v2${path}`, {
      method: o.method ?? 'GET', signal: o.signal, keepalive: o.keepalive, credentials: 'omit',
      headers: { ...headers, ...(o.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
    });
  } catch (e) {
    if (o.signal?.aborted) throw e;
    throw new ApiError(0, 'Can’t reach the server.');
  }
  const text = await r.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not a Silo answer */ }
  if (!r.ok) throw new ApiError(r.status, json?.detail ?? `The server answered ${r.status}.`, `${json?.type ?? ''}`.split('/').pop(), !!json?.detail);
  if (text && json === null) throw new ApiError(r.status, 'That address isn’t a Silo server.');
  return json;
}

// ---- signing in
const device = () => ({
  'X-Silo-Device-Id': deviceId(), 'X-Silo-Device-Name': 'Mobale', 'X-Silo-Device-Platform': 'web',
});

/** "silo.example/…" → "https://silo.example" */
export function address(text: string) {
  const t = text.trim();
  return new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`).origin;
}
export interface ServerInfo { base: string; demo: boolean; password: boolean }
export async function connect(base: string): Promise<ServerInfo> {
  const providers = await send<{ password_login: boolean }>(base, '/auth/providers', {});
  const demo = await send<{ state: string }>(base, '/auth/demo/capability', {}).catch(() => null);
  return { base, password: providers.password_login, demo: demo?.state === 'available' };
}
interface Tokens { access_token: string; refresh_token: string; expires_in: number; user: { username: string } }
export async function signIn(base: string, login: { username: string; password: string } | 'demo') {
  const t = await send<Tokens>(base, login === 'demo' ? '/auth/demo' : '/auth/login',
    { method: 'POST', body: login === 'demo' ? {} : login }, device());
  store.notice = '';
  save({ base, access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000, user: t.user.username });
}
/** Leaves this phone at once, and ends the session on the server too when that can be reached. */
export async function signOut() {
  const s = store.session;
  save(null);
  if (!s) return;
  try {
    // The server ends a session only for a pass that still counts.
    const access = s.expires > Date.now() + 30_000 ? s.access
      : (await send<Tokens>(s.base, '/auth/refresh', { method: 'POST', body: { refresh_token: s.refresh } })).access_token;
    await send(s.base, '/auth/logout', { method: 'POST', body: {} }, { Authorization: `Bearer ${access}` });
  } catch { /* the phone is signed out all the same */ }
}
export function chooseProfile(profile: Session['profile']) {
  if (store.session) save({ ...store.session, profile });
}

// ---- signed-in calls
let refreshing: Promise<void> | null = null;
function refresh() {
  return (refreshing ??= (async () => {
    const mine = store.session!;
    // Another tab may have refreshed already; its answer replaced our refresh token.
    const saved = read();
    if (saved && saved.base === mine.base && saved.user === mine.user && saved.refresh !== mine.refresh) { store.session = saved; return; }
    try {
      const t = await send<Tokens>(mine.base, '/auth/refresh', { method: 'POST', body: { refresh_token: mine.refresh } });
      if (store.session?.refresh !== mine.refresh) return;
      save({ ...store.session, access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000 });
    } catch (e) {
      if (e instanceof ApiError && (e.status === 400 || e.status === 401)) {
        save(null);
        store.notice = 'You’ve been signed out. Sign in again.';
      }
      throw e;
    }
  })().finally(() => { refreshing = null; }));
}

export const api = <T = any>(path: string, o: Options = {}): Promise<T> => signed((s, h) => send<T>(s.base, path, o, h));
/** A subtitle file. Its link, unlike a stream's, carries no pass of its own (Silo's playback protocol v3 §4.2). */
export const words = (url: string) => signed(async (s, headers) => {
  const at = media(url);
  // Another server must never get this one's pass.
  const ours = new URL(at, location.href).origin === new URL(s.base || location.href, location.href).origin;
  const r = await fetch(at, { credentials: 'omit', headers: ours ? headers : {} });
  if (!r.ok) throw new ApiError(r.status, `The server answered ${r.status}.`);
  return r.text();
});
async function signed<T>(run: (s: Session, headers: Record<string, string>) => Promise<T>): Promise<T> {
  if (!store.session) throw new ApiError(401, 'Signed out.');
  if (store.session.expires < Date.now() + 30_000) await refresh();
  const call = () => {
    const s = store.session;
    if (!s) throw new ApiError(401, 'Signed out.');
    const h: Record<string, string> = { Authorization: `Bearer ${s.access}`, 'X-Silo-Client-Family': 'mobile', 'X-Silo-Device-Id': deviceId() };
    if (s.profile) h['X-Profile-Id'] = s.profile.id;
    if (s.profile?.token) h['X-Profile-Token'] = s.profile.token;
    return run(s, h);
  };
  try {
    return await call();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { await refresh(); return call(); }
    if (e instanceof ApiError && e.kind === 'profile_verification_required') chooseProfile(undefined);
    throw e;
  }
}
/** Artwork links are signed; the server's own start with "/". */
/** Whether the signed-in server answers as a Silo server does. Silo's apps ask the same, and wait as long. Just after the
 * phone lost its connection a question can hang on the one that is gone, so then the wait is short. */
export async function answers() {
  try {
    const r = await fetch(`${store.session?.base ?? ''}/api/v2/system/info`, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(navigator.onLine ? 6000 : 1000) });
    return r.ok && typeof (await r.json()).api_major === 'number';
  } catch { return false; }
}
/** Brings the chosen profile's name and picture up to date, once per start (they may change on another device). */
export async function freshen() {
  const s = store.session, me = s?.profile;
  if (!me) return;
  const p = (await api<{ items: { id: string; name: string; avatar_url?: string }[] }>('/profiles').catch(() => null))?.items.find((x) => x.id === me.id);
  const picture = p?.avatar_url || undefined;
  if (p && store.session === s && (p.name !== me.name || picture !== me.picture)) save({ ...s, profile: { ...me, name: p.name, picture } });
}
export const art = (url?: string) => (url?.startsWith('/') ? (store.session?.base ?? '') + url : url);
/** A stream's link, which carries its own pass; the server's own start with "/", sometimes without the API's path. */
export const media = (url: string) => (!url.startsWith('/') ? url : (store.session?.base ?? '') + (url.startsWith('/api/') ? '' : '/api/v2') + url);
export const query = (o: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, `${v}`])).toString();
