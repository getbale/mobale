import '@fontsource-variable/inter';
import '@fontsource-variable/inter-tight';
import '@fontsource-variable/plus-jakarta-sans';
import './tokens.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { apply } from './lib/accent.ts';
import { chosen, known } from './lib/branding.ts';
import { store } from './lib/api.svelte.ts';

// The accent before the first paint: last time's for this server, else the spec's default.
apply(store.session ? chosen() ?? known(store.session.base) : null);

// The spec's hairline is one device pixel at every scale.
document.documentElement.style.setProperty('--hairline-scale', `${1 / (devicePixelRatio || 1)}`);

// Installed from Firefox, a page can't hold the screen upright itself; its manifest can.
if (/firefox/i.test(navigator.userAgent) && /android/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) < 600)
  document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href = '/manifest-phone.webmanifest';

// Firefox for Android turns a full screen page by its first video's shape, read as full screen starts, before ours has
// one (then it goes back to how the phone is held on every play and pause). So the first video is a wide, hidden one.
if (/firefox/i.test(navigator.userAgent) && /android/i.test(navigator.userAgent)) {
  const wide = Object.assign(document.createElement('video'), { src: '/wide.webm', muted: true, preload: 'auto', hidden: true });
  document.body.prepend(wide);
}

mount(App, { target: document.getElementById('app')! });

// Opens without the network, and keeps artwork (worker/sw.js). Only on https or this computer, where browsers allow it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
