# Mobale

A phone web app for [Silo](https://github.com/Silo-Server/silo-server) media servers, and an experiment: does the UI spec
behind Bale, a Silo app for Xbox, work away from a TV? Mobale is built from the same spec
([getbale/bale-spec](https://github.com/getbale/bale-spec)): sizes, spacing, type and colours come from its tokens
and formulas with a phone's inputs, not from numbers picked by eye.

It's a proof of concept, not a finished product. Try it with Silo's public demo server: **https://mobale.pages.dev**

## What it does

- Browse Home, your libraries, For You, the calendar, title and person pages, and search.
- Play films and episodes. The phone plays what its browser can; your Silo server converts the rest.
- Request movies and series your server doesn’t have yet, when its administrator allows it.
- On Firefox for Android, Mobale repackages files on the phone itself, so Matroska (MKV) plays as it is, and it
  decodes Dolby (AC-3, E-AC-3, TrueHD) and DTS sound locally, so the server doesn't have to convert it.
- Takes your server's accent colour from its branding settings.
- Install it to your home screen (from a page served over https).

## Self-hosting

Mobale is a set of static files: everything runs in the phone's browser, which talks to your Silo server directly.
You need **Silo from December 2026 or later** (earlier versions don't answer pages from other addresses).

### With Docker

```sh
docker build -t mobale https://github.com/getbale/mobale.git
docker run -d --name mobale -p 8080:80 -e SILO_URL=http://silo:8080 mobale
```

`SILO_URL` is optional. With it, Mobale passes `/api` on to your Silo server, so the two share one address and Mobale
finds the server by itself: open Mobale and sign in. Without it, Mobale asks for your server's address when you sign
in. Use the address your Silo server has *as seen from the Mobale container* (a service name on the same Docker
network, or the host's address), with its scheme and port and nothing after them.

With Docker Compose, next to Silo:

```yaml
services:
  mobale:
    build: https://github.com/getbale/mobale.git
    ports: ["8080:80"]
    environment:
      SILO_URL: http://silo:8080
    restart: unless-stopped
```

### Without Docker

```sh
corepack enable          # or install pnpm yourself
pnpm install
pnpm build               # writes dist/
```

Serve `dist/` with any web server. It's a single page: send unknown paths to `index.html`. `docker/nginx.conf` is a
working example, with the headers Mobale expects. To let Mobale find your server by itself, pass `/api/` on to Silo
from the same address (as `docker/40-mobale-api.sh` does for nginx).

### https and plain http

- Browsers don't let a page served over https call a plain `http://` address. If Mobale is served over https, your
  Silo server needs an https address too, or put both behind one address with `SILO_URL`.
- Installing Mobale to the home screen needs https. Put Mobale behind the reverse proxy you use for Silo (Caddy,
  Traefik, nginx…) to get it.

## Developing

```sh
pnpm install
pnpm dev                 # http://localhost:5173
pnpm check               # type checks
pnpm test                # tests; the spec checks need uv (https://docs.astral.sh/uv/)
```

`MOBALE_SERVER=https://your.silo` in `.env.local` makes the dev server pass `/api` on to that server, for servers
too old to answer other addresses.

- `docs/ui` is Bale's UI spec (a git submodule): `git submodule update --init`. `spec/phone.yaml` adds the phone's
  inputs and rules; `uv run tools/css_tokens.py` writes `src/tokens.css` and `src/lib/tokens.ts` from both, and a test
  fails when they drift from the spec.
- `docs/` has the project's notes: how Mobale follows the spec (`spec-audit.md`) and plans.
- `functions/api` is the public demo's relay to Silo's demo server; self-hosted copies don't use it.

## License

[GNU AGPL v3.0 or later](LICENSE), the same license as Silo and Bale. If you run a changed copy for others, offer them
its source; **Settings → Source code** points here.

The Mobale and Bale names and logos are not covered by the AGPL: they're the author's own, all rights reserved. If you
publish a fork, give it its own name and icon.

Mobale uses [Mediabunny](https://mediabunny.dev) and its decoder extensions (MPL-2.0),
[hls.js](https://github.com/video-dev/hls.js) (Apache-2.0), [ThumbHash](https://github.com/evanw/thumbhash) (MIT), [Lucide](https://lucide.dev) icons (ISC) and the Inter,
Inter Tight and Plus Jakarta Sans fonts (OFL-1.1).
