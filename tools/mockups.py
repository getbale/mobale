# /// script
# requires-python = ">=3.12"
# dependencies = ["pyyaml"]
# ///
"""Draw Mobale's phone mockups from the spec's tokens. Writes HTML sheets; titles and art are made up.

    uv run tools/mockups.py OUTDIR
    firefox --headless --window-size=W,H --screenshot out.png file://OUTDIR/home.html   (sizes are printed)
"""
import html
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import phone_tokens

ROOT = Path(__file__).resolve().parent.parent
UI = ROOT / "docs" / "ui"
L10N = json.loads((ROOT / "tools/strings.json").read_text())
RTL = {"ar", "he"}
E = html.escape
TITLES = ["The Copper Tide", "Lamplighter Nine", "Orchard of Glass", "Slow Comet", "Two Rivers Late", "Winter Ferry",
          "Juniper Station", "The Paper Cartographer", "Night Gardeners", "Half a Meridian", "Saltwind", "A Quiet Engine",
          "Ember Road", "Northlight", "The Last Tollkeeper", "Seven Kites"]


def art(seed, w, h, title=None):
    """A made-up picture: sky, sun and hills."""
    r = random.Random(seed)
    hue = (seed * 67 + 200) % 360
    hills = ""
    for k in range(3):
        y = h * (.52 + .15 * k)
        pts = " ".join(f"{w * i / 6:.0f},{y + r.uniform(-.09, .09) * h:.0f}" for i in range(7))
        hills += f"<polygon points='0,{h} {pts} {w},{h}' fill='hsl({hue + 12 * k} 38% {30 - 9 * k}%)'/>"
    name = ""
    if title:
        words = title.upper().split()
        fs = min(w * .135, w * 1.25 / max(map(len, words)))
        name = "".join(f"<text x='{w / 2}' y='{h * .80 + (i - len(words) + 1) * fs * 1.05 + fs}' font-size='{fs:.1f}' font-weight='800' "
                       f"fill='#fff' text-anchor='middle' font-family='Inter'>{E(x)}</text>" for i, x in enumerate(words))
    return (f"<svg viewBox='0 0 {w} {h}' preserveAspectRatio='xMidYMid slice' style='width:100%;height:100%;display:block'>"
            f"<defs><linearGradient id='g{seed}' x2='0' y2='1'><stop stop-color='hsl({hue} 45% 34%)'/><stop offset='1' "
            f"stop-color='hsl({(hue + 50) % 360} 60% 62%)'/></linearGradient></defs><rect width='{w}' height='{h}' fill='url(#g{seed})'/>"
            f"<circle cx='{w * r.uniform(.3, .75):.0f}' cy='{h * r.uniform(.28, .42):.0f}' r='{min(w, h) * .16:.0f}' fill='hsl({(hue + 60) % 360} 80% 82%)'/>"
            f"{hills}{name}</svg>")


def icon(name, size, stroke=2, color="currentColor", fill="none"):
    extra = {"chevron-left": "<path d='m15 18-6-6 6-6'/>", "heart": "<path d='M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 12 5a5.5 5.5 0 0 0-10 3.5c0 2.3 1.5 4 3 5.5l7 7Z'/>",
             "chevron-right": "<path d='m9 18 6-6-6-6'/>", "rotate-ccw": "<path d='M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'/><path d='M3 3v5h5'/>",
             "code": "<path d='m16 18 6-6-6-6'/><path d='m8 6-6 6 6 6'/>", "settings": "<path d='M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z'/><circle cx='12' cy='12' r='3'/>",
             "bookmark": "<path d='m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'/>", "chevron-down": "<path d='m6 9 6 6 6-6'/>",
             "external": "<path d='M15 3h6v6'/><path d='M10 14 21 3'/><path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'/>",
             "check": "<path d='M20 6 9 17l-5-5'/>",
             "x": "<path d='M18 6 6 18'/><path d='m6 6 12 12'/>", "clock": "<circle cx='12' cy='12' r='10'/><path d='M12 6v6l4 2'/>",
             "download": "<path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'/><path d='m7 10 5 5 5-5'/><path d='M12 15V3'/>",
             "bell-off": "<path d='M10.268 21a2 2 0 0 0 3.464 0'/><path d='M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742'/><path d='m2 2 20 20'/><path d='M8.668 3.01A6 6 0 0 1 18 8c0 2.687.77 4.653 1.707 6.05'/>",
             "shuffle": "<path d='m18 14 4 4-4 4'/><path d='m18 2 4 4-4 4'/><path d='M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-7.6a4 4 0 0 1 3.3-1.7H22'/><path d='M2 6h1.972a4 4 0 0 1 3.6 2.2'/><path d='M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45'/>",
             "audio-lines": "<path d='M2 10v3'/><path d='M6 6v11'/><path d='M10 3v18'/><path d='M14 8v7'/><path d='M18 5v13'/><path d='M22 10v3'/>",
             "captions": "<rect width='18' height='14' x='3' y='5' rx='2' ry='2'/><path d='M7 15h4M15 15h2M7 11h2M13 11h4'/>"}
    if name in extra:
        body = extra[name]
    else:
        src = (UI / "icons/lucide" / f"{name}.svg").read_text()
        body = src[src.index("<svg"):].split(">", 1)[1].rsplit("</svg>", 1)[0]
    return (f"<svg width='{size}' height='{size}' viewBox='0 0 24 24' fill='{fill}' stroke='{color}' stroke-width='{stroke}' "
            f"stroke-linecap='round' stroke-linejoin='round' style='flex:none;display:block'>{body}</svg>")


class Phone:
    def __init__(self, w=390, h=844, top=47, bottom=34, lang="en", touch=44):
        t = self.t = phone_tokens.resolve(w, h, top, bottom, touch=touch)
        self.p, self.c, self.lang = t["phone"], t["colors"], lang
        self.W, self.H, self.L, self.R = w, h, t["content_left"], t["content_right"]
        self.S, self.M, self.G = t["gap"]["S"], t["gap"]["M"], t["gap"]["L"]
        self.TOP, self.BOT = t["safe_top"], t["safe_bottom"]
        self.x = {k: t["text"][k] for k in t["text"]}
        self.cw = t["content_width"]
        self.o = []
        self.fixed = []  # drawn over the page and not scrolled with it: the Back circle, sheets
        self.accent = t["accent"]["default"]
        self.bg = self.c["page_background"]

    def s(self, key, *args):
        v = L10N[self.lang][key]
        for i, a in enumerate(args, 1):
            v = v.replace(f"%{i}$s", str(a)).replace(f"%{i}$d", str(a))
        return v

    def font(self, kind, weight=400):
        f = self.x[kind]
        return f"font-size:{f['size']}px;line-height:{f['line']}px;font-weight:{weight};"

    def a(self, x, y, w=None, h=None, style="", body="", inline="left"):
        """Absolute box. x is from the reading start, so Arabic mirrors by itself."""
        dims = (f"width:{w}px;" if w is not None else "") + (f"height:{h}px;" if h is not None else "")
        self.o.append(f"<div style='position:absolute;inset-inline-start:{x}px;top:{y}px;{dims}{style}'>{body}</div>")

    # ---- parts
    def circle(self, glyph, size=None, fill=None, ink="#fff", mark=False):
        d = size or self.t["tab_height"]
        g = self.t["top_bar_icon_size"]
        fill = fill or "rgba(42,44,49,.7)"
        return f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:{fill};display:grid;place-items:center;flex:none'>{icon(glyph, g, color=ink)}</div>"

    def avatar(self):
        d = self.t["tab_height"]
        return f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:#c77d3a;{self.font('body', 700)}display:grid;place-items:center;flex:none'>R</div>"

    def wordmark(self):
        u = self.t["u"]
        return f"<div style='font-size:{self.x['body']['size']}px;font-weight:700;letter-spacing:{2 * u}px;text-shadow:0 0 3px rgba(0,0,0,.35)'>MOBALE</div>"

    def header(self, scrim=False):
        bar = self.p["bar"]
        if scrim:
            self.o.append(f"<div style='position:absolute;left:0;right:0;top:0;height:{self.p['content_top']}px;background:linear-gradient({self.bg} 60%,transparent)'></div>")
        self.a(self.L, bar["top"], self.cw, bar["height"], f"display:flex;align-items:center;gap:{self.p['touch_gap']}px;",
               f"{self.wordmark()}<div style='flex:1'></div>{self.circle('search')}{self.avatar()}")

    def backbar(self):
        bar = self.p["bar"]
        flip = "transform:scaleX(-1);" if self.lang in RTL else ""
        self.a(self.L, bar["top"], None, bar["height"], f"display:flex;align-items:center;{flip}", self.circle("chevron-left"))
        self.fixed.append(self.o.pop())

    def tabs(self, sel=0):
        p = self.p["tabs"]
        g = self.t["top_bar_icon_size"]
        items = [("house", "tab_home"), ("layers", "shell_tab_libraries"), ("sparkles", "topBar_forYou"), ("calendar", "topBar_calendar")]
        cells = ""
        for i, (gl, k) in enumerate(items):
            on = i == sel
            ink = "#fff" if on else "rgba(255,255,255,.6)"
            mark = (f"<div style='position:absolute;top:0;left:50%;width:{2 * g}px;margin-left:-{g}px;height:{max(2, self.t['top_bar_mark_height'])}px;"
                    f"border-radius:2px;background:{self.accent}'></div>") if on else ""
            cells += (f"<div style='position:relative;flex:1;height:{p['height']}px;padding-top:{self.S}px;display:flex;flex-direction:column;align-items:center;color:{ink}'>"
                      f"{mark}{icon(gl, g)}<div style='{self.font('caption', 500)}white-space:nowrap'>{E(self.s(k))}</div></div>")
        fade = self.p["tabs"]["top"] - self.G
        self.o.append(f"<div style='position:absolute;left:0;right:0;top:{fade}px;height:{self.G}px;background:linear-gradient(transparent,{self.bg})'></div>")
        self.o.append(f"<div style='position:absolute;left:0;right:0;top:{p['top']}px;bottom:0;background:{self.bg}'><div style='display:flex'>{cells}</div></div>")

    def heading(self, y, text, count=None, explore=False):
        n = f"<span style='{self.font('body', 500)}color:{self.c['text']['tertiary']};margin-inline-start:{self.S}px'>{count}</span>" if count else ""
        more = f"<span style='display:inline-block;vertical-align:-3px;margin-inline-start:4px'>{icon('chevron-right', 17)}</span>" if explore else ""
        self.a(self.L, y, self.cw, None, self.font("heading", 600) + "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", E(text) + n + more)
        return y + self.t["heading_to_art"]

    def badge(self, w, label):
        k = w / 185
        f = 10 * k
        return (f"<div style='position:absolute;inset-inline-start:{8 * k}px;top:{8 * k}px;font:600 {f}px \"Plus Jakarta Sans\";line-height:1;letter-spacing:.025em;"
                f"padding:{2 * k + .5}px {8 * k}px;border-radius:99px;background:rgba(0,0,0,.6);border:.5px solid rgba(255,255,255,.15)'>{label}</div>")

    def card(self, x, y, w, h, kind, seed, title, sub=None, prog=None, state=None, badge=None, play=False):
        rad = self.t["radius"]["poster" if kind == "poster" else "card"] if kind != "cast" else w
        pic = art(seed, 200 if kind != "wide" else 320, {"poster": 300, "wide": 180, "cast": 200}[kind], title if kind == "poster" else None)
        if kind == "wide":
            pic = art(seed, 320, 180)
        inner = pic
        if state == "pressed":
            inner += f"<div style='position:absolute;inset:0;background:rgba(255,255,255,.14)'></div>"
        if badge:
            inner += self.badge(w if kind == "poster" else 136, badge)
        if prog:
            inner += (f"<div style='position:absolute;left:{self.M}px;right:{self.M}px;bottom:{self.M - 3}px;height:3px;border-radius:2px;background:rgba(255,255,255,.3)'>"
                      f"<div style='width:{prog * 100:.0f}%;height:100%;border-radius:2px;background:{self.accent}'></div></div>")
        if state == "watched":
            d = self.t["watch_badge_size"]
            inner += f"<div style='position:absolute;inset-inline-end:{self.S}px;top:{self.S}px;width:{d}px;height:{d}px;border-radius:50%;background:#00bc7d;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35);display:grid;place-items:center'>{icon('check', 13, 2.4)}</div>"
        if state == "asked":
            d = self.t["watch_badge_size"]
            inner += f"<div style='position:absolute;inset-inline-end:{self.S}px;top:{self.S}px;width:{d}px;height:{d}px;border-radius:50%;background:rgba(0,0,0,.72);display:grid;place-items:center'>{icon('clock', 13, 2.4)}</div>"
        if play:  # Silo's phone apps: a play disc in the still's middle, a full touch target round it
            d = self.t["tab_height"] + self.S
            inner += (f"<div style='position:absolute;left:50%;top:50%;width:{d}px;height:{d}px;margin:-{d / 2}px 0 0 -{d / 2}px;border-radius:50%;background:rgba(255,255,255,.94);display:grid;place-items:center'>"
                      "<svg width='13' height='13' viewBox='0 0 24 24'><path d='M6 3.5v17l14-8.5z' fill='#111'/></svg></div>")
        ring = "outline:2px solid #fff;outline-offset:4px;" if state == "key" else f"outline:2px solid {self.accent};outline-offset:3px;" if state == "picked" else ""
        self.a(x, y, w, h, f"border-radius:{rad}px;overflow:hidden;{ring}", inner)
        al = "text-align:center;" if kind == "cast" else ""
        line = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
        subd = f"<div style='{self.font('caption')}color:{self.c['text']['quaternary']};{line}'>{E(sub)}</div>" if sub else ""
        self.a(x, y + h + self.S, w, None, al, f"<div style='{self.font('body')}color:{self.c['text']['tertiary']};{line}'>{E(title)}</div>{subd}")

    def row(self, y, kind, heading, seeds, titles=None, subs=None, progs=None, states=None, count=None, badges=False, plays=False, explore=False):
        slot = self.p["row"][kind]
        w = slot["width"]
        h = w if kind == "cast" else self.p["row_art"][kind]
        if heading:
            y = self.heading(y, heading, count, explore)
        for i in range(slot["count"] + 1):
            sd = seeds[i % len(seeds)]
            self.card(self.L + i * slot["pitch"], y, w, h, kind, sd, (titles or TITLES)[(i if titles else sd) % len(titles or TITLES)],
                      subs[i % len(subs)] if subs else None, progs[i % len(progs)] if progs else None, states[i % len(states)] if states else None,
                      ["4K", "1080P"][i % 2] if badges else None, plays and bool(states) and states[i % len(states)] == "picked")
        return y + h + self.S + self.x["body"]["line"] + (self.x["caption"]["line"] if subs else 0) + self.G

    def pill(self, label, sel=False, chevron=False, press=False, shade=None, glyph=None):
        h = self.t["tab_height"]
        bg = .20 if sel else .10
        if press:
            bg = .14 if not sel else .26
        back = f"rgba(255,255,255,{bg:.2f})"
        if shade is not None:
            back = f"linear-gradient(to right,transparent {shade * 100:g}%,rgba(0,0,0,.45) {shade * 100:g}%),{back}"
        ink = "#fff" if sel or press else "rgba(255,255,255,.6)"
        ch = icon("chevron-down", 13) if chevron else ""
        gl = icon(glyph, 13) if glyph else ""
        return (f"<div style='height:{h}px;border-radius:{h / 2}px;background:{back};color:{ink};padding:0 {self.M - 2}px;display:flex;gap:4px;"
                f"align-items:center;{self.font('body')}white-space:nowrap;flex:none'>{gl}{E(label)}{ch}</div>")

    def pills(self, y, items):
        # 8 px between pills is enough sideways: a pill is wider than a touch target; its touch area grows up and down.
        self.a(self.L, y, None, None, f"display:flex;gap:{self.S}px;", "".join(items))

    def button(self, label, glyph=None, w=None, primary=True, prog=None, press=False, sub=None):
        h = self.t["button_height"]
        bg = "#fff" if primary else f"rgba(255,255,255,{.10 if press else .06})"
        if primary and prog:
            edge = f"{prog * 100:g}%"
            d = "left" if self.lang in RTL else "right"
            bg = f"linear-gradient(to {d},#C9CCD2 {edge},#fff {edge})"
        if primary and press:
            bg = "#C9CCD2"
        g = icon(glyph, 13, color="none" if glyph == "play" else "currentColor", fill="currentColor" if glyph == "play" else "none") if glyph else ""
        if glyph == "play":
            g = "<svg width='13' height='13' viewBox='0 0 24 24' style='flex:none'><path d='M6 3.5v17l14-8.5z' fill='currentColor'/></svg>"
        sb = f"<span style='font-weight:500;color:{'#555' if primary else 'inherit'}'>{E(sub)}</span>" if sub else ""
        return (f"<div style='{f'width:{w}px;' if w else ''}height:{h}px;border-radius:{h / 2}px;background:{bg};color:{'#111' if primary else '#fff'};display:flex;gap:{self.S}px;"
                f"align-items:center;justify-content:center;padding:0 {2 * self.M}px;box-sizing:border-box;{self.font('body', 600)}white-space:nowrap'>{g}{E(label)}{sb}</div>")

    def actions(self, y, on=(), press=None, lines=1):
        touch = self.p["bar"]["height"]
        cells = ""
        for i, (gl, k) in enumerate([("heart", "detail_favorite"), ("plus", "detail_watchlist"), ("eye", "detail_watched"), ("ellipsis", "detail_more")]):
            active = i in on
            gl2 = {"plus": "check"}.get(gl, gl) if active else gl
            f = .14 if press == i else .06
            fl = "#fff" if active and gl == "heart" else "none"
            cells += (f"<div style='flex:1;display:flex;flex-direction:column;align-items:center;gap:{self.S}px;min-width:0'>"
                      f"<div style='width:{touch}px;height:{touch}px;border-radius:50%;background:rgba(255,255,255,{f});display:grid;place-items:center'>{icon(gl2, self.t['top_bar_icon_size'], fill=fl)}</div>"
                      f"<div style='{self.font('caption', 500)}color:{'#fff' if active else self.c['text']['quaternary']};text-align:center;height:{lines * 17}px'>{E(self.s(k))}</div></div>")
        self.a(self.L, y, self.cw, None, "display:flex;", cells)

    def rating(self, src, score):
        c = self.c["rating"][src]
        ink = f"background:linear-gradient(90deg,{c['ink']},{c['ink_to']});-webkit-background-clip:text;background-clip:text;color:transparent" if c.get("ink_to") else f"color:{c['ink']}"
        b = self.t["rating_box"]
        return (f"<span style='display:inline-block;box-sizing:border-box;min-width:{self.t['phone']['score_width'].get(src, 0)}px;text-align:center;height:{b['height']}px;line-height:{b['height']}px;padding:0 {b['padding_x']}px;border-radius:{b['radius']}px;background:{c['fill']};"
                f"box-shadow:inset 0 0 0 1px {c['outline']};font:700 {self.x['caption']['size']}px Inter;line-height:{b['height']}px;vertical-align:middle;text-shadow:none'><span style='{ink}'>{score}</span></span>")

    def detail(self, title, seed, meta, syn, details, play, prog=None, sub=None, lines=1, loading=False, on=(), syn_html=None):
        """Detail's hero. `lines` = lines a caption needs; the stack hangs from the first-row line, so it grows upward."""
        d = dict(self.p["detail"])
        lift = (lines - 1) * 17
        for k in ("actions_top", "play_top", "meta_top", "logo_bottom", "logo_top", "art_bottom"):
            d[k] -= lift
        if loading:
            for x, y, w, h, r in [(self.L, d["logo_top"], self.cw * .6, self.t["logo_slot_max_height"], 13), (self.L, d["meta_top"] + 2, self.cw * .7, 13, 7),
                                  (self.L, d["play_top"], self.cw, 44, 22), (self.L, d["synopsis_top"] + 2, self.cw, 13, 7), (self.L, d["synopsis_top"] + 19, self.cw * .8, 13, 7),
                                  (self.L, d["details_top"] + 2, self.cw * .6, 13, 7)] + [(self.L + self.cw / 4 * (i + .5) - 22, d["actions_top"], 44, 44, 22) for i in range(4)]:
                self.a(x, y, w, h, f"border-radius:{r}px;background:rgba(255,255,255,.06);")
            return
        shadow = "text-shadow:0 1px 3px rgba(0,0,0,.25),0 0 1px rgba(0,0,0,.18);"
        self.o.append(f"<div style='position:absolute;left:0;top:0;width:{self.W}px;height:{d['art_bottom']}px;overflow:hidden'>{art(seed, 640, 560)}"
                      f"<div style='position:absolute;inset:0;background:linear-gradient(rgba(12,13,16,.35) 0,transparent {self.p['content_top']}px,transparent {d['logo_top'] - self.M}px,rgba(12,13,16,.85) {d['logo_bottom']}px,{self.bg} 100%)'></div></div>")
        self.a(self.L, d["logo_top"], self.cw, d["logo_bottom"] - d["logo_top"], f"display:flex;align-items:flex-end;font-weight:900;font-size:{40}px;line-height:40px;letter-spacing:-.04em;{shadow}", f"<div>{E(title)}</div>")
        dot = " &nbsp;·&nbsp; "
        # Too narrow for the whole line: the second score goes.
        m = dot.join([E(x) for x in meta] + [self.rating("imdb", "7.6")] + ([self.rating("tmdb", "7.4")] if self.W >= 390 else []))
        one = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
        self.a(self.L, d["meta_top"], self.cw, None, self.font("body") + f"color:{self.c['text']['secondary']};{one}", m)
        self.a(self.L, d["play_top"], self.cw, None, "", self.button(play, "play", self.cw, prog=prog, sub=sub))
        self.actions(d["actions_top"], lines=lines, on=on)
        self.a(self.L, d["synopsis_top"], self.cw, None, self.font("body") + "display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;", syn_html or E(syn))
        self.a(self.L, d["details_top"], self.cw, None, self.font("body") + f"color:{self.c['text']['quaternary']};{one}", E(details))

    def skeleton(self, x, y, w, h, r):
        self.a(x, y, w, h, f"border-radius:{r}px;background:rgba(255,255,255,.06);")

    def out(self, label="", scroll=0):
        ar = "dir=rtl" if self.lang in RTL else ""
        sweep = ""
        bar = (f"<div style='position:absolute;left:0;right:0;top:0;height:{self.TOP}px;display:flex;justify-content:space-between;align-items:center;padding:6px 30px 0;font:600 15px Inter;direction:ltr'><span>9:41</span>"
               f"<span style='font-size:11px;letter-spacing:1px;opacity:.9'>●●● ▮</span></div>") if self.TOP else ""
        ind = f"<div style='position:absolute;bottom:8px;left:50%;width:134px;margin-left:-67px;height:5px;border-radius:3px;background:rgba(255,255,255,.85)'></div>" if self.H - self.BOT else ""
        return (f"<div class=ph><div class=cap>{E(label)}</div><div lang={self.lang} {ar} style='position:relative;width:{self.W}px;height:{self.H}px;border-radius:44px;overflow:hidden;background:{GLOW + ',' if getattr(self, 'glow', False) else ''}{self.bg};color:#fff'>"
                f"<div style='position:absolute;inset:0;transform:translateY(-{scroll}px)'>{''.join(self.o)}</div>{''.join(self.fixed)}{bar}{ind}</div></div>")


