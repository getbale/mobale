// The spec's formulas with phone inputs (spec/phone.yaml; checked against tools/phone_tokens.py by tests/layout.test.ts).
import { T } from './tokens.ts';

export const GAP = { S: T.S, M: T.M, L: T.L };
export const SIDE = T.G;
export const BAR = T.touch;
export const TABS = T.tabBar;
/** Wider than this, pages use Bale's TV layout (app.css has the same number). Silo's app widens at 600 too. */
export const WIDE = 600;

/** A grid's or a row's cards: whole ones across the content width, so both outer edges are the page's margins. */
export function fit(content: number, min: number, least = 1) {
  const count = Math.max(least, Math.floor((content + GAP.M) / (min + GAP.M)));
  // Not rounded: rounding down left the row up to count-1 px short of the right margin (owner 2026-12-11).
  return { count, width: (content - (count - 1) * GAP.M) / count };
}

/** Whether the Custom accent grid's two groups of three fit at full touch size in `width` (S between swatches and
 *  between the groups); else its swatches take tab height and the touch gap (each keeps a touch-size target). */
export const swatchesFit = (width: number) => width >= 6 * T.touch + 5 * GAP.S;

export function layout(w: number, h: number, top: number, bottom: number) {
  const grid = fit(w - 2 * SIDE, T.cardPoster);
  const poster = grid.width;
  const wide = fit(w - 2 * SIDE, T.cardWide, 2).width;
  // Wide windows: Bale's info box hangs from the first-row line, which leaves a heading and half a wide card showing.
  const rowLine = h - bottom - T.pill - GAP.M - Math.floor(Math.floor((wide * 9) / 16) / 2);
  const wider = w >= WIDE;
  // Home opens with its first row whole, resting an L above the tabs; the hero has what is above that.
  const home = (row: number) => {
    const at = h - bottom - TABS - GAP.L - row - GAP.L;
    const above = at - GAP.L - 17 - GAP.S;
    return { line: at, art: wider ? above : Math.max(Math.floor((w * 9) / 16), above - 34 - GAP.S - 17) };
  };
  const heading = 22 + GAP.M;
  const homeWide = home(heading + Math.floor((wide * 9) / 16) + GAP.S + 34);
  // Phones: Detail's info box stacks down from the art's bottom: facts, Play, the actions, the synopsis, details.
  // Detail's first row (a series' pills and episodes, or the cast row) shows whole an L above the bottom; the art is
  // Home's where that leaves room, else as close as fits, never below 16:9 (spec/phone.yaml, phone.detail).
  const firstRow = Math.round(Math.max(T.pill + GAP.S + Math.floor((wide * 9) / 16) + GAP.S + 34, 22 + GAP.M + poster + GAP.S + 34));
  const stack = 17 + GAP.M + BAR + GAP.M + (BAR + GAP.S + 17) + GAP.M + 34 + GAP.S + 17 + GAP.L;
  const detailArt = wider ? rowLine - GAP.L - 17 - GAP.S : Math.min(homeWide.art, Math.max(Math.floor((w * 9) / 16), h - bottom - GAP.L - firstRow - stack));
  const line = wider ? rowLine : detailArt + stack;
  return {
    w, h, top, bottom, poster, wide, line, wider,
    cast: poster,
    grid,
    contentTop: top + BAR + GAP.S,
    /** Detail's artwork ends where its facts line starts; on a phone Home's, or as close as lets the first row show whole. */
    detailArt,
    /** Home's hero, over a first row of wide cards (two lines under them) or of posters. */
    home: { wide: homeWide, poster: home(heading + Math.floor(poster * 1.5) + GAP.S + 17) },
  };
}
export type Layout = ReturnType<typeof layout>;
