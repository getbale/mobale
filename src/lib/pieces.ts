// Plays an original file through Media Source: Mediabunny reads it from the server in ranges and rewrites it, without
// converting anything, into fragmented MP4 for the phone's own player (docs/plan-local-repackaging.md). Each run (from a
// start or a jump to its end) is one continuous MP4: its header once, then one fragment per piece.
// Firefox for Android needs it for Matroska, which it otherwise downloads whole, and for a sound track other than
// the first. Pieces fed this way also never crackle as Silo's repackaged streams do there (silo-server issue 2441).
// Sound the phone can't play (Dolby, DTS) is decoded here and turned into stereo FLAC; the picture is never converted.
import { keptFetch } from './kept';
import type {
  AudioSample, AudioSampleSink, AudioSampleSource, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink,
  EncodedVideoPacketSource, InputAudioTrack, InputVideoTrack, Output,
} from 'mediabunny';

/** Seconds per piece: from one key frame to the first key frame at least this far on. The first after a jump is short,
 * so the picture comes back sooner. */
const PIECE = 6;
const FIRST = 2;
/** How far ahead to keep, at most, in seconds and in bytes (Firefox keeps about 100 MB per video). */
const AHEAD = 30;
const AHEAD_BYTES = 60e6;
/** How much already played to keep, for a short step back. */
const BEHIND = 20;

/** A fixed date in the header, so the same run gives the same bytes (Mediabunny writes the time of writing otherwise). */
const MADE = new Date('2000-01-01T00:00:00Z');

/** Where the sound sent so far ends: the last packet's place in decode order, and its end. */
interface Heard { seq: number; end: number }
/** What one run (from a start or a jump to its end) carries from piece to piece. */
interface Run {
  heard: Heard | null;
  /** Sound decoded here: one decoder for the whole run, so every piece's sound continues the last one's sample for
   * sample (a new decoder per piece starts a few samples off; measured 2026-12-12, docs/research). */
  samples: AsyncGenerator<AudioSample, void, unknown> | null;
  /** A decoded sample that reaches into the next piece. */
  hold: AudioSample | null;
  /** The decoded sound has ended. */
  done: boolean;
  /** The run's one MP4, made at its first piece: one header and one sound decoder setup for the whole run, so the
   * browser never starts its sound decoder again at a join (a new header at every piece cost 6.5 ms of silence at the
   * first join in Firefox; measured 2026-12-12, docs/research). */
  out: Output | null;
  video: EncodedVideoPacketSource | null;
  copied: EncodedAudioPacketSource | null;
  flac: AudioSampleSource | null;
  /** The run's bytes written since the last piece was cut off. */
  bytes: Uint8Array[];
  /** FLAC packets out of the encoder so far. */
  encoded: number;
}
const fresh = (): Run => ({ heard: null, samples: null, hold: null, done: false, out: null, video: null, copied: null, flac: null, bytes: [], encoded: 0 });
/** Copied sound that ends this long before the picture, or starts this long after it, is decoded here instead (#open). */
const UNEVEN = 3;
/** One packet of silence in the file's own sound format, for gaps in copied sound (#fill): Opus's 20 ms CELT frame with
 * nothing coded, and AAC-LC's frame with no coefficients, the same at every sample rate (both checked by decoding them with
 * FFmpeg, 2026-12-16). Mono and stereo only. */
function quiet(cfg: AudioDecoderConfig): { data: Uint8Array; length: number } | null {
  const ch = cfg.numberOfChannels;
  if (ch !== 1 && ch !== 2) return null;
  if (cfg.codec === 'opus') return { data: new Uint8Array([ch === 1 ? 0xf8 : 0xfc, 0xff, 0xfe]), length: 0.02 };
  if (cfg.codec.toLowerCase() === 'mp4a.40.2') {
    return { data: new Uint8Array(ch === 1 ? [0x01, 0x18, 0x20, 0x07] : [0x21, 0x10, 0x04, 0x60, 0x8c, 0x1c]), length: 1024 / cfg.sampleRate };
  }
  return null;
}

