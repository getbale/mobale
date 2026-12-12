import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { derive } from '../src/lib/accent.ts';

// src/lib/accent.ts is a port of the spec's accent_set (docs/ui/ui-layout-gen.py): both must give the same colours.
const samples = ['#2BB3E8', '#E3B54B', '#1a237e', '#888', '#ff0000', '#ffffff', '#000000', '#7b1fa2', '#ffeb3b', 'not a colour'];
test('accent colours match the spec', () => {
  const py = `
import importlib.util, json, sys
s = importlib.util.spec_from_file_location('g', 'docs/ui/ui-layout-gen.py'); g = importlib.util.module_from_spec(s)
sys.argv = ['x']; s.loader.exec_module(g)
print(json.dumps([g.accent_set(a) for a in json.loads(sys.stdin.read())]))`;
  const spec = JSON.parse(execFileSync('uv', ['run', '-q', '--with', 'pyyaml', 'python', '-c', py], { input: JSON.stringify(samples), encoding: 'utf8' }));
  samples.forEach((a, i) => assert.deepEqual(derive(a), { ...spec[i], tint: spec[i].tint.replace(/,\.(\d)\)$/, ',0.$1)') }, a));
});
