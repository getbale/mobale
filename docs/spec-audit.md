# Does Bale's TV spec work on a phone?

Audit of `docs/ui` at 5295fa4 (2026-12-10). Phone inputs and formulas: `spec/phone.yaml`. Mockups: `docs/mockups/`.
Marks: **shared** = use as written; **TV** = does not apply; **variant** = same idea, phone rule given.

## Result

- Part A carries over almost whole. Colours, accent, fonts, gaps, corners, text steps, badges, ratings, loading and
  empty states need no change.
- One Part A formula is TV-only: **u = H ÷ 270**. On a portrait phone it gives 3.1, and every size comes out about
  40 % too big. Proposed: u comes from the platform's pointer. TV: H ÷ 270. Touch: touch target ÷ 20, because Bale's
  button is 20u. With 44 px, u = 2.2: text 11 / 13 / 17 / 26, gaps 8 / 17 / 26, button 44. Every other token follows.
- The focus rules are TV-only, as expected. The rules about what is remembered, loaded and shown are shared.
- Best surprise: "the info box hangs from the first-row line" works in portrait at 320–430 px wide without tuning.

## Gaps in the platform-neutral part (to propose to Bale after mockup approval)

1. **u is tied to screen height** (§2.1, §2.2). Make it a platform input or formula, as above.
2. **Focus reach is unconditional** (§2.3 rule 1). Make it 0 on a platform with no ring at rest.
3. **Insets are symmetric** (§2.1). Phones need a separate bottom inset (34 px under, 47 px above on iPhone).
4. **The next card shows only because TV margins are wide** (§2.3 rule 4). A phone margin (16) is smaller than the gap
   (17), so a row looks as if it ends at the third poster. Rows on phones run to the screen edge and show half of the
   next card, reusing the menus' half-row hint. (Withdrawn 2026-12-11: whole cards only, see the end.)
5. **Rows and grids can't share a card size on phones** (B.2 item 2), because of 4. Rows 136, grids 108 at 390 wide.
6. **Some information shows only on focus**: secondary button labels, tab labels, a season's episode count, full
   captions, settings descriptions. The spec should say what a surface without focus shows instead.
7. **Smallest control** (§2.2): tab and pill (14u) are 30 px, under a touch target. Drawn size stays; the touch area
   grows to 44 px. Controls drawn 30 px wide sit 14 px apart so the areas don't overlap.
8. **The resolver is TV-shaped**: `pages:` geometry is computed for every platform. Split page geometry per surface.

## Foundation (`ui-tokens.md`)

| Rule | Mark | Phone |
|---|---|---|
| §2.1 Inputs | variant | Window size, 16 px side margin, safe top and bottom from the browser, touch 44, step 1 |
| §2.2 u | variant | Touch target ÷ 20 |
| §2.2 Gaps, text, corners, buttons, aspects | shared | 13 px body is one step under the Silo phone apps (14); sizes should follow the browser's text size |
| §2.2 Focus ring | variant | Only with a keyboard. A finger gets a pressed state (below) |
| §2.2 Pills, tabs, 14u | variant | Same look, 44 px touch area |
| §2.2 Fonts, colours, text shadow, ratings | shared | Too narrow a ratings line: the second score is left out whole, so one of each thing stays (owner 2026-12-11) |
| §2.2 Accent: source and derived colours | shared | Xbox high contrast becomes the browser's forced colours |
| §2.2 Accent gradient | shared | |
| §2.3.1 Content edge | variant | = safe edge (no focus reach) |
| §2.3.2 Card count and width | shared for grids | Gives 3 across from 360 to 430 px wide, 2 at 320. Rows: variant, see gap 4 |
| §2.3.3 First-row line | variant | Safe bottom − pills − M − half an episode picture. Detail only |
| §2.3.4 Edge fade | variant | Top and bottom only, under the header and above the menu. Rows end at the screen edge |
| §2.3.5 Card badges | shared | At 108 px wide the text is under 6 px. Same as the web app, but hard to read |
| §2.3.6 Rounding | shared | Step 1 px |
| §2.3.7 Rows own their geometry | TV | The browser scrolls; positions still come from the formula |

## Pages (`ui-pages.md`)

