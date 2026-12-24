// Static checks on the release bundle: self-contained, no test hooks, no forbidden browser features.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const dir = 'dist', files = fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile());
const text = files.filter((f) => /\.(js|css|html|webmanifest)$/.test(f)).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
const allowed = /^https?:\/\/(www\.w3\.org|jcgt\.org|github\.com|[\w.]*khronos\.org|threejs\.org|localhost)/; let bad = 0;
const say = (ok, m) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${m}`); if (!ok) bad++; };
const urls = new Set(text.flatMap(([, t]) => t.match(/https?:\/\/[^\s"'`)<>\\]+/g) ?? [])), odd = [...urls].filter((u) => !allowed.test(u));
say(!odd.length, `no unexpected web addresses ${odd.join(' ')}`);
for (const [n, re] of [['test hooks', /__rr|__seed/], ['beacons or sockets', /sendBeacon|new WebSocket|EventSource\(/], ['camera, microphone or location', /getUserMedia|geolocation/], ['cookies', /document\.cookie/], ['eval', /\beval\(|new Function\(/]]) { const hit = text.filter(([, t]) => re.test(t)).map(([f]) => f); say(!hit.length, `no ${n} ${hit.join(' ')}`); }
say(files.includes('licences.txt') && files.includes('sw.js'), 'licence notices and offline worker included');
const ship = files.filter((f) => !f.endsWith('.woff')), gz = ship.reduce((a, f) => a + zlib.gzipSync(fs.readFileSync(path.join(dir, f))).length, 0);
say(gz < 5e6, `download size ${(gz / 1024).toFixed(0)} KB compressed (budget 5 MB)`);
process.exitCode = bad ? 1 : 0;
