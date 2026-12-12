<script lang="ts">
  import { onMount } from 'svelte';
  import { api, query as encode } from '../lib/api.svelte.ts';
  import { GAP } from '../lib/layout.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import type { Person } from '../lib/types.ts';
  import { openPerson, ui } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Pic from '../ui/Pic.svelte';
  import Row from '../ui/Row.svelte';

  const TYPES = [['All', 'video'], ['Movies', 'movie'], ['Series', 'series']] as const;
  let typed = $state('');
  let q = $state('');
  let type = $state<(typeof TYPES)[number][1]>('video');
  let total = $state<number | null>(null);
  let people = $state.raw<Person[] | null>(null);
  let field: HTMLInputElement;
  let view = $state<HTMLDivElement>();
  // What the keyboard leaves free.
  let room = $state(innerHeight);
  const top = $derived(screen.at.contentTop + GAP.S + 30 + GAP.L);

  onMount(() => {
    field.focus();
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
  const safe = () => (scoped ??= api<{ people_media_scope?: boolean }>('/catalog/search/capabilities').then((c) => !!c.people_media_scope, () => { scoped = undefined; return false; }));
  $effect(() => {
    const ask = { q, media_scope: type, limit: 20 };
    people = null;
    if (!ask.q) return;
    const stop = new AbortController();
    (async () => {
      let found: Person[] = [];
      try { if (await safe()) found = (await api<{ items: Person[] }>(`/catalog/people?${encode(ask)}`, { signal: stop.signal })).items; } catch { /* the titles are the answer */ }
      if (!stop.signal.aborted) people = found;
    })();
    return () => stop.abort();
  });
</script>

{#snippet lead()}
  {#if people?.length}
    <Row title="People" count={people.length > screen.at.grid.count ? people.length : undefined}>
      {#each people as p (p.id)}
        <button class="card person" style:width="{screen.at.grid.width}px" onclick={() => openPerson(p.id!)}>
          <span class="pic"><Pic src={p.photo_url} hash={p.photo_thumbhash} fallback={p.name.slice(0, 1)} /></span>
          <span class="ti one">{p.name}</span>
        </button>
      {/each}
    </Row>
  {/if}
  {#if total !== 0}<div class="head"><h2>Titles</h2>{#if total}<small>{total.toLocaleString()}</small>{/if}</div>{/if}
{/snippet}

<!-- Scrolling puts the keyboard away. -->
<div ontouchmove={() => field.blur()} onwheel={() => field.blur()} role="presentation">
  {#if q}
    <Grid bind:view bind:total query={{ q, type }} {top} foot="var(--bottom)" lead={people?.length || total !== 0 ? lead : undefined}>
      {#snippet empty()}
        {#if people}<div class="mid" style:height="{room}px"><h2>No matches for “{q}”</h2><div class="q">Try a shorter title or name.</div></div>{/if}
      {/snippet}
    </Grid>
    {#if total === 0 && !people}<div class="sweep"></div>{/if}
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
    {#each TYPES as [label, value] (value)}<button class="pill" class:on={type === value} aria-pressed={type === value} onclick={() => (type = value)}>{label}</button>{/each}
  </div>
{/if}

<style>
  .mid { position: absolute; inset: 0 0 auto; padding: calc(var(--content-top) + var(--S)) var(--G) 0; display: grid; place-content: center; justify-items: center; gap: var(--S); text-align: center; overflow-wrap: anywhere; }
  form { flex: 1; height: var(--touch); margin: 0; border-radius: var(--button-r); background: #ffffff1a; color: var(--t4); display: flex; align-items: center; gap: var(--S); padding-inline-start: var(--M); }
  form > button { flex: none; width: var(--touch); height: var(--touch); display: grid; place-items: center; color: var(--t3); }
  /* Under 16 px, phones zoom the page when a field is tapped. */
  input { flex: 1; height: 100%; font: 400 16px 'Inter Variable', sans-serif; background: none; border: 0; color: #fff; caret-color: var(--acc); user-select: text; -webkit-user-select: text; }
  input:focus-visible { outline: none; }
  input::placeholder { color: var(--t4); opacity: 1; }
  .types { position: absolute; z-index: 4; inset: calc(var(--content-top) + var(--S)) 0 auto; }
</style>