/** Opus needs this much sound before a jump to settle; Firefox asks for the same when it seeks (MediaSourceDemuxer). */
const OPUS_PREROLL = 0.08;

/** A run's sound starts this long before the place asked for (#soundFrom). */
const LEAD = 0.1;
/** Decoded sound that starts this long after the last ended has silence put between (a run's first piece). */
const GAP = 0.001;

/** Silence is sent in short samples, so the encoder never holds a whole piece of it back (it keeps one sample in hand). */
const QUIET = 0.1;

/** Decoded sound as 16-bit stereo, mixed as Mediabunny's own resampler does, and 7.1 the same way: centre, sides and
 * backs at -3 dB, no LFE. (The resampler can't be used here: it holds 5 s back before letting any out, which a
 * continuous run would wait on.) Phones play stereo; two channels keep the work small. */
function stereo(mb: typeof import('mediabunny'), a: AudioSample) {
  const n = a.numberOfChannels, frames = a.numberOfFrames;
  const ch = (c: number) => { const b = new Float32Array(frames); a.copyTo(b, { planeIndex: c, format: 'f32-planar' }); return b; };
  const out = new Int16Array(frames * 2);
  const put = (k: number, l: number, r: number) => {
    out[k * 2] = Math.max(-32768, Math.min(32767, Math.round(l * 32768)));
    out[k * 2 + 1] = Math.max(-32768, Math.min(32767, Math.round(r * 32768)));
  };
  if (n === 1) { const m = ch(0); for (let k = 0; k < frames; k++) put(k, m[k]!, m[k]!); }
  else if (n === 4) { // L R SL SR
    const [l, r, sl, sr] = [0, 1, 2, 3].map(ch) as Float32Array[];
    for (let k = 0; k < frames; k++) put(k, 0.5 * (l![k]! + sl![k]!), 0.5 * (r![k]! + sr![k]!));
  } else if (n === 6) { // L R C LFE SL SR
    const [l, r, c, , sl, sr] = [0, 1, 2, -1, 4, 5].map((x) => (x < 0 ? null : ch(x)));
    for (let k = 0; k < frames; k++) put(k, l![k]! + Math.SQRT1_2 * (c![k]! + sl![k]!), r![k]! + Math.SQRT1_2 * (c![k]! + sr![k]!));
  } else if (n === 8) { // L R C LFE BL BR SL SR (FFmpeg's order, which the decoders keep; checked on a 7.1 E-AC-3 sample)
    const [l, r, c, , bl, br, sl, sr] = [0, 1, 2, -1, 4, 5, 6, 7].map((x) => (x < 0 ? null : ch(x)));
    for (let k = 0; k < frames; k++) {
      put(k, l![k]! + Math.SQRT1_2 * (c![k]! + sl![k]! + bl![k]!), r![k]! + Math.SQRT1_2 * (c![k]! + sr![k]! + br![k]!));
    }
  } else { const l = ch(0), r = ch(1); for (let k = 0; k < frames; k++) put(k, l[k]!, r[k]!); }
  return new mb.AudioSample({ data: out, format: 's16', numberOfChannels: 2, sampleRate: a.sampleRate, timestamp: a.timestamp });
}

export class PiecesFailure extends Error {
  constructor(public why: 'network_error' | 'decoder_error' | 'unsupported', message: string) { super(tidy(message)); }
}
/** A message without addresses: Mediabunny's name the file's, sign-in pass included. */
const tidy = (text: string) => text.replace(/\b(https?|blob):\/\/\S+/g, '(the file)');
/** Thrown at a step that belongs to a run a newer one replaced; never shown. */
class Stale extends Error {}
/** A read that failed for the network rather than for the file: a dropped connection, or the server's answer. */
const offline = (e: unknown) => e instanceof TypeError || !navigator.onLine || /^Error fetching /.test((e as Error)?.message ?? '');
/** Tries a failed read again a few times, then gives up, so a lost connection ends in the player's own retry rather than
 * waiting for ever (Mediabunny's default never stops). */
const retry = (n: number) => (n > 5 ? null : Math.min(8, 2 ** (n - 1)));
/** With the connection lost, what is loaded plays on and the next piece is tried again; the player is told only when less
 * than this is left to play (seconds). */
