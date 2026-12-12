<script lang="ts">
  import { flushSync } from 'svelte';
  import { art, chooseProfile, signOut, SOURCE, store } from '../lib/api.svelte.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from './Icon.svelte';

  let { clear = false }: { clear?: boolean } = $props();
  const name = $derived(store.session?.profile?.name ?? '');
  const picture = $derived(art(store.session?.profile?.picture));
  const menu = () => ui.open({ title: name, rows: [
    { icon: 'users', label: 'Switch profile', run: () => chooseProfile(undefined) },
    { icon: 'code', label: 'Source code', run: () => window.open(SOURCE, '_blank', 'noopener') },
    { icon: 'log-out', label: 'Sign out', run: signOut },
  ] });
</script>

<!-- Opened within the tap, so the search field may raise the keyboard (an iPhone insists). -->
<header class="top" class:clear>
  <div class="word">MOBALE</div>
  <button class="round" aria-label="Search" onclick={() => flushSync(() => ui.go('#/search'))}><Icon name="search" /></button>
  <button class="round me" aria-label="Profile" onclick={menu}>{name.slice(0, 1).toUpperCase()}{#if picture}<img src={picture} alt="" onerror={(e) => e.currentTarget.remove()} />{/if}</button>
</header>
