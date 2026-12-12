# Mobale

A phone web app (PWA) for Silo media servers, and the test of whether Bale's UI spec works away from a TV.
The app's name is **Mobale**, everywhere users see it.

- `docs/ui` is Bale's UI spec (submodule getbale/bale-spec). Read `docs/ui/AGENTS.md` first. Never edit or commit
  inside it: the Bale thread owns it. Send proposed spec changes there.
- Look and layout derive from the spec's tokens and formulas with phone inputs; no hand-picked numbers.
  Fixed sizes come from `src/tokens.css` / `src/lib/tokens.ts` (written by `uv run tools/css_tokens.py`; a test fails
  when they drift from the spec); sizes that follow the screen come from `src/lib/layout.ts`.
- Behaviour follows Silo's official apps.
- Spec and mockups first; the owner approves mockups before they are built.
- Built: browsing (Home, libraries, title pages) and playback. The phone plays what its browser can; the Silo server converts the rest.
- Never commit the owner's real name (set git's user.name in every new repo first), server addresses, account names, media titles, credentials or local paths.
