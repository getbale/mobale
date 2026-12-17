// Choosing what plays before playing: Edition (a cut) and Version (a file), in Detail's "…" (spec ui-pages B.1 item 2,
// bale-spec b5a4d28). Editions are grouped as Silo's apps group them (silo-android PlaybackEditions.kt); labels follow
// Bale's (PlaybackFormatting.Options.cs).
import { DOT, language } from './text.ts';
import type { AudioTrack, SubtitleTrack, Version } from './types.ts';

export interface Variant {
  edition_key?: string | null; edition_raw?: string | null; default_file_id?: string | number | null;
  parts?: { part_index?: number; versions?: { file_id?: string | number }[] }[];
}
export interface Edition { id: string; label: string; versions: Version[]; files: Set<string> }
/** What was chosen on the page; nothing chosen is Auto. `audio`: an ordinal in the file's audio tracks; `subtitle`: a
 * combined subtitle index (external tracks first, then embedded), -1 for Off. */
export interface Pick { edition?: string; file?: string; audio?: number; subtitle?: number }

const id = (x: string | number | null | undefined) => (x == null ? '' : String(x));
const key = (k?: string | null) => k?.trim() ?? '';

/** An edition's name: the server's own, else its key in words ("directors_cut" → "Directors Cut"). */
export function editionLabel(raw?: string | null, k?: string | null) {
  if (raw?.trim()) return raw.trim();
  const words = key(k).split(/[_-]+/).filter(Boolean);
  return words.length ? words.map((w) => (w.toLowerCase() === 'imax' ? 'IMAX' : w.charAt(0).toUpperCase() + w.slice(1))).join(' ') : null;
}

/** One edition per edition key, in server order; each offers its presentations' first parts, else all its files. */
export function editions(versions: Version[] = [], variants: Variant[] = []): Edition[] {
  const byId = new Map(versions.map((v) => [id(v.file_id), v]));
  const order = new Map(versions.map((v, k) => [id(v.file_id), k]));
  const make = (k: string, raws: (string | null | undefined)[], vs: Version[], files: string[]): Edition => ({
    id: k, label: editionLabel(raws.find((r) => r?.trim()), k) ?? 'Standard', versions: vs, files: new Set(files),
  });
  const groups = <T>(xs: T[], of: (x: T) => string) => {
    const m = new Map<string, T[]>();
    for (const x of xs) m.set(of(x), [...(m.get(of(x)) ?? []), x]);
    return m;
  };
  if (variants.length) {
    const out: Edition[] = [];
    for (const [k, cut] of groups(variants, (v) => key(v.edition_key))) {
      const firsts = cut.flatMap((v) => [...(v.parts ?? [])].sort((a, b) => (a.part_index ?? 0) - (b.part_index ?? 0))[0]?.versions ?? []);
      const seen = new Set<string>();
      const choices = firsts.map((f) => byId.get(id(f.file_id))).filter((v): v is Version => !!v && !seen.has(id(v.file_id)) && !!seen.add(id(v.file_id)))
        .sort((a, b) => order.get(id(a.file_id))! - order.get(id(b.file_id))!);
      if (choices.length) out.push(make(k, cut.map((v) => v.edition_raw), choices, cut.flatMap((v) => (v.parts ?? []).flatMap((p) => (p.versions ?? []).map((f) => id(f.file_id))))));
    }
    return out;
  }
  return [...groups(versions, (v) => key(v.edition_key))].map(([k, files]) => make(k, files.map((v) => v.edition_raw), files, files.map((v) => id(v.file_id))));
}

/**
 * The file that plays: the one chosen, else (Auto) within the chosen edition, or the edition of the file played last,
 * the file played last, the edition's default, its first.
 */
export function choose(versions: Version[] = [], variants: Variant[] = [], pick: Pick = {}, last?: string | number) {
  const all = editions(versions, variants);
  const lastId = id(last);
  const edition = all.find((e) => e.id === pick.edition) ?? all.find((e) => e.files.has(lastId)) ?? all[0];
  const pool = all.length > 1 && edition ? edition.versions : versions;
  const usual = id(variants.find((v) => key(v.edition_key) === edition?.id)?.default_file_id ?? variants[0]?.default_file_id);
  const version = pool.find((v) => id(v.file_id) === pick.file) ?? pool.find((v) => id(v.file_id) === lastId)
    ?? pool.find((v) => id(v.file_id) === usual) ?? pool[0] ?? null;
  return { editions: all, edition: all.length > 1 ? edition : undefined, versions: pool, version };
}

