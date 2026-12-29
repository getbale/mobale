<script lang="ts">
  // What a page shows when it couldn't be loaded. When the failure can pass, the page is read again by itself as soon as the
  // server is back, as if Try again were pressed; the server is asked at once whether it is there.
  import { untrack } from 'svelte';
  import { explain, passing } from '../lib/api.svelte.ts';
  import { reach, whenBack } from '../lib/reach.svelte.ts';
  let { error, retry }: { error: unknown; retry: () => void } = $props();

  whenBack(() => { if (passing(error)) retry(); });
  $effect(() => untrack(() => void reach.missed(error)));
</script>

<div class="message">
  <div>{explain(error)}</div>
  <button class="btn" onclick={retry}>Try again</button>
</div>
