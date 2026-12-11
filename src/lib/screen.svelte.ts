import { layout } from './layout.ts';

const probe = document.createElement('div');
probe.style.cssText =
  'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
document.body.append(probe);

function measure() {
  const s = getComputedStyle(probe);
  return layout(innerWidth, innerHeight, Math.max(8, parseFloat(s.paddingTop)), parseFloat(s.paddingBottom));
}

class Screen {
  at = $state.raw(measure());
  /** The player may be sideways; the pages under it keep their shape. */
  held = false;
  constructor() {
    addEventListener('resize', () => {
      if (this.held) return;
      const next = measure();
      // A browser's own bars sliding away also "resize"; following that would shift the page under the finger.
      if (next.w !== this.at.w || Math.abs(next.h - this.at.h) > 120) this.at = next;
    });
  }
}
export const screen = new Screen();
/** Picture width to ask the server for. */
export const px = (css: number) => Math.round(css * Math.min(3, devicePixelRatio || 1));
