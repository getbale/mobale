// The public demo: Mobale's files, with /api passed on to one public demo server (SERVER, a secret of the Pages project,
// never committed). For a server too old to answer pages from other sites. Takes no passwords.
interface Env { SERVER: string }

const FORWARD = ['accept', 'accept-language', 'authorization', 'content-type', 'if-none-match', 'range',
  'x-profile-id', 'x-profile-token', 'x-silo-client-family', 'x-silo-device-id', 'x-silo-device-name', 'x-silo-device-platform'];
const AUTH = ['demo', 'demo/capability', 'logout', 'providers', 'refresh'];

export async function onRequest({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const url = new URL(request.url);
  const path = /^\/api\/v2\/([\w\-./%:~]+)$/.exec(url.pathname)?.[1];
  if (!path || path.startsWith('admin/') || (path.startsWith('auth/') && !AUTH.includes(path.slice(5))))
    return Response.json({ detail: 'Not part of the demo.' }, { status: 404 });
  // Video goes straight from the server to the phone: its link carries its own pass, and any page may read it.
  if (path.startsWith('stream/') && !path.includes('/subtitles/') || path.startsWith('playback/transcode/'))
    return Response.redirect(`${new URL(env.SERVER).origin}/api/v2/${path}${url.search}`, 302);
  const headers = new Headers();
  for (const name of FORWARD) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const answer = await fetch(new URL(`/api/v2/${path}${url.search}`, env.SERVER), {
    method: request.method, headers, body: request.body, redirect: 'manual',
  });
  const out = new Response(answer.body, answer);
  out.headers.delete('set-cookie');
  return out;
}
