/** All textures are painted here at start-up from code; no image files are shipped. */
import * as THREE from 'three';
import { rng } from '../sim/rng';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function tex(c: HTMLCanvasElement, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** One hand-painted-looking stone: lit top-left edge, shaded bottom-right, light mottling. */
function stone(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rnd: () => number, gap: number, soft: number): void {
  const L = 236 + rnd() * 16 - 9, warm = rnd() * 10;
  const X = x + gap / 2, Y = y + gap / 2, W = w - gap, H = h - gap;
  g.save();
  g.beginPath(); g.roundRect(X, Y, W, H, 7); g.clip();
  g.fillStyle = `rgb(${L},${L - warm * 0.5},${L - warm})`; g.fillRect(X, Y, W, H);
  for (let i = 0; i < 10; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.05 + rnd() * 0.09})` : `rgba(120,80,60,${0.03 + rnd() * 0.06})`;
    g.beginPath(); g.ellipse(X + rnd() * W, Y + rnd() * H, 8 + rnd() * W * 0.25, 5 + rnd() * H * 0.2, rnd() * 3, 0, 7); g.fill();
  }
  g.lineWidth = soft; g.strokeStyle = 'rgba(255,255,255,.4)';
  g.beginPath(); g.moveTo(X + 2, Y + H); g.lineTo(X + 2, Y + 2); g.lineTo(X + W, Y + 2); g.stroke();
  g.strokeStyle = 'rgba(110,62,50,.2)';
  g.beginPath(); g.moveTo(X + W - 1, Y); g.lineTo(X + W - 1, Y + H - 1); g.lineTo(X, Y + H - 1); g.stroke();
  if (rnd() < 0.18) { // hairline crack
    g.strokeStyle = 'rgba(110,62,50,.35)'; g.lineWidth = 1.6; g.beginPath();
    let cx = X + rnd() * W, cy = Y; g.moveTo(cx, cy);
    for (let i = 0; i < 4; i++) { cx += (rnd() - 0.5) * 26; cy += H / 5; g.lineTo(cx, cy); }
    g.stroke();
  }
  g.restore();
}
export function paving(): THREE.CanvasTexture {
  const S = 512, [c, g] = canvas(S, S), rnd = rng(11);
  g.fillStyle = '#b89c88'; g.fillRect(0, 0, S, S);
  // Irregular flagstones that still tile: rows of varied widths.
  const rows = [256, 256];
  let y = 0;
  rows.forEach((h, r) => {
    const cuts = r % 2 ? [256, 256] : [300, 212];
    let x = r % 2 ? -128 : 0;
    const first = x;
    cuts.forEach((w) => { stone(g, x, y, w, h, rnd, 7, 5); x += w; });
    if (first < 0) { const k = rng(200 + r); stone(g, 384, y, cuts[0], h, k, 7, 5); const k2 = rng(200 + r); stone(g, -128, y, cuts[0], h, k2, 7, 5); }
    y += h;
  });
  return tex(c);
}
export function blocks(): THREE.CanvasTexture {
  const S = 512, [c, g] = canvas(S, S), rnd = rng(5);
  g.fillStyle = '#8d6d62'; g.fillRect(0, 0, S, S);
  for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) {
    const k = rng(r * 10 + ((i + 3) % 3) + 1);
    if (r % 2 === 0 && i < 0) continue;
    stone(g, i * 170.67 + (r % 2 ? 85 : 0), r * 128, 170.67, 128, r % 2 ? k : rnd, 7, 6);
  }
  return tex(c);
}
export function dabs(kind: 'leaf' | 'grass'): THREE.CanvasTexture {
  const S = 256, [c, g] = canvas(S, S), rnd = rng(kind === 'leaf' ? 3 : 8);
  g.fillStyle = kind === 'leaf' ? '#dcdcdc' : '#e6e6e6'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < (kind === 'leaf' ? 420 : 300); i++) {
    const v = kind === 'leaf' ? 200 + rnd() * 55 : 205 + rnd() * 50;
    g.fillStyle = `rgba(${v},${v},${v * 0.94},.75)`;
    const x = rnd() * S, y = rnd() * S, a = rnd() * 6.3, l = kind === 'leaf' ? 13 + rnd() * 9 : 4 + rnd() * 5;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox < -20 || x + ox > S + 20 || y + oy < -20 || y + oy > S + 20) continue;
      g.beginPath(); g.ellipse(x + ox, y + oy, l, l * 0.48, a, 0, 7); g.fill();
    }
  }
  return tex(c);
}
export function cloud(seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(512, 256), rnd = rng(seed);
  const puffs = Array.from({ length: 26 }, () => { const t = rnd() * 2 - 1; return { x: 256 + t * 185, y: 172 - (1 - t * t) * rnd() * 92, r: 26 + (1 - Math.abs(t)) * 40 * (0.5 + rnd() * 0.6) }; });
  const layer = (dy: number, col: string, k: number) => puffs.forEach((p) => {
    const q = g.createRadialGradient(p.x, p.y + dy, p.r * 0.35 * k, p.x, p.y + dy, p.r * k);
    q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = q; g.beginPath(); g.arc(p.x, p.y + dy, p.r * k, 0, 7); g.fill();
  });
  layer(10, 'rgba(176,214,240,0.95)', 1); layer(-5, 'rgba(255,255,255,0.95)', 0.86);
  // Fade the base so it melts into haze.
  g.globalCompositeOperation = 'destination-out';
  const f = g.createLinearGradient(0, 170, 0, 246); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = f; g.fillRect(0, 150, 512, 106);
  return tex(c, false);
}
export function water(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 256), rnd = rng(9);
  const q = g.createLinearGradient(0, 0, 128, 0);
  q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.18, 'rgba(190,240,255,.85)'); q.addColorStop(0.82, 'rgba(190,240,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 46; i++) {
    const x = 16 + rnd() * 96, y = rnd() * 256, h = 40 + rnd() * 100;
    g.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`;
    for (const o of [-256, 0]) { g.beginPath(); g.roundRect(x, y + o, 2 + rnd() * 4, h, 3); g.fill(); }
  }
  return tex(c);
}
export function glowDot(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return tex(c, false);
}
export function chevron(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 20;
  g.beginPath(); g.moveTo(26, 82); g.lineTo(64, 44); g.lineTo(102, 82); g.stroke();
  return tex(c, false);
}

