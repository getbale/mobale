import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv } from 'vite';

// MOBALE_SERVER (in .env.local, never committed): pass /api on to that Silo server, so the page and the server share
// an address. For testing against servers too old to answer pages from other sites (audit, "Signing in").
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), '').MOBALE_SERVER;
  const proxy = target ? { '/api': { target, changeOrigin: true } } : undefined;
  return {
    plugins: [svelte()],
    define: { __FIXED_SERVER__: JSON.stringify(!!target) },
    server: { proxy },
    preview: { proxy },
  };
});
