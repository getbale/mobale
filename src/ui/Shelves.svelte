<script lang="ts">
  // A library's Collections on a touch screen (spec: ui-pages B.2 item 2): the grid's cards, each shelf an admin made
  // under its own heading in the server's order, the rest under "More collections"; no headings when there are no shelves.
  import type { Shelf } from '../lib/collections.ts';
  import { GAP } from '../lib/layout.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import CollectionCard from './CollectionCard.svelte';

  let { shelves, name, top, view = $bindable() }: { shelves: Shelf[]; /** The library's. */ name: string; top: number; view?: HTMLDivElement } = $props();
  const named = $derived(shelves.some((x) => x.name));
</script>

<div class="view" style:mask-image="linear-gradient(transparent {top - GAP.M}px,#000 {top}px)" style:scroll-padding-top="{top}px" bind:this={view}>
  <div class="fadein" style:padding-top="{top}px" style="padding-bottom:calc(var(--tabs) + var(--L))">
    {#each shelves as shelf, k (k)}
      {#if named}<div class="head"><h2 class="one">{shelf.name || 'More collections'}</h2></div>{/if}
      <div class="cards" role="list" aria-label={named ? shelf.name || 'More collections' : name} style:grid-template-columns="repeat({screen.at.grid.count}, {screen.at.grid.width}px)">
        {#each shelf.cards as card (`${card.source}:${card.id}`)}<div role="listitem"><CollectionCard {card} /></div>{/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .cards { display: grid; column-gap: var(--M); row-gap: var(--M); padding: 0 var(--G); margin-bottom: var(--L); }
</style>
