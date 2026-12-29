import type { Detail, Item, Rating, Version } from './types.ts';

export const VIDEO = ['movie', 'series', 'season', 'episode'];
export const minutes = (m?: number) => (!m ? '' : m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
/** A count, with the thousands separators of the app's language. */
export const count = (n: number) => n.toLocaleString('en-US');
const two = (n: number) => `${n}`.padStart(2, '0');
/** As Bale writes it: S02E04. */
export const code = (s?: number, e?: number) => (s === undefined || e === undefined ? '' : `S${two(s)}E${two(e)}`);
/** 1:02:03, or 2:03 under an hour. */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}`;
}

export function progress(i: { position_seconds?: number; duration_seconds?: number } | undefined) {
  const { position_seconds: p = 0, duration_seconds: d = 0 } = i ?? {};
  if (!p || !d || p >= d) return null;
  const m = Math.max(1, Math.round((d - p) / 60));
  return { percent: (p / d) * 100, left: m < 60 ? `${m}m left` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m / 60}h left` };
}

export function facts(i: Item) {
  return [
    i.year ? `${i.year}` : '',
    i.type === 'series' ? (i.season_count ? `${i.season_count} ${i.season_count === 1 ? 'Season' : 'Seasons'}` : '') : minutes(i.runtime),
    i.type === 'episode' ? code(i.season_number, i.episode_number) : '',
    i.content_rating ?? '',
    i.genres?.[0] ?? '',
  ].filter(Boolean);
}
/** The look of each source that has its own colours (app.css); a source's colours stand for its name. */
const LOOKS: Record<string, string> = {
  imdb: 'imdb', tmdb: 'tmdb', rt_critic: 'rt', rt_audience: 'rt', metacritic: 'metacritic', letterboxd: 'letterboxd', trakt: 'trakt',
};
/** Short names for the scores that share colours, whatever the server calls them (owner 2026-12-11). */
const SHORT: Record<string, string> = { rt_critic: 'RT', rt_audience: 'RTA' };
/** At most two scores: the server's list, or its raw scores when it sent no list. A source's name shows only where its
    colours don't tell it: it has none, or both scores share theirs. */
export function scores(i: Item): { source: string; look: string; text: string }[] {
  let list: Rating[] = i.ratings ?? [];
  if (!i.ratings) {
    if (i.rating_imdb) list.push({ source: 'imdb', display: i.rating_imdb.toFixed(1) });
    if (i.rating_tmdb) list.push({ source: 'tmdb', display: i.rating_tmdb.toFixed(1) });
  }
  list = list.filter((r) => r.display?.trim()).slice(0, 2);
  const looks = list.map((r) => (Object.hasOwn(LOOKS, r.source) ? LOOKS[r.source]! : 'other'));
  return list.map((r, n) => {
    const look = looks[n]!;
    // A perfect score as "10", so every score of a source fits its box.
    const score = r.display.trim().replace(/^10\.0$/, '10');
    const named = look === 'other' || looks.indexOf(look) !== looks.lastIndexOf(look);
    return { source: r.source, look, text: named ? `${(look === 'other' ? '' : SHORT[r.source]) || r.name?.trim() || r.source} ${score}` : score };
  });
}
export const language = (c: string) => {
  try { return new Intl.DisplayNames(undefined, { type: 'language' }).of(c) ?? c; } catch { return c; }
};
const quality = (r?: string) => (r === '2160p' || r === '4320p' ? '4K' : r === '1080p' || r === '720p' ? 'HD' : '');
/**
 * The separator between parts of one line (the spec's rule 8, owner 12-11): two space widths of the line's own font on
 * each side, from a word's end or a box's outline. A space and a no-break space each side (one wrap point); `BOX_DOT`
 * keeps all four (no-break), for lines that don't wrap, where plain spaces would collapse into one.
 */
export const DOT = ' \u00a0·\u00a0 ';
export const BOX_DOT = '\u00a0\u00a0·\u00a0\u00a0';

export const badge = (r?: string) => (r === '2160p' ? '4K' : (r ?? '').toUpperCase());

function audio(v?: Version, k = v?.effective_audio_track_index ?? 0) {
  const t = v?.audio_tracks?.[k];
  if (!t) return '';
  const channels = t.layout?.replace(/\(.*\)/, '') || (t.channels === 1 ? 'Mono' : t.channels === 2 ? 'Stereo' : t.channels === 6 ? '5.1' : t.channels === 8 ? '7.1' : '');
  return [t.language && t.language !== 'und' ? language(t.language) : '', channels].filter(Boolean).join(' ').replace(/\bstereo\b/i, 'Stereo').replace(/\bmono\b/i, 'Mono');
}
/** `v`: the file that will play, when the page knows it; `k`: its sound track; `subs`: the subtitles chosen ("off" or a
 * language), left out while Auto decides (the spec's "parts the page doesn't know are left out"). */
export function details(d: Detail, v = d.versions?.[0], k?: number, subs = '') {
  const credit = d.crew?.find((c) => c.job === 'Director')?.name ?? d.cast?.[0]?.name ?? '';
  return [credit, audio(v, k), subs && `Subtitles ${subs}`, quality(v?.resolution)].filter(Boolean).join(DOT);
}
export function fileLine(v: Version) {
  const t = v.audio_tracks?.[v.effective_audio_track_index ?? 0];
  const size = v.file_size ? (v.file_size >= 1e9 ? `${(v.file_size / 1e9).toFixed(1)} GB` : `${Math.round(v.file_size / 1e6)} MB`) : '';
  return [badge(v.resolution), v.hdr ? 'HDR' : '', v.codec_video?.toUpperCase(), [t?.codec?.toUpperCase(), t?.layout].filter(Boolean).join(' '), v.container?.toUpperCase(), size].filter(Boolean).join(DOT);
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();
const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
/** "Born March 4, 1979", or both dates of someone who has died. */
export function lived(p: { birth_date?: string; death_date?: string }) {
  return p.birth_date && p.death_date ? `${day(p.birth_date)} – ${day(p.death_date)}` : p.birth_date ? `Born ${day(p.birth_date)}` : p.death_date ? `Died ${day(p.death_date)}` : '';
}
