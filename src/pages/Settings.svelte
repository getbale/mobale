<script lang="ts">
  import { untrack } from 'svelte';
  // Settings (Bale's spec B.2 item 8) with only what Mobale has built, and its Licences and Privacy pages. A phone has
  // no focus, so every row shows its description under it (owner 2026-12-11, mockup A: docs/mockups/settings.png).
  import { derive, inkOn } from '../lib/accent.ts';
  import { GAP, swatchesFit } from '../lib/layout.ts';
  import { chooseProfile, DEMO, explain, signOut, SOURCE, store, VERSION } from '../lib/api.svelte.ts';
  import { choose, chosen, known, serverName } from '../lib/branding.ts';
  import { setSoundAt, soundAt, soundChoice, type SoundAt } from '../lib/playback.ts';
  import { languages, type NextMode, type PlaySettings, type Setting } from '../lib/playRules.ts';
  import { playSettings } from '../lib/playSettings.svelte.ts';
  import type { IntroMode } from '../lib/skips.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { BOX_DOT, language } from '../lib/text.ts';
  import { ui, type Route } from '../lib/ui.svelte.ts';
  import Icon from '../ui/Icon.svelte';

  let { route }: { route: Route } = $props();

  const s = store.session;
  const host = s ? (s.base ? new URL(s.base).host : location.host) : '';
  const name = s ? (serverName(s.base) ?? (DEMO && !s.base ? 'Silo’s demo server' : host)) : '';

  // ---- accent: the server's admin chooser (spec: Server, eight presets, Custom; one carries the check).
  const PRESETS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
  const HUES = [ // Tailwind 400 / 500 / 600: red, orange, amber, yellow, lime, green, teal, cyan, blue, indigo, purple, pink
    ['#f87171', '#ef4444', '#dc2626'], ['#fb923c', '#f97316', '#ea580c'], ['#fbbf24', '#f59e0b', '#d97706'], ['#facc15', '#eab308', '#ca8a04'],
    ['#a3e635', '#84cc16', '#65a30d'], ['#4ade80', '#22c55e', '#16a34a'], ['#2dd4bf', '#14b8a6', '#0d9488'], ['#22d3ee', '#06b6d4', '#0891b2'],
    ['#60a5fa', '#3b82f6', '#2563eb'], ['#818cf8', '#6366f1', '#4f46e5'], ['#c084fc', '#a855f7', '#9333ea'], ['#f472b6', '#ec4899', '#db2777']];
  let mine = $state(chosen());
  const now = $derived(derive(mine ?? (s ? known(s.base) : null)).base);
  const kind = $derived(!mine ? 'server' : PRESETS.includes(mine) ? 'preset' : 'custom');
  const value = $derived(kind === 'server' ? 'Server' : kind === 'preset' ? mine!.toUpperCase() : 'Custom');
  let hw = $state(0);
  const fits = $derived(!hw || swatchesFit(hw - 2 * GAP.M)); // clientWidth includes the side padding
  const pick = (c: string | null) => { mine = c; choose(c); };
  const chooser = () => ui.open({ title: 'Accent colour', rows: [], body: accent });
  const custom = () => ui.open({ title: 'Custom accent', rows: [], body: wheel });

  // ---- Dolby and DTS sound: converted on this phone or on the server.
  const SOUND: { at: SoundAt; label: string; note: string }[] = [
    { at: 'phone', label: 'On this phone', note: 'Lossless. Uses more battery, and more data for the largest sound tracks.' },
    { at: 'server', label: 'On the server', note: 'Lighter on the phone: the server converts it to smaller, compressed sound.' },
  ];
  let sound = $state(soundAt());
  const soundName = $derived(SOUND.find((x) => x.at === sound)!.label);
  const sounds = () => ui.open({ title: 'Dolby and DTS sound', rows: [], body: soundPanel });
  const useSound = (at: SoundAt) => { sound = at; setSoundAt(at); void ui.close(); };

  // ---- Audio language and Episodes: this phone's choices, which the server keeps, or the profile's (mockup
  // docs/mockups/settings-episodes.png).
  const lacks = parts();
  const readChoices = () => playSettings.look().catch((e) => lacks('choices', readChoices, e)); // a tap on a row asks again too
  if (untrack(() => route.name) === 'settings') void readChoices();
  type Choice<T> = { value: T; label: string; note?: string };
  const NEXT: Choice<NextMode>[] = [
    { value: 'auto', label: 'Auto-play', note: 'The next episode starts after a countdown.' },
    { value: 'ask', label: 'Ask', note: 'The next episode is offered, and waits for you.' },
    { value: 'off', label: 'Off', note: 'The player closes when the episode ends.' },
  ];
  const INTROS: Choice<IntroMode>[] = [
    { value: 'Never', label: 'Never', note: 'Intros play, without a button.' },
    { value: 'Ask', label: 'Ask', note: 'A button shows for 10 seconds.' },
    { value: 'Always', label: 'Always', note: 'Goes straight past the intro, with a button to go back.' },
  ];
  const CREDITS: Choice<boolean>[] = [
    { value: true, label: 'On', note: 'Goes straight past the credits.' },
    { value: false, label: 'Off', note: 'A button shows for 10 seconds.' },
  ];
  const play = $derived(playSettings.now);
  const named = <T,>(list: Choice<T>[], { value }: Setting<T>) => list.find((x) => x.value === value)?.label ?? '';
  const spoken = $derived(!playSettings.read ? '' : !play.language.own ? 'Profile setting' : play.language.value ? language(play.language.value) : 'Original language');
  const everywhere = 'The same on every device.';
  async function pickSetting<K extends keyof PlaySettings>(k: K, title: string, list: () => Choice<PlaySettings[K]['value']>[], profile: () => { label: string; note: string }) {
    if (!playSettings.read) {
      try { await playSettings.look(); } catch (e) { return ui.say('Your settings couldn’t be read', { sub: explain(e) }); }
    }
    const { own, value } = playSettings.now[k];
    ui.open({ title, hint: 'This phone’s choice; other devices keep theirs.', rows: [
      { ...profile(), on: !own, run: () => void playSettings.choose(k, null) },
      ...list().map((x) => ({ label: x.label, note: x.note, on: own && x.value === value, run: () => void playSettings.choose(k, x.value) })),
    ] });
  }
  /** "Use profile setting", saying what that is while it counts. */
  const profiles = <T,>(list: Choice<T>[], setting: Setting<T>) => ({ label: 'Use profile setting', note: setting.own ? everywhere : `${named(list, setting)}. ${everywhere}` });
  // Off and the original language only where the server knows them.
  const pickNext = () => pickSetting('next', 'Next episode', () => NEXT.filter((x) => x.value !== 'off' || playSettings.offers.off), () => profiles(NEXT, play.next));
  const pickIntros = () => pickSetting('intros', 'Skip intros', () => INTROS, () => profiles(INTROS, play.intros));
  const pickCredits = () => pickSetting('credits', 'Skip credits', () => CREDITS, () => profiles(CREDITS, play.credits));
  const pickLanguage = () => pickSetting('language', 'Audio language', () => [
    ...(playSettings.offers.original ? [{ value: '', label: 'Original language', note: 'Each title in the language it was made in.' }] : []),
    ...languages(playSettings.offers.languages, play.language.own ? play.language.value : '').map((x) => ({ value: x, label: language(x) })),
  ], () => ({ label: 'Profile setting', note: everywhere }));

  const leave = () => ui.open({ title: 'Sign out?', text: `This phone signs out of ${name}. Your profiles and settings stay on the server.`,
    rows: [{ icon: 'log-out', label: 'Sign out', run: signOut }] });
  const go = (url: string) => window.open(url, '_blank', 'noopener');

  const LICENCES: [string, string, string][] = [
    ['Mobale', 'AGPL-3.0-or-later', `${SOURCE}/blob/main/LICENSE`],
    ['Mediabunny and its decoders', 'MPL-2.0', 'https://github.com/Vanilagy/mediabunny'],
    ['hls.js', 'Apache-2.0', 'https://github.com/video-dev/hls.js'],
    ['ThumbHash', 'MIT', 'https://github.com/evanw/thumbhash'],
    ['Lucide icons', 'ISC', 'https://lucide.dev/license'],
    ['Inter, Inter Tight, Plus Jakarta Sans', 'OFL-1.1', 'https://openfontlicense.org'],
  ];
