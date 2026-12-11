<script lang="ts">
  import { untrack } from 'svelte';
  import { api, query } from '../lib/api.svelte.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import { VIDEO } from '../lib/text.ts';
  import type { Section } from '../lib/types.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Card from '../ui/Card.svelte';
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

  async function load() {
    if (loading) return;
    loading = true;
    failed = null;
    try {
      const s = screen.at;
      const r = await api<{ sections: Section[] }>(`/home/sections?${query({ poster_width: px(s.poster), backdrop_width: px(Math.min(1280, Math.max(s.w, (s.home.wide.art * 16) / 9))), logo_width: px(320) })}`);
      sections = r.sections
        .map((x) => ({ ...x, items: x.items.filter((i) => VIDEO.includes(i.type)) }))
        .filter((x) => x.items.length);
      loaded = Date.now();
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
        <Row title={s.title} onall={wide(s) ? undefined : () => ui.go(`#/section/${encodeURIComponent(s.id)}?t=${encodeURIComponent(s.title)}`)}>
          {#each s.items as item (item.content_id)}
            <Card {item} wide={wide(s)} width={wide(s) ? screen.at.wide : screen.at.poster} />
          {/each}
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
