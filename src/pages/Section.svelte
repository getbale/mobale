<script lang="ts">
  import { ui, type Route } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';

  let { route }: { route: Route } = $props();
  let head = $state(0);
  let total = $state<number | null>(null);
</script>

<Grid query={{ source: 'section', scope: 'home', section_id: route.id }} top={head + 17} foot="calc(var(--bottom) + 30px)" bind:total>
  {#snippet empty()}<div>Nothing here yet.</div>{/snippet}
</Grid>
<div class="lib" bind:clientHeight={head}><h1 class="one">{route.title ?? ''}</h1></div>
<header class="top clear"><button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button></header>

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; background: var(--bg); padding: var(--content-top) var(--G) 0; }
  .lib::after { content: ''; position: absolute; inset: 100% 0 auto; height: 26px; background: linear-gradient(var(--bg), var(--bg0)); pointer-events: none; }
</style>