SYN = "When the harbor freezes over, a ferry pilot and a retired mapmaker follow a light that appears only on the longest night, and find a town that no chart admits to."
EPS = ["1 Low Water", "2 The Second Bell", "3 Copper Wire", "4 All Hands"]


def home(hero=False, menu_top=False, loading=False, lang="en", **kw):
    f = Phone(lang=lang, **kw)
    y = f.p["content_top"]
    cw, ra = f.s("home_section_continueWatching"), f.s("home_section_recentlyAdded")
    left = lambda n: f.s("shell_card_minutesLeft", n)
    if hero:
        d = f.p["detail"]
        # no button band on Home: the info box moves down by it and the first row keeps Detail's line
        drop = d["synopsis_top"] - d["play_top"]
        logo_b = d["logo_bottom"] + drop
        f.o.append(f"<div style='position:absolute;left:0;top:0;width:{f.W}px;height:{logo_b + 17}px;overflow:hidden'>{art(3, 640, 700)}<div style='position:absolute;inset:0;background:linear-gradient(rgba(12,13,16,.35),transparent {y}px,transparent {logo_b - 105}px,rgba(12,13,16,.85) {logo_b}px,{f.bg})'></div></div>")
        f.a(f.L, logo_b - 88, f.cw, 88, "display:flex;align-items:flex-end;font-weight:900;font-size:40px;line-height:40px;letter-spacing:-.04em;", "Slow Comet")
        f.a(f.L, d["meta_top"] + drop, f.cw, None, f.font("body") + "color:#d6d6d6;", "2024 &nbsp;·&nbsp; 1 h 48 min &nbsp;·&nbsp; PG &nbsp;·&nbsp; " + f.rating("imdb", "7.6"))
        f.a(f.L, d["synopsis_top"], f.cw, None, f.font("body") + "display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;", E(SYN))
        f.a(f.L, d["details_top"], f.cw, None, f.font("body") + f"color:{f.c['text']['quaternary']};", "English Stereo &nbsp;·&nbsp; Subtitles off &nbsp;·&nbsp; HD")
        y = f.p["line"]
    if loading:
        for kind in ("wide", "poster", "poster"):
            slot, h = f.p["row"][kind], f.p["row_art"][kind]
            f.skeleton(f.L, y + 3, f.cw * .4, f.x["heading"]["size"], 8)
            y += f.t["heading_to_art"]
            for i in range(slot["count"] + 1):
                f.skeleton(f.L + i * slot["pitch"], y, slot["width"], h, f.t["radius"]["poster" if kind == "poster" else "card"])
                f.skeleton(f.L + i * slot["pitch"], y + h + f.S + 2, slot["width"] * .7, 13, 7)
            if kind == "wide":  # the progress row's second caption line, so nothing moves when it arrives
                for i in range(2):
                    f.skeleton(f.L + i * slot["pitch"], y + h + f.S + 19, slot["width"] * .4, 13, 7)
                y += f.x["caption"]["line"]
            y += h + f.S + 17 + f.G
        f.o.append("<div style='position:absolute;inset:0;background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.05) 50%,transparent 65%)'></div>")
    else:
        y = f.row(y, "wide", cw, [3, 6], ["Slow Comet", "Juniper Station"], [left(54), "S02E04 · " + left(21)], [.46, .6])
        if not hero:
            y = f.row(y, "poster", ra, [0, 1, 2], badges=True)
            y = f.row(y, "poster", "Ready to start", [8, 9, 10], badges=True)
    if menu_top:
        bar = f.p["bar"]
        f.o.append(f"<div style='position:absolute;left:0;right:0;top:0;height:{f.p['content_top']}px;background:{f.bg}'></div>")
        g = f.t["top_bar_icon_size"]
        c = "".join(f.circle(x, fill="rgba(42,44,49,.9)" if x == "house" else "rgba(42,44,49,.7)", ink="#fff" if x == "house" else "rgba(255,255,255,.6)") for x in ["search", "house", "film", "tv", "sparkles", "calendar"])
        f.a(f.L, bar["top"], f.cw, bar["height"], "display:flex;align-items:center;justify-content:space-between;", c + f.avatar())
        f.a(f.L + (f.cw - 30) / 6 + 15 - (g - 4) / 2, bar["top"] + 33, g - 4, 2, f"background:{f.accent};border-radius:2px;")
    else:
        f.header(scrim=not hero)
        f.tabs(0)
    return f


def library(scrolled=False, letters=False, empty=False, loading=False, **kw):
    f = Phone(**kw)
    top = f.p["content_top"]
    slots = f.t["slots"]["poster"]
    pills_y = top + f.x["page_title"]["line"] + f.M
    grid_y = pills_y + f.t["tab_height"] + f.G
    pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.p["grid_row_gap"]
    off = 2 * pitch + pitch * .55 if scrolled else 0
    if empty:
        h = 22 + f.S + 17
        y = f.H / 2 - h / 2
        f.a(f.L, y, f.cw, None, f.font("body") + f"text-align:center;color:{f.c['text']['secondary']};", E(f.s("library_noTitlesMatchFilters")))
        f.a(f.L, y + 17 + f.M, f.cw, None, "display:flex;justify-content:center;", f.button(f.s("library_clearFilters"), primary=False))
    else:
        for i in range(24):
            r, col = divmod(i, slots["count"])
            y = grid_y + r * pitch - off
            x = slots["left_positions"][col]
            if loading:
                f.skeleton(x, y, slots["width"], f.p["grid_art"], 6)
                f.skeleton(x, y + f.p["grid_art"] + f.S + 2, slots["width"] * .7, 13, 7)
            else:
                k = sorted(range(16), key=lambda j: TITLES[j].removeprefix("The ").removeprefix("A "))[i % 16]
                f.card(x, y, slots["width"], f.p["grid_art"], "poster", k, TITLES[k], badge=["4K", "1080P", "1080P"][i % 3])
        if loading:
            f.o.append("<div style='position:absolute;inset:0;background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.05) 50%,transparent 65%)'></div>")
    f.o.append(f"<div style='position:absolute;left:0;right:0;top:0;height:{grid_y - f.G}px;background:{f.bg}'></div><div style='position:absolute;left:0;right:0;top:{grid_y - f.G}px;height:{f.G}px;background:linear-gradient({f.bg},transparent)'></div>")
    if letters:
        f.o.append(f"<div style='position:absolute;inset:0;background:linear-gradient(to right,transparent 30%,rgba(0,0,0,.85) 84%)'></div>")
    f.header()
    n = "0" if empty else "214"
    f.a(f.L, top, f.cw, None, f"display:flex;align-items:baseline;gap:{f.S}px;", f"<div style='{f.font('page_title', 700)}'>Movies</div><div style='align-self:center'>{icon('chevron-down', 17)}</div>" + ("" if loading else f"<div style='{f.font('body')}color:{f.c['text']['quaternary']}'>{n} titles</div>"))
    f.pills(pills_y, [f.pill(f.s("library_sort") + " · " + f.s("catalog_sort_title"), chevron=True), f.pill(f.s("library_filterPill") + (" · 2" if empty else ""), sel=empty, chevron=True), f.pill("A–Z", sel=letters)])
    f.tabs(1)
    if letters:
        names = ["⊞", "#"] + [chr(65 + i) for i in range(26)]
        hi = names.index("O")
        band_t, band_b = grid_y, f.p["tabs"]["content_bottom"] + f.G
        t = f.t
        lv = [t["az_highlight_text"], t["az_adjacent_text"], t["az_near_text"], t["az_rest_text"]]
        hs = [lv[min(abs(i - hi), 3)]["line"] for i in range(28)]
        # phones: entries share the band evenly, so the thumb has the most room there is
        rest = (band_b - band_t - sum(x for i, x in enumerate(hs) if abs(i - hi) < 3)) / (28 - 5)
        y = band_t
        for i, nme in enumerate(names):
            dist = min(abs(i - hi), 3)
            lh = hs[i] if dist < 3 else min(rest, 21)
            size = lv[dist]["size"] + (0 if dist < 3 else 2)
            chip = "background:#fff;color:#111;border-radius:15px;font-weight:700;" if dist == 0 else f"color:{['', '#fff', '#d6d6d6', '#8a8e96'][dist]};"
            f.a(f.R - 44, y, 44, lh, f"display:grid;place-items:center;font-size:{size}px;line-height:1;{chip}", nme)
            y += lh
    return f


