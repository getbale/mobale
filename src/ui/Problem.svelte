<script lang="ts">
  import { explain } from '../lib/api.svelte.ts';
  let { error, retry }: { error: unknown; retry: () => void } = $props();
</script>

<div class="message">
  <div>{explain(error)}</div>
  <button class="btn" onclick={retry}>Try again</button>
</div>
