// One viewing on the server: Silo's playback protocol v3 (docs/playback-api.md there). The phone says what it can play,
// and the server answers with the file as it is or, where it must, a converted stream.
import { api, ApiError, store } from './api.svelte.ts';
import type { Plan, Track, WatchVersion } from './types.ts';
import { canFeed, DECODED } from './pieces.ts';

// crypto.randomUUID is missing on plain http pages, such as a copy run at home.
const uuid = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  return Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
};

// ---- what this phone can play. After Silo's web player (web/src/player/hooks/useCodecDetection.ts).
const says = (mime: string) => {
  try { if (typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(mime)) return true; } catch { /* ask the element */ }
  return document.createElement(mime.startsWith('audio') ? 'audio' : 'video').canPlayType(mime) !== '';
};
const sure = (mime: string) => document.createElement('video').canPlayType(mime) === 'probably';
const able = (all: Record<string, string[]>) => Object.keys(all).filter((k) => all[k]!.some(says));
const both = (c: string) => [`audio/mp4; codecs="${c}"`, `video/mp4; codecs="${c}"`];
const AUDIO: Record<string, string[]> = {
  aac: both('mp4a.40.2'), opus: both('opus'), flac: ['audio/flac', ...both('flac')], ac3: both('ac-3'), eac3: both('ec-3'),
};

/** Tries a 4K HDR10 stream on the decoder: the fastest frame rate it keeps up with, or 0. */
async function hdr10() {
  const plays = async (framerate: number) => {
    try {
      const r = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: {
        contentType: 'video/mp4; codecs="hvc1.2.4.L153.B0"', width: 3840, height: 2160, bitrate: 80_000_000, framerate,
        colorGamut: 'rec2020', transferFunction: 'pq', hdrMetadataType: 'smpteSt2086',
      } });
      return r.supported && r.smooth;
    } catch { return false; }
  };
  return (await plays(24)) ? ((await plays(60)) ? 60 : 24) : 0;
}
async function tallest() {
  const plays = async (codec: string, width: number, height: number) => {
    try {
      const r = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: `video/mp4; codecs="${codec}"`, width, height, bitrate: width > 2000 ? 20_000_000 : 10_000_000, framerate: 30 } });
      return r.supported && (r.smooth || r.powerEfficient);
    } catch { return false; }
  };
  const uhd = await Promise.all(['avc1.640033', 'hvc1.1.6.L150.B0', 'vp09.00.51.08', 'av01.0.12M.08'].map((c) => plays(c, 3840, 2160)));
  return uhd.some(Boolean) || !(await plays('avc1.640028', 1920, 1080)) ? '2160p' : '1080p';
}