| Rule | Mark | Phone |
|---|---|---|
| B.1 Info box bands and order | variant | Logo, facts, Play, actions, synopsis, details, then the first row |
| B.1 Backdrop | variant | Full width, top of the screen to the facts line; fades down instead of sideways |
| B.1 Home hero | variant | Owner 2026-12-10: follows the server. The first non-empty `featured` home section (not a collections row) is the hero (B) and leaves the rows; with none, no hero (A). Silo's web app does the same; its phone apps show that section as a row. Sections marked web-only never reach phone clients. It moves to the next title every 8 s (the website's time), can be swiped, and a tap opens the title. It waits while touched, scrolled away or covered, and doesn't move by itself with reduced motion |
| B.1 One caption line per card | shared | |
| B.1 Resume progress inside Play | shared | Play is full width |
| B.1 Action row | variant | Four circles, label always under each. Wraps to two lines (Greek 128 px in 89 px); may shrink to 80 % as on iOS |
| B.1 Details line, ratings, row counts | shared | |
| B.2.1 Page header | variant | Title on its own line, pills below, so no language collides |
| B.2.2 Grid pages | variant | Three columns, free scrolling, header stays. No resting lines |
| B.2.2 Collection shelves | variant | Headings above each shelf (there is no focused card to name it) |
| B.2.3 A–Z column | variant | Same column, from the A–Z pill; slide a finger along it. Letters share the height |
| B.2.4 Empty states | shared | |
| B.2.5 Search, B.2.6 Calendar, B.2.7 Person | variant | Not in phase 1 |
| B.2.8 Settings | variant | One column, then a sub-page; descriptions under rows. Not in phase 1 |
| B.2.9 Sign-in | variant | Password first. The phone is the device that usually approves codes. |
| B.2.10 Profiles | variant | Two pictures across, page scrolls; PIN keypad fits as is |

## Components and structure (`ui-components.md`, `ui-architecture.md`)

| Rule | Mark | Phone |
|---|---|---|
| B.3 Dialogs | variant | Full content width |
| B.3 Menus, card menu | variant | Sheet from the bottom; press and hold a card |
| B.4 Wide card art, card loading, skeletons, mark, app start | shared | Mark and wordmark say Mobale |
| B.4 Caption scroll | TV | Captions end in "…" |
| B.4 Pills, season tabs | shared | No cursor and no expanding count; the progress shade stays |
| B.4 Top bar | variant | Bottom menu with labels: Home, Libraries, For You, Calendar. Search and profile at the top. Longest label 72 px; 80 px available at 320 |
| B.4 Back bar | variant | Back at the top left, where phones have it; the title joins it once scrolled |
| B.4 Icons | shared | |
| B.4 Profile menu, sign-out dialog | variant | As menus and dialogs above |
| B.5 Playback memory | TV | |
| B.7 Root and pushed pages | shared | |

## Behaviour (`behavior-spec.md`)

| Rule | Mark | Phone |
|---|---|---|
| IN-1–IN-7 | variant | Tap, press and hold, scroll, swipe back. Keyboard still reaches everything |
| FR-1–FR-8, FR-10, FR-12 | TV | Focus rules; a keyboard gets the browser's own order |
| FR-9 Input during a page change is dropped | shared | |
| FR-11 Late content never takes focus | variant | Late rows never move what is on screen |
| TB-1, TB-6 | shared | Tapping the current tab scrolls to the top |
| TB-2–TB-5, TB-7–TB-9 | TV | |
| BK-1.1–1.4, BK-2 | shared | The browser's Back does it |
| BK-1.5 "Leave Bale?" | TV | A web app can't hold the phone's Back |
| BK-3–BK-5 | variant | Plain Back |
| PM-Home-1, -2 | TV | |
| PM-Home-3 Explore all | variant | A › on the row's heading as well as the last card |
| PM-Movie-1 order, PM-Series-2, -5, -6 | shared | A tap on a season selects it at once |
| PM-Movie-2 Synopsis opens the reader | shared | By tapping |
| PM-Series-3, -4 One continuous episode row | shared | Owner 2026-12-10: confirmed on phones (render A), over a list |
| PM-Detail-Scroll, PM-Series-7, PM-Detail-Actions | TV | |
| PM-Cal, PM-Search, PM-Settings | variant | Not in phase 1 |
| PM-Grid-1–3 | TV | A–Z applies when the finger lifts |
| RT-1–RT-6 Returns | shared | Remember the scroll position and the card, per page |
| RT-7 | variant | No ring; appears in place |
| SC-1–SC-3 | TV | |
| OV-1–OV-3 | shared | Also close by tapping outside or pulling down |
| ST-1–ST-5 | shared | Without the focus parts |
| PL-* | TV | No playback |
| TM-1, TM-5, TM-6, TM-15 | shared | TM-1 times the pressed state |
| TM-16 Grid prefetch | variant | One screen ahead |
| Other TM | TV | |
| §16 Platform tiers | variant | Add a phone row once measured |

