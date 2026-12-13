// Plays an original file through Media Source: Mediabunny reads it from the server in ranges and rewrites it, without
// converting anything, into short MP4 pieces for the phone's own player (docs/plan-local-repackaging.md).
// Firefox for Android needs it for Matroska, which it otherwise downloads whole, and for a sound track other than
// the first. Pieces fed this way also never crackle as Silo's repackaged streams do there (silo-server issue 2441).
// Sound the phone can't play (Dolby, DTS) is decoded here and turned into stereo FLAC; the picture is never converted.
import type { AudioSample, AudioSampleSink, EncodedPacket, EncodedPacketSink, InputAudioTrack, InputVideoTrack } from 'mediabunny';

/** Seconds per piece: from one key frame to the first key frame at least this far on. The first after a jump is short,
 * so the picture comes back sooner. */
const PIECE = 6;
const FIRST = 2;
/** How far ahead to keep, at most, in seconds and in bytes (Firefox keeps about 100 MB per video). */
const AHEAD = 30;
const AHEAD_BYTES = 60e6;
/** How much already played to keep, for a short step back. */
const BEHIND = 20;

/** A fixed date in every header, so equal headers are equal bytes (Mediabunny writes the time of writing otherwise). */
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
}
/** Opus needs this much sound before a jump to settle; Firefox asks for the same when it seeks (MediaSourceDemuxer). */
const OPUS_PREROLL = 0.08;