async function probe() {
  const [rate, max] = await Promise.race([
    Promise.all([hdr10(), tallest()]),
    new Promise<[number, string]>((r) => setTimeout(() => r([0, '2160p']), 2000)),
  ]);
  const firefox = /firefox/i.test(navigator.userAgent);
  // Firefox for Android crackles on Silo's progressive streams: their AAC starts with a delay, which makes Firefox trim
  // every packet (silo-server issue 2441). The same video in pieces (HLS) has none.
  const pieces = firefox && /android/i.test(navigator.userAgent);
  // There Mobale feeds original files to the player itself (pieces.ts): Matroska too, any sound track of the file,
  // and any sound that fits in an MP4 piece.
  const containers = able({
    mp4: ['video/mp4; codecs="avc1.640028"'], webm: ['video/webm; codecs="vp09.00.10.08"'],
    // Firefox downloads a whole Matroska file before it starts one.
    ...(firefox ? {} : { mkv: ['video/x-matroska; codecs="avc1.640028"'] }),
    mp3: ['audio/mpeg'], flac: ['audio/flac'], ogg: ['audio/ogg'],
  });
  const video = able({ h264: ['video/mp4; codecs="avc1.640028"'], hevc: ['video/mp4; codecs="hev1.1.6.L120.90"'], av1: ['video/mp4; codecs="av01.0.08M.08"'], vp9: ['video/mp4; codecs="vp09.00.10.08"'] });
  const audio = able({ ...AUDIO, mp3: ['audio/mpeg'], vorbis: ['audio/ogg; codecs="vorbis"', 'audio/webm; codecs="vorbis"'] });
  const inMp4 = able({ ...AUDIO, flac: both('flac') });
  const dolby = [[5, 'dvh1.05.06'], [8, 'dvh1.08.06']].filter(([, c]) => sure(`video/mp4; codecs="${c}"`)).map(([n]) => n as number);
  const plain = { hdr10: false, hdr10_plus: false, hlg: false, dolby_vision_profiles: [] as number[] };
  const hdr = { ...plain, dolby_vision_profiles: dolby, hdr10: false,
    dolby_vision_profile_levels: dolby.map((profile) => ({ profile, max_level: 6, ...(profile === 8 ? { bl_compatibility_ids: [1] } : {}) })),
    ...(rate ? { hdr10: true, hdr10_max_width: 3840, hdr10_max_height: 2160, hdr10_max_frame_rate: rate, hdr10_max_bitrate_kbps: 80_000 } : {}) };
  const progressiveVideo = (rate || dolby.length) && !video.includes('hevc') ? [...video, 'hevc'] : video;
  const way = (over: object) => ({
    enabled: true, supported_on_device: true, containers, video_codecs: video, audio_decode_codecs: audio, audio_passthrough_codecs: [], hdr_details: plain,
    subtitles: { embedded_text: true, sidecar_text: true, ass_styling: false, embedded_bitmap: false, sidecar_bitmap: false, font_attachments: false },
    features: [], auth_header_refresh: false, validated_claims: [], transformations: [], ...over,
  });
  const native = document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== '';
  direct = { containers, audio };
  const decoded = soundAt() === 'phone' ? DECODED : [];
  return {
    client_capabilities: {
      video_evidence: 'declared', audio_evidence: 'declared', codecs_video: progressiveVideo, codecs_video_hardware: progressiveVideo,
      codecs_audio: feeds() ? [...new Set([...audio, ...decoded])] : audio, containers: feeds() ? [...new Set([...containers, 'mkv'])] : containers, max_resolution: max, hdr: matchMedia('(dynamic-range: high), (video-dynamic-range: high)').matches, hdr_details: hdr,
      ...(video.includes('h264') ? { video_decode: [{ codec: 'h264', hardware: false, bit_depths: [8, ...(says('video/mp4; codecs="avc1.6e0028"') ? [10] : [])] }] } : {}),
    },
    client_playback_context: {
      protocol_version: 3, form_factor: 'phone', app_version: 'mobale',
      device: { platform: 'web', platform_details: { user_agent: navigator.userAgent.slice(0, 128) } },
      output: { hdr_details: hdr },
      deliveries: {
        original_http: way(feeds() ? { containers: [...new Set([...containers, 'mkv'])], audio_decode_codecs: [...new Set([...inMp4, ...decoded])], validated_claims: ['client_selected_audio_track_v1'] } : {}),
        progressive: way({ enabled: !pieces, supported_on_device: !pieces, video_codecs: progressiveVideo, audio_decode_codecs: inMp4, hdr_details: hdr }),
        hls: way({ containers: ['hls'], supported_on_device: native || typeof MediaSource !== 'undefined' }),
      },
    },
  };
}
let phone: ReturnType<typeof probe> | undefined;

// ---- where Dolby and DTS sound is converted (Settings → Audio; owner 2026-12-15, mockup docs/mockups/settings-sound.png).
// On this phone (the default) Mobale decodes it and sends it on as FLAC (pieces.ts); on the server, Silo is told this
// phone can't play it, so it converts it. Kept per phone: the right choice depends on the phone and its connection.
const SOUND = 'mobale.sound';
export type SoundAt = 'phone' | 'server';
export const soundAt = (): SoundAt => { try { return localStorage.getItem(SOUND) === 'server' ? 'server' : 'phone'; } catch { return 'phone'; } };
export function setSoundAt(at: SoundAt) {
  try { if (at === 'server') localStorage.setItem(SOUND, at); else localStorage.removeItem(SOUND); } catch { /* private browsing */ }
  phone = undefined; // the next video tells the server anew
}
/** Whether the setting means anything here: only where Mobale can decode that sound itself. */
export const soundChoice = () => feeds();

/** Whether Mobale can play original files through pieces.ts, and tells the server so: Firefox and Chrome for Android
 * (docs/plan-local-repackaging.md). */
