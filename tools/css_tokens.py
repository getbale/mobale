# /// script
# requires-python = ">=3.12"
# dependencies = ["pyyaml"]
# ///
"""Writes the phone's fixed sizes from the spec (tools/phone_tokens.py) for the app to use instead of typed-in numbers:
src/tokens.css (CSS variables) and src/lib/tokens.ts. They don't depend on the screen's size; what does is in
src/lib/layout.ts, checked against the spec by tests/layout.test.ts.

    uv run tools/css_tokens.py           # writes both files
    uv run tools/css_tokens.py --check   # fails if either differs from the spec (tests/tokens.test.ts runs it)
"""
import functools
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import phone_tokens  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def values():
    t = phone_tokens.resolve()
    p, pl = t["phone"], t["phone"]["player"]
    text = t["text"]
    # name: (value, what it is in the spec)
    return {
        "S": (t["gap"]["S"], "gap.S"),
        "M": (t["gap"]["M"], "gap.M"),
        "L": (t["gap"]["L"], "gap.L"),
        "G": (t["platform"]["safe"][0], "safe_side: the page margin"),
        "touch": (t["platform"]["touch"], "touch: the smallest touch target, and button_height"),
        "touch-gap": (p["touch_gap"], "phone.touch_gap"),
        "slop": (p["control_slop"], "phone.control_slop: how far a small control's touch area reaches past it"),
        "pill": (t["pill_height"], "pill_height (= tab_height)"),
        "pill-r": (t["pill_radius"], "pill_radius"),
        "button-r": (t["button_radius"], "button_radius"),
        "r-card": (t["radius"]["card"], "radius.card"),
        "r-poster": (t["radius"]["poster"], "radius.poster"),
        "r-panel": (t["radius"]["panel"], "radius.panel (= radius.dialog)"),
        "caption": (text["caption"]["size"], "text.caption.size"),
        "body": (text["body"]["size"], "text.body.size"),
        "body-line": (text["body"]["line"], "text.body.line (= text.caption.line)"),
        "heading": (text["heading"]["size"], "text.heading.size"),
        "heading-line": (text["heading"]["line"], "text.heading.line"),
        "title": (text["page_title"]["size"], "text.page_title.size"),
        "title-line": (text["page_title"]["line"], "text.page_title.line"),
        "dialog-title": (text["dialog_title"]["size"], "text.dialog_title.size"),
        "dialog-title-line": (text["dialog_title"]["line"], "text.dialog_title.line"),
        "icon": (t["top_bar_icon_size"], "top_bar_icon_size"),
        "tab-bar": (p["tabs"]["height"], "phone.tabs.height: the tab bar, without the bottom inset"),
        "logo-max": (t["logo_slot_max_height"], "logo_slot_max_height"),
        "focus-line": (t["focus"]["line"], "focus.line"),
        "focus-offset": (t["focus"]["offset"], "focus.offset"),
        "card-poster": (t["card_minimum"]["poster"], "card_minimum.poster: a poster card's narrowest width"),
        "card-wide": (t["card_minimum"]["wide"], "card_minimum.wide: a wide card's narrowest width"),
        "play": (pl["middle"]["play"], "phone.player.middle.play"),
        "mid-gap": (pl["middle"]["gap"], "phone.player.middle.gap"),
        "track": (pl["seek"]["track"], "phone.player.seek.track"),
        "knob": (pl["seek"]["knob"], "phone.player.seek.knob"),
        "chapter-cut": (pl["seek"]["chapter_cut"], "phone.player.seek.chapter_cut: the gap in the track at each chapter start"),
        "chapter-pic": (pl["panel"]["chapter_picture"], "phone.player.panel.chapter_picture"),
        "fade-side": (pl["panel"]["fade_sideways"], "phone.player.panel.fade_sideways: the menu's shade fading in"),
        "fade-up": (pl["panel"]["fade_upright"], "phone.player.panel.fade_upright"),
        "shade": (f"rgba(0,0,0,{num(pl['panel']['shade_alpha'])})", "phone.player.panel.shade_alpha: the menus' shade"),
        "progress": (t["card_progress_height"], "card_progress_height: a card's progress bar"),
        "u": (t["u"], "u: the unit"),
        "progress-r": (t["u"], "u: the progress bar's corners (as the spec's renders)"),
        "art-shadow": (shadow(t), "artwork_text_shadow: text and icons drawn straight on artwork or video"),
        "title-rest": (rgba(t, "card_title_rest"), "colors.card_title_rest: a card's title, and a count beside a heading"),
        "progress-track": (rgba(t, "card_progress_track"), "colors.card_progress_track: the part of a card's progress bar not yet watched"),
        "watch-mark": (t["watch_badge_size"], "watch_badge_size: the green mark on a watched card"),
        "hairline": (rgba(t, "hairline"), "colors.hairline: between rows that share one surface; one device pixel wide (--hairline-scale)"),
    }


