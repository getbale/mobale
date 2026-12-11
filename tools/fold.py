# /// script
# requires-python = ">=3.12"
# dependencies = ["pyyaml"]
# ///
"""Draw Mobale on an unfolded phone, with the parts of tools/mockups.py.   uv run tools/fold.py OUTDIR

iPhone Duo: 951 x 669 unfolded (669 x 951 turned), 466 x 678 folded, as reported by Xcode's simulator; Apple lists
pixels only. The safe areas are guesses.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from mockups import E, SYN, TITLES, UI, Phone, art, icon, season_pills

SHADOW = "text-shadow:0 1px 3px rgba(0,0,0,.25),0 0 1px rgba(0,0,0,.18);"
ONE = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
TWO = "display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;"


class Fold(Phone):
    def __init__(self, w=951, h=669):
        super().__init__(w=w, h=h, top=24, bottom=24)
        # Bale's TV page gives the text half the content width. Unfolded, that half is as wide as a whole phone.
        self.half = self.cw // 2

    def tabs(self, sel=0, wide=False):
        if wide:
            return super().tabs(sel)
        inner = Phone(w=390, h=self.H, top=24, bottom=24)
        Phone.tabs(inner, sel)
        fade = self.p["tabs"]["top"] - self.G
        self.o.append(f"<div style='position:absolute;left:0;right:0;top:{fade}px;bottom:0;background:linear-gradient(transparent,{self.bg} {self.G}px)'></div>"
                      f"<div style='position:absolute;left:{(self.W - 390) // 2}px;top:0;width:390px;height:{self.H}px'>{''.join(inner.o)}</div>")

    def picture(self, seed, bottom):
        self.o.append(f"<div style='position:absolute;left:0;top:0;width:{self.W}px;height:{bottom}px;overflow:hidden'>{art(seed, 720, 560)}<div style='position:absolute;inset:0;background:"
                      f"linear-gradient(rgba(12,13,16,.35),transparent {self.p['content_top']}px,transparent 62%,rgba(12,13,16,.85) 90%,{self.bg}),linear-gradient(to right,rgba(12,13,16,.8),rgba(12,13,16,.45) 40%,transparent 75%)'></div></div>")

    def text(self, y, w, body, style=""):
        self.a(self.L, y, w, None, self.font("body") + style, body)

    def hero(self, title, seed, facts, play=None):
        """Bale's TV hero: text in the left half, the picture across the whole top."""
        d = self.p["detail"]
        act = d["synopsis_top"] - self.M - 44
        meta = (act - self.M if play else d["synopsis_top"] - self.S) - 17
        self.picture(seed, d["details_top"] - self.S)
        self.a(self.L, meta - self.M - 88, self.half, 88, f"display:flex;align-items:flex-end;font-weight:900;font-size:40px;line-height:40px;letter-spacing:-.04em;{SHADOW}", E(title))
        self.text(meta, self.half, " &nbsp;·&nbsp; ".join(facts) + " &nbsp;" + self.rating("imdb", "7.6"), f"color:#d6d6d6;{ONE}{SHADOW}")
        if play:
            rounds = "".join(f"<div style='width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.12);display:grid;place-items:center'>{icon(g, 17)}</div>" for g in ("heart", "plus", "eye", "ellipsis"))
            self.a(self.L, act, None, None, f"display:flex;gap:{self.S}px;", self.button(*play) + rounds)
        self.text(d["synopsis_top"], self.half, E(SYN), TWO + SHADOW)
        self.text(d["details_top"], self.half, "Mira Okafor · English 5.1 · Subtitles off · HD", f"color:#8a8e96;{ONE}")


def home(wide=False, w=951, h=669):
    f = Fold(w, h)
    d = f.p["detail"]
    if wide:
        drop = d["synopsis_top"] - d["play_top"]
        f.o.append(f"<div style='position:absolute;left:0;top:0;width:{w}px;height:{d['logo_bottom'] + drop + 17}px;overflow:hidden'>{art(3, 720, 560)}<div style='position:absolute;inset:0;background:linear-gradient(rgba(12,13,16,.35),transparent 76px,transparent 75%,{f.bg})'></div></div>")
        f.a(f.L, d["logo_bottom"] + drop - 88, f.cw, 88, "display:flex;align-items:flex-end;font-weight:900;font-size:40px;line-height:40px;letter-spacing:-.04em;", "Slow Comet")
        f.text(d["meta_top"] + drop, f.cw, "2024 &nbsp;·&nbsp; 1 h 48 min &nbsp;·&nbsp; PG &nbsp;" + f.rating("imdb", "7.6"), "color:#d6d6d6;")
        f.text(d["synopsis_top"], f.cw, E(SYN), TWO)
        f.text(d["details_top"], f.cw, "Adventure · Drama", "color:#8a8e96;")
    else:
        # Home has the tabs at the bottom, so its first row starts that much higher than a title page's.
        up = f.p["tabs"]["height"]
        f.p["line"] -= up
        for k in ("synopsis_top", "details_top"):
            d[k] -= up
        f.hero("Slow Comet", 3, ["2024", "1 h 48 min", "PG"])
    f.o.append(f"<div style='position:absolute;left:0;right:0;top:{f.p['line'] - 14}px;display:flex;gap:6px;justify-content:center'>" + "".join(f"<i style='width:{22 if i == 0 else 6}px;height:6px;border-radius:3px;background:rgba(255,255,255,{1 if i == 0 else .3})'></i>" for i in range(6)) + "</div>")
    f.row(f.p["line"] + 9, "wide", "Continue Watching", [3, 6, 8], ["Slow Comet", "Juniper Station", "Winter Ferry"], ["54m left", "S02E04 · 21m left", "32m left"], [.46, .6, .3])
    f.header()
    f.tabs(0, wide)
    return f


