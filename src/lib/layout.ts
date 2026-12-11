// The spec's formulas with phone inputs (spec/phone.yaml; checked against tools/phone_tokens.py by tests/layout.test.ts).
export const GAP = { S: 8, M: 17, L: 26 };
export const SIDE = 16;
export const BAR = 44;
export const TABS = 54;
/** Wider than this, pages use Bale's TV layout (app.css has the same number). Silo's app widens at 600 too. */
export const WIDE = 600;

/** A grid's cards: as many as fit across the content width (ui-tokens §2.3 rule 2). */
export function fit(content: number, min: number) {
  const count = Math.max(1, Math.floor((content + GAP.M) / (min + GAP.M)));
  return { count, width: Math.floor((content - (count - 1) * GAP.M) / count) };
}

/** A row's cards: whole ones plus half of the next, up to the screen edge (audit, gap 4). */
export function rowFit(screen: number, min: number) {
  const room = screen - SIDE;
  const count = Math.max(1, Math.floor((room - min / 2) / (min + GAP.M)));
  return Math.floor((room - count * GAP.M) / (count + 0.5));
}

export function layout(w: number, h: number, top: number, bottom: number) {
  const poster = rowFit(w, 96);
  const wide = rowFit(w, 211);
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
    grid: fit(w - 2 * SIDE, 96),
    contentTop: top + BAR + GAP.S,
    /** Detail's artwork ends where its facts line starts. */
    detailArt: wider ? line - GAP.L - 17 - GAP.S : Math.max(artMin, synopsis - GAP.M - 69 - GAP.M - BAR - GAP.M - 17),
    /** Home's hero has no buttons, so everything above the synopsis moves down. */
    heroArt: wider ? homeLine - GAP.L - 17 - GAP.S : Math.max(artMin, synopsis - GAP.S - 17),
  };
}
export type Layout = ReturnType<typeof layout>;
