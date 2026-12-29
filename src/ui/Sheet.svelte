<script lang="ts">
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  let from = 0;
  let pull = $state(0);
  let dragging = $state(false);
  const down = (e: PointerEvent) => { from = e.clientY; dragging = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (dragging) pull = Math.max(0, e.clientY - from); };
  /** A long list opens with the chosen row in view, in the middle where it can be. */
  function toChosen(sheet: HTMLElement) {
    const row = sheet.querySelector<HTMLElement>('[aria-checked=true]');
    if (!row) return;
    const a = sheet.getBoundingClientRect(), b = row.getBoundingClientRect();
    if (b.bottom > a.bottom) sheet.scrollTop = b.top - a.top - (a.height - b.height) / 2;
  }
  const up = () => { dragging = false; if (pull > 60) ui.close(); pull = 0; };
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && ui.close()} />

{#if ui.sheet}
  <div class="back" role="presentation" onclick={(e) => e.target === e.currentTarget && ui.close()}>
    <div class="sheet" role="dialog" aria-label={ui.sheet.title} use:toChosen style:translate="0 {pull}px">
      <div class="grip" role="presentation" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>{#if !ui.sheet.body}<h2>{ui.sheet.title}</h2>{/if}</div>
      {@render ui.sheet.body?.()}
      {#if ui.sheet.text}<p>{ui.sheet.text}</p>{/if}
      {#each ui.sheet.rows as row, k (`${k} ${row.label}`)}
        {#if row.on !== undefined}
          <button class="row choice" role="radio" aria-checked={row.on} onclick={() => ui.close().then(row.run)}>
            <span class="line"><span class="label" class:on={row.on}>{row.label}</span>{#if row.on}<span class="on"><Icon name="check" /></span>{/if}</span>
            {#if row.note}<span class="note">{row.note}</span>{/if}
          </button>
        {:else}
          <button class="row" onclick={() => ui.close().then(row.run)}>
            {#if row.icon}<Icon name={row.icon} />{:else}<span class="gap"></span>{/if}<span class="one label">{row.label}</span>
            {#if row.value !== undefined}<span class="value one">{row.value}</span><span class="more"><Icon name="right" /></span>{/if}
          </button>
        {/if}
      {/each}
      {#if ui.sheet.hint}<div class="hint">{ui.sheet.hint}</div>{/if}
    </div>
  </div>
{/if}

<style>
  .back { position: absolute; inset: 0; z-index: 20; background: #0006; display: flex; align-items: flex-end; animation: in 0.12s; }
  .sheet { width: 100%; max-width: 560px; margin: 0 auto; max-height: 80%; overflow: auto; overscroll-behavior: contain; background: var(--panel); border-radius: var(--r-panel) var(--r-panel) 0 0; padding-bottom: calc(var(--M) + var(--bottom)); box-shadow: 0 13px 44px #0008; animation: up 0.2s cubic-bezier(0.2, 0.8, 0.3, 1); }
  @keyframes up { from { transform: translateY(40%); } }
  .grip { position: sticky; top: 0; z-index: 1; background: var(--panel); padding: var(--M) var(--M) var(--S); touch-action: none; }
  p { padding: 0 var(--M) var(--M); font-size: 15px; line-height: 22px; color: var(--t2); white-space: pre-line; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
  .hint { padding: var(--M) var(--M) 0; font-size: var(--caption); color: var(--t2); }
  .row { width: 100%; height: var(--touch); display: flex; align-items: center; gap: var(--M); padding: 0 var(--M); }
  .row:active { background: var(--rest); }
  .gap { width: var(--icon); }
  .label { flex: 1; min-width: 0; text-align: start; }
  .value { color: var(--t3); max-width: 50%; }
  .more { color: var(--t4); display: flex; margin-inline-start: calc(-1 * var(--M) + 4px); }
  /* A list to choose from, as Settings' (two lines, a hairline between): the choice, its details below, ✓ when chosen. */
  .choice { display: block; height: auto; text-align: start; }
  .choice + .choice { position: relative; }
  .choice + .choice::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: var(--hairline); transform: scaleY(var(--hairline-scale, 1)); transform-origin: top; }
  .line { display: flex; align-items: center; gap: var(--S); min-height: var(--touch); }
  .on { color: var(--acc-text); display: flex; }
  .note { display: block; font-size: var(--caption); line-height: var(--body-line); color: var(--t4); margin: calc(-1 * var(--S)) 0 var(--M); }
</style>
