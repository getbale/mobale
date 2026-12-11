<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, count, onall, children }: { title: string; count?: number; onall?: () => void; children: Snippet } = $props();
</script>

<section class="sec">
  <svelte:element this={onall ? 'button' : 'div'} class="head" onclick={onall} role={onall ? 'button' : undefined}>
    <h2 class="one">{title}</h2>
    {#if count}<small>{count}</small>{/if}
    {#if onall}<Icon name="right" />{/if}
  </svelte:element>
  <div class="rail">{@render children()}</div>
</section>
