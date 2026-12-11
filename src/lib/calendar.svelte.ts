import { api, query } from './api.svelte.ts';
import { week } from './days.ts';

export interface Airing {
  content_id: string; type: string; title: string; episode_title?: string; series_id?: string;
  season_number?: number; episode_number?: number; air_time?: string; air_at?: string;
  poster_url?: string; poster_thumbhash?: string; watched?: boolean; badges?: string[];
}
export type Days = Record<string, Airing[]>;

export async function airings(start: string, end: string, filter: string): Promise<Days> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const r = await api<{ events: { date: string; items: Airing[] }[] }>(`/calendar?${query({ start, end, filter, timezone })}`);
  // The server counts "00:00", its "not known", as midnight; those go last.
  return Object.fromEntries(r.events.map((d) => [d.date, [...d.items].sort((a, b) => Number(!timed(a)) - Number(!timed(b)))]));
}
export const weekOf = (monday: string, filter: string) => airings(monday, week(monday)[6]!, filter);

const timed = (a: Airing) => !!a.air_at || (!!a.air_time && a.air_time !== '00:00');
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
/** When it airs here. A time with no zone is shown as it is. */
export function airs(a: Airing) {
  if (!timed(a)) return '';
  const d = new Date(a.air_at || `2000-01-01T${a.air_time}`);
  return Number.isNaN(d.getTime()) ? '' : clock.format(d);
}