/** Splits an MP4 into its header (`ftyp` + `moov`: the initialization segment) and the rest (`moof` + `mdat` pairs). */
function split(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  while (at + 8 <= bytes.byteLength) {
    const size = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (type !== 'ftyp' && type !== 'moov') break;
    at += size;
  }
  return { init: bytes.subarray(0, at), media: bytes.subarray(at) };
}
const same = (a: Uint8Array | null, b: Uint8Array) => !!a && a.byteLength === b.byteLength && a.every((x, k) => x === b[k]);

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
  #video: HTMLVideoElement;
  #fail: (e: PiecesFailure) => void;
  #ms = new MediaSource();
  #sb!: SourceBuffer;
  #mb!: typeof import('mediabunny');
  #input!: import('mediabunny').Input;
  #vt!: InputVideoTrack;
  #at: InputAudioTrack | null = null;
  #vs!: EncodedPacketSink;
  #as: EncodedPacketSink | null = null;
  #vcfg!: VideoDecoderConfig;
  #acfg: AudioDecoderConfig | null = null;
  #decode: AudioSampleSink | null = null; // set when the sound is decoded here and sent on as FLAC
  #hz = 48000; // the decoded sound's sample rate
  #gen = 0; // rises with every refill from a new place, so an older one stops
  #cursor: number | null = null; // where the next piece starts; null at the end
  #rate = 1e6; // bytes per second of the pieces so far
  #closed = false;
  #wake: (() => void) | null = null;
  /** The header the SourceBuffer has: a piece's own is sent only when it differs (a new track setup or time base). */
  #init: Uint8Array | null = null;
  /** For the player's sync readout: pieces added, starts from a new place, and how long building a piece took. */
  readonly stats = { pieces: 0, refills: 0, buildMs: 0, maxBuildMs: 0 };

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
      this.#input = new mb.Input({ source: new mb.UrlSource(first.url || url, { requestInit: { credentials: 'omit' }, getRetryDelay: retry }), formats: mb.ALL_FORMATS });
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
      let sound = this.#at && (await this.#at.getCodecParameterString());
      if (this.#at && sound && !MediaSource.isTypeSupported(`video/mp4; codecs="${picture},${sound}"`) && DECODERS[this.#at.codec!]) {
        await Promise.all([once(this.#at.codec!, DECODERS[this.#at.codec!]!), flac()]);
        this.#decode = new mb.AudioSampleSink(this.#at);
        this.#hz = await this.#at.getSampleRate();
        sound = 'flac';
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
      const run: Run = { heard: null, samples: null, hold: null, done: false };
      try {
        while (mine === this.#gen && this.#cursor !== null) {
          const ahead = this.#ahead();
          if (placed && ahead > Math.min(AHEAD, Math.max(PIECE * 2, AHEAD_BYTES / this.#rate))) {
            await new Promise<void>((r) => { this.#wake = r; setTimeout(r, 1000); });
            this.#wake = null;
            continue;
          }
          const t0 = performance.now();
          const p = await this.#piece(this.#cursor, short ? FIRST : PIECE, run, mine);
          if (mine !== this.#gen) return;
          this.stats.buildMs = Math.round(performance.now() - t0);
          this.stats.maxBuildMs = Math.max(this.stats.maxBuildMs, this.stats.buildMs);
          short = false;
          // One header for the whole run, then only fragments; a piece brings its own when its setup differs.
          const { init, media } = split(p.bytes);
          const fresh = !same(this.#init, init);
          await this.#put(fresh ? p.bytes : media, mine);
          if (fresh) this.#init = init.slice();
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
      }
    } catch (e) {
      if (mine !== this.#gen || this.#closed || e instanceof Stale) return;
      this.close();
      this.#fail(e instanceof PiecesFailure ? e : new PiecesFailure(offline(e) ? 'network_error' : 'decoder_error', String(e)));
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

  /** One piece from the key frame at or before `from`, up to the first key frame `span` seconds later. Its sound starts
   * right after the last piece's (`heard`): the packet across a join goes in one piece only, since Firefox for Android
   * plays a packet sent twice twice (about 18 ms a join, a drift of 0.3%; measured on a Pixel, 2026-12-12). Packets
   * are told apart by their place in decode order, or by time where the file gives none (docs/research). */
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
    let out: import('mediabunny').Output | null = null;
    try {
      if (this.#decode) {
        // Exactly from this piece's start to the next one's, so the sound of two pieces neither overlaps nor leaves a gap.
        const last = pictures.at(-1);
        const end = next ?? (last ? last.timestamp + last.duration : key.timestamp);
        run.samples ??= this.#decode.samples(key.timestamp, Infinity);
        let rate = 0, reached = key.timestamp;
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
          if (head === 0 && tail === a.numberOfFrames) decoded.push(a);
          else { decoded.push(a.trim(head, tail)); a.close(); }
          reached = from + tail / rate;
          if (to >= end) break;
        }
        // Where there is no sound (it ended before the picture, or starts later), silence: every piece must carry the
        // sound track, or the browser refuses it ("Initialization segment misses expected flac track").
        if (!decoded.length || run.done) {
          rate ||= this.#hz;
          const at = decoded.length ? reached : key.timestamp, frames = Math.round((end - at) * rate);
          if (frames > 0 && Number.isFinite(frames)) decoded.push(new mb.AudioSample({ data: new Int16Array(frames * 2), format: 's16', numberOfChannels: 2, sampleRate: rate, timestamp: at }));
        }
      } else if (this.#as) {
        // A new run (a start or a jump) begins a little earlier, so an Opus decoder has settled by the key frame.
        const back = !heard && this.#at!.codec === 'opus' ? OPUS_PREROLL : 0;
        const a0 = (await this.#as.getPacket(key.timestamp - back)) ?? (await this.#as.getFirstPacket());
        if (a0) for await (const p of this.#as.packets(a0)) {
          if (next !== null && p.timestamp >= next) break;
          const sent = heard && (p.sequenceNumber >= 0 && heard.seq >= 0 ? p.sequenceNumber <= heard.seq : p.timestamp < heard.end - 1e-4);
          if (!sent) sound.push(p);
        }
      }
      stale();
      out = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'fragmented' }), target: new mb.BufferTarget() });
      out.setMetadataTags({ creationTime: MADE });
      const vsrc = new mb.EncodedVideoPacketSource(this.#vt.codec!);
      // Each track's setup is given up front, so a piece without sound (after the sound has ended) keeps the same header.
      out.addVideoTrack(vsrc, { decoderConfig: this.#vcfg });
      const asrc = this.#at && !this.#decode ? new mb.EncodedAudioPacketSource(this.#at.codec!) : null;
      // Phones play stereo: two channels keep the work and the pieces small.
      const fsrc = this.#decode ? new mb.AudioSampleSource({ codec: 'flac', transform: { numberOfChannels: 2, sampleFormat: 's16' } }) : null;
      if (asrc) out.addAudioTrack(asrc, { decoderConfig: this.#acfg! });
      if (fsrc) out.addAudioTrack(fsrc);
      await out.start();
      // Both tracks in time order, the pictures kept in their own (decode) order.
      let v = 0, a = 0;
      while (v < pictures.length || a < sound.length || d < decoded.length) {
        const vt = v < pictures.length ? pictures[v]!.timestamp : Infinity;
        const at = a < sound.length ? sound[a]!.timestamp : d < decoded.length ? decoded[d]!.timestamp : Infinity;
        if (vt <= at) {
          await vsrc.add(pictures[v]!, v === 0 ? { decoderConfig: this.#vcfg } : undefined);
          v++;
        } else if (a < sound.length) {
          await asrc!.add(sound[a]!, a === 0 ? { decoderConfig: this.#acfg! } : undefined);
          a++;
        } else {
          await fsrc!.add(decoded[d]!);
          decoded[d++]!.close();
        }
      }
      await out.finalize();
    } catch (e) {
      if (out && out.state !== 'finalized') await out.cancel().catch(() => {});
      throw e;
    } finally {
      for (; d < decoded.length; d++) decoded[d]!.close();
    }
    const last = sound.at(-1);
    run.heard = last ? { seq: last.sequenceNumber, end: last.timestamp + last.duration } : heard;
    return { bytes: new Uint8Array((out.target as import('mediabunny').BufferTarget).buffer!), start: key.timestamp, next };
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
