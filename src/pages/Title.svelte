<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { api, query } from '../lib/api.svelte.ts';
  import { GAP } from '../lib/layout.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import { code, details, fileLine, minutes, progress } from '../lib/text.ts';
  import type { Detail, Episode, Item, Season } from '../lib/types.ts';
  import { marks, openPerson, play, ui, type Mark, type Route } from '../lib/ui.svelte.ts';
  import Card from '../ui/Card.svelte';
  import Facts from '../ui/Facts.svelte';
  import Icon from '../ui/Icon.svelte';
  import Logo from '../ui/Logo.svelte';
  import Pic from '../ui/Pic.svelte';
  import Problem from '../ui/Problem.svelte';
  import Row from '../ui/Row.svelte';

  let { route, active }: { route: Route; active: boolean } = $props();
  let d = $state.raw<Detail | null>(null);
  let failed = $state.raw<unknown>(null);
  let similar = $state.raw<Item[]>([]);
  let seasons = $state.raw<Season[]>([]);
  let episodes = $state.raw<Record<number, Episode[]>>({});
  let season = $state(0);
  let y = $state(0);
  let view: HTMLDivElement;
  let rail = $state<HTMLDivElement>();
  const id = $derived(encodeURIComponent(route.id));
  const s = $derived(screen.at);

  const asked = new Set<number>();
  async function load(again = false) {
    failed = null;
    try {
      if (again) asked.clear();
      const got = await api<Detail>(`/catalog/items/${id}?${query({ backdrop_width: px(Math.min(1280, Math.max(s.w, (s.detailArt * 16) / 9))), logo_width: px(320), photo_width: px(s.cast) })}`);
      if (got.type === 'series') {
        const all = (await api<{ items: Season[] }>(`/catalog/series/${id}/seasons?include_artwork=false`)).items;
        // Specials come after the numbered seasons.
        seasons = all.filter((x) => x.episode_count !== 0).sort((a, b) => (a.season_number || 1e6) - (b.season_number || 1e6));
        const want = (again ? undefined : route.season) ?? got.play_season_number;
        season = seasons.some((x) => x.season_number === want) ? want! : (seasons[0]?.season_number ?? 0);
        await read(season);
      }
      d = got;
      await tick();
      if (rail) {
        const list = episodes[season] ?? [];
        const k = list.findIndex((e) => (route.episode && !again ? e.episode_number === route.episode : e.content_id === got.play_content_id));
        toSlot(start(season) + Math.max(0, k), 'instant');
        around();
      }
    } catch (e) { if (!d) failed = e; }
    if (again) return;
    similar = (await api<{ items: Item[] }>(`/recommendations/similar/${id}?limit=12&poster_width=${px(s.poster)}`).catch(() => ({ items: [] }))).items;
  }
  load();
  $effect(() => { if (ui.played) untrack(() => load(true)); });

  // ---- episodes: one row across all seasons. Seasons not read yet hold their places.
  async function read(n: number) {
    if (asked.has(n)) return;
    asked.add(n);
    try {
      const items = (await api<{ items: Episode[] }>(`/catalog/series/${id}/seasons/${n}/episodes?still_width=${px(s.wide)}`)).items;
      const before = start(n) < slot() ? count(n) : 0;
      const from = rail?.scrollLeft ?? 0;
      episodes = { ...episodes, [n]: items };
      // A season ahead of the one in view that turns out longer or shorter must not move it.
      if (before && items.length !== before && rail) { await tick(); rail.scrollTo({ left: from + (items.length - before) * pitch, behavior: 'instant' }); }
    } catch { asked.delete(n); }
  }
  const pitch = $derived(s.wide + GAP.M);
  const count = (n: number) => episodes[n]?.length ?? seasons.find((x) => x.season_number === n)?.episode_count ?? 0;
  function start(n: number) {
    let at = 0;
    for (const x of seasons) { if (x.season_number === n) return at; at += count(x.season_number); }
    return at;
  }
  const slot = () => (rail ? Math.round(rail.scrollLeft / pitch) : 0);
  let moving = false;
  let settle = 0;
  function toSlot(k: number, behavior: ScrollBehavior = 'smooth') {
    if (!rail) return;
    moving = behavior === 'smooth';
    rail.scrollTo({ left: k * pitch, behavior });
  }
  function around() {
    const k = seasons.findIndex((x) => x.season_number === season);
    for (const x of seasons.slice(Math.max(0, k - 1), k + 2)) read(x.season_number);
  }
  function onrail() {
    clearTimeout(settle);
    settle = window.setTimeout(() => { moving = false; around(); }, 150);
    if (moving) return;
    const at = slot();
    const now = seasons.findLast((x) => start(x.season_number) <= at);
    if (now && now.season_number !== season) { season = now.season_number; around(); }
  }
  async function choose(n: number) {
    season = n;
    await read(n);
    toSlot(start(n), matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
  }
  const share = (x: Season) => {
    const seen = x.user_data?.watched_count ?? 0;
    return seen && x.episode_count && seen < x.episode_count ? (seen / x.episode_count) * 100 : 0;
  };

  // ---- Play
  const next = $derived(d?.type === 'series' ? Object.values(episodes).flat().find((e) => e.content_id === d!.play_content_id) : undefined);
  const p = $derived(next ? (next.user_data?.is_in_progress || !next.user_data?.played ? progress(next.user_data) : null) : d?.type === 'series' ? null : progress(d ?? undefined) ?? progress(d?.user_data));
  const playLabel = $derived([p ? 'Resume' : 'Play', next ? code(next.season_number, next.episode_number) : ''].filter(Boolean).join(' '));

  const trailer = $derived(d?.videos?.map((v) => (v.site?.toLowerCase() === 'youtube' && v.site_key ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.site_key)}` : '')).find(Boolean));
  const file = $derived(d?.versions?.map(fileLine).join('\n') ?? '');
  const more = () => ui.open({ title: d!.title, rows: [
    ...(p ? [{ icon: 'restart' as const, label: 'Play from the start', run: () => play(d!, next?.content_id, true) }] : []),
    ...(trailer ? [{ icon: 'film' as const, label: 'Trailer', run: () => { window.open(trailer, '_blank', 'noopener'); } }] : []),
    ...(file ? [{ icon: 'info' as const, label: 'File details', run: () => ui.open({ title: 'File details', text: file, rows: [] }) }] : []),
  ] });
  const ACTS: [Mark, 'heart' | 'plus' | 'eye', string][] = [['is_favorite', 'heart', 'Favorite'], ['in_watchlist', 'plus', 'Watchlist'], ['played', 'eye', 'Watched']];
  const reader = () => { if (d?.overview) ui.open({ title: d.title, text: d.overview, rows: [] }); };
</script>

<div class="view solid" style="--foot:var(--bottom)" bind:this={view} onscroll={() => (y = view.scrollTop)}>
  {#if d}
    <div class="hero fadein" style:min-height="{s.line}px">
      <div class="art" style:height="{s.detailArt}px"><Pic src={d.backdrop_url ?? d.poster_url} hash={d.backdrop_url ? d.backdrop_thumbhash : d.poster_thumbhash} eager /></div>
      <Logo item={d} />
      <Facts item={d} />
      <div class="do">
      <button class="btn primary" onclick={() => play(d!, next?.content_id)} style:background="linear-gradient(to right,#c9ccd2 {p?.percent ?? 0}%,#fff {p?.percent ?? 0}%)">
        <Icon name="play" size={13} fill="currentColor" /> {playLabel}{#if p}<small>{p.left}</small>{/if}
      </button>
      <div class="acts">
        {#each ACTS as [k, icon, label] (k)}
          {@const on = marks.get(d, k)}
          <button class:on aria-pressed={on} onclick={() => marks.toggle(d!, k)}><i><Icon name={on && k !== 'is_favorite' ? 'check' : icon} fill={on && k === 'is_favorite' ? '#fff' : 'none'} /></i><span>{label}</span></button>
        {/each}
        {#if trailer || file || p}<button onclick={more}><i><Icon name="ellipsis" /></i><span>More</span></button>{/if}
      </div>
      </div>
      <div class="syn two" role="button" tabindex="0" onclick={reader} onkeydown={(e) => e.key === 'Enter' && reader()}>{d.overview ?? ''}</div>
      <div class="q one">{details(d) || ' '}</div>
    </div>
    {#if seasons.length}
      <div class="pills" style="margin-bottom:10px">
        {#each seasons as x (x.season_number)}
          <button class="pill" class:on={x.season_number === season} onclick={() => choose(x.season_number)}
            style:background-image={share(x) ? `linear-gradient(to right,transparent ${share(x)}%,#00000073 ${share(x)}%)` : undefined}>{x.title}</button>
        {/each}
      </div>
      <div class="rail eps stop" role="group" aria-label="Episodes" bind:this={rail} onscroll={onrail} onpointerdown={() => (moving = false)}>
        {#each seasons as x (x.season_number)}
          {#each { length: count(x.season_number) } as _, k (k)}
            {@const e = episodes[x.season_number]?.[k]}
            {@const ep = progress(e?.user_data?.is_in_progress ? e.user_data : undefined)}
            <button class="card wide" style:width="{s.wide}px" onclick={() => e && play(d!, e.content_id)}>
              <span class="pic">
                {#if e}<Pic src={e.still_url ?? d.backdrop_url} hash={e.still_url ? e.still_thumbhash : d.backdrop_thumbhash} fallback={e.title} />{/if}
                {#if e?.user_data?.played}<span class="seen"><Icon name="check" size={13} /></span>{/if}
                {#if ep}<span class="bar"><i style:width="{ep.percent}%"></i></span>{/if}
              </span>
              <span class="ti one">{e ? `${e.episode_number}  ${e.title}` : ' '}</span>
              <span class="su one">{e ? (ep?.left ?? minutes(e.runtime)) || ' ' : ' '}</span>
            </button>
          {/each}
        {/each}
      </div>
    {/if}
    {#if d.cast?.length}
      <Row title="Cast &amp; Crew" count={d.cast.length > s.grid.count ? d.cast.length : undefined}>
        {#each d.cast.slice(0, 40) as c, k (k)}
          <button class="card person" style:width="{s.cast}px" disabled={!c.person_id} onclick={() => openPerson(c.person_id!)}>
            <span class="pic"><Pic src={c.photo_url} hash={c.photo_thumbhash} fallback={c.name.slice(0, 1)} /></span>
            <span class="ti one">{c.name}</span><span class="su one">{c.character ?? ' '}</span>
          </button>
        {/each}
      </Row>
    {/if}
    {#if similar.length}
      <Row title="More Like This">{#each similar as item (item.content_id)}<Card {item} width={s.poster} />{/each}</Row>
    {/if}
    <div style="height:var(--bottom)"></div>
  {:else if failed}<Problem error={failed} retry={() => load()} />
  {:else}
    <div class="hero" style:min-height="{s.line}px">
      <div class="sk" style="width:60%;height:var(--logo-max);border-radius:var(--r-card);margin-bottom:19px"></div>
      <div class="sk" style="width:70%;height:13px;margin-bottom:19px"></div>
      <div class="sk" style="height:var(--touch);border-radius:var(--button-r);margin-bottom:var(--M)"></div>
      <div style="display:flex;justify-content:space-around;margin-bottom:44px">{#each { length: 4 } as _, k (k)}<div class="sk" style="width:var(--touch);height:var(--touch);border-radius:50%"></div>{/each}</div>
      <div class="sk" style="height:13px;margin-bottom:4px"></div><div class="sk" style="height:13px;width:80%;margin-bottom:12px"></div><div class="sk" style="height:13px;width:60%"></div>
    </div>
  {/if}
</div>
{#if !d && !failed}<div class="sweep"></div>{/if}
<header class="top" class:clear={y < s.line - 260}>
  <button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button>
  <h2 class="one" class:on={y >= s.line - 260}>{d?.title ?? ''}</h2>
</header>

<style>
  .eps { margin-bottom: var(--L); }
  .syn { cursor: pointer; }
</style>
