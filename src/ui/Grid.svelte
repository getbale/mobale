<script lang="ts">
  // A grid of any length: only the cards on and near the screen exist, and the list is read a page at a time.
  import { untrack } from 'svelte';
  import { api, query as encode } from '../lib/api.svelte.ts';
  import { GAP, SIDE } from '../lib/layout.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import type { Item } from '../lib/types.ts';
  import Card from './Card.svelte';
  import Problem from './Problem.svelte';

  let { query, top, empty, lead, total = $bindable(null), view = $bindable(), y = $bindable(0), foot = 'var(--tabs)' }: {
    query: Record<string, string | undefined>; top: number; empty: import('svelte').Snippet; /** What scrolls above the cards. */ lead?: import('svelte').Snippet; total?: number | null;
    view?: HTMLDivElement; y?: number; foot?: string;
  } = $props();
  const PAGE = 60;
  let items = $state.raw<Record<number, Item>>({});
  let failed = $state.raw<unknown>(null);
  let turn = 0;
  let cursor: string | undefined;
  let asked = new Set<number>();
  let stop = new AbortController();

  const col = $derived(screen.at.grid.count);
  const w = $derived(screen.at.grid.width);
  const pitch = $derived(Math.floor(w * 1.5) + 8 + 17 + GAP.M);
  let led = $state(0);
  const from = $derived(top + (lead ? led : 0));
  const rows = $derived(Math.ceil((total ?? 12) / col));
  const first = $derived(Math.max(0, Math.floor((y - from - screen.at.h) / pitch)));
  const last = $derived(Math.min(rows, Math.ceil((y - from + 2 * screen.at.h) / pitch)));
  const shown = $derived(Array.from({ length: Math.max(0, Math.min((last - first) * col, (total ?? 12) - first * col)) }, (_, k) => first * col + k));

  async function read(page: number) {
    if (asked.has(page)) return;
    asked.add(page);
    const mine = turn;
    try {
      const r = await api<{ items: Item[]; total: number; window_cursor?: string }>(
        `/catalog?${encode({ ...query, limit: PAGE, poster_width: px(w), ...(page ? { seek: page * PAGE, cursor: cursor } : {}) })}`, { signal: stop.signal });
      if (mine !== turn) return;
      cursor ??= r.window_cursor;
      items = { ...items, ...Object.fromEntries(r.items.map((i, k) => [page * PAGE + k, i])) };
      if (!page || total === null) total = r.total;
    } catch (e) {
      if (mine !== turn) return;
      asked.delete(page);
      if (!page) failed = e;
    }
  }
  function restart() {
    turn++;
    stop.abort();
    stop = new AbortController();
    asked = new Set();
    cursor = undefined;
    items = {};
    total = null;
    failed = null;
    read(0);
  }
  const key = $derived(JSON.stringify(query));
  $effect(() => { key; untrack(() => { if (view) view.scrollTop = 0; y = 0; restart(); }); });
  $effect(() => {
    if (total === null || !shown.length) return;
    const [a, b] = [Math.floor(shown[0]! / PAGE), Math.floor(shown.at(-1)! / PAGE)];
    untrack(() => { for (let p = a; p <= b; p++) read(p); });
  });
  export function reveal(position: number) {
    if (!view) return;
    // The nearest place a swipe could have stopped at that shows the whole row.
    const rest = (view.scrollHeight - view.clientHeight) % pitch;
    view.scrollTop = Math.max(0, Math.floor((Math.floor(position / col) * pitch - rest) / pitch) * pitch + rest);
  }
</script>

<div class="view" style:mask-image="linear-gradient(transparent {top - GAP.M}px,#000 {top}px)" style:--foot={foot} style:scroll-padding-top="{top}px" bind:this={view} onscroll={() => (y = view!.scrollTop)}>
  {#if failed}<Problem error={failed} retry={restart} />
  {:else if total === 0 && !lead}<div class="message">{@render empty()}</div>
  {:else}
    <div style:height="calc({from + rows * pitch}px + {foot} + {GAP.L - GAP.M}px)" style="position:relative">
      {#if lead}<div class="lead" style:top="{top}px" bind:clientHeight={led}>{@render lead()}</div>{/if}
      {#each { length: rows } as _, r (r)}<i class="mark" style:top="{from + (r + 1) * pitch - GAP.M - 1}px"></i>{/each}
      {#each shown as k (k)}
        <div class="cell" style:width="{w}px" style:transform="translate({SIDE + (k % col) * (w + GAP.M)}px,{from + Math.floor(k / col) * pitch}px)">
          {#if items[k]}<Card item={items[k]} />{:else}<div class="sk" style="aspect-ratio:2/3;border-radius:var(--r-poster)"></div><div class="sk" style="width:70%;height:13px;margin-top:10px"></div>{/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
{#if total === null && !failed}<div class="sweep"></div>{/if}

<style>
  .cell { position: absolute; left: 0; top: 0; contain: layout; }
  .mark { position: absolute; height: 1px; width: 1px; pointer-events: none; }
  .lead { position: absolute; left: 0; right: 0; display: flow-root; }
</style>