## Pressed and selected

Pressed: white 14 % over a card (the spec's selected-tab fill), the next firmer fill on a pill or circle, the progress
tint on the white button. Nothing grows or moves. Selected: as Bale (firmer pill, accent bar, check). The white ring
appears only for a keyboard.

Owner 2026-12-10: phase 1 shows the Play button, though nothing plays yet.

## Signing in and reaching the server (silo-server 57a91105d, read only)

- **Cross-origin calls: allowed.** Every `/api/v2` answer carries `Access-Control-Allow-Origin: *` and preflights are
  answered (`internal/apiv2/cors.go`). Tokens go in the `Authorization` header; no cookies. Artwork links are signed
  and need no header. The exceptions are first-time setup and network sign-in.
  Needs a server build from 2026-12-02 or later (silo-server 20cdf41f8); older ones refuse preflights.
- **Catch: HTTPS.** Installing a PWA needs HTTPS, and an HTTPS page can't call a plain `http://` server.
- **Password:** `POST /auth/login` returns tokens (8 hours, refreshed for 30 days by default). Simplest.
- **Code:** `POST /auth/device/start`, then approve at the server's `/activate`. Also covers accounts that sign in
  through a provider, whose own redirect can't return to another origin.
- Tokens in a web page are readable by any script on it, so Mobale loads no third-party scripts.
- The accent is the server's `accent_color` from its public branding (`/api/v2/theme/branding`), else the spec's
  default, kept per server so nothing changes colour after launch. Its colours (text, mark, backdrop glow) come from
  the spec's rules in `src/lib/accent.ts`, a port of the spec's `accent_set` that `tests/accent.test.ts` compares with
  it. Not built yet: the spec's per-profile override (Bale's Settings → Accent colour); Mobale has no Settings page.
- The public copy (mobale.pages.dev, owner 2026-12-11) signs in to any server the person types, straight from the phone;
  passwords never pass through Cloudflare. Its relay (`functions/api`) serves only "Try the demo". Being https, it
  reaches only servers with an https address, and the error says so.

## Playback (2026-12-11)

- The owner approved the player mockup (`demo/player.html`); `src/pages/Player.svelte` follows it.
- Episode codes as in Bale: `S02E04`.
- The video goes straight from the Silo server to the phone. On the public demo the relay answers stream links with a
  redirect, so nothing but the API passes through it.
- A 4K video the server has to convert is asked for at 1080p: a phone's screen shows no more, and 4K took the demo
  server three times as long to start.
- Firefox for Android is never sent a progressive stream, always HLS: it crackles on the delay Silo puts at the start
  of the audio (silo-server issue 2441). To be undone once Silo or Firefox fixes it.
- Subtitle links, unlike stream links, carry no pass: they are fetched with the `Authorization` header (protocol v3 §4.2).
- Seek previews' links are signed, so they are used exactly as given.
- Firefox for Android turns a full screen page itself whenever play or pause changes (`MediaSessionFullscreenFeature`),
  from the page's second video on: by its first video's shape as full screen starts, or the way the phone is held when
  that isn't known yet. So Mobale keeps a hidden wide video first on the page (`public/wide.webm`), and says "playing"
  through reloads and while an upright picture is paused. Checked in Firefox 162 on an Android 14 emulator.
- Whenever the loading line shows (after a slide on the seek bar, a skip, a track or quality change, or a stall), the
  controls hide at once and only the loading line stays (owner 2026-12-11). A tap brings them back meanwhile; a paused
  picture gets them back once it has loaded.
- Playback menus have Back fixed at the bottom instead of a close button; from a menu's own page it goes up one (owner
  2026-12-11).
- Firefox for Android plays original files through Media Source (`src/lib/pieces.ts`, step 1 of
  docs/plan-local-repackaging.md): Mediabunny reads the file in ranges and rewrites it into MP4 pieces without converting
  anything. So Matroska plays there as it is, the phone picks the sound track itself (`client_selected_audio_track_v1`),
  and nothing crackles. A file it can't feed fails over to the server's own version, as any failure does.
- Dolby (AC-3, E-AC-3, TrueHD) and DTS sound is decoded on the phone into FLAC inside the pieces (step 2), so those
  films play as original files too, without server conversion.

