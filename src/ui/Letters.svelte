<script lang="ts">
  let { letters, onpick, onclose }: { letters: { letter: string; position: number }[]; onpick: (position: number) => void; onclose: () => void } = $props();
  let box: HTMLDivElement;
  let at = $state(0);
  let down = false;
  let outside = false;

  function follow(e: PointerEvent) {
    const r = box.getBoundingClientRect();
    at = Math.max(0, Math.min(letters.length - 1, Math.floor(((e.clientY - r.top) / r.height) * letters.length)));
  }
  function start(e: PointerEvent) {
    if (!e.isPrimary) return;
    outside = e.clientX < box.getBoundingClientRect().left - 20;
    if (outside) return;
    down = true;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    follow(e);
  }
  function end(e: PointerEvent) {
    const l = letters[at];
    if (!e.isPrimary || !(outside || down)) return;
    swallow();
    if (outside) onclose();
    else if (l) onpick(l.position);
  }
  // The browser sends the tap's click once the column is gone, so it would open the title underneath.
  function swallow() {
    const eat = (e: Event) => { e.stopPropagation(); e.preventDefault(); stop(); };
    const stop = () => { clearTimeout(timer); removeEventListener('click', eat, true); removeEventListener('pointerdown', stop, true); };
    const timer = setTimeout(stop, 500);
    addEventListener('click', eat, true);
    addEventListener('pointerdown', stop, true); // a new tap is meant
  }
</script>

<div class="veil" role="presentation" onpointerdown={start} onpointermove={(e) => down && follow(e)} onpointercancel={onclose}
  onpointerup={end}>
  <div class="column" bind:this={box} style:max-height="{letters.length * 34}px">
    {#each letters as l, k (l.letter)}<b class="d{Math.abs(k - at)}">{l.letter}</b>{/each}
  </div>
</div>

<style>
  .veil { position: absolute; z-index: 7; inset: 0; background: linear-gradient(to right, transparent 30%, #000d 84%); animation: in 0.15s; touch-action: none; }
  .column { position: absolute; right: var(--G); top: calc(var(--content-top) + 100px); bottom: calc(var(--tabs) + var(--G)); width: var(--touch); display: flex; flex-direction: column; text-align: center; }
  b { flex: 1; display: grid; place-items: center; font-weight: 400; font-size: var(--body); line-height: 1; color: var(--t4); transition: font-size 0.1s; }
  .d2 { color: var(--t2); }
  .d1 { font-size: var(--heading); color: #fff; }
  .d0 { flex: 0 0 var(--pill); font-size: var(--title); font-weight: 700; background: #fff; color: #111; border-radius: var(--pill-r); }
</style>
