<script lang="ts">
  import { airings, type Days } from '../lib/calendar.svelte.ts';
  import { month, monthDays, nextMonth, plus, say, today } from '../lib/days.ts';
  import Icon from './Icon.svelte';

  let { day, filter, onpick }: { day: string; filter: string; onpick: (day: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  let shown = $state(month(day));
  let out = $state.raw<Days>({});
  const now = today();
  let level = $state<'days' | 'months' | 'years'>('days');
  const year = $derived(Number(shown.slice(0, 4)));
  const decade = $derived(year - (year % 10));
  const days = $derived(monthDays(shown));
  const turn = (n: number) => (shown = nextMonth(shown, n * { days: 1, months: 12, years: 120 }[level]));
  const choose = (d: string) => { shown = d; level = 'days'; };
  $effect(() => {
    const at = shown;
    out = {};
    airings(at, plus(nextMonth(at, 1), -1), filter).then((d) => { if (at === shown) out = d; }, () => { /* the days can still be picked */ });
  });
</script>

<div class="months">
  <button class="round" aria-label="Back" onclick={() => turn(-1)}><Icon name="back" /></button>
  <div class="names">
    {#if level === 'years'}<h2>{decade} – {decade + 9}</h2>
    {:else}
      {#if level === 'days'}<button class="pill" aria-label="Choose a month" onclick={() => (level = 'months')}>{say(shown, { month: 'long' })}</button>{/if}
      <button class="pill" aria-label="Choose a year" onclick={() => (level = 'years')}>{year}</button>
    {/if}
  </div>
  <button class="round" aria-label="Forward" onclick={() => turn(1)}><Icon name="right" /></button>
</div>
<div class="area">
  {#if level === 'days'}
    <div class="grid">
      {#each days.slice(0, 7) as d (d)}<small>{say(d, { weekday: 'short' }).slice(0, 2)}</small>{/each}
      {#each days as d (d)}
        <button class:other={month(d) !== shown} class:out={out[d]?.length} class:on={d === now} aria-label={say(d, { dateStyle: 'full' })} onclick={() => onpick(d)}>{Number(d.slice(8))}</button>
      {/each}
    </div>
  {:else if level === 'months'}
    <div class="grid big">
      {#each { length: 12 } as _, k (k)}
        {@const d = `${year}-${`${k + 1}`.padStart(2, '0')}-01`}
        <button class:from={d === shown} onclick={() => choose(d)}>{say(d, { month: 'short' })}</button>
      {/each}
    </div>
  {:else}
    <div class="grid big">
      {#each { length: 12 } as _, k (k)}
        {@const y = decade - 1 + k}
        <button class:other={k === 0 || k === 11} class:from={y === year} onclick={() => choose(`${y}${shown.slice(4)}`)}>{y}</button>
      {/each}
    </div>
  {/if}
</div>
<button class="btn" onclick={() => onpick(now)}>Today</button>

<style>
  .months { display: flex; align-items: center; justify-content: space-between; padding: 0 var(--G) var(--M); }
  .names { display: flex; gap: var(--S); align-items: center; min-height: var(--pill); }
  .names .pill { color: #fff; font-weight: 600; }
  /* Every level is as tall as six weeks, so nothing moves under the finger. */
  .area { height: 302px; }
  .area .big { height: 100%; grid-template-columns: repeat(3, 1fr); gap: var(--S); }
  .area .big button { height: auto; }
  .grid .from { background: #ffffff12; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px var(--S); padding: 0 var(--G); text-align: center; }
  small { font: 400 var(--caption)/24px 'Inter Variable'; color: var(--t4); }
  .grid button { height: var(--touch); border-radius: var(--pill-r); text-align: center; font-weight: 600; }
  .grid button:active { background: var(--pressed); }
  .grid .out { color: var(--acc-text); }
  .grid .other { opacity: 0.35; }
  .grid .on { background: #fff3; }
  .btn { margin: var(--M) var(--G) 0; width: calc(100% - 2 * var(--G)); }
</style>