const LAST = 1;
/** How long to wait between tries while the connection is lost, unless the phone says it is back online sooner. */
const AGAIN = 5000;

let loading: Promise<typeof import('mediabunny')> | undefined;
/** Loads Mediabunny ahead of need, as the player opens (again next time if loading failed). */
export const warm = () => (loading ??= import('mediabunny').catch((e) => { loading = undefined; throw e; }));

/** Sound Mobale decodes itself (Mediabunny's FFmpeg-based extensions, run in a worker), by Mediabunny's codec name. */
const DECODERS: Record<string, () => Promise<void>> = {
  ac3: () => import('@mediabunny/ac3').then((m) => m.registerAc3Decoder()),
  eac3: () => import('@mediabunny/ac3').then((m) => m.registerAc3Decoder()),
  dts: () => import('@mediabunny/dts').then((m) => m.registerDtsDecoder()),
  truehd: () => import('@mediabunny/truehd').then((m) => m.registerTrueHdDecoder()),
};
/** The same in Silo's names, for telling the server (playback.ts). */
export const DECODED = ['ac3', 'eac3', 'dts', 'truehd'];
const ready: Record<string, Promise<void>> = {};
const once = (name: string, load: () => Promise<void>) => (ready[name] ??= load().catch((e) => { delete ready[name]; throw e; }));
const flac = () => once('flac', () => import('@mediabunny/flac-encoder').then((m) => m.registerFlacEncoder()));

/** Whether this browser can be fed pieces at all. */
export const canFeed = () => typeof MediaSource !== 'undefined';

export class Pieces {
  /** The file's first timestamp: its time 0 on the timeline. */
  first = 0;
  /** For Playback info: the picture's codec string, and whether Mobale decodes the sound itself. */
  picture = '';
  decodesSound = false;
  #video: HTMLVideoElement;
  #fail: (e: PiecesFailure) => void;
  #ms = new MediaSource();
  #sb!: SourceBuffer;
  #mb!: typeof import('mediabunny');
  #input!: import('mediabunny').Input;
  #net = keptFetch();
  #vt!: InputVideoTrack;
  #at: InputAudioTrack | null = null;
  #vs!: EncodedPacketSink;
  #as: EncodedPacketSink | null = null;
  #vcfg!: VideoDecoderConfig;
  #acfg: AudioDecoderConfig | null = null;
  #decode: AudioSampleSink | null = null; // set when the sound is decoded here and sent on as FLAC
  #quiet: { data: Uint8Array; length: number } | null = null; // silence for gaps in copied sound
  #hz = 48000; // the decoded sound's sample rate
  #gen = 0; // rises with every refill from a new place, so an older one stops
  #cursor: number | null = null; // where the next piece starts; null at the end
  #rate = 1e6; // bytes per second of the pieces so far
  #closed = false;
  #wake: (() => void) | null = null;
  /** For the player's sync readout: pieces added, starts from a new place, and how long building a piece took. */
  readonly stats = { pieces: 0, refills: 0, buildMs: 0, maxBuildMs: 0, lost: 0 };

  private constructor(video: HTMLVideoElement, fail: (e: PiecesFailure) => void) {
    this.#video = video;
    this.#fail = fail;
  }

  /** Opens `url` and attaches it to `video`; `audio` is the sound track's place among the file's sound tracks. `still`
   * says whether it is still wanted: an open overtaken by a newer one stops before it touches the video. */
  static async open(video: HTMLVideoElement, url: string, audio: number, fail: (e: PiecesFailure) => void, still: () => boolean) {
    const p = new Pieces(video, fail);
    await p.#open(url, audio, still);
    return p;
  }

