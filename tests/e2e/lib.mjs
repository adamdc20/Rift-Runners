// Shared helpers: serves a built folder and drives the real page with real touch or key events.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = path.resolve(ROOT, process.env.EVIDENCE || 'test-results');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
export function serve(dir) {
  const root = path.join(ROOT, dir);
  const s = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
  return new Promise((ok) => s.listen(0, () => ok({ url: `http://localhost:${s.address().port}/`, close: () => s.close() })));
}
export const DEVICES = {
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
  smallPhone: { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
  tablet: { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
};
export async function open(device, { dir = 'dist-test', seed = 5, save, dpr } = {}) {
  const srv = await serve(dir);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ ...DEVICES[device], ...(dpr ? { deviceScaleFactor: dpr } : {}) }), p = await ctx.newPage();
  const log = { errors: [], requests: [] };
  p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(t)) log.errors.push(t.slice(0, 300)); });
  p.on('pageerror', (e) => log.errors.push(String(e.stack).slice(0, 500)));
  p.on('request', (r) => { if (!/^(data|blob):/.test(r.url())) log.requests.push(r.url()); });
  await p.addInitScript(([seed, save]) => {
    const g = crypto.getRandomValues.bind(crypto); // fixed level seed for repeatable tests
    crypto.getRandomValues = (a) => { if (a instanceof Uint32Array && a.length === 1) { a[0] = window.__seed ?? seed; return a; } return g(a); };
    if (save && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('riftrunners.save.v1', save); }
  }, [seed, save]);
  await p.goto(srv.url); await p.waitForSelector('body.ready', { timeout: 30000 });
  const st = () => p.evaluate(() => window.__rr.state());
  return { p, ctx, b, srv, log, st, shot: async (n) => { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `${n}.png`) }); }, close: async () => { await b.close(); srv.close(); } };
}
export const click = (p, id) => p.click(`[data-id="${id}"]`);

/** Two real touch points through the browser's input pipeline: left thumb steers, right thumb jumps. */
export async function touchDriver(p) {
  const cdp = await p.context().newCDPSession(p), v = p.viewportSize(), O = { x: 108, y: v.height - 94 }, J = { x: v.width - 80, y: v.height - 80 };
  let stick = null, jump = false; const pts = () => [...(stick ? [{ ...stick, id: 1 }] : []), ...(jump ? [{ ...J, id: 2 }] : [])];
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  // Chromium lifts exactly the points named in touchEnd (checked with pointer events), or all if none are named.
  const S = () => ({ ...stick, id: 1 }), B = { ...J, id: 2 };
  return {
    multi: 0,
    async drive(a) {
      const want = Math.hypot(a.x, a.y) > 0.05;
      if (want && !stick) { stick = { ...O }; await send('touchStart', pts()); }
      if (want) { stick = { x: O.x + a.x * 48, y: O.y - a.y * 48 }; await send('touchMove', pts()); }
      if (!want && stick) { const q = S(); stick = null; await send('touchEnd', jump ? [q] : []); }
      if (a.jump && jump) { jump = false; await send('touchEnd', stick ? [B] : []); }
      if (a.jump && !jump) { jump = true; await send('touchStart', pts()); if (stick) this.multi++; }
      else if (!a.hold && !a.jump && jump) { jump = false; await send('touchEnd', stick ? [B] : []); }
    },
    /** Tap a button with the other thumb while the stick is still held. */
    async tapWhileSteering(sel) { const r = await (await p.$(sel)).boundingBox(), T = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 3 }; if (!stick) { stick = { x: O.x, y: O.y }; await send('touchStart', pts()); } await send('touchStart', [...pts(), T]); await p.waitForTimeout(60); await send('touchEnd', [T]); },
    async act() { await this.release(); const b = await p.$('#action.on'); if (b) { const r = await b.boundingBox(); if (r) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); } },
    async release() { if (!stick && !jump) return; stick = null; jump = false; await send('touchEnd', []); },
    async cancel() { if (!stick && !jump) return; stick = null; jump = false; await send('touchCancel', []); },
  };
}
export function keyDriver(p) {
  const down = new Set(); const set = async (k, on) => { if (on && !down.has(k)) { down.add(k); await p.keyboard.down(k); } else if (!on && down.has(k)) { down.delete(k); await p.keyboard.up(k); } };
  return {
    multi: 0,
    async drive(a) { const m = 0.38; await set('KeyW', a.y > m); await set('KeyS', a.y < -m); await set('KeyD', a.x > m); await set('KeyA', a.x < -m); if (a.jump) { await set('Space', false); await set('Space', true); } else if (!a.hold) await set('Space', false); },
    async act() { await this.release(); await p.keyboard.press('KeyE'); },
    async release() { for (const k of [...down]) await set(k, false); },
  };
}
/** Plays until results. `plan(question)` returns 'right' | 'wrong' | 'hint' for each decision. */
export async function playThrough(g, driver, { plan = () => 'right', onEvent = async () => {}, limit = 150 } = {}) {
  const { p } = g, t0 = performance.now(); let lastKey = '';
  const seen = new Set();
  while ((performance.now() - t0) / 1000 < limit) {
    const s = await p.evaluate((w) => { const s = window.__rr.state(); return { screen: s.screen, modal: s.modal, q: s.question, cp: s.checkpoint, a: s.screen === 'play' && !s.modal ? window.__rr.advise(w) : null }; }, lastKey);
    if (s.screen === 'results') { await driver.release(); return { ok: true, seconds: (performance.now() - t0) / 1000 }; }
    if (s.q) {
      const what = plan(s.q);
      if (!seen.has(s.q.id)) { seen.add(s.q.id); await driver.release(); await onEvent('question', s.q); }
      if (what === 'hint' && !seen.has('hint' + s.q.id) && !s.modal && await p.$('#question.on')) { seen.add('hint' + s.q.id); await driver.release(); await click(p, 'hint'); await onEvent('hint', s.q); await click(p, 'hint-ok'); continue; }
      lastKey = what === 'wrong' ? 'wrong' : 'right';
      if (s.modal === 'coach') { await onEvent('coach', s.q); await click(p, 'coach-ok'); continue; }
      if (s.modal === 'bridge') {
        const pick = what === 'wrong' ? [s.q.solution[0]] : s.q.solution;
        while (!(await p.$eval('[data-id=undo]', (b) => b.disabled))) await click(p, 'undo');
        for (const m of pick) await click(p, `module-${m}`);
        await onEvent('bridge', s.q); await click(p, 'test'); await p.waitForTimeout(900); await onEvent(what === 'wrong' ? 'bridge-wrong' : 'bridge-built', s.q); continue;
      }
    }
    if (s.modal === 'help') { await onEvent('help', s.q); await click(p, 'help-no'); continue; }
    if (s.modal) { await onEvent('modal-' + s.modal, s.q); await p.waitForTimeout(100); continue; }
    if (s.a?.act) { await driver.act(); await driver.release(); await p.waitForTimeout(120); await onEvent('acted', s.q); continue; }
    if (s.a) await driver.drive(s.a);
    await p.waitForTimeout(12);
  }
  await driver.release();
  return { ok: false, seconds: limit, state: await g.st() };
}
export function checker(name) {
  const rows = []; let bad = 0;
  return { check(label, ok, extra = '') { rows.push(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra !== '' ? `  (${extra})` : ''}`); if (!ok) bad++; }, end() { console.log(`\n== ${name}\n${rows.join('\n')}\n-- ${rows.length - bad}/${rows.length} passed`); process.exitCode = bad ? 1 : 0; } };
}
