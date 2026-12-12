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
    }


def num(v):
    return str(int(v)) if float(v).is_integer() else repr(float(v))


def render():
    v = values()
    head = "Written by tools/css_tokens.py from the spec (docs/ui/ui-tokens.yaml + spec/phone.yaml). Don't edit; run it again."
    css = [f"/* {head} */", ":root {"]
    css += [f"  --{k}: {num(x)}px; /* {why} */" for k, (x, why) in v.items()]
    css.append("}")
    camel = lambda k: k.split("-")[0] + "".join(w.title() for w in k.split("-")[1:])  # noqa: E731
    ts = [f"// {head}", "export const T = {"]
    ts += [f"  /** {why} */\n  {camel(k)}: {num(x)}," for k, (x, why) in v.items()]
    ts.append("} as const;")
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
