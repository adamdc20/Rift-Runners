import '@fontsource/lexend/latin-400.css';
import '@fontsource/lexend/latin-600.css';
import '@fontsource/lexend/latin-800.css';
import '@fontsource/lilita-one/latin-400.css';
import './ui/style.css';
import { App } from './app';

const app = new App(document.getElementById('view') as HTMLCanvasElement, document.getElementById('ui')!);
void app.start();

// Automation hooks exist only in the separate test build; this block is removed from the release bundle.
if (import.meta.env.MODE === 'test') void import('./testhooks').then((m) => m.install(app));

// Offline support for the web version. A packaged iOS app already has every file on the device.
if (import.meta.env.PROD && location.protocol === 'https:' && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* online-only is fine */ }); });
}
