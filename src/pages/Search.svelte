<script lang="ts">
  // Titles and people of the library, and titles to request where the profile may (spec ui-pages B.2 item 5; mockups
  // docs/mockups/search.png and search-request.png).
  import { onMount, untrack } from 'svelte';
  import { api, query as encode } from '../lib/api.svelte.ts';
  import { GAP } from '../lib/layout.ts';
  import { requests } from '../lib/requestCalls.svelte.ts';
  import { RequestSearch } from '../lib/requestSearch.svelte.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import { count } from '../lib/text.ts';
  import type { Person } from '../lib/types.ts';
  import { openPerson, ui } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Pic from '../ui/Pic.svelte';
  import RequestCard from '../ui/RequestCard.svelte';
  import RequestGrid from '../ui/RequestGrid.svelte';
  import Row from '../ui/Row.svelte';

  const TYPES = [['All', 'video'], ['Movies', 'movie'], ['Series', 'series'], ['Request', 'request']] as const;
  type Type = (typeof TYPES)[number][1];
  let typed = $state('');
  let q = $state('');
  let picked = $state<Type>('video');
  const types = $derived(requests.may.request ? TYPES : TYPES.slice(0, 3));
  const type = $derived<Type>(types.some(([, value]) => value === picked) ? picked : 'video');
  let total = $state<number | null>(null);
  let people = $state.raw<Person[] | null>(null);
  let field: HTMLInputElement;
  let view = $state<HTMLDivElement>();
  // What the keyboard leaves free.
  let room = $state(innerHeight);
  const top = $derived(screen.at.contentTop + GAP.S + 30 + GAP.L);

  onMount(() => {
    field.focus();
    void requests.look();
    const v = visualViewport;
    if (!v) return;
    const fit = () => (room = v.height);
    fit();
    v.addEventListener('resize', fit);
    return () => v.removeEventListener('resize', fit);
  });

  let wait = 0;
  function now() {
    clearTimeout(wait);
    q = typed.trim();
  }
  function ontype() {
    clearTimeout(wait);
    if (typed.trim()) wait = window.setTimeout(now, 300);
    else now();
  }
  const submit = (e: Event) => { e.preventDefault(); now(); field.blur(); };
  const clear = () => { typed = ''; now(); field.focus(); };

  // A server that doesn't limit people to what this viewer may see is not asked for any.
  let scoped: Promise<boolean> | undefined;
  const safe = () => (scoped ??= api<{ people_media_scope?: boolean }>('/catalog/search/capabilities').then((c) => !!c.people_media_scope, (e) => { scoped = undefined; throw e; }));
  const lacks = parts();
  let turn = $state(0);
  $effect(() => {
    void turn;
    const ask = { q, media_scope: type, limit: 20 };
    people = null;
    if (!ask.q || type === 'request') return;
    const stop = new AbortController();
    (async () => {
      let found: Person[] = [];
      try { if (await safe()) found = (await api<{ items: Person[] }>(`/catalog/people?${encode(ask)}`, { signal: stop.signal })).items; } catch (e) { if (!stop.signal.aborted) lacks('people', () => { if (!stop.signal.aborted) turn++; }, e); /* the titles are the answer */ }
      if (!stop.signal.aborted) people = found;
    })();
    return () => stop.abort();
  });

  // Titles to request, from two characters on. All and Request ask for the same ones.
  const wanted = new RequestSearch();
  const wantedFor = $derived(requests.may.request && [...q].length > 1 ? q : '');
  const wantedKind = $derived(type === 'movie' || type === 'series' ? type : 'all');
  $effect(() => { const [text, kind] = [wantedFor, wantedKind]; untrack(() => wanted.ask(text, kind)); return () => wanted.ask('', ''); });
  /** Nothing in the library: what the page says waits for the people and for the titles to request. */
  const waiting = $derived(total === 0 && (!people || (!people.length && wanted.reading)));
  const row = $derived(wanted.cards.length > 0 && !waiting);
</script>

