<script lang="ts">
  import TopBar from '../ui/TopBar.svelte';
  let { name }: { name: string } = $props();
</script>

<div class="message">{name === 'calendar' ? 'The Calendar' : 'For You'} isn’t ready yet.</div>
<TopBar clear />