</script>

{#snippet accent()}
  <h2 class="title">Accent colour</h2>
  <div class="swatches">
    <button class="sw server" aria-pressed={kind === 'server'} aria-label="Server: your server’s colour" onclick={() => ui.close().then(() => pick(null))}><Icon name={kind === 'server' ? 'check' : 'restart'} /></button>
    {#each PRESETS as c (c)}
      <button class="sw" style:background-color={c} aria-pressed={mine === c} aria-label="Use accent {c.toUpperCase()}" onclick={() => ui.close().then(() => pick(c))}>{#if mine === c}<span style:color={inkOn(c)}><Icon name="check" /></span>{/if}</button>
    {/each}
    <button class="sw hue" aria-pressed={kind === 'custom'} aria-label="Custom" onclick={() => ui.close().then(custom)}>{#if kind === 'custom'}<span><Icon name="check" /></span>{/if}</button>
  </div>
  <p class="hint">{kind === 'server' ? 'Server · your server’s colour' : kind === 'preset' ? mine!.toUpperCase() : `Custom · ${mine!.toUpperCase()}`}</p>
{/snippet}

{#snippet soundPanel()}
  <h2 class="title">Dolby and DTS sound</h2>
  <div role="radiogroup" aria-label="Dolby and DTS sound">
    {#each SOUND as o (o.at)}
      <button class="row" role="radio" aria-checked={sound === o.at} onclick={() => useSound(o.at)}>
        <span class="line"><span class="label" class:picked={sound === o.at}>{o.label}</span>{#if sound === o.at}<span class="picked"><Icon name="check" /></span>{/if}</span>
        <span class="note">{o.note}</span>
      </button>
    {/each}
  </div>
  <p class="hint">Each phone keeps its own choice.</p>
{/snippet}

{#snippet wheel()}
  <h2 class="title">Custom accent</h2>
  <div class="hues" class:small={!fits} bind:clientWidth={hw}>
    {#each HUES as shades, k (k)}
      <div class="triple">
        {#each shades as c (c)}
          <button class="sw" style:background-color={c} aria-pressed={mine === c} aria-label="Use accent {c.toUpperCase()}" onclick={() => ui.close().then(() => pick(c))}>{#if mine === c}<span style:color={inkOn(c)}><Icon name="check" /></span>{/if}</button>
        {/each}
      </div>
    {/each}
  </div>
  <p class="hint">{kind === 'custom' ? `${mine!.toUpperCase()} · ` : ''}Tap a colour to use it.</p>
{/snippet}

{#snippet row(label: string, note: string, run?: () => void, tail?: import('svelte').Snippet, bad = false)}
  {#if run}
    <button class="row" onclick={run}><span class="line"><span class="label" class:bad>{label}</span>{@render tail?.()}</span><span class="note">{note}</span></button>
  {:else}
    <div class="row"><span class="line"><span class="label">{label}</span>{@render tail?.()}</span><span class="note">{note}</span></div>
  {/if}
{/snippet}
{#snippet more(text = '')}{#if text}<span class="value one">{text}</span>{/if}<span class="more"><Icon name="right" /></span>{/snippet}
{#snippet soundTail()}{@render more(soundName)}{/snippet}
{#snippet languageTail()}{@render more(spoken)}{/snippet}
{#snippet counts(what: string, own: boolean)}
  <!-- What counts, and whether that is the profile's; nothing until the server has said so. -->
  {#if playSettings.read && !own}<span class="value both"><span class="one">Profile setting</span><span>{BOX_DOT}{what}</span></span>{@render more()}{:else}{@render more(playSettings.read ? what : '')}{/if}
{/snippet}
{#snippet nextTail()}{@render counts(named(NEXT, play.next), play.next.own)}{/snippet}
{#snippet introsTail()}{@render counts(named(INTROS, play.intros), play.intros.own)}{/snippet}
{#snippet creditsTail()}{@render counts(named(CREDITS, play.credits), play.credits.own)}{/snippet}
{#snippet out()}<span class="more"><Icon name="external" /></span>{/snippet}

<div class="view plain">
  <div class="in">
    {#if route.name === 'settings'}
      <h1>Settings</h1>
      <h3>Account</h3>
      <div class="group">
        {@render row('Server', `The server you’re signed in to, at ${host}.`, undefined, serverTail)}
        {@render row('Profile', 'Who’s watching. Switch to another profile on this server.', () => chooseProfile(undefined), profileTail)}
        {@render row('Sign out', 'Signs this phone out of the server. Your profiles and settings stay on the server.', leave, undefined, true)}
      </div>
      <h3>Audio</h3>
      <div class="group">
        {@render row('Audio language', 'The sound a title starts with, when it has it.', pickLanguage, languageTail)}
        {#if soundChoice()}{@render row('Dolby and DTS sound', 'Phones can’t play Dolby or DTS sound, so it’s converted. Choose where.', sounds, soundTail)}{/if}
      </div>
      <h3>Episodes</h3>
      <div class="group">
        {@render row('Next episode', 'What happens when an episode ends.', pickNext, nextTail)}
        {@render row('Skip intros', 'Ask shows a button for 10 seconds.', pickIntros, introsTail)}
        {@render row('Skip credits', 'On goes straight past the credits.', pickCredits, creditsTail)}
      </div>
      <h3>Appearance</h3>
      <div class="group">
        {@render row('Accent colour', 'The colour that marks what’s chosen or played. Server follows your server’s colour.', chooser, accentTail)}
      </div>
      <h3>About</h3>
      <div class="group">
        {@render row('Version', 'The copy of Mobale this page runs.', undefined, versionTail)}
        {@render row('Source code', 'Mobale is free software (AGPL). Read every line of it on GitHub.', () => go(SOURCE), out)}
        {@render row('Licences', 'Mobale’s licence and the licences of what it uses.', () => ui.go('#/licences'), more)}
        {@render row('Privacy', 'Mobale collects nothing: this phone talks straight to your server.', () => ui.go('#/privacy'), more)}
      </div>
    {:else if route.name === 'licences'}
      <h1>Licences</h1>
      <div class="group">
        {#each LICENCES as [what, licence, url] (what)}
          <button class="row" onclick={() => go(url)}><span class="line"><span class="label one">{what}</span><span class="value">{licence}</span><span class="more"><Icon name="external" /></span></span></button>
        {/each}
      </div>
      <p class="foot">The Mobale and Bale names and logos are not covered by these licences.</p>
    {:else}
      <h1>Privacy</h1>
      <div class="text">
        <p>Mobale collects nothing. It has no accounts, no analytics and no server of its own between you and your media: this phone talks straight to your Silo server.</p>
        <h2>What loads from us</h2>
        <p>Only the app itself, from {location.host}. Nothing you watch or search, and no sign-in, passes through us.</p>
        <h2>On this phone</h2>
        <p>Your sign-in and the profile you chose stay in this browser until you sign out, and so do your last Home page and the posters and backdrops you’ve seen, so Mobale opens quickly. Your accent colours and each server’s own colour stay until you clear this site’s data in the browser.</p>
        <h2>Pictures and links</h2>
        <p>Artwork and profile pictures load from your server, or from where it points: some artwork from TMDB, preset profile pictures from DiceBear. Trailers open YouTube only when you tap one.</p>
        {#if DEMO}
          <h2>The demo</h2>
          <p>The one exception: Try the demo goes through {location.host} to Silo’s public demo server, shared by everyone. Your own server never does.</p>
        {/if}
        <h2>Check for yourself</h2>
        <p>Mobale is open source: every line is on GitHub, and you can host your own copy.</p>
        <button class="btn" onclick={() => go(SOURCE)}><Icon name="code" />View the source</button>
      </div>
    {/if}
  </div>
</div>
<header class="top clear"><button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button></header>

{#snippet serverTail()}<span class="value one">{name}</span>{/snippet}
{#snippet profileTail()}{@render more(s?.profile?.name ?? '')}{/snippet}
{#snippet accentTail()}<i class="dot" style:background={now}></i>{@render more(value)}{/snippet}
{#snippet versionTail()}<span class="value one">{VERSION}</span>{/snippet}

<style>
  .in { padding: var(--content-top) var(--G) calc(var(--bottom) + var(--L)); }
  h1 { margin-bottom: var(--L); }
  h3 { font-size: var(--caption); line-height: var(--body-line); font-weight: 600; text-transform: uppercase; color: var(--t3); margin-bottom: var(--S); }
  .group { background: var(--panel); border-radius: var(--r-card); overflow: hidden; margin-bottom: var(--L); }
  .row { display: block; width: 100%; padding: 0 var(--M); text-align: start; }
  /* One device pixel: a 1 px line scaled down (browsers draw a thinner border, or box, a whole CSS pixel or not at all). */
  .row + .row { position: relative; }
  .row + .row::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: var(--hairline); transform: scaleY(var(--hairline-scale, 1)); transform-origin: top; }
  button.row:active { background: var(--rest); }
  .line { display: flex; align-items: center; gap: var(--S); min-height: var(--touch); }
  .label { flex: 1; min-width: 0; }
  .bad { color: var(--bad); }
  .value { color: var(--t2); max-width: 60%; }
  /* Where there is no room, "Profile setting" gives way, never the value or the row's name. */
  .both { display: flex; min-width: 0; max-width: none; }
  .both > :last-child { flex: none; }
  .line:has(.both) .label { flex: 1 0 auto; }
  .more { color: var(--t4); display: flex; }
  .note { display: block; font-size: var(--caption); line-height: var(--body-line); color: var(--t4); margin: calc(-1 * var(--S)) 0 var(--M); }
  .dot { width: var(--M); height: var(--M); border-radius: 50%; flex: none; }
  .foot { font-size: var(--caption); line-height: var(--body-line); color: var(--t4); margin: calc(var(--S) - var(--L)) var(--M) 0; }
  .text p { color: var(--t2); margin-bottom: var(--L); }
  .text h2 { margin-bottom: var(--S); }
  .text .btn { width: 100%; }
  .title { padding: 0 var(--M) var(--M); }
  .hint { padding: var(--M) var(--M) 0; font-size: var(--caption); line-height: var(--body-line); color: var(--t2); }
  .swatches { display: grid; grid-template-columns: repeat(5, var(--touch)); justify-content: space-between; row-gap: var(--M); padding: 0 var(--M); }
  .hues { display: grid; grid-template-columns: repeat(2, auto); justify-content: space-between; row-gap: var(--S); padding: 0 var(--M); }
  .triple { display: flex; gap: var(--S); }
  .sw { width: var(--touch); height: var(--touch); border-radius: 50%; display: grid; place-items: center; }
  .sw.server { background: #3a3c42; color: #fff; }
  /* Tab-height swatches whose touch area reaches a slop past them, so neighbours' areas meet across the touch gap. */
  .small { row-gap: 0; }
  .small .triple { gap: 0; }
  .small .sw { padding: var(--slop); background-clip: content-box; }
  .sw.hue { background: conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444); color: #fff; }
  .sw span { display: grid; }
  .picked { color: var(--acc-text); display: flex; }
</style>
