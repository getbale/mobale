<script lang="ts">
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  let from = 0;
  let pull = $state(0);
  let dragging = $state(false);
  const down = (e: PointerEvent) => { from = e.clientY; dragging = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (dragging) pull = Math.max(0, e.clientY - from); };
  const up = () => { dragging = false; if (pull > 60) ui.close(); pull = 0; };
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && ui.close()} />

{#if ui.sheet}
  <div class="back" role="presentation" onclick={(e) => e.target === e.currentTarget && ui.close()}>
    <div class="sheet" role="dialog" aria-label={ui.sheet.title} style:translate="0 {pull}px">
      <div class="grip" role="presentation" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>{#if !ui.sheet.body}<h2>{ui.sheet.title}</h2>{/if}</div>
      {@render ui.sheet.body?.()}
      {#if ui.sheet.text}<p>{ui.sheet.text}</p>{/if}
      {#each ui.sheet.rows as row (row.label)}
        <button class="row" onclick={() => ui.close().then(row.run)}>
          {#if row.icon}<Icon name={row.icon} />{:else}<span class="gap"></span>{/if}<span class="one">{row.label}</span>
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .back { position: absolute; inset: 0; z-index: 20; background: #0006; display: flex; align-items: flex-end; animation: in 0.12s; }
  .sheet { width: 100%; max-width: 560px; margin: 0 auto; max-height: 80%; overflow: auto; overscroll-behavior: contain; background: var(--panel); border-radius: var(--r-panel) var(--r-panel) 0 0; padding-bottom: calc(var(--M) + var(--bottom)); box-shadow: 0 13px 44px #0008; animation: up 0.2s cubic-bezier(0.2, 0.8, 0.3, 1); }
  @keyframes up { from { transform: translateY(40%); } }
  .grip { padding: var(--M) var(--M) var(--S); touch-action: none; }
  p { padding: 0 var(--M) var(--M); font-size: 15px; line-height: 22px; color: var(--t2); white-space: pre-line; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
  .row { width: 100%; height: var(--touch); display: flex; align-items: center; gap: var(--M); padding: 0 var(--M); }
  .row:active { background: var(--rest); }
  .gap { width: var(--icon); }
</style>
