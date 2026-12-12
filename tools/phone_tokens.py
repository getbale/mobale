# /// script
# requires-python = ">=3.12"
# dependencies = ["pyyaml"]
# ///
"""Bale's spec tokens resolved for a phone: docs/ui/ui-tokens.yaml + spec/phone.yaml.

    uv run tools/phone_tokens.py [W H TOP BOTTOM]     # prints JSON
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
UI = ROOT / "docs" / "ui"
spec_ = importlib.util.spec_from_file_location("ui_tokens", UI / "ui-tokens.py")
ui_tokens = importlib.util.module_from_spec(spec_)
sys.dont_write_bytecode = True
spec_.loader.exec_module(ui_tokens)


class PhoneResolver(ui_tokens.Resolver):
    def __init__(self, platform):
        super().__init__(platform)
        left, right = platform["safe_sides"]
        self.names.update(touch=platform["touch"], safe_bottom_inset=platform["safe_bottom"], safe_left_inset=left,
                          safe_right_inset=right, corner_radius=platform["corner"]["radius"])
        self.calls["row_fit"] = self.row_fit
        self.calls["hypot"] = math.hypot

    def row_fit(self, minimum, gap, least=1):
        """Whole cards across the content width, so a row's two outer edges are the page's margins (owner 2026-12-11)."""
        content = self.names["content_width"]
        count = max(int(least), math.floor((content + gap) / (minimum + gap)))
        width = (content - (count - 1) * gap) / count  # not snapped: rounding left the row up to count-1 px short (owner 2026-12-11)
        return dict(minimum_width=minimum, count=count, width=width, pitch=width + gap)


def resolve(w=None, h=None, top=None, bottom=None, left=None, right=None, touch=None):
    spec = yaml.safe_load((UI / "ui-tokens.yaml").read_text())
    phone = yaml.safe_load((ROOT / "spec" / "phone.yaml").read_text())
    p = phone["platform"]
    p["canvas"] = [w or p["canvas"][0], h or p["canvas"][1]]
    p["safe"] = [p["safe"][0], p["safe"][1] if top is None else top]
    p["safe_bottom"] = p["safe_bottom"] if bottom is None else bottom
    p["safe_sides"] = [p["safe_sides"][0] if left is None else left, p["safe_sides"][1] if right is None else right]
    p["touch"] = touch or p["touch"]
    r = PhoneResolver(p)
    r.names["u"] = r.expression(phone["unit"])
    spec["derived"].update(phone["derived"])
    out = dict(platform=p, u=r.names["u"], W=p["canvas"][0], H=p["canvas"][1], colors=spec["colors"], accent=spec["accent"])
    # Bale's "pages" section is TV page geometry; a phone uses none of it.
    for section, source in (("tokens", spec["tokens"]), ("derived", spec["derived"]), ("phone", {"phone": phone["phone"]})):
        r.mapping(source, r.names, token=section == "tokens")
        out.update({k: r.names[k] for k in source})
    return out


if __name__ == "__main__":
    print(json.dumps(resolve(*map(int, sys.argv[1:7])), indent=1))  # w h top bottom [left right]
