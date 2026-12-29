<script lang="ts">
  // The one toast (spec ui-components B.3 item 6): a card in the top bar's row, its right edge on the content edge, or a gap
  // left of the bar's own buttons. The player's top bar has buttons there too, so on it the card is under that bar.
  import { tick, untrack } from 'svelte';
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  let left = $state(0);
  const landing = $derived(!!ui.page?.landing);
  // Its room starts a gap after what leads the bar: the wordmark, or Back.
  $effect(() => {
    void ui.toast;
    untrack(() => void tick().then(() => { left = document.querySelector('.page:not(.off) .top > :first-child')?.getBoundingClientRect().right ?? 0; }));
  });
</script>

<div class="toast" class:on={ui.toasting} class:landing class:player={ui.player} role="status" style:--left="{left}px">
  {#if ui.toast.text}
    <Icon name={ui.toast.done ? 'check' : 'info'} size={13} />
    <div><div class="line">{ui.toast.text}</div>{#if ui.toast.sub}<div class="one sub">{ui.toast.sub}</div>{/if}</div>
  {/if}
</div>

<style>
  .toast { position: absolute; z-index: 40; right: var(--G); top: calc(var(--top) + var(--touch) / 2); translate: 0 -50%; width: max-content; max-width: calc(100% - var(--G) - var(--left) - var(--M));
    display: flex; align-items: center; gap: calc(var(--S) + var(--u)); padding: var(--S) var(--M); background: var(--panel); border-radius: calc(2 * var(--u)); border-left: var(--u) solid var(--acc);
    box-shadow: 0 13px 44px #0008; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity 0.15s, visibility 0s 0.15s; }
  .toast.on { opacity: 1; visibility: visible; transition: opacity 0.15s; }
  .landing { --right: calc(var(--G) + 2 * var(--pill) + var(--touch-gap) + var(--M)); right: var(--right); max-width: calc(100% - var(--right) - var(--left) - var(--M)); }
  .player { right: max(var(--L), env(safe-area-inset-left), env(safe-area-inset-right)); top: calc(max(var(--M), env(safe-area-inset-top)) + var(--touch) + var(--S)); translate: 0; max-width: 50%; }
  .toast > :global(svg) { color: var(--acc); }
  .line { font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .sub { font-size: var(--caption); color: #ffffffb3; }
</style>
