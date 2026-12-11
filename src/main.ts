import '@fontsource-variable/inter';
import '@fontsource-variable/inter-tight';
import '@fontsource-variable/plus-jakarta-sans';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';

// Installed from Firefox, a page can't hold the screen upright itself; its manifest can.
if (/firefox/i.test(navigator.userAgent) && /android/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) < 600)
  document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href = '/manifest-phone.webmanifest';

mount(App, { target: document.getElementById('app')! });
