import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

// src/tokens.css and src/lib/tokens.ts are the spec's fixed sizes; this fails when they no longer match the spec.
test('generated sizes match the spec', () => {
  execFileSync('uv', ['run', '-q', 'tools/css_tokens.py', '--check'], { encoding: 'utf8', stdio: 'pipe' });
});
