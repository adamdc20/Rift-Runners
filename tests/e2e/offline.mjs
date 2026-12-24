// Release build: loads, caches itself, then starts again with the network switched off.
import { chromium } from 'playwright'; import { serve, checker } from './lib.mjs';
const c = checker('Offline release build'), srv = await serve('dist'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage();
const errors = [], reqs = []; p.on('pageerror', (e) => errors.push(String(e))); ctx.on('request', (r) => reqs.push(r.url()));
await p.goto(srv.url); await p.waitForSelector('body.ready'); c.check('release build starts', true); c.check('no test hooks', await p.evaluate(() => !('__rr' in window)));
// The game registers its worker on https only; register it here because the test server is plain http on localhost.
await p.evaluate(async () => { await navigator.serviceWorker.register('./sw.js'); await navigator.serviceWorker.ready; }); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 });
await ctx.setOffline(true); srv.close(); await p.reload(); await p.waitForSelector('body.ready', { timeout: 20000 }); await p.click('[data-id=play]'); await p.click('[data-id=start]'); await p.waitForSelector('body[data-screen=play]'); c.check('starts a mission with no network', true);
c.check('every request stayed on this server', reqs.every((u) => u.startsWith(srv.url) || /^(data|blob):/.test(u)), `${reqs.length} requests`); c.check('no page errors', !errors.length, errors.join(' | '));
c.end(); await b.close();
