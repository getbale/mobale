// How the phone is held, from its motion sensor, which works with auto-rotate off too.
export type Way = 'landscape' | 'portrait';

/** Gravity along the screen's short (x) and long (y) sides; null when lying flat or halfway between. */
export function heldAs(x: number, y: number): Way | null {
  if (Math.hypot(x, y) < 5) return null;
  const tilt = (Math.atan2(Math.abs(x), Math.abs(y)) * 180) / Math.PI;
  return tilt > 60 ? 'landscape' : tilt < 30 ? 'portrait' : null;
}

/** Says when a steady hold differs from the last one, and whether it is the first. */
export function changes(run: (way: Way, first: boolean) => void, steady = 500) {
  let last: Way | null = null, next: Way | null = null, since = 0;
  return (x: number, y: number, now: number) => {
    const at = heldAs(x, y);
    if (at !== next) { next = at; since = now; }
    if (!at || at === last || now - since < steady) return;
    const first = !last;
    last = at;
    run(at, first);
  };
}

/** Watches until the returned function is called. */
export function follow(run: (way: Way, first: boolean) => void): () => void {
  // Some tablets' sensors count sideways as upright.
  const o = window.screen.orientation;
  const swapped = !!o && o.type.startsWith('landscape') === (o.angle % 180 === 0);
  const see = changes(run);
  const move = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity;
    if (g?.x == null || g.y == null) return;
    if (swapped) see(g.y, g.x, e.timeStamp); else see(g.x, g.y, e.timeStamp);
  };
  addEventListener('devicemotion', move);
  return () => removeEventListener('devicemotion', move);
}
