<script lang="ts">
  import { untrack } from 'svelte';
  import { leaveServer, useServer } from './lib/branding.ts';
  import { freshen, store } from './lib/api.svelte.ts';
  import { playSettings } from './lib/playSettings.svelte.ts';
  import { reach } from './lib/reach.svelte.ts';
  import { requests } from './lib/requestCalls.svelte.ts';
  import { screen } from './lib/screen.svelte.ts';
  import { swipes } from './lib/swipe.ts';
  import { marks, ui } from './lib/ui.svelte.ts';
  import Calendar from './pages/Calendar.svelte';
  import ForYou from './pages/ForYou.svelte';
  import Home from './pages/Home.svelte';
  import Library from './pages/Library.svelte';
  import Person from './pages/Person.svelte';
  import Player from './pages/Player.svelte';
  import Profiles from './pages/Profiles.svelte';
  import History from './pages/History.svelte';
  import RequestDetail from './pages/RequestDetail.svelte';
  import Requests from './pages/Requests.svelte';
  import Section from './pages/Section.svelte';
  import Collection from './pages/Collection.svelte';
  import Settings from './pages/Settings.svelte';
  import Search from './pages/Search.svelte';
  import SignIn from './pages/SignIn.svelte';
  import Title from './pages/Title.svelte';
  import Icon from './ui/Icon.svelte';
  import Sheet from './ui/Sheet.svelte';
  import Tabs from './ui/Tabs.svelte';
  import Toast from './ui/Toast.svelte';

  ui.start();
  // The signed-in server's accent (the sign-in page takes the one it connects to).
  // Again when the profile changes: a profile may have its own accent.
  $effect(() => { const base = store.session?.base; void store.session?.profile?.id; if (base !== undefined) void useServer(base); else leaveServer(); });
  void freshen();
  if (matchMedia('(pointer: coarse)').matches) swipes();
  const lying = $derived(screen.sideways && !ui.player);
  const kept = $derived(screen.sideways || !!ui.player);
  const who = $derived(store.session?.profile ? `${store.session.base} ${store.session.user} ${store.session.profile.id}` : '');
  /** A closed page's half of the crossfade; the other pages' is in app.css, with the same curve: cubic-bezier(0.4, 0, 0.2, 1). */
  function curve(x: number) {
    let low = 0, high = 1, s = x;
    for (let k = 0; k < 16; k++) {
      s = (low + high) / 2;
      if (1.2 * (1 - s) ** 2 * s + 0.6 * (1 - s) * s * s + s ** 3 < x) low = s; else high = s;
    }
    return 3 * (1 - s) * s * s + s ** 3;
  }
  const gone = (_: Element) => ({ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300, easing: curve, css: (t: number) => `opacity:${t}` });
  let was: string | undefined;
  // Another person's pages must not stay behind.
  $effect.pre(() => {
    const before = was;
    was = who;
    if (before === undefined || who === before) return;
    marks.clear();
    requests.clear();
    playSettings.clear();
    ui.reset();
  });
  // Whether the server answers, from the choice of a profile on.
  const signedIn = $derived(store.session ? `${store.session.base} ${store.session.user}` : '');
  $effect(() => { if (signedIn) return untrack(() => reach.start()); });
  // Whether the profile menu has Requests.
  $effect(() => { void reach.back; if (who) void requests.look(); });
</script>

{#if !store.session}
  <SignIn />
{:else if !store.session.profile}
  <Profiles />
{:else}
  {#key who}
    {#each ui.pages as page (page.key)}
      {@const active = page.key === ui.current && !ui.player}
      <div class="page" class:off={!active} inert={!active || !!ui.sheet || lying} out:gone
        style:width={kept ? `${screen.at.w}px` : undefined} style:height={kept ? `${screen.at.h}px` : undefined}>
        {#if page.route.name === 'home'}<Home {active} />
        {:else if page.route.name === 'library'}<Library {active} />
        {:else if page.route.name === 'foryou'}<ForYou {active} />
        {:else if page.route.name === 'calendar'}<Calendar {active} />
        {:else if page.route.name === 'title'}<Title route={page.route} {active} />
        {:else if page.route.name === 'person'}<Person route={page.route} />
        {:else if page.route.name === 'section'}<Section route={page.route} />
        {:else if page.route.name === 'collection'}<Collection route={page.route} />
        {:else if page.route.name === 'history'}<History {active} />
        {:else if page.route.name === 'requests'}<Requests {active} />
        {:else if page.route.name === 'request'}<RequestDetail route={page.route} {active} />
        {:else if page.route.name === 'search'}<Search />
        {:else if page.route.name === 'settings' || page.route.name === 'licences' || page.route.name === 'privacy'}<Settings route={page.route} />{/if}
      </div>
    {/each}
    {#if ui.page?.landing}<Tabs />{/if}
    {#if ui.player}<Player first={ui.player} />{/if}
  {/key}
{/if}
<Sheet />
{#if lying}<div class="lying" role="alert"><Icon name="turn" size={44} /><h2>Turn your phone upright</h2></div>{/if}
<Toast />

<style>
  .lying { position: fixed; z-index: 50; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--M); background: var(--bg); animation: lie 0.15s 0.4s backwards; }
  @keyframes lie { from { opacity: 0; } }
</style>