def movie(lang="en", lines=1, loading=False, details="Ada Lindqvist · English 5.1 · Subtitles off · 4K", **kw):
    f = Phone(lang=lang, **kw)
    f.detail("Slow Comet", 3, ["2024", "1 h 48 min", "PG", "Adventure"], SYN, details,
             f.s("cardMenu_resume"), prog=.46, sub=f.s("shell_card_minutesLeft", 54), lines=lines, loading=loading, on=(1,))
    if loading:
        f.skeleton(f.L, f.p["line"] + 3, f.cw * .4, 17, 8)
        for i in range(3):
            f.skeleton(f.L + i * f.p["row"]["cast"]["pitch"], f.p["line"] + f.t["heading_to_art"], 136, 136, 68)
        f.o.append("<div style='position:absolute;inset:0;background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.05) 50%,transparent 65%)'></div>")
    else:
        f.row(f.p["line"], "cast", f.s("detail_cast"), [11, 12, 13], ["Mira Okafor", "Jon Sandvik", "Lena Ruiz"], ["Ines", "Tomas", "Harbor master"], count="24")
    f.backbar()
    return f


def season_pills(f, y):
    f.pills(y, [f.pill(f.s("detail_season", 1)), f.pill(f.s("detail_season", 2), sel=True, shade=.4), f.pill(f.s("detail_season", 3)), f.pill(f.s("detail_season", 4))])


def series(lang="en", lines=1, **kw):
    f = Phone(lang=lang, **kw)
    f.detail("Juniper Station", 6, ["2022", "4", "TV-14"] if lang != "en" else ["2022", "4 Seasons", "TV-14", "Drama"], SYN, "Mira Okafor · English 5.1 · Subtitles off · HD", f.s("detail_resumeEpisodeCode", "S02E04"),
             prog=.6, sub=f.s("shell_card_minutesLeft", 21), lines=lines)
    y = f.p["line"]
    season_pills(f, y)
    f.row(y + f.t["tab_height"] + f.M, "wide", None, [4, 5], ["4 All Hands", "5 Thin Ice"], progs=[.6, None])
    f.backbar()
    return f


def series_scrolled(listed=False, **kw):
    f = Phone(**kw)
    y = f.p["content_top"] + f.S
    season_pills(f, y)
    y += f.t["tab_height"] + f.M
    if listed:
        w = f.p["row"]["poster"]["width"]
        h = int(w * 9 / 16)
        desc = ["The thaw comes early and the timetable does not.", "A wire from the coast goes unanswered for nine days.", "Everyone on the platform has a reason to be elsewhere.", "The station votes."]
        for i, t in enumerate(["1 Low Water", "2 The Second Bell", "3 Copper Wire", "4 All Hands", "5 Thin Ice"]):
            f.card(f.L, y, w, h, "wide", i + 1, "", prog=.6 if i == 3 else None, state="watched" if i < 3 else None)
            f.a(f.L + w + f.M, y, f.cw - w - f.M, None, "", f"<div style='{f.font('body', 600)}white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>{t}</div><div style='{f.font('caption')}color:#8a8e96'>48 min</div>"
                f"<div style='{f.font('caption')}color:#c8ccd2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden'>{desc[i % 4]}</div>")
            y += h + f.M + 8
    else:
        y = f.row(y, "wide", None, [4, 5], ["4 All Hands", "5 Thin Ice"], ["48 min", "51 min"], [.6, None])
    y = f.row(y, "cast", f.s("detail_cast"), [11, 12, 13], ["Mira Okafor", "Jon Sandvik", "Lena Ruiz"], ["Ines", "Tomas", "Harbor master"], count="18")
    if not listed:
        f.row(y, "poster", f.s("detail_moreLikeThis"), [0, 9, 14], badges=True)
    f.o.append(f"<div style='position:absolute;left:0;right:0;top:0;height:{f.p['content_top']}px;background:linear-gradient({f.bg} 85%,transparent)'></div>")
    f.o.append(f"<div style='position:absolute;left:0;right:0;bottom:0;height:{f.H - f.BOT}px;background:linear-gradient(transparent,{f.bg})'></div>")
    f.backbar()
    # the hero's title has scrolled away, so the bar names the page
    f.a(f.L + f.t["tab_height"] + f.M, f.p["bar"]["top"], None, f.p["bar"]["height"], "display:flex;align-items:center;" + f.font("heading", 600), "Juniper Station")
    return f


def states():
    f = Phone(h=560, top=0, bottom=0)
    y = f.G
    lab = lambda x, yy, t: f.a(x, yy, None, None, f.font("caption") + "color:#8a8e96;", t)
    for i, (t, st) in enumerate([("At rest", None), ("Pressed", "pressed"), ("Keyboard only", "key")]):
        x = f.t["slots"]["poster"]["left_positions"][i]
        lab(x, y, t)
        f.card(x, y + 25, 108, 162, "poster", 2, "Orchard of Glass", state=st)
    y += 25 + 162 + 25 + f.G
    lab(f.L, y, "Pills: at rest, pressed, chosen")
    f.pills(y + 25, [f.pill("Season 1"), f.pill("Season 2", press=True), f.pill("Season 3", sel=True)])
    y += 25 + 30 + f.G
    lab(f.L, y, "Play: at rest, pressed")
    f.a(f.L, y + 25, None, None, f"display:flex;gap:{f.M}px;", f.button("Play", "play", 170) + f.button("Play", "play", 170, press=True))
    y += 25 + 44 + f.G
    lab(f.L, y, "Actions: Favorite is on, Watchlist pressed")
    f.actions(y + 25, on=(0,), press=1)
    return f


def menu():
    f = home()
    t = f.t
    rows = [("play", "Play"), ("info", "Go to series"), ("plus", "Add to watchlist"), ("eye", "Mark as watched")]
    r = "".join(f"<div style='height:{t['button_height']}px;display:flex;align-items:center;gap:{f.M}px;padding:0 {f.M}px;{f.font('body')}'>{icon(g, 17)}{x}</div>" for g, x in rows)
    f.o.append("<div style='position:absolute;inset:0;background:rgba(0,0,0,.4)'></div>")
    f.o.append(f"<div style='position:absolute;left:0;right:0;bottom:0;background:{f.c['surface']['panel']};border-radius:17px 17px 0 0;padding:{f.M}px 0 {f.H - f.BOT + f.S}px;box-shadow:0 13px 44px rgba(0,0,0,.5)'>"
               f"<div style='{f.font('heading', 600)}padding:0 {f.M}px {f.S}px'>Juniper Station</div>{r}</div>")
    return f


def _accent():
    """The spec's accent colours for its default accent (docs/ui/ui-layout-gen.py accent_set)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("ui_layout_gen", UI / "ui-layout-gen.py")
    g = importlib.util.module_from_spec(spec)
    argv, sys.argv = sys.argv, ["x"]
    try:
        spec.loader.exec_module(g)
    finally:
        sys.argv = argv
    return g.accent_set(None)


ACC = _accent()
_b = ACC["backdrop"]
GLOW = f"radial-gradient(120% 90% at 30% 10%,rgba({int(_b[1:3], 16)},{int(_b[3:5], 16)},{int(_b[5:7], 16)},.4),transparent 70%)"  # the spec's accent gradient
PEOPLE = ["Mara Copperfield", "Ines Coppola-Reed", "Theo Copley"]


def keyboard(f):
    """A stand-in for the phone's own keyboard."""
    h, o = 260 + f.H - f.BOT, ""
    for r, keys in enumerate(["qwertyuiop", "asdfghjkl", "zxcvbnm"]):
        o += "<div style='display:flex;justify-content:center;gap:6px;margin-top:11px'>" + "".join(f"<div style='width:32px;height:42px;border-radius:6px;background:#6b6c70;display:grid;place-items:center;font-size:20px'>{k}</div>" for k in keys) + "</div>"
    o += "<div style='display:flex;gap:6px;margin:11px 6px 0'><div style='width:88px;height:42px;border-radius:6px;background:#47484c'></div><div style='flex:1;height:42px;border-radius:6px;background:#6b6c70'></div><div style='width:88px;height:42px;border-radius:6px;background:#2f7cf6;display:grid;place-items:center;font-size:15px'>search</div></div>"
    f.o.append(f"<div style='position:absolute;left:0;right:0;bottom:0;height:{h}px;background:#2b2c30'>{o}</div>")


def search_field(f, text, caret=True):
    """Back and the search field, in the top bar's row."""
    bar, g, h = f.p["bar"], f.t["top_bar_icon_size"], f.t["button_height"]
    x0 = f.L + f.t["tab_height"] + f.p["touch_gap"]
    f.a(f.L, bar["top"], None, bar["height"], "display:flex;align-items:center;", f.circle("chevron-left"))
    mark = f"<span style='display:inline-block;width:2px;height:20px;background:{f.accent};margin-inline-start:1px;vertical-align:middle'></span>" if caret else ""
    typed = f"{text}{mark}" if text else f"{mark}<span style='color:#8a8e96'>Movies, series and people</span>"
    f.a(x0, bar["top"], f.R - x0, h, f"border-radius:{h / 2}px;background:rgba(255,255,255,.1);display:flex;align-items:center;gap:{f.S}px;padding:0 {f.M}px;font-size:16px;",
        icon("search", g, color="#8a8e96") + f"<div style='flex:1;white-space:nowrap'>{typed}</div>" + (f"<svg width='{g}' height='{g}' viewBox='0 0 24 24' stroke='#c8ccd2' stroke-width='2' stroke-linecap='round'><path d='M18 6 6 18M6 6l12 12'/></svg>" if text else ""))


IN_LIBRARY = ["Harbor Lights", "The Quiet Harbor", "Harbor Street"]
TO_REQUEST = ["Cold Harbor", "Harbor of Ghosts", "Safe Harbor", "The Harbor Wall", "Harbor Town", "Pearl of the Harbor", "Old Harbor Road", "Harbor at Dawn",
              "Last Harbor", "The Harbor Bell", "Iron Harbor", "Winter Harbor", "Harbor Songs", "Blue Harbor", "Harbor Lane", "Far Harbor"]


def search_request(state="some", **kw):
    """Titles to request in Search (B.2 item 5). state: some, none (nothing in the library), filter (the pill Request)."""
    f = Phone(**kw)
    f.glow = True
    d, slot = f.t["tab_height"], f.t["slots"]["poster"]
    pills_y = f.p["content_top"] + f.S
    y = pills_y + d + f.G
    pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.p["grid_row_gap"]
    seeds = [3, 9, 1, 14, 6, 10, 13, 4, 0, 12, 7, 2, 11, 5, 8, 15]
    if state == "filter":
        y = f.heading(y, "Available to request", "16")
        for i, name in enumerate(TO_REQUEST):
            r, col = divmod(i, slot["count"])
            f.card(slot["left_positions"][col], y + r * pitch, slot["width"], f.p["grid_art"], "poster", seeds[i], name, state="asked" if i == 1 else None)
    else:
        if state == "some":
            y = f.heading(y, "Titles", "3")
            for i, name in enumerate(IN_LIBRARY):
                r, col = divmod(i, slot["count"])
                f.card(slot["left_positions"][col], y + r * pitch, slot["width"], f.p["grid_art"], "poster", [7, 2, 12][i], name, badge=["1080P", "1080P", "4K"][i])
            y += r * pitch + f.p["grid_art"] + f.S + f.x["body"]["line"] + f.G
        else:
            f.a(f.L, y, f.cw, None, "text-align:center;", f"<div style='{f.font('heading', 600)}'>No matches for “harbor”</div><div style='{f.font('body')}color:{f.c['text']['quaternary']};margin-top:{f.S}px'>You can request a title below.</div>")
            y += f.x["heading"]["line"] + f.S + f.x["body"]["line"] + f.G
        f.row(y, "poster", "Available to request", seeds, titles=TO_REQUEST, states=[None, "asked"] + [None] * 14)
    f.pills(pills_y, [f.pill("All", sel=state != "filter"), f.pill("Movies"), f.pill("Series"), f.pill("Request", sel=state == "filter")])
    search_field(f, "harbor", caret=state == "none")
    if state == "none":
        keyboard(f)
    return f


def search(state="start", **kw):
    f = Phone(**kw)
    f.glow = True
    t = f.t
    d = t["tab_height"]
    text = {"start": "", "none": "zzyx"}.get(state, "copper")
    pills_y = f.p["content_top"] + f.S
    body_y = pills_y + d + f.G
    cards = [0, 4, 13, 2, 7, 10, 8, 3, 12, 5, 1, 6]
    names = ["The Copper Tide", "Copper & Salt", "Copperline", "The Coppersmith", "Coppermine", "Blue Copper", "A Copper Sky", "Copper Street", "Copperhead Road", "Old Copper", "Copper Wire", "Copper Bay"]
    if state in ("results", "scrolled"):
        mark = len(f.o)
        y = body_y
        slot = t["slots"]["poster"]
        off = 0 if state == "results" else slot["width"] + t["heading_to_art"] + 120
        y = f.heading(y - off, "People") if off == 0 else y - off + t["heading_to_art"]
        for i in range(3):
            f.card(slot["left_positions"][i], y, slot["width"], slot["width"], "cast", 20 + i, PEOPLE[i])
        y += slot["width"] + f.S + f.x["body"]["line"] + f.G
        y = f.heading(y, "Titles", "12")
        grid = t["slots"]["poster"]
        pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.p["grid_row_gap"]
        for i in range(12):
            r, col = divmod(i, grid["count"])
            f.card(grid["left_positions"][col], y + r * pitch, grid["width"], f.p["grid_art"], "poster", cards[i], names[i], badge=["4K", "1080P", "1080P"][i % 3])
        inner = "".join(f.o[mark:]).replace("The Copper Tide".upper(), "THE COPPER TIDE")
        del f.o[mark:]
        f.o.append(f"<div style='position:absolute;inset:0;-webkit-mask-image:linear-gradient(transparent {body_y - f.M}px,#000 {body_y}px);mask-image:linear-gradient(transparent {body_y - f.M}px,#000 {body_y}px)'>{inner}</div>")
    if text:
        f.pills(pills_y, [f.pill("All", sel=True), f.pill("Movies"), f.pill("Series")])
    search_field(f, text, caret=state != "scrolled")
    if state in ("start", "none"):
        kb = 260 + f.H - f.BOT
        mid = (body_y + f.H - kb) / 2 if state == "start" else f.H / 2
        head, hint = ("Find something to watch", "Type a title or a person’s name.") if state == "start" else ("No matches for “zzyx”", "Try a shorter title or name.")
        f.a(f.L, mid - 20, f.cw, None, "text-align:center;", f"<div style='{f.font('heading', 600)}'>{head}</div><div style='{f.font('body')}color:{f.c['text']['quaternary']};margin-top:{f.S}px'>{hint}</div>")
    if state in ("start",):
        keyboard(f)
    return f


