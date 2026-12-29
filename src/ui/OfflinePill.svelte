<script lang="ts">
  // The pill in the top bar while the server doesn't answer (spec ui-components B.3 item 8), a gap left of the bar's own
  // buttons, where the toasts are too: it is away while one shows. On a phone a tap asks the server at once, as in Silo's
  // app, and where the words don't fit whole the icon stands alone.
  import { reach } from '../lib/reach.svelte.ts';
  import { T } from '../lib/tokens.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  let room = $state(0);
  let words = $state(0);
  const short = $derived(room < (5 + 3 + 6) * T.u + T.icon + words);
  let asking = $state(false);
  async function ask() {
    if (asking) return;
    asking = true;
    if (!(await reach.look())) ui.say('Can’t reach the server.');
    asking = false;
  }
</script>

<div class="room" bind:clientWidth={room}>
  <button class:on={reach.away && !ui.toasting} class:short class:asking aria-label="Offline mode, try again" onclick={ask}>
    <Icon name="cloud-off" /><span bind:offsetWidth={words}>Offline mode</span>
  </button>
</div>

<style>
  .room { flex: 1; min-width: 0; margin-inline: calc(var(--M) - var(--touch-gap)); display: flex; justify-content: end; align-items: start; pointer-events: none; }
  button { position: relative; flex: none; height: var(--pill); padding: 0 calc(6 * var(--u)) 0 calc(5 * var(--u)); border-radius: var(--pill-r); display: flex; align-items: center; gap: calc(3 * var(--u));
    font-weight: 600; white-space: nowrap; background: #3a1f22f0; box-shadow: inset 0 0 0 1px #ffffff29; opacity: 0; visibility: hidden; transition: opacity 0.15s, visibility 0s 0.15s, background 0.12s; }
  button::after { content: ''; position: absolute; inset: calc(-1 * var(--slop)); }
  .on { opacity: 1; visibility: visible; pointer-events: auto; transition: opacity 0.15s, background 0.12s; }
  .on:active, .asking { background: color-mix(in srgb, #3a1f22 80%, #fff); }
  .short { width: var(--pill); padding: 0; justify-content: center; }
  .short span { position: absolute; visibility: hidden; }
</style>
