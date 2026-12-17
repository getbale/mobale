<script lang="ts">
  // A live readout of how playback keeps time, for finding drift (Playback info → Sync readout). It measures what a
  // page can see: the shown frame against the playing position, the playing position against real time, dropped
  // frames, and how the pieces keep up. The sound itself can't be read without a test signal (mobale-sync.pages.dev).
  import type { Pieces } from '../lib/pieces.ts';

  let { video: el, pieces, how }: { video: () => HTMLVideoElement; pieces: () => Pieces | null; how: string } = $props();

  let lines = $state<[string, string][]>([]);
  // Since the last jump (seek, pause, speed change): the frame lag per second, and the clock against real time.
  let since = 0, lost = 0, last: { wall: number; media: number; rate: number } | null = null;
  let lag: [number, number][] = [];
  let frames: number[] = [];

  const reset = () => { since = performance.now(); lost = 0; last = null; lag = []; frames = []; };
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  /** Milliseconds per minute, by least squares over [seconds, ms] points. */
  function trend(p: [number, number][]) {
    if (p.length < 20) return null;
    const mx = mean(p.map((x) => x[0])), my = mean(p.map((x) => x[1]));
    const sxx = p.reduce((s, x) => s + (x[0] - mx) ** 2, 0);
    return sxx ? (p.reduce((s, x) => s + (x[0] - mx) * (x[1] - my), 0) / sxx) * 60 : null;
  }
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  $effect(() => {
    const video = el();
    reset();
    let frame = 0;
    const fr = (_: number, m: VideoFrameCallbackMetadata) => { frames.push((video.currentTime - m.mediaTime) * 1000); frame = video.requestVideoFrameCallback(fr); };
    if ('requestVideoFrameCallback' in video) frame = video.requestVideoFrameCallback(fr);
    const jump = () => reset();
    for (const e of ['seeking', 'pause', 'ratechange', 'emptied']) video.addEventListener(e, jump);

    const tick = window.setInterval(() => {
      const now = performance.now(), t = video.currentTime;
      if (!video.paused && last && last.rate === video.playbackRate) lost += ((now - last.wall) / 1000) * video.playbackRate - (t - last.media);
      last = video.paused ? null : { wall: now, media: t, rate: video.playbackRate };
      const f = frames.splice(0);
      if (f.length && !video.paused) lag.push([(now - since) / 1000, mean(f)]);
      const slope = trend(lag);
      const q = video.getVideoPlaybackQuality();
      const p = pieces();
      const delay = (video as HTMLVideoElement & { mozFrameDelay?: number }).mozFrameDelay;
      lines = [
        ['Picture vs clock', `${f.length ? Math.round(mean(f)) : '–'} ms${slope === null ? '' : `, ${slope >= 0 ? '+' : ''}${slope.toFixed(1)} ms/min`}`],
        ...(delay !== undefined ? [['Frame delay', `${Math.round(delay * 1000)} ms`] as [string, string]] : []),
        ['Clock lost to real time', `${(Math.abs(lost) < 0.005 ? 0 : lost).toFixed(2)} s`],
        ['Dropped frames', `${q.droppedVideoFrames} of ${q.totalVideoFrames}`],
        ['Loaded ahead', `${(p ? p.ahead() : ahead(video)).toFixed(1)} s`],
        ...(p ? [['Pieces', `${p.stats.pieces}, built in ${p.stats.buildMs} ms (at most ${p.stats.maxBuildMs}), ${p.stats.refills} ${p.stats.refills === 1 ? 'start' : 'starts'}`] as [string, string]] : []),
        ['Since last jump', clock((now - since) / 1000)],
      ];
    }, 1000);
    return () => {
      clearInterval(tick);
      if (frame) video.cancelVideoFrameCallback(frame);
      for (const e of ['seeking', 'pause', 'ratechange', 'emptied']) video.removeEventListener(e, jump);
    };
  });

  function ahead(video: HTMLVideoElement) {
    const b = video.buffered, t = video.currentTime;
    for (let k = 0; k < b.length; k++) if (t >= b.start(k) - 0.5 && t < b.end(k)) return b.end(k) - t;
    return 0;
  }
</script>

<div class="readout" role="group" aria-label="Sync readout">
  <b>{how}</b>
  {#each lines as [k, v] (k)}<span>{k}</span><span>{v}</span>{/each}
</div>

<style>
  .readout {
    position: absolute; left: var(--x); top: calc(var(--t) + var(--touch) + var(--S)); z-index: 2; pointer-events: none;
    display: grid; grid-template-columns: auto auto; column-gap: var(--M); padding: var(--S) var(--M); border-radius: var(--r-card);
    background: #000000b3; font: 500 var(--caption)/var(--body-line) 'Inter Variable', sans-serif; font-variant-numeric: tabular-nums; color: #fff;
  }
  b { grid-column: 1 / -1; font-weight: 600; color: var(--acc-text); }
  span:nth-of-type(odd) { color: var(--t3); }
</style>