def person(bare=False, **kw):
    f = Phone(**kw)
    f.glow = True
    t, grid = f.t, f.t["slots"]["poster"]
    w, x1 = grid["width"], grid["left_positions"][1]
    y = f.p["content_top"]
    name, born = ("Theo Copley", "") if bare else ("Mara Copperfield", "Born March 4, 1979 · Bergen, Norway")
    # The photo is as wide as the posters below it; the name starts where the second poster does.
    face = f"<div style='width:{w}px;height:{w}px;border-radius:50%;overflow:hidden;background:rgba(255,255,255,.06);display:grid;place-items:center;font-size:26px;font-weight:600;color:{f.c['text']['secondary']}'>{'TC' if bare else art(20, 200, 200)}</div>"
    f.a(f.L, y, w, w, "", face)
    f.a(x1, y, f.R - x1, w, "display:flex;flex-direction:column;justify-content:center;", f"<div style='font-size:26px;line-height:30px;font-weight:700'>{name}</div>" + (f"<div style='{f.font('body')}color:{f.c['text']['quaternary']};margin-top:{f.S}px'>{born}</div>" if born else ""))
    y += w + f.M
    if not bare:
        f.a(f.L, y, f.cw, None, f.font("body") + "display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#d6d6d6;", "Grew up above a harbor cinema and started out in travelling theater before a first film role at nineteen. Known for playing sailors, inventors and, twice, the same lighthouse keeper.")
        y += 2 * f.x["body"]["line"] + f.L
    else:
        y += f.L - f.M
    y = f.heading(y, "In Your Library")
    pills = [f.pill("All 2", sel=True), f.pill("Movies 2")] if bare else [f.pill("All 11", sel=True), f.pill("Movies 7"), f.pill("Series 4")]
    f.pills(y, pills)
    y += t["tab_height"] + f.G
    pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.p["grid_row_gap"]
    for i in range(2 if bare else 11):
        r, col = divmod(i, grid["count"])
        f.card(grid["left_positions"][col], y + r * pitch, w, f.p["grid_art"], "poster", [0, 4, 13, 2, 7, 10, 8, 3, 12, 5, 1][i], ["The Copper Tide", "Slow Comet", "Juniper Station", "Orchard of Glass", "Paper Lanterns", "North of Noon", "The Last Ferry", "Quiet Engine", "Salt Road", "Blue Hour", "Tin Orchestra"][i], badge=["4K", "1080P", "1080P"][i % 3])
    f.backbar()
    return f


def foryou(show="rec", empty=False, scrolled=False, history=False, **kw):
    f = Phone(**kw)
    f.glow = True
    t, grid = f.t, f.t["slots"]["poster"]
    top = f.p["content_top"]
    pills_y = top + f.x["page_title"]["line"] + f.M
    body_y = pills_y + t["tab_height"] + f.G
    dim = f.c["text"]["quaternary"]
    if empty:
        head, hint = ("Your watchlist is empty", "Titles you add to it will be here.")
        f.a(f.L, f.H / 2 - 20, f.cw, None, "text-align:center;", f"<div style='{f.font('heading', 600)}'>{head}</div><div style='{f.font('body')}color:{dim};margin-top:{f.S}px'>{hint}</div>")
    else:
        mark = len(f.o)
        y = body_y - (190 if scrolled else 0)
        if show == "rec":
            y = f.row(y, "poster", "Top Picks", [3, 8, 13], badges=True)
            y = f.row(y, "poster", "Because You Watched Winter Ferry", [9, 14, 4], badges=True)
            y = f.row(y, "poster", "Highly Rated in Your Library", [1, 6, 11], badges=True)
        else:
            ks = {"watch": [7, 3, 12, 0, 15, 9, 5, 10], "hist": HIST}.get(show, [2, 11, 6, 14, 4])
            title_grid(f, y, ks, "Last watched" if show == "hist" else "Date added")
        inner = "".join(f.o[mark:])
        del f.o[mark:]
        m = f"linear-gradient(transparent {body_y - f.M}px,#000 {body_y}px)"
        f.o.append(f"<div style='position:absolute;inset:0;-webkit-mask-image:{m};mask-image:{m}'>{inner}</div>")
    f.header()
    f.a(f.L, top, f.cw, None, f.font("page_title", 700), "For You")
    f.pills(pills_y, [f.pill("Recommended", sel=show == "rec"), f.pill("Watchlist", sel=show == "watch"), f.pill("Favorites", sel=show == "fav")]
            + ([f.pill("History", sel=show == "hist")] if history else []))
    f.tabs(2)
    return f


# ---- History (owner 2026-12-17: "mock up History in For You"). Silo's web app shows it as a personal catalog next to
# Watchlist and Favorites (catalogSearchParams.ts source "history"): movies and series, a series counting as watched when
# any of its episodes is, latest first. Bale's spec places it in the profile menu as a pushed grid page (ui-components
# Profile menu; behavior-spec TB-1). A: the spec's place; B: a fourth pill in For You (a spec change).
HIST = [5, 13, 1, 9, 14, 6, 0, 11, 3]


def title_grid(f, y, ks, sort):
    grid = f.t["slots"]["poster"]
    f.a(f.L, y, f.cw, f.x["heading"]["line"], f"display:flex;justify-content:space-between;align-items:center;{f.font('body')}color:{f.c['text']['tertiary']};",
        f"<span>{len(ks)} titles</span><span style='display:flex;align-items:center;gap:4px;color:#fff'>{sort}{icon('chevron-down', 13)}</span>")
    y += f.x["heading"]["line"] + f.M
    pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.p["grid_row_gap"]
    for i, k in enumerate(ks):
        r, col = divmod(i, grid["count"])
        f.card(grid["left_positions"][col], y + r * pitch, grid["width"], f.p["grid_art"], "poster", k, TITLES[k], badge=["4K", "1080P", "1080P"][i % 3])


def history_menu():
    return profile_menu([("history", "History"), ("settings", "Settings"), ("users", "Switch profile"), ("log-out", "Sign out")])


def history_page():
    f = Phone()
    f.glow = True
    top = f.p["content_top"]
    f.a(f.L, top, f.cw, None, f.font("page_title", 700), "History")
    title_grid(f, top + f.x["page_title"]["line"] + f.M, HIST, "Last watched")
    f.backbar()
    return f


