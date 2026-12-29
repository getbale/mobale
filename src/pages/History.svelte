<script lang="ts">
  // What this profile has watched, as Silo's web app lists it (catalog source "history"): movies and series, a series
  // once, by its latest watched episode. Opened from the profile menu (spec: ui-components, Profile menu).
  import { untrack } from 'svelte';
  import { count } from '../lib/text.ts';
  import { marks, ui } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';

  let { active }: { active: boolean } = $props();
  let grid = $state<ReturnType<typeof Grid>>();
  // Read again on each return, and after a change, behind the cards shown.
  let first = true;
  $effect(() => { marks.changed; ui.played; if (active) untrack(() => { if (first) first = false; else void grid?.refresh(); }); });
  // Without a sort, the server gives the latest watched first.
  const SORTS: [string, string][] = [['', 'Last watched'], ['title', 'Title'], ['-year', 'Year'], ['-rating_imdb', 'Rating']];
  let sort = $state('');
  let head = $state(0);
  let total = $state<number | null>(null);

  const pickSort = () => ui.open({ title: 'Sort', rows: SORTS.map(([v, label]) => ({ icon: v === sort ? ('check' as const) : undefined, label, run: () => { sort = v; } })) });
</script>

{#snippet lead()}
  <div class="count">
    <span>{total === null ? '' : `${count(total)} ${total === 1 ? 'title' : 'titles'}`}</span>
    <button onclick={pickSort}>{SORTS.find(([v]) => v === sort)?.[1]} <Icon name="down" size={13} /></button>
  </div>
{/snippet}

<Grid bind:this={grid} query={{ source: 'history', sort }} name="History" top={head + 17} foot="var(--bottom)" bind:total lead={total === 0 ? undefined : lead}>
  {#snippet empty()}
    <div class="none"><h2>Nothing watched yet</h2><div class="q">Movies and series you watch will be here.</div></div>
  {/snippet}
</Grid>
<div class="lib" bind:clientHeight={head}><h1 class="one">History</h1></div>
<header class="top clear"><button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button></header>

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; padding: var(--content-top) var(--G) 0; }
  .count { display: flex; justify-content: space-between; align-items: center; height: 22px; margin: 0 var(--G) var(--M); color: var(--title-rest); }
  .count button { position: relative; display: flex; align-items: center; gap: 4px; color: #fff; }
  .count button::after { content: ''; position: absolute; inset: calc(-1 * var(--touch-gap)); }
  .none { display: grid; gap: var(--S); }
</style>
