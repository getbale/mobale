<script lang="ts">
  // The player (demo/player.html, approved). Layout and gestures after Silo's Android player.
  import type HlsType from 'hls.js';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { ask, early, watchPath } from '../lib/ahead.ts';
  import { api, ApiError, art, explain, media, offline, passing, query, words as file } from '../lib/api.svelte.ts';
  import { piecesFor, Viewing, whole, type Change } from '../lib/playback.ts';
  import { Pieces, PiecesFailure, warm } from '../lib/pieces.ts';
  import { pictureDecoder, picturePart, typicalCodec } from '../lib/decoder.ts';
  import SyncReadout from '../ui/SyncReadout.svelte';
  import { cues, pick, shown, type Cue } from '../lib/subtitles.ts';
  import { follow, type Way } from '../lib/held.ts';
  import { clock, code, DOT, language } from '../lib/text.ts';
  import type { Chapter, Episode, Marker, Plan, Season, Subtitle, Track, Trickplay, Watch, WatchVersion } from '../lib/types.ts';
  import { reach, whenBack } from '../lib/reach.svelte.ts';
  import { resumeAt } from '../lib/playRules.ts';
  import { playSettings } from '../lib/playSettings.svelte.ts';
  import { Skips, type IntroMode, type SkipButton } from '../lib/skips.ts';
  import { choose as whatPlays, startsOver, type Pick } from '../lib/versions.ts';
  import { prefsFor, saveAudio, savePlayerSubtitles } from '../lib/trackPrefs.ts';
  import { turnTo, ui, upright, type Play } from '../lib/ui.svelte.ts';
  import Icon from '../ui/Icon.svelte';

  let { first }: { first: Play } = $props();
  const saved = (k: string, or: string) => { try { return localStorage.getItem(`mobale.${k}`) ?? or; } catch { return or; } };
  const keep = (k: string, v: string) => { try { localStorage.setItem(`mobale.${k}`, v); } catch { /* until the page closes */ } };

  let video: HTMLVideoElement;
  let bar = $state<HTMLDivElement>();
  let w = $state(innerWidth);
  let h = $state(innerHeight);
  const tall = $derived(w < h);

  // ---- what is playing
  let viewing: Viewing | null = null;
  let hls: HlsType | null = null;
  let hlsPicture = ''; // the codec string of the picture hls.js feeds, for Playback info
  let fed: Pieces | null = null; // an original file Mobale feeds to the player itself
  let turn = 0; // rises with everything newly opened, so answers to earlier questions are dropped
  let what = $state.raw<Watch | null>(null);
  let version: WatchVersion | null = null;
  let chosen: Pick | undefined;
  let id = '';
  let starting = $state('Starting');
  let loading = $state(true);
  let problem = $state('');
  let lost = false; // the server or the network was gone: the film goes on by itself once the server answers (spec ST-2a)
  // The viewer paused it, or the phone did (a call, headphones pulled out): loaded anew, it stays paused. A pause that comes
  // with an error or an end is the browser's own and doesn't count.
  let rests = false;
  let offset = 0; // player time + offset = time in the title
  let t = $state(0);
  let length = $state(0);
  let buffered = $state(0);
  let on = $state(false);
  let waiting = $state(false);
  let wanted: number | null = null; // where a seek is heading
  let recovered = 0;
  let sent = 0;
  let subtitles = $state.raw<Subtitle[]>([]);
  let subtitle = $state.raw<Subtitle | null>(null);
  let lines: Cue[] = [];
  let words = $state('');
  let marks: Marker[] = [];
  let pictures = $state.raw<Trickplay | null>(null);
  let next = $state.raw<Episode | null>(null);
  let before = $state.raw<Episode | null>(null); // the episode before, for the previous episode button
  let chapters = $state.raw<Chapter[]>([]);
  let quality = $state('auto');
  let speed = $state(1);
  let delay = $state(0);
  let size = $state(saved('subsize', 'Normal'));
  const atEnd = $derived(playSettings.now.next.value); // what happens at an episode's end
  const intros = $derived(playSettings.now.intros.value);
  let fill = $state(false);
  let sleepAt = $state(0);

  // Until the first picture, where the viewer had stopped: leaving then changes nothing (spec PL-10).
  let pictured = false;
  let leftAt = 0;
  const place = () => (pictured ? t : leftAt);

  const eyebrow = $derived(what?.type === 'episode' ? [what.series_title, code(what.season_number, what.episode_number)].filter(Boolean).join(DOT) : '');
  const bg = $derived(art(first.backdrop));

  async function open(content: string, fromStart: boolean, at?: number) {
    const mine = ++turn;
    const last = viewing;
    viewing = null;
    tell('playing');
    if (last) void last.stop(place());
    detach();
    if (content !== id) rests = false;
    id = content;
    pictured = false; leftAt = at ?? 0;
    playSettings.look().catch(() => { /* as they were */ });
    loading = true; problem = ''; starting = at ? `Resuming at ${clock(at)}` : 'Starting';
    subtitles = []; subtitle = null; lines = []; words = ''; marks = []; pictures = null; next = null; before = null; chapters = []; nextUp = false; nextNo = false; around = null; cameFrom = null; skips = new Skips(); skipping = null;
    try {
      const got = await ask<Watch>(watchPath(content, first.library));
      if (mine !== turn) return;
      what = got;
      const u = got.user_data;
      const files = got.versions ?? [];
      // The edition, version and tracks chosen on the title page, else Auto (spec ui-pages B.1 item 2).
      chosen = content === first.id ? first.pick : undefined;
      version = whatPlays(files, got.playback_variants, chosen, u?.last_file_id).version as WatchVersion | null;
      if (!version) throw new ApiError(404, 'There’s no video for this yet.');
      length = version.duration_seconds ?? 0;
      const stopped = leftAt = at ?? u?.position_seconds ?? 0;
      const resumes = !fromStart && !!u?.position_seconds && (u.is_in_progress || !u.played) && u.position_seconds < (length || Infinity) - 5
        && !startsOver(files, got.playback_variants, version, u);
      const from = at ?? (resumes ? resumeAt(u.position_seconds!) : 0);
      t = from;
      if (from) starting = `Resuming at ${clock(from)}`;
      const heard = chosen?.audio !== undefined && chosen.audio < (version.audio_tracks?.length ?? 0) ? chosen.audio : undefined;
      const v = await Viewing.start(version, from, quality, Math.min(screen.width, screen.height) * devicePixelRatio, heard);
      if (mine !== turn) return void v.stop(stopped);
      viewing = v;
      sent = Date.now();
      version = files.find((x) => x.file_id === v.plan.effective_media_file_id) ?? version;
      marks = version.marker_segments ?? [];
      chapters = [...(version.chapters ?? [])].sort((a, b) => a.start_seconds - b.start_seconds);
      await attach(from);
      firstSubtitle(got);
      void extras(mine, got, version);
      nowPlaying();
    } catch (e) {
      if (mine === turn) stuck(explain(e), e);
    }
  }
  async function extras(mine: number, got: Watch, v: WatchVersion) {
    if (got.type === 'episode' && got.series_id) around = lookAround(mine, got);
    if (v.trickplay_available) {
      const p = await api<Trickplay>(`/watch/${encodeURIComponent(got.content_id)}/trickplay?${query({ file_id: v.file_id })}`).catch(() => null);
      if (mine === turn) pictures = p;
    }
  }
  /** The episodes before and after this one. False: the server didn't say. */
  async function lookAround(mine: number, got: Watch): Promise<boolean> {
    try {
      const series = `/catalog/series/${encodeURIComponent(got.series_id!)}/seasons`;
      const inside = { library_id: first.library };
      const read = async (n: number) => (await api<{ items: Episode[] }>(`${series}/${n}/episodes?${query({ still_width: 640, ...inside })}`)).items;
      const list = await read(got.season_number!);
      const at = list.findIndex((e) => e.content_id === got.content_id);
      let after = list[at + 1];
      let earlier = at > 0 ? list[at - 1] : undefined;
      // Across seasons, both ways; specials (season 0) are left out.
      if ((!after || !earlier) && got.season_number) {
        const all = (await api<{ items: Season[] }>(`${series}?${query({ include_artwork: 'false', ...inside })}`)).items.map((x) => x.season_number).filter((x) => x > 0).sort((a, b) => a - b);
        const n = all.find((x) => x > got.season_number!);
        if (!after && n) after = (await read(n))[0];
        const p = all.filter((x) => x < got.season_number!).pop();
        if (!earlier && p) earlier = (await read(p)).at(-1);
      }
      if (mine === turn) { if (after) next = after; if (earlier) before = earlier; }
      return true;
    } catch { return false; }
  }

  // ---- the stream
  /** What the phone's own controls say. Firefox for Android turns the screen sideways whenever this changes (main.ts), so a
   * picture turned upright counts as playing while it is looked at. So does a video loaded anew (a seek, another sound). */
  let said: MediaSessionPlaybackState = 'none';
  const firefox = /firefox/i.test(navigator.userAgent) && /android/i.test(navigator.userAgent);
  function tell(to: MediaSessionPlaybackState) {
    said = to;
    const still = firefox && to === 'paused' && way === 'portrait' && !!document.fullscreenElement && !document.hidden;
    if (navigator.mediaSession) navigator.mediaSession.playbackState = still ? 'playing' : to;
  }
  function detach() {
    hls?.destroy();
    hls = null;
    hlsPicture = '';
    fed?.close();
    fed = null;
    if (video) { video.removeAttribute('src'); video.load(); }
    buffered = 0;
  }
  async function attach(to: number) {
    const mine = turn;
    const plan = viewing!.plan;
    delivery = plan.delivery;
    detach();
    const url = media(plan.stream.url);
    subtitles = plan.subtitle.inventory.filter((s) => !s.unplayable);
    length = plan.source.duration_seconds ?? length;
    waiting = true;
    wanted = to;
    offset = plan.timeline.timeline_offset_seconds;
    const start = plan.timeline.player_start_seconds;
    if (plan.stream.protocol === 'hls') {
      const { default: Hls } = await import('hls.js');
      if (mine !== turn || viewing?.plan !== plan) return;
      if (Hls.isSupported()) {
        hls = new Hls({ startPosition: start, maxBufferLength: 60, backBufferLength: 30 });
        let nudged = false;
        hls.on(Hls.Events.ERROR, (_, e) => {
          if (!e.fatal) return;
          if (e.type === Hls.ErrorTypes.MEDIA_ERROR && !nudged) { nudged = true; hls?.recoverMediaError(); }
          else void failed(e.type === Hls.ErrorTypes.MEDIA_ERROR ? 'decoder_error' : 'network_error');
        });
        hls.on(Hls.Events.BUFFER_CODECS, (_, d) => { hlsPicture = picturePart((d.video ?? d.audiovideo)?.codec) || hlsPicture; });
        hls.loadSource(url);
        hls.attachMedia(video);
        return ready();
      }
    }
    if (piecesFor(plan, version)) {
      let p: Pieces;
      try {
        p = await Pieces.open(video, url, plan.selected_tracks.audio?.index ?? 0, (e) => {
          console.warn('Mobale: pieces', e.message);
          if (fed === p) { fed = null; void failed(e.why === 'network_error' ? 'network_error' : 'decoder_error'); }
        }, () => mine === turn && viewing?.plan === plan);
      } catch (e) {
        if (!(e instanceof PiecesFailure)) return; // overtaken by a newer start
        console.warn('Mobale: pieces', e.message);
        if (mine === turn && viewing?.plan === plan) void failed((e as { why?: string }).why === 'network_error' ? 'network_error' : 'decoder_error');
        return;
      }
      if (mine !== turn || viewing?.plan !== plan) return p.close();
      fed = p;
      // The file's own time starts at its first timestamp (protocol v3 §5), as in the loadedmetadata case below.
      offset -= p.first;
      p.start(start + p.first);
      return ready();
    }
    video.addEventListener('loadedmetadata', () => {
      if (viewing?.plan !== plan) return;
      // A Matroska file may not count from 0 (protocol v3 §5).
      if (plan.delivery === 'original_http') offset -= video.currentTime;
      if (start) video.currentTime = start - (plan.delivery === 'original_http' ? offset - plan.timeline.timeline_offset_seconds : 0);
    }, { once: true });
    video.src = url;
    ready();
  }
  /** The stream is there: it plays, or shows its picture when the viewer had paused it, as in Silo's app. */
  function ready() {
    if (!rests) return go();
    video.playbackRate = speed;
    on = waiting = false;
    tell('paused');
    if (loading) { loading = false; show(true); report(); }
  }
  function go() {
    rests = false;
    video.playbackRate = speed;
    // A browser that won't start by itself shows Play instead.
    video.play().catch((e) => { if (e?.name === 'NotAllowedError') { loading = false; show(true); tell('paused'); } });
  }
  async function failed(why: string) {
    const at = wanted ?? t;
    if (!viewing || problem) return;
    if (recovered++ < 3) return change('failure_recovery', at, undefined, why);
    viewing.stop(pictured ? at : leftAt);
    viewing = null;
    detach();
    stuck('This video stopped playing.');
  }
  /** No film, and why. When the server or the network was gone, it goes on by itself once the server answers again. */
  function stuck(why: string, e?: unknown) {
    const mine = turn;
    problem = why;
    tell('none');
    lost = offline(e);
    if (lost) void reach.missed(e);
    else if (passing(e)) void reach.look().then((here) => { if (!here && mine === turn) lost = true; });
  }
  async function change(op: Change, at: number, tracks?: { audio?: Track; subtitle?: Track }, why?: string) {
    const v = viewing;
    if (!v) return;
    waiting = true;
    wanted = at;
    tell('playing');
    try {
      await v.change(op, at, tracks, why);
      if (viewing === v) await attach(at);
    } catch (e) { if (viewing === v) gone(e, at); }
  }
  /** The server no longer has this viewing: ended there (410), or run out (404). */
  function gone(e: unknown, at: number) {
    const status = e instanceof ApiError ? e.status : 0;
    if (status === 410) { ui.say('Stopped by the server'); return leave(); }
    if (status === 404 && recovered++ < 3) return void open(id, false, at);
    detach();
    stuck(explain(e), e);
  }
  function report() {
    const v = viewing;
    if (!v || loading) return;
    sent = Date.now();
    v.progress(t, !on).catch((e) => { if (viewing === v && e instanceof ApiError && (e.status === 404 || e.status === 410)) gone(e, t); });
  }
  function seek(to: number) {
    const v = viewing;
    if (!v) return;
    const at = Math.max(0, Math.min((length || Infinity) - 1, to));
    t = at;
    wanted = at;
    leftAt = at;
    let have = v.plan.timeline.can_seek_anywhere;
    for (let k = 0; k < video.buffered.length; k++) have ||= at - offset >= video.buffered.start(k) && at - offset <= video.buffered.end(k);
    if (have) video.currentTime = at - offset;
    else void change('seek_reanchor', at);
  }
  function toggle() { if (video.paused) go(); else { rests = true; video.pause(); } }
  function ended() {
    // A stream cut short is not the end.
    if (length && t < length - 15) return void change('seek_reanchor', t);
    over();
  }
  /** At the end, or a skip to it: the next episode, its card waiting to be answered, or back to the page. */
  async function over() {
    if (!next && around && !nextNo && atEnd !== 'off' && !(await nextKnown())) return;
    if (!next || nextNo || atEnd === 'off') return leave();
    if (atEnd === 'auto') return playNext();
    nextUp = true;
  }

  /** An episode that ended before the next one is known waits for it, 5 s at most, and asks again when the first question
   *  failed (spec PL-11). False: the viewer has gone elsewhere meanwhile. */
  async function nextKnown() {
    const mine = turn, got = what!;
    waiting = true;
    const asked = async () => { if (!(await around)) await lookAround(mine, got); };
    await Promise.race([asked(), new Promise((done) => setTimeout(done, 5000))]);
    if (mine !== turn || !(video.ended || wanted === length)) return false;
    waiting = false;
    return true;
  }

  // ---- subtitles
  function firstSubtitle(got: Watch) {
    // Chosen on the title page: Off, or a track by the server's combined index.
    if (chosen?.subtitle !== undefined) {
      const s = chosen.subtitle < 0 ? null : subtitles.find((x) => x.combined_index === chosen!.subtitle);
      if (s) void useSubtitle(s);
      if (s || chosen.subtitle < 0) return;
    }
    const a = version?.audio_tracks?.[viewing?.plan.selected_tracks.audio?.index ?? 0];
    const s = pick(subtitles, { language: got.effective_subtitle_language, mode: got.effective_subtitle_mode, forced: got.effective_show_forced_subtitles, audio: a?.language });
    if (s) void useSubtitle(s);
  }
  async function useSubtitle(s: Subtitle | null) {
    const before = subtitle;
    const mine = turn;
    subtitle = s; lines = []; words = '';
    const burnt = (x: Subtitle | null) => !!x && !x.url;
    if (burnt(s) || burnt(before)) {
      const { audio } = viewing!.plan.selected_tracks;
      await change('track_change', wanted ?? t, { audio, ...(s && burnt(s) ? { subtitle: { id: s.track_id, index: s.combined_index } } : {}) });
    }
    if (!s?.url) return;
    const still = () => mine === turn && subtitle === s;
    const read = async () => { const list = cues(await file(s.url!)); if (still()) lines = list; };
    // Ones that can't be loaded are asked for once more after 10 s (spec PL-13).
    await read().catch(async () => {
      await new Promise((done) => setTimeout(done, 10_000));
      if (still()) await read().catch(() => { if (still()) { subtitle = null; ui.say('Those subtitles couldn’t be loaded'); } });
    });
  }

  // ---- ten times a second
  let skips = new Skips();
  let skipping = $state.raw<SkipButton | null>(null);
  let nextUp = $state(false); // the next episode's card shows
  let nextLeft = $state(0); // its countdown, with Auto-play
  let nextNo = $state(false);
  /** The question for the episodes around this one: whether the server answered it. */
  let around: Promise<boolean> | null = null;
  /** The episode left for the next one, until that one is on screen: Back returns to it (spec PL-11). */
  let cameFrom: { id: string; at: number; ended: boolean } | null = null;
  const endsAt = () => marks.find((m) => m.kind === 'credits' && m.start_seconds > length / 2)?.start_seconds ?? length - 30;
  function beat() {
    if (!video || loading || problem) return;
    if (wanted === null && scrub === null) t = Math.max(0, video.currentTime + offset);
    const b = video.buffered;
    for (let k = 0; k < b.length; k++) if (b.start(k) <= video.currentTime + 0.5) buffered = b.end(k) + offset;
    words = scrub === null && subtitle ? shown(lines, t - delay) : '';
    if (next && !nextNo && atEnd !== 'off' && length && t >= endsAt()) {
      if (!nextUp) { early(watchPath(next.content_id, first.library)); nextUp = true; nextLeft = 10; } // its details, as its card appears
      if (atEnd === 'auto' && on && !panel && scrub === null) nextLeft -= 0.1;
      if (atEnd === 'auto' && nextLeft <= 0) return playNext();
    } else nextUp = false;
    const to = skips.update({
      t, marks, intros, credits: playSettings.now.credits.value, covered: nextUp, at: Date.now(),
      playing: on && !waiting && wanted === null && scrub === null, up: up && !panel && scrub === null,
    });
    skipping = skips.button;
    if (to !== null) skipTo(to);
    if (sleepAt && Date.now() > sleepAt) { sleepAt = 0; video.pause(); ui.say('Sleep timer'); }
    if (Date.now() - sent > 10_000) report();
  }
  /** To a part's end; the title's own end closes it, or brings the next episode. */
  function skipTo(to: number) {
    if (!length || to < length - 1) return seek(to);
    t = wanted = length;
    video.pause();
    over();
  }
  function pressSkip() {
    const to = skips.press();
    skipping = null;
    if (to !== null) skipTo(to);
  }
  function notNow() {
    nextNo = true;
    nextUp = false;
    if (video.ended || wanted === length) leave();
  }
  /** Back: an open menu, the next episode on its way, then a timed skip button (spec PL-6, PL-11). False when there was none. */
  function backInside() {
    if (panel) { back(); return true; }
    if (cameFrom && !problem && !cameFrom.ended) { void open(cameFrom.id, false, cameFrom.at); nextNo = true; return true; }
    if (!skips.dismiss()) return false;
    skipping = null;
    return true;
  }
  function playNext() { if (next) goOn(next, true); }
  function goOn(e: Episode, fromStart: boolean) {
    const was = { id, at: place(), ended: !!length && t >= length - 1 };
    recovered = 0;
    void open(e.content_id, fromStart);
    cameFrom = was;
  }
  /** The previous or next episode button: that episode, from where it was left, as Silo's web player opens it. */
  function playEpisode(e: Episode) {
    if (e === next) return goOn(e, false);
    recovered = 0;
    void open(e.content_id, false);
  }

  // ---- controls
  let up = $state(false);
  let hideTimer = 0;
  let scrub = $state<number | null>(null);
  let hint = $state('');
  let flash = $state('');
  let flashTimer = 0;
  function show(v: boolean) {
    up = v;
    clearTimeout(hideTimer);
    if (v) hideTimer = window.setTimeout(() => { if (on && scrub === null && !panel) up = false; }, 3000);
  }
  function skip(forward: boolean, quiet = false) {
    seek((wanted ?? t) + (forward ? 30 : -10));
    if (!quiet) return show(true);
    flash = forward ? 'f' : 'k';
    clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => (flash = ''), 700);
  }
  function leave() { ui.endPlay(); }
  async function turnScreen() {
    show(true);
    way = tall ? 'landscape' : 'portrait';
    if (await turnTo(way)) return;
    if (tall && coarse && way === 'landscape') asked++;
    else ui.say('This phone won’t let a page turn the screen');
  }
  // The phone's Back leaves full screen before it closes a panel, and the phone then turns back to how it is held.
  // A browser may refuse to go back in by itself, so the next tap, or the phone being turned, tries again.
  let way = $state<Way>('landscape');
  // Firefox for Android has no picture-in-picture for pages, but makes its own window from a full-screen video on Home.
  const ownPip = firefox && !document.pictureInPictureEnabled;
  /** In a picture-in-picture window: the page's own, or the phone's (Firefox for Android shrinks the whole full-screen page
   * into one when Home is pressed, and sets no pictureInPictureElement). The size check is for that browser only: elsewhere a
   * small window is split screen, not picture in picture. */
  const shrunk = $derived(ownPip && w * h < 0.5 * screen.width * screen.height);
  const popped = () => !!document.pictureInPictureElement || shrunk;
  let wasPopped = false; // Firefox leaves full screen when its window is opened again; that isn't the phone's Back
  $effect(() => { if (shrunk) wasPopped = true; });
  function stay() {
    if (coarse && !document.fullscreenElement && !popped()) void turnTo(way);
  }
  function touched(e: PointerEvent) {
    if (e.pointerType === 'touch' && !(e.target as Element).closest('[data-leave], [data-turn]')) stay();
  }
  // Held upright while the picture is sideways, or upright on a phone that can't be turned for them: say so for a while.
  let held = $state<Way | null>(null);
  let turning = $state(saved('turning', 'On')); // off: the picture stays as it is and nothing is said
  let nudge = $state(false);
  let asked = $state(0);
  let answered = 0;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const canTurn = coarse && 'lock' in (screen.orientation ?? {});
  const turnName = canTurn ? 'Auto-rotate' : 'Turn reminder';
  const wrong = $derived(coarse && !shrunk && Math.min(w, h) < 600 && (tall ? way === 'landscape' && !loading : held === 'portrait'));
  $effect(() => {
    const now = asked !== answered; // by the Turn button
    answered = asked;
    if (!wrong || (!now && turning === 'Off')) return;
    let timer = window.setTimeout(() => {
      nudge = !popped();
      timer = window.setTimeout(() => { nudge = false; }, 4000);
    }, now ? 0 : 1000);
    return () => { clearTimeout(timer); nudge = false; };
  });
  /** The phone was turned: the picture turns with it, even with auto-rotate off. Until then Turn's choice stands. */
  function turned(to: Way, first: boolean) {
    held = to;
    if (first || turning === 'Off') return;
    way = to;
    if (!document.hidden && !popped()) void turnTo(to);
  }
  // Firefox for Android lets go of the screen whenever the video is loaded anew (its MediaSessionFullscreenFeature): after
  // a seek or a change of sound, say. Asked again, it holds it as before.
  let regrips = 0;
  let regrip = 0;
  function slipped() {
    const now = screen.orientation?.type;
    if (!canTurn || !document.fullscreenElement || popped()) return;
    clearTimeout(regrip);
    if (!now || now.startsWith(way)) { regrip = window.setTimeout(() => { regrips = 0; }, 3000); return; }
    if (regrips++ < 5) regrip = window.setTimeout(() => void turnTo(way).then(() => { regrip = window.setTimeout(slipped, 500); }), 50);
  }
  let quiet = false; // we closed full screen ourselves
  async function small() {
    if (ownPip) return ui.say('Press Home while the video fills the screen: Firefox keeps it playing in a small window');
    quiet = true;
    try {
      await video.requestPictureInPicture();
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch { quiet = false; ui.say('Picture in picture isn’t available'); }
  }
  function onfullscreen() {
    if (document.fullscreenElement) { quiet = false; wasPopped = false; return; }
    if (quiet) { quiet = false; return; }
    if (wasPopped) { wasPopped = false; show(true); return; } // back from the phone's window: the next tap goes full screen
    // The phone's Back, which leaves full screen first.
    const menu = !!panel;
    if (!backInside()) return leave();
    if (menu) show(true);
    stay();
  }

  // ---- panels
  interface Option { label: string; on?: boolean; value?: string; run: () => void; stay?: boolean; chapter?: { at: string; now: boolean; n: number; pic?: string } }
  interface Group { title?: string; rows: Option[] }
  let panel = $state.raw<{ title: string; groups: Group[]; from?: () => void } | null>(null);
  /** Back: to the menu this one was opened from, or out. */
  function back() {
    const from = panel?.from;
    panel = null;
    if (from) from(); else show(true);
  }
  const named = (s: Subtitle) => s.label || (s.language && s.language !== 'und' ? language(s.language) : `Subtitles ${s.combined_index + 1}`);
  const audioNow = () => viewing?.plan.selected_tracks.audio?.index ?? 0;
  let audioTick = $state(0);
  const audioName = (a?: { language?: string; layout?: string }) => [a?.language && a.language !== 'und' ? language(a.language) : 'Unknown', a?.layout?.replace(/^stereo/, 'Stereo').replace(/\(.*\)/, '')].filter(Boolean).join(' ');
  const tracksValue = $derived.by(() => { audioTick; loading; const l = version?.audio_tracks?.[audioNow()]?.language; return l && l !== 'und' ? language(l) : ''; });
  const qualityName = (q: string) => (q === 'auto' ? 'Auto' : (viewing?.plan.available_qualities.find((x) => x.label === q)?.display_name ?? q));
  function tracks() {
    panel = { title: 'Audio & subtitles', groups: [
      { title: 'Audio', rows: (version?.audio_tracks ?? []).map((a, k) => ({
        label: [audioName(a), a.codec?.toUpperCase()].filter(Boolean).join(DOT), on: k === audioNow(),
        run: async () => {
          const file = viewing!.plan.effective_media_file_id;
          await change('track_change', wanted ?? t, { ...viewing!.plan.selected_tracks, audio: { id: `file:${file}:audio:${k}`, index: k } });
          audioTick++;
          // Saved for the series (or the movie), as Silo's player saves a pick from its menu.
          if (what) void saveAudio(prefsFor(what), k, a);
        },
      })) },
      { title: 'Subtitles', rows: [
        { label: 'Off', on: !subtitle, run: () => { void useSubtitle(null); if (what) void savePlayerSubtitles(prefsFor(what), null); } },
        ...subtitles.map((s) => ({ label: named(s), on: s.track_id === subtitle?.track_id, run: () => {
          void useSubtitle(s);
          if (what) void savePlayerSubtitles(prefsFor(what), s.combined_index, { source: s.source, language: s.language, codec: s.codec, label: s.label, forced: s.forced, hearing_impaired: s.hearing_impaired });
        } })),
      ] },
    ] };
  }
  function qualities() {
    const list = ['auto', ...(viewing?.plan.available_qualities ?? []).filter((q) => !q.preserves_source).map((q) => q.label)];
    panel = { title: 'Quality', groups: [{ rows: list.map((q) => ({ label: qualityName(q), on: q === quality, run: () => {
      if (!viewing || q === quality) return;
      quality = viewing.quality = q;
      void change('quality_change', wanted ?? t);
    } })) }] };
  }
  const one = (title: string, list: [string, boolean, () => void][]) => () => { panel = { title, from: more, groups: [{ rows: list.map(([label, isOn, run]) => ({ label, on: isOn, run })) }] }; };
  function timing() {
    const by = (n: number) => () => { delay = Math.round((delay + n) * 10) / 10; timing(); };
    panel = { title: `Subtitle timing · ${delay.toFixed(1)} s`, from: more, groups: [{ rows: [
      { label: 'Earlier', value: '−0.1 s', run: by(-0.1), stay: true }, { label: 'Later', value: '+0.1 s', run: by(0.1), stay: true }, { label: 'Reset', run: () => { delay = 0; } },
    ] }] };
  }
  const HOW: Record<string, string> = { original_http: 'Original file, played on this phone', server_remux_progressive: 'Original picture, repackaged by the server', server_remux_hls: 'Original picture, repackaged by the server', server_transcode_hls: 'Converted by the server' };
  let readout = $state(false); // Playback info → Sync readout, for finding drift
  let delivery = $state(''); // how the video playing now is played, for the readout's heading
  /** The stream playing now, as pictureDecoder asks about it: exact where Mobale or hls.js feeds it. */
  function picture(p: Plan) {
    const r = p.effective_recipe, height = video.videoHeight || r.height || 0;
    const codec = fed ? fed.picture : hls ? hlsPicture : typicalCodec(r.video_codec, version?.video_tracks?.[0]?.bit_depth, height);
    return { type: (fed || hls ? 'media-source' : 'file') as MediaDecodingType, codec, width: video.videoWidth, height };
  }
  function info() {
    const p = viewing?.plan;
    if (!p) return;
    showInfo(p, '…');
    const shown = panel; // still open when the browser has answered (Firefox takes up to a quarter of a second)
    void pictureDecoder(picture(p)).then((d) => { if (panel === shown && viewing?.plan === p) showInfo(p, d); });
  }
  function showInfo(p: Plan, decoder: string | null) {
    const r = p.effective_recipe;
    const nothing = () => {};
    panel = { title: 'Playback info', from: more, groups: [{ rows: [
      { label: HOW[p.delivery] ?? p.delivery, run: nothing, stay: true },
      { label: 'Picture', value: [r.height ? `${r.height}p` : '', r.video_codec?.toUpperCase(), r.dynamic_range && r.dynamic_range !== 'sdr' ? r.dynamic_range.toUpperCase() : ''].filter(Boolean).join(' '), run: nothing, stay: true },
      ...(decoder ? [{ label: 'Picture decoder', value: decoder, run: nothing, stay: true }] : []),
      { label: 'Sound', value: [r.audio_codec?.toUpperCase(), r.audio_layout].filter(Boolean).join(' '), run: nothing, stay: true },
      ...(r.audio_codec ? [{ label: 'Sound decoder', value: fed?.decodesSound ? 'Mobale' : 'Browser', run: nothing, stay: true }] : []),
      ...(r.bitrate_kbps ? [{ label: 'Speed', value: `${(r.bitrate_kbps / 1000).toFixed(1)} Mbps`, run: nothing, stay: true }] : []),
      { label: 'Sync readout', value: readout ? 'On' : 'Off', run: () => { readout = !readout; } },
    ] }] };
  }
  // ---- chapters (Silo's web player: its ChaptersMenu and the cut seek bar)
  const chapterAt = (v: number) => { let k = -1; chapters.forEach((c, i) => { if (v >= c.start_seconds) k = i; }); return k; };
  const chapterName = (k: number) => chapters[k]?.title || `Chapter ${k + 1}`;
  function chapterList() {
    const now = chapterAt(t);
    const pics = chapters.some((c) => c.thumbnail_url); // without any pictures the rows show their numbers
    panel = { title: 'Chapters', from: more, groups: [{ rows: chapters.map((c, k) => ({
      label: chapterName(k), run: () => seek(c.start_seconds),
      chapter: { at: clock(c.start_seconds), now: k === now, n: k + 1, pic: pics ? (art(c.thumbnail_url) ?? '') : undefined },
    })) }] };
    void tick().then(() => {
      const list = document.querySelector<HTMLElement>('.player .list'), row = list?.querySelector<HTMLElement>('[aria-current]');
      if (list && row) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    });
  }
  function more() {
    const pages = {
      speed: one('Speed', [0.75, 1, 1.25, 1.5, 2].map((x) => [x === 1 ? 'Normal' : `${x}×`, x === speed, () => { speed = video.playbackRate = x; }])),
      size: one('Subtitle size', ['Small', 'Normal', 'Large'].map((x) => [x, x === size, () => { size = x; keep('subsize', x); }])),
      sleep: one('Sleep timer', [0, 15, 30, 60].map((m) => [m ? `${m} minutes` : 'Off', m === 0 && !sleepAt, () => { sleepAt = m ? Date.now() + m * 60_000 : 0; }])),
      turning: one(turnName, ['On', 'Off'].map((x) => [x, x === turning, () => { turning = x; keep('turning', x); }])),
      intros: one('Skip intros', (['Never', 'Ask', 'Always'] as IntroMode[]).map((x) => [x, x === intros, () => void playSettings.choose('intros', x, true)])),
    };
    const k = Math.max(0, chapterAt(t));
    panel = { title: 'Playback', groups: [
      ...(chapters.length ? [{ rows: [{ label: 'Chapters', value: `${k + 1}. ${chapterName(k)}`, run: chapterList, stay: true }] }] : []),
      { title: 'Picture', rows: [{ label: 'Picture size', value: fill ? 'Fill' : 'Fit', run: () => { fill = !fill; } }, { label: 'Speed', value: speed === 1 ? 'Normal' : `${speed}×`, run: pages.speed, stay: true },
        ...(coarse ? [{ label: turnName, value: turning, run: pages.turning, stay: true }] : [])] },
      { title: 'Subtitles', rows: [{ label: 'Size', value: size, run: pages.size, stay: true }, { label: 'Timing', value: `${delay.toFixed(1)} s`, run: timing, stay: true }] },
      { title: 'This session', rows: [
        { label: 'Sleep timer', value: sleepAt ? `${Math.ceil((sleepAt - Date.now()) / 60_000)} min left` : 'Off', run: pages.sleep, stay: true },
        // Off with both Ask and Off (spec PL-11).
        { label: 'Auto-play next', value: atEnd === 'auto' ? 'On' : 'Off', run: () => { void playSettings.choose('next', atEnd === 'auto' ? 'ask' : 'auto', true); more(); }, stay: true },
        { label: 'Skip intros', value: intros, run: pages.intros, stay: true }, { label: 'Playback info', run: info, stay: true },
      ] },
    ] };
  }
  async function choose(o: Option) {
    if (!o.stay) { panel = null; show(true); }
    o.run();
  }

  // ---- gestures on the picture
  let down: { x: number; y: number; moved: boolean; held: boolean } | null = null;
  const points = new Map<number, PointerEvent>();
  let spread = 0;
  let holdTimer = 0, tapTimer = 0, lastTap = 0;
  const apart = () => { const [a, b] = [...points.values()]; return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0; };
  function tapDown(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
    clearTimeout(holdTimer);
    if (points.size === 2) { down = null; spread = apart(); return; }
    down = { x: e.clientX, y: e.clientY, moved: false, held: false };
    holdTimer = window.setTimeout(() => { if (down && on) { down.held = true; video.playbackRate = 2; hint = '2× speed'; } }, 500);
  }
  function tapMove(e: PointerEvent) {
    if (!points.has(e.pointerId)) return;
    points.set(e.pointerId, e);
    if (!down || down.held) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) <= 10) return;
    clearTimeout(holdTimer);
    down.moved = true;
    hint = dy > 20 && dy > Math.abs(dx) * 1.5 ? (dy > 140 ? 'Release to close' : 'Pull down to close') : '';
  }
  function tapUp(e: PointerEvent) {
    const fingers = points.size;
    if (fingers === 2 && spread) {
      const z = apart() / spread;
      spread = 0;
      if (z > 1.15 || z < 0.87) fill = z > 1;
    }
    points.delete(e.pointerId);
    clearTimeout(holdTimer);
    const d = down;
    down = null;
    hint = '';
    if (d?.held) { video.playbackRate = speed; return; }
    if (!d || fingers > 1 || e.type === 'pointercancel') return;
    const dy = e.clientY - d.y;
    if (d.moved) { if (dy > 140 && dy > Math.abs(e.clientX - d.x) * 1.5) leave(); return; }
    const x = e.clientX / w;
    const side = x < 0.35 || x > 0.65;
    const now = performance.now();
    if (side && now - lastTap < 300) { clearTimeout(tapTimer); skip(x > 0.5, true); }
    else tapTimer = window.setTimeout(() => show(!up), side ? 260 : 0);
    lastTap = now;
  }
  // ---- the bar
  const along = (e: PointerEvent) => { const r = bar!.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * length; };
  function barDown(e: PointerEvent) { bar!.setPointerCapture(e.pointerId); clearTimeout(hideTimer); scrub = along(e); }
  function barMove(e: PointerEvent) { if (scrub !== null) scrub = along(e); }
  function barUp(e: PointerEvent) {
    const to = scrub;
    scrub = null;
    if (to !== null && e.type === 'pointerup') seek(to);
    show(true);
  }
  // Whenever the loading line shows, the controls get out of the way of the picture (owner 2026-12-11): after a slide,
  // a skip, a track or quality change, or a stall. A tap brings them back meanwhile; a paused picture gets them back
  // once it has loaded.
  let hid = false;
  $effect(() => {
    const busy = waiting && !loading && scrub === null && !panel;
    untrack(() => {
      if (busy) { if (up) { hid = true; show(false); } }
      else if (hid && !waiting) { hid = false; if (video?.paused && !problem) show(true); }
    });
  });
  function barKey(e: KeyboardEvent) { if (e.key === 'ArrowLeft') skip(false); else if (e.key === 'ArrowRight') skip(true); }
  const shownAt = $derived(scrub ?? t);
  // The chapter at the time shown, and the track cut at each chapter start, once there is more than one.
  const shownChapter = $derived(chapters.length > 1 ? chapterAt(shownAt) : -1);
  const cuts = $derived.by(() => {
    if (chapters.length < 2 || !length) return null;
    const half = 'var(--chapter-cut) / 2';
    let stops = '', from = '0%';
    for (const c of chapters.slice(1)) {
      const p = (c.start_seconds / length) * 100;
      if (p <= 0 || p >= 100) continue;
      stops += `#000 ${from} calc(${p}% - ${half}), transparent calc(${p}% - ${half}) calc(${p}% + ${half}), `;
      from = `calc(${p}% + ${half})`;
    }
    return `linear-gradient(to right, ${stops}#000 ${from} 100%)`;
  });
  const episodes = $derived(what?.type === 'episode' && !!(before || next));
  const share = $derived(length ? (shownAt / length) * 100 : 0);
  // A preview shows once its sheet has loaded; until then, or without one, there is only the time.
  let sheets = $state<Record<string, boolean>>({});
  const sheet = $derived.by(() => {
    if (scrub === null || !pictures) return;
    const k = Math.max(0, Math.min(pictures.thumbnail_count - 1, Math.floor((scrub * 1000) / pictures.interval_ms)));
    const n = Math.floor(k / (pictures.tile_columns * pictures.tile_rows));
    return pictures.sheets.find((s) => s.index === n)?.url;
  });
  $effect(() => {
    const url = sheet;
    if (!url || untrack(() => sheets[url])) return;
    const image = new Image();
    image.onload = () => { sheets[url] = true; };
    image.src = art(url)!;
  });
  const tile = $derived.by(() => {
    if (scrub === null || !pictures) return '';
    const p = pictures;
    const k = Math.max(0, Math.min(p.thumbnail_count - 1, Math.floor((scrub * 1000) / p.interval_ms)));
    const per = p.tile_columns * p.tile_rows;
    const url = sheet;
    if (!url) return '';
    const z = 154 / p.thumbnail_width;
    const c = k % per;
    if (!sheets[url]) return '';
    return `height:${p.thumbnail_height * z}px;background:url("${art(url)!.replace(/["\\\n]/g, encodeURIComponent)}") ${-(c % p.tile_columns) * 154}px ${-Math.floor(c / p.tile_columns) * p.thumbnail_height * z}px/${p.tile_columns * 154}px auto`;
  });

  // ---- the phone's own controls
  function nowPlaying() {
    const m = navigator.mediaSession;
    if (!m || !what) return;
    m.metadata = new MediaMetadata({ title: what.title, artist: eyebrow || 'Mobale', artwork: bg ? [{ src: bg }] : [] });
    const acts: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => go()], ['pause', () => toggle()], ['seekbackward', () => skip(false)], ['seekforward', () => skip(true)],
      ['seekto', (d) => seek(d.seekTime ?? t)],
    ];
    for (const [a, f] of acts) try { m.setActionHandler(a, f); } catch { /* not on this phone */ }
  }
  function resume() {
    recovered = 0;
    lost = false;
    void open(id, false, t || undefined);
  }
  function again() { rests = false; resume(); }
  // The server is asked only while Mobale is on screen, so nothing starts on a locked phone. The small window can be seen
  // then too: there the phone being online again has to do.
  whenBack(() => { if (problem && lost) resume(); });
  function online() { if (problem && lost && document.hidden && document.pictureInPictureElement) resume(); }
  function keys(e: KeyboardEvent) {
    if (e.key === 'Escape') { if (!document.fullscreenElement && !backInside()) leave(); else if (panel) back(); }
    else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); toggle(); show(true); }
    else if (e.target === document.body && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) barKey(e);
  }

  onMount(() => {
    ui.inPlayer = backInside;
    if (whole()) void warm().catch(() => {});
    void open(first.id, !!first.fromStart);
    const timer = setInterval(beat, 100);
    const still = canTurn ? follow(turned) : null;
    screen.orientation?.addEventListener('change', slipped);
    addEventListener('online', online);
    return () => { removeEventListener('online', online); screen.orientation?.removeEventListener('change', slipped); clearTimeout(regrip); clearInterval(timer); still?.(); };
  });
  onDestroy(() => {
    turn++;
    ui.inPlayer = null;
    clearTimeout(hideTimer);
    quiet = true;
    try { screen.orientation.unlock(); } catch { /* it was never locked */ }
    setTimeout(upright);
    if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => {});
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    if (navigator.mediaSession) {
      tell('none');
      navigator.mediaSession.metadata = null;
      for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto'] as const) try { navigator.mediaSession.setActionHandler(a, null); } catch { /* as above */ }
    }
    const v = viewing;
    viewing = null;
    const at = place();
    detach();
    if (v) void v.stop(at).then(() => ui.played++);
  });
