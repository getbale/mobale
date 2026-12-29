<script lang="ts">
  import { ui, type Route } from '../lib/ui.svelte.ts';
  import Grid from '../ui/Grid.svelte';
  import Icon from '../ui/Icon.svelte';

  let { route }: { route: Route } = $props();
  let head = $state(0);
  let total = $state<number | null>(null);
</script>

<Grid query={{ source: 'section', scope: 'home', section_id: route.id }} name={route.title ?? ''} library={route.library} top={head + 17} foot="var(--bottom)" bind:total>
  {#snippet empty()}<div>Nothing here yet.</div>{/snippet}
</Grid>
<div class="lib" bind:clientHeight={head}><h1 class="one">{route.title ?? ''}</h1></div>
<header class="top clear"><button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button></header>

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; padding: var(--content-top) var(--G) 0; }
</style>
