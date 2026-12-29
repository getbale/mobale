<script lang="ts">
  // A collection: on touch screens a hero as Silo's web app has (its backdrop, "Collection", the name, the description),
  // then its titles (spec: ui-pages B.2 item 2, touch screens). A server collection's description and backdrop come from
  // its library's Collections, as the web app reads them (useCollectionPageHeader); a profile's own has neither here.
  import { api } from '../lib/api.svelte.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import { count } from '../lib/text.ts';
  import type { CollectionTab, CuratedCollection } from '../lib/types.ts';
  import { ui, type Route } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';
  import Pic from '../ui/Pic.svelte';

  let { route }: { route: Route } = $props();
  let about = $state.raw<CuratedCollection | null>(null);
  let total = $state<number | null>(null);
  let y = $state(0);
  const s = $derived(screen.at);
  const name = $derived(about?.title || route.title || 'Collection');
  const pictured = $derived(!!about?.backdrop_url);
  const query = $derived({ source: route.user ? 'user_collection' : 'library_collection', collection_id: route.id, library_id: route.user ? undefined : route.library });

  const lacks = parts();
  async function read() {
    if (route.user || !route.library) return;
    try {
      const t = await api<CollectionTab>(`/library/${encodeURIComponent(route.library)}/collections`);
      about = t.collections?.find((c) => c.id === route.id) ?? null;
    } catch (e) { lacks('about', read, e); /* the plain header until then */ }
  }
  read();

  const reader = () => { if (about?.description) ui.open({ title: name, text: about.description, rows: [] }); };
  // Where the name has scrolled under the bar, the bar names the page.
  const under = $derived(pictured ? s.detailArt - 120 : 60);
</script>

{#snippet lead()}
  <div class="hero" class:plain={!pictured} style:min-height={pictured ? `${s.detailArt + 3 * 22}px` : undefined}>
    {#if pictured}<div class="art" style:height="{s.detailArt}px"><Pic src={about!.backdrop_url} hash={about!.backdrop_thumbhash} eager /></div>{/if}
    {#if pictured}<div class="eb">Collection</div>{/if}
    <h1 class:big={pictured}>{name}</h1>
    {#if about?.description}
      <div class="about" role="button" tabindex="0" onclick={reader} onkeydown={(e) => e.key === 'Enter' && reader()}>{about.description}</div>
    {/if}
  </div>
  <div class="count q">{total === null ? ' ' : total ? `${count(total)} ${total === 1 ? 'title' : 'titles'}` : 'Nothing in this collection yet.'}</div>
{/snippet}

<Grid {query} {name} library={query.library_id} top={0} foot="var(--bottom)" bind:total bind:y {lead}>
  {#snippet empty()}<div>Nothing in this collection yet.</div>{/snippet}
</Grid>
<header class="top" class:clear={y < under}>
  <button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button>
  <h2 class="one" class:on={y >= under}>{name}</h2>
</header>

<style>
  .hero { padding-bottom: var(--M); }
  .plain { justify-content: flex-start; }
  .eb { font-size: var(--caption); line-height: var(--body-line); letter-spacing: 0.26em; text-transform: uppercase; color: var(--t3); margin-bottom: var(--S); text-shadow: var(--art-shadow); }
  h1 { overflow-wrap: anywhere; }
  .big { font: 800 36px/40px 'Inter Tight Variable'; letter-spacing: -0.02em; text-shadow: 0 1px 3px #0004; }
  .about { margin-top: var(--S); display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-line; overflow-wrap: anywhere; text-shadow: var(--art-shadow); cursor: pointer; }
  .count { padding: 0 var(--G) var(--M); }
</style>
