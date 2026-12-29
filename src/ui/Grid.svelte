<script lang="ts">
  // A grid of any length: only the cards on and near the screen exist, and the list is read a page at a time.
  import { untrack } from 'svelte';
  import { api, query as encode } from '../lib/api.svelte.ts';
  import { GAP, SIDE } from '../lib/layout.ts';
  import { parts, reach } from '../lib/reach.svelte.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import type { Item } from '../lib/types.ts';
  import Card from './Card.svelte';
  import Problem from './Problem.svelte';

  let { query, name, library, top, empty, lead, tail, total = $bindable(null), view = $bindable(), y = $bindable(0), foot = 'var(--tabs)' }: {
    query: Record<string, string | undefined>; /** What a screen reader calls it (spec behavior-spec SR-2). */ name: string; /** The one its titles open in. */ library?: string; top: number; empty: import('svelte').Snippet; /** What scrolls above the cards. */ lead?: import('svelte').Snippet; /** What comes after the last. */ tail?: import('svelte').Snippet; total?: number | null;
    view?: HTMLDivElement; y?: number; foot?: string;
  } = $props();
  const PAGE = 60;
  let items = $state.raw<Record<number, Item>>({});
  let failed = $state.raw<unknown>(null);
  let turn = 0;
  let cursor: string | undefined;
  let asked = new Set<number>();
  const lacks = parts();
  let stop = new AbortController();

  const col = $derived(screen.at.grid.count);
  const w = $derived(screen.at.grid.width);
  const pitch = $derived(Math.floor(w * 1.5) + 8 + 17 + GAP.M);
  let led = $state(0);
  let tailed = $state(0);
  const from = $derived(top + (lead ? led : 0));
  const rows = $derived(Math.ceil((total ?? 12) / col));
  /** Where the page goes on after the cards: an L under the last row's titles. */
  const end = $derived(from + rows * pitch + (rows ? GAP.L - GAP.M : 0));
  const first = $derived(Math.max(0, Math.floor((y - from - screen.at.h) / pitch)));
  const last = $derived(Math.min(rows, Math.ceil((y - from + 2 * screen.at.h) / pitch)));
  const shown = $derived(Array.from({ length: Math.max(0, Math.min((last - first) * col, (total ?? 12) - first * col)) }, (_, k) => first * col + k));

  const fetchPage = (page: number, cursor?: string) => api<{ items: Item[]; total: number; window_cursor?: string }>(
    `/catalog?${encode({ ...query, limit: PAGE, poster_width: px(w), ...(page ? { seek: page * PAGE, cursor } : {}) })}`, { signal: stop.signal });
  const placed = (page: number, list: Item[]) => Object.fromEntries(list.map((i, k) => [page * PAGE + k, i]));
  async function read(page: number) {
    if (asked.has(page)) return;
    asked.add(page);
    const mine = turn;
    try {
      const r = await fetchPage(page, cursor);
      if (mine !== turn) return;
      cursor ??= r.window_cursor;
      items = { ...items, ...placed(page, r.items) };
      if (!page || total === null) total = r.total;
    } catch (e) {
      if (mine !== turn) return;
      asked.delete(page);
      if (!page) failed = e;
      else void reach.missed(e);
    }
  }
  function restart() {
    turn++;
    lacks.clear();
    stop.abort();
    stop = new AbortController();
    asked = new Set();
    cursor = undefined;
    items = {};
    total = null;
    failed = null;
    read(0);
  }
  /** The pages of the cards on and near the screen. */
  const near = () => {
    const [a, b] = shown.length ? [Math.floor(shown[0]! / PAGE), Math.floor(shown.at(-1)! / PAGE)] : [0, 0];
    return Array.from({ length: b - a + 1 }, (_, k) => a + k);
  };
  /** Reads the list again behind the cards shown, which change only where the list has. */
  export async function refresh() {
    if (failed) return restart();
    if (total === null) return;
    const mine = turn;
    try {
      const head = await fetchPage(0);
      const pages = near().filter((p) => p && p * PAGE < head.total);
      const rest = await Promise.all(pages.map((p) => fetchPage(p, head.window_cursor)));
      if (mine !== turn) return;
      const fresh = Object.assign(placed(0, head.items), ...rest.map((r, k) => placed(pages[k]!, r.items))) as Record<number, Item>;
      if (head.total === total && Object.entries(fresh).every(([k, i]) => JSON.stringify(i) === JSON.stringify(items[Number(k)]))) return;
      // What was being read for the old list is dropped.
      turn++;
      stop.abort();
      stop = new AbortController();
      asked = new Set([0, ...pages]);
      cursor = head.window_cursor;
      items = fresh;
      total = head.total;
      near().forEach(read);
    } catch (e) { if (mine === turn) lacks('list', refresh, e); /* the cards stay as they are until then */ }
  }
  const key = $derived(JSON.stringify(query));
  $effect(() => { key; untrack(() => { if (view) view.scrollTop = 0; y = 0; restart(); }); });
  // Also what is missing on the screen once the server is back.
  $effect(() => {
    void reach.back;
    if (total === null || !shown.length) return;
    const pages = near();
    untrack(() => pages.forEach(read));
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
    <div style:height="calc({end + (tail ? tailed : 0)}px + {foot})" style="position:relative">
      {#if lead}<div class="lead" style:top="{top}px" bind:clientHeight={led}>{@render lead()}</div>{/if}
      {#each { length: rows } as _, r (r)}<i class="mark" style:top="{from + (r + 1) * pitch - GAP.M - 1}px"></i>{/each}
      <div role="list" aria-label={name}>{#each shown as k (k)}
        <div class="cell" role="listitem" aria-posinset={k + 1} aria-setsize={total ?? -1} style:width="{w}px" style:transform="translate({SIDE + (k % col) * (w + GAP.M)}px,{from + Math.floor(k / col) * pitch}px)">
          {#if items[k]}<Card item={items[k]} {library} />{:else}<div class="sk" style="aspect-ratio:2/3;border-radius:var(--r-poster)"></div><div class="sk" style="width:70%;height:13px;margin-top:10px"></div>{/if}
        </div>
      {/each}</div>
      {#if tail && total !== null}<div class="tail fadein" style:top="{end}px" bind:clientHeight={tailed}>{@render tail()}</div>{/if}
    </div>
  {/if}
</div>
{#if total === null && !failed}<div class="sweep"></div>{/if}

<style>
  .cell { position: absolute; left: 0; top: 0; contain: layout; }
  .mark { position: absolute; height: 1px; width: 1px; pointer-events: none; }
  .lead, .tail { position: absolute; left: 0; right: 0; display: flow-root; }
</style>
