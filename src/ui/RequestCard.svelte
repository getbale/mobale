<script lang="ts">
  // A title that can be requested (spec ui-pages B.2 items 11 and 12): a poster without file badges, the check once it is in
  // the library, one title line, and under one of your own requests how it stands. In Search, a clock on what you have requested.
  import { px } from '../lib/screen.svelte.ts';
  import { shortStatus, type RequestCard } from '../lib/requests.ts';
  import { hold, openRequestable } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';
  import Pic from './Pic.svelte';

  let { card, width, menu }: { card: RequestCard; width: number; /** What press and hold opens. */ menu?: () => void } = $props();
  const bad = $derived(card.status?.stand === 'declined' || card.status?.stand === 'failed');
  const picture = $derived(tmdb(card.poster, px(width) > 360 ? 'w500' : 'w342'));
</script>

<script lang="ts" module>
  /** A picture's address: TMDB's own paths start with "/". */
  export const tmdb = (path: string | undefined, size: 'w342' | 'w500' | 'w1280') => (path?.startsWith('/') ? `https://image.tmdb.org/t/p/${size}${path}` : path);
</script>

<button class="card poster" style:width="{width}px" use:hold={menu} onclick={() => openRequestable(card)} aria-label={[card.title, card.status ? shortStatus(card.status) : card.landed ? 'In your library' : card.asked].filter(Boolean).join(', ')}>
  <span class="pic">
    <Pic src={picture} fallback={card.title} />
    {#if card.landed}<span class="seen"><Icon name="check" size={13} /></span>
    {:else if card.asked}<span class="seen asked"><Icon name="clock" size={13} /></span>{/if}
  </span>
  <span class="ti one">{card.title}</span>
  {#if card.status}<span class="su one" class:bad>{shortStatus(card.status)}</span>{/if}
</button>

<style>
  .bad { color: var(--bad); }
  .asked { background: #000000b8; box-shadow: none; }
</style>
