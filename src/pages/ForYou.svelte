<script lang="ts">
  import { untrack } from 'svelte';
  import { api, query } from '../lib/api.svelte.ts';
  import { GAP } from '../lib/layout.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import { count, VIDEO } from '../lib/text.ts';
  import type { Item } from '../lib/types.ts';
  import { marks, ui } from '../lib/ui.svelte.ts';
  import Card from '../ui/Card.svelte';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Problem from '../ui/Problem.svelte';
  import Row from '../ui/Row.svelte';
  import Skeleton from '../ui/Skeleton.svelte';
  import TopBar from '../ui/TopBar.svelte';

  let { active }: { active: boolean } = $props();
  interface Suggestions { kind?: string; key?: string; title: string; items: Item[] }
  const LISTS = [['', 'Recommended'], ['watchlist', 'Watchlist'], ['favorites', 'Favorites']] as const;
  // Without a sort, the server gives the latest saved first.
  const SORTS: [string, string][] = [['', 'Date added'], ['title', 'Title'], ['-year', 'Year'], ['-rating_imdb', 'Rating']];
  let list = $state<(typeof LISTS)[number][0]>('');
  let sort = $state('');
  let total = $state<number | null>(null);
  let rows = $state.raw<Suggestions[] | null>(null);
  let failed = $state.raw<unknown>(null);
  let head = $state(0);
  let view = $state<HTMLDivElement>();
  let grid = $state<ReturnType<typeof Grid>>();
  const top = $derived(head + GAP.M);

  const lacks = parts();
  let loading = false;
  let loaded = 0;
  async function load() {
    if (loading) return;
    loading = true;
    failed = null;
    try {
      const r = await api<{ items: Suggestions[] }>(`/recommendations/discover?${query({ poster_width: px(screen.at.poster) })}`);
      const fresh = r.items
        .map((x) => ({ ...x, title: x.kind === 'for-you-main' ? 'Top Picks' : x.title,
          items: x.items.filter((i, k, all) => VIDEO.includes(i.type) && all.findIndex((o) => o.content_id === i.content_id) === k) }))
        .filter((x) => x.items.length)
        .sort((a, b) => Number(b.kind === 'for-you-main') - Number(a.kind === 'for-you-main'));
      if (JSON.stringify(rows) !== JSON.stringify(fresh)) rows = fresh;
      loaded = Date.now();
    } catch (e) { if (!rows) failed = e; else lacks('rows', load, e); }
    loading = false;
  }
  // The rows are read again on each return, behind the cards shown (spec RT-4).
  $effect(() => { if (active) untrack(load); });
  $effect(() => { if (ui.played) untrack(load); });
  // Watchlist and Favorites are read again on each return, and after a change, behind the cards shown.
  $effect(() => { marks.changed; ui.played; if (active) untrack(() => { void grid?.refresh(); }); });
  $effect(() => { if (ui.toTop && active) view?.scrollTo({ top: 0, behavior: 'smooth' }); });

  const pickSort = () => ui.open({ title: 'Sort', rows: SORTS.map(([v, label]) => ({ icon: v === sort ? ('check' as const) : undefined, label, run: () => { sort = v; } })) });
</script>

<svelte:document onvisibilitychange={() => { if (!document.hidden && Date.now() - loaded > 300_000) load(); }} />

{#snippet lead()}
  <div class="count">
    <span>{total === null ? '' : `${count(total)} ${total === 1 ? 'title' : 'titles'}`}</span>
    <button onclick={pickSort}>{SORTS.find(([v]) => v === sort)?.[1]} <Icon name="down" size={13} /></button>
  </div>
{/snippet}

{#if list}
  {#key list}
    <Grid bind:this={grid} bind:view bind:total query={{ source: list, sort }} name={LISTS.find(([v]) => v === list)![1]} {top} lead={total === 0 ? undefined : lead}>
      {#snippet empty()}
        <div class="none"><h2>{list === 'watchlist' ? 'Your watchlist is empty' : 'You have no favorites yet'}</h2><div class="q">Titles you add {list === 'watchlist' ? 'to it ' : ''}will be here.</div></div>
      {/snippet}
    </Grid>
  {/key}
{:else}
  <div class="view" style:mask-image="linear-gradient(transparent {top - GAP.M}px,#000 {top}px)" bind:this={view}>
    {#if rows?.length}
      <div class="fadein" style="padding-bottom:var(--tabs)" style:padding-top="{top}px">
        {#each rows as r, k (`${r.kind} ${r.key} ${k}`)}
          <Row title={r.title} items={r.items} key={(x) => x.content_id}>{#snippet card(item)}<Card {item} width={screen.at.poster} />{/snippet}</Row>
        {/each}
      </div>
    {:else if rows}<div class="message"><div class="none"><h2>Nothing to suggest yet</h2><div class="q">Suggestions come as you watch.</div></div></div>
    {:else if failed}<Problem error={failed} retry={load} />
    {:else}<div style:padding-top="{top}px"><Skeleton kind="poster" /><Skeleton kind="poster" /><Skeleton kind="poster" /></div>{/if}
  </div>
  {#if !rows && !failed}<div class="sweep"></div>{/if}
{/if}
<div class="lib" bind:clientHeight={head}>
  <div class="head"><h1>For You</h1></div>
  <div class="pills">
    {#each LISTS as [v, label] (v)}<button class="pill" class:on={list === v} aria-pressed={list === v} onclick={() => { if (list !== v) { total = null; list = v; } }}>{label}</button>{/each}
  </div>
</div>
<TopBar clear />

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; padding-top: var(--content-top); }
  .count { display: flex; justify-content: space-between; align-items: center; height: 22px; margin: 0 var(--G) var(--M); color: var(--title-rest); }
  .count button { position: relative; display: flex; align-items: center; gap: 4px; color: #fff; }
  .count button::after { content: ''; position: absolute; inset: calc(-1 * var(--touch-gap)); }
  .none { display: grid; gap: var(--S); }
</style>