function resolution(r?: string) {
  const s = r?.toLowerCase() ?? '';
  return !s ? '' : /4320|8k/.test(s) ? '8K' : /2160|uhd/.test(s) || s === '4k' ? '4K' : r!;
}
function picture(c?: string) {
  const s = c?.toLowerCase() ?? '';
  return !s ? '' : /hevc|h265/.test(s) ? 'HEVC' : s.includes('av1') ? 'AV1' : /avc|h264/.test(s) ? 'H.264' : s.toUpperCase();
}
function sound(c?: string) {
  const s = c?.toLowerCase() ?? '';
  if (!s) return '';
  for (const [k, n] of [[/eac3|e-ac-3|ec-3/, 'EAC3'], [/ac3|ac-3/, 'AC3'], [/aac/, 'AAC'], [/mp3/, 'MP3'], [/truehd/, 'TrueHD'], [/dts/, 'DTS'], [/flac/, 'FLAC']] as const)
    if (k.test(s)) return n;
  return s.toUpperCase();
}
const dolbyVision = (v: Version) => /^(dvhe|dvh1|dva1|dvav)/i.test(v.codec_video ?? '') || (v.video_tracks ?? []).some((t) => /dolby|dovi|\bdv\b/i.test(`${t.video_range_type ?? ''} ${t.video_range ?? ''}`));
const hdr = (v: Version) => !!v.hdr || (v.video_tracks ?? []).some((t) => /hdr|hlg/i.test(`${t.video_range_type ?? ''} ${t.video_range ?? ''}`));
const range = (v: Version) => (dolbyVision(v) ? 'DV' : hdr(v) ? 'HDR' : '');
const join = (xs: string[]) => xs.filter(Boolean).join(DOT);