</script>

<svelte:window bind:innerWidth={w} bind:innerHeight={h} onkeydown={keys} onpagehide={() => { viewing?.stop(place()); }} onorientationchange={stay} />
<svelte:document onfullscreenchange={onfullscreen} onvisibilitychange={() => { if (document.hidden) report(); if (said === 'paused') tell(said); }} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main onpointerupcapture={touched} class="player" class:tall class:up class:fill class:scrub={scrub !== null} class:menu={!!panel} aria-label={what?.title ?? first.title}>
  <!-- svelte-ignore a11y_media_has_caption -->
  <video bind:this={video} playsinline preload="auto"
    onplaying={() => { slipped(); tell('playing'); on = true; waiting = false; wanted = null; pictured = true; cameFrom = null; if (loading) { loading = false; show(true); report(); } }}
    onplay={() => { on = true; tell('playing'); show(up); }} onpause={() => { on = false; if (video.readyState && !video.error && !video.ended && wanted !== length) rests = true; if (!waiting) tell('paused'); if (!loading && !waiting) { show(true); report(); } }}
    onwaiting={() => (waiting = true)} oncanplay={() => (waiting = false)}
    onseeked={() => { wanted = null; waiting = false; report(); }}
    onended={ended} onerror={() => { if (fed) { fed.close(); fed = null; } if (!hls && video.getAttribute('src')) void failed(video.error?.code === 2 ? 'network_error' : 'decoder_error'); }}></video>
  {#if words}<div class="sub {size}">{words}</div>{/if}
  <div class="tap" role="presentation" onpointerdown={tapDown} onpointermove={tapMove} onpointerup={tapUp} onpointercancel={tapUp} oncontextmenu={(e) => e.preventDefault()}></div>
  <div class="flash {flash}" class:hid={!flash}>{flash === 'f' ? '+30 s' : '−10 s'}</div>

  <div class="c" class:hid={!up} inert={!up}>
    <div class="topbar">
      <button class="round" data-leave aria-label="Back" onclick={leave}><Icon name="back" /></button>
      <div>{#if eyebrow}<div class="eb one">{eyebrow}</div>{/if}<h2 class="one">{what?.title ?? first.title}</h2></div>
      {#if document.pictureInPictureEnabled || ownPip}<button class="round" aria-label="Picture in picture" onclick={small}><Icon name="pip" /></button>{/if}
      {#if 'orientation' in screen}<button class="round" data-turn aria-label="Turn the screen" onclick={turnScreen}><Icon name="turn" /></button>{/if}
    </div>
    <div class="mid" class:five={episodes}>
      {#if episodes}{#if before}<button class="s" aria-label="Previous episode" onclick={() => playEpisode(before!)}><Icon name="skip-back" fill="currentColor" /></button>{:else}<span class="s gone"></span>{/if}{/if}
      <button class="s" aria-label="Back 10 seconds" onclick={() => skip(false)}><Icon name="restart" size={30} /><b>10</b></button>
      <button class="pp" aria-label={on ? 'Pause' : 'Play'} onclick={() => { toggle(); show(true); }}><Icon name={on ? 'pause' : 'play'} size={26} fill="currentColor" /></button>
      <button class="s" aria-label="Forward 30 seconds" onclick={() => skip(true)}><Icon name="forward" size={30} /><b>30</b></button>
      {#if episodes}{#if next}<button class="s" aria-label="Next episode" onclick={() => playEpisode(next!)}><Icon name="skip-forward" fill="currentColor" /></button>{:else}<span class="s gone"></span>{/if}{/if}
    </div>
    <div class="bot">
      <div class="times"><span class="one">{clock(shownAt)}{#if shownChapter >= 0}<i>{DOT}{chapterName(shownChapter)}</i>{/if}</span><span>-{clock(length - shownAt)}</span></div>
      <div class="seek" bind:this={bar} role="slider" tabindex="0" aria-label="Position" aria-valuemin="0" aria-valuemax={Math.round(length)} aria-valuenow={Math.round(shownAt)} aria-valuetext={clock(shownAt)}
        onpointerdown={barDown} onpointermove={barMove} onpointerup={barUp} onpointercancel={barUp} onkeydown={barKey}>
        <div class="tr" style:mask-image={cuts}><i class="bf" style:width="{length ? Math.min(100, (buffered / length) * 100) : 0}%"></i><i class="pl" style:width="{share}%"></i></div>
        <div class="kn" style:left="{share}%"></div>
        {#if scrub !== null}<div class="bub" style:left="clamp(77px, {share}%, calc(100% - 77px))">{#if tile}<i style={tile}></i>{/if}{clock(scrub)}{#if shownChapter >= 0}<small class="one">{chapterName(shownChapter)}</small>{/if}</div>{/if}
      </div>
      <div class="chips">
        <button class="chip" onclick={tracks}>Audio &amp; subtitles <span class="one">{tracksValue}</span></button>
        <button class="chip" onclick={qualities}>Quality <span>{qualityName(quality)}</span></button>
        <button class="chip dots" aria-label="More" onclick={more}><Icon name="ellipsis" /></button>
      </div>
    </div>
  </div>

  {#if waiting && !loading && !up && !problem}<div class="busy"><i></i></div>{/if}
  {#if up && waiting && !loading}<div class="busy high"><i></i></div>{/if}
  {#if skipping && !nextUp && !loading}
    <div class="skip">
      {#if skipping.undo}<small>Intro skipped</small>{/if}
      <button onclick={pressSkip}>{#if skipping.timed}{#key skipping.run}<i class:still={!skipping.moving}></i>{/key}{/if}<span>{skipping.label}</span></button>
    </div>
  {/if}
  {#if nextUp && next}
    <div class="next">
      {#if next.still_url}<img src={art(next.still_url)} alt="" />{/if}
      <div><div class="eb one">Next{DOT}{code(next.season_number, next.episode_number)}</div><h2 class="one">{next.title}</h2></div>
      <div class="pair"><button class="btn primary" onclick={playNext}>Play{#if atEnd === 'auto'}&nbsp;· {Math.ceil(Math.max(0, nextLeft))}{/if}</button><button class="btn" onclick={notNow}>Not now</button></div>
    </div>
  {/if}
  <div class="hint" class:hid={!hint}>{hint}</div>

  {#if loading || problem}
    <div class="start">
      {#if bg}<img class="back" src={bg} alt="" />{/if}
      <button class="round" data-leave aria-label="Back" onclick={() => { if (!backInside()) leave(); }}><Icon name="back" /></button>
      <div class="in">
        {#if first.logo}<img class="mark" src={art(first.logo)} alt={first.title} />{:else}<div class="name two">{first.title}</div>{/if}
        {#if problem}
          <p>{problem}</p>
          <div class="pair"><button class="btn primary" onclick={again}>Try again</button><button class="btn" data-leave onclick={leave}>Close</button></div>
        {:else}
          <p>{#if what?.type === 'episode'}{code(what.season_number, what.episode_number)}{DOT}{what.title}<br />{/if}{starting}</p>
          <div class="ln"><i></i></div>
        {/if}
      </div>
    </div>
  {/if}

  {#if readout}<SyncReadout video={() => video} pieces={() => fed} how={HOW[delivery] ?? delivery} />{/if}
  {#if nudge && !panel}
    <!-- On a sideways screen it is drawn upright for the way the phone is held. -->
    <div class="nudge" class:flip={screen.orientation?.angle === 270} style:--a="{tall ? 0 : -(screen.orientation?.angle ?? 0)}deg" role="status">
      <svg width="66" height="66" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="8" height="14" rx="1.6" opacity="0.45" stroke-dasharray="1.6 2.2" /><rect x="7" y="14" width="14" height="8" rx="1.6" fill="#000" /><path d="M14.5 4.5a5.5 5.5 0 0 1 5.5 5.5M17.8 8.2l2.2 2.2 2.2-2.2" /></svg>
      Turn your phone sideways
    </div>
  {/if}
  {#if panel}
    <div class="over" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) { panel = null; show(true); } }}>
      <div class="side" role="dialog" aria-label={panel.title}>
        <h2 class="one">{panel.title}</h2>
        {#key panel.title.split(' · ')[0]}<div class="list">
        {#each panel.groups as g, n (n)}
          {#if g.title}<h3>{g.title}</h3>{/if}
          {#each g.rows as o, k (k)}
            {#if o.chapter}
              <button class="ch" aria-current={o.chapter.now ? 'true' : undefined} onclick={() => choose(o)}>
                {#if o.chapter.pic === undefined}<span class="no">{o.chapter.n}</span>{:else if o.chapter.pic}<img src={o.chapter.pic} alt="" loading="lazy" />{:else}<span class="pic"></span>{/if}
                <span class="two"><span class="one">{o.label}</span><small>{o.chapter.at}{#if o.chapter.now}{DOT}<span class="now">Now playing</span>{/if}</small></span>
              </button>
            {:else}
            <button onclick={() => choose(o)}>{#if o.on}<Icon name="check" />{:else if o.on === false}<em></em>{/if}<span class="one">{o.label}</span>{#if o.value}<b>{o.value}</b>{/if}</button>
            {/if}
          {/each}
        {/each}
        </div>{/key}
        <div class="foot"><button class="btn" onclick={back}><Icon name="back" /> Back</button></div>
      </div>
    </div>
  {/if}
</main>

<style>
  .player { position: fixed; inset: 0; z-index: 30; background: #000; overflow: hidden; touch-action: none; --x: max(var(--L), env(safe-area-inset-left), env(safe-area-inset-right)); --t: max(var(--M), env(safe-area-inset-top)); --b: max(var(--M), env(safe-area-inset-bottom)); }
  .player > * { position: absolute; }
  video { inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .fill video { object-fit: cover; }
  .hid { opacity: 0 !important; pointer-events: none !important; }
  .sub { left: 0; right: 0; bottom: calc(var(--b) + var(--L)); text-align: center; font: 500 var(--heading)/var(--heading-line) 'Inter Variable', sans-serif; text-shadow: 0 0 4px #000, 0 1px 3px #000; padding: 0 var(--touch); transition: bottom 0.16s; pointer-events: none; white-space: pre-line; }
  .sub.Small { font-size: var(--body); line-height: var(--body-line); }
  .sub.Large { font-size: var(--title); line-height: var(--title-line); }
  .tall .sub { bottom: calc(50% - 100px); }
  /* A menu is open: only the picture stays beside it (spec/phone.yaml phone.player.panel). */
  .menu .c, .menu .sub { opacity: 0; pointer-events: none; }
  .up:not(.tall) .sub { bottom: calc(var(--b) + 118px); }
  .tap { inset: 0; touch-action: none; }
  .c { inset: 0; pointer-events: none; transition: opacity 0.18s; background: linear-gradient(#0009, #0000 116px), linear-gradient(#0000 calc(100% - 200px), #000c), #0000001f; }
  .c > * { position: absolute; }
  .c button, .seek { pointer-events: auto; }
  .c.hid button, .c.hid .seek { pointer-events: none; }
  .topbar { left: var(--x); right: var(--x); top: var(--t); height: var(--touch); display: flex; align-items: center; gap: var(--touch-gap); }
  .topbar div { flex: 1; }
  .eb { font-size: var(--caption); letter-spacing: 0.2em; text-transform: uppercase; color: var(--t3); }
  .mid { inset: 0; display: flex; align-items: center; justify-content: center; gap: var(--mid-gap); }
  .mid .s { position: relative; width: var(--touch); height: var(--touch); border-radius: 50%; background: #2a2c31b3; display: grid; place-items: center; }
  .mid .s:active { background: #5a5d66; }
  .mid .gone { visibility: hidden; }
  /* Five buttons for an episode: the gap that still fits across the room (spec/phone.yaml phone.player.episodes). */
  .mid.five { gap: min(var(--mid-gap), (100vw - 2 * var(--x) - var(--play) - 4 * var(--touch)) / 4); }
  .mid .s b { position: absolute; inset: 0; display: grid; place-items: center; font: 700 8px 'Inter Variable', sans-serif; padding-top: 1px; }
  .pp { width: var(--play); height: var(--play); border-radius: 50%; background: #fff; color: #111; display: grid; place-items: center; }
  .pp:active { background: #c9ccd2; }
  .bot { left: var(--x); right: var(--x); bottom: var(--b); }
  /* Text straight on the video (the spec's text on artwork shadow). */
  .topbar h2, .topbar .eb, .times, .start .in p { text-shadow: var(--art-shadow); }
  .times { display: flex; justify-content: space-between; font-variant-numeric: tabular-nums; color: var(--t2); }
  .times span + span { flex: none; margin-left: var(--M); color: var(--t4); }
  .times i { font-style: normal; color: var(--t3); }
  .seek { position: relative; height: var(--touch); margin: calc(-1 * var(--S)) 0 0; touch-action: none; cursor: pointer; }
  .tr { position: absolute; left: 0; right: 0; top: calc((var(--touch) - var(--track)) / 2); height: var(--track); border-radius: 2px; background: #fff3; overflow: hidden; }
  .tr i { position: absolute; inset: 0 auto 0 0; background: #ffffff4d; }
  .tr .pl { background: var(--acc); }
  .kn { position: absolute; top: calc((var(--touch) - var(--knob)) / 2); width: var(--knob); height: var(--knob); margin-left: calc(var(--knob) / -2); border-radius: 50%; background: #fff; }
  .bub { position: absolute; bottom: 40px; width: 154px; margin-left: -77px; text-align: center; font: 600 var(--body)/var(--body-line) 'Inter Variable', sans-serif; font-variant-numeric: tabular-nums; pointer-events: none; }
  .bub small { display: block; font-weight: 400; color: var(--t3); }
  .bub i { display: block; border-radius: var(--r-card); margin-bottom: var(--S); box-shadow: 0 0 0 1px #fff3, 0 8px 26px #000a; }
  .chips { display: flex; gap: var(--S); margin-top: -1px; padding-bottom: var(--slop); }
  .chip { position: relative; height: var(--pill); border-radius: var(--pill-r); padding: 0 var(--pill-r); background: #ffffff26; display: flex; align-items: center; gap: var(--S); white-space: nowrap; }
  .chip::after { content: ''; position: absolute; inset: calc(-1 * var(--slop)) 0; }
  .chip:active { background: #ffffff40; }
  .chip span { color: var(--t3); }
  .chip.dots { flex: none; padding: 0; width: var(--pill); justify-content: center; margin-left: auto; }
  .topbar, .mid, .chips { transition: opacity 0.18s; }
  .scrub .topbar, .scrub .mid, .scrub .chips { opacity: 0.12; }
  .flash { top: 0; bottom: 0; width: 38%; display: grid; place-items: center; font: 600 var(--heading) 'Inter Variable', sans-serif; background: #ffffff1f; pointer-events: none; transition: opacity 0.18s; }
  .flash.f { right: 0; border-radius: 50% 0 0 50% / 60% 0 0 60%; }
  .flash.k { left: 0; border-radius: 0 50% 50% 0 / 0 60% 60% 0; }
  .nudge { left: 78%; top: 50%; translate: -50% -50%; rotate: var(--a); display: flex; flex-direction: column; align-items: center; gap: 13px; padding: var(--M); border-radius: var(--r-panel); background: #000000a6; font: 600 var(--heading)/var(--heading-line) 'Inter Variable', sans-serif; white-space: nowrap; pointer-events: none; }
  .nudge.flip { left: 22%; }
  .tall .nudge { left: 50%; top: calc(75% - 13px); background: none; }
  .hint { left: 50%; top: calc(var(--t) + var(--S)); translate: -50% 0; background: #000000a6; border-radius: var(--pill-r); height: var(--pill); padding: 0 var(--pill-r); display: flex; align-items: center; font-weight: 600; pointer-events: none; white-space: nowrap; transition: opacity 0.18s; }
  .skip { right: var(--x); bottom: calc(var(--b) + var(--L)); display: grid; justify-items: end; gap: var(--S); transition: bottom 0.18s; }
  .skip small { font-size: var(--caption); color: var(--t2); text-shadow: var(--art-shadow); }
  .skip button { position: relative; height: var(--touch); border-radius: var(--button-r); padding: 0 var(--L); background: #1c1e23e6; font-weight: 600; overflow: hidden; }
  .skip i { position: absolute; inset: 0; background: #fff3; transform-origin: left; animation: run 10s linear forwards; }
  .skip .still { animation-play-state: paused; }
  .skip span { position: relative; }
  @keyframes run { from { transform: scaleX(0); } }
  .up .skip, .up .next { bottom: calc(var(--b) + 104px); }
  .next { right: var(--x); bottom: calc(var(--b) + var(--L)); width: 272px; background: var(--panel); border-radius: var(--r-panel); padding: var(--M); box-shadow: 0 13px 44px #000a; }
  .next img { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: var(--r-card); display: block; margin-bottom: var(--S); }
  .pair { display: flex; gap: var(--S); margin-top: 13px; }
  .pair .btn { flex: 1; padding: 0; max-width: 200px; background: #ffffff1a; }
  .pair .btn.primary { background: #fff; }
  .player:not(.tall) .next { width: 306px; display: grid; grid-template-columns: 102px 1fr; column-gap: 13px; align-items: center; }
  .player:not(.tall) .next img { margin: 0; }
  .player:not(.tall) .next .pair { grid-column: 1/3; }
  .busy { left: var(--x); right: var(--x); bottom: calc(var(--b) + 61px); height: var(--track); border-radius: 2px; background: #fff3; overflow: hidden; pointer-events: none; animation: in 0.2s 0.3s backwards; }
  .busy i, .ln i { position: absolute; inset: 0 70% 0 0; background: #fff; border-radius: 2px; animation: sw 1.4s linear infinite; }
  @keyframes sw { from { transform: translateX(-100%); } to { transform: translateX(340%); } }
  .start { inset: 0; z-index: 2; background: #000; overflow: hidden; }
  .start .back { position: absolute; inset: -30px; width: calc(100% + 60px); height: calc(100% + 60px); object-fit: cover; filter: blur(18px) brightness(0.42); }
  .start .round { position: absolute; left: var(--x); top: calc(var(--t) + var(--slop)); }
  .start .in { position: absolute; left: var(--x); right: var(--x); bottom: calc(var(--b) + var(--L)); }
  .start .mark { display: block; max-width: min(100%, 320px); max-height: var(--logo-max); object-fit: contain; object-position: left bottom; margin-bottom: var(--M); }
  .start .name { font: 800 36px/40px 'Inter Tight Variable'; letter-spacing: -0.02em; margin-bottom: var(--M); }
  .start p { color: var(--t2); margin-bottom: var(--M); }
  .ln { position: relative; height: var(--track); border-radius: 2px; background: #fff3; overflow: hidden; }
  .over { inset: 0; z-index: 3; display: flex; animation: in 0.12s; }
  .side { display: flex; flex-direction: column; overflow: hidden; }
  .list { position: relative; flex: 1; min-height: 0; overflow: auto; touch-action: pan-y; overscroll-behavior: contain; scrollbar-width: none; }
  /* Back stays clear of the round screen corners (spec/phone.yaml, phone.player.panel). */
  .foot { padding: var(--S) var(--M) var(--b); }
  .tall .foot { padding-inline: var(--x); }
  .foot .btn { width: 100%; }
  .tall .over { align-items: flex-end; }
  /* The menus are a shade over the picture: clear on its side, reaching --shade over the fade. */
  .tall .side { width: 100%; max-height: calc(75% + var(--fade-up)); padding-top: var(--fade-up); background: linear-gradient(#0000, var(--shade) var(--fade-up)); }
  .player:not(.tall) .over { justify-content: flex-end; }
  .player:not(.tall) .side { width: calc(min(340px, 60%) + var(--fade-side)); height: 100%; padding: 0 var(--x) 0 var(--fade-side); background: linear-gradient(to right, #0000, var(--shade) var(--fade-side)); }
  .side h2 { flex: none; padding: var(--M) var(--M) var(--S); }
  .side h3 { font: 400 var(--caption)/var(--body-line) 'Inter Variable', sans-serif; letter-spacing: 0.2em; text-transform: uppercase; color: var(--t4); padding: var(--M) var(--M) 0; }
  .list button { width: 100%; min-height: var(--touch); display: flex; align-items: center; gap: var(--M); padding: 0 var(--M); }
  .list button:active { background: #ffffff0f; }
  .side b { margin-left: auto; flex: none; font-weight: 400; color: var(--t4); }
  .side em { flex: none; width: var(--icon); }
  .list .ch { min-height: calc(var(--chapter-pic) * 9 / 16 + 2 * var(--S)); }
  .ch img, .ch .pic { flex: none; width: var(--chapter-pic); aspect-ratio: 16 / 9; object-fit: cover; border-radius: var(--r-card); background: #ffffff0f; box-shadow: inset 0 0 0 1px #ffffff14; }
  .ch[aria-current] img, .ch[aria-current] .pic { box-shadow: 0 0 0 var(--focus-line) var(--acc); }
  .ch .no { flex: none; width: var(--icon); text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--t4); }
  .ch .two { flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: start; }
  .ch small { font-size: inherit; color: var(--t4); font-variant-numeric: tabular-nums; }
  .ch[aria-current] .no, .ch .now { color: var(--acc); }
</style>
