import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const HTML = { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } };
const JS = { status: 200, headers: { 'Content-Type': 'text/javascript' } };

/** The service worker of a build with core.js and later.js, on a host whose answers `host` gives. */
function worker(host: (path: string) => Response) {
  const stored = new Map<string, Response>();
  const path = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, 'https://app.test').pathname;
  const fetch = async (r: string | { url: string }) => host(path(r));
  const cache = {
    match: async (r: string | { url: string }) => stored.get(path(r)),
    put: async (r: string | { url: string }, res: Response) => void stored.set(path(r), res),
    // As in a browser: all or nothing, and any good status will do.
    addAll: async (all: string[]) => {
      const got = await Promise.all(all.map(fetch));
      if (got.some((r) => !r.ok)) throw new TypeError('a file is missing');
      all.forEach((p, k) => stored.set(p, got[k]!));
    },
  };
  const hears: Record<string, (e: any) => void> = {};
  const self = { addEventListener: (name: string, f: (e: any) => void) => { hears[name] = f; }, clients: { claim: async () => {} } };
  const source = readFileSync('worker/sw.js', 'utf8').replace('self.__FILES__', '["core.js","later.js"]').replace('self.__CORE__', '["core.js"]');
  runInNewContext(source, { self, fetch, caches: { open: async () => cache, match: cache.match }, location: new URL('https://app.test/'), URL, Set, Promise, setTimeout });
  const install = () => { let done = Promise.resolve(); hears.install!({ waitUntil: (p: Promise<void>) => { done = p; } }); return done; };
  const get = (p: string) => { let res: Promise<Response> | undefined; hears.fetch!({ request: { method: 'GET', mode: 'cors', destination: 'script', url: `https://app.test${p}` }, respondWith: (r: Promise<Response>) => { res = r; } }); return res!; };
  return { stored, install, get };
}

test('a version is stored whole: the page and its core', async () => {
  const w = worker((p) => new Response(p, p === '/' ? HTML : JS));
  await w.install();
  assert.deepEqual([...w.stored.keys()].sort(), ['/', '/assets/core.js']);
  assert.equal(await (await w.get('/assets/later.js')).text(), '/assets/later.js');
  assert.ok(w.stored.has('/assets/later.js'));
});

test('a host that answers with its page for a file it does not have yet: nothing wrong is stored', async () => {
  const w = worker(() => new Response('<!doctype html>', HTML));
  await assert.rejects(w.install());
  await w.get('/assets/later.js');
  assert.deepEqual([...w.stored.keys()], []);
});
