<script lang="ts">
  import { art } from '../lib/api.svelte.ts';
  import type { Item } from '../lib/types.ts';

  let { item }: { item: Item } = $props();
  let failed = $state('');
</script>

<div class="logo">
  {#if item.logo_url && item.logo_url !== failed}
    <img class="fadein" src={art(item.logo_url)} alt={item.title} onerror={() => (failed = item.logo_url!)} />
  {:else}
    <span class="two">{item.title}</span>
  {/if}
</div>
