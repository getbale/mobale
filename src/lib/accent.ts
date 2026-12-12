// The accent (Bale's spec, ui-tokens.md "Accent"): the server's branding colour, or the spec's default, and the
// colours derived from it for each use. A port of the spec's accent_set (docs/ui/ui-layout-gen.py); tests/accent.test.ts
// checks the two agree.
import { ACCENT } from './tokens.ts';

export interface Accent { base: string; text: string; mark: string; tint: string; ink: string; backdrop: string }

/** "#rgb" or "#rrggbb" in lower case, else null. */
export function hex(value: string | null | undefined) {
  const v = (value ?? '').trim().toLowerCase();
  if (!/^#[0-9a-f]+$/.test(v)) return null;
  if (v.length === 4) return '#' + [...v.slice(1)].map((c) => c + c).join('');
  return v.length === 7 ? v : null;
}
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Python's round(): halves go to the even number, so the colours match the spec's to the last digit.
const round = (x: number) => {
  const f = Math.floor(x), d = x - f;
  return d > 0.5 || (d === 0.5 && f % 2 === 1) ? f + 1 : f;
};
const to = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return to(x.map((v, i) => v + (y[i]! - v) * k)); };
function luminance(h: string) {
  const f = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = rgb(h).map((v) => f(v / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}
// Python's colorsys.
function toHsv(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), v = max;
  if (min === max) return [0, 0, v];
  const s = (max - min) / max;
  const rc = (max - r) / (max - min), gc = (max - g) / (max - min), bc = (max - b) / (max - min);
  const h = r === max ? bc - gc : g === max ? 2 + rc - bc : 4 + gc - rc;
  return [(((h / 6) % 1) + 1) % 1, s, v];
}
function fromHsv(h: number, s: number, v: number) {
  if (s === 0) return [v, v, v];
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6]!;
}

/** The colours for an accent: `text` for accent text, `mark` for lines, dots and fills, `backdrop` for the glow. */
export function derive(stored?: string | null): Accent {
  const base = hex(stored) ?? ACCENT.default;
  const grounds: string[] = [...ACCENT.surfaces];
  if (ACCENT.tinted) grounds.push(...ACCENT.surfaces.map((s) => mix(s, base, ACCENT.tint)));
  const lighten = (need: number, backgrounds: string[]) => {
    for (let k = 0; k <= ACCENT.steps; k++) {
      const c = mix(base, ACCENT.toward, k / ACCENT.steps);
      if (backgrounds.every((g) => contrast(c, g) >= need)) return c;
    }
    return ACCENT.toward;
  };
  const mark = lighten(ACCENT.contrast.mark, grounds);
  const { light, dark, fallback } = ACCENT.ink;
  const w = contrast(light, mark), d = contrast(dark, mark);
  const ink = Math.max(w, d) < ACCENT.contrast.ink ? fallback : w >= d ? light : dark;
  const rule = ACCENT.backdrop;
  const [h, s, v] = toHsv(...(rgb(base).map((x) => x / 255) as [number, number, number]));
  const clipped = to(fromHsv(h!, Math.min(s!, rule.maxSaturation), Math.min(Math.max(v!, rule.minValue), rule.maxValue)).map((x) => x * 255));
  let backdrop: string = rule.toward;
  for (let k = 0; k <= ACCENT.steps; k++) {
    const c = mix(clipped, rule.toward, k / ACCENT.steps);
    if (contrast(rule.text, c) >= ACCENT.contrast.backdrop) { backdrop = c; break; }
  }
  const [r, g, b] = rgb(base);
  return { base, text: lighten(ACCENT.contrast.text, [...grounds, ...ACCENT.pills]), mark, tint: `rgba(${r},${g},${b},${ACCENT.tint})`, ink, backdrop };
}

/** Sets the accent's colours on the page; with no colour, the spec's default. */
export function apply(stored?: string | null) {
  const a = derive(stored), root = document.documentElement.style;
  root.setProperty('--acc', a.mark);
  root.setProperty('--acc-text', a.text);
  root.setProperty('--acc-ink', a.ink);
  root.setProperty('--glow', a.backdrop);
}

const KEY = 'mobale.accent';
const saved = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

/** Last time's colour for a server, for the first paint. */
export const known = (base: string) => saved()[base] ?? null;

/**
 * Takes a server's accent from its public branding (`/api/v2/theme/branding`, no sign-in needed). The spec caches it
 * per server so nothing changes colour after launch: a known server keeps last time's colour until the next start;
 * a new one takes its colour as soon as it is known.
 */
export async function useServer(base: string) {
  const known = saved();
  const had = base in known;
  apply(known[base]);
  let colour = '';
  try {
    const r = await fetch(`${base}/api/v2/theme/branding`, { credentials: 'omit', signal: AbortSignal.timeout(6000) });
    if (!r.ok) return;
    const j = await r.json();
    colour = hex(typeof j?.accent_color === 'string' ? j.accent_color : '') ?? '';
  } catch { return; }
  try { localStorage.setItem(KEY, JSON.stringify({ ...saved(), [base]: colour })); } catch { /* private browsing */ }
  if (!had) apply(colour);
}