export const feeds = () => /android/i.test(navigator.userAgent) && (/firefox/i.test(navigator.userAgent) || /chrome\//i.test(navigator.userAgent)) && canFeed();
/** Firefox for Android feeds every original file itself: it crackles or waits on its own (see probe). */
export const whole = () => feeds() && /firefox/i.test(navigator.userAgent);
let direct: { containers: string[]; audio: string[] } | null = null; // what the browser plays by itself, from probe

/** Whether Mobale feeds this plan's file to the player itself. Chrome for Android only does so where its own playback
 * can't (owner 2026-12-15): a container it doesn't read (Matroska), sound it can't decode (Dolby, DTS), or a sound track
 * other than the first, which the browser can't pick. Anything else plays as it does in any browser. */
export function piecesFor(plan: Plan, version: WatchVersion | null) {
  if (plan.delivery !== 'original_http' || !feeds()) return false;
  if (whole()) return true;
  const k = plan.selected_tracks.audio?.index ?? 0;
  const container = (plan.source.container ?? version?.container ?? '').toLowerCase();
  const sound = (version?.audio_tracks?.[k]?.codec ?? plan.effective_recipe.audio_codec ?? '').toLowerCase();
  return !direct || !direct.containers.includes(container) || (!!sound && !direct.audio.includes(sound)) || k > 0;
}

// ---- a viewing
const FEATURES = ['playback_plan_v3', 'neutral_playback_v3_contract_v1', 'seek_reanchor_v1', 'output_change_v1', 'paused_timeout_v1'];
interface Decision { session_id?: string; playback_plan?: Plan; terminal?: { message: string } }
export type Change = 'failure_recovery' | 'seek_reanchor' | 'track_change' | 'quality_change';
const installs: Record<string, string> = {};

export class Viewing {
  plan!: Plan;
  id = '';
  quality = 'auto';
  #install = '';
  #attempt = uuid();
  #tried: string[] = [];
  #sequence = 0;
  #over = false;

  /** `small`: the screen's short side. A 4K conversion would be wasted on it, so one is asked for at 1080p instead. */
  /** `audio`: the sound track chosen on the title page, an ordinal in the file's audio tracks. */
  static async start(file: WatchVersion, position: number, quality: string, small: number, audio?: number): Promise<Viewing> {
    const v = new Viewing();
    v.quality = quality;
    const base = store.session!.base;
    if (!installs[base]) {
      const c = await api<{ installation_id: string; allowed: boolean; protocol_versions: number[] }>('/playback/capabilities');
      if (!c.allowed || !c.protocol_versions.includes(3)) throw new ApiError(400, 'This server can’t play videos for Mobale.');
      installs[base] = c.installation_id;
    }
    v.#install = installs[base]!;
    const me = await (phone ??= probe());
    const hdr = me.client_capabilities.hdr_details;
    // Known beforehand, it needn't be asked for twice.
    const surely = file.hdr && file.resolution === '2160p' && !hdr.hdr10 && !hdr.dolby_vision_profiles.length;
    try {
      v.#take(await api<Decision>('/playback/start', { method: 'POST', body: {
        ...me, installation_id: v.#install, protocol_version: 3, client_features: FEATURES, file_id: file.file_id,
        profile_id: store.session!.profile!.id, playback_attempt_id: v.#attempt, quality_preference: quality === 'auto' && surely && small <= 1440 ? '1080p-high' : quality,
        subtitle_fidelity_preference: 'compatible', start_position: position, ...(audio === undefined ? {} : { audio_track_index: audio }),
        ...((navigator as any).connection?.saveData ? { metered: true } : {}),
      } }));
    } catch (e) { delete installs[base]; throw e; }
    const rung = v.plan.available_qualities.find((q) => q.label.startsWith('1080p'));
    if (quality === 'auto' && rung && small <= 1440 && v.plan.delivery === 'server_transcode_hls' && (v.plan.effective_recipe.height ?? 0) > 1080) {
      v.quality = rung.label;
      await v.change('quality_change', position).catch(() => {});
      v.quality = 'auto';
    }
    return v;
  }
  #take(d: Decision) {
    if (!d.playback_plan) throw new ApiError(400, d.terminal?.message ?? 'The server can’t play this.');
    this.plan = d.playback_plan;
    if (d.session_id) this.id = d.session_id;
    this.#tried.push(this.plan.plan_attempt_key);
  }
  async change(operation: Change, position: number, tracks: { audio?: Track; subtitle?: Track } = this.plan.selected_tracks, problem?: string) {
    const p = this.plan;
    this.#take(await api<Decision>(`/playback/${this.id}/replan`, { method: 'POST', body: {
      ...(await (phone ??= probe())), installation_id: this.#install, protocol_version: 3, client_features: FEATURES,
      playback_attempt_id: this.#attempt, plan_attempt_id: uuid(), plan_attempt_key: p.plan_attempt_key, failed_plan_id: p.plan_id,
      replan_request_id: uuid(), attempt_count: this.#tried.length, attempted_plan_keys: [...new Set(this.#tried)], operation,
      position_seconds: Math.max(0, position), selected_tracks: tracks, quality_preference: this.quality,
      ...(problem ? { failure: { classification: problem } } : {}),
    } }));
  }
  #sample = (position: number, is_paused: boolean) => ({ installation_id: this.#install, sequence: ++this.#sequence, position: Math.max(0, position), is_paused });
  async progress(position: number, paused: boolean) {
    if (!this.#over) await api(`/playback/${this.id}/progress`, { method: 'POST', body: this.#sample(position, paused), keepalive: true });
  }
  async stop(position: number) {
    if (this.#over || !this.id) return;
    this.#over = true;
    await api(`/playback/${this.id}`, { method: 'DELETE', body: { ...this.#sample(position, true), stop_id: uuid() }, keepalive: true }).catch(() => {});
  }
}
