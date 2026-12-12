<script lang="ts">
  import type { IconName } from '../lib/icons.ts';
  import { ui, type Landing } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  const TABS: [Landing, IconName, string][] = [['home', 'house', 'Home'], ['library', 'layers', 'Libraries'], ['foryou', 'sparkles', 'For You'], ['calendar', 'calendar', 'Calendar']];
</script>

<nav>
  <div>
  {#each TABS as [name, icon, label] (name)}
    <button class:on={ui.page?.route.name === name} onclick={() => ui.tab(name)}><Icon name={icon} />{label}</button>
  {/each}
  </div>
</nav>

<style>
  nav { position: absolute; z-index: 6; inset: auto 0 0; background: var(--bg); padding-bottom: var(--bottom); }
  /* Unfolded, the tabs keep a phone's width. */
  div { display: flex; max-width: 390px; margin: 0 auto; }
  nav::before { content: ''; position: absolute; inset: auto 0 100%; height: var(--L); background: linear-gradient(var(--bg0), var(--bg)); pointer-events: none; }
  button { position: relative; flex: 1; height: var(--tab-bar); padding-top: var(--S); display: flex; flex-direction: column; align-items: center; color: #fff9; font: 500 var(--caption)/var(--body-line) 'Inter Variable'; transition: color 0.12s; white-space: nowrap; }
  .on, button:active { color: #fff; }
  .on::before { content: ''; position: absolute; top: 0; width: 34px; height: 2px; border-radius: 2px; background: var(--acc); }
</style>