def detail(kind, w=951, h=669):
    f = Fold(w, h)
    y = f.p["line"]
    if kind == "now":
        f.detail("Juniper Station", 6, ["2022", "4 Seasons", "TV-14", "Drama"], SYN, "Mira Okafor · English 5.1 · Subtitles off · HD", "Resume S02E04", prog=.6, sub="21m left")
    elif kind == "bale":
        h_ = f.button("Resume S02E04", "play", prog=.6, sub="21m left")
        f.button, keep = (lambda *a, **k: h_), f.button
        f.hero("Juniper Station", 6, ["2022", "4 Seasons", "TV-14"], ("x",))
        f.button = keep
    else:  # Silo's Android app when unfolded: 88 down, poster a quarter wide (200-224), 32 at the sides, text centred
        x, pw = (48 if w >= 840 else 32), min(224, max(200, w // 4))
        ph, tx, tw = pw * 3 // 2, x + pw + 28, w - 2 * x - pw - 28
        f.o.append(f"<div style='position:absolute;left:0;top:0;width:{w}px;height:{88 + ph}px;overflow:hidden'>{art(6, 720, 560)}<div style='position:absolute;inset:0;background:linear-gradient(rgba(12,13,16,.35),rgba(12,13,16,.45) 50%,#14202a)'></div></div>")
        f.o.append(f"<div style='position:absolute;left:0;right:0;top:{88 + ph}px;bottom:0;background:#14202a'></div>")
        f.a(x, 88, pw, ph, "border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.16);", art(6, pw, ph, "Juniper Station"))
        f.a(tx, 88 + 30, tw, None, f"text-align:center;font-weight:900;font-size:40px;line-height:40px;letter-spacing:-.04em;{SHADOW}", "Juniper Station")
        f.a(tx, 88 + 88, tw, None, f.font("body") + "text-align:center;color:#d6d6d6;", "2022 &nbsp;·&nbsp; 4 Seasons &nbsp;·&nbsp; TV-14 &nbsp;" + f.rating("imdb", "7.6"))
        f.a(tx, 88 + ph - 44 - 17 - 69, tw, None, "", f.button("Resume S02E04", "play", tw, prog=.6, sub="21m left"))
        keepL, keepC, f.L, f.cw = f.L, f.cw, tx, tw
        f.actions(88 + ph - 69)
        f.L, f.cw = keepL, keepC
        f.a(x + 40, 88 + ph + 24, w - 2 * x - 80, None, f.font("body") + "text-align:center;" + TWO, E(SYN))
        f.a(x, 88 + ph + 24 + 34 + 8, w - 2 * x, None, f.font("body") + "text-align:center;color:#8a8e96;", "Starring Mira Okafor · Jon Sandvik")
        y = 88 + ph + 24 + 34 + 8 + 17 + 26
    season_pills(f, y)
    y = f.row(y + 30 + 17, "wide", None, [4, 5, 7], ["4 All Hands", "5 Thin Ice", "6 Slack Tide"], ["21m left", "48 min", "51 min"], [.6, None, None])
    if kind == "silo":
        f.row(y, "cast", "Cast &amp; Crew".replace("&amp;", "&"), [11, 12, 13, 14, 15], ["Mira Okafor", "Jon Sandvik", "Lena Ruiz", "Tomas Beck", "Ida Moreau"], ["Ines", "Tomas", "Harbor master", "The clerk", "Nell"])
    f.backbar()
    return f


def library():
    f = Fold()
    top, slots = f.p["content_top"], f.t["slots"]["poster"]
    py = top + f.x["page_title"]["line"] + f.M
    gy = py + 30 + f.G
    for i in range(24):
        r, c = divmod(i, slots["count"])
        k = sorted(range(16), key=lambda j: TITLES[j].removeprefix("The ").removeprefix("A "))[i % 16]
        f.card(slots["left_positions"][c], gy + r * (f.p["grid_art"] + f.S + 17 + f.p["grid_row_gap"]), slots["width"], f.p["grid_art"], "poster", k, TITLES[k], badge=["4K", "1080P"][i % 2])
    f.header()
    f.a(f.L, top, f.cw, None, f"display:flex;align-items:baseline;gap:{f.S}px;", f"<div style='{f.font('page_title', 700)}'>Movies</div><div style='align-self:center'>{icon('chevron-down', 17)}</div><div style='{f.font('body')}color:#8a8e96'>214 titles</div>")
    f.pills(py, [f.pill("Sort · Title", chevron=True), f.pill("Filter", chevron=True), f.pill("A–Z")])
    f.tabs(1)
    return f


def player(w=669, h=951):
    """Half folded, standing on a table: the picture above the crease, the controls below (Silo's Android app)."""
    f = Fold(w, h)
    m = h // 2
    f.o.append(f"<div style='position:absolute;left:0;top:0;width:{w}px;height:{m}px;background:#000'><div style='position:absolute;width:{w}px;height:{w * 9 // 16}px;top:{m - w * 9 // 16 - 20}px'>{art(9, 640, 360)}</div></div>")
    f.o.append(f"<div style='position:absolute;left:0;right:0;top:{m}px;bottom:0;background:#000'></div><div style='position:absolute;left:0;right:0;top:{m - 8}px;height:16px;background:linear-gradient(transparent,rgba(255,255,255,.10),transparent)'></div>")
    f.a(f.L, m + 26, f.cw, 44, "display:flex;align-items:center;gap:14px;", f"{f.circle('chevron-left')}<div style='flex:1'><div style='font-size:11px;letter-spacing:.2em;color:#c8ccd2'>JUNIPER STATION · S02E04</div><div style='{f.font('heading', 600)}'>All Hands</div></div>")
    cw = "<path d='M21 12a9 9 0 1 1-9-9c2.5 0 4.9 1 6.7 2.7L21 8'/><path d='M21 3v5h-5'/>"
    skip = lambda n, flip: f"<div style='position:relative;width:44px;height:44px;border-radius:50%;background:#2a2c31;display:grid;place-items:center'><svg width=30 height=30 viewBox='0 0 24 24' fill=none stroke=#fff stroke-width=2 style='{'transform:scaleX(-1)' if flip else ''}'>{cw}</svg><b style='position:absolute;font-size:8px'>{n}</b></div>"
    f.a(0, m + 150, w, 66, "display:flex;gap:52px;align-items:center;justify-content:center;", skip(10, True) + "<div style='width:66px;height:66px;border-radius:50%;background:#fff;display:grid;place-items:center'><svg width=26 height=26 viewBox='0 0 24 24' fill=#111><rect x=6 y=4 width=4 height=16 rx=1 /><rect x=14 y=4 width=4 height=16 rx=1 /></svg></div>" + skip(30, False))
    f.a(f.L, h - 135, f.cw, None, f.font("body") + "display:flex;justify-content:space-between;color:#d6d6d6;", "<span>26:51</span><span style='color:#8a8e96'>-21:09</span>")
    f.a(f.L, h - 106, f.cw, 4, "border-radius:2px;background:rgba(255,255,255,.2);", f"<div style='width:56%;height:4px;border-radius:2px;background:{f.accent}'></div><div style='position:absolute;left:56%;top:-4.5px;width:13px;height:13px;margin-left:-6px;border-radius:50%;background:#fff'></div>")
    f.pills(h - 79, [f.pill("Audio & subtitles", sel=True), f.pill("Quality", sel=True)])
    f.a(f.R - 30, h - 79, None, None, "", f.circle("ellipsis"))
    return f


SHEETS = {
    "fold-home": lambda: [("Now: stretched", home(True)), ("Proposed: Bale's TV layout", home())],
    "fold-detail": lambda: [("Now: stretched", detail("now")), ("A: Bale's TV layout (recommended)", detail("bale")), ("B: like Silo's own app", detail("silo"))],
    "fold-more": lambda: [("Turned tall", detail("bale", 669, 951)), ("Half folded, standing on a table", player()), ("Folded", detail("now", 466, 678))],
}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    fonts = (UI / "fonts").as_uri()
    for name, make in SHEETS.items():
        cells = make()
        stack = cells[0][1].W > cells[0][1].H
        w = cells[0][1].W + 60 if stack else sum(f.W for _, f in cells) + 30 * (len(cells) + 1)
        h = sum(f.H + 74 for _, f in cells) + 20 if stack else max(f.H for _, f in cells) + 80
        body = "".join(f"<div style='flex:none'><div class=cap>{E(c)}</div><div style='position:relative;width:{f.W}px;height:{f.H}px;border-radius:28px;overflow:hidden;background:{f.bg};color:#fff'>{''.join(f.o)}</div></div>" for c, f in cells)
        (out / f"{name}.html").write_text(f"<!doctype html><meta charset=utf-8><style>@font-face{{font-family:Inter;src:url({fonts}/InterVariable.ttf);font-weight:100 900}}@font-face{{font-family:'Plus Jakarta Sans';src:url({fonts}/PlusJakartaSans.ttf);font-weight:200 800}}"
                                          f"*{{margin:0;padding:0;box-sizing:border-box}}body{{background:#2b2d33;font-family:Inter;display:flex;flex-direction:{'column' if stack else 'row'};gap:30px;padding:20px 30px;align-items:flex-start}}.cap{{color:#fff;font:600 22px Inter;height:44px;text-align:center}}</style>{body}")
        print(name, w, h)
