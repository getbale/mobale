<script lang="ts">
  import { api, explain } from '../lib/api.svelte.ts';
  import { shelves as shelvesOf, type Shelf } from '../lib/collections.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { count } from '../lib/text.ts';
  import type { CollectionTab, Library } from '../lib/types.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Letters from '../ui/Letters.svelte';
  import Problem from '../ui/Problem.svelte';
  import Shelves from '../ui/Shelves.svelte';
  import TopBar from '../ui/TopBar.svelte';

  let { active }: { active: boolean } = $props();
  const SORTS: [string, string][] = [['title', 'Title'], ['-added_at', 'Date added'], ['-year', 'Year'], ['-rating_imdb', 'Rating']];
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
  // Browse or Collections (spec: the library menu; Silo's Android app keeps the choice). Collections is offered only
  // while the library has some.
  let mode = $state(localStorage.getItem('mobale.libview') === 'collections' ? 'collections' : 'browse');
  let shelves = $state.raw<Shelf[] | null>(null);
  let shelvesFor = '';
  const lacks = parts();
  $effect(() => {
    const id = library?.id;
    if (!id || id === shelvesFor) return;
    shelvesFor = id;
    shelves = null;
    void readShelves(id);
  });
  async function readShelves(id: string) {
    const mine = () => library?.id === id;
    try {
      const t = await api<CollectionTab>(`/library/${encodeURIComponent(id)}/collections`);
      if (mine()) shelves = shelvesOf(t);
    } catch (e) {
      if (!mine()) return;
      shelves = [];
      lacks('shelves', () => mine() && readShelves(id), e);
    }
  }
  const showing = $derived(mode === 'collections' && shelves?.length ? 'collections' : mode === 'collections' && !shelves ? 'wait' : 'browse');
  const collections = $derived(shelves?.reduce((n, x) => n + x.cards.length, 0) ?? 0);
  function choose(m: string) { mode = m; localStorage.setItem('mobale.libview', m); }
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
  const pickLibrary = () => ui.open({ title: library!.name, rows: [], body: menu });
  function pick(l: Library) {
    ui.close();
    chosen = l.id; status = ''; genre = '';
    localStorage.setItem('mobale.library', l.id);
  }
  const kinds = { movies: 'film', series: 'tv' } as Record<string, 'film' | 'tv'>;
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

{#snippet menu()}
  <h2 class="title">{library!.name}</h2>
  {#if shelves?.length}
    {#each [['browse', 'grid', 'Browse'], ['collections', 'library', 'Collections']] as const as [m, icon, label] (m)}
      <button class="mrow" class:on={showing === m} role="radio" aria-checked={showing === m} onclick={() => { ui.close(); choose(m); }}>
        <Icon name={icon} /><span class="one">{label}</span>{#if showing === m}<Icon name="check" />{/if}
      </button>
    {/each}
    <h3>Libraries</h3>
  {/if}
  {#each libraries! as l (l.id)}
    <button class="mrow" class:on={l === library} role="radio" aria-checked={l === library} onclick={() => pick(l)}>
      <Icon name={kinds[l.type] ?? 'layers'} /><span class="one">{l.name}</span>{#if l === library}<Icon name="check" />{/if}
    </button>
  {/each}
{/snippet}

{#if failed}<Problem error={failed} retry={load} />
{:else if library && showing === 'collections'}
  <Shelves shelves={shelves!} name={library.name} top={head + 17} bind:view />
  <div class="lib" bind:clientHeight={head}>
    <div class="head name">
      <button onclick={pickLibrary}><h1 class="one">{library.name}</h1><Icon name="down" /></button>
      <span class="q one">{count(collections)} {collections === 1 ? 'collection' : 'collections'}</span>
    </div>
  </div>
{:else if library && showing === 'wait'}<div class="sweep"></div>
{:else if library}
  <Grid bind:this={grid} bind:view bind:total {query} name={library.name} library={library?.id} top={head + 17}>
    {#snippet empty()}
      <div>{filter ? 'No titles match the current filters.' : 'This library is empty.'}</div>
      {#if filter}<button class="btn" onclick={() => { status = ''; genre = ''; }}>Clear filters</button>{/if}
    {/snippet}
  </Grid>
  <div class="lib" bind:clientHeight={head}>
    <div class="head name">
      <button onclick={pickLibrary}><h1 class="one">{library.name}</h1><Icon name="down" /></button>
      {#if total !== null}<span class="q one">{count(total)} {total === 1 ? 'title' : 'titles'}</span>{/if}
    </div>
    <div class="pills">
      <button class="pill" onclick={pickSort}>Sort · {SORTS.find(([v]) => v === sort)?.[1]} <Icon name="down" size={13} /></button>
      <button class="pill" class:on={filter} onclick={pickFilter}>Filter{filter ? ` · ${filter}` : ''} <Icon name="down" size={13} /></button>
      <button class="pill" onclick={pickLetter}>A–Z</button>
    </div>
  </div>
{:else if libraries}<div class="message">There are no movie or series libraries here.</div>
{:else}<div class="sweep"></div>{/if}
<TopBar clear />
{#if letters}<Letters {letters} onpick={(p) => { letters = null; grid?.reveal(p); }} onclose={() => (letters = null)} />{/if}

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; padding-top: var(--content-top); }
  .name button { display: flex; align-items: center; gap: var(--S); min-height: var(--pill); }
  .name span { flex: none; }
  .title { padding: var(--M) var(--M) var(--S); }
  h3 { font-size: var(--caption); line-height: var(--body-line); font-weight: 400; letter-spacing: 0.26em; text-transform: uppercase; color: var(--t4);
    padding: var(--M) var(--M) var(--S); margin-top: var(--S); border-top: 1px solid var(--hairline); }
  .mrow { width: 100%; height: var(--touch); display: flex; align-items: center; gap: var(--M); padding: 0 var(--M); text-align: start; }
  .mrow span { flex: 1; }
  .mrow:active { background: var(--rest); }
  .mrow.on { color: var(--acc-text); }
</style>
