// Text subtitles, read by Mobale itself: the server sends WebVTT, SubRip or ASS.
export interface Cue { from: number; to: number; text: string }

const at = (h: string | undefined, m: string, s: string) => Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s.replace(',', '.'));
const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '' };
const plain = (t: string) => t.replace(/<[^>]*>|\{\\[^}]*\}/g, '').replace(/&(\w+);/g, (all, n) => ENTITY[n] ?? all).trim();

export function cues(file: string): Cue[] {
  const text = file.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const out: Cue[] = [];
  if (/^\[Script Info\]/im.test(text.slice(0, 2000))) {
    for (const [, line] of text.matchAll(/^Dialogue:\s*(.*)$/gm)) {
      const f = line!.split(',');
      const [a, b] = [f[1], f[2]].map((x) => /^\s*(\d+):(\d+):([\d.]+)/.exec(x ?? ''));
      // Drawings are shapes, not words.
      if (!a || !b || /\\p[1-9]/.test(line!)) continue;
      const words = plain(f.slice(9).join(',').replace(/\\N/gi, '\n').replace(/\\h/g, ' '));
      if (words) out.push({ from: at(a[1], a[2]!, a[3]!), to: at(b[1], b[2]!, b[3]!), text: words });
    }
  } else {
    const T = String.raw`(?:(\d+):)?(\d+):(\d+[.,]\d+)`;
    for (const block of text.split(/\n[ \t]*\n/)) {
      const m = new RegExp(String.raw`^[ \t]*${T}[ \t]+-->[ \t]+${T}[^\n]*\n([\s\S]*)$`, 'm').exec(block);
      const words = m && plain(m[7]!);
      if (words) out.push({ from: at(m[1], m[2]!, m[3]!), to: at(m[4], m[5]!, m[6]!), text: words });
    }
  }
  return out.sort((a, b) => a.from - b.from);
}
export const shown = (list: Cue[], t: number) => list.filter((c) => c.from <= t && t < c.to).map((c) => c.text).join('\n');

// ---- which subtitle to start with: the profile's choice, as the server worked it out
export interface Choice { language?: string; mode?: string; forced?: boolean; audio?: string }
interface Option { language?: string; forced: boolean; hearing_impaired: boolean; unplayable?: boolean }
const same = (a?: string, b?: string) => !!a && !!b && a.split('-')[0]!.toLowerCase() === b.split('-')[0]!.toLowerCase();
export function pick<T extends Option>(list: T[], c: Choice): T | undefined {
  const can = list.filter((s) => !s.unplayable);
  const full = () => can.filter((s) => !s.forced && same(s.language, c.language)).sort((a, b) => Number(a.hearing_impaired) - Number(b.hearing_impaired))[0];
  const forced = () => (c.forced ? can.find((s) => s.forced && same(s.language, c.audio ?? c.language)) : undefined);
  if (c.mode === 'always') return full() ?? forced();
  if (c.mode === 'auto' && c.audio && !same(c.audio, c.language)) return full() ?? forced();
  return forced();
}
