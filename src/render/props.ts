/** Reusable Sky Ruins pieces: platforms, plants, ruins. Everything is generated geometry. */
import * as THREE from 'three';
import type { Look } from '../sim/level';
import { rng } from '../sim/rng';
import { Batch, crag, rect, ring } from './batch';
import { C } from './palette';

const P = (c: string, c2?: string, vary = 0) => ({ c, c2, vary });
type R = () => number;

export function tree(b: Batch, r: R, s = 1, detail = 2): void {
  b.push({ s });
  const lean = (r() - 0.5) * 0.5;
  b.tube('paint', 0.13, 0.24, 1.3, { p: [0, 0.6, 0], r: [0, 0, lean * 0.5] }, P('#a06d49', '#6d4330'), 8);
  b.tube('paint', 0.07, 0.12, 1, { p: [-0.38, 1.4, 0.05], r: [0.1, 0, 0.75] }, P('#a06d49', '#8b5a3c'), 7);
  b.tube('paint', 0.07, 0.12, 0.95, { p: [0.34, 1.45, -0.05], r: [-0.15, 0, -0.7] }, P('#a06d49', '#8b5a3c'), 7);
  // Dark inner masses, then clumps of lighter leaf tufts so the outline is ragged rather than smooth.
  const blobs: [number, number, number, number][] = [[0, 2.35, 0, 0.92], [-0.95, 1.95, 0.1, 0.66], [0.95, 2, -0.05, 0.7], [0.1, 2.05, 0.6, 0.6], [-0.2, 2.1, -0.6, 0.6], [0.4, 2.75, 0.1, 0.58]];
  for (const [x, y, z, k] of blobs) {
    b.ball('leaf', k * 1.1, k * 0.66, k, { p: [x + (r() - 0.5) * 0.2, y, z], r: [0, r() * 6, 0] }, P('#62ad48', '#1f6650', 0.1), 1);
    for (let i = 0; i < (detail > 1 ? 9 : 2); i++) {
      const a = r() * 6.3, e = r() * 1.2 - 0.15, q = Math.cos(e), t = 0.15 + r() * 0.1;
      b.ball('leaf', t * 1.5, t * 0.8, t * 1.1, { p: [x + Math.cos(a) * k * 1.02 * q, y + Math.sin(e) * k * 0.62, z + Math.sin(a) * k * 0.94 * q], r: [Math.sin(a) * 0.6, -a, -Math.cos(a) * 0.5] }, P(r() < 0.5 ? '#cde65a' : '#aad548', '#4a9950', 0.16), 0);
    }
  }
  if (detail > 1) for (let i = 0; i < 12; i++) { const a = r() * 6.3, [x, y, z, k] = blobs[Math.floor(r() * 6)]; b.ball('paint', 0.09, 0.06, 0.09, { p: [x + Math.cos(a) * k * 1.1, y + r() * k * 0.5, z + Math.sin(a) * k * 1.05], r: [r(), r() * 6, r()] }, P(C.bloomPink, C.bloom, 0.2), -1); }
  b.pop();
}
export function bush(b: Batch, r: R, s = 1): void {
  b.push({ s });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.3; b.ball('leaf', 0.42 + r() * 0.15, 0.36 + r() * 0.15, 0.4, { p: [Math.cos(a) * 0.42, 0.26 + (i % 2) * 0.1, Math.sin(a) * 0.36] }, P('#74bd4c', '#1f6650', 0.18), 1); }
  b.ball('leaf', 0.5, 0.48, 0.48, { p: [0, 0.48, 0] }, P('#b9dc55', '#1f6650'), 2);
  bloomBits(b, r, 9, 0.62, 0.62, 0.42, C.bloom);
  b.pop();
}
/** Small star-shaped blossoms scattered on a dome. */
function bloomBits(b: Batch, r: R, n: number, rx: number, h: number, y: number, c: string): void {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.3, e = r() * 1.35, q = Math.cos(e);
    b.ball('paint', 0.085, 0.05, 0.085, { p: [Math.cos(a) * rx * q, y + Math.sin(e) * h * 0.72, Math.sin(a) * rx * q], r: [r(), r() * 6, r()] }, P(c, '#9a5fd0', 0.2), -1);
  }
}
const leafGeo = (() => { // a folded, pointed leaf
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.16, 0.42, 0.05, 0, 0.4, -0.02, 0.16, 0.42, 0.05, 0, 1, 0.24, 0, 0.4, -0.02], 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4, 0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
  g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6);
  return g;
})();
export function flowers(b: Batch, r: R, s = 1): void {
  b.push({ s });
  const c = r() < 0.6 ? C.bloom : r() < 0.6 ? C.bloomYellow : C.bloomPink;
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.3 + r() * 0.3; b.add('paint', leafGeo, { p: [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], r: [0.55 + r() * 0.5, -a + Math.PI / 2, 0], s: 0.75 + r() * 0.4 }, P('#7fc24a', '#1f6650', 0.2)); }
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.3, d = 0.12 + r() * 0.42, y = 0.42 + r() * 0.38;
    b.push({ p: [Math.cos(a) * d, y, Math.sin(a) * d], r: [(r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9] });
    for (let k = 0; k < 5; k++) { const q = (k / 5) * 6.3; b.ball('paint', 0.075, 0.025, 0.05, { p: [Math.cos(q) * 0.085, 0, Math.sin(q) * 0.085], r: [0, -q, 0.25] }, P(c, undefined, 0.15), -1); }
    b.ball('paint', 0.04, 0.035, 0.04, { p: [0, 0.02, 0] }, P(c === C.bloomYellow ? '#f28f2c' : '#ffe27a'), -1);
    b.pop();
  }
  b.pop();
}
/** Strands of leaves and wisteria-like blossom hanging down from y = 0. */
export function vine(b: Batch, r: R, len: number): void {
  const n = Math.max(3, Math.round(len / 0.26)), sway = (r() - 0.5) * 0.3, flower = r() < 0.55;
  for (let i = 0; i < n; i++) {
    const t = i / n, x = Math.sin(i * 0.8) * 0.05 + sway * t;
    if (flower && t > 0.35) for (let k = 0; k < 2; k++) b.ball('paint', 0.09 * (1.15 - t * 0.7), 0.08, 0.08, { p: [x + (r() - 0.5) * 0.14, -t * len, (r() - 0.5) * 0.1 + 0.05] }, P(C.bloom, '#a868dd', 0.3), -1);
    else b.ball('leaf', 0.15 * (1.2 - t * 0.6), 0.07, 0.12, { p: [x + (r() - 0.5) * 0.2, -t * len, (r() - 0.5) * 0.1 + 0.04], r: [0.5, r() * 6, 0.3] }, P('#7dbb45', '#23705a', 0.3), -1);
  }
}
export function column(b: Batch, r: R, h: number, w = 0.55, broken = true): void {
  b.box('brick', w * 1.7, 0.35, w * 1.7, { p: [0, 0.17, 0] }, P(C.stone, C.stoneWarm), 0.07);
  const n = Math.max(2, Math.round(h / 0.75));
  for (let i = 0; i < n; i++) b.box('brick', w * 1.2 * (1 - (i % 2) * 0.05), h / n - 0.03, w * 1.2, { p: [(r() - 0.5) * 0.04, 0.35 + (i + 0.5) * (h / n), 0], r: [0, (r() - 0.5) * 0.08, broken && i === n - 1 ? 0.1 : 0] }, P(C.stoneLight, C.stoneWarm, 0.1), 0.08);
  b.box('glow', w * 0.18, h * 0.42, 0.04, { p: [0, 0.35 + h * 0.5, w * 0.62] }, P(C.tealBright), 0.01);
  if (!broken) b.box('brick', w * 1.75, 0.3, w * 1.75, { p: [0, h + 0.5, 0] }, P(C.stoneLight, C.stone), 0.07);
}
/** Semicircle of wedge stones, base at y = 0, centred on x = 0. */
export function archRing(b: Batch, r: R, rad: number, thick: number, deep: number, from = 0, to = Math.PI, stones = 11, teal = true): void {
  for (let i = 0; i < stones; i++) {
    const a = from + ((i + 0.5) / stones) * (to - from), w = ((to - from) / stones) * (rad + thick * 0.45);
    b.push({ p: [Math.cos(a) * rad, Math.sin(a) * rad, 0], r: [0, 0, a - Math.PI / 2] });
    b.box('brick', w * 0.97, thick * (0.94 + r() * 0.14), deep * (0.94 + r() * 0.12), {}, P(i % 2 ? C.stoneLight : C.stone, C.stoneWarm, 0.12), 0.09);
    if (teal && i % 3 === 1) b.box('glow', w * 0.5, 0.09, deep * 1.06, { p: [0, -thick * 0.12, 0] }, P(C.tealBright), 0.02);
    b.pop();
  }
}
export function arch(b: Batch, r: R, s: number, half = 2.9, legs = 2.9): void {
  b.push({ s });
  for (const x of [-half, half]) { b.push({ p: [x, 0, 0] }); column(b, r, legs - 0.4, 0.8, false); b.pop(); }
  b.push({ p: [0, legs + 0.35, 0] }); archRing(b, r, half, 0.8, 1.05); b.pop();
  for (const [x, y, l] of [[-half - 0.2, legs + 1.6, 1.8], [-half + 0.6, legs + 2.3, 1.1], [half + 0.1, legs + 1.5, 2], [half - 0.7, legs + 2.4, 0.9], [half + 0.4, legs + 0.9, 1.4]]) { b.push({ p: [x, y, 0.55] }); vine(b, r, l); b.pop(); }
  for (const x of [-half - 0.1, half - 0.2]) for (let i = 0; i < 3; i++) b.ball('leaf', 0.5, 0.34, 0.42, { p: [x + (r() - 0.5) * 0.9, legs + 1.5 + r() * 1.2, 0.1] }, P('#8ecb4c', '#1f6650', 0.2), 1);
  b.pop();
}
/** Great question arch that holds a sign over a gap. */
export function signArch(b: Batch, r: R, s: number): void {
  b.push({ s });
  for (const x of [-7.6, 7.6]) {
    b.push({ p: [x, 0, 0] });
    b.add('rock', crag(ring(1.7, 10), 5, 7 + x), { p: [0, -2.9, 0] }, P(C.rock, C.rockDeep, 0.1));
    b.tube('brick', 1.75, 1.55, 0.7, { p: [0, -2.6, 0] }, P(C.stone, C.stoneDark), 12);
    b.push({ p: [0, -2.4, 0] }); column(b, r, 4.2, 1.15, false); b.pop();
    bushAt(b, r, 0.9, -2.25, 0.9); bushAt(b, r, -0.9, -2.25, 0.8);
    b.pop();
  }
  b.push({ p: [0, 2, 0] }); archRing(b, r, 7.3, 1.15, 1.35, 0, Math.PI, 17); b.pop();
  b.push({ p: [0, 7.25, 0.75] }); slab(b, 8.6, 3); b.pop(); // the sum is set into this lintel
  for (let i = 0; i < 12; i++) { const a = 0.16 + (i / 11) * (Math.PI - 0.32) , k = Math.abs(Math.cos(a)); if (k < 0.72) continue; /* nothing may hang in front of the sum */ b.push({ p: [Math.cos(a) * 7.2, 2 + Math.sin(a) * 6.9, 0.7] }); vine(b, r, 0.8 + k * 2.4 * r()); b.pop(); }
  for (const a of [0.2, 0.4, 2.74, 2.94]) b.ball('leaf', 1, 0.6, 0.8, { p: [Math.cos(a) * 7.5, 2.3 + Math.sin(a) * 7.5, 0] }, P('#8ecb4c', '#1f6650', 0.2), 2);
  b.pop();
}
const bushAt = (b: Batch, r: R, x: number, y: number, s: number) => { b.push({ p: [x, y, 0.5] }); bush(b, r, s); b.pop(); };

