import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { layout } from '../src/lib/layout.ts';

// The app's numbers are the spec's: the same formulas as spec/phone.yaml gives through tools/phone_tokens.py.
for (const [w, h, top, bottom] of [[390, 844, 47, 34], [360, 800, 24, 0], [320, 568, 20, 0], [430, 932, 59, 34], [412, 915, 24, 24]] as const) {
  test(`${w} × ${h}`, () => {
    const spec = JSON.parse(execFileSync('uv', ['run', '-q', 'tools/phone_tokens.py', ...[w, h, top, bottom].map(String)], { encoding: 'utf8' }));
    const got = layout(w, h, top, bottom);
    const p = spec.phone;
    assert.deepEqual(
      { poster: got.poster, wide: got.wide, cast: got.cast, line: got.line, top: got.contentTop, art: got.detailArt },
      { poster: p.row.poster.width, wide: p.row.wide.width, cast: p.row.cast.width, line: p.line, top: p.content_top, art: p.detail.art_bottom },
    );
  });
}

// The player's room keeps its round buttons 12 px clear of a round screen corner (spec/phone.yaml, phone.player.corner),
// upright and sideways, with and without side insets.
for (const size of [[390, 844, 47, 34, 0, 0], [844, 390, 0, 21, 47, 47], [844, 390, 0, 0, 0, 0], [915, 412, 0, 0, 24, 24], [360, 800, 24, 0, 0, 0]] as const) {
  test(`player room ${size.join(' ')}`, () => {
    const spec = JSON.parse(execFileSync('uv', ['run', '-q', 'tools/phone_tokens.py', ...size.map(String)], { encoding: 'utf8' }));
    const p = spec.phone.player;
    assert.ok(p.corner.top_left >= spec.platform.corner.clearance, `corner room ${p.corner.top_left}`);
    assert.ok(p.corner.back >= spec.platform.corner.clearance, `Back's corner room ${p.corner.back}`);
    assert.equal(p.room.side, Math.max(26, size[4], size[5]));
  });
}
