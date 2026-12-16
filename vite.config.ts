import { svelte } from '@sveltejs/vite-plugin-svelte';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// Settings → About: the version, and the commit when the source is a git checkout.
const commit = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })();
const version = [JSON.parse(readFileSync('package.json', 'utf8')).version, commit].filter(Boolean).join(' · ');

// The service worker (worker/sw.js), with this build's file names: all of them, and the core it stores on installing
// (the page's own script and styles and the Latin fonts; playback's larger parts are stored when first used).
const worker = (): Plugin => ({
  name: 'mobale-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).map((f) => f.slice('assets/'.length)).sort();
    const entry = Object.values(bundle).filter((b) => b.type === 'chunk' && b.isEntry).flatMap((b) => [b.fileName, ...(b.type === 'chunk' ? [...(b.viteMetadata?.importedCss ?? [])] : [])]);
    const core = files.filter((f) => entry.includes(`assets/${f}`) || /-latin-wght-normal-.*\.woff2$/.test(f));
    const source = readFileSync('worker/sw.js', 'utf8')
      .replace('self.__FILES__', JSON.stringify(files))
      .replace('self.__CORE__', JSON.stringify(core));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

// MOBALE_SERVER (in .env.local, never committed): pass /api on to that Silo server, so the page and the server share
// an address. For testing against servers too old to answer pages from other sites (audit, "Signing in").
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.MOBALE_SERVER;
  const proxy = target ? { '/api': { target, changeOrigin: true } } : undefined;
  return {
    plugins: [svelte(), worker()],
    // MOBALE_DEMO: the public copy. It signs in to any server the person types, straight from the phone, and offers
    // the demo server's shared account through its own /api.
    // MOBALE_SERVER is ignored there: it only says where the dev server sends /api.
    define: { __FIXED_SERVER__: JSON.stringify(!!target && !env.MOBALE_DEMO), __DEMO__: JSON.stringify(!!env.MOBALE_DEMO), __VERSION__: JSON.stringify(version) },
    server: { proxy },
    preview: { proxy },
  };
});
