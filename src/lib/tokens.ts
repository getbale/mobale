// Written by tools/css_tokens.py from the spec (docs/ui/ui-tokens.yaml + spec/phone.yaml). Don't edit; run it again.
export const T = {
  /** gap.S */
  S: 8,
  /** gap.M */
  M: 17,
  /** gap.L */
  L: 26,
  /** safe_side: the page margin */
  G: 16,
  /** touch: the smallest touch target, and button_height */
  touch: 44,
  /** phone.touch_gap */
  touchGap: 14,
  /** phone.control_slop: how far a small control's touch area reaches past it */
  slop: 7,
  /** pill_height (= tab_height) */
  pill: 30,
  /** pill_radius */
  pillR: 15,
  /** button_radius */
  buttonR: 22,
  /** radius.card */
  rCard: 13,
  /** radius.poster */
  rPoster: 6,
  /** radius.panel (= radius.dialog) */
  rPanel: 17,
  /** text.caption.size */
  caption: 11,
  /** text.body.size */
  body: 13,
  /** text.body.line (= text.caption.line) */
  bodyLine: 17,
  /** text.heading.size */
  heading: 17,
  /** text.heading.line */
  headingLine: 22,
  /** text.page_title.size */
  title: 26,
  /** text.page_title.line */
  titleLine: 30,
  /** text.dialog_title.size */
  dialogTitle: 22,
  /** text.dialog_title.line */
  dialogTitleLine: 26,
  /** top_bar_icon_size */
  icon: 17,
  /** phone.tabs.height: the tab bar, without the bottom inset */
  tabBar: 50,
  /** logo_slot_max_height */
  logoMax: 88,
  /** focus.line */
  focusLine: 2,
  /** focus.offset */
  focusOffset: 4,
  /** card_minimum.poster: a poster card's narrowest width */
  cardPoster: 96,
  /** card_minimum.wide: a wide card's narrowest width */
  cardWide: 211,
  /** phone.player.middle.play */
  play: 66,
  /** phone.player.middle.gap */
  midGap: 52,
  /** phone.player.seek.track */
  track: 4,
  /** phone.player.seek.knob */
  knob: 13,
  /** phone.player.seek.chapter_cut: the gap in the track at each chapter start */
  chapterCut: 2,
  /** phone.player.panel.chapter_picture */
  chapterPic: 88,
  /** phone.player.panel.fade_sideways: the menu's shade fading in */
  fadeSide: 96,
  /** phone.player.panel.fade_upright */
  fadeUp: 70,
  /** phone.player.panel.shade_alpha: the menus' shade */
  shade: "rgba(0,0,0,0.82)",
  /** card_progress_height: a card's progress bar */
  progress: 3,
  /** u: the unit */
  u: 2.2,
  /** u: the progress bar's corners (as the spec's renders) */
  progressR: 2.2,
  /** artwork_text_shadow: text and icons drawn straight on artwork or video */
  artShadow: "0 1px 3px rgba(0,0,0,0.45)",
  /** colors.card_title_rest: a card's title, and a count beside a heading */
  titleRest: "rgba(255,255,255,0.78)",
  /** colors.card_progress_track: the part of a card's progress bar not yet watched */
  progressTrack: "rgba(255,255,255,0.3)",
  /** watch_badge_size: the green mark on a watched card */
  watchMark: 22,
  /** colors.hairline: between rows that share one surface; one device pixel wide (--hairline-scale) */
  hairline: "rgba(255,255,255,0.12)",
} as const;
/** The spec's accent rules (ui-tokens.md "Accent"); src/lib/accent.ts derives the colours from them. */
export const ACCENT = {
  "default": "#e3b54b",
  "surfaces": [
    "#0c0d10",
    "#1c1e23",
    "#1b1d22"
  ],
  "tinted": true,
  "toward": "#ffffff",
  "steps": 20,
  "contrast": {
    "text": 4.5,
    "mark": 3,
    "ink": 4.5,
    "backdrop": 4.5
  },
  "tint": 0.2,
  "ink": {
    "light": "#ffffff",
    "dark": "#141417",
    "fallback": "#000000"
  },
  "pills": [
    "#242528",
    "#3d3d40",
    "#333439",
    "#494b4f"
  ],
  "backdrop": {
    "maxSaturation": 0.7,
    "minValue": 0.45,
    "maxValue": 0.8,
    "toward": "#0c0d10",
    "text": "#ffffff"
  }
} as const;
