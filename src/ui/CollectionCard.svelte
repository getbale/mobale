<script lang="ts">
  // A collection's poster and name (spec: captions as the other grids, no badges). A tap opens the collection.
  import { collectionPath } from '../lib/collections.ts';
  import type { CollectionCard } from '../lib/types.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Pic from './Pic.svelte';

  let { card, width }: { card: CollectionCard; width?: number } = $props();
</script>

<button class="card poster" style:width={width ? `${width}px` : '100%'} onclick={() => ui.go(collectionPath(card))}>
  <span class="pic"><Pic src={card.poster_url} hash={card.poster_thumbhash} fallback={card.title} /></span>
  <span class="ti one">{card.title}</span>
</button>
