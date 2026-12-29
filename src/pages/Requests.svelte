<script lang="ts">
  // Your requests, then the server's rows of titles to request. Opened from the profile menu; it opens like History (spec
  // ui-pages B.2 item 12, touch screens; mockup docs/mockups/requests.png).
  import { untrack } from 'svelte';
  import { GAP } from '../lib/layout.ts';
  import { requests, type End } from '../lib/requestCalls.svelte.ts';
  import { menuLine, removable, requestProgress, requestRows } from '../lib/requests.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import type { Discovery, MediaRequest } from '../lib/types.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from '../ui/Icon.svelte';
  import Problem from '../ui/Problem.svelte';
  import RequestCard from '../ui/RequestCard.svelte';
  import Row from '../ui/Row.svelte';
  import Skeleton from '../ui/Skeleton.svelte';

  let { active }: { active: boolean } = $props();
  let found = $state.raw<Discovery | null>(null);
  let failed = $state.raw<unknown>(null);
  let head = $state(0);
  const top = $derived(head + GAP.M);
  const rows = $derived(found && requestRows(requests.own, found));

  const lacks = parts();
  let loading = false;
  let at = 0;
  // Both before anything shows: a row that came later would push the others down. On each return your requests are read
  // again, behind the cards shown, and the server's rows when they are some minutes old.
  async function load() {
    if (loading) return;
    loading = true;
    failed = null;
    void requests.look();
    try {
      const [fresh] = await Promise.all([found && Date.now() - at < 300_000 ? found : requests.discover(), requests.readOwn()]);
      if (fresh !== found) { found = fresh; at = Date.now(); }
    } catch (e) { if (!found) failed = e; else lacks('rows', load, e); }
    loading = false;
  }
  $effect(() => { if (active) untrack(load); });

  const tell = (end: End | undefined) => { if (end?.message) ui.say(end.message, { done: end.done }); };
  const cancel = async (r: MediaRequest) => tell(await requests.cancel(r));
  const remove = (r: MediaRequest) => ui.open({
    title: 'Remove this request?', text: `Your failed request for “${r.title}” will be deleted. You can request the title again later.`,
    rows: [{ icon: 'x', label: 'Remove request', run: async () => tell(await requests.remove(r)) }, { icon: 'back', label: 'Keep request', run: () => {} }],
  });
  /** The request's actions, and what there is to know of it (spec behavior-spec PM-ReqList-2). */
  const menu = (r: MediaRequest) => ui.open({ title: r.title, hint: menuLine(r), rows:
    requests.busy.has(r.id) ? []
    : requestProgress(r).stand === 'pending' && !requests.cancelUnsure(r) ? [{ icon: 'x', label: 'Cancel request', run: () => cancel(r) }]
    : requests.may.remove && removable(r) ? [{ icon: 'x', label: 'Remove request', run: () => remove(r) }] : [] });
</script>

<div class="view" style="--foot:var(--bottom)" style:mask-image="linear-gradient(transparent {top - GAP.M}px,#000 {top}px)">
  {#if rows?.length}
    <div class="fadein" style="padding-bottom:var(--bottom)" style:padding-top="{top}px">
      {#each rows as r (r.key)}
        <Row title={r.title} items={r.cards} key={(x) => x.key}>{#snippet card(x)}<RequestCard card={x} width={screen.at.poster} menu={x.own && (() => menu(x.own!))} />{/snippet}</Row>
      {/each}
    </div>
  {:else if rows}<div class="message"><div class="none"><Icon name="inbox" size={34} /><h2>Nothing here yet</h2><div>Use Search to find a movie or series to request</div></div></div>
  {:else if failed}<Problem error={failed} retry={load} />
  {:else}<div style:padding-top="{top}px"><Skeleton kind="poster" /><Skeleton kind="poster" /><Skeleton kind="poster" /></div>{/if}
</div>
{#if !rows && !failed}<div class="sweep"></div>{/if}
<div class="lib" bind:clientHeight={head}><h1 class="one">Requests</h1></div>
<header class="top clear"><button class="round" aria-label="Back" onclick={() => ui.back()}><Icon name="back" /></button></header>

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; padding: var(--content-top) var(--G) 0; }
  .none { display: grid; justify-items: center; gap: var(--S); color: var(--t3); }
  .none h2 { color: #fff; margin-top: var(--S); }
</style>
