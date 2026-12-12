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
} as const;
