<script lang="ts">
  import { art } from '../lib/api.svelte.ts';
  import type { Item } from '../lib/types.ts';

  let { item, patient = true }: { item: Item; /** False on a title's page: a slow logo shows the title as text until it is here. */ patient?: boolean } = $props();
  /** Spec TM-18. */
  const SLOW = 700;
  let failed = $state('');
  let here = $state('');
  let late = $state(false);
  $effect(() => {
    if (patient) return;
    const timer = setTimeout(() => (late = true), SLOW);
    return () => clearTimeout(timer);
  });
  const wait = $derived(late && here !== item.logo_url);
</script>

<div class="logo">
  {#if item.logo_url && item.logo_url !== failed}
    {#if wait}<span class="two">{item.title}</span>{/if}
    <img class:fadein={!late} class:coming={wait} src={art(item.logo_url)} alt={item.title} onload={() => (here = item.logo_url!)} onerror={() => (failed = item.logo_url!)} />
  {:else}
    <span class="two">{item.title}</span>
  {/if}
</div>

<style>
  .coming { position: absolute; visibility: hidden; }
</style>
