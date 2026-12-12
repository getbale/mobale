<script lang="ts">
  import { api, art, chooseProfile, explain, signOut, store } from '../lib/api.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import type { Profile } from '../lib/types.ts';
  import Icon from '../ui/Icon.svelte';
  import Problem from '../ui/Problem.svelte';

  let people = $state<Profile[] | null>(null);
  let failed = $state<unknown>(null);
  let asking = $state<Profile | null>(null);
  let pin = $state('');
  let wrong = $state('');
  const first = sessionStorage.getItem('mobale.picked') === null;

  async function load() {
    failed = null;
    try {
      people = (await api<{ items: Profile[] }>('/profiles')).items;
      // One person, no PIN: nothing to choose.
      if (people.length === 1 && !people[0]!.has_pin && first) pick(people[0]!);
    } catch (e) { failed = e; }
  }
  load();
  function pick(p: Profile, token?: string) {
    sessionStorage.setItem('mobale.picked', '1');
    chooseProfile({ id: p.id, name: p.name, token, picture: p.avatar_url || undefined });
  }
  function tap(p: Profile) {
    if (!p.has_pin) return pick(p);
    asking = p; pin = ''; wrong = '';
  }
  let checking = false;
  async function press(key: string) {
    if (checking || !asking) return;
    wrong = '';
    if (key === '⌫') { pin = pin.slice(0, -1); return; }
    pin += key;
    if (pin.length < 4) return;
    checking = true;
    try {
      const r = await api<{ profile_token?: string }>(`/profiles/${encodeURIComponent(asking.id)}/verify-pin`, { method: 'POST', body: { pin } });
      if (r.profile_token) pick(asking, r.profile_token);
      else { wrong = 'That PIN isn’t right.'; pin = ''; }
    } catch (e) {
      wrong = explain(e);
      pin = '';
    } finally { checking = false; }
  }
</script>

<div class="who">
  <div class="word">MOBALE</div>
  {#if failed}<Problem error={failed} retry={load} />
  {:else if asking}
    <h1>{asking.name}</h1>
    <p class:bad={wrong}>{wrong || 'Enter your PIN.'}</p>
    <div class="dots">{#each { length: 4 } as _, k (k)}<i class:on={k < pin.length}></i>{/each}</div>
    <div class="keys">
      {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'] as k (k)}
        {#if k}<button class="btn" onclick={() => press(k)} aria-label={k === '⌫' ? 'Delete' : k}>{k}</button>{:else}<span></span>{/if}
      {/each}
    </div>
    <button class="btn" onclick={() => (asking = null)}>Back</button>
  {:else if people}
    <h1>Who’s watching?</h1>
    <p>Signed in as {store.session?.user}</p>
    <div class="people">
      {#each people as p (p.id)}
        <button onclick={() => tap(p)} style:width="{Math.min(123, screen.at.w / 2 - 40)}px">
          <span class="face">{p.name.slice(0, 1).toUpperCase()}{#if p.avatar_url}<img src={art(p.avatar_url)} alt="" onerror={(e) => e.currentTarget.remove()} />{/if}</span>
          <span class="ti one">{#if p.has_pin}<Icon name="lock" size={11} /> {/if}{p.name}</span>
        </button>
      {/each}
    </div>
    <button class="btn" onclick={signOut}><Icon name="log-out" size={13} />Sign out</button>
  {:else}<div class="start"><i></i></div>{/if}
</div>

<style>
  .who { position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; gap: var(--S); padding: calc(var(--top) + var(--slop)) var(--G) calc(var(--bottom) + var(--L)); }
  .word { flex: none; align-self: flex-start; }
  h1 { margin-top: auto; }
  p { color: var(--t4); margin-bottom: var(--touch); }
  .bad { color: var(--bad); }
  .people { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--L); margin-bottom: auto; }
  .people button { text-align: center; }
  .face { position: relative; display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; overflow: hidden; background: color-mix(in srgb, var(--acc) 55%, #111); font-size: 44px; font-weight: 700; }
  .face img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .dots { display: flex; gap: var(--M); margin-bottom: var(--L); }
  .dots i { width: 13px; height: 13px; border-radius: 50%; background: #ffffff33; }
  .dots .on { background: #fff; }
  .keys { display: grid; grid-template-columns: repeat(3, 72px); gap: var(--M); margin-bottom: auto; }
  .keys .btn { padding: 0; height: 56px; border-radius: 28px; font-size: 22px; }
  .btn { margin-top: var(--L); flex: none; }
  .keys .btn { margin: 0; }
  .start { margin: auto; width: 106px; height: 2px; border-radius: 1px; background: #ffffff1f; overflow: hidden; }
  .start i { display: block; width: 30%; height: 100%; background: var(--acc); animation: run 1.4s linear infinite; }
  @keyframes run { from { transform: translateX(-100%); } to { transform: translateX(340%); } }
</style>