WEEK = {  # day of the month: what is out
    7: [("Night Gardeners", "S02E07 · 8:00 PM", 8)],
    8: [],
    9: [("Two Rivers Late", "S01E03 · 9:00 PM", 4), ("Saltwind", "S04E10 · 10:00 PM", 10)],
    10: [],
    11: [("Juniper Station", "S03E05 · 9:00 PM", 6), ("Ember Road", "S01E08 · 9:00 PM", 12), ("Northlight", "S02E02 · 10:30 PM", 13), ("The Copper Tide", "Digital release", 0)],
    12: [],
    13: [("Lamplighter Nine", "S05E01 · 8:00 PM", 1), ("Seven Kites", "S01E04 · 9:00 PM", 15)],
}
NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def calendar(first=11, quiet=False, month=False, **kw):
    f = Phone(**kw)
    f.glow = True
    t, grid = f.t, f.t["slots"]["poster"]
    top = f.p["content_top"]
    strip_y = top + f.x["page_title"]["line"] + f.M
    cell_h = t["tab_height"] + 2 * f.S
    body_y = strip_y + cell_h + f.G
    dim, soft = f.c["text"]["quaternary"], f.c["text"]["tertiary"]
    today = None if quiet else 11
    if quiet:
        f.a(f.L, f.H / 2 - 20, f.cw, None, "text-align:center;", f"<div style='{f.font('heading', 600)}'>Nothing this week</div><div style='{f.font('body')}color:{dim};margin-top:{f.S}px'>Swipe the days for another one.</div>")
    else:
        mark, y = len(f.o), body_y
        for day in range(first, 14):
            f.a(f.L, y, f.cw, None, f.font("heading", 600), f"{'Today' if day == today else NAMES[day - 7]} <span style='{f.font('body', 500)}color:{soft};margin-inline-start:{f.S}px'>December {day}</span>")
            y += t["heading_to_art"]
            if not WEEK[day]:
                f.a(f.L, y - f.S, f.cw, None, f.font("body") + f"color:{dim};", "Nothing scheduled")
                y += f.x["body"]["line"] - f.S + f.G
                continue
            pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.x["caption"]["line"] + f.p["grid_row_gap"]
            for i, (name, cap, k) in enumerate(WEEK[day]):
                r, col = divmod(i, grid["count"])
                f.card(grid["left_positions"][col], y + r * pitch, grid["width"], f.p["grid_art"], "poster", k, name, cap)
            y += ((len(WEEK[day]) - 1) // grid["count"] + 1) * pitch - f.p["grid_row_gap"] + f.G
        inner = "".join(f.o[mark:])
        del f.o[mark:]
        m = f"linear-gradient(transparent {body_y - f.M}px,#000 {body_y}px)"
        f.o.append(f"<div style='position:absolute;inset:0;-webkit-mask-image:{m};mask-image:{m}'>{inner}</div>")
    f.header()
    f.a(f.L, top, f.cw, f.x["page_title"]["line"], "display:flex;align-items:center;justify-content:space-between;",
        f"<div style='display:flex;align-items:center;gap:{f.S}px'><span style='{f.font('page_title', 700)}'>December 2026</span>{icon('chevron-down', 17)}</div><span style='display:flex;align-items:center;gap:4px;{f.font('body')}'>Following{icon('chevron-down', 13)}</span>")
    base = 21 if quiet else 7
    for i in range(7):
        d, w = base + i, (f.cw - 6 * f.S) / 7
        sel = d == (21 if quiet else first)
        busy = not quiet and WEEK[d]
        bar = f"<div style='position:absolute;bottom:4px;left:50%;width:14px;margin-left:-7px;height:2px;border-radius:1px;background:#fff'></div>" if d == today else ""
        f.a(f.L + i * (w + f.S), strip_y, w, cell_h, f"border-radius:15px;background:rgba(255,255,255,{.20 if sel else .06});display:flex;flex-direction:column;align-items:center;justify-content:center;",
            f"<div style='{f.font('caption')}color:{'#fff' if sel else soft};opacity:.75'>{NAMES[i][:2]}</div><div style='{f.font('body', 600)}color:{f.accent if busy else '#fff' if sel else soft}'>{d}</div>{bar}")
    f.tabs(3)
    if month:
        size = (f.cw - 6 * f.S) / 7
        cells = "".join(f"<div style='text-align:center;{f.font('caption')}color:{dim};line-height:24px'>{n[:2]}</div>" for n in NAMES)
        out = {7, 9, 11, 13, 14, 16, 18, 20, 25}
        for k in range(35):
            d = k  # December 2026 starts on a Tuesday
            ink, n, op = ("#fff", d, 1) if 1 <= d <= 31 else ("#fff", 30 if d < 1 else d - 31, .35)
            if 1 <= d <= 31 and d in out:
                ink = f.accent
            cells += f"<div style='height:{size:.0f}px;border-radius:15px;display:grid;place-items:center;{f.font('body', 600)}color:{ink};opacity:{op};{'background:rgba(255,255,255,.2)' if d == 11 else ''}'>{n}</div>"
        f.o.append("<div style='position:absolute;inset:0;background:rgba(0,0,0,.4)'></div>")
        f.o.append(f"<div style='position:absolute;left:0;right:0;bottom:0;background:{f.c['surface']['panel']};border-radius:17px 17px 0 0;padding:{f.M}px {f.L}px {f.H - f.BOT + f.M}px;box-shadow:0 13px 44px rgba(0,0,0,.5)'>"
                   f"<div style='display:flex;align-items:center;justify-content:space-between;margin-bottom:{f.M}px'>{f.circle('chevron-left')}<div style='{f.font('heading', 600)}'>December 2026</div><div style='transform:scaleX(-1)'>{f.circle('chevron-left')}</div></div>"
                   f"<div style='display:grid;grid-template-columns:repeat(7,1fr);gap:2px {f.S}px'>{cells}</div>"
                   f"<div style='height:44px;border-radius:22px;background:rgba(255,255,255,.1);display:grid;place-items:center;{f.font('body', 600)}margin-top:{f.M}px'>Today</div></div>")
    return f


def big(make):
    """The same page with wide cards one across instead of two."""
    real = phone_tokens.PhoneResolver.row_fit
    phone_tokens.PhoneResolver.row_fit = lambda self, minimum, gap, least=1: real(self, minimum, gap, 1)
    try:
        return make()
    finally:
        phone_tokens.PhoneResolver.row_fit = real


# ---- Settings (owner 2026-12-11: render first). The spec's B.2 item 8, with only the rows Mobale has built.
PRESETS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#EC4899", "#8B5CF6", "#64748B"]
HUES = {  # Tailwind 400 / 500 / 600, the spec's Custom accent panel
    "red": ["#f87171", "#ef4444", "#dc2626"], "orange": ["#fb923c", "#f97316", "#ea580c"], "amber": ["#fbbf24", "#f59e0b", "#d97706"],
    "yellow": ["#facc15", "#eab308", "#ca8a04"], "lime": ["#a3e635", "#84cc16", "#65a30d"], "green": ["#4ade80", "#22c55e", "#16a34a"],
    "teal": ["#2dd4bf", "#14b8a6", "#0d9488"], "cyan": ["#22d3ee", "#06b6d4", "#0891b2"], "blue": ["#60a5fa", "#3b82f6", "#2563eb"],
    "indigo": ["#818cf8", "#6366f1", "#4f46e5"], "purple": ["#c084fc", "#a855f7", "#9333ea"], "pink": ["#f472b6", "#ec4899", "#db2777"]}
GROUPS = [
    ("Account", [("Server", "Silo Home", None, "The server you're signed in to, at silo.example."),
                 ("Profile", "Alex", "›", "Who's watching. Switch to another profile on this server."),
                 ("Sign out", None, "!", "Signs this phone out of the server. Your profiles and settings stay on the server.")]),
    ("Appearance", [("Accent colour", "Server", "swatch", "The colour that marks what's chosen or played. Server follows your server's colour.")]),
    ("About", [("Version", "0.1.0 · af82df4", None, "The copy of Mobale this page runs."),
               ("Source code", None, "↗", "Mobale is free software (AGPL). Its source is on GitHub."),
               ("Licences", None, "›", "Mobale's licence and the licences of what it uses."),
               ("Privacy", None, "›", "What Mobale keeps on this phone, and what it sends where.")]),
]


def page(f, title):
    """A pushed page: the Back circle, the page title on the content's first line."""
    f.glow = True
    f.backbar()
    y = f.p["content_top"]
    f.a(f.L, y, f.cw, None, f.font("page_title", 700), E(title))
    return y + f.x["page_title"]["line"] + f.G


def settings(notes="row", groups=None):
    f = Phone()
    y = page(f, "Settings")
    bh, sec, ter = f.t["button_height"], f.c["text"]["secondary"], f.c["text"]["quaternary"]
    foot = {"Account": "Sign out keeps your profiles and settings on the server.", "Appearance": "Server follows your server's colour.",
            "About": "Mobale is free software (AGPL); its source is on GitHub."}
    col = ""
    for name, rows in groups or GROUPS:
        col += f"<div style='{f.font('caption', 600)}letter-spacing:.08em;text-transform:uppercase;color:{f.c['text']['tertiary']};margin-bottom:{f.S}px'>{E(name)}</div>"
        body = ""
        for i, (label, value, end, note) in enumerate(rows):
            ink = f.c["destructive"]["dark"] if end == "!" else "#fff"
            tail = f"<span style='width:14px;height:14px;border-radius:50%;background:{ACC['base']};flex:none'></span>" if end == "swatch" else ""
            if value:
                tail += f"<span style='color:{sec}'>{E(value)}</span>"
            if end in ("›", "swatch"):
                tail += icon("chevron-right", 17, color=ter)
            elif end == "↗":
                tail += f"<span style='color:{ter};font-size:15px'>↗</span>"
            line = f"<div style='height:{bh}px;display:flex;align-items:center;gap:{f.S}px'><span style='flex:1;color:{ink}'>{E(label)}</span>{tail}</div>"
            under = f"<div style='{f.font('caption')}color:{ter};margin:-{f.S}px 0 {f.M - f.S}px'>{E(note)}</div>" if notes == "row" else ""
            div = "border-top:1px solid rgba(255,255,255,.12);" if i else ""
            body += f"<div style='padding:0 {f.M}px;{div}'>{line}{under}</div>"
        col += f"<div style='display:flow-root;background:{f.c['surface']['panel']};border-radius:{f.t['radius']['card']}px;{f.font('body')}'>{body}</div>"
        if notes == "group":
            col += f"<div style='{f.font('caption')}color:{ter};padding:{f.S}px {f.M}px 0'>{E(foot[name])}</div>"
        col += f"<div style='height:{f.G}px'></div>"
    f.a(f.L, y, f.cw, None, "", col)
    return f


def sheet(f, title, body, hint=None):
    f.fixed.append("<div style='position:absolute;inset:0;background:rgba(0,0,0,.4)'></div>")
    h = f"<div style='{f.font('caption')}color:{f.c['text']['secondary']};padding:{f.M}px {f.M}px 0'>{E(hint)}</div>" if hint else ""
    f.fixed.append(f"<div style='position:absolute;left:0;right:0;bottom:0;background:{f.c['surface']['panel']};border-radius:{f.t['radius']['panel']}px {f.t['radius']['panel']}px 0 0;padding:{f.M}px 0 {f.H - f.BOT + f.S}px;box-shadow:0 13px 44px rgba(0,0,0,.5)'>"
               f"<div style='{f.font('heading', 600)}padding:0 {f.M}px {f.M}px'>{E(title)}</div>{body}{h}</div>")


def swatch(colour, d, on=False, glyph=None):
    check = icon("check", d // 2, stroke=3, color="#141417" if colour not in ("#4F46E5", "#64748B", "#8B5CF6") else "#fff") if on else ""
    if glyph:
        inner = icon(glyph, d // 2, color="#fff")
        return f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:#3a3c42;display:grid;place-items:center;outline:{'2px solid #fff' if on else 'none'};outline-offset:3px'>{inner}</div>"
    return f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:{colour};display:grid;place-items:center'>{check}</div>"


def accent_sheet():
    f = settings()
    d = f.t["button_height"]
    wheel = "conic-gradient(#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#8b5cf6,#ec4899,#ef4444)"
    cells = [swatch(None, d, on=True, glyph="rotate-ccw")] + [swatch(c, d) for c in PRESETS] + [f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:{wheel}'></div>"]
    grid = f"<div style='display:grid;grid-template-columns:repeat(5,{d}px);justify-content:space-between;row-gap:{f.M}px;padding:0 {f.M}px'>{''.join(cells)}</div>"
    sheet(f, "Accent colour", grid, "Server · your server's colour")
    return f


def custom_sheet():
    f = settings()
    d = f.t["button_height"]
    cells = ""
    for name, shades in HUES.items():
        cells += f"<div style='display:flex;gap:{f.S}px'>" + "".join(swatch(c, d, on=(name, k) == ("amber", 1)) for k, c in enumerate(shades)) + "</div>"
    grid = f"<div style='display:grid;grid-template-columns:repeat(2,auto);justify-content:space-between;row-gap:{f.S}px;padding:0 {f.M}px'>{cells}</div>"
    sheet(f, "Custom accent", grid, "#F59E0B · tap a colour to use it")
    return f


# ---- Dolby and DTS sound (owner 2026-12-16: a setting for converting on the phone or on the server; default the phone).
# The spec's Audio category, after Account as in its order; per phone, not synced to the profile.
SOUND_NOTE = "Phones can't play Dolby or DTS sound, so it's converted. Choose where."
SOUND = [("On this phone", "Lossless. Uses more battery, and more data for the largest sound tracks."),
         ("On the server", "Lighter on the phone: the server converts it to smaller, compressed sound.")]


def sound_groups(value):
    return [GROUPS[0], ("Audio", [("Dolby and DTS sound", value, "›", SOUND_NOTE)]), *GROUPS[1:]]


def sound_sheet():
    f = settings(groups=sound_groups(SOUND[0][0]))
    bh, ter = f.t["button_height"], f.c["text"]["quaternary"]
    rows = ""
    for i, (label, note) in enumerate(SOUND):
        mark = icon("check", 20, stroke=2.5, color=ACC["text"]) if i == 0 else ""
        div = "border-top:1px solid rgba(255,255,255,.12);" if i else ""
        rows += (f"<div style='padding:0 {f.M}px;{div}'><div style='height:{bh}px;display:flex;align-items:center;gap:{f.S}px;{f.font('body')}'>"
                 f"<span style='flex:1;color:{ACC['text'] if i == 0 else '#fff'}'>{E(label)}</span>{mark}</div>"
                 f"<div style='{f.font('caption')}color:{ter};margin:-{f.S}px 0 {f.M - f.S}px'>{E(note)}</div></div>")
    sheet(f, "Dolby and DTS sound", rows, "Each phone keeps its own choice.")
    return f


def text_page(title, rows):
    f = Phone()
    y = page(f, title)
    for head, text in rows:
        if head:
            f.a(f.L, y, f.cw, None, f.font("heading", 600), E(head))
            y += f.x["heading"]["line"] + f.S
        f.a(f.L, y, f.cw, None, f"{f.font('body')}color:{f.c['text']['secondary']}", E(text))
        y += f.x["body"]["line"] * (1 + len(text) // 56) + f.G
    return f


def licences():
    f = Phone()
    y = page(f, "Licences")
    rows = [("Mobale", "AGPL-3.0-or-later"), ("Mediabunny and its decoders", "MPL-2.0"), ("hls.js", "Apache-2.0"), ("ThumbHash", "MIT"),
            ("Lucide icons", "ISC"), ("Inter, Inter Tight, Plus Jakarta Sans", "OFL-1.1")]
    bh, sec, ter = f.t["button_height"], f.c["text"]["secondary"], f.c["text"]["quaternary"]
    body = "".join(f"<div style='height:{bh}px;display:flex;align-items:center;gap:{f.S}px;padding:0 {f.M}px;{'border-top:1px solid rgba(255,255,255,.12);' if i else ''}'>"
                   f"<span style='flex:1' class=one>{E(a)}</span><span style='color:{sec}'>{E(b)}</span>{icon('chevron-right', 17, color=ter)}</div>" for i, (a, b) in enumerate(rows))
    f.a(f.L, y, f.cw, None, f"background:{f.c['surface']['panel']};border-radius:{f.t['radius']['card']}px;{f.font('body')}", body)
    f.a(f.L + f.M, y + len(rows) * bh + f.S, f.cw - 2 * f.M, None, f"{f.font('caption')}color:{ter}",
        "The Mobale and Bale names and logos are not covered by these licences.")
    return f


def privacy():
    return text_page("Privacy", [
        (None, "Mobale has no server of its own and no accounts. It runs on your phone and talks to your Silo server."),
        ("On this phone", "Your sign-in, the profile you chose and your server's colour stay in this browser until you sign out."),
        ("What it sends", "Only what your server needs to show and play your library. No analytics, no ads, no tracking."),
        ("Pictures", "Artwork and profile pictures load from where your server points to, such as DiceBear for preset pictures."),
        ("The demo", "Try the demo signs in through mobale.pages.dev to Silo's public demo server, shared by everyone.")])


def profile_menu(rows=(("users", "Switch profile"), ("settings", "Settings"), ("log-out", "Sign out"))):
    f = home()
    t = f.t
    r = "".join(f"<div style='height:{t['button_height']}px;display:flex;align-items:center;gap:{f.M}px;padding:0 {f.M}px;{f.font('body')}'>{icon(g, 17)}{x}</div>" for g, x in rows)
    f.o.append("<div style='position:absolute;inset:0;background:rgba(0,0,0,.4)'></div>")
    f.o.append(f"<div style='position:absolute;left:0;right:0;bottom:0;background:{f.c['surface']['panel']};border-radius:{t['radius']['panel']}px {t['radius']['panel']}px 0 0;padding:{f.M}px 0 {f.H - f.BOT + f.S}px;box-shadow:0 13px 44px rgba(0,0,0,.5)'>"
               f"<div style='{f.font('heading', 600)}padding:0 {f.M}px {f.S}px'>Alex</div>{r}</div>")
    return f


# ---- Episodes on a series page (owner 2026-12-15: a tap started the episode at once, so its synopsis and "from the
# start" were out of reach). After Silo's phone apps (iOS PhoneEpisodeRail, Android EpisodeList): a tap chooses the
# episode and the page's Play and synopsis follow it; press and hold opens its menu. Owner's change: the play disc shows
# on the chosen episode only, and a tap on the chosen episode plays it.
EP_SYN = {4: ("All Hands", "Everyone on the platform has a reason to be elsewhere when the night train is cancelled."),
          5: ("Thin Ice", "A wire from the coast goes unanswered for nine days, and Ines walks out across the bay to find out why.")}


def episode_hero(f, n, resume):
    t, o = EP_SYN[n]
    code = f"S02E{n:02d}"
    syn = f"<b style='font-weight:600'>{E(f'{n}. {t}')}</b>&nbsp;&nbsp;{E(o)}"
    f.detail("Juniper Station", 6, ["2022", "4 Seasons", "TV-14", "Drama"], "", "Mira Okafor · English 5.1 · Subtitles off · HD",
             f.s("detail_resumeEpisodeCode" if resume else "detail_playEpisodeCode", code), prog=.6 if resume else None,
             sub=f.s("shell_card_minutesLeft", 21) if resume else None, syn_html=syn)


def episode_rail(f, picked):
    y = f.p["line"]
    season_pills(f, y)
    f.row(y + f.t["tab_height"] + f.M, "wide", None, [4, 5], ["4 All Hands", "5 Thin Ice"], ["21 min left", "51 min"], [.6, None],
          ["picked" if picked == 4 else None, "picked" if picked == 5 else None], plays=True)


def episodes_open():
    f = Phone()
    episode_hero(f, 4, True)
    episode_rail(f, 4)
    f.backbar()
    return f


def episodes_picked():
    f = Phone()
    episode_hero(f, 5, False)
    episode_rail(f, 5)
    f.backbar()
    return f


def menu_rows(f, rows):
    return "".join(f"<div style='height:{f.t['button_height']}px;display:flex;align-items:center;gap:{f.M}px;padding:0 {f.M}px;{f.font('body')}'>{icon(g, 17)}{E(x)}</div>" for g, x in rows)


# ---- Choosing a version before playing (owner 2026-12-17). Bale's spec: Detail's "…" holds the playback choices
# (ui-pages Detail item 2); Bale's Detail shows each row only when there is a choice, valued with the current one. The
# file picker offers Auto ("Best match for this device") then each file: resolution · video codec · HDR/DV · audio codec,
# over container and size (PlaybackFormatting.Options.cs). Labelled Version and Edition as Silo's apps (web
# VersionDropdown.tsx, Android detail_version/detail_edition), Edition first as on the web: an edition (a cut) holds
# its versions (files). Quality stays the player's conversion menu (spec change asked of the Bale thread 2026-12-17).
VERSIONS = [("Auto", "Best match for this phone"), ("4K · HEVC · HDR · TrueHD", "MKV · 58.20 GB"), ("1080p · H.264 · AC3", "MP4 · 9.80 GB")]
EDITIONS = [("Theatrical", "4K · HEVC · HDR · TrueHD"), ("Extended", "1080p · H.264 · AC3")]


def value_row(f, g, label, value):
    return (f"<div style='height:{f.t['button_height']}px;display:flex;align-items:center;gap:{f.M}px;padding:0 {f.M}px;{f.font('body')}'>{icon(g, 17)}"
            f"<span style='flex:1'>{E(label)}</span><span style='color:{f.c['text']['tertiary']};display:flex;align-items:center;gap:4px'>{E(value)}{icon('chevron-right', 15)}</span></div>")


def version_more(value="4K · HDR", **kw):
    f = movie(**kw)
    sheet(f, "Slow Comet", menu_rows(f, [("rotate-ccw", "Play from the start"), ("film", "Trailer")]) + value_row(f, "layers", "Edition", "Theatrical")
          + value_row(f, "tv", "Version", value) + menu_rows(f, [("info", "File details")]))
    return f


# ---- Audio and subtitles before playing (owner 2026-12-17): the spec's "…" order is audio, subtitles, edition, version
# (bale-spec b5a4d28). Lists as Bale's (PlaybackFormatting.Options.cs, after Silo's TV apps): Audio offers Auto then each
# track (language over title · codec · layout · Default); Subtitles offers Auto, Off, then each track, the preferred
# language first. The details line names what was chosen ("Subtitles off" or "Subtitles <language>", DetailsLine.cs).
AUDIO = [("Auto", "Use your audio preference"), ("English", "TrueHD · 7.1 · Default"), ("English", "Commentary · AC3 · Stereo"), ("French", "AC3 · 5.1")]
SUBS = [("Auto", "Use your subtitle preferences"), ("Off", "Start without subtitles"), ("English", "SRT"), ("English", "SDH · SRT"), ("Spanish", "PGS")]


def tracks_more(audio="English 7.1", subs="Off", **kw):
    f = movie(**kw)
    sheet(f, "Slow Comet", menu_rows(f, [("rotate-ccw", "Play from the start"), ("film", "Trailer")]) + value_row(f, "audio-lines", "Audio", audio)
          + value_row(f, "captions", "Subtitles", subs) + value_row(f, "layers", "Edition", "Theatrical") + value_row(f, "tv", "Version", "4K · HDR") + menu_rows(f, [("info", "File details")]))
    return f


def version_pick(chosen=0, title="Version", choices=VERSIONS, **kw):
    f = movie(**kw)
    bh, ter = f.t["button_height"], f.c["text"]["quaternary"]
    rows = ""
    for i, (label, note) in enumerate(choices):
        on = i == chosen
        mark = icon("check", 20, stroke=2.5, color=ACC["text"]) if on else ""
        div = "border-top:1px solid rgba(255,255,255,.12);" if i else ""
        rows += (f"<div style='padding:0 {f.M}px;{div}'><div style='height:{bh}px;display:flex;align-items:center;gap:{f.S}px;{f.font('body')}'>"
                 f"<span style='flex:1;color:{ACC['text'] if on else '#fff'}'>{E(label)}</span>{mark}</div>"
                 f"<div style='{f.font('caption')}color:{ter};margin:-{f.S}px 0 {f.M - f.S}px'>{E(note)}</div></div>")
    sheet(f, title, rows)
    return f


def episodes_more():
    f = episodes_open()
    sheet(f, "Juniper Station", menu_rows(f, [("rotate-ccw", "Play from the start"), ("film", "Trailer"), ("info", "File details")]))
    return f


def episodes_hold():
    f = episodes_open()
    sheet(f, "4. All Hands", menu_rows(f, [("play", "Resume"), ("rotate-ccw", "Play from the start"), ("plus", "Add to watchlist"), ("eye", "Mark as watched")]))
    return f


def home_hold(listed):
    """Home: press and hold the episode in Continue Watching."""
    f = home()
    rows = [("play", "Resume"), ("rotate-ccw", "Play from the start"), ("info", "Go to series")]
    rows += [("plus", "Add to watchlist")] if listed else []
    sheet(f, "Juniper Station", menu_rows(f, rows + [("eye", "Mark as watched")]))
    return f


# ---- Design review items (Codex review 2026-12-13; owner 2026-12-17: mock them up). Each pair: today, then proposed.
def contrast(a, b):
    def lum(h):
        c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        c = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    x, y = sorted([lum(a), lum(b)], reverse=True)
    return (x + 0.05) / (y + 0.05)


def tick(colour, ink):
    return icon("check", 17, color=ink)


def accent_review(proposed):
    """1. The selected Server swatch: today an outline like keyboard focus; proposed the check, as every other swatch."""
    f = settings()
    d = f.t["button_height"]
    wheel = "conic-gradient(#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#8b5cf6,#ec4899,#ef4444)"
    inner = icon("check", 17, color="#fff") if proposed else icon("rotate-ccw", 17, color="#fff")
    ring = "" if proposed else "outline:2px solid #fff;outline-offset:4px;"
    server = f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:#3a3c42;display:grid;place-items:center;{ring}'>{inner}</div>"
    cells = [server] + [f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:{c}'></div>" for c in PRESETS] + [f"<div style='width:{d}px;height:{d}px;border-radius:50%;background:{wheel}'></div>"]
    grid = f"<div style='display:grid;grid-template-columns:repeat(5,{d}px);justify-content:space-between;row-gap:{f.M}px;padding:0 {f.M}px'>{''.join(cells)}</div>"
    sheet(f, "Accent colour", grid, "Server · your server's colour")
    return f


def custom_review(w, small, chosen="#f59e0b", ink=None):
    """2. The Custom accent grid. Today: 44 px swatches in two groups of three, which don't fit at 320 wide and squash.
    Proposed (small): swatches of tab height, as the spec's panel, spaced by the touch gap so each keeps a 44 px touch area."""
    f = settings() if w == 390 else Phone(w=320, h=568, top=20, bottom=0)
    if w != 390:
        page(f, "Settings")
    pill, gap = f.t["tab_height"], (f.t["phone"]["touch_gap"] if small else f.S)
    d = pill if small else f.t["button_height"]
    inner = f.W - 2 * f.M
    need = 2 * (3 * d + 2 * gap)
    sw = d if need <= inner else (inner / 2 - 2 * gap) / 3  # flex squashes the width, not the height
    cells = ""
    for name, shades in HUES.items():
        dots = ""
        for c in shades:
            on = c.lower() == chosen.lower()
            mark = icon("check", 17 if not small else 13, color=ink or ("#fff" if contrast("#ffffff", c) >= contrast("#141417", c) else "#141417")) if on else ""
            dots += f"<div style='width:{sw}px;height:{d}px;border-radius:50%;background:{c};display:grid;place-items:center;flex:none'>{mark}</div>"
        cells += f"<div style='display:flex;gap:{gap}px'>{dots}</div>"
    rowgap = gap if small else f.S
    grid = f"<div style='display:grid;grid-template-columns:repeat(2,auto);justify-content:space-between;row-gap:{rowgap}px;padding:0 {f.M}px'>{cells}</div>"
    sheet(f, "Custom accent", grid, f"{chosen.upper()} · tap a colour to use it")
    return f


def check_review(proposed):
    """3. The check on a swatch. Today its colour is picked against the lightened accent, not the swatch it sits on;
    on blue 600 (#2563EB) that gives a black check at 4.1:1. Proposed: picked against the swatch itself (white, 5.2:1)."""
    c = "#2563eb"
    ink = "#ffffff" if proposed else "#000000"
    return custom_review(390, False, chosen=c, ink=ink)


def sizes_review(proposed):
    """4. Sizes typed by hand in Settings: the link icon (15 px; proposed the 17 px icon size, as the › beside it) and the
    group headers' letter spacing (0.08 em; the spec's header has none). The 1 px row divider stays and goes to the spec."""
    f = settings()
    html = "".join(f.o)
    if proposed:
        html = html.replace("letter-spacing:.08em;", "")
        html = html.replace(f"<span style='color:{f.c['text']['quaternary']};font-size:15px'>↗</span>", icon("external", 17, color=f.c["text"]["quaternary"]))
    else:
        html = html.replace(f"<span style='color:{f.c['text']['quaternary']};font-size:15px'>↗</span>", icon("external", 15, color=f.c["text"]["quaternary"]))
    f.o = [html]
    return f


# ---- Collections (owner 2026-12-17: "mock up collections"). Bale's spec: a library's Collections is a grid page (title =
# the library's name, "N collections", no controls, collection posters at the rail's size, captions as other grids, no
# badges), reached from the library menu (Browse, Collections; ui-components Top-bar menu); an admin's shelves start new
# rows; a collection opens a grid page of its titles (ui-pages B.2 item 2). Silo's Android app: the library's section
# menu lists Browse and Collections (only when the library has some) above the libraries (LibrarySectionMenu); Home
# shows the server's collections rows; a title page shows the collection it is in (ItemCollectionsRail: one collection,
# its other titles under its name; several, an "Also in" row of collections). Silo's web app opens a collection on a
# hero with its backdrop, name and description (CollectionPageHero.tsx).
COLS = ["Harbor Trilogy", "Night Trains", "The Mapmakers", "Comet Season", "Family Night", "Old Ferries", "Coastal Noir",
        "Summer Kites", "Glass Houses", "Late Rivers", "Lamplight", "Winter Stories"]
SHELVES = [("Franchises", [0, 1, 2, 3]), ("Moods", [4, 6, 10]), (None, [5, 7, 8, 9, 11])]
GRID_ICON = ("<svg width='17' height='17' viewBox='0 0 24 24' fill='currentColor' style='flex:none'><rect x='3' y='3' width='8' height='8' rx='1'/>"
             "<rect x='13' y='3' width='8' height='8' rx='1'/><rect x='3' y='13' width='8' height='8' rx='1'/><rect x='13' y='13' width='8' height='8' rx='1'/></svg>")
SHELF_ICON = ("<svg width='17' height='17' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' style='flex:none'>"
              "<path d='m16 6 4 14'/><path d='M12 6v14'/><path d='M8 8v12'/><path d='M4 4v16'/></svg>")
HARBOR = [3, 9, 14]  # the trilogy's three films (Slow Comet first)


def col_card(f, x, y, k, dim=False):
    w = f.t["slots"]["poster"]["width"]
    f.card(x, y, w, f.p["grid_art"], "poster", 20 + k, COLS[k])
    if dim:
        f.o[-2] = f.o[-2].replace("style='", "style='opacity:.35;", 1)
        f.o[-1] = f.o[-1].replace("style='", "style='opacity:.35;", 1)


def home_collections():
    f = Phone()
    y = f.p["content_top"]
    y = f.row(y, "wide", f.s("home_section_continueWatching"), [3, 6], ["Slow Comet", "Juniper Station"], [f.s("shell_card_minutesLeft", 54), "S02E04 · " + f.s("shell_card_minutesLeft", 21)], [.46, .6])
    slot = f.p["row"]["poster"]
    y = f.heading(y, "Collections", explore=True)
    for i in range(slot["count"] + 1):
        f.card(f.L + i * slot["pitch"], y, slot["width"], f.p["row_art"]["poster"], "poster", 20 + i, COLS[i])
    y += f.p["row_art"]["poster"] + f.S + f.x["body"]["line"] + f.G
    f.row(y, "poster", f.s("home_section_recentlyAdded"), [0, 1, 2], badges=True, explore=True)
    f.header(scrim=True)
    f.tabs(0)
    return f


def lib_title(f, label, count, shelf=None):
    tail = f"<div style='flex:1'></div><div style='{f.font('caption')}text-transform:uppercase;letter-spacing:.26em;color:{f.c['text']['quaternary']};white-space:nowrap'>{E(shelf)}</div>" if shelf else ""
    f.a(f.L, f.p["content_top"], f.cw, f.x["page_title"]["line"], f"display:flex;align-items:center;gap:{f.S}px;",
        f"<div style='{f.font('page_title', 700)}'>{E(label)}</div><div>{icon('chevron-down', 17)}</div><div style='{f.font('body')}color:{f.c['text']['quaternary']}'>{E(count)}</div>{tail}")


def lib_collections(shelves="headings", scrolled=False):
    """A library's Collections. shelves: 'headings' (a phone heading over each shelf) or 'title' (the spec's TV rule:
    no headings, the shelf of the top row named on the title line)."""
    f = Phone()
    f.glow = True
    slots = f.t["slots"]["poster"]
    top = f.p["content_top"]
    grid_y = top + f.x["page_title"]["line"] + f.G
    pitch = f.p["grid_art"] + f.S + f.x["body"]["line"] + f.p["grid_row_gap"]
    mark, y = len(f.o), grid_y - (pitch * 1.5 if scrolled else 0)
    top_shelf = None
    for name, ks in SHELVES:
        if shelves == "headings" and name:
            f.a(f.L, y, f.cw, None, f.font("heading", 600), E(name))
            y += f.t["heading_to_art"]
        elif shelves == "headings":  # the unnamed rest: a heading line keeps it apart
            f.a(f.L, y, f.cw, None, f.font("heading", 600) + f"color:{f.c['text']['tertiary']}", "More collections")
            y += f.t["heading_to_art"]
        for i, k in enumerate(ks):
            r, col = divmod(i, slots["count"])
            yy = y + r * pitch
            if top_shelf is None and yy + f.p["grid_art"] > grid_y:
                top_shelf = name
            col_card(f, slots["left_positions"][col], yy, k)
        y += ((len(ks) - 1) // slots["count"] + 1) * pitch
        if shelves == "headings":
            y += f.G - f.p["grid_row_gap"]
    inner = "".join(f.o[mark:])
    del f.o[mark:]
    m = f"linear-gradient(transparent {grid_y - f.M}px,#000 {grid_y}px)"
    f.o.append(f"<div style='position:absolute;inset:0;-webkit-mask-image:{m};mask-image:{m}'>{inner}</div>")
    f.header()
    lib_title(f, "Movies", "12 collections", top_shelf if shelves == "title" else None)
    f.tabs(1)
    return f


def check_rows(f, rows):
    out = ""
    for glyph, label, on in rows:
        mark = icon("check", 20, stroke=2.5, color=ACC["text"]) if on else ""
        out += (f"<div style='height:{f.t['button_height']}px;display:flex;align-items:center;gap:{f.M}px;padding:0 {f.M}px;{f.font('body')}color:{ACC['text'] if on else '#fff'}'>"
                f"{glyph}<span style='flex:1'>{E(label)}</span>{mark}</div>")
    return out


def library_menu(on="Browse"):
    f = library() if on == "Browse" else lib_collections()
    eyebrow = f"<div style='{f.font('caption')}text-transform:uppercase;letter-spacing:.26em;color:{f.c['text']['quaternary']};padding:{f.M}px {f.M}px {f.S}px;border-top:1px solid rgba(255,255,255,.12);margin-top:{f.S}px'>Libraries</div>"
    body = (check_rows(f, [(GRID_ICON, "Browse", on == "Browse"), (SHELF_ICON, "Collections", on == "Collections")]) + eyebrow
            + check_rows(f, [(icon("film", 17), "Movies", True), (icon("tv", 17), "TV Shows", False), (icon("film", 17), "Documentaries", False)]))
    sheet(f, "Movies", body)
    return f


def collection_page(hero=False, shuffle=None):
    """shuffle: None, "button" (a Shuffle button under the description, as Silo's web hero) or "bar" (an icon in the top bar, as Android)."""
    f = Phone()
    f.glow = not hero
    grid = f.t["slots"]["poster"]
    top = f.p["content_top"]
    if hero:
        d = f.p["detail"]
        f.o.append(f"<div style='position:absolute;left:0;top:0;width:{f.W}px;height:{d['meta_top']}px;overflow:hidden'>{art(31, 640, 560)}"
                   f"<div style='position:absolute;inset:0;background:linear-gradient(rgba(12,13,16,.35) 0,transparent {top}px,transparent {d['logo_top'] - f.M}px,rgba(12,13,16,.85) {d['logo_bottom']}px,{f.bg} 100%)'></div></div>")
        f.a(f.L, d["logo_top"], f.cw, d["logo_bottom"] - d["logo_top"], "display:flex;flex-direction:column;justify-content:flex-end;",
            f"<div style='{f.font('caption')}text-transform:uppercase;letter-spacing:.26em;color:{f.c['text']['secondary']};margin-bottom:{f.S}px'>Collection</div>"
            "<div style='font-weight:900;font-size:40px;line-height:40px;letter-spacing:-.04em'>Harbor Trilogy</div>")
        f.a(f.L, d["meta_top"], f.cw, None, f.font("body") + "display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;",
            "Three winters on the same frozen coast: a comet, a ferry that never sails, and the light that only shows on the longest night.")
        y = d["meta_top"] + 3 * f.x["body"]["line"] + f.G
    else:
        f.a(f.L, top, f.cw, None, f.font("page_title", 700), "Harbor Trilogy")
        y = top + f.x["page_title"]["line"] + f.M
    if shuffle == "button":
        y += f.S
        f.a(f.L, y, f.cw, None, "", f.button("Shuffle", "shuffle", f.cw))
        y += f.t["button_height"] + f.M
    f.a(f.L, y, f.cw, f.x["heading"]["line"], f"display:flex;align-items:center;{f.font('body')}color:{f.c['text']['tertiary']};", "3 titles")
    y += f.x["heading"]["line"] + f.M
    for i, k in enumerate(HARBOR):
        f.card(grid["left_positions"][i], y, grid["width"], f.p["grid_art"], "poster", k, TITLES[k], badge=["4K", "1080P", "1080P"][i])
    f.backbar()
    if shuffle == "bar":
        bar = f.p["bar"]
        f.a(f.R - f.t["tab_height"], bar["top"], None, bar["height"], "display:flex;align-items:center;", f.circle("shuffle"))
        f.fixed.append(f.o.pop())
    return f


# ---- Shuffle (owner 2026-12-17: "mock up Shuffle for collections and series"). Silo's server picks every title
# (/api/v2/shuffles: scopes library, series, season, library_collection, user_collection; current and next). Silo's
# web app: a Shuffle button on a collection's hero (CollectionPageHero.tsx); Android: a Shuffle icon in a collection's
# top bar, "Shuffle Series" and "Shuffle Season N" in a series' overflow (SeriesDetailContent.kt), and in the player the
# Up Next card says what it shuffles, with Pick Another and Stop shuffling (PlayerNextUpScreen.kt).
def series_more_shuffle():
    f = series()
    sheet(f, "Juniper Station", menu_rows(f, [("rotate-ccw", "Play from the start"), ("film", "Trailer"), ("shuffle", "Shuffle series"),
                                              ("shuffle", "Shuffle Season 2")]))
    return f


def player_shuffle(card=True, series=False):
    """The upright player near the end of a shuffled title, its Up Next card naming the next pick."""
    f = Phone()
    f.bg = "#000"
    vh = f.W * 9 / 16
    vy = (f.H - vh) / 2
    f.a(0, vy, f.W, vh, "overflow:hidden", art(9 if not series else 5, 640, 360))
    bar = f.p["bar"]
    eb = "Juniper Station · S02E07" if series else ""
    name = "Ember Road" if series else "Half a Meridian"
    top = (f"<div style='{f.font('caption')}letter-spacing:.2em;text-transform:uppercase;color:{f.c['text']['tertiary']}'>{eb}</div>" if eb else "")
    f.a(f.L, bar["top"], f.cw, bar["height"], f"display:flex;align-items:center;gap:{f.M}px",
        f.circle("chevron-left") + f"<div style='min-width:0'>{top}<div style='{f.font('heading', 600)}white-space:nowrap'>{name}</div></div>")
    # the seek line and the time, as the player draws them near the end; f.BOT is the safe bottom line
    ly = f.BOT - 70
    f.a(f.L, ly - 22, f.cw, 17, f"display:flex;justify-content:space-between;{f.font('caption')}color:#fff", "<span>1:41:12</span><span>-0:24</span>")
    f.a(f.L, ly, f.cw, 4, "border-radius:2px;background:rgba(255,255,255,.3)", f"<div style='width:97%;height:100%;border-radius:2px;background:{f.accent}'></div>")
    if card:
        w = f.cw
        scope = "Season 2" if series else "Harbor Trilogy"
        nxt = ("S02E03 · Copper Wire" if series else "The Last Tollkeeper")
        pic = art(14 if not series else 3, 320, 180)
        btn = lambda label, primary: (f"<div style='flex:1;height:{f.t['button_height']}px;border-radius:22px;display:grid;place-items:center;{f.font('body', 600)}"
                                      f"background:{'#fff' if primary else 'rgba(255,255,255,.1)'};color:{'#111' if primary else '#fff'}'>{label}</div>")
        body = (f"<div style='display:flex;gap:{f.M}px;align-items:center'><div style='width:120px;aspect-ratio:16/9;border-radius:{f.t['radius']['card']}px;overflow:hidden;flex:none'>{pic}</div>"
                f"<div style='min-width:0'><div style='display:flex;align-items:center;gap:6px;{f.font('caption')}letter-spacing:.2em;text-transform:uppercase;color:{f.c['text']['tertiary']}'>{icon('shuffle', 13)}<span style='white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>Shuffling {E(scope)}</span></div>"
                f"<div style='{f.font('heading', 600)}white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>{E(nxt)}</div></div></div>"
                f"<div style='display:flex;gap:{f.S}px;margin-top:{f.M}px'>{btn('Play · 8', True)}{btn('Pick another', False)}</div>"
                f"<div style='text-align:center;{f.font('body', 500)}color:{f.c['text']['secondary']};margin-top:{f.M}px'>Stop shuffling</div>")
        f.a(f.L, ly - 22 - f.M - 214, w, None, f"background:{f.c['surface']['panel']};border-radius:{f.t['radius']['panel']}px;padding:{f.M}px;box-shadow:0 13px 44px rgba(0,0,0,.6);box-sizing:border-box", body)
    return f


def movie_collection():
    """Slow Comet scrolled to its rows: the collection it is in, its other titles under the collection's name."""
    f = Phone()
    y = f.p["content_top"] + f.S
    y = f.row(y, "cast", f.s("detail_cast"), [11, 12, 13], ["Mira Okafor", "Jon Sandvik", "Lena Ruiz"], ["Ines", "Tomas", "Harbor master"], count="24")
    slot, h = f.p["row"]["poster"], f.p["row_art"]["poster"]
    y = f.heading(y, "Harbor Trilogy", explore=True)
    for i, k in enumerate([9, 14]):  # the collection's other two films
        f.card(f.L + i * slot["pitch"], y, slot["width"], h, "poster", k, TITLES[k], badge=["1080P", "1080P"][i])
    y += h + f.S + f.x["body"]["line"] + f.G
    f.row(y, "poster", f.s("detail_moreLikeThis"), [0, 5, 13], badges=True)
    f.o.append(f"<div style='position:absolute;left:0;right:0;top:0;height:{f.p['content_top']}px;background:linear-gradient({f.bg} 85%,transparent)'></div>")
    f.backbar()
    f.a(f.L + f.t["tab_height"] + f.M, f.p["bar"]["top"], None, f.p["bar"]["height"], "display:flex;align-items:center;" + f.font("heading", 600), "Slow Comet")
    return f


# ---- Requests (Bale spec ui-pages B.2 items 11 and 12, behavior-spec PM-Req / PM-ReqList; owner 12-16). On the TV the
# Requests page is a landing whose hero follows the focused card and carries the request's status. Phones have no focus
# and Mobale's Home has no hero (owner's choice A), so the page is pushed like History: a page title, then the rows, and
# each of your own requests shows its status under its title, as Bale's request poster (RequestStatusView) and Silo's
# My Requests list do. Request Detail is the movie page with the request parts in place of playback.
REQ_MINE = [(5, "Pending"), (12, "On the way"), (1, "Declined")]


def req_mine_row(f, y, states=None):
    slot, h = f.p["row"]["poster"], f.p["row_art"]["poster"]
    y = f.heading(y, "Your requests")
    for i, (k, st) in enumerate(REQ_MINE + [(15, "Pending")]):
        x = f.L + i * slot["pitch"]
        f.card(x, y, slot["width"], h, "poster", k, TITLES[k], state=(states or {}).get(i))
        bad = st == "Declined"
        f.a(x, y + h + f.S + f.x["body"]["line"], slot["width"], None,
            f.font("caption") + f"color:{f.c['destructive']['dark'] if bad else f.c['text']['quaternary']};white-space:nowrap;overflow:hidden;text-overflow:ellipsis", st)
    return y + h + f.S + f.x["body"]["line"] + f.x["caption"]["line"] + f.G


def requests_page(empty=False, hold=False):
    f = Phone()
    f.glow = True
    top = f.p["content_top"]
    f.a(f.L, top, f.cw, None, f.font("page_title", 700), "Requests")
    y = top + f.x["page_title"]["line"] + f.M
    if empty:
        mid = (y + f.BOT) / 2
        f.a(f.L, mid - 60, f.cw, None, "text-align:center;", f"<div style='color:{f.c['text']['tertiary']};display:flex;justify-content:center'>{icon('inbox', 34)}</div>"
            f"<div style='{f.font('heading', 600)}margin-top:{f.M}px'>Nothing here yet</div>"
            f"<div style='{f.font('body')}color:{f.c['text']['tertiary']};margin-top:{f.S}px'>Use Search to find a movie or series to request</div>")
    else:
        y = req_mine_row(f, y, {0: "pressed"} if hold else None)
        y = f.row(y, "poster", "Trending", [9, 3, 14, 6], states=[None, "watched", None, None])
        f.row(y, "poster", "Upcoming movies", [10, 0, 13, 7])
    f.backbar()
    if hold:
        sheet(f, TITLES[5], menu_rows(f, [("x", "Cancel request")]), hint="Requested Dec 14 · Pending · 1080p")
    return f


def requests_menu():
    return profile_menu([("history", "History"), ("inbox", "Requests"), ("settings", "Settings"), ("users", "Switch profile"), ("log-out", "Sign out")])


def toast(f, line, sub=None):
    """The spec's toast (ui-components B.3 item 6) in the top bar's row, right edge on the content edge."""
    bar = f.p["bar"]
    s = f"<div style='{f.font('caption')}color:rgba(255,255,255,.7)'>{E(sub)}</div>" if sub else ""
    f.fixed.append(f"<div style='position:absolute;right:{f.L}px;top:{bar['top'] + bar['height'] / 2}px;transform:translateY(-50%);display:flex;gap:{f.S + 4}px;align-items:center;"
                   f"background:{f.c['surface']['panel']};border-radius:8px;padding:{f.S}px {f.M}px;box-shadow:0 13px 44px rgba(0,0,0,.6);border-left:4px solid {f.accent}'>"
                   f"<span style='color:{f.accent};display:flex'>{icon('check', 17, 2.4)}</span><div><div style='{f.font('body', 600)}'>{E(line)}</div>{s}</div></div>")


def request_detail(state="new"):
    """state: new, sent (toast, your request pending), theirs (someone else's request, followed)."""
    f = Phone()
    d = f.p["detail"]
    credit = "Directed by Ada Lindqvist"
    facts = {"new": credit, "sent": f"Requested today · 1080p", "theirs": f"{credit} · Requested by another member"}[state]
    f.detail("Winter Ferry", 5, ["2025", "1 h 52 min", "PG-13", "Drama"], SYN, facts, "Request")
    # no playback: the button and the circles give way to the request's own row (B.2 item 11)
    f.o.pop(-3)  # the actions row
    f.o.pop(-3)  # the Play button
    h = f.t["button_height"]
    pill = lambda glyph, label: (f"<div style='width:{f.cw}px;height:{h}px;border-radius:{h / 2}px;background:rgba(255,255,255,.06);display:flex;gap:{f.S}px;align-items:center;"
                                 f"justify-content:center;{f.font('body', 600)}color:{f.c['text']['secondary']}'>{icon(glyph, 15)}{E(label)}</div>")
    if state == "new":
        first, second = f.button("Request", "plus", f.cw), None
    elif state == "sent":
        first, second = pill("clock", "Requested · Pending"), f.button("Cancel request", "x", f.cw, primary=False)
    else:
        first, second = pill("download", "On the way"), f.button("Stop notifying me", "bell-off", f.cw, primary=False)
    f.a(f.L, d["play_top"], f.cw, None, "", first)
    if second:
        f.a(f.L, d["actions_top"], f.cw, None, "", second)
    f.row(f.p["line"], "poster", "More like this", [7, 2, 11, 4], states=[None, "watched", None, None])
    f.backbar()
    if state == "sent":
        toast(f, "Request sent", "Winter Ferry")
    return f


# ---- The server doesn't answer (Bale spec ui-components B.3 item 8, decision 72). A phone's bar has two buttons at its
# end, Search and the profile: the pill is a gap left of both, where the phone's toasts are too.
def bar_buttons(f):
    """From the screen's edge to the gap before the top bar's own two buttons."""
    return f.L + 2 * f.t["tab_height"] + f.p["touch_gap"] + f.M


def offline_pill(f, words="Offline mode", style=""):
    """The spec's pill; without words the icon alone, as round as the bar's buttons."""
    u, d = f.t["u"], f.t["tab_height"]
    pad = f"padding:0 {6 * u}px 0 {5 * u}px;" if words else f"width:{d}px;"
    text = f"<span style='{f.font('body', 600)}white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>{E(words)}</span>" if words else ""
    return (f"<div style='box-sizing:border-box;height:{d}px;min-width:0;{pad}display:flex;gap:{3 * u}px;align-items:center;justify-content:center;background:rgba(58,31,34,.94);"
            f"border-radius:{d / 2}px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);{style}'>{icon('cloud-off', f.t['top_bar_icon_size'])}{text}</div>")


def offline(state="bar", **kw):
    """state: bar (the TV's place), short (there, with no room for the words), toast (a short notice in its place),
    menu (above the bottom menu, as Silo's phone app has it)."""
    f = home(**kw)
    bar = f.p["bar"]
    room = lambda what: (f"<div style='position:absolute;left:{f.L}px;right:{bar_buttons(f)}px;top:{bar['top']}px;height:{bar['height']}px;display:flex;gap:{f.M}px;align-items:center'>"
                         f"<div style='visibility:hidden'>{f.wordmark()}</div>{what}</div>")  # the hidden wordmark keeps its own room
    if state == "toast":
        f.fixed.append(room(f"<div style='margin-left:auto;display:flex;gap:{f.S + f.t['u']}px;align-items:center;background:{f.c['surface']['panel']};border-radius:{2 * f.t['u']}px;padding:{f.S}px {f.M}px;"
                            f"box-shadow:0 13px 44px rgba(0,0,0,.6);border-left:{f.t['u']}px solid {f.accent}'><span style='color:{f.accent};display:flex'>{icon('info', f.x['body']['size'])}</span>"
                            f"<div style='{f.font('body', 600)}'>Can\u2019t reach the server.</div></div>"))
    elif state == "menu":
        f.fixed.append(f"<div style='position:absolute;left:{f.L}px;right:{f.L}px;top:{f.p['tabs']['top'] - f.S - f.t['tab_height']}px'>{offline_pill(f, 'Offline mode - tap to retry')}</div>")
    else:
        f.fixed.append(room(offline_pill(f, None if state == "short" else "Offline mode", "margin-left:auto;")))
    return f


# ---- Upcoming and missing episodes in a series' row (Bale spec behavior-spec PM-Series-11, ui-components B.4, decision 61).
# On a phone nothing has focus: the date is on the card, and a tap on an episode that isn't here does nothing, as Select
# on the TV. A tap on "6 missing" puts its episodes in its place.
def gone_card(f, x, y, seed, over, line, title, sub, missing=False, still=False):
    """The spec's date card: the still at 33 %, or the wide art blurred and at 50 %; gray when missing."""
    slot, h = f.p["row"]["wide"], f.p["row_art"]["wide"]
    w, u = slot["width"], f.t["u"]
    look = f"brightness({.33 if still else .5})" + ("" if still else f" blur({2 * u}px)") + (" grayscale(1)" if missing else "")
    one = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
    f.a(x, y, w, h, f"border-radius:{f.t['radius']['card']}px;overflow:hidden;background:rgba(255,255,255,.06)",
        f"<div style='position:absolute;inset:0;filter:{look}'>{art(seed, 320, 180)}</div>"
        f"<div style='position:absolute;inset:0;padding:0 {f.S}px;display:flex;flex-direction:column;justify-content:center;gap:{u}px;text-align:center'>"
        f"<div style='{f.font('heading', 600)}{one}'>{E(over)}</div><div style='{f.font('body')}color:{f.c['text']['secondary']};{one}'>{E(line)}</div></div>")
    f.a(x, y + h + f.S, w, None, "", f"<div style='{f.font('body')}color:{f.c['text']['tertiary']};{one}'>{E(title)}</div><div style='{f.font('caption')}color:{f.c['text']['quaternary']};{one}'>{E(sub) or '&nbsp;'}</div>")


def episodes_gone(state):
    """state: airing (the next one is here, the one after isn't out yet), run (a season with a gap), open (the run tapped)."""
    f = Phone()
    y = f.p["line"]
    cy = y + f.t["tab_height"] + f.M
    slot, h = f.p["row"]["wide"], f.p["row_art"]["wide"]
    at = lambda i: f.L + i * slot["pitch"]
    tabs = lambda on: f.pills(y, [f.pill(f"Season {n}", sel=n == on, shade=.4 if n == 2 else None) for n in (1, 2, 3, 4)])
    if state == "airing":
        episode_hero(f, 4, True)
        tabs(2)
        f.card(at(0), cy, slot["width"], h, "wide", 4, "4 All Hands", "21 min left", .6, "picked", play=True)
        gone_card(f, at(1), cy, 6, "In 7 days", "Tue, Jan 5", "5 Thin Ice", "")
    else:
        episode_hero(f, 4, True)
        tabs(3)
        if state == "run":
            f.card(at(0), cy, slot["width"], h, "wide", 3, "3 Copper Wire", "48 min")
            gone_card(f, at(1), cy, 5, "6 missing", "Oct 18 \u2013 Nov 22, 2024", "4\u20139 Show all", "", missing=True, still=True)
        else:
            gone_card(f, at(0), cy, 5, "Missing", "Aired Oct 18, 2024", "4 The Long Platform", "", missing=True, still=True)
            gone_card(f, at(1), cy, 11, "Missing", "Aired Oct 25, 2024", "5 Second Thaw", "", missing=True, still=True)
    f.backbar()
    return f


# ---- Episodes in Settings and Auto-play next in the player (Bale spec ui-pages Settings: Playback, Episodes and Audio;
# behavior-spec PL-11, PL-12, PM-Settings-7). A phone's Settings has one page, so they are groups on it.
EPISODES = [("Next episode", "Profile setting \u00b7 Auto-play", "\u203a", "What happens when an episode ends."),
            ("Skip intros", "Profile setting \u00b7 Ask", "\u203a", "Ask shows a button for 10 seconds."),
            ("Skip credits", "Profile setting \u00b7 Off", "\u203a", "On goes straight past the credits.")]
NEXT = [("Use profile setting", "Auto-play. The same on every device."), ("Auto-play", "The next episode starts after a countdown."),
        ("Ask", "The next episode is offered, and waits for you."), ("Off", "The player closes when the episode ends.")]


def choice_rows(f, choices, chosen):
    bh, ter, rows = f.t["button_height"], f.c["text"]["quaternary"], ""
    for i, (label, note) in enumerate(choices):
        on = i == chosen
        mark = icon("check", 20, stroke=2.5, color=ACC["text"]) if on else ""
        div = "border-top:1px solid rgba(255,255,255,.12);" if i else ""
        rows += (f"<div style='padding:0 {f.M}px;{div}'><div style='height:{bh}px;display:flex;align-items:center;gap:{f.S}px;{f.font('body')}'>"
                 f"<span style='flex:1;color:{ACC['text'] if on else '#fff'}'>{E(label)}</span>{mark}</div>"
                 f"<div style='{f.font('caption')}color:{ter};margin:-{f.S}px 0 {f.M - f.S}px'>{E(note)}</div></div>")
    return rows


def settings_episodes(pick=False):
    language = ("Audio language", "Original language", "\u203a", "The sound a title starts with, when it has it.")
    groups = [GROUPS[0], ("Audio", [language, ("Dolby and DTS sound", SOUND[0][0], "\u203a", SOUND_NOTE)]), ("Episodes", EPISODES), *GROUPS[1:]]
    f = settings(groups=groups)
    if pick:
        sheet(f, "Next episode", choice_rows(f, NEXT, 0), "This phone's choice; other devices keep theirs.")
    return f


def player_more():
    """The player's More menu upright, with the new row."""
    f = Phone()
    f.bg = "#000"
    vh = f.W * 9 / 16
    f.a(0, (f.H - vh) / 2, f.W, vh, "overflow:hidden", art(5, 640, 360))
    groups = [("Picture", [("Picture size", "Fit"), ("Speed", "Normal")]), ("Subtitles", [("Size", "Normal"), ("Timing", "0.0 s")]),
              ("This session", [("Sleep timer", "Off"), ("Auto-play next", "On"), ("Skip intros", "Ask"), ("Playback info", None)])]
    body = ""
    for name, rows in groups:
        body += f"<div style='{f.font('caption')}letter-spacing:.2em;text-transform:uppercase;color:{f.c['text']['tertiary']};margin-top:{f.M}px'>{name}</div>"
        body += "".join(f"<div style='height:{f.t['button_height']}px;display:flex;align-items:center;gap:{f.S}px;{f.font('body')}'><span style='flex:1'>{E(k)}</span>"
                        + (f"<span style='color:{f.c['text']['tertiary']}'>{E(v)}</span>" if v else "") + "</div>" for k, v in rows)
    f.fixed.append(f"<div style='position:absolute;left:0;right:0;bottom:0;padding:{70 + f.M}px {f.L}px {f.H - f.BOT + f.S}px;background:linear-gradient(transparent,rgba(0,0,0,.82) 70px)'>"
                   f"<div style='{f.font('heading', 600)}'>Playback</div>{body}</div>")
    return f


def zoom(f, label, x, y, w, h, z=3):
    """A close look at part of a phone, z times larger."""
    inner = f.out("").split("<div class=cap></div>", 1)[1].rsplit("</div>", 1)[0]
    return (f"<div class=ph><div class=cap>{E(label)}</div><div style='width:{w * z}px;height:{h * z}px;overflow:hidden;border-radius:12px;position:relative'>"
            f"<div style='position:absolute;left:0;top:0;transform:scale({z}) translate(-{x}px,-{y}px);transform-origin:0 0'>{inner}</div></div></div>")


SHEETS = {
    "settings": lambda: [profile_menu().out("1 Profile menu: Settings"), settings().out("2 A: a note under each row"), settings("group").out("2 B: a note under each group"),
                         accent_sheet().out("3 Accent colour"), custom_sheet().out("4 Custom accent")],
    "settings-sound": lambda: [settings(groups=sound_groups(SOUND[0][0])).out("1 Settings: Audio"), sound_sheet().out("2 Tap the row"),
                               settings(groups=sound_groups(SOUND[1][0])).out("3 On the server")],
    "settings-about": lambda: [licences().out("5 Licences"), privacy().out("6 Privacy")],
    "rails": lambda: [home().out("A: two across (recommended)"), big(home).out("B: one across"), series_scrolled().out("A: a series"), big(series_scrolled).out("B: a series")],
    "calendar": lambda: [calendar().out("1 Opens on today"), calendar(first=7).out("2 The whole week"), calendar(month=True).out("3 Tap the month"), calendar(quiet=True).out("4 A quiet week")],
    "foryou": lambda: [foryou().out("1 Recommended"), foryou("watch").out("2 Watchlist"), foryou("fav").out("3 Favorites"), foryou("watch", empty=True).out("4 Nothing saved yet")],
    "history": lambda: [history_menu().out("A1 Profile menu: History (the spec's place)"), history_page().out("A2 History, a page of its own"),
                        foryou(history=True).out("B1 For You with a fourth pill"), foryou("hist", history=True).out("B2 History in For You")],
    "versions": lambda: [version_more().out("1 Tap …: the cut and the file that will play"), version_pick().out("2 Tap Version"),
                         version_more("1080p", details="Ada Lindqvist · English 5.1 · Subtitles off · HD").out("3 After choosing 1080p (details line: HD)"),
                         version_pick(title="Edition", choices=EDITIONS).out("4 Tap Edition (only when there are cuts)")],
    "tracks": lambda: [tracks_more().out("1 Tap …: Audio and Subtitles come first"), version_pick(title="Audio", choices=AUDIO).out("2 Tap Audio"),
                       version_pick(title="Subtitles", choices=SUBS).out("3 Tap Subtitles"),
                       movie(details="Ada Lindqvist · French 5.1 · Subtitles Spanish · 4K").out("4 Chose French and Spanish")],
    "person": lambda: [person().out("A person"), person(bare=True).out("No photo, no biography")],
    "search": lambda: [search().out("1 Just opened"), search("results").out("2 Results"), search("scrolled").out("3 Scrolled"), search("none").out("4 Nothing found")],
    "search-request": lambda: [search_request().out("1 Under the results"), search_request("none").out("2 Nothing in the library, still typing"),
                               search_request("filter").out("3 The last filter: Request")],
    "home": lambda: [home().out("A (recommended)"), home(hero=True).out("B: with Bale's hero"), home(menu_top=True).out("C: menu at the top")],
    "library": lambda: [library().out("Movies"), library(scrolled=True, letters=True).out("Scrolled, letters open"), library(empty=True).out("Nothing matches the filters")],
    "detail": lambda: [movie().out("Movie"), series().out("Series"), series_scrolled().out("Series, scrolled")],
    "episode-tap": lambda: [episodes_open().out("1 Opens on the next episode", 180), episodes_picked().out("2 Tap episode 5: chosen; tap again to play", 180),
                            episodes_more().out("3 More: from the start", 180), episodes_hold().out("4 Press and hold an episode", 180)],
    "episodes": lambda: [series_scrolled().out("A: side to side (recommended)"), series_scrolled(listed=True).out("B: list")],
    "episode-menu": lambda: [home_hold(False).out("1 Today: hold the episode on Home"), home_hold(True).out("2 Proposed: with Add to watchlist"),
                             episodes_hold().out("3 The series page today", 180)],
    "review-accent": lambda: [accent_review(False).out("1 Today: Server outlined, like keyboard focus"), accent_review(True).out("1 Proposed: Server carries the check"),
                              check_review(False).out("3 Today: black check on blue 600, 4.1:1"), check_review(True).out("3 Proposed: white check, 5.2:1")],
    "review-custom": lambda: [custom_review(320, False).out("2 Today at 320 wide: squashed"), custom_review(320, True).out("2 Proposed at 320 wide"),
                              custom_review(390, False).out("2 At 390 wide: unchanged (big ones fit)")],
    "review-sizes": lambda: [sizes_review(False).out("4 Today"), sizes_review(True).out("4 Proposed"),
                             zoom(sizes_review(False), "Today, 2x: 15 px link icon, spaced-out headers", 0, 505, 390, 180, 2),
                             zoom(sizes_review(True), "Proposed, 2x: 17 px, as the › beside it", 0, 505, 390, 180, 2)],
    "collections": lambda: [home_collections().out("1 Home: the server's collections row"), library_menu().out("2 Tap the library's name"),
                            lib_collections().out("3 Collections, an admin's shelves as headings"), collection_page().out("4 Tap a collection")],
    "collections-options": lambda: [lib_collections().out("Shelves A: a heading over each (proposed)"), lib_collections("title", True).out("Shelves B: the shelf named on the title line"),
                                    collection_page().out("Collection A: the spec's grid page"), collection_page(True).out("Collection B: with a hero, as Silo's web"),
                                    movie_collection().out("A title page: the collection it's in")],
    "shuffle": lambda: [collection_page(True, "button").out("1 A collection: Shuffle under its description"), series_more_shuffle().out("2 A series: in its …"),
                        player_shuffle().out("3 Near the end: the next pick"), player_shuffle(series=True).out("4 A season shuffled")],
    "shuffle-options": lambda: [collection_page(True, "button").out("A: a Shuffle button (Silo's web)"), collection_page(True, "bar").out("B: an icon in the top bar (Silo's Android)")],
    "requests": lambda: [requests_menu().out("1 Profile menu: Requests"), requests_page().out("2 Requests: yours first, then the server's"),
                         requests_page(hold=True).out("3 Press and hold your request"), requests_page(empty=True).out("4 Nothing requested, nothing to discover")],
    "request-detail": lambda: [request_detail().out("1 A title not in the library"), request_detail("sent").out("2 Tap Request"),
                               request_detail("theirs").out("3 Someone else asked for it")],
    "episodes-gone": lambda: [episodes_gone("airing").out("1 The next one isn't out yet", 180), episodes_gone("run").out("2 A gap in a season", 180),
                              episodes_gone("open").out("3 Tap \u201c6 missing\u201d", 180)],
    "settings-episodes": lambda: [settings_episodes().out("1 Settings: Audio language, Episodes"), settings_episodes(True).out("2 Tap Next episode"), player_more().out("3 The player's menu: Auto-play next")],
    "offline": lambda: [offline().out("A: in the top bar, as on the TV"), offline("menu").out("B: above the menu, as Silo\u2019s phone app"),
                        offline("toast").out("A: a short notice takes its place, 4 s"), offline("short", w=320, h=568, top=20, bottom=0).out("A at 320 wide: icon alone")],
    "states": lambda: [states().out("Touch"), menu().out("Press and hold a card")],
    "loading": lambda: [home(loading=True).out("Home"), library(loading=True).out("Library"), movie(loading=True).out("Detail")],
    "languages": lambda: [series("bg", lines=1).out("Bulgarian (longest button)"), movie("el", lines=2).out("Greek (longest caption)"), home(lang="ar").out("Arabic (mirrored)")],
    "sizes": lambda: [series(w=320, h=568, top=20, bottom=0).out("Smallest, 320 wide"), series(w=360, h=740, top=24, bottom=0).out("Common Android, 360"), library(w=430, h=932, top=59, bottom=34).out("Largest iPhone, 430")],
}


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    fonts = (UI / "fonts").as_uri()
    for name, fn in SHEETS.items():
        phones = fn()
        import re
        ws = [int(x) for p in phones for x in re.findall(r"position:relative;width:(\d+)px;height:\d+px;border-radius:44", p)]
        hs = [int(x) for p in phones for x in re.findall(r"position:relative;width:\d+px;height:(\d+)px;border-radius:44", p)]
        w, h = sum(ws) + 30 * (len(ws) + 1), max(hs) + 80
        z = 1.6
        (out / f"{name}.html").write_text(
            f"<!doctype html><meta charset=utf-8><style>@font-face{{font-family:Inter;src:url({fonts}/InterVariable.ttf);font-weight:100 900}}@font-face{{font-family:'Plus Jakarta Sans';src:url({fonts}/PlusJakartaSans.ttf);font-weight:200 800}}"
            f"*{{margin:0;padding:0;box-sizing:border-box}}body{{zoom:{z};background:#2b2d33;font-family:Inter,sans-serif;display:flex;gap:30px;padding:20px 30px;align-items:flex-start}}.cap{{color:#fff;font:600 17px Inter;height:40px;text-align:center}}</style>" + "".join(phones))
        print(name, int(w * z), int(h * z))


if __name__ == "__main__":
    main()