/** The row's value: resolution and range ("4K · HDR"). */
export const compact = (v: Version | null) => (v && join([resolution(v.resolution), range(v)])) || 'Auto';
/** A file in the Version list: "4K · HEVC · HDR · TrueHD". */
export function versionLabel(v: Version) {
  const t = v.audio_tracks?.[v.effective_audio_track_index ?? 0];
  return join([resolution(v.resolution), picture(v.codec_video), range(v), sound(t?.codec ?? v.codec_audio)]) || 'Auto';
}
/** Under it: "MKV · 58.20 GB". */
export function versionNote(v: Version) {
  const b = v.file_size ?? 0;
  return join([v.container?.toUpperCase() ?? '', b <= 0 ? '' : b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`]);
}

// ---- Audio and Subtitles (Bale's PlaybackFormatting.Options.cs and .Tracks.cs, after Silo's TV apps)
const known = (l?: string) => (l && l !== 'und' ? l : '');
const named = (l?: string) => (known(l) ? language(known(l)) : '');
/** "7.1", "5.1", "Stereo", "Mono". */
export function layout(t: AudioTrack) {
  const l = t.layout?.replace(/\(.*\)/, '').trim().toLowerCase() ?? '';
  if (l === 'stereo' || (!l && t.channels === 2)) return 'Stereo';
  if (l === 'mono' || (!l && t.channels === 1)) return 'Mono';
  return l || (t.channels === 6 ? '5.1' : t.channels === 8 ? '7.1' : '');
}
/** A track title worth showing: not one that only says "Track 2", "Stereo" or "Surround 7.1", which the notes already say. */
const usefulTitle = (t?: string) => (t?.trim() && !/^((track|audio|stereo|mono|surround|ch|channels?|\d+(\.\d+)?)\s*)*$/i.test(t.trim()) ? t.trim() : '');
export const audioTitle = (t: AudioTrack, k: number) => named(t.language) || usefulTitle(t.title) || `Track ${k + 1}`;
export const audioNote = (t: AudioTrack, k: number, v: Version) =>
  join([usefulTitle(t.title) !== audioTitle(t, k) ? usefulTitle(t.title) : '', sound(t.codec), layout(t), t.default ? 'Default' : '', v.effective_audio_track_index === k ? 'Preferred' : '']);
/** The track that plays: the one chosen, else the server's choice for this profile, else the first. */
export const audioIndex = (v: Version | null, pick?: number) => {
  const n = v?.audio_tracks?.length ?? 0;
  return pick !== undefined && pick < n ? pick : v?.effective_audio_track_index ?? 0;
};
/** The row's value and the details line's part: "English 7.1". */
export const audioShort = (t?: AudioTrack) => (t ? [named(t.language), layout(t)].filter(Boolean).join(' ') : '');

/** Start indexes as the server counts them: external tracks first, then embedded. */
export function combined(tracks: SubtitleTrack[]) {
  const outside = tracks.filter((t) => t.external).length;
  let e = 0, i = 0;
  return tracks.map((t) => (t.external ? e++ : outside + i++));
}
function subtitleCodec(c?: string) {
  const s = c?.toLowerCase() ?? '';
  return !s ? '' : s === 'srt' || s.includes('subrip') ? 'SRT' : s.includes('ass') ? 'ASS' : s.includes('ssa') ? 'SSA' : s === 'vtt' || s.includes('webvtt') ? 'WebVTT'
    : /mov_text|movtext|tx3g/.test(s) ? 'Text' : /pgs|hdmv/.test(s) ? 'PGS' : /dvd|vobsub/.test(s) ? 'VobSub' : s.includes('dvb') ? 'DVB' : s.toUpperCase();
}
const rank = (c?: string) => ['SRT', 'ASS', 'SSA', 'WebVTT', 'Text', 'PGS', 'VobSub', 'DVB'].indexOf(subtitleCodec(c)) >>> 0;
const sdh = (t: SubtitleTrack) => !!t.hearing_impaired || /\b(sdh|cc|hearing)\b/i.test(t.title ?? '');
const forced = (t: SubtitleTrack) => !!t.forced || /forced/i.test(t.title ?? '');
/** An embedded track the server couldn't read: it can't be played, so it isn't offered. */
const unplayable = (t: SubtitleTrack) => !t.external && !t.codec?.trim();
/** A subtitle title worth showing: not just the language, nor only what the notes already say (SDH, Forced…). */
const subtitleName = (t: SubtitleTrack) => {
  const x = usefulTitle(t.title);
  return x && x.toLowerCase() !== named(t.language).toLowerCase() && !/^(sdh|cc|forced|full|default|hearing impaired)$/i.test(x) ? x : '';
};
export const subtitleTitle = (t: SubtitleTrack, k: number) => named(t.language) || subtitleName(t) || `Track ${k + 1}`;
export const subtitleNote = (t: SubtitleTrack) =>
  join([named(t.language) ? subtitleName(t) : '', subtitleCodec(t.codec), forced(t) ? 'Forced' : '', sdh(t) ? 'SDH' : '', t.default ? 'Default' : '', t.external ? 'External' : '']);
/** The file's subtitles in the order Bale lists them: the preferred language, other languages by name, unknown last;
 * then text before pictures, plain before forced before SDH, the default first. */
export function subtitleList(v: Version | null, preferred?: string) {
  const tracks = v?.subtitle_tracks ?? [];
  const at = combined(tracks);
  const pref = known(preferred?.split('-')[0]);
  const group = (t: SubtitleTrack) => (!known(t.language) ? 2 : t.language!.split('-')[0] === pref ? 0 : 1);
  return tracks.map((t, k) => ({ track: t, k, index: at[k]! })).filter((x) => !unplayable(x.track)).sort((a, b) =>
    group(a.track) - group(b.track) || named(a.track.language).localeCompare(named(b.track.language)) || rank(a.track.codec) - rank(b.track.codec)
    || (sdh(a.track) ? 2 : forced(a.track) ? 1 : 0) - (sdh(b.track) ? 2 : forced(b.track) ? 1 : 0) || Number(!!b.track.default) - Number(!!a.track.default) || a.k - b.k);
}
/** The chosen subtitles as the row and the details line name them: "Off", "Spanish"; '' for Auto. */
export function subtitleShort(v: Version | null, pick?: number) {
  if (pick === undefined) return '';
  if (pick < 0) return 'Off';
  const x = subtitleList(v).find((s) => s.index === pick);
  return x ? subtitleTitle(x.track, x.k) : '';
}

// ---- What saving a choice sends (Silo's audioChoicePersistence.ts and subtitleChoicePersistence.ts); see trackPrefs.ts
const trimmed = (s?: string) => s?.trim() || undefined;
/** Codes that name no spoken language: saving one would invent a preference. */
const spoken = (l?: string) => (l && !['und', 'mul', 'zxx', 'mis'].includes(l.trim().toLowerCase().split('-')[0]!) ? l.trim() : undefined);

/** The body that saves sound track `k` (an ordinal in its file's list); the server knows the track again in other
 * episodes by its signature, the catalog's own fields. */
export function audioBody(k: number, t: AudioTrack) {
  const sig = { language: trimmed(t.language), title: trimmed(t.title), embedded_title: trimmed(t.embedded_title), codec: trimmed(t.codec), layout: trimmed(t.layout), channels: t.channels || undefined };
  return { audio_track_index: k, audio_language: spoken(t.language), track_signature: Object.values(sig).some((v) => v !== undefined) ? sig : undefined };
}
export interface SubtitleSig { source?: string; language?: string; codec?: string; label?: string; forced?: boolean; hearing_impaired?: boolean }
/** The body that saves subtitles: track `index` (the server's combined index), or Off (`null`). Show forced subtitles is
 * left out, so the series keeps following the profile's own setting. */
export function subtitleBody(index: number | null, sig?: SubtitleSig) {
  const language = index === null ? '' : (sig?.language ?? '');
  return { subtitle_language: language, subtitle_track_index: index ?? -1, subtitle_mode: index === null ? 'off' : 'always', track_signature: index === null ? undefined : sig };
}
