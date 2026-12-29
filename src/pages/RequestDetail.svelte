<script lang="ts">
  // A title that isn't in the library: the movie page with the request's two places instead of playback (spec ui-pages B.2
  // item 11, touch screens; mockup docs/mockups/request-detail.png).
  import { untrack } from 'svelte';
  import { requests, type End } from '../lib/requestCalls.svelte.ts';
  import { askedPage, titleCards, type Action } from '../lib/requests.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import { BOX_DOT, DOT } from '../lib/text.ts';
  import type { Item, RequestDetail } from '../lib/types.ts';
  import { openLanded, ui, type Route } from '../lib/ui.svelte.ts';
  import Facts from '../ui/Facts.svelte';
  import Icon from '../ui/Icon.svelte';
  import Logo from '../ui/Logo.svelte';
  import Pic from '../ui/Pic.svelte';
  import Problem from '../ui/Problem.svelte';
  import RequestCard, { tmdb } from '../ui/RequestCard.svelte';
  import Row from '../ui/Row.svelte';
  import Skeleton from '../ui/Skeleton.svelte';

  let { route, active }: { route: Route; active: boolean } = $props();
  let d = $state.raw<RequestDetail | null>(null);
  let failed = $state.raw<unknown>(null);
  /** What a refused action said, last in the details line until the next one. */
  let refused = $state('');
  /** A cancelled request's title is read again before its buttons change. */
  let settling = $state(false);
  let y = $state(0);
  let view: HTMLDivElement;
  const s = $derived(screen.at);

  const lacks = parts();
  let turn = 0;
  async function load() {
    const mine = ++turn;
    failed = null;
    void requests.look();
    // The page is of use without the list of one's own requests.
    const [title, ownList] = await Promise.allSettled([requests.title(route.id), requests.readOwn()]);
    if (mine !== turn) return;
    if (title.status === 'fulfilled') d = title.value;
    else if (!d) { failed = title.reason; return; }
    for (const part of [title, ownList]) if (part.status === 'rejected') lacks('page', load, part.reason);
  }
  // Read again on each return, behind what is shown.
  $effect(() => { if (active) untrack(load); });

  const own = $derived(requests.for(route.id));
  const page = $derived(d && askedPage({ title: d, own, follow: requests.may.follow, sending: requests.busy.has(route.id), unsure: requests.unsure(route.id), cancelUnsure: requests.cancelUnsure(own) }));
  const cards = $derived(titleCards(d?.recommendations));
  const item = $derived<Item | null>(d && { content_id: '', type: d.media_type, title: d.title, year: d.year, runtime: d.runtime, season_count: d.number_of_seasons, content_rating: d.content_rating, genres: d.genres, rating_tmdb: d.vote_average });

  const end = (e: End | undefined) => { if (e && !e.done) refused = e.message ?? ''; return e?.done; };
  async function act(does: Action['does']) {
    const title = d!, r = own;
    refused = '';
    if (does === 'open') openLanded({ library: page!.library!, media_type: title.media_type, title: title.title });
    else if (does === 'request') { if (end(await requests.request(title))) ui.say('Request sent', { sub: title.title, done: true }); await load(); }
    else if (does === 'cancel' && r) { settling = true; end(await requests.cancel(r)); await load(); settling = false; }
    else if (does === 'follow' || does === 'unfollow') {
      const e = await requests.follow(title, does === 'follow', (request) => { d = { ...title, request }; });
      if (end(e) && e?.message) ui.say(e.message, { done: true });
    }
  }
  const reader = () => { if (d?.overview) ui.open({ title: d.title, text: d.overview, rows: [] }); };
</script>

{#snippet place(a: Action, busy: boolean)}
  {#if a.does}<button class="btn" class:primary={a.main} disabled={busy} onclick={() => act(a.does)}><Icon name={a.icon} size={15} /> {a.label}</button>
  {:else}<div class="btn status" class:primary={a.main} role="status"><Icon name={a.icon} size={15} /> {a.label}</div>{/if}
{/snippet}

<div class="view solid" style="--foot:var(--bottom)" bind:this={view} onscroll={() => (y = view.scrollTop)}>
  {#if d && page && item}
    <div class="hero fadein" style:min-height="{s.line}px">
      <div class="art" style:height="{s.detailArt}px"><Pic src={tmdb(d.backdrop_path ?? d.poster_path, 'w1280')} eager /></div>
      <Logo {item} patient={false} />
      <Facts {item} />
      <div class="do">
        {@render place(page.first, false)}
        <div class="second">{#if page.second}{@render place(page.second, settling || requests.busy.has(route.id))}{/if}</div>
      </div>
      <div class="syn two" role="button" tabindex="0" onclick={reader} onkeydown={(e) => e.key === 'Enter' && reader()}>{d.overview ?? ''}</div>
      <!-- The credit gives way first; a long message takes a second line, in the gap below. -->
      {#if refused}<div class="q refused"><div class="two">{page.facts ? page.facts + DOT : ''}<span role="alert">{refused}</span></div></div>
      {:else}<div class="q line"><span class="one">{page.credit || (page.facts ? '' : ' ')}</span><span class="one facts-part">{page.credit && page.facts ? BOX_DOT : ''}{page.facts}</span></div>{/if}
    </div>
    {#if cards.length}<Row title="More like this" items={cards} key={(x) => x.key}>{#snippet card(x)}<RequestCard card={x} width={s.poster} />{/snippet}</Row>{/if}
    <div style="height:var(--bottom)"></div>
  {:else if failed}<Problem error={failed} retry={load} />
  {:else}
    <div class="hero" style:min-height="{s.line}px">
      <div class="sk" style="width:60%;height:var(--logo-max);border-radius:var(--r-card);margin-bottom:19px"></div>
      <div class="sk" style="width:70%;height:13px;margin-bottom:19px"></div>
      <div class="sk" style="height:var(--touch);border-radius:var(--button-r);margin-bottom:calc(var(--M) + var(--touch) + var(--S) + var(--body-line) + var(--M) + 2px)"></div>
      <div class="sk" style="height:13px;margin-bottom:4px"></div><div class="sk" style="height:13px;width:80%;margin-bottom:12px"></div><div class="sk" style="height:13px;width:60%"></div>
    </div>
    <Skeleton kind="poster" />
  {/if}
</div>
{#if !d && !failed}<div class="sweep"></div>{/if}
<header class="top" class:clear={y < s.line - 260}>
  <button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button>
  <h2 class="one" class:on={y >= s.line - 260}>{d?.title ?? ''}</h2>
</header>

<style>
  /* It says how the title stands, and takes no tap. */
  .status:not(.primary) { color: var(--t2); }
  .status:active { background: var(--rest); }
  .status.primary:active { background: #fff !important; }
  /* The second place keeps the title page's row of actions, so nothing moves when it fills or empties. */
  .second { height: calc(var(--touch) + var(--S) + var(--body-line)); margin-bottom: var(--M); }
  .second .btn { width: 100%; }
  .syn { cursor: pointer; }
  .line { display: flex; }
  .facts-part { flex: none; max-width: 100%; }
  .refused { height: var(--body-line); }
  .refused .two { overflow: hidden; }
  .refused span { color: var(--bad); }
  @media (min-width: 600px) { .second { height: auto; margin: 0; } .second .btn { width: auto; } }
</style>
