import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';

/** Writes a small service worker listing every built file, so the web version works offline after one visit. */
function offline(): Plugin {
  return {
    name: 'rift-offline', apply: 'build', enforce: 'post',
    generateBundle(_o, bundle) {
      const files = ['./', 'icon.svg', 'manifest.webmanifest', 'licences.txt', 'touch-icon.png', ...Object.keys(bundle).filter((f) => !f.endsWith('.woff') && f !== 'index.html')];
      const v = createHash('sha256').update(Object.values(bundle).map((b) => ('code' in b ? b.code : String(b.source))).join() + ['icon.svg', 'manifest.webmanifest', 'licences.txt', 'touch-icon.png'].map((f) => readFileSync(`public/${f}`, 'base64')).join()).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const C='rift-${v}',F=${JSON.stringify(files)};
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))))));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('rift-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?c.match('./').then(h=>h||fetch(e.request)):fetch(e.request)))));});
` });
    },
  };
}

// Relative base so the same bundle runs from a web server, a sub-folder, or a
// packaged iOS WKWebView (capacitor:// scheme) without changes.
export default defineConfig({
  base: './',
  plugins: [offline()],
  build: { target: 'safari16', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 60_000 },
});