  async #open(url: string, audio: number, still: () => boolean) {
    try {
      // Follows a redirect (the public demo's relay) once, rather than on every read.
      const [mb, first] = await Promise.all([warm(), fetch(url, { credentials: 'omit', headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(20000) })]);
      this.#mb = mb;
      if (!first.ok) throw new PiecesFailure('network_error', `The server answered ${first.status}.`);
      void first.body?.cancel();
      this.#input = new mb.Input({ source: new mb.UrlSource(first.url || url, { requestInit: { credentials: 'omit' }, getRetryDelay: retry, fetchFn: this.#net.fetch }), formats: mb.ALL_FORMATS });
      const v = await this.#input.getPrimaryVideoTrack();
      if (!v) throw new PiecesFailure('unsupported', 'The file has no picture.');
      this.#vt = v;
      const sounds = await this.#input.getAudioTracks();
      this.#at = sounds[audio] ?? (audio === 0 ? null : sounds[0] ?? null);
      if (audio > 0 && !sounds[audio]) throw new PiecesFailure('unsupported', `The file has no sound track ${audio + 1}.`);
      this.#vs = new mb.EncodedPacketSink(v);
      this.#as = this.#at && new mb.EncodedPacketSink(this.#at);
      const vcfg = await v.getDecoderConfig();
      if (!vcfg) throw new PiecesFailure('unsupported', 'The picture’s format isn’t known.');
      this.#vcfg = vcfg;
      this.#acfg = this.#at && (await this.#at.getDecoderConfig());
      if (this.#at && !this.#acfg) throw new PiecesFailure('unsupported', 'The sound’s format isn’t known.');
      const picture = await v.getCodecParameterString();
      this.picture = picture ?? '';
      let sound = this.#at && (await this.#at.getCodecParameterString());
      if (this.#at && sound && !MediaSource.isTypeSupported(`video/mp4; codecs="${picture},${sound}"`) && DECODERS[this.#at.codec!]) {
        await Promise.all([once(this.#at.codec!, DECODERS[this.#at.codec!]!), flac()]);
        this.#decode = new mb.AudioSampleSink(this.#at);
        this.decodesSound = true;
        this.#hz = await this.#at.getSampleRate();
        sound = 'flac';
      }
      // The browser plays only where both picture and sound are loaded, so copied sound that stops early would freeze the
      // picture at its end until the rest of the file was loaded (and a long file never is: the browser lets go of the
      // start to make room), and sound that starts late would never let play start. Gaps in copied sound are filled with
      // silent packets of its own format (#fill). Where there are none for it, such sound is decoded here and sent on as
      // FLAC with silence, as Dolby and DTS are; that needs the browser's own decoder, which Firefox for Android lacks.
      // Rare: a commentary or a track cut short.
      if (this.#at && sound && !this.#decode) this.#quiet = quiet(this.#acfg!);
      if (this.#at && sound && !this.#decode && !this.#quiet) {
        const [vFrom, vTo, aFrom, aTo] = await Promise.all([v.getFirstTimestamp(), v.computeDuration(), this.#at.getFirstTimestamp(), this.#at.computeDuration()]);
        if ((aTo < vTo - UNEVEN || aFrom > vFrom + UNEVEN) && (await this.#at.canDecode()) && MediaSource.isTypeSupported(`video/mp4; codecs="${picture},flac"`)) {
          await flac();
          this.#decode = new mb.AudioSampleSink(this.#at);
          this.#hz = await this.#at.getSampleRate();
          sound = 'flac';
        }
      }
      const type = `video/mp4; codecs="${[picture, sound].filter(Boolean).join(',')}"`;
      if (!MediaSource.isTypeSupported(type)) throw new PiecesFailure('unsupported', `This browser can’t play ${type}.`);
      this.first = await this.#input.getFirstTimestamp();
      const duration = await this.#input.computeDuration();
      if (!still()) throw new Stale();
      const src = URL.createObjectURL(this.#ms);
      this.#video.src = src;
      try { await new Promise((r) => this.#ms.addEventListener('sourceopen', r, { once: true })); } finally { URL.revokeObjectURL(src); }
      if (!still()) throw new Stale();
      this.#ms.duration = duration;
      this.#sb = this.#ms.addSourceBuffer(type);
    } catch (e) {
      this.close();
      throw e instanceof PiecesFailure || e instanceof Stale ? e : new PiecesFailure(offline(e) ? 'network_error' : 'decoder_error', `Couldn’t read the file: ${e}`);
    }
    this.#video.addEventListener('seeking', this.#seeking);
    this.#video.addEventListener('timeupdate', this.#poke);
  }

  /** Starts at `at` seconds of the file's own time. */
  start(at: number) {
    this.#refill(Math.max(this.first, at), true);
  }

  close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#gen++;
    this.#wake?.();
    this.#video.removeEventListener('seeking', this.#seeking);
    this.#video.removeEventListener('timeupdate', this.#poke);
    this.#input?.dispose();
    this.#net.close();
  }

  #poke = () => { this.#wake?.(); };

  /** A seek to a place already loaded and still being added to needs nothing; any other starts again from there. */
  #seeking = () => {
    const t = this.#video.currentTime;
    const b = this.#sb.buffered;
    for (let k = 0; k < b.length; k++) {
      if (t >= b.start(k) && t < b.end(k) - 0.5 && (this.#cursor === null || Math.abs(b.end(k) - this.#cursor) < 1)) return this.#poke();
    }
    this.#refill(t, false);
  };

  async #refill(at: number, first: boolean) {
    const mine = ++this.#gen;
    this.stats.refills++;
    this.#wake?.();
    // At once, so a seek back into what is loaded now starts again too: all of it goes before this run adds anything.
    this.#cursor = at;
    try {
      if (this.#sb.buffered.length) await this.#run(mine, () => this.#sb.remove(0, Infinity));
      let placed = !first;
      let short = true;
      const run = fresh();
      try {
        while (mine === this.#gen && this.#cursor !== null) {
          const ahead = this.#ahead();
          if (placed && ahead > Math.min(AHEAD, Math.max(PIECE * 2, AHEAD_BYTES / this.#rate))) {
            await new Promise<void>((r) => { this.#wake = r; setTimeout(r, 1000); });
            this.#wake = null;
            continue;
          }
          const t0 = performance.now();
          const p = await this.#tries(this.#cursor, short ? FIRST : PIECE, run, mine);
          if (mine !== this.#gen) return;
          this.stats.buildMs = Math.round(performance.now() - t0);
          this.stats.maxBuildMs = Math.max(this.stats.maxBuildMs, this.stats.buildMs);
          short = false;
          if (p.bytes.byteLength) await this.#put(p.bytes, mine);
          if (mine !== this.#gen) return;
          this.stats.pieces++;
          this.#rate = this.#rate * 0.7 + (p.bytes.byteLength / Math.max(0.5, (p.next ?? p.start + PIECE) - p.start)) * 0.3;
          this.#cursor = p.next;
          if (!placed) {
            placed = true;
            // The first key frame can be a little before the place asked for: start on what is there.
            const b = this.#sb.buffered;
            this.#video.currentTime = b.length && at < b.start(0) ? b.start(0) : at;
          }
        }
        if (mine === this.#gen && this.#cursor === null && this.#ms.readyState === 'open') {
          await this.#idle();
          if (mine === this.#gen && this.#ms.readyState === 'open') this.#ms.endOfStream();
        }
      } finally {
        run.hold?.close();
        void run.samples?.return().catch(() => {});
        if (run.out && run.out.state !== 'finalized' && run.out.state !== 'canceled') void run.out.cancel().catch(() => {});
      }
    } catch (e) {
      if (mine !== this.#gen || this.#closed || e instanceof Stale) return;
      this.close();
      this.#fail(e instanceof PiecesFailure ? e : new PiecesFailure(offline(e) ? 'network_error' : 'decoder_error', String(e)));
    }
  }

  /** `#piece`, again and again while the connection is lost and there is still something loaded to play: a short loss
   * then costs nothing, rather than all that was loaded (the player's own retry starts from nothing). */
  async #tries(from: number, span: number, run: Run, mine: number) {
    for (;;) {
      try { return await this.#piece(from, span, run, mine); }
      catch (e) {
        if (mine !== this.#gen || e instanceof Stale || e instanceof PiecesFailure || !offline(e) || this.#ahead() < LAST) throw e;
        this.stats.lost++;
        // A failed read may have ended the run's sound decoder part way: the next try starts it again at its piece.
        run.hold?.close();
        run.hold = null;
        void run.samples?.return().catch(() => {});
        run.samples = null;
        run.done = false;
        await new Promise<void>((r) => {
          const go = () => { clearTimeout(timer); removeEventListener('online', go); r(); };
          const timer = setTimeout(go, AGAIN);
          addEventListener('online', go);
        });
        if (mine !== this.#gen) throw new Stale();
      }
    }
  }

  /** Seconds loaded ahead of the playing place. */
  ahead() { return this.#ahead(); }
  #ahead() {
    const t = this.#video.currentTime;
    const b = this.#sb.buffered;
    for (let k = 0; k < b.length; k++) if (t >= b.start(k) - 0.5 && t < b.end(k)) return b.end(k) - t;
    return 0;
  }

  /** One piece from the key frame at or before `from`, up to the first key frame `span` seconds later, cut off the run's
   * MP4 as one fragment (the run's first piece brings the header too). Its sound starts right after the last piece's
   * (`heard`): the packet across a join goes in one piece only, since Firefox for Android plays a packet sent twice twice
   * (about 18 ms a join, a drift of 0.3%; measured on a Pixel, 2026-12-12). Packets are told apart by their place in
   * decode order, or by time where the file gives none (docs/research). */
  async #piece(from: number, span: number, run: Run, mine: number) {
    const heard = run.heard;
    const stale = () => { if (mine !== this.#gen) throw new Stale(); };
    const mb = this.#mb;
    const key = (await this.#vs.getKeyPacket(from)) ?? (await this.#vs.getFirstPacket());
    if (!key) throw new PiecesFailure('decoder_error', 'The file has no pictures.');
    const pictures: EncodedPacket[] = [];
    let next: number | null = null;
    for await (const p of this.#vs.packets(key)) {
      if (p.type === 'key' && p.timestamp >= key.timestamp + span) { next = p.timestamp; break; }
      pictures.push(p);
    }
    stale();
    const sound: EncodedPacket[] = [];
    const decoded: AudioSample[] = [];
    let d = 0; // decoded samples handed on: the rest are closed here, however the piece ends
    try {
      if (this.#decode) {
        // Exactly from this piece's start to the next one's, so the sound of two pieces neither overlaps nor leaves a gap.
        const last = pictures.at(-1);
        const end = next ?? (last ? last.timestamp + last.duration : key.timestamp);
        // A run's sound starts where play starts (#soundFrom), with silence from the key frame up to there.
        run.samples ??= this.#decode.samples(this.#soundFrom(key.timestamp, from), Infinity);
        let rate = this.#hz, reached = key.timestamp, heardAny = false;
        // Silence from where the sound so far ends up to `to`: the sound track must go on, or the browser waits for it.
        const silence = (to: number) => {
          for (let left = Math.round((to - reached) * rate); left > 0 && Number.isFinite(left);) {
            const frames = Math.min(left, Math.round(rate * QUIET));
            decoded.push(new mb.AudioSample({ data: new Int16Array(frames * 2), format: 's16', numberOfChannels: 2, sampleRate: rate, timestamp: reached }));
            reached += frames / rate;
            left -= frames;
          }
        };
        while (!run.done) {
          const a = run.hold ?? (await run.samples.next()).value;
          run.hold = null;
          if (!a) { run.done = true; break; }
          rate = a.sampleRate;
          const from = a.timestamp, to = from + a.numberOfFrames / rate;
          if (from >= end) { run.hold = a; break; }
          const head = Math.max(0, Math.round((key.timestamp - from) * rate)), tail = Math.min(a.numberOfFrames, Math.round((end - from) * rate));
          if (to > end) run.hold = a.clone(); // the rest belongs to the next piece
          if (tail <= head) { a.close(); continue; }
          if (from + head / rate - reached > GAP) silence(from + head / rate); // a run's first sound starts after its key frame
          const part = head === 0 && tail === a.numberOfFrames ? a : a.trim(head, tail);
          try { decoded.push(stereo(mb, part)); } finally { part.close(); if (part !== a) a.close(); }
          heardAny = true;
          reached = from + tail / rate;
          if (to >= end) break;
        }
        // Where there is no sound (it ended before the picture, starts later, or starts after this piece), silence.
        if (!heardAny || run.done) silence(end);
      } else if (this.#as) {
        // A new run (a start or a jump) starts its sound where play starts (#soundFrom), a little earlier for Opus, so its
        // decoder has settled by then.
        const back = !heard && this.#at!.codec === 'opus' ? OPUS_PREROLL : 0;
        const a0 = (await this.#as.getPacket((heard ? key.timestamp : this.#soundFrom(key.timestamp, from)) - back)) ?? (await this.#as.getFirstPacket());
        if (a0) for await (const p of this.#as.packets(a0)) {
          if (next !== null && p.timestamp >= next) break;
          const sent = heard && (p.sequenceNumber >= 0 && heard.seq >= 0 ? p.sequenceNumber <= heard.seq : p.timestamp < heard.end - 1e-4);
          if (!sent) sound.push(p);
        }
        if (this.#quiet) {
          const last = pictures.at(-1);
          const end = next ?? (last ? last.timestamp + last.duration : key.timestamp);
          sound.splice(0, Infinity, ...this.#fill(sound, heard ? heard.end : this.#soundFrom(key.timestamp, from), end));
        }
      }
      stale();
      const first = !run.out;
      if (!run.out) await this.#begin(run);
      // Both tracks in time order, the pictures kept in their own (decode) order.
      let v = 0, a = 0;
      while (v < pictures.length || a < sound.length || d < decoded.length) {
        const vt = v < pictures.length ? pictures[v]!.timestamp : Infinity;
        const at = a < sound.length ? sound[a]!.timestamp : d < decoded.length ? decoded[d]!.timestamp : Infinity;
        if (vt <= at) {
          await run.video!.add(pictures[v]!, first && v === 0 ? { decoderConfig: this.#vcfg } : undefined);
          v++;
        } else if (a < sound.length) {
          await run.copied!.add(sound[a]!, first && a === 0 ? { decoderConfig: this.#acfg! } : undefined);
          a++;
        } else {
          await run.flac!.add(decoded[d]!);
          decoded[d++]!.close();
        }
      }
      stale();
      if (next === null) await run.out!.finalize(); // the encoder lets go of the sound it still holds
      // The header goes out with the first fragment, which needs the FLAC setup from the encoder's first packet; in the
      // rare piece too short to have one yet, the next piece carries this one's too.
      else if (!this.#decode || run.encoded) await this.#cut(run);
    } finally {
      for (; d < decoded.length; d++) decoded[d]!.close();
    }
    stale();
    const last = sound.at(-1);
    run.heard = last ? { seq: last.sequenceNumber, end: last.timestamp + last.duration } : heard;
    const size = run.bytes.reduce((n, b) => n + b.byteLength, 0), bytes = new Uint8Array(size);
    let o = 0;
    for (const b of run.bytes) { bytes.set(b, o); o += b.byteLength; }
    run.bytes = [];
    return { bytes, start: key.timestamp, next };
  }

  /** Copied sound with silent packets wherever it leaves a gap of a packet or more: from `from` (where the sound sent so
   * far ends, or a run's start) up to the first packet, between packets, and after the last up to the piece's end `to`
   * (sound that starts later, or has ended). */
  #fill(sound: EncodedPacket[], from: number, to: number) {
    const q = this.#quiet!, out: EncodedPacket[] = [];
    let at = from;
    const gap = (until: number) => {
      // Whole packets, the last overlapping or short of `until` by under half of one; always starting before `until`.
      const n = until - at >= q.length * 0.75 ? Math.max(1, Math.round((until - at) / q.length)) : 0;
      for (let k = 0; k < n; k++) out.push(new this.#mb.EncodedPacket(q.data, 'key', at + k * q.length, q.length));
    };
    for (const p of sound) {
      gap(p.timestamp);
      out.push(p);
      at = Math.max(at, p.timestamp + p.duration);
    }
    gap(to);
    return out;
  }

  /** Where a run's sound starts: just before the place asked for rather than at the key frame before it, since play
   * starts there (the picture from the key frame is only decoded, never shown). The sound's own search from the key
   * frame's time read the file again from an earlier index entry: 9 MB and 3.5 s on the demo's DTS file, on every
   * jump (measured 2026-12-16); at the place asked for, it finds what the picture's search has just read. */
  #soundFrom(key: number, asked: number) { return Math.max(key, asked - LEAD); }

  /** Opens the run's MP4. Fragments are cut by hand, one per piece (`#cut`), never by Mediabunny on its own. */
  async #begin(run: Run) {
    const mb = this.#mb;
    const keep = (data: Uint8Array) => { run.bytes.push(data.slice()); };
    const out = new mb.Output({
      format: new mb.Mp4OutputFormat({ fastStart: 'fragmented', minimumFragmentDuration: Infinity, onFtyp: keep, onMoov: keep, onMoof: keep, onMdat: keep }),
      target: new mb.NullTarget(),
    });
    out.setMetadataTags({ creationTime: MADE });
    run.out = out;
    run.video = new mb.EncodedVideoPacketSource(this.#vt.codec!);
    // Each track's setup is given up front, so the header never waits for a packet.
    out.addVideoTrack(run.video, { decoderConfig: this.#vcfg });
    if (this.#decode) {
      run.flac = new mb.AudioSampleSource({ codec: 'flac', onEncodedPacket: () => { run.encoded++; } });
      out.addAudioTrack(run.flac);
    } else if (this.#at) {
      run.copied = new mb.EncodedAudioPacketSource(this.#at.codec!);
      out.addAudioTrack(run.copied, { decoderConfig: this.#acfg! });
    }
    await out.start();
  }

  /** Ends the run's current fragment here, with everything added so far. Mediabunny's HLS writer does the same, through
   * the same internal call (there is no public one yet). */
  async #cut(run: Run) {
    const muxer = (run.out as unknown as { _muxer?: { forceFragmentFinalization?: () => Promise<void> } })._muxer;
    if (typeof muxer?.forceFragmentFinalization !== 'function') throw new PiecesFailure('decoder_error', 'This version of Mediabunny can’t cut fragments.');
    await muxer.forceFragmentFinalization();
  }

  /** Adds a piece; when the browser is full, lets go of what was played long ago and tries again. */
  async #put(bytes: Uint8Array, mine: number) {
    for (let tries = 0; ; tries++) {
      try {
        const t = this.#video.currentTime;
        if (this.#sb.buffered.length && t - this.#sb.buffered.start(0) > BEHIND * 2) await this.#run(mine, () => this.#sb.remove(0, t - BEHIND));
        await this.#run(mine, () => this.#sb.appendBuffer(bytes as BufferSource));
        return;
      } catch (e) {
        if ((e as DOMException)?.name !== 'QuotaExceededError' || tries > 4) throw e;
        const t = this.#video.currentTime;
        if (t - 2 <= 0) throw e; // nothing played long enough ago to let go of
        await this.#run(mine, () => this.#sb.remove(0, t - 2));
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  #idle() { return this.#sb.updating ? new Promise<void>((r) => this.#sb.addEventListener('updateend', () => r(), { once: true })) : Promise.resolve(); }

  /** Changes the SourceBuffer for run `mine`: waits until it is free, and does nothing (Stale) once a newer run has begun,
   * so a run that was replaced while it waited never adds to or takes from the next one's. */
  async #run(mine: number, act: () => void) {
    while (this.#sb.updating) await this.#idle();
    if (mine !== this.#gen) throw new Stale();
    return new Promise<void>((resolve, reject) => {
      const done = () => { this.#sb.removeEventListener('error', bad); resolve(); };
      const bad = () => { this.#sb.removeEventListener('updateend', done); reject(new PiecesFailure('decoder_error', 'The browser refused a piece.')); };
      this.#sb.addEventListener('updateend', done, { once: true });
      this.#sb.addEventListener('error', bad, { once: true });
      try { act(); } catch (e) { this.#sb.removeEventListener('updateend', done); this.#sb.removeEventListener('error', bad); reject(e); }
    });
  }
}
