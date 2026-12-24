import { defineConfig } from 'vitest/config';

// Relative base so the same bundle runs from a web server, a sub-folder, or a
// packaged iOS WKWebView (capacitor:// scheme) without changes.
export default defineConfig({
  base: './',
  build: { target: 'es2021', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 60_000 },
});
