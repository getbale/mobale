<script lang="ts">
  import { screen } from '../lib/screen.svelte.ts';
  import { facts, scores } from '../lib/text.ts';
  import type { Item } from '../lib/types.ts';

  let { item }: { item: Item } = $props();
</script>

<div class="facts one">
  {facts(item, screen.at.w < 360).join('  ·  ')}{#each scores(item) as s (s.source)}
    {'\u00a0 ·\u00a0 '}<span class="score {s.look}"><span>{s.text}</span></span>
  {/each}
</div>
