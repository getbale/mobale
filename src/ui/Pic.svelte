<script lang="ts">
  import { thumbHashToDataURL } from 'thumbhash';
  import { art } from '../lib/api.svelte.ts';

  let { src, hash, fallback = '', eager = false }: { src?: string; hash?: string; fallback?: string; eager?: boolean } = $props();
  let failed = $state('');
  const url = $derived(art(src));
  const blur = $derived.by(() => {
    if (!hash) return '';
    try { return thumbHashToDataURL(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0))); } catch { return ''; }
  });
</script>

{#if url && url !== failed}
  {#if blur}<img src={blur} alt="" />{/if}
  <img class="fadein" src={url} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable="false" onerror={() => (failed = url)} />
{:else if fallback}
  <!-- The card says its title itself. -->
  <span class="noart" aria-hidden="true">{fallback}</span>
{/if}
