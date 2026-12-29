<script lang="ts">
  import { badge, code, DOT, progress } from '../lib/text.ts';
  import type { Item } from '../lib/types.ts';
  import { pressAhead } from '../lib/ahead.ts';
  import { cardMenu, hold, marks, openTitle, type Row } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';
  import Pic from './Pic.svelte';

  let { item, wide = false, width, library, similar = false, remove }: {
    item: Item; wide?: boolean; width?: number; /** The library the card is shown in. */ library?: string; /** In a title's More Like This. */ similar?: boolean;
    /** Its menu's last row, on a progress row. */ remove?: Row;
  } = $props();
  const place = $derived({ library, similar });
  const episode = $derived(item.type === 'episode');
  const p = $derived(wide ? progress(item) : null);
  const label = $derived(item.series_title && (episode || item.type === 'season') ? item.series_title : item.title);
  const sub = $derived([episode ? code(item.season_number, item.episode_number) : '', p?.left].filter(Boolean).join(DOT));
  const pic = $derived(
    wide
      ? { src: item.backdrop_url ?? item.series_backdrop_url ?? item.poster_url, hash: item.backdrop_url ? item.backdrop_thumbhash : item.series_backdrop_url ? item.series_backdrop_thumbhash : item.poster_thumbhash }
      : episode
        ? { src: item.series_poster_url ?? item.season_poster_url ?? item.poster_url, hash: item.series_poster_url ? item.series_poster_thumbhash : item.season_poster_url ? item.season_poster_thumbhash : item.poster_thumbhash }
        : { src: item.poster_url, hash: item.poster_thumbhash },
  );
  const quality = $derived(badge(item.overlay_summary?.resolution));
</script>

<button class="card" class:wide class:poster={!wide} style:width={width ? `${width}px` : '100%'} use:hold={() => cardMenu(item, place, remove)} use:pressAhead={{ item, library }} onclick={() => openTitle(item, place)}>
  <span class="pic">
    <Pic {...pic} fallback={label} />
    {#if quality && !wide}<span class="badge">{quality}</span>{/if}
    {#if !wide && marks.get(item, 'played')}<span class="seen"><Icon name="check" size={13} /></span>{/if}
    {#if p}<span class="bar"><i style:width="{p.percent}%"></i></span>{/if}
  </span>
  <span class="ti one">{label}</span>
  {#if wide || episode}<span class="su one">{sub || ' '}</span>{/if}
</button>
