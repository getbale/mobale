import { layout } from './layout.ts';

const probe = document.createElement('div');
probe.style.cssText =
  'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
document.body.append(probe);

function measure() {
  const s = getComputedStyle(probe);
  return layout(innerWidth, innerHeight, Math.max(8, parseFloat(s.paddingTop)), parseFloat(s.paddingBottom));
}

/** A phone lying on its side. A tablet, an unfolded phone or a computer may be as wide as it likes. */
const onSide = () =>
  matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600 &&
  // A keyboard can make an upright page wider than tall, and some browsers name the orientation wrong: both must agree.
  innerWidth > innerHeight && (window.screen.orientation?.type ?? 'landscape').startsWith('landscape');

class Screen {
  at = $state.raw(measure());
  /** The player may be sideways; the pages under it keep their shape. */
  held = false;
  /** The menus are for an upright phone; they keep their shape until it is upright again. */
  sideways = $state(onSide());
  constructor() {
    window.screen.orientation?.addEventListener('change', () => (this.sideways = onSide()));
    addEventListener('resize', () => {
      this.sideways = onSide();
      if (this.held || this.sideways) return;
      const next = measure();
      // A browser's own bars sliding away also "resize"; following that would shift the page under the finger.
      if (next.w !== this.at.w || Math.abs(next.h - this.at.h) > 120) this.at = next;
    });
  }
}
export const screen = new Screen();
/** Picture width to ask the server for. */
export const px = (css: number) => Math.round(css * Math.min(3, devicePixelRatio || 1));
