<script lang="ts">
  import { address, ApiError, connect, DEMO, explain, FIXED_SERVER, offline, signIn, store, type ServerInfo } from '../lib/api.svelte.ts';
  import { apply } from '../lib/accent.ts';
  import { useServer } from '../lib/branding.ts';
  import Icon from '../ui/Icon.svelte';

  let server = $state('');
  let username = $state('');
  let password = $state('');
  let shown = $state(false);
  let busy = $state(false);
  let error = $state('');
  let info = $state<ServerInfo | null>(null);
  const host = $derived(info ? (info.base ? new URL(info.base).host : location.host) : '');

  async function attempt(work: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    error = '';
    try { await work(); } catch (e) {
      error = e instanceof TypeError ? 'That doesn’t look like an address.' : explain(e);
      if (offline(e) && !info) {
        error += ' Check the address. The server also needs Silo from December 2026 or later.';
        // Browsers don't let an https page call a plain http address.
        if (location.protocol === 'https:') error += ' From this page, it also needs an https address.';
      }
    } finally { busy = false; }
  }
  const find = () => attempt(async () => {
    const at = FIXED_SERVER ? '' : address(server);
    info = await connect(at).catch((e) => {
      // A server at home may have no https, which only a page without it may call.
      if (!offline(e) || location.protocol !== 'http:' || /^https?:/i.test(server.trim()) || !at) throw e;
      return connect(at.replace('https:', 'http:'));
    });
    void useServer(info.base);
  });
  // The demo server's shared account, through this copy's own /api.
  const demo = () => attempt(() => connect('').then(() => signIn('', 'demo')).catch((e) => {
    throw offline(e) ? new ApiError(503, 'The demo server isn’t answering. Try again later.') : e;
  }));
  const enter = () => attempt(() => signIn(info!.base, { username: username.trim(), password }));
  const submit = (e: Event) => { e.preventDefault(); info ? enter() : find(); };
  if (FIXED_SERVER) find();
  // A copy served from the same address as a Silo server (a reverse proxy passing /api on to it) finds it itself.
  else if (!DEMO) connect('').then((found) => { if (!info) { info = found; void useServer(''); } }).catch(() => {});
</script>

<div class="signin">
  <header class="top clear"><div class="word">MOBALE</div></header>
  <form onsubmit={submit}>
    {#if store.notice}<p class="note"><Icon name="info" />{store.notice}</p>{/if}
    {#if !info}
      <h1>Connect to your server</h1>
      <p>{FIXED_SERVER ? (busy ? 'Connecting…' : 'The server isn’t answering.') : 'Type the address you use for Silo.'}</p>
      {#if !FIXED_SERVER}
        <label><Icon name="search" /><input bind:value={server} placeholder="Server address" inputmode="url" autocapitalize="off" autocomplete="url" spellcheck="false" /></label>
      {/if}
      {#if error}<p class="bad" role="alert">{error}</p>{/if}
      <button class="btn primary" disabled={busy || (!FIXED_SERVER && !server.trim())}>{FIXED_SERVER ? 'Try again' : 'Connect'}</button>
      {#if DEMO && !FIXED_SERVER}<button class="btn" type="button" disabled={busy} onclick={demo}>Try the demo</button>{/if}
    {:else}
      <h1>{host ? `Sign in to ${host}` : 'Sign in'}</h1>
      {#if info.password}
        <p>Enter your username and password.</p>
        <label><Icon name="user" /><input bind:value={username} placeholder="Username" autocapitalize="off" autocomplete="username" spellcheck="false" /></label>
        <label>
          <Icon name="lock" /><input bind:value={password} type={shown ? 'text' : 'password'} placeholder="Password" autocomplete="current-password" />
          <button type="button" class="eye" aria-label={shown ? 'Hide password' : 'Show password'} onclick={() => (shown = !shown)}><Icon name={shown ? 'eye-off' : 'eye'} /></button>
        </label>
      {:else}
        <p>This server doesn’t use passwords, so Mobale can’t sign in to it yet.</p>
      {/if}
      {#if error}<p class="bad" role="alert">{error}</p>{/if}
      {#if info.password}<button class="btn primary" disabled={busy || !username.trim() || !password}>Sign in</button>{/if}
      {#if info.demo}<button class="btn" type="button" disabled={busy} onclick={() => attempt(() => signIn(info!.base, 'demo'))}>Try the demo</button>{/if}
      {#if !FIXED_SERVER}<button class="btn" type="button" onclick={() => { info = null; error = ''; apply(null); }}>Change server</button>{/if}
    {/if}
  </form>
</div>

<style>
  .signin { position: absolute; inset: 0; overflow: auto; display: grid; }
  form { margin: auto 0; padding: var(--content-top) var(--G) calc(var(--bottom) + var(--L)); display: flex; flex-direction: column; gap: var(--S); max-width: 460px; width: 100%; justify-self: center; }
  h1 { text-wrap: balance; overflow-wrap: anywhere; }
  p { color: var(--t2); margin-bottom: 18px; }
  .bad { color: var(--bad); margin: 0; }
  .note { display: flex; gap: var(--S); align-items: center; }
  label { height: var(--touch); border-radius: var(--button-r); background: var(--rest); display: flex; align-items: center; gap: var(--S); padding: 0 var(--M); color: var(--t4); transition: background 0.12s; }
  label:focus-within { background: #fff; color: #6b6f77; }
  /* Under 16 px, phones zoom the page when a field is tapped. */
  input { flex: 1; height: 100%; font: 400 16px 'Inter Variable', sans-serif; background: none; border: 0; color: #fff; user-select: text; -webkit-user-select: text; }
  label:focus-within input { color: #111; }
  input:focus-visible { outline: none; }
  input::placeholder { color: var(--t4); }
  .eye { width: var(--touch); height: var(--touch); margin-right: calc(-1 * var(--M)); display: grid; place-items: center; }
  .btn.primary { margin-top: 18px; }
</style>
