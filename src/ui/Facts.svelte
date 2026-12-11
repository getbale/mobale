<script lang="ts">
  import { facts, scores } from '../lib/text.ts';
  import type { Item } from '../lib/types.ts';

  let { item }: { item: Item } = $props();
  const line = $derived(facts(item).join(' \u00a0·\u00a0 '));
  const [first, second] = $derived(scores(item));
</script>

{#snippet box(s: NonNullable<typeof first>, dot: boolean)}
  <span class="sc">{#if dot}{'  ·  '}{/if}<span class="score {s.look}"><span>{s.text}</span></span></span>
{/snippet}

<!-- One of everything, and a second score if all of it fits: otherwise it wraps out of sight. -->
<div class="facts">
  <div><span class="one">{line}</span>{#if first}{@render box(first, !!line)}{/if}</div>
  {#if second}{@render box(second, true)}{/if}
</div>
