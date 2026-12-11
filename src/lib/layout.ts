// The spec's formulas with phone inputs (spec/phone.yaml; checked against tools/phone_tokens.py by tests/layout.test.ts).
export const GAP = { S: 8, M: 17, L: 26 };
export const SIDE = 16;
export const BAR = 44;
export const TABS = 54;
/** Wider than this, pages use Bale's TV layout (app.css has the same number). Silo's app widens at 600 too. */
export const WIDE = 600;

/** A grid's or a row's cards: whole ones across the content width, so both outer edges are the page's margins. */
export function fit(content: number, min: number, least = 1) {
  const count = Math.max(least, Math.floor((content + GAP.M) / (min + GAP.M)));
  return { count, width: Math.floor((content - (count - 1) * GAP.M) / count) };
}

export function layout(w: number, h: number, top: number, bottom: number) {
  const grid = fit(w - 2 * SIDE, 96);
  const poster = grid.width;
  const wide = fit(w - 2 * SIDE, 211, 2).width;
  const line = h - bottom - 30 - GAP.M - Math.floor(Math.floor((wide * 9) / 16) / 2);
  const wider = w >= WIDE;
  // Home has the tabs at the bottom; on a wide, short screen they would cover its first row.
  const homeLine = wider ? line - TABS : line;
  const synopsis = line - GAP.L - 17 - GAP.S - 34;
  // 16:9 across the screen, but never below the first row's line: a wide window would push the art past the hero.
  const artMin = Math.min(Math.floor((w * 9) / 16), line);
  return {
    w, h, top, bottom, poster, wide, line, homeLine, wider,
    cast: poster,
    grid,
    contentTop: top + BAR + GAP.S,
    /** Detail's artwork ends where its facts line starts. */
    detailArt: wider ? line - GAP.L - 17 - GAP.S : Math.max(artMin, synopsis - GAP.M - 69 - GAP.M - BAR - GAP.M - 17),
    /** Home's hero has no buttons, so everything above the synopsis moves down. */
    heroArt: wider ? homeLine - GAP.L - 17 - GAP.S : Math.max(artMin, synopsis - GAP.S - 17),
  };
}
export type Layout = ReturnType<typeof layout>;
