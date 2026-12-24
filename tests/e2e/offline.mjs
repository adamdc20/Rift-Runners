// Release build: loads, caches itself, then starts again with the network switched off.
import fs from 'node:fs'; import https from 'node:https'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright'; import { serve, checker } from './lib.mjs';
const c = checker('Offline release build'), http = await serve('dist'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-certificate-errors'] }), ctx = await b.newContext({ viewport: { width: 844, height: 390 }, ignoreHTTPSErrors: true }), p = await ctx.newPage();
// A throwaway certificate, so the game's own https-only offline set-up is what gets tested.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rift-')), at = (f) => path.join(tmp, f);
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', at('k'), '-out', at('c')], { stdio: 'ignore' });
const tls = https.createServer({ key: fs.readFileSync(at('k')), cert: fs.readFileSync(at('c')) }, async (q, r) => { const f = await fetch(http.url + q.url.slice(1)); r.writeHead(f.status, { 'content-type': f.headers.get('content-type') }); r.end(Buffer.from(await f.arrayBuffer())); });
await new Promise((ok) => tls.listen(0, ok)); fs.rmSync(tmp, { recursive: true });
const srv = { url: `https://localhost:${tls.address().port}/`, close() { tls.close(); tls.closeAllConnections(); http.close(); } };
const errors = [], reqs = []; p.on('pageerror', (e) => errors.push(String(e))); ctx.on('request', (r) => reqs.push(r.url()));
await p.goto(srv.url); await p.waitForSelector('body.ready'); c.check('release build starts', true); c.check('no test hooks', await p.evaluate(() => !('__rr' in window)));
await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 }); c.check('the game sets up offline play by itself', true);
await ctx.setOffline(true); srv.close(); await p.reload(); await p.waitForSelector('body.ready', { timeout: 20000 }); await p.click('[data-id=play]'); await p.click('[data-id=start]'); await p.waitForSelector('body[data-screen=play]'); c.check('starts a mission with no network', true);
c.check('every request stayed on this server', reqs.every((u) => u.startsWith(srv.url) || /^(data|blob):/.test(u)), `${reqs.length} requests`); c.check('no page errors', !errors.length, errors.join(' | '));
c.end(); await b.close();
