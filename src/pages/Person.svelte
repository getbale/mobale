<script lang="ts">
  import { onDestroy } from 'svelte';
  import { api, query as encode } from '../lib/api.svelte.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import { initials, lived } from '../lib/text.ts';
  import type { Person } from '../lib/types.ts';
  import { ui, type Route } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Pic from '../ui/Pic.svelte';
  import Problem from '../ui/Problem.svelte';

  let { route }: { route: Route } = $props();
  const TYPES = [['All', 'video'], ['Movies', 'movie'], ['Series', 'series']] as const;
  let person = $state.raw<Person | null>(null);
  let failed = $state.raw<unknown>(null);
  let counts = $state<Record<string, number>>({});
  let type = $state('video');
  let y = $state(0);
  let gone = false;
  onDestroy(() => (gone = true));

  const id = $derived(encodeURIComponent(route.id));
  const w = $derived(screen.at.grid.width);
  const works = $derived({ source: 'person', person_id: route.id });
  const life = $derived(person ? lived(person) : '');
  const named = $derived(y > w / 2);

  const lacks = parts();
  async function tally(t: string) {
    try {
      counts[t] = (await api<{ total: number }>(`/catalog?${encode({ ...works, type: t, limit: 1 })}`)).total;
    } catch (e) { lacks(`count ${t}`, () => tally(t), e); /* its pill stays away until then */ }
  }
  async function load() {
    failed = null;
    lacks.clear();
    for (const [, t] of TYPES) void tally(t);
    try {
      person = await api<Person>(`/catalog/people/${id}`);
    } catch (e) { failed = e; return; }
    complete();
  }
  // As Silo's app does: the server is asked once to look up what it doesn't know yet, and is read again for a short while.
  const lacking = (p: Person) => !p.bio || !p.photo_url || !p.birth_date;
  async function complete() {
    if (!lacking(person!)) return;
    try {
      await api(`/catalog/people/${id}/refresh`, { method: 'POST' });
      for (let k = 0; k < 5 && !gone && lacking(person!); k++) {
        await new Promise((done) => setTimeout(done, 3000));
        if (!gone) person = await api<Person>(`/catalog/people/${id}`);
      }
    } catch (e) { lacks('more', complete, e); /* it stays as it is until then */ }
  }
  load();
  const reader = () => ui.open({ title: person!.name, text: person!.bio, rows: [] });
</script>

{#snippet lead()}
  <div class="who" style:height="{w}px">
    <span class="pic face" style:width="{w}px">{#if person}<Pic src={person.photo_url} hash={person.photo_thumbhash} fallback={initials(person.name)} eager />{/if}</span>
    <div>
      {#if person}
        <h1>{person.name}</h1>
        {#if life || person.birthplace}<div class="q">{#if life}<div>{life}</div>{/if}{#if person.birthplace}<div class="two">{person.birthplace}</div>{/if}</div>{/if}
      {:else}<div class="sk" style="width:70%;height:26px"></div>{/if}
    </div>
  </div>
  {#if person?.bio}<button class="bio" onclick={reader}><span class="two">{person.bio}</span></button>{/if}
  <div class="head"><h2>In Your Library</h2></div>
  {#if counts.video === 0}<div class="q none">Nothing here yet.</div>
  {:else}
    <div class="pills">
      {#each TYPES as [label, t] (t)}
        {#if counts[t]}<button class="pill" class:on={type === t} aria-pressed={type === t} onclick={() => (type = t)}>{label} {counts[t]}</button>
        {:else if t === 'video'}<button class="pill on">{label}</button>{/if}
      {/each}
    </div>
    <div style="height:26px"></div>
  {/if}
{/snippet}

{#if failed}<Problem error={failed} retry={load} />
{:else}
  <Grid bind:y query={{ ...works, type }} name="In Your Library" top={screen.at.contentTop} foot="var(--bottom)" {lead}>
    {#snippet empty()}{/snippet}
  </Grid>
{/if}
<header class="top clear">
  <button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button>
  <h2 class="one" class:on={named}>{person?.name ?? ''}</h2>
</header>

<style>
  .who { display: flex; align-items: center; gap: var(--M); margin: 0 var(--G) var(--L); }
  .who > div { flex: 1; display: grid; gap: var(--S); }
  .who h1 { display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  .face { flex: none; aspect-ratio: 1; border-radius: 50%; font-size: var(--title); font-weight: 600; }
  .bio { display: block; margin: calc(var(--M) - var(--L)) var(--G) var(--L); color: var(--t2); }
  .none { padding: 0 var(--G); }
</style>
