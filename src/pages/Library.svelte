<script lang="ts">
  import { api, explain } from '../lib/api.svelte.ts';
  import type { Library } from '../lib/types.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Letters from '../ui/Letters.svelte';
  import Problem from '../ui/Problem.svelte';
  import TopBar from '../ui/TopBar.svelte';

  let { active }: { active: boolean } = $props();
  const SORTS: [string, string][] = [['title', 'Title'], ['-added_at', 'Date added'], ['-year', 'Year'], ['-rating', 'Rating']];
  const WATCH: [string, string, unknown][] = [['Unwatched', 'watched', false], ['Watched', 'watched', true], ['In progress', 'in_progress', true]];
  let libraries = $state.raw<Library[] | null>(null);
  let failed = $state.raw<unknown>(null);
  let chosen = $state(localStorage.getItem('mobale.library') ?? '');
  let sort = $state('title');
  let status = $state('');
  let genre = $state('');
  let total = $state<number | null>(null);
  let head = $state(0);
  let view = $state<HTMLDivElement>();
  let grid = $state<ReturnType<typeof Grid>>();
  let letters = $state.raw<{ letter: string; position: number }[] | null>(null);

  const library = $derived(libraries?.find((l) => l.id === chosen) ?? libraries?.[0]);
  const type = $derived(library?.type === 'movies' ? 'movie' : library?.type === 'series' ? 'series' : 'video');
  const groups = $derived.by(() => {
    const g: unknown[] = [];
    const w = WATCH.find(([name]) => name === status);
    if (w) g.push({ match: 'all', rules: [{ field: w[1], op: 'is', value: w[2] }] });
    if (genre) g.push({ match: 'any', rules: [{ field: 'genre', op: 'contains', value: genre }] });
    return g;
  });
  const query = $derived({ library_id: library?.id, type, sort, groups: groups.length ? JSON.stringify(groups) : undefined });
  const filter = $derived([status, genre].filter(Boolean).join(', '));

  async function load() {
    failed = null;
    try {
      const all = (await api<{ items: Library[] }>('/user/libraries')).items;
      libraries = all.filter((l) => ['movies', 'series', 'mixed'].includes(l.type));
    } catch (e) { failed = e; }
  }
  load();

  const row = (on: boolean, label: string, run: () => void) => ({ icon: on ? ('check' as const) : undefined, label, run });
  const pickLibrary = () => ui.open({ title: 'Libraries', rows: libraries!.map((l) => row(l === library, l.name, () => {
    chosen = l.id; status = ''; genre = '';
    localStorage.setItem('mobale.library', l.id);
  })) });
  const pickSort = () => ui.open({ title: 'Sort', rows: SORTS.map(([v, label]) => row(v === sort, label, () => (sort = v))) });
  let opening = false;
  async function pickFilter() {
    if (opening) return;
    opening = true;
    try {
      const f = await api<{ genres: string[] }>(`/catalog/filters?library_id=${encodeURIComponent(library!.id)}&skip_technical=true`);
      ui.open({ title: 'Filter', rows: [
        row(!filter, 'All titles', () => { status = ''; genre = ''; }),
        ...WATCH.map(([name]) => row(name === status, name, () => (status = name === status ? '' : name))),
        ...f.genres.map((g) => row(g === genre, g, () => (genre = g === genre ? '' : g))),
      ] });
    } catch (e) { ui.say(explain(e)); }
    opening = false;
  }
  async function pickLetter() {
    if (opening) return;
    opening = true;
    try {
      const r = await api<{ letters: { letter: string; position: number }[] }>('/catalog/letters', { method: 'POST', body: { library_id: library!.id, type, match: 'all', groups } });
      if (r.letters.length) { sort = 'title'; letters = r.letters; }
    } catch (e) { ui.say(explain(e)); }
    opening = false;
  }
  $effect(() => { if (ui.toTop && active) view?.scrollTo({ top: 0, behavior: 'smooth' }); });
</script>

{#if failed}<Problem error={failed} retry={load} />
{:else if library}
  <Grid bind:this={grid} bind:view bind:total {query} top={head + 17}>
    {#snippet empty()}
      <div>{filter ? 'No titles match the current filters.' : 'This library is empty.'}</div>
      {#if filter}<button class="btn" onclick={() => { status = ''; genre = ''; }}>Clear filters</button>{/if}
    {/snippet}
  </Grid>
  <div class="lib" bind:clientHeight={head}>
    <div class="head name">
      <button onclick={pickLibrary}><h1 class="one">{library.name}</h1><Icon name="down" /></button>
      {#if total !== null}<span class="q one">{total.toLocaleString()} {total === 1 ? 'title' : 'titles'}</span>{/if}
    </div>
    <div class="pills">
      <button class="pill" onclick={pickSort}>Sort · {SORTS.find(([v]) => v === sort)?.[1]} <Icon name="down" size={13} /></button>
      <button class="pill" class:on={filter} onclick={pickFilter}>Filter{filter ? ` · ${filter}` : ''} <Icon name="down" size={13} /></button>
      <button class="pill" onclick={pickLetter}>A–Z</button>
    </div>
  </div>
{:else if libraries}<div class="message">There are no movie or series libraries here.</div>
{:else}<div class="sweep"></div>{/if}
<TopBar />
{#if letters}<Letters {letters} onpick={(p) => { letters = null; grid?.reveal(p); }} onclose={() => (letters = null)} />{/if}

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; background: var(--bg); padding-top: var(--content-top); }
  .lib::after { content: ''; position: absolute; inset: 100% 0 auto; height: 26px; background: linear-gradient(var(--bg), var(--bg0)); pointer-events: none; }
  .name button { display: flex; align-items: center; gap: 8px; min-height: 30px; }
  .name span { flex: none; }
</style>
