<script lang="ts">
  import { chooseProfile, signOut, store } from '../lib/api.svelte.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  let { clear = false }: { clear?: boolean } = $props();
  const name = $derived(store.session?.profile?.name ?? '');
  const menu = () => ui.open({ title: name, rows: [
    { icon: 'users', label: 'Switch profile', run: () => chooseProfile(undefined) },
    { icon: 'log-out', label: 'Sign out', run: signOut },
  ] });
</script>

<header class="top" class:clear>
  <div class="word">MOBALE</div>
  <button class="round" aria-label="Search" onclick={() => ui.say('Search isn’t ready yet')}><Icon name="search" /></button>
  <button class="round me" aria-label="Profile" onclick={menu}>{name.slice(0, 1).toUpperCase()}</button>
</header>
