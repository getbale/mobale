<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { airs, weekOf, type Airing, type Days } from '../lib/calendar.svelte.ts';
  import { monday, plus, rests, say, today, week } from '../lib/days.ts';
  import { GAP } from '../lib/layout.ts';
  import { parts } from '../lib/reach.svelte.ts';
  import { screen } from '../lib/screen.svelte.ts';
  import { code, DOT } from '../lib/text.ts';
  import { ui } from '../lib/ui.svelte.ts';
  import Icon from '../ui/Icon.svelte';
  import Months from '../ui/Months.svelte';
  import Pic from '../ui/Pic.svelte';
  import Problem from '../ui/Problem.svelte';
  import TopBar from '../ui/TopBar.svelte';

  let { active }: { active: boolean } = $props();
  const FILTERS: [string, string][] = [['following', 'Following'], ['trending', 'Trending'], ['everything', 'All']];
  let filter = $state(localStorage.getItem('mobale.calendar') ?? 'following');
  let now = $state(today());
  let day = $state(today());
  let weeks = $state.raw<Record<string, Days>>({});
  let failed = $state.raw<unknown>(null);
  let head = $state(0);
  let view = $state<HTMLDivElement>();
  let strip: HTMLDivElement;

  const start = $derived(monday(day));
  const key = $derived(`${filter} ${start}`);
  const days = $derived(weeks[key]);
  const top = $derived(head + GAP.M);
  const grid = $derived(screen.at.grid);
  const busy = $derived(days && week(start).some((d) => days[d]?.length));
  const name = (d: string) => (d === now ? 'Today' : d === plus(now, 1) ? 'Tomorrow' : say(d, { weekday: 'long' }));

  // ---- a week stays as it was read, and is read again when it is come back to
  const asked = new Set<string>();
  const lacks = parts();
  async function read(first: string) {
    const [of, k] = [filter, `${filter} ${first}`];
    if (asked.has(k)) return;
    asked.add(k);
    if (k === key) failed = null;
    try {
      const got = await weekOf(first, of);
      weeks = { ...weeks, [k]: got };
    } catch (e) {
      if (k === `${filter} ${start}`) { if (!weeks[k]) failed = e; else lacks('week', () => read(start), e); }
    }
    asked.delete(k);
  }
  let loaded = 0;
  $effect(() => {
    key;
    untrack(() => { loaded = Date.now(); read(start); for (const n of [-7, 7]) if (!weeks[`${filter} ${plus(start, n)}`]) read(plus(start, n)); });
  });
  $effect(() => { if (ui.played) untrack(() => read(start)); });
  function look() {
    if (document.hidden) return;
    now = today();
    if (Date.now() - loaded > 300_000) { loaded = Date.now(); read(start); }
  }

  // ---- the day shown
  // A swipe stops at the week's ends, at each row of a day with something on, and at the day jumped to.
  let stops = $state.raw<{ day: string; y: number }[]>([]);
  async function measure() {
    await tick();
    if (!view) return;
    const at = [...view.querySelectorAll<HTMLElement>('.day')].flatMap((e) => {
      const d = e.dataset.day!;
      const rows = [...e.querySelectorAll<HTMLElement>('.row')].slice(1);
      const on = days?.[d]?.length || d === aim || d === start || d === plus(start, 6);
      return on ? [e, ...rows].map((x) => ({ day: d, y: x.offsetTop - top })) : [];
    });
    const ys = rests(at.map((s) => s.y), Math.max(0, view.scrollHeight - view.clientHeight));
    stops = at.map((s, k) => ({ ...s, y: ys[k]! }));
    await tick();
  }
  $effect(() => { days; top; grid; screen.at; untrack(() => void measure()); });
  let aim = $state('');
  let quiet = 0; // while a jump scrolls, the marked day stays the one jumped to
  async function go(to: string, smooth = true) {
    const same = monday(to) === start;
    day = aim = to;
    quiet = Date.now() + 900;
    if (!same || !days) return; // scrolled to once it is drawn
    await measure();
    jump(smooth);
  }
  function jump(smooth: boolean) {
    const to = stops.find((s) => s.day === aim);
    if (!to || !view) return;
    quiet = Date.now() + 900;
    view.scrollTo({ top: to.y, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
  }
  let drawn = '';
  $effect(() => {
    if (!days || !head || drawn === key) return;
    drawn = key;
    untrack(() => { aim = day; void measure().then(() => jump(false)); });
  });
  function onscroll() {
    if (Date.now() < quiet || !view) return;
    const y = view.scrollTop + 2;
    day = stops.findLast((s) => s.y <= y)?.day ?? day;
  }
  let tops = ui.toTop;
  $effect(() => { if (ui.toTop !== tops) { tops = ui.toTop; untrack(() => { if (active) go(today()); }); } });

  // ---- the strip: last week, this one and the next, moved back to the middle once it has come to rest
  let touching = false;
  let settle = 0;
  const middle = () => { if (strip) strip.scrollLeft = strip.clientWidth; };
  $effect(() => { start; screen.at.w; untrack(() => { void tick().then(middle); }); });
  function rest() {
    if (touching) return;
    const k = Math.round(strip.scrollLeft / strip.clientWidth) - 1;
    if (!k) return;
    const first = plus(start, 7 * k);
    go(first === monday(now) ? now : first);
  }
  const onstrip = () => { clearTimeout(settle); settle = window.setTimeout(rest, 120); };
  const lift = (e: TouchEvent) => { touching = e.touches.length > 0; onstrip(); };

  // ---- cards
  const BADGE: Record<string, string> = { series_premiere: 'PREMIERE', season_premiere: 'NEW SEASON', finale: 'FINALE' };
  const badge = (a: Airing) => a.badges?.map((b) => BADGE[b]).find(Boolean);
  const line = (a: Airing) => [
    a.type === 'movie' ? (a.badges?.includes('digital') ? 'Digital release' : a.badges?.includes('physical') ? 'Disc release' : 'Movie')
      : code(a.season_number, a.episode_number) || (a.season_number === 0 ? 'Specials' : a.season_number ? `Season ${a.season_number}` : ''),
    airs(a),
  ].filter(Boolean).join(DOT);
  const open = (a: Airing) => {
    const at = a.series_id && a.season_number !== undefined ? `?s=${a.season_number}${a.episode_number ? `&e=${a.episode_number}` : ''}` : '';
    ui.go(`#/title/${encodeURIComponent(a.type === 'movie' ? a.content_id : a.series_id ?? a.content_id)}${at}`);
  };
  const rowsOf = (all: Airing[]) => Array.from({ length: Math.ceil(all.length / grid.count) }, (_, r) => all.slice(r * grid.count, (r + 1) * grid.count));

  const pickFilter = () => ui.open({ title: 'Show', rows: FILTERS.map(([v, label]) => ({ icon: v === filter ? ('check' as const) : undefined, label, run: () => {
    filter = v;
    localStorage.setItem('mobale.calendar', v);
  } })) });
  const pickDay = () => ui.open({ title: 'Choose a day', rows: [], body: picker });
</script>

<svelte:document onvisibilitychange={look} />

{#snippet picker()}<Months {day} {filter} onpick={(d) => ui.close().then(() => go(d))} />{/snippet}

<div class="view free" style:mask-image="linear-gradient(transparent {top - GAP.M}px,#000 {top}px)" style:scroll-padding-top="{top}px" bind:this={view} {onscroll}>
  {#if days && busy}
    <div class="fadein" style:padding-top="{top}px" style="padding-bottom:var(--tabs)">
      {#each week(start) as d (d)}
        {@const rows = rowsOf(days[d] ?? [])}
        <section class="day" data-day={d}>
          <div class="head"><h2>{name(d)}</h2><small>{say(d, { month: 'long', day: 'numeric' })}</small></div>
          {#if rows.length}<div role="list" aria-label={name(d)}>{#each rows as row, r (r)}
            <div class="row">
              {#each row as a, k (k)}
                <div role="listitem"><button class="card poster" style:width="{grid.width}px" onclick={() => open(a)}>
                  <span class="pic">
                    <Pic src={a.poster_url} hash={a.poster_thumbhash} fallback={a.title} />
                    {#if badge(a)}<span class="badge">{badge(a)}</span>{/if}
                    {#if a.watched}<span class="seen"><Icon name="check" size={13} /></span>{/if}
                  </span>
                  <span class="ti one">{a.title}</span><span class="su one">{line(a) || ' '}</span>
                </button></div>
              {/each}
            </div>
          {/each}</div>{:else}<div class="none q">Nothing scheduled</div>{/if}
        </section>
      {/each}
    </div>
    {#each stops as s, k (k)}<i class="rest" style:top="{s.y + top}px"></i>{/each}
  {:else if days}<div class="message"><div class="empty"><h2>Nothing this week</h2><div class="q">Swipe the days for another one.</div></div></div>
  {:else if failed}<Problem error={failed} retry={() => read(start)} />{/if}
</div>
{#if !days && !failed}<div class="sweep"></div>{/if}
<div class="lib" bind:clientHeight={head}>
  <div class="head name">
    <button onclick={pickDay}><h1 class="one">{say(plus(start, 3), { month: 'long', year: 'numeric' })}</h1><Icon name="down" /></button>
    <button class="filter" onclick={pickFilter}>{FILTERS.find(([v]) => v === filter)?.[1]} <Icon name="down" size={13} /></button>
  </div>
  <div class="strip" role="group" aria-label="Days" bind:this={strip} onscroll={onstrip} ontouchstart={() => (touching = true)} ontouchend={lift} ontouchcancel={lift}>
    {#each [-7, 0, 7] as n (n)}
      <div class="week" inert={n !== 0}>
        {#each week(plus(start, n)) as d (d)}
          <button class:on={n === 0 ? d === day : d === now} class:out={weeks[`${filter} ${plus(start, n)}`]?.[d]?.length} class:now={d === now}
            aria-label={say(d, { dateStyle: 'full' })} aria-current={d === now ? 'date' : undefined} onclick={() => go(d)}>
            <small>{say(d, { weekday: 'short' }).slice(0, 2)}</small>{Number(d.slice(8))}
          </button>
        {/each}
      </div>
    {/each}
  </div>
</div>
<TopBar clear />

<style>
  .lib { position: absolute; z-index: 4; inset: 0 0 auto; padding-top: var(--content-top); }
  .name { justify-content: space-between; }
  .name button { position: relative; display: flex; align-items: center; gap: var(--S); min-height: var(--pill); }
  .name .filter { flex: none; gap: 4px; }
  .name button::after { content: ''; position: absolute; inset: calc(-1 * var(--slop)); }
  .name :global(svg) { color: #fff; }
  .strip { display: flex; overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
  .strip::-webkit-scrollbar { display: none; }
  .week { flex: none; width: 100%; padding: 0 var(--G); display: grid; grid-template-columns: repeat(7, 1fr); gap: var(--S); scroll-snap-align: start; scroll-snap-stop: always; }
  .week button { position: relative; height: 46px; border-radius: var(--pill-r); background: var(--rest); color: var(--t3); text-align: center; font-weight: 600; transition: background 0.12s; }
  .week small { display: block; font: 400 var(--caption)/14px 'Inter Variable'; opacity: 0.75; }
  .week button:active { background: var(--pressed); }
  .week .on { background: #fff3; color: #fff; }
  .week .out { color: var(--acc-text); }
  .week .out small { color: #fff; }
  .week .now::after { content: ''; position: absolute; left: calc(50% - 7px); bottom: 3px; width: 14px; height: 2px; border-radius: 1px; background: #fff; }
  .day { margin-bottom: var(--L); }
  .rest { position: absolute; left: 0; width: 1px; height: 1px; pointer-events: none; }
  .row { display: flex; gap: var(--M); padding: 0 var(--G); }
  .row + .row { margin-top: var(--M); }
  .none { padding: 0 var(--G); margin-top: calc(-1 * var(--S)); }
  .empty { display: grid; gap: var(--S); }
</style>