const chevronGeo = (() => {
  const s = new THREE.Shape(); s.moveTo(-0.8, -0.35); s.lineTo(0, 0.45); s.lineTo(0.8, -0.35); s.lineTo(0.8, 0.12); s.lineTo(0, 0.92); s.lineTo(-0.8, 0.12); s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
})();
export const chevronMark = (b: Batch, s: number, y = 0.03, c: string = C.amber): void => { b.add('glow', chevronGeo, { p: [0, y, 0], s }, P(c)); };

/** Draws a platform whose top centre is the origin. */
export function platform(b: Batch, look: Look, disc: boolean, hx: number, hz: number, h: number, seed: number): void {
  const r = rng(seed + 77);
  const side = P(C.stone, C.stoneDark, 0.05);
  if (look === 'rail') { rail(b, r, hx, hz); return; }
  if (look === 'wall') {
    b.box('brick', hx * 2, h, hz * 2, { p: [0, -h / 2, 0] }, P(C.stoneLight, C.stoneWarm), 0.1);
    b.box('brick', hx * 2 + 0.25, 0.35, hz * 2 + 0.3, { p: [0, -0.1, 0] }, P(C.stoneLight, C.stone), 0.1);
    b.box('glow', hx * 1.1, 0.12, 0.05, { p: [0, -1.1, hz + 0.02] }, P(C.tealBright), 0.02);
    for (let i = 0; i < 5; i++) { b.push({ p: [(r() * 2 - 1) * hx * 0.9, 0.05, hz + 0.12] }); vine(b, r, 0.7 + r() * 1.3); b.pop(); }
    for (let i = 0; i < 3; i++) b.ball('leaf', 0.6, 0.34, 0.5, { p: [(r() * 2 - 1) * hx * 0.8, 0.15, 0] }, P('#8ecb4c', '#1f6650', 0.2), 1);
    return;
  }
  if (look === 'gate') {
    for (let i = 0; i < 5; i++) b.box('glow', 0.13, h - 0.2, 0.13, { p: [-hx + ((i + 0.5) / 5) * hx * 2, -h / 2, 0] }, P('#a98bff'), 0.04);
    for (const y of [-0.25, -h + 0.55]) {
      b.box('paint', hx * 2, 0.3, 0.3, { p: [0, y, 0] }, P('#5a6b88', '#333f58'), 0.08);
      for (let i = 0; i < 6; i++) b.box('paint', 0.26, 0.31, 0.32, { p: [-hx + 0.4 + i * (hx * 2 - 0.6) / 5.4, y, 0], r: [0, 0, 0] }, P(C.amber), 0.05);
    }
    return;
  }
  if (look === 'pedestal') {
    b.tube('brick', hx * 0.95, hx * 1.15, h, { p: [0, -h / 2, 0] }, P(C.stoneLight, C.stoneWarm), 14);
    b.tube('paint', hx * 1.12, hx * 1.05, 0.16, { p: [0, -0.06, 0] }, P('#4c5a6a'), 18);
    b.add('glow', new THREE.TorusGeometry(hx * 0.98, 0.06, 6, 24), { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0] }, P(C.tealBright));
    return;
  }
  if (look === 'console') {
    b.box('brick', hx * 1.7, h - 0.3, hz * 1.6, { p: [0, -h / 2 - 0.1, 0] }, P(C.stoneLight, C.stoneWarm), 0.12);
    b.box('paint', hx * 2.1, 0.18, hz * 2.4, { p: [0, -0.12, 0.05], r: [0.35, 0, 0] }, P('#4c5a6a', '#33404e'), 0.06);
    b.box('glow', hx * 1.6, 0.04, hz * 1.6, { p: [0, -0.02, 0.09], r: [0.35, 0, 0] }, P(C.tealBright), 0.02);
    for (const x of [-0.45, 0, 0.45]) b.box('paint', 0.22, 0.07, 0.22, { p: [x, 0.02, 0.12], r: [0.35, 0, 0] }, P(C.amber), 0.03);
    return;
  }
  if (look === 'spring') {
    b.tube('paint', hx, hx * 1.05, 0.12, { p: [0, -h + 0.02, 0] }, P('#4c5a6a'), 24);
    b.tube('paint', hx * 0.92, hx * 0.92, h * 0.5, { p: [0, -h * 0.45, 0] }, P(C.amber, '#c27a22'), 24);
    b.tube('paint', hx * 1.04, hx, 0.14, { p: [0, -0.06, 0] }, P('#b18cff', '#7a55d6'), 28);
    b.push({ p: [0, 0, 0.12], s: 0.62 }); chevronMark(b, 0.95, 0.03, '#ffe08a'); b.pop();
    return;
  }
  if (look === 'mover' || look === 'lift' || look === 'path' || look === 'detour') {
    const teal = look === 'path' || look === 'detour', edge = teal ? C.tealBright : C.amber;
    b.add('glow', new THREE.TorusGeometry(hx + 0.06, 0.07, 6, 40), { p: [0, -0.06, 0], r: [Math.PI / 2, 0, 0] }, P(edge));
    b.tube('pave', hx * 0.99, hx * 0.94, h * 0.55, { p: [0, -h * 0.275, 0] }, P(teal ? C.stoneLight : '#8595b0', C.slate), 24);
    b.add('paint', new THREE.TorusGeometry(hx * 0.95, 0.11, 8, 30), { p: [0, -0.1, 0], r: [Math.PI / 2, 0, 0] }, P(C.slate, C.slateDark));
    b.tube('paint', hx * 0.8, hx * 0.42, h * 0.8, { p: [0, -h * 0.85, 0] }, P('#5a6b88', '#333f58'), 20);
    b.add('glow', new THREE.TorusGeometry(hx * 0.62, 0.07, 6, 26), { p: [0, -h * 1.1, 0], r: [Math.PI / 2, 0, 0] }, P(edge));
    b.add('glow', new THREE.RingGeometry(hx * 0.7, hx * 0.78, 30).rotateX(-Math.PI / 2), { p: [0, 0.02, 0] }, P(edge));
    if (look === 'lift') b.push({ p: [0, 0, 0.15] }), chevronMark(b, 0.7), b.pop();
    return;
  }
  if (look === 'rift') {
    b.box('paint', hx * 2, h * 0.6, hz * 2, { p: [0, -h * 0.3, 0] }, P('#a98bff', '#6a4fc0'), 0.1);
    b.box('glow', hx * 1.62, 0.05, hz * 1.62, { p: [0, 0, 0] }, P('#cdb8ff'), 0.02);
    b.box('paint', hx * 1.4, 0.05, hz * 1.4, { p: [0, 0.012, 0] }, P('#8D72DA'), 0.02);
    return;
  }
  if (look === 'bridge') return; // drawn from chosen pieces
  const garden = look === 'garden', solidDepth = look === 'pillar' ? h : Math.min(h, 1.3);
  if (disc) {
    if (h <= 1.2 && look === 'pillar') { b.tube('brick', hx, hx * 1.1, h, { p: [0, -h / 2, 0] }, P(C.stoneLight, C.stoneWarm), 16); b.ball('glow', hx * 0.5, hx * 0.5, hx * 0.5, { p: [0, hx * 0.35, 0] }, P('#ffc95e'), 2); return; }
    b.tube(garden ? 'grass' : 'pave', hx, hx * 0.985, 0.34, { p: [0, -0.17, 0] }, garden ? P('#8ccc50', '#4a9950') : P(C.stoneLight, C.stone), 32);
    if (look === 'island' || look === 'pillar') landing(b, hx, C.tealBright);
    // Rim stones
    const n = Math.max(10, Math.round(hx * 4));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.box('brick', (hx * 6.283) / n * 0.95, 0.42, 0.42, { p: [Math.cos(a) * (hx - 0.1), -0.2 + r() * 0.05, Math.sin(a) * (hx - 0.1)], r: [0, -a + Math.PI / 2, 0] }, garden ? P(C.stoneLight, C.stoneWarm, 0.16) : P(C.slate, C.slateDark, 0.14), 0.08); }
    if (look === 'pillar') {
      for (let i = 0; i < 4; i++) b.tube('brick', hx * (0.86 - i * 0.05), hx * (0.84 - i * 0.05), h / 5, { p: [(r() - 0.5) * 0.12, -0.35 - (i + 0.5) * (h / 5), 0], r: [0, r() * 6, 0] }, P(i % 2 ? C.stone : C.stoneLight, C.stoneWarm, 0.08), 16);
      b.add('rock', crag(ring(hx * 0.95), hx * 1.6, seed), { p: [0, -0.35 - h * 0.78, 0] }, P(C.rock, C.rockDeep));
      if (look === 'pillar') b.add('glow', new THREE.TorusGeometry(hx * 0.87, 0.06, 6, 28), { p: [0, -1.05, 0], r: [Math.PI / 2, 0, 0] }, P(C.tealBright));
    } else {
      b.tube('brick', hx * 0.93, hx * 0.84, solidDepth, { p: [0, -0.3 - solidDepth / 2, 0] }, side, 24);
      b.add('rock', crag(ring(hx * 0.9), hx * 0.95 + 0.8, seed), { p: [0, -0.3 - solidDepth, 0] }, P(C.rock, C.rockDeep));
    }
    edgePlants(b, r, (t) => [Math.cos(t * 6.283) * hx, Math.sin(t * 6.283) * hx], garden ? Math.round(hx * 2.4) : 4, garden);
  } else {
    b.box(garden ? 'grass' : 'pave', hx * 2, 0.5, hz * 2, { p: [0, -0.25, 0] }, garden ? P('#8ccc50', '#4a9950') : P(C.stoneLight, C.stone), 0.1);
    const step = look === 'step';
    b.box('brick', hx * 2 * 0.95, step ? h : solidDepth, hz * 2 * 0.97, { p: [0, -0.4 - (step ? h : solidDepth) / 2, 0] }, side, 0.1);
    if (!step || h > 0.6) {
      const n = 5, o = rect(hx * 0.95, hz * 0.95, n);
      b.add('rock', crag(o, Math.min(hx, hz) * (step ? 1.3 : 1.05) + 1, seed), { p: [0, -0.3 - (step ? h : solidDepth), 0] }, P(C.rock, C.rockDeep));
    }
    // Teal inlays down both sides, like runway lights
    if (look === 'terrace') for (const s of [-1, 1]) for (let z = -hz + 1; z < hz - 0.4; z += 2.1) b.box('glow', 0.2, 0.05, 1.05, { p: [s * (hx - 1.05), 0.005, z] }, P(C.teal, C.tealBright), 0.02);
    if (look === 'terrace') {
      // Worn border slabs, a warm centre walk with medallions, moss and fallen petals break up the paving.
      for (const s of [-1, 1]) for (let z = -hz + 0.7; z < hz - 0.3; z += 1.42) b.box('brick', 0.72, 0.1, 1.34, { p: [s * (hx - 0.42), 0.0, z], r: [0, (r() - 0.5) * 0.05, 0] }, P(C.stone, C.stoneWarm, 0.22), 0.05);
      for (let z = -hz + 1; z < hz - 0.6; z += 1.5) for (const x of [-0.78, 0.78]) b.box('brick', 1.5, 0.06, 1.44, { p: [x, -0.005, z] }, P('#71829f', C.slate, 0.12), 0.03);
      for (const s of [-1, 1]) b.box('glow', 0.09, 0.05, hz * 2 - 1.2, { p: [s * 1.66, 0.014, 0] }, P('#ffd889'), 0.02);
      const at = hz === 9 ? 3 : hz > 4 && hz < 7 ? -1.4 : null; // clear of checkpoints and pedestals
      if (at !== null) for (const z of [at]) {
        b.tube('brick', 2.1, 2.1, 0.1, { p: [0, 0.0, z] }, P(C.stoneLight, C.stone), 32);
        b.add('glow', new THREE.RingGeometry(1.72, 1.84, 36).rotateX(-Math.PI / 2), { p: [0, 0.057, z] }, P(C.teal));
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; const n = i % 2 ? 1 : 1.5; b.box('paint', 0.22, 0.03, n, { p: [Math.sin(a) * n * 0.5, 0.05 + (i % 2) * 0.004, z + Math.cos(a) * n * 0.5], r: [0, a, 0] }, P(i % 2 ? C.amber : '#8D72DA', undefined, 0.1), 0.01); }
      }
      for (let i = 0; i < hz * 1.6; i++) { const s = r() < 0.5 ? -1 : 1, x = s * (hx - 0.6 - r() * r() * hx * 0.55), z = (r() * 2 - 1) * hz * 0.92; b.ball('leaf', 0.25 + r() * 0.4, 0.045, 0.2 + r() * 0.3, { p: [x, 0.01, z], r: [0, r() * 6, 0] }, P('#9ccc4e', '#4a9950', 0.2), 0); }
      for (let i = 0; i < hz * 3; i++) b.ball('paint', 0.08, 0.015, 0.05, { p: [(r() * 2 - 1) * hx * 0.85, 0.035, (r() * 2 - 1) * hz * 0.92], r: [0, r() * 6, 0] }, P(r() < 0.6 ? C.bloomPink : C.bloom, undefined, 0.2), -1);
    }
    edgePlants(b, r, (t) => { // the two sides and the edge facing the player
      const L = hz * 4 + hx * 2, q = t * L;
      return q < hz * 2 ? [-hx, -hz + q] : q < hz * 4 ? [hx, -hz + (q - hz * 2)] : [-hx + (q - hz * 4), hz];
    }, step ? 2 : Math.round((hx + hz) * 1.1), garden);
  }
}
/** Marks a safe place to land: one bright edge, one ring, nothing else on top. Read from far off and from above. */
function landing(b: Batch, r: number, edge: string): void {
  b.add('glow', new THREE.TorusGeometry(r + 0.1, 0.055, 6, 40), { p: [0, -0.05, 0], r: [Math.PI / 2, 0, 0] }, P(edge));
  b.add('paint', new THREE.RingGeometry(r * 0.46, r * 0.6, 36).rotateX(-Math.PI / 2), { p: [0, 0.018, 0] }, P(C.slate));
  b.add('glow', new THREE.RingGeometry(r * 0.49, r * 0.52, 36).rotateX(-Math.PI / 2), { p: [0, 0.026, 0] }, P(edge));
}
/** A hovering slab that carries maths: the same stone, size and light for every answer. Its face looks along +z. */
export function slab(b: Batch, w: number, h: number): void {
  b.taper('brick', w + 0.34, 0.42, w + 0.16, 0.36, h + 0.34, { p: [0, 0, -0.26] }, P(C.slate, C.slateDark), 0.1);
  for (const s of [-1, 1]) b.box('glow', 0.07, h * 0.72, 0.06, { p: [s * (w / 2 + 0.06), 0, -0.02] }, P(C.tealBright), 0.02);
  b.taper('brick', w * 0.5, 0.36, w * 0.26, 0.24, 0.34, { p: [0, -h / 2 - 0.3, -0.26] }, P(C.stoneLight, C.stoneWarm), 0.07);
  b.box('glow', w * 0.24, 0.07, 0.2, { p: [0, -h / 2 - 0.5, -0.26] }, P(C.tealBright), 0.02);
}
function edgePlants(b: Batch, r: R, at: (t: number) => [number, number], n: number, lush: boolean): void {
  for (let i = 0; i < n; i++) {
    const [x, z] = at(r());
    b.push({ p: [x * 1.02, -0.12, z * 1.02], r: [0, Math.atan2(x, z), 0] }); vine(b, r, 0.5 + r() * 1.3); b.pop();
    if (r() < (lush ? 0.6 : 0.3)) b.ball('leaf', 0.3, 0.2, 0.28, { p: [x * 0.97, 0.02, z * 0.97] }, P('#8ecb4c', '#1f6650', 0.2), 1);
  }
}
/** Low wall: stone posts with amber glass between, as in the concept boards. Top at y = 0. */
function rail(b: Batch, r: R, hx: number, hz: number): void {
  const alongX = hx > hz, half = alongX ? hx : hz, n = Math.max(1, Math.round((half * 2) / 3.1));
  if (alongX) b.push({ r: [0, Math.PI / 2, 0] });
  for (let i = 0; i <= n; i++) {
    const z = -half + 0.3 + (i / n) * (half * 2 - 0.6);
    b.box('brick', 0.62, 1.12, 0.62, { p: [0, -0.42, z] }, P(C.stoneLight, C.stoneWarm, 0.08), 0.1);
    b.box('brick', 0.74, 0.24, 0.74, { p: [0, 0.17, z] }, P(C.stoneLight, C.stone), 0.09);
    b.box('glow', 0.66, 0.5, 0.13, { p: [0, -0.42, z] }, P(C.tealBright), 0.03);
    if (i < n) {
      const L = (half * 2 - 0.6) / n, zc = z + L / 2;
      b.box('paint', 0.24, 0.19, L - 0.5, { p: [0, -0.1, zc] }, P('#8d7484', '#6b5668'), 0.06);
      b.box('paint', 0.22, 0.14, L - 0.5, { p: [0, -0.82, zc] }, P('#8d7484', '#6b5668'), 0.05);
      if ((i + Math.floor(r() * 2)) % 2) b.box('glass', 0.09, 0.5, L * 0.42, { p: [0, -0.46, zc] }, P('#ffb733', '#f08e1e'), 0.03);
    }
  }
  if (alongX) b.pop();
}
export function lamp(b: Batch): void {
  b.box('brick', 0.5, 0.7, 0.5, { p: [0, 0.35, 0] }, P(C.stoneLight, C.stoneWarm), 0.08);
  b.ball('glow', 0.2, 0.26, 0.2, { p: [0, 0.95, 0] }, P('#ffd98a', C.amber), 1);
  b.box('brick', 0.42, 0.12, 0.42, { p: [0, 1.25, 0] }, P(C.stone), 0.04);
  for (const x of [-0.17, 0.17]) b.box('paint', 0.05, 0.6, 0.05, { p: [x, 0.95, 0] }, P('#6b5668'), 0.02);
}
export function crate(b: Batch): void {
  b.box('paint', 1, 0.9, 1, { p: [0, 0.45, 0] }, P('#c98a4a', '#9a5f34'), 0.06);
  for (const y of [0.1, 0.8]) b.box('paint', 1.08, 0.14, 1.08, { p: [0, y, 0] }, P('#5a6b88'), 0.04);
  b.box('glow', 0.3, 0.3, 1.1, { p: [0, 0.45, 0] }, P(C.tealBright), 0.04);
}
/** A far-off island with ruins, a tree and room for a waterfall. Kept very light: many are visible at once. */
export function farIsland(b: Batch, seed: number): void {
  const r = rng(seed), R = 6 + r() * 3;
  b.tube('grass', R, R * 0.96, 0.7, { p: [0, -0.35, 0] }, P('#8ccc50', '#4a9950'), 16);
  b.tube('brick', R * 0.97, R * 0.86, 1.6, { p: [0, -1.3, 0] }, P(C.stone, C.stoneDark), 16);
  // Layered cliffs: ledges that step inwards, each with its own moss line and hanging rock.
  b.add('rock', crag(ring(R * 0.93, 13), R * 0.62, seed), { p: [0, -2, 0] }, P(C.stoneWarm, C.rock));
  b.add('rock', crag(ring(R * 0.74, 11), R * 0.85, seed + 1), { p: [R * 0.06, -2 - R * 0.2, 0] }, P(C.rock, C.rockDeep));
  b.add('rock', crag(ring(R * 0.5, 9), R * 1.15, seed + 2), { p: [-R * 0.08, -2 - R * 0.42, 0] }, P(C.rock, C.rockDeep));
  for (const [q, f] of [[0.55, 0.35], [-0.6, 0.3]]) b.add('rock', crag(ring(R * 0.24, 7), R * 0.8, seed + 5 + q), { p: [q * R, -2.2, f * R] }, P(C.stoneWarm, C.rockDeep));
  for (const x of [1.2, 2.2, 3.2]) b.ball('paint', 0.8, 0.42, 0.7, { p: [x, -0.05, R * 0.93] }, P('#ffffff', '#c9f1ff'), 0);
  const legs = 2.6 + r() * 2.4, half = 2.3;
  b.push({ p: [-R * 0.25, 0, -R * 0.2], r: [0, r() - 0.5, 0], s: 1 + r() * 0.4 });
  for (const x of [-half, half]) for (let i = 0; i < 3; i++) b.box('brick', 1.05 - (i % 2) * 0.1, legs / 3 - 0.05, 1.05, { p: [x, (i + 0.5) * (legs / 3), 0] }, P(C.stoneLight, C.stoneWarm, 0.1), 0.08);
  b.push({ p: [0, legs + 0.2, 0] }); archRing(b, r, half, 0.8, 1.05, 0, Math.PI, 9, false); b.pop();
  b.ball('leaf', 0.9, 0.5, 0.7, { p: [half, legs + 1.4, 0] }, P('#8ecb4c', '#1f6650'), 0);
  b.pop();
  b.push({ p: [R * 0.5, 0, R * 0.1] }); tree(b, r, 1.7 + r() * 0.8, 1); b.pop();
  for (let i = 0; i < 6; i++) { const a = r() * 6.3; b.ball('leaf', 0.9 + r() * 0.5, 0.6, 0.8, { p: [Math.cos(a) * R * 0.82, 0.2, Math.sin(a) * R * 0.82] }, P(i % 3 ? '#74bd4c' : C.bloom, '#1f6650', 0.2), 0); }
  for (let i = 0; i < 6; i++) { const a = r() * 6.3; b.box('leaf', 0.5, 1.4 + r() * 1.6, 0.25, { p: [Math.cos(a) * R, -0.9, Math.sin(a) * R], r: [0, Math.PI / 2 - a, 0] }, P('#7dbb45', '#23705a', 0.2), 0.12); }
}