// ---------------------------------------------------------------- signs
const FONT = "'Barlow','Helvetica Neue',Arial,sans-serif";
type Bit = { t: string } | { n: string; d: string };
const bits = (s: string): Bit[] => s.split(/(\{[^}]+\})/).filter(Boolean).map((b) => {
  const m = /^\{([^/}]+)\/([^}]+)\}$/.exec(b); return m ? { n: m[1], d: m[2] } : { t: b };
});
function measure(g: CanvasRenderingContext2D, bs: Bit[], size: number): number {
  let w = 0;
  for (const b of bs) {
    if ('t' in b) { g.font = `800 ${size}px ${FONT}`; w += g.measureText(b.t).width; }
    else { g.font = `800 ${size * 0.66}px ${FONT}`; w += Math.max(g.measureText(b.n).width, g.measureText(b.d).width) + size * 0.24; }
  }
  return w;
}
export function drawMaths(g: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, maxW: number, fill: string): void {
  const bs = bits(s);
  const w0 = measure(g, bs, size); if (w0 > maxW) size *= maxW / w0;
  let x = cx - measure(g, bs, size) / 2;
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = fill;
  for (const b of bs) {
    if ('t' in b) { g.font = `800 ${size}px ${FONT}`; g.fillText(b.t, x, cy + size * 0.04); x += g.measureText(b.t).width; }
    else {
      const k = size * 0.66; g.font = `800 ${k}px ${FONT}`;
      const w = Math.max(g.measureText(b.n).width, g.measureText(b.d).width) + size * 0.24;
      g.textAlign = 'center'; g.fillText(b.n, x + w / 2, cy - k * 0.58); g.fillText(b.d, x + w / 2, cy + k * 0.66);
      g.fillRect(x + size * 0.05, cy - size * 0.035, w - size * 0.1, size * 0.07); g.textAlign = 'left'; x += w;
    }
  }
}
export type SignStyle = 'plain' | 'wrong' | 'right' | 'chosen';
const EDGE: Record<SignStyle, string> = { plain: '#5ff5e2', wrong: '#8a97a5', right: '#ffb52e', chosen: '#ffffff' };
/** A chamfered plaque with maths on it. All answers share one style until answered. */
export class Sign {
  readonly texture: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** The words last painted on the sign. */
  text = '';
  private c: HTMLCanvasElement; private g: CanvasRenderingContext2D; private key = '';
  constructor(w: number, h: number, private res = 160) {
    [this.c, this.g] = canvas(Math.round(w * res), Math.round(h * res));
    this.texture = tex(this.c, false);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, fog: false, toneMapped: false }));
  }
  set(text: string, style: SignStyle = 'plain'): void {
    const key = text + style; if (key === this.key) return; this.key = key; this.text = text;
    const { c, g } = this, W = c.width, H = c.height, e = this.res * 0.07, k = H * 0.24;
    g.clearRect(0, 0, W, H);
    // Dark glass set in the stone, cut across two corners. No rim: the light comes from the writing.
    const cut = H * 0.16;
    g.beginPath(); g.moveTo(cut, 0); g.lineTo(W, 0); g.lineTo(W, H - cut); g.lineTo(W - cut, H); g.lineTo(0, H); g.lineTo(0, cut); g.closePath();
    const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, style === 'wrong' ? '#4a5262' : '#101a2e'); f.addColorStop(1, style === 'wrong' ? '#394150' : '#1b2a47'); g.fillStyle = f; g.fill();
    g.fillStyle = EDGE[style]; g.fillRect(cut * 0.6, H - e * 0.9, W - cut * 1.8, e * 0.9);
    if (style === 'wrong') { // shape cue as well as colour
      g.strokeStyle = '#c9d2da'; g.lineWidth = e * 0.8; g.lineCap = 'round';
      const q = H * 0.13, x = W - k * 0.8, y = k * 0.85; g.beginPath(); g.moveTo(x - q, y - q); g.lineTo(x + q, y + q); g.moveTo(x + q, y - q); g.lineTo(x - q, y + q); g.stroke();
    }
    if (style === 'right') {
      g.strokeStyle = '#ffb52e'; g.lineWidth = e; g.lineCap = g.lineJoin = 'round';
      const q = H * 0.14, x = W - k * 0.9, y = k * 0.9; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - q * 0.2, y + q * 0.8); g.lineTo(x + q, y - q * 0.8); g.stroke();
    }
    const frac = text.includes('{');
    const mark = style === 'plain' ? 0 : k * 1.5; // the tick or cross keeps its own corner
    drawMaths(g, text, (W - mark) / 2, H / 2, H * (frac ? 0.7 : 0.68), W - mark - k * 1.1, style === 'wrong' ? '#c9d2da' : '#F8F9FC');
    this.texture.needsUpdate = true;
  }
  redraw(): void { this.key = ''; }
  dispose(): void { this.texture.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
