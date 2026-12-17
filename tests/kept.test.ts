import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keptFetch } from '../src/lib/kept.ts';

const FILE = Uint8Array.from({ length: 100 }, (_, i) => i);

/** A server that answers `bytes=N-` in chunks of 10 and counts what it was asked. */
function server() {
  const asked: number[] = [];
  const base = (async (_: RequestInfo | URL, init?: RequestInit) => {
    const at = Number(/bytes=(\d+)-/.exec(new Headers(init?.headers).get('Range') ?? '')![1]);
    asked.push(at);
    let pos = at;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (init?.signal?.aborted) return c.error(new DOMException('stopped', 'AbortError'));
        if (pos >= FILE.length) return c.close();
        c.enqueue(FILE.slice(pos, pos + 10));
        pos += 10;
      },
    }, { highWaterMark: 0 });
    return new Response(body, { status: 206, headers: { 'Content-Range': `bytes ${at}-99/100` } });
  }) as typeof fetch;
  return { asked, base };
}

/** Reads like Mediabunny: from `at` until it has `until`, then stops the request. */
async function read(f: typeof fetch, at: number, until: number) {
  const stop = new AbortController();
  const res = await f('/file', { headers: { Range: `bytes=${at}-` }, signal: stop.signal });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('Content-Range'), `bytes ${at}-99/100`);
  const reader = res.body!.getReader();
  const got: number[] = [];
  while (at + got.length < until) {
    const r = await reader.read();
    if (r.done) break;
    got.push(...r.value);
  }
  stop.abort();
  return got;
}

test('a read that starts where the last one stopped continues its download', async () => {
  const { asked, base } = server();
  const k = keptFetch(base);
  assert.deepEqual(await read(k.fetch, 0, 30), [...FILE.slice(0, 30)]);
  assert.deepEqual(await read(k.fetch, 30, 50), [...FILE.slice(30, 50)]);
  assert.deepEqual(await read(k.fetch, 55, 100), [...FILE.slice(55, 100)]); // a small gap is read through
  assert.deepEqual(asked, [0]);
  k.close();
});

test('a read elsewhere asks anew', async () => {
  const { asked, base } = server();
  const k = keptFetch(base);
  await read(k.fetch, 0, 20);
  assert.deepEqual(await read(k.fetch, 10, 20), [...FILE.slice(10, 20)]); // behind the kept place
  assert.deepEqual(asked, [0, 10]);
  k.close();
});

test('bytes that arrive after the read stopped wait for the next read', async () => {
  const { asked, base } = server();
  const k = keptFetch(base);
  const stop = new AbortController();
  const res = await k.fetch('/file', { headers: { Range: 'bytes=0-' }, signal: stop.signal });
  const reader = res.body!.getReader();
  await reader.read(); // 0-9
  const late = reader.read(); // 10-19, under way when the read stops
  stop.abort();
  await assert.rejects(late);
  assert.deepEqual(await read(k.fetch, 10, 30), [...FILE.slice(10, 30)]);
  assert.deepEqual(asked, [0]);
  k.close();
});