## Unfolded phones and other wide screens (owner 2026-12-11: option A)

- From 600 px wide (Silo's app switches there too), pages use Bale's TV layout: text in the left half of the content
  width, Play at its own width with the other buttons beside it, the picture across the whole top.
- The tabs keep a phone's width, centred. Home's first row starts a tab bar higher, so the tabs don't cover it.
- Rows and grids needed nothing: the spec's fit formulas already fill any width.
- Not built: the half-folded player (picture above the crease, controls below), until a phone shows Safari reports it.

## Turning the player (owner 2026-12-10)

- Android: a video starts sideways, then turns when the phone is turned, read from its motion sensor, so auto-rotate
  may be off. The Turn button's choice stands until the phone is turned again.
- "Turn your phone sideways" shows for 4 s when the picture is sideways but the phone is held upright (drawn upright
  for that hold), and on iPhones, where a page can't turn the screen, when a video starts upright. Playback menu >
  Auto-rotate (on iPhones: Turn reminder) switches off both this and the turning (owner 2026-12-11).

## Accent gradient (ui-tokens.md, owner 2026-12-10)

Built on sign-in, Who's watching, Libraries, sections, the unfinished pages, and Home when the server has no hero.
Pages with a header fade their content out with a mask, so the gradient shows through. Mobale doesn't read the server's
accent yet, so it uses the default one.

## Search (owner 2026-12-11)

- A pushed page: back, the search field and All / Movies / Series stay put; people, then titles, scroll under them.
- People are as wide as the posters below and share their columns, so both edges line up (the owner's symmetry rule).
  The row moves in whole slots, with no half card.
- As in Silo's app: it searches 0.3 s after typing stops, "No matches" waits until both answers are in, and scrolling puts the
  keyboard away. People are only asked for where the server limits them to what the viewer may see.
- A server on plain Postgres search matches whole title words only ("linc" doesn't find "Lincoln"); that is the server's doing.
- A person's page (`mockups/person.png`) opens from Search and from a title's cast. Photo and name share the poster columns;
  without a biography the lines below move up. If the server lacks their details it is asked once to look them up, as in Silo's app.

## For You (owner 2026-12-11)

- Recommended, Watchlist and Favorites are three pills that stay put. Recommended is the server's Discover rows.
- The server's own "For You" row is headed "Top Picks", so the page's name isn't on it twice.
- With nothing to suggest, Recommended says so. Silo's app falls back to the watchlist; here that is a tap away anyway.

## Rows and the upright phone (owner 2026-12-11)

- Home's hero ends where its first row, whole, rests on the bottom line (kept, owner 2026-12-11; before, the hero filled the screen).
- Rows show whole cards only, in the grids' slots: three posters or people, two wide cards (`spec/phone.yaml`, `row_fit`).
  This replaces the half card at the screen's edge (gap 4).
- Menus are for an upright phone: held there where Mobale is installed on Android, and elsewhere a lying phone gets
  "Turn your phone upright". Tablets and unfolded phones (600 px or more on their short side) turn freely.
- A swipe up or down acts like a key press: pages of rows move one row and stop with its bottom on one line,
  an L above the tabs (the spec's `content_bottom`), or above the screen's end where there are none. Grids stop on
  whole rows too, but a hard flick may pass several. Touch only; a mouse wheel scrolls freely.

## Calendar (owner 2026-12-11)

- A Monday–Sunday week on one page, as Silo's phone app; Bale's day view would leave most phone pages nearly empty.
- Posters in the grid's columns (calendar entries carry no wide art), each with its episode code and time.
- The strip's days swipe by the week; the month opens a picker with Today, whose month and year each
  open a grid to choose from (Bale's months and years levels); tapping the tab again returns to today.
- A swipe goes to the next day with something on (or that day's next row), and the strip's mark with it (owner
  2026-12-11). The day rests under the header; the last ones, which can't get that far, share out the end of the page.
  A day tapped in the strip is a stop too, so an empty one can be rested on.

## Score boxes (owner 2026-12-11)

- Every score of a source gets the same box, as wide as its longest score (Bale's rule: 4.4, 100 or 100%), with the
  score in the middle. A perfect score shows as "10".
- The colours stand for the source. Its name shows, as the spec says, only for a source without colours or when both
  scores share theirs (Rotten Tomatoes: RT for critics, RTA for the audience); those boxes fit their text.
- The line keeps one of everything; a second score shows only if all of it fits. Last resort: the genre is cut short.
- The scores are in Inter, as on the Xbox.
