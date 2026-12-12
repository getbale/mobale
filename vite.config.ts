import { svelte } from '@sveltejs/vite-plugin-svelte';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';

// Settings → About: the version, and the commit when the source is a git checkout.
const commit = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })();
const version = [JSON.parse(readFileSync('package.json', 'utf8')).version, commit].filter(Boolean).join(' · ');

// MOBALE_SERVER (in .env.local, never committed): pass /api on to that Silo server, so the page and the server share
// an address. For testing against servers too old to answer pages from other sites (audit, "Signing in").
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.MOBALE_SERVER;
  const proxy = target ? { '/api': { target, changeOrigin: true } } : undefined;
  return {
    plugins: [svelte()],
    // MOBALE_DEMO: the public copy. It signs in to any server the person types, straight from the phone, and offers
    // the demo server's shared account through its own /api.
    // MOBALE_SERVER is ignored there: it only says where the dev server sends /api.
    define: { __FIXED_SERVER__: JSON.stringify(!!target && !env.MOBALE_DEMO), __DEMO__: JSON.stringify(!!env.MOBALE_DEMO), __VERSION__: JSON.stringify(version) },
    server: { proxy },
    preview: { proxy },
  };
});