{#snippet lead()}
  {#if people?.length}
    <Row title="People" count={people.length > screen.at.grid.count ? people.length : undefined} items={people} key={(x) => x.id}>
      {#snippet card(p)}
        <button class="card person" style:width="{screen.at.grid.width}px" onclick={() => openPerson(p.id!)}>
          <span class="pic"><Pic src={p.photo_url} hash={p.photo_thumbhash} fallback={p.name.slice(0, 1)} /></span>
          <span class="ti one">{p.name}</span>
        </button>
      {/snippet}
    </Row>
  {/if}
  {#if total !== 0}<div class="head"><h2>Titles</h2>{#if total}<small>{count(total)}</small>{/if}</div>
  {:else if !people?.length}<div class="none">{@render nothing('You can request a title below.')}</div>{/if}
{/snippet}
{#snippet tail()}
  <Row title="Available to request" items={wanted.cards} key={(x) => x.key}>{#snippet card(x)}<RequestCard card={x} width={screen.at.poster} />{/snippet}</Row>
{/snippet}
{#snippet nothing(hint: string)}<h2>No matches for “{q}”</h2><div class="q">{hint}</div>{/snippet}

<!-- Scrolling puts the keyboard away. -->
<div ontouchmove={() => field.blur()} onwheel={() => field.blur()} role="presentation">
  {#if type === 'request' && wantedFor}
    {#key wantedFor}
      <RequestGrid found={wanted} {top}>
        {#snippet empty()}<div class="mid" style:height="{room}px">{@render nothing('Try a shorter title or a different filter.')}</div>{/snippet}
      </RequestGrid>
    {/key}
  {:else if q && type !== 'request'}
    <Grid bind:view bind:total query={{ q, type }} name="Titles" {top} foot="var(--bottom)" lead={people?.length || total !== 0 || row ? lead : undefined} tail={row ? tail : undefined}>
      {#snippet empty()}
        {#if !waiting}<div class="mid" style:height="{room}px">{@render nothing('Try a shorter title or name.')}</div>{/if}
      {/snippet}
    </Grid>
    {#if waiting}<div class="sweep"></div>{/if}
  {:else}
    <div class="mid" style:height="{room}px"><h2>Find something to watch</h2><div class="q">Type a title or a person’s name.</div></div>
  {/if}
</div>
<header class="top clear">
  <button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button>
  <form role="search" onsubmit={submit}>
    <Icon name="search" />
    <input bind:this={field} bind:value={typed} oninput={ontype} aria-label="Search" placeholder="Movies, series and people" maxlength="200"
      enterkeyhint="search" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" />
    {#if typed}<button type="button" aria-label="Clear" onclick={clear}><Icon name="x" /></button>{/if}
  </form>
</header>
{#if q}
  <div class="types pills">
    {#each types as [label, value] (value)}<button class="pill" class:on={type === value} aria-pressed={type === value} onclick={() => (picked = value)}>{label}</button>{/each}
  </div>
{/if}

<style>
  .mid { position: absolute; inset: 0 0 auto; padding: calc(var(--content-top) + var(--S)) var(--G) 0; display: grid; place-content: center; justify-items: center; gap: var(--S); text-align: center; overflow-wrap: anywhere; }
  .none { display: grid; justify-items: center; gap: var(--S); padding: 0 var(--G); margin-bottom: var(--L); text-align: center; overflow-wrap: anywhere; }
  form { flex: 1; height: var(--touch); margin: 0; border-radius: var(--button-r); background: #ffffff1a; color: var(--t4); display: flex; align-items: center; gap: var(--S); padding-inline-start: var(--M); }
  form > button { flex: none; width: var(--touch); height: var(--touch); display: grid; place-items: center; color: var(--t3); }
  /* Under 16 px, phones zoom the page when a field is tapped. */
  input { flex: 1; height: 100%; font: 400 16px 'Inter Variable', sans-serif; background: none; border: 0; color: #fff; caret-color: var(--acc); user-select: text; -webkit-user-select: text; }
  input:focus-visible { outline: none; }
  input::placeholder { color: var(--t4); opacity: 1; }
  .types { position: absolute; z-index: 4; inset: calc(var(--content-top) + var(--S)) 0 auto; }
</style>
