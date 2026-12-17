<script lang="ts">
  import { untrack } from 'svelte';
  import { api, HOME, query, store } from '../lib/api.svelte.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import { VIDEO } from '../lib/text.ts';
  import type { Section } from '../lib/types.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import { usable } from '../lib/collections.ts';
  import Card from '../ui/Card.svelte';
  import CollectionCard from '../ui/CollectionCard.svelte';
  import Hero from '../ui/Hero.svelte';
  import Problem from '../ui/Problem.svelte';
  import Row from '../ui/Row.svelte';
  import Skeleton from '../ui/Skeleton.svelte';
  import TopBar from '../ui/TopBar.svelte';

  let { active }: { active: boolean } = $props();
  let sections = $state.raw<Section[] | null>(null);
  let failed = $state.raw<unknown>(null);
  let y = $state(0);
  let view: HTMLDivElement;
  let loaded = 0;
  let loading = false;
  // The last visit tells whether a hero is coming, so its place is right while it loads.
  let expectHero = $state(false);
  try { expectHero = localStorage.getItem('mobale.hero') === '1'; } catch { /* not remembered */ }

  // The last Home, shown at once when the phone has closed Mobale in the meantime, and replaced as soon as the server
  // answers. Only this person's, and for 3 days at most: its pictures come from the service worker's store, as their
  // links may have run out (a server changes them every 72 hours).
  const who = (() => { const s = store.session; return s ? `${s.base} ${s.user} ${s.profile?.id ?? ''}` : ''; })();
  const KEEP = 72 * 3600_000;
  try {
    const kept = JSON.parse(localStorage.getItem(HOME) ?? 'null') as { who: string; at: number; sections: Section[] } | null;
    if (kept?.who === who && Date.now() - kept.at < KEEP) sections = kept.sections;
  } catch { /* nothing kept */ }

  async function load() {
    if (loading) return;
    loading = true;
    failed = null;
    try {
      const s = screen.at;
      const r = await api<{ sections: Section[] }>(`/home/sections?${query({ poster_width: px(s.poster), backdrop_width: px(Math.min(1280, Math.max(s.w, (s.home.wide.art * 16) / 9))), logo_width: px(320) })}`);
      const fresh = r.sections
        .map((x) => ({ ...x, items: (x.items ?? []).filter((i) => VIDEO.includes(i.type)), collections: usable(x.collections) }))
        .filter((x) => x.items.length || x.collections.length);
      const text = JSON.stringify(fresh);
      if (!sections || JSON.stringify(sections) !== text) sections = fresh;
      loaded = Date.now();
      if (store.session && who === `${store.session.base} ${store.session.user} ${store.session.profile?.id ?? ''}`)
        try { localStorage.setItem(HOME, JSON.stringify({ who, at: loaded, sections: fresh })); } catch { /* full, or private browsing */ }
      try { localStorage.setItem('mobale.hero', sections.some(isHero) ? '1' : '0'); } catch { /* as above */ }
    } catch (e) { if (!sections) failed = e; }
    loading = false;
  }
  load();
  $effect(() => { if (ui.played) untrack(load); });

  const isHero = (s: Section) => s.featured && !s.collections?.length;
  const hero = $derived(sections?.find(isHero));
  const rows = $derived(sections?.filter((s) => s !== hero) ?? []);
  const wide = (s: Section) => s.section_type === 'continue_watching';
  const home = $derived(screen.at.home[!rows[0] || wide(rows[0]) ? 'wide' : 'poster']);
  $effect(() => { if (ui.toTop && active) view.scrollTo({ top: 0, behavior: 'smooth' }); });
  // A hero is the page's own backdrop.
  const lit = $derived(!!hero || (!sections && expectHero));
</script>

<svelte:document onvisibilitychange={() => { if (!document.hidden && Date.now() - loaded > 300_000) load(); }} />

<div class="view" class:solid={lit} class:plain={!lit} bind:this={view} onscroll={() => (y = view.scrollTop)}>
  {#if sections}
    <div class="fadein" style:padding-top={hero ? '0' : 'var(--content-top)'} style="padding-bottom:var(--tabs)">
      {#if hero}<Hero {home} items={hero.items.slice(0, 10)} idle={!active || y > screen.at.h * 0.4} />{/if}
      {#each rows as s (s.id)}
        <Row title={s.title} onall={wide(s) || !s.items.length ? undefined : () => ui.go(`#/section/${encodeURIComponent(s.id)}?t=${encodeURIComponent(s.title)}`)}>
          {#each s.items as item (item.content_id)}
            <Card {item} wide={wide(s)} width={wide(s) ? screen.at.wide : screen.at.poster} />
          {/each}
          {#if !s.items.length}{#each s.collections ?? [] as card (`${card.source}:${card.id}`)}<CollectionCard {card} width={screen.at.poster} />{/each}{/if}
        </Row>
      {/each}
      {#if !sections.length}<div class="message">Nothing here yet.</div>{/if}
    </div>
  {:else if failed}<Problem error={failed} retry={load} />
  {:else}
    <div style:padding-top={expectHero ? '0' : 'var(--content-top)'}><Skeleton kind="wide" hero={expectHero} /><Skeleton kind="poster" /><Skeleton kind="poster" /></div>
  {/if}
</div>
{#if !sections && !failed}<div class="sweep"></div>{/if}
<TopBar clear={!lit || y < home.line - 160} />
