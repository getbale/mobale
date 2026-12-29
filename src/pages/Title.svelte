<script lang="ts" module>
  import { api as ask_ } from '../lib/api.svelte.ts';
  /** Whether the server answers a title's collections (its search capabilities say item_collections), asked once. */
  let can: Promise<boolean> | null = null;
  const canList = () => (can ??= ask_<{ item_collections?: boolean }>('/catalog/search/capabilities').then((c) => !!c.item_collections, (e) => { can = null; throw e; }));
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { ask, detailPath, episodesPath, gapsPath, kindOf, seasonsPath } from '../lib/ahead.ts';
  import { api } from '../lib/api.svelte.ts';
  import { today } from '../lib/days.ts';
  import { gapsFrom, gapWords, isUpcoming, openingEpisode, railCards, type Gap } from '../lib/episodes.ts';
  import { GAP } from '../lib/layout.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { px, screen } from '../lib/screen.svelte.ts';
  import { code, details, fileLine, minutes, progress } from '../lib/text.ts';
  import type { Detail, Episode, Item, ItemCollections, Season } from '../lib/types.ts';
  import { hold, marks, openPerson, play, ui, watchlistRow, type Mark, type Route, type Row as MenuRow } from '../lib/ui.svelte.ts';
  import { collectionPath, titleRow, type TitleRow } from '../lib/collections.ts';
  import Card from '../ui/Card.svelte';
  import CollectionCard from '../ui/CollectionCard.svelte';
  import Facts from '../ui/Facts.svelte';
  import Icon from '../ui/Icon.svelte';
  import Logo from '../ui/Logo.svelte';
  import Pic from '../ui/Pic.svelte';
  import Problem from '../ui/Problem.svelte';
  import Row from '../ui/Row.svelte';
  import Skeleton from '../ui/Skeleton.svelte';
  import { forgetAudio, forgetSubtitles, prefsFor, saveAudio, saveSubtitles } from '../lib/trackPrefs.ts';
  import { audioIndex, audioNote, audioShort, audioTitle, choose as whatPlays, compact, startsOver, subtitleList, subtitleNote, subtitleShort, subtitleTitle, versionLabel, versionNote, type AutoSubtitles, type Pick } from '../lib/versions.ts';

  let { route, active }: { route: Route; active: boolean } = $props();
  let d = $state.raw<Detail | null>(null);
  let failed = $state.raw<unknown>(null);
  /** What a refused action said, in the details line's place until the next one (spec ui-pages B.2 item 4). */
  let refused = $state('');
  const tell = (text: string) => { refused = text; };
  const place = $derived({ library: route.library });
  const lacks = parts();
  let similar = $state.raw<Item[]>([]);
  let inCollections = $state.raw<TitleRow | null>(null);
  /** The profile's subtitle settings, for what Auto does on a title without its own saved choice (Bale's
   * SubtitleSettingsFeed). Null until read, or when the server can't say. */
  let profileSubs = $state.raw<{ language?: string | null; mode?: string | null; forced?: boolean | null } | null>(null);
  async function readProfileSubs() {
    try {
      const keys = ['playback.subtitle_language', 'playback.subtitle_mode', 'playback.show_forced_subtitles'];
      const r = await api<{ items: { key: string; value: unknown }[] }>(`/settings/values/effective?${keys.map((k) => `keys=${k}`).join('&')}`);
      const v = (k: string) => r.items.find((x) => x.key === k)?.value;
      profileSubs = { language: v(keys[0]!) as string | null, mode: v(keys[1]!) as string | null, forced: v(keys[2]!) as boolean | null };
    } catch (e) { lacks('subtitles', readProfileSubs, e); /* Auto stays unnamed until then */ }
  }
  let seasons = $state.raw<Season[]>([]);
  let episodes = $state.raw<Record<number, Episode[]>>({});
  /** Its episodes that aren't here (spec PM-Series-11), the ones of opened runs, and the day that tells upcoming from missing. */
  let gaps = $state.raw<Record<number, Gap[]>>({});
  const loose = new SvelteSet<string>();
  let day = $state(today());
  /** The rail's cards, for each season read. */
  const cards = $derived(Object.fromEntries(seasons.flatMap(({ season_number: n }) => (episodes[n] ? [[n, railCards(episodes[n], gaps[n] ?? [], day, loose)]] : []))));
  let season = $state(0);
  let picked = $state<string | null>(null); // the episode chosen on the rail; none: the next one (play_content_id)
  let y = $state(0);
  let view: HTMLDivElement;
  let rail = $state<HTMLDivElement>();
  const id = $derived(encodeURIComponent(route.id));
  const s = $derived(screen.at);

  /** The seasons asked for: whether each one's episodes came. */
  const asked = new Map<number, Promise<boolean>>();
  async function load(again = false) {
    failed = null;
    let stays = false; // the row, where the viewer went meanwhile
    try {
      if (again) asked.clear();
      const got = await ask<Detail>(detailPath(route.id, route.library));
      if (got.type === 'series') {
        const all = (await ask<{ items: Season[] }>(seasonsPath(route.id, route.library))).items;
        // Specials come after the numbered seasons.
        seasons = all.sort((a, b) => (a.season_number || 1e6) - (b.season_number || 1e6));
        const want = (again ? undefined : route.season) ?? got.play_season_number;
        stays = again && moved;
        if (!stays) season = seasons.some((x) => x.season_number === want) ? want! : ((seasons.find((x) => x.episode_count !== 0) ?? seasons[0])?.season_number ?? 0);
        await read(season);
      }
      d = got;
      await tick();
      if (stays) around(); else land(again);
    } catch (e) {
      if (!d) { failed = e; return; }
      lacks('page', () => load(true), e); // it stays as it was until then
    }
    if (again) return;
    void collections();
    void readProfileSubs();
    void readSimilar();
  }
  async function readSimilar() {
    try {
      similar = (await api<{ items: Item[] }>(`/recommendations/similar/${id}?limit=12&poster_width=${px(s.poster)}`)).items;
    } catch (e) { lacks('similar', readSimilar, e); /* no row until then */ }
  }
  /** Puts the row at the episode to watch. */
  function land(again: boolean) {
    if (!rail) return;
    const list = cards[season] ?? [];
    // Opened on a season or an episode, the page chooses one of that season; after a playback it follows the next one again.
    picked = (!again && route.season === season ? openingEpisode(episodes[season] ?? [], route.episode)?.content_id : undefined) ?? null;
    const k = list.findIndex((c) => c.episode?.content_id === (picked ?? d?.play_content_id));
    toSlot(start(season) + Math.max(0, k), 'instant');
    around();
  }
  load();
  $effect(() => { if (ui.played) untrack(() => { moved = false; void load(true); }); });

  // The collections holding a movie or series (spec: ui-pages B.1, Collections row on Detail): one read after the hero;
  // a failed read shows no row. Only a server that says it can answer is asked.
  async function collections() {
    if (d?.type !== 'movie' && d?.type !== 'series') return;
    try {
      if (!(await canList())) return;
      inCollections = titleRow(await api<ItemCollections>(`/catalog/items/${id}/collections?poster_width=${px(s.poster)}`), route.id);
    } catch (e) { lacks('collections', collections, e); /* no row until then */ }
  }

  // ---- episodes: one row across all seasons. Seasons not read yet hold their places.
  function read(n: number): Promise<boolean> {
    let answer = asked.get(n);
    if (!answer) asked.set(n, (answer = fetchSeason(n)));
    return answer;
  }
  async function fetchSeason(n: number) {
    try {
      const its = seasons.find((x) => x.season_number === n)?.content_id;
      // Both at once, so a season arrives whole; without the second it is as it was.
      let short: unknown;
      const [items, away] = await Promise.all([
        ask<{ items: Episode[] }>(episodesPath(route.id, n, route.library)).then((r) => r.items),
        its ? ask<{ items: Partial<Gap>[] }>(gapsPath(its, route.library)).then((r) => gapsFrom(r.items), (e) => { short = e; return []; }) : [],
      ]);
      if (short) lacks(`gaps ${n}`, () => { asked.delete(n); return read(n); }, short);
      const at = slot() - start(n), before = slots(n), held = cards[n]?.[at]?.id;
      const from = rail?.scrollLeft ?? 0;
      gaps = { ...gaps, [n]: away };
      episodes = { ...episodes, [n]: items };
      // What comes in ahead of the card in view must not move it: in its own season, or one before that.
      const now = held ? cards[n]!.findIndex((c) => c.id === held) : -1;
      const by = held ? (now < 0 ? 0 : now - at) : at >= before ? slots(n) - before : 0;
      if (by && rail) { await tick(); rail.scrollTo({ left: from + by * pitch, behavior: 'instant' }); }
      return true;
    } catch (e) { asked.delete(n); lacks('episodes', episodesBack, e); return false; }
  }
  /** The seasons in view, once the server is back; a row that opened empty then goes to the episode to watch. */
  async function episodesBack() {
    const empty = !episodes[season];
    around();
    if (!empty || !(await read(season)) || touched) return;
    await tick();
    land(false);
  }
  const pitch = $derived(s.wide + GAP.M);
  const count = (n: number) => cards[n]?.length ?? seasons.find((x) => x.season_number === n)?.episode_count ?? 0;
  /** The places a season takes in the row: one without episodes has a card's width for saying so. */
  const slots = (n: number) => Math.max(1, count(n));
  function start(n: number) {
    let at = 0;
    for (const x of seasons) { if (x.season_number === n) return at; at += slots(x.season_number); }
    return at;
  }
  const slot = () => (rail ? Math.round(rail.scrollLeft / pitch) : 0);
  let moving = false;
  let touched = false; // the rail, since a season was chosen
  let moved = false; // the rail or the season, since the last playback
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
  // A chosen season's places show at once; when its episodes can't be read, the one before comes back, and another tap
  // asks again (spec PM-Series-9).
  async function choose(n: number) {
    const before = season, from = rail?.scrollLeft ?? 0;
    const how = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    season = n;
    touched = false;
    moved = true;
    toSlot(start(n), how);
    moving = true;
    const came = await read(n);
    if (season !== n) return;
    if (came) { if (!touched) toSlot(start(n), how); return; }
    season = before;
    moving = how === 'smooth';
    rail?.scrollTo({ left: from, behavior: how });
  }
  /** Puts the episodes of a run in its card's place, the first of them exactly there. */
  async function showAll(run: Gap[], card: HTMLElement) {
    const at = [...rail!.children].indexOf(card.parentElement!);
    for (const g of run) loose.add(g.content_id);
    await tick();
    (rail?.children[at]?.firstElementChild as HTMLElement | null | undefined)?.focus({ preventScroll: true });
  }
  const share = (x: Season) => {
    const seen = x.user_data?.watched_count ?? 0;
    return seen && x.episode_count && seen < x.episode_count ? (seen / x.episode_count) * 100 : 0;
  };

  // Edition and Version, chosen before playing (spec ui-pages B.1 item 2; mockup docs/mockups/versions.png). A series'
  // files belong to its episodes, so only a movie's (or an episode's) own page offers them.
  let pick = $state<Pick>({});
  const own = $derived(d?.type !== 'series');
  const autoIn = (edition?: string) => whatPlays(d?.versions, d?.playback_variants, { edition }, d?.user_data?.last_file_id).version;
  const chosen = $derived(whatPlays(d?.versions, d?.playback_variants, pick, d?.user_data?.last_file_id));
  /** The place it was left at is another cut's, so this one starts at its beginning. */
  const otherCut = $derived(own && startsOver(d?.versions, d?.playback_variants, chosen.version, d?.user_data));

  // ---- Play
  // A tap on an episode chooses it (Silo's phone apps); Play, the synopsis and More follow the chosen one, and a tap on
  // the chosen one plays it (owner 2026-12-15, mockup docs/mockups/episode-tap.png).
  const all = $derived(Object.values(episodes).flat());
  const next = $derived(d?.type === 'series' ? (all.find((e) => e.content_id === picked) ?? all.find((e) => e.content_id === d!.play_content_id)) : undefined);
  const started = (e: Episode) => (e.user_data?.is_in_progress || !e.user_data?.played ? progress(e.user_data) : null);
  const p = $derived(next ? started(next) : d?.type === 'series' || otherCut ? null : progress(d ?? undefined) ?? progress(d?.user_data));
  const playLabel = $derived([p ? 'Resume' : 'Play', next ? code(next.season_number, next.episode_number) : ''].filter(Boolean).join(' '));
  const heading = (e: Episode) => `${e.episode_number}. ${e.title}`;
  const seenState = (e: Episode) => ({ content_id: e.content_id, user_state: { played: !!e.user_data?.played } });
  function tapEpisode(e: Episode) {
    if (e.content_id === next?.content_id) play(d!, { ...place, episode: e.content_id });
    else picked = e.content_id;
  }
  function episodeMenu(e: Episode) {
    const at = started(e);
    const seen = marks.get(seenState(e), 'played');
    const listed = marks.get(e, 'in_watchlist');
    const rows: MenuRow[] = [
      { icon: 'play', label: at ? 'Resume' : 'Play', run: () => play(d!, { ...place, episode: e.content_id }) },
      ...(at ? [{ icon: 'restart' as const, label: 'Play from the start', run: () => play(d!, { ...place, episode: e.content_id, fromStart: true }) }] : []),
      ...(listed ? [watchlistRow(true, () => marks.toggle(e, 'in_watchlist', tell))] : []),
      { icon: 'eye', label: seen ? 'Mark as unwatched' : 'Mark as watched', run: () => marks.toggle(seenState(e), 'played', tell) },
    ];
    ui.open({ title: heading(e), rows });
  }

  const trailer = $derived(d?.videos?.map((v) => (v.site?.toLowerCase() === 'youtube' && v.site_key ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.site_key)}` : '')).find(Boolean));
  const file = $derived(d?.versions?.map(fileLine).join('\n') ?? '');
  const go = (fromStart = false) => play(d!, { ...place, episode: next?.content_id, fromStart, pick: own ? $state.snapshot(pick) : undefined });
  // An edition is another cut: its tracks are counted afresh, so Audio returns to Auto (Bale's PlaybackSelection).
  const pickEdition = () => ui.open({ title: 'Edition', rows: chosen.editions.map((e) => (
    { label: e.label, note: (v => (v ? versionLabel(v) : ''))(autoIn(e.id)), on: e.id === chosen.edition?.id, run: () => { pick = { edition: e.id, subtitle: pick.subtitle }; } })) });
  const heard = $derived(audioIndex(chosen.version, pick.audio));
  // What Auto does: the title's own remembered choice and settings, else the profile's (Bale's PlaybackSummary.AutoContext).
  const auto = $derived.by((): AutoSubtitles | null => {
    if (!d) return null;
    const known = d.effective_subtitle_mode || d.effective_subtitle_language || d.effective_subtitle_track_signature;
    if (!known && !profileSubs) return null;
    return {
      language: d.effective_subtitle_language?.trim() || profileSubs?.language, mode: d.effective_subtitle_mode?.trim() || profileSubs?.mode,
      forced: d.effective_show_forced_subtitles ?? profileSubs?.forced, signature: d.effective_subtitle_track_signature,
      audio: chosen.version?.audio_tracks?.[heard]?.language,
    };
  });
  const subs = $derived(subtitleShort(chosen.version, pick.subtitle, auto));
  const subsShort = $derived(subtitleShort(chosen.version, pick.subtitle, auto, true));
  const pickAudio = () => ui.open({ title: 'Audio', rows: [
    { label: 'Auto', note: 'Use your audio preference', on: pick.audio === undefined, run: () => { pick = { ...pick, audio: undefined }; void forgetAudio(prefsFor(d!), tell); } },
    ...(chosen.version?.audio_tracks ?? []).map((t, k) => ({ label: audioTitle(t, k), note: audioNote(t, k, chosen.version!), on: pick.audio === k,
      run: () => { pick = { ...pick, audio: k }; void saveAudio(prefsFor(d!), k, t, tell); } })),
  ] });
  const pickSubtitles = () => ui.open({ title: 'Subtitles', rows: [
    { label: 'Auto', note: 'Use your subtitle preferences', on: pick.subtitle === undefined, run: () => { pick = { ...pick, subtitle: undefined }; void forgetSubtitles(prefsFor(d!), tell); } },
    { label: 'Off', note: 'Start without subtitles', on: pick.subtitle === -1, run: () => { pick = { ...pick, subtitle: -1 }; void saveSubtitles(prefsFor(d!), null, undefined, tell); } },
    ...subtitleList(chosen.version, d?.effective_subtitle_language).map((x) => ({ label: subtitleTitle(x.track, x.k), note: subtitleNote(x.track), on: pick.subtitle === x.index,
      run: () => {
        pick = { ...pick, subtitle: x.index };
        const t = x.track;
        void saveSubtitles(prefsFor(d!), x.index, { source: t.external ? 'external' : 'embedded', language: t.language, codec: t.codec, label: t.title ?? '', forced: !!t.forced, hearing_impaired: !!t.hearing_impaired }, tell);
      } })),
  ] });
  const pickVersion = () => ui.open({ title: 'Version', rows: [
    { label: 'Auto', note: 'Best match for this phone', on: !pick.file, run: () => { pick = { ...pick, file: undefined }; } },
    ...chosen.versions.map((v) => ({ label: versionLabel(v), note: versionNote(v), on: String(v.file_id) === pick.file,
      run: () => { pick = { ...pick, edition: chosen.edition?.id, file: String(v.file_id) }; } })),
  ] });
  const more = () => ui.open({ title: d!.title, rows: [
    ...(p ? [{ icon: 'restart' as const, label: 'Play from the start', run: () => go(true) }] : []),
    ...(trailer ? [{ icon: 'film' as const, label: 'Trailer', run: () => { window.open(trailer, '_blank', 'noopener'); } }] : []),
    ...(own && chosen.version?.audio_tracks?.length ? [{ icon: 'audio-lines' as const, label: 'Audio', value: audioShort(chosen.version.audio_tracks[heard]) || 'Auto', run: pickAudio }] : []),
    ...(own && chosen.version ? [{ icon: 'captions' as const, label: 'Subtitles', value: subs || 'Auto', run: pickSubtitles }] : []),
    ...(own && chosen.edition ? [{ icon: 'layers' as const, label: 'Edition', value: chosen.edition.label, run: pickEdition }] : []),
    ...(own && chosen.versions.length > 1 ? [{ icon: 'tv' as const, label: 'Version', value: compact(chosen.version), run: pickVersion }] : []),
    ...(file ? [{ icon: 'info' as const, label: 'File details', run: () => ui.open({ title: 'File details', text: file, rows: [] }) }] : []),
  ] });
  const ACTS: [Mark, 'heart' | 'plus' | 'eye', string][] = [['is_favorite', 'heart', 'Favorite'], ['in_watchlist', 'plus', 'Watchlist'], ['played', 'eye', 'Watched']];
  const synopsis = $derived(next?.overview || d?.overview || '');
  const reader = () => { if (synopsis) ui.open({ title: next ? heading(next) : d!.title, text: synopsis, rows: [] }); };
</script>

<svelte:document onvisibilitychange={() => { if (!document.hidden) day = today(); }} />
{#snippet away(gap: Gap, words: ReturnType<typeof gapWords>)}
  {@const still = gap.still_is_episode_still === false ? undefined : gap.still_url}
  <span class="pic">
    <span class="far" class:still class:gray={!isUpcoming(gap, day)}>
      <Pic src={still ?? d?.backdrop_url ?? d?.poster_url} hash={still ? gap.still_thumbhash : d?.backdrop_url ? d.backdrop_thumbhash : d?.poster_thumbhash} />
    </span>
    <span class="when"><b class="one">{words.heading}</b><span class="one">{words.date}</span></span>
  </span>
  <span class="ti one">{`${words.number} \u00a0${words.name}`}</span><span class="su one">&nbsp;</span>
{/snippet}

<div class="view solid" style="--foot:var(--bottom)" bind:this={view} onscroll={() => (y = view.scrollTop)}
  onclickcapture={(e) => { if ((e.target as Element).closest('button')) refused = ''; }}>
  {#if d}
    <div class="hero fadein" style:min-height="{s.line}px">
      <div class="art" style:height="{s.detailArt}px"><Pic src={d.backdrop_url ?? d.poster_url} hash={d.backdrop_url ? d.backdrop_thumbhash : d.poster_thumbhash} eager /></div>
      <Logo item={d} patient={false} />
      <Facts item={d} />
      <div class="do">
      <button class="btn primary" onclick={() => go()} style:background="linear-gradient(to right,#c9ccd2 {p?.percent ?? 0}%,#fff {p?.percent ?? 0}%)">
        <Icon name="play" size={13} fill="currentColor" /> {playLabel}{#if p}<small>{p.left}</small>{/if}
      </button>
      <div class="acts">
        {#each ACTS as [k, icon, label] (k)}
          {@const on = marks.get(d, k)}
          <button class:on aria-pressed={on} onclick={() => marks.toggle(d!, k, tell)}><i><Icon name={on && k !== 'is_favorite' ? 'check' : icon} fill={on && k === 'is_favorite' ? '#fff' : 'none'} /></i><span>{label}</span></button>
        {/each}
        {#if trailer || file || p}<button onclick={more}><i><Icon name="ellipsis" /></i><span>More</span></button>{/if}
      </div>
      </div>
      <div class="syn two" role="button" tabindex="0" onclick={reader} onkeydown={(e) => e.key === 'Enter' && reader()}>{#if next}<b>{heading(next)}</b>{'  '}{/if}{synopsis}</div>
      {#if refused}<div class="q one refused" role="alert">{refused}</div>
      {:else}<div class="q one">{details(d, own ? (chosen.version ?? undefined) : undefined, own ? heard : undefined, subsShort === 'Off' ? 'off' : subsShort) || ' '}</div>{/if}
    </div>
    {#if seasons.length}
      <div class="pills" style="margin-bottom:var(--S)">
        {#each seasons as x (x.season_number)}
          <button class="pill" class:on={x.season_number === season} onclick={() => choose(x.season_number)}
            style:background-image={share(x) ? `linear-gradient(to right,transparent ${share(x)}%,#00000073 ${share(x)}%)` : undefined}>{x.title}</button>
        {/each}
      </div>
      <div class="rail eps stop" role="list" aria-label={seasons.find((x) => x.season_number === season)?.title ?? 'Episodes'} bind:this={rail} onscroll={onrail} onpointerdown={() => { moving = false; touched = moved = true; }}>
        {#each seasons as x (x.season_number)}
          {#each { length: count(x.season_number) } as _, k (k)}
            {@const c = cards[x.season_number]?.[k]}
            <div role="listitem" aria-posinset={k + 1} aria-setsize={count(x.season_number)}>
            {#if c?.gaps}
              {@const w = gapWords(c.gaps, day)}
              {#if c.gaps.length > 1}<button class="card wide gone" style:width="{s.wide}px" aria-label={w.spoken} onclick={(e) => showAll(c.gaps, e.currentTarget)}>{@render away(c.gaps[0]!, w)}</button>
              {:else}<div class="card wide gone" style:width="{s.wide}px" role="img" aria-label={w.spoken} tabindex="-1">{@render away(c.gaps[0]!, w)}</div>{/if}
            {:else}
              {@const e = c?.episode}
              {@const seen = !!e && marks.get(seenState(e), 'played')}
              {@const ep = seen ? null : progress(e?.user_data?.is_in_progress ? e.user_data : undefined)}
              {@const chosen = !!e && e.content_id === next?.content_id}
              <button class="card wide" class:chosen style:width="{s.wide}px" aria-current={chosen || undefined}
                aria-label={e ? `${heading(e)}${chosen ? ', chosen: tap to play' : ''}` : undefined}
                use:hold={e ? () => episodeMenu(e) : undefined} onclick={() => e && tapEpisode(e)}>
                <span class="pic">
                  {#if e}<Pic src={e.still_url ?? d.backdrop_url} hash={e.still_url ? e.still_thumbhash : d.backdrop_thumbhash} fallback={e.title} />{/if}
                  {#if seen}<span class="seen"><Icon name="check" size={13} /></span>{/if}
                  {#if ep}<span class="bar"><i style:width="{ep.percent}%"></i></span>{/if}
                  {#if chosen}<span class="go"><Icon name="play" size={13} fill="currentColor" /></span>{/if}
                </span>
                <span class="ti one">{e ? `${e.episode_number}  ${e.title}` : ' '}</span>
                <span class="su one">{e ? (ep?.left ?? minutes(e.runtime)) || ' ' : ' '}</span>
              </button>
            {/if}
            </div>
          {:else}<div class="card wide none" style:width="{s.wide}px"><span class="pic">No episodes available</span><span class="ti one">&nbsp;</span><span class="su one">&nbsp;</span></div>
          {/each}
        {/each}
      </div>
    {/if}
    {#if d.cast?.length}
      <Row title="Cast &amp; Crew" count={d.cast.length > s.grid.count ? d.cast.length : undefined} items={d.cast.slice(0, 40)} key={(_, k) => k}>
        {#snippet card(c)}
          <button class="card person" style:width="{s.cast}px" onclick={() => (c.person_id ? openPerson(c.person_id) : ui.say('This couldn’t open'))}>
            <span class="pic"><Pic src={c.photo_url} hash={c.photo_thumbhash} fallback={c.name.slice(0, 1)} /></span>
            <span class="ti one">{c.name}</span><span class="su one">{c.character ?? ' '}</span>
          </button>
        {/snippet}
      </Row>
    {/if}
    {#if inCollections?.kind === 'preview'}
      {@const c = inCollections.collection}
      <Row title={c.title} onall={() => ui.go(collectionPath(c))} items={inCollections.items} key={(x) => x.content_id}>{#snippet card(item)}<Card {item} width={s.poster} library={c.source === 'user' ? undefined : c.library_id} />{/snippet}</Row>
    {:else if inCollections}
      <Row title="Also in" items={inCollections.cards} key={(x) => `${x.source}:${x.id}`}>{#snippet card(x)}<CollectionCard card={x} width={s.poster} />{/snippet}</Row>
    {/if}
    {#if similar.length}
      <Row title="More Like This" items={similar} key={(x) => x.content_id}>{#snippet card(item)}<Card {item} width={s.poster} similar />{/snippet}</Row>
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
    {#if kindOf(route.id) === 'series'}<Skeleton kind="wide" pill />{:else if kindOf(route.id) === 'movie'}<Skeleton kind="cast" />{/if}
  {/if}
</div>
{#if !d && !failed}<div class="sweep"></div>{/if}
<header class="top" class:clear={y < s.line - 260}>
  <button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button>
  <h2 class="one" class:on={y >= s.line - 260}>{d?.title ?? ''}</h2>
</header>

<style>
  /* Room for the chosen card's outline, which the rail would clip. */
  .eps { padding-block: 5px; margin-block: -5px calc(var(--L) - 5px); }
  .eps .chosen .pic { outline: 2px solid var(--acc); outline-offset: 3px; }
  /* Silo's phone apps: a play disc in the middle of the chosen episode's still. */
  .go { position: absolute; left: 50%; top: 50%; width: calc(var(--pill) + var(--S)); height: calc(var(--pill) + var(--S)); translate: -50% -50%;
    border-radius: 50%; background: #fffffff0; color: #111; display: grid; place-items: center; }
  /* An episode that isn't here: its own still darkened, else its series' picture blurred (past the edges, which would fade). */
  .far { position: absolute; inset: calc(-6 * var(--u)); filter: blur(calc(2 * var(--u))) brightness(0.5); }
  .far.still { inset: 0; filter: brightness(0.33); }
  .far.gray { filter: blur(calc(2 * var(--u))) brightness(0.5) grayscale(1); }
  .far.still.gray { filter: brightness(0.33) grayscale(1); }
  .when { position: absolute; inset: 0; padding: 0 var(--S); display: flex; flex-direction: column; justify-content: center; gap: var(--u); text-align: center; color: var(--t2); }
  .when b { font-size: var(--heading); line-height: var(--heading-line); font-weight: 600; color: #fff; }
  .gone { outline: none; }
  div.gone:active .pic::after { opacity: 0; }
  .none .pic { background: none; display: grid; align-items: center; color: var(--t2); }
  .none .pic::after { content: none; }
  .refused { color: var(--bad); }
  .syn b { font-weight: 600; }
  .syn { cursor: pointer; }
</style>
