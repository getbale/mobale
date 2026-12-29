<script lang="ts">
  // Search's filter "Request": the titles that can be requested, movies and series, as a grid that reads on as it is scrolled
  // (spec ui-pages B.2 item 5; mockup docs/mockups/search-request.png).
  import type { Snippet } from 'svelte';
  import { GAP } from '../lib/layout.ts';
  import { reach } from '../lib/reach.svelte.ts';
  import type { RequestSearch } from '../lib/requestSearch.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import { count } from '../lib/text.ts';
  import Problem from './Problem.svelte';
  import RequestCard from './RequestCard.svelte';

  let { found, top, empty }: { found: RequestSearch; top: number; empty: Snippet } = $props();
  const grid = $derived(screen.at.grid);
  const some = $derived(found.cards.length);
  let view = $state<HTMLDivElement>();
  let end = $state<HTMLDivElement>();

  // Looks again after each page, and once the server is back: the next one is due as long as the end is within a screen.
  $effect(() => {
    void found.cards;
    void reach.back;
    if (!end || !found.more) return;
    const near = new IntersectionObserver(([e]) => { if (e!.isIntersecting) void found.next(); }, { root: view, rootMargin: '100% 0px' });
    near.observe(end);
    return () => near.disconnect();
  });
</script>

<div class="view" style="--foot:var(--bottom)" style:mask-image="linear-gradient(transparent {top - GAP.M}px,#000 {top}px)" style:scroll-padding-top="{top}px" bind:this={view}>
  {#if found.failed}<Problem error={found.failed} retry={found.again} />
  {:else if !some && !found.reading && !found.more}{@render empty()}
  {:else}
    <div class="all" style:padding-top="{top}px">
      <div class="head"><h2 class="one">Available to request</h2>{#if some}<small>{count(some)}{found.more ? '+' : ''}</small>{/if}</div>
      <div class="cards" role="list" aria-label="Available to request" style:grid-template-columns="repeat({grid.count}, {grid.width}px)">
        {#each found.cards as card, k (card.key)}<div role="listitem" aria-posinset={k + 1} aria-setsize={some}><RequestCard {card} width={grid.width} /></div>{/each}
        {#if found.reading || found.more}
          {#each { length: some ? 2 * grid.count - (some % grid.count) : 12 } as _, k (k)}
            <div aria-hidden="true"><div class="sk" style="aspect-ratio:2/3;border-radius:var(--r-poster)"></div><div class="sk" style="width:70%;height:13px;margin-top:10px"></div></div>
          {/each}
        {/if}
      </div>
      <div bind:this={end}></div>
    </div>
  {/if}
</div>
{#if found.reading}<div class="sweep"></div>{/if}

<style>
  .all { padding-bottom: calc(var(--bottom) + var(--L)); }
  .cards { display: grid; gap: var(--M); padding: 0 var(--G); }
  /* A swipe can stop at the heading and at any row, as in the library's grid. */
  .head { scroll-snap-align: start; }
  .cards > :global(*) { scroll-snap-align: end; }
</style>
