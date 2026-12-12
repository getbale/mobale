// The spec's formulas with phone inputs (spec/phone.yaml; checked against tools/phone_tokens.py by tests/layout.test.ts).
import { T } from './tokens.ts';

export const GAP = { S: T.S, M: T.M, L: T.L };
export const SIDE = T.G;
export const BAR = T.touch;
/** The spec's tab bar is 50 (phone.tabs.height); the app has drawn 54 since 2026-12-10 (owner to decide). */
export const TABS = 54;
/** Wider than this, pages use Bale's TV layout (app.css has the same number). Silo's app widens at 600 too. */
export const WIDE = 600;

/** A grid's or a row's cards: whole ones across the content width, so both outer edges are the page's margins. */
export function fit(content: number, min: number, least = 1) {
  const count = Math.max(least, Math.floor((content + GAP.M) / (min + GAP.M)));
  // Not rounded: rounding down left the row up to count-1 px short of the right margin (owner 2026-12-11).
  return { count, width: (content - (count - 1) * GAP.M) / count };
}

export function layout(w: number, h: number, top: number, bottom: number) {
  const grid = fit(w - 2 * SIDE, T.cardPoster);
  const poster = grid.width;
  const wide = fit(w - 2 * SIDE, T.cardWide, 2).width;
  const line = h - bottom - T.pill - GAP.M - Math.floor(Math.floor((wide * 9) / 16) / 2);
  const wider = w >= WIDE;
  // Home opens with its first row whole, resting an L above the tabs; the hero has what is above that.
  const home = (row: number) => {
    const at = h - bottom - TABS - GAP.L - row - GAP.L;
    const above = at - GAP.L - 17 - GAP.S;
    return { line: at, art: wider ? above : Math.max(Math.floor((w * 9) / 16), above - 34 - GAP.S - 17) };
  };
  const heading = 22 + GAP.M;
  const synopsis = line - GAP.L - 17 - GAP.S - 34;
  // 16:9 across the screen, but never below the first row's line: a wide window would push the art past the hero.
  const artMin = Math.min(Math.floor((w * 9) / 16), line);
  return {
    w, h, top, bottom, poster, wide, line, wider,
    cast: poster,
    grid,
    contentTop: top + BAR + GAP.S,
    /** Detail's artwork ends where its facts line starts. */
    detailArt: wider ? line - GAP.L - 17 - GAP.S : Math.max(artMin, synopsis - GAP.M - 69 - GAP.M - BAR - GAP.M - 17),
    /** Home's hero, over a first row of wide cards (two lines under them) or of posters. */
    home: { wide: home(heading + Math.floor((wide * 9) / 16) + GAP.S + 34), poster: home(heading + Math.floor(poster * 1.5) + GAP.S + 17) },
  };
}
export type Layout = ReturnType<typeof layout>;
