// Keeps the file's download open when Mediabunny stops reading it. Mediabunny ends a ranged request once it has the bytes
// it asked for, and its next read usually starts right there (a jump reads from the index to the place asked for, then
// on); that read continues the same response instead of waiting for a new one.

/** A read that starts up to this far past where the kept download stands reads through the gap rather than asking anew. */
const SKIP = 1 << 20;
/** A kept download nobody continues within this long is closed. */
const IDLE = 20_000;

interface Open {
  url: string;
  /** Where the next byte not yet handed out lies in the file (`head` included). */
  pos: number;
  size: number;
  reader: ReadableStreamDefaultReader<Uint8Array>;
  stop: AbortController;
  /** Bytes read but not handed out, because the read that wanted them stopped meanwhile. */
  head: Uint8Array | null;
  timer?: ReturnType<typeof setTimeout>;
}

const aborted = () => new DOMException('The read was stopped.', 'AbortError');
const where = (input: RequestInfo | URL) => (input instanceof Request ? input.url : String(input));

/** A fetch for Mediabunny's UrlSource (`fetchFn`) that keeps one download open between reads; `close` ends it. */
export function keptFetch(base: typeof fetch = fetch) {
  let kept: Open | null = null;

  const drop = (o: Open) => {
    clearTimeout(o.timer);
    o.stop.abort();
    o.reader.cancel().catch(() => {});
  };
  const keep = (o: Open) => {
    if (kept && kept !== o) drop(kept);
    kept = o;
    clearTimeout(o.timer);
    o.timer = setTimeout(() => {
      if (kept === o) kept = null;
      drop(o);
    }, IDLE);
  };
  const take = async (o: Open) => {
    if (o.head) {
      const h = o.head;
      o.head = null;
      return h;
    }
    const r = await o.reader.read();
    return r.done ? null : r.value;
  };

  /** Asks the server for the file from `at` on; answers it gives in another shape go back to the caller untouched. */
  const ask = async (url: string, init: RequestInit | undefined, at: number, signal?: AbortSignal | null): Promise<Open | Response> => {
    const stop = new AbortController();
    const follow = () => stop.abort();
    signal?.addEventListener('abort', follow, { once: true });
    const headers = new Headers(init?.headers);
    headers.set('Range', `bytes=${at}-`);
    const res = await base(url, { ...init, headers, signal: stop.signal });
    const size = /\/(\d+)$/.exec(res.headers.get('Content-Range') ?? '');
    if (res.status !== 206 || !res.body || !size || res.headers.has('Content-Encoding')) return res;
    signal?.removeEventListener('abort', follow);
    return { url, pos: at, size: Number(size[1]), reader: res.body.getReader(), stop, head: null };
  };

  /** Hands `o` out as one response; when the caller stops reading, `o` is kept for the next read. */
  const serve = (o: Open, reused: boolean, init: RequestInit | undefined, signal?: AbortSignal | null) => {
    let ctl!: ReadableStreamDefaultController<Uint8Array>;
    let reading = false, over = false, sent = false;
    const body = new ReadableStream<Uint8Array>(
      {
        start: (c) => void (ctl = c),
        async pull(c) {
          reading = true;
          let chunk: Uint8Array | null;
          try {
            chunk = await take(o);
          } catch (e) {
            // A kept download the server has since closed: ask again from the same place, once.
            if (sent || !reused || over) return fail(e);
            try {
              const again = await ask(o.url, init, o.pos);
              if (again instanceof Response) {
                void again.body?.cancel().catch(() => {});
                return fail(e);
              }
              o.reader = again.reader;
              o.stop = again.stop;
              chunk = await take(o);
            } catch (e2) {
              return fail(e2);
            }
          }
          reading = false;
          if (over) {
            // The caller stopped while this read was under way: the bytes wait for the next read.
            if (chunk) {
              o.head = chunk;
              keep(o);
            } else drop(o);
            return;
          }
          if (!chunk) {
            over = true;
            drop(o);
            c.close();
            return;
          }
          sent = true;
          o.pos += chunk.byteLength;
          c.enqueue(chunk);
        },
        cancel() {
          over = true;
          drop(o);
        },
      },
      { highWaterMark: 0 },
    );
    function fail(e: unknown) {
      reading = false;
      if (!over) {
        over = true;
        ctl.error(e);
      }
      drop(o);
    }
    signal?.addEventListener(
      'abort',
      () => {
        if (over) return;
        over = true;
        if (!reading) keep(o);
        ctl.error(aborted());
      },
      { once: true },
    );
    return new Response(body, { status: 206, headers: { 'Content-Range': `bytes ${o.pos}-${o.size - 1}/${o.size}` } });
  };

  const fetchFn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const m = /^bytes=(\d+)-$/.exec(new Headers(init?.headers).get('Range') ?? '');
    if (!m) return base(input, init);
    const url = where(input), at = Number(m[1]), signal = init?.signal;
    let o: Open | null = null;
    if (kept && kept.url === url && at >= kept.pos && at - kept.pos <= SKIP) {
      o = kept;
      kept = null;
      clearTimeout(o.timer);
      try {
        while (o.pos < at) {
          const chunk = await take(o);
          if (!chunk) throw new Error('The file ended early.');
          const n = Math.min(chunk.byteLength, at - o.pos);
          if (n < chunk.byteLength) o.head = chunk.subarray(n);
          o.pos += n;
        }
      } catch {
        drop(o);
        o = null;
      }
    }
    const reused = !!o;
    if (!o) {
      const r = await ask(url, init, at, signal);
      if (r instanceof Response) return r;
      o = r;
    }
    if (signal?.aborted) {
      keep(o);
      throw aborted();
    }
    return serve(o, reused, init, signal);
  };

  return {
    fetch: fetchFn,
    close() {
      if (kept) drop(kept);
      kept = null;
    },
  };
}
