<script lang="ts">
  import { untrack } from 'svelte';
  // Home's hero: the server's featured row. Moves on every 8 s (Silo's web app), can be swiped, opens on tap.
  // A copy of the last title sits before the first, and of the first after the last, so it loops.
  import { screen } from '../lib/screen.svelte.ts';
  import { DOT } from '../lib/text.ts';
  import type { Item } from '../lib/types.ts';
  import { openTitle, ui } from '../lib/ui.svelte.ts';
  import Facts from './Facts.svelte';
  import Logo from './Logo.svelte';
  import Pic from './Pic.svelte';

  let { items, idle, home, library }: { items: Item[]; idle: boolean; /** The one the row is about. */ library?: string; home: { line: number; art: number } } = $props();
  const STEP = 8000;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const n = $derived(items.length);
  const loop = $derived(n > 1 ? [items[n - 1]!, ...items, items[0]!] : items);
  let track: HTMLDivElement;
  // The dots fade out as soon as any of them would go under the top bar, rather than stopping half hidden there
  // (where Home's snapping can leave them on some screens).
  let dots: HTMLDivElement;
  let gone = $state(false);
  $effect(() => {
    screen.at.w; screen.at.h; n;
    const view = dots.closest('.view'), bar = document.querySelector<HTMLElement>('header.top');
    if (!view || !bar) return;
    const io = new IntersectionObserver(([e]) => { gone = !!e && !!e.rootBounds && e.boundingClientRect.top < e.rootBounds.top; },
      { root: view, rootMargin: `-${bar.offsetHeight}px 0px 0px 0px`, threshold: [0, 1] });
    // The dots themselves, not their taller touch area.
    const mark = dots.querySelector('i');
    if (mark) io.observe(mark);
    return () => io.disconnect();
  });
  let at = $state(0);
  let elapsed = $state(0);
  let touching = false;
  let settle = 0;

  const lead = () => (n > 1 ? 1 : 0);
  function to(k: number, behavior: ScrollBehavior = calm.matches ? 'instant' : 'smooth') {
    track.scrollTo({ left: (k + lead()) * track.clientWidth, behavior });
  }
  function rest() {
    if (touching || n < 2) return;
    const k = Math.round(track.scrollLeft / track.clientWidth);
    // The browser should have stopped it on a title; when it hasn't, finish the move.
    if (Math.abs(track.scrollLeft - k * track.clientWidth) > 2) return to(k - lead());
    if (k === 0) to(n - 1, 'instant');
    else if (k === n + 1) to(0, 'instant');
  }
  function onscroll() {
    const k = (Math.round(track.scrollLeft / track.clientWidth) - lead() + n) % n;
    if (k !== at) { at = k; elapsed = 0; }
    clearTimeout(settle);
    settle = window.setTimeout(rest, 120);
  }
  function lift(e: TouchEvent) {
    if (e.touches.length) return;
    touching = false;
    elapsed = 0;
    clearTimeout(settle);
    settle = window.setTimeout(rest, 120);
  }
  // On first sight, and again when the phone turns.
  // `at` is left out: it changes half way through a swipe, and moving the hero then pulls it away from the finger.
  $effect(() => { screen.at.w; n; untrack(() => { if (at >= n) at = 0; to(at, 'instant'); }); });
  $effect(() => {
    if (idle || ui.sheet || n < 2 || calm.matches) return;
    const timer = setInterval(() => {
      if (touching || document.hidden) return;
      elapsed += 100;
      if (elapsed >= STEP) { elapsed = 0; to(at + 1); }
    }, 100);
    return () => clearInterval(timer);
  });
</script>

<div class="track" role="group" aria-label="Featured" bind:this={track} {onscroll} ontouchstart={() => (touching = true)} ontouchend={lift} ontouchcancel={lift}>
  {#each loop as item, k (k)}
    {@const copy = n > 1 && (k === 0 || k === n + 1)}
    <div class="hero" role="link" tabindex={copy ? -1 : 0} aria-hidden={copy} style:min-height="{home.line + 17}px"
      onclick={() => openTitle(item, { library })} onkeydown={(e) => e.key === 'Enter' && openTitle(item, { library })}>
      <div class="art" style:height="{home.art}px"><Pic src={item.backdrop_url ?? item.poster_url} hash={item.backdrop_url ? item.backdrop_thumbhash : item.poster_thumbhash} eager={k < 2} /></div>
      <Logo {item} />
      <Facts {item} />
      <div class="syn two">{item.overview ?? ''}</div>
      <div class="q one">{item.genres?.slice(0, 3).join(DOT) || ' '}</div>
    </div>
  {/each}
</div>
<div class="dots" class:gone bind:this={dots}>
  {#if n > 1}
    {#each items as item, k (item.content_id)}
      <button class:on={k === at} aria-label={item.title} onclick={() => to(k)}><i><b style:width="{k === at ? (calm.matches ? 100 : (elapsed / STEP) * 100) : 0}%"></b></i></button>
    {/each}
  {/if}
</div>

<style>
  .track { display: flex; overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
  .track::-webkit-scrollbar { display: none; }
  .hero { flex: none; width: 100%; scroll-snap-align: start; scroll-snap-stop: always; cursor: pointer; padding-bottom: 43px; }
  .dots { position: relative; z-index: 2; height: var(--touch); margin: calc(-1 * var(--touch)) 0 9px; display: flex; justify-content: center; }
  .dots { transition: opacity 0.15s; }
  .dots.gone { opacity: 0; pointer-events: none; }
  .dots button { width: 24px; height: var(--touch); display: grid; place-items: center; }
  .dots i { display: block; width: 6px; height: 6px; border-radius: 3px; background: #ffffff4d; overflow: hidden; transition: width 0.15s; }
  .dots .on { width: 40px; }
  .dots .on i { width: 22px; }
  .dots b { display: block; height: 100%; background: #fff; }
</style>