def shadow(t):
    s, c = t["artwork_text_shadow"], t["colors"]["artwork_text_shadow"]
    r, g, b = (int(c["color"][i:i + 2], 16) for i in (1, 3, 5))
    return f"0 {num(s['offset_y'])}px {num(s['blur'])}px rgba({r},{g},{b},{num(c['alpha'])})"


def rgba(t, name):
    c = t["colors"][name]
    r, g, b = (int(c["color"][i:i + 2], 16) for i in (1, 3, 5))
    return f"rgba({r},{g},{b},{num(c['alpha'])})"


def accent():
    """The spec's accent rules (ui-tokens.md "Accent"), with the surfaces resolved, for src/lib/accent.ts."""
    t = phone_tokens.resolve()
    a, c = t["accent"], t["colors"]
    at = lambda path: functools.reduce(lambda tree, key: tree[key], path.split("."), c).lower()  # noqa: E731
    rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]  # noqa: E731
    mix = lambda x, y, k: "#" + "".join(f"{max(0, min(255, round(p + (q - p) * k))):02x}" for p, q in zip(rgb(x), rgb(y)))  # noqa: E731
    white = at("text.primary")
    return {
        "default": a["default"].lower(),
        "surfaces": [at(s) for s in a["surfaces"]],
        "tinted": a["include_tinted_surfaces"],
        "toward": a["lighten_toward"].lower(),
        "steps": a["mix_steps"],
        "contrast": a["contrast"],
        "tint": a["tint_alpha"],
        "ink": {k: v.lower() for k, v in a["ink"].items()},
        # Accent text also sits in pills: white 10 % and 20 % over the page and the panel.
        "pills": [mix(at(s), white, k) for s in ("page_background", "surface.panel")
                  for k in (c["fill"]["pill"]["alpha"], c["pill"]["selected_alpha"])],
        "backdrop": {"maxSaturation": a["backdrop"]["max_saturation"], "minValue": a["backdrop"]["min_value"],
                     "maxValue": a["backdrop"]["max_value"], "toward": at(a["backdrop"]["mix_toward"]),
                     "text": a["backdrop"]["text"].lower()},
    }


def num(v):
    return str(int(v)) if float(v).is_integer() else repr(float(v))


def render():
    v = values()
    head = "Written by tools/css_tokens.py from the spec (docs/ui/ui-tokens.yaml + spec/phone.yaml). Don't edit; run it again."
    css = [f"/* {head} */", ":root {"]
    css += [f"  --{k}: {x if isinstance(x, str) else num(x) + 'px'}; /* {why} */" for k, (x, why) in v.items()]
    css.append("}")
    camel = lambda k: k.split("-")[0] + "".join(w.title() for w in k.split("-")[1:])  # noqa: E731
    ts = [f"// {head}", "export const T = {"]
    ts += [f"  /** {why} */\n  {camel(k)}: {json.dumps(x) if isinstance(x, str) else num(x)}," for k, (x, why) in v.items()]
    ts.append("} as const;")
    ts.append("/** The spec's accent rules (ui-tokens.md \"Accent\"); src/lib/accent.ts derives the colours from them. */")
    ts.append("export const ACCENT = " + json.dumps(accent(), indent=2) + " as const;")
    return {ROOT / "src" / "tokens.css": "\n".join(css) + "\n", ROOT / "src" / "lib" / "tokens.ts": "\n".join(ts) + "\n"}


if __name__ == "__main__":
    out = render()
    if "--check" in sys.argv:
        stale = [str(f.relative_to(ROOT)) for f, text in out.items() if not f.exists() or f.read_text() != text]
        if stale:
            sys.exit("Out of date with the spec: " + ", ".join(stale) + ". Run: uv run tools/css_tokens.py")
    else:
        for f, text in out.items():
            f.write_text(text)
