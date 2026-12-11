<script lang="ts">
  import { airings, type Days } from '../lib/calendar.svelte.ts';
  import { month, monthDays, nextMonth, plus, say, today } from '../lib/days.ts';
  import Icon from './Icon.svelte';

  let { day, filter, onpick }: { day: string; filter: string; onpick: (day: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  let shown = $state(month(day));
  let out = $state.raw<Days>({});
  const now = today();
  $effect(() => {
    const at = shown;
    out = {};
    airings(at, plus(nextMonth(at, 1), -1), filter).then((d) => { if (at === shown) out = d; }, () => { /* the days can still be picked */ });
  });
</script>

<div class="months">
  <button class="round" aria-label="Previous month" onclick={() => (shown = nextMonth(shown, -1))}><Icon name="back" /></button>
  <h2>{say(shown, { month: 'long', year: 'numeric' })}</h2>
  <button class="round" aria-label="Next month" onclick={() => (shown = nextMonth(shown, 1))}><Icon name="right" /></button>
</div>
<div class="grid">
  {#each monthDays(shown).slice(0, 7) as d (d)}<small>{say(d, { weekday: 'short' }).slice(0, 2)}</small>{/each}
  {#each monthDays(shown) as d (d)}
    <button class:other={month(d) !== shown} class:out={out[d]?.length} class:on={d === now} aria-label={say(d, { dateStyle: 'full' })} onclick={() => onpick(d)}>{Number(d.slice(8))}</button>
  {/each}
</div>
<button class="btn" onclick={() => onpick(now)}>Today</button>

<style>
  .months { display: flex; align-items: center; justify-content: space-between; padding: 0 var(--G) var(--M); }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px var(--S); padding: 0 var(--G); text-align: center; }
  small { font: 400 11px/24px 'Inter Variable'; color: var(--t4); }
  .grid button { height: 44px; border-radius: 15px; text-align: center; font-weight: 600; }
  .grid button:active { background: var(--pressed); }
  .grid .out { color: var(--acc); }
  .grid .other { opacity: 0.35; }
  .grid .on { background: #fff3; }
  .btn { margin: var(--M) var(--G) 0; width: calc(100% - 2 * var(--G)); }
</style>
