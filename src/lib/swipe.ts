// One swipe up or down, one row: the browser stops pages on rows (app.css), but lets a light swipe fall back to where it
// began. Here any deliberate swipe goes on to the next row. In a grid, a fast one is left to the browser to pass several.
const FAR = 24; // px a finger moves before it means it
const FAST = 0.6; // px per ms

/** Where to go from `start`, the finger having left the page at `now`. `single`: never past the first, however far it dragged. */
export function next(stops: number[], start: number, now: number, down: boolean, single = false): number | undefined {
  const ahead = down ? stops.filter((s) => s > start + 4) : stops.filter((s) => s < start - 4);
  if (!ahead.length) return;
  const one = down ? Math.min(...ahead) : Math.max(...ahead);
  // Dragged past it: the nearest.
  if (single || (down ? now <= one : now >= one)) return one;
  return ahead.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a));
}

function stopsOf(view: HTMLElement) {
  const line = view.getBoundingClientRect().bottom - parseFloat(getComputedStyle(view).scrollPaddingBottom || '0');
  const max = view.scrollHeight - view.clientHeight;
  const rows = [...view.querySelectorAll('.mark, .stop, .sec:not(.wait)')].filter((e) => !e.parentElement!.closest('.lead'));
  // The calendar's days.
  const days = [...view.querySelectorAll('.rest')].map((e) => view.scrollTop + e.getBoundingClientRect().top - view.getBoundingClientRect().top - parseFloat(getComputedStyle(view).scrollPaddingTop || '0'));
  return [0, ...days.map((s) => Math.max(0, Math.min(max, s))), ...rows.map((e) => Math.max(0, Math.min(max, view.scrollTop + e.getBoundingClientRect().bottom - line)))];
}

const scroll = (view: HTMLElement, top: number) => view.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
/** For a page the browser doesn't stop itself (the calendar): goes there even if what's left of the swipe ends first. */
function glide(view: HTMLElement, top: number) {
  let tries = 0;
  const done = () => { clearTimeout(timer); view.removeEventListener('scrollend', ended); view.removeEventListener('touchstart', done); };
  const ended = () => { if (Math.abs(view.scrollTop - top) < 2 || ++tries > 3) done(); else scroll(view, top); };
  const timer = setTimeout(done, 1500);
  view.addEventListener('scrollend', ended);
  view.addEventListener('touchstart', done, { passive: true });
  scroll(view, top);
}

export function swipes() {
  let view: HTMLElement | null = null;
  let from = 0, x = 0, y = 0;
  let trail: { y: number; at: number }[] = [];
  addEventListener('touchstart', (e) => {
    const t = e.touches[0]!;
    view = e.touches.length === 1 ? (e.target as Element).closest<HTMLElement>('.view') : null;
    if (!view) return;
    from = view.scrollTop; x = t.clientX; y = t.clientY;
    trail = [];
  }, { passive: true, capture: true });
  addEventListener('touchmove', (e) => {
    const t = e.touches[0]!;
    trail.push({ y: t.clientY, at: e.timeStamp });
    trail = trail.filter((p) => e.timeStamp - p.at < 100);
  }, { passive: true, capture: true });
  addEventListener('touchend', (e) => {
    const v = view;
    view = null;
    const t = e.changedTouches[0]!;
    const [dx, dy] = [t.clientX - x, t.clientY - y];
    const days = !!v?.querySelector('.rest');
    if (v && days && Math.abs(v.scrollTop - from) >= 1 && Math.abs(dy) < FAR) return glide(v, from);
    // A view that did not move was not what the finger was moving.
    if (!v || Math.abs(dy) < FAR || Math.abs(dy) < Math.abs(dx) || Math.abs(v.scrollTop - from) < 4) return;
    const a = trail[0];
    const speed = a && e.timeStamp > a.at ? Math.abs(t.clientY - a.y) / (e.timeStamp - a.at) : 0;
    if (speed > FAST && v.querySelector('.mark')) return;
    const to = next(stopsOf(v), from, v.scrollTop, dy < 0, days);
    if (to !== undefined) (days ? glide : scroll)(v, to);
  }, { passive: true, capture: true });
}
