<script lang="ts" generics="T">
  // A heading and its row of cards. The row is a list with the heading's name, so a screen reader says where it is and each
  // card's place in it, "1 of 16" (spec behavior-spec SR-2, SR-3).
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, count, onall, items, key, card }: {
    title: string; count?: number; onall?: () => void; items: T[]; key: (item: T, k: number) => unknown; card: Snippet<[T]>;
  } = $props();
</script>

<section class="sec">
  <svelte:element this={onall ? 'button' : 'div'} class="head" onclick={onall} role={onall ? 'button' : undefined}>
    <h2 class="one">{title}</h2>
    {#if count}<small>{count}</small>{/if}
    {#if onall}<Icon name="right" />{/if}
  </svelte:element>
  <div class="rail" role="list" aria-label={title}>{#each items as item, k (key(item, k))}<div role="listitem">{@render card(item)}</div>{/each}</div>
</section>
