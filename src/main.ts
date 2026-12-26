import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-800.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './ui/style.css';
import { App } from './app';
import { createPlatform } from './platform';

const platform = createPlatform(), root = document.getElementById('ui')!;
let app: App | undefined;
await platform.storage.init();
try {
  app = new App(document.getElementById('view') as HTMLCanvasElement, root, platform);
  await app.start();
} catch (e) {
  console.error(e);
  const p = document.createElement('p'); p.className = 'no-start';
  p.textContent = 'Rift Runners needs 3D pictures, and this browser could not start them. Please ask a grown-up to update the browser or try another device.';
  root.replaceChildren(p); document.body.classList.add('ready');
}

// Automation hooks exist only in the separate test build; this block is removed from the release bundle.
if (import.meta.env.MODE === 'test' && app) (await import('./testhooks')).install(app);

// Offline support for the web version. A packaged iOS app already has every file on the device.
// The single-file version carries its own notices and has no worker beside it.
if (import.meta.env.PROD && location.protocol === 'https:' && 'serviceWorker' in navigator && !document.getElementById('licences')) {
  // Straight away: by now the page's `load` event has usually passed, so waiting for it would mean never.
  navigator.serviceWorker.register('./sw.js').catch(() => { /* online-only is fine */ });
}
