import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv } from 'vite';

// MOBALE_SERVER (in .env.local, never committed): pass /api on to that Silo server, so the page and the server share
// an address. For testing against servers too old to answer pages from other sites (audit, "Signing in").
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.MOBALE_SERVER;
  const proxy = target ? { '/api': { target, changeOrigin: true } } : undefined;
  return {
    plugins: [svelte()],
    // MOBALE_DEMO: the public copy, which signs in to the server's demo account only.
    define: { __FIXED_SERVER__: JSON.stringify(!!target || !!env.MOBALE_DEMO), __DEMO_ONLY__: JSON.stringify(!!env.MOBALE_DEMO) },
    server: { proxy },
    preview: { proxy },
  };
});
