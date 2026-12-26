/** Gathers many small coloured shapes and welds them into one mesh per material, keeping draw calls low. */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../sim/rng';

export type Mat = 'pave' | 'brick' | 'rock' | 'paint' | 'leaf' | 'grass' | 'glow' | 'glass';
export type Xf = { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number };

const m4 = new THREE.Matrix4(), eul = new THREE.Euler(), qt = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
export function matrix(x: Xf): THREE.Matrix4 {
  const r = x.r ?? [0, 0, 0], s = x.s ?? 1;
  qt.setFromEuler(eul.set(r[0], r[1], r[2], 'YXZ'));
  pv.set(...(x.p ?? [0, 0, 0]));
  if (typeof s === 'number') sv.set(s, s, s); else sv.set(...s);
  return m4.compose(pv, qt, sv).clone();
}

export interface Paint {
  /** Main colour. */
  c: string;
  /** Colour towards the bottom of the shape (cheap painted shading). */
  c2?: string;
  /** Random brightness variation, 0..1. */
  vary?: number;
}

export class Batch {
  private parts = new Map<Mat, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private rnd: () => number;
  /** `plain` drops surface textures so distant scenery costs one or two draw calls. */
  constructor(seed = 1, private plain = false) { this.rnd = rng(seed); }

  push(x: Xf): this { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrix(x))); return this; }
  pop(): this { this.stack.pop(); return this; }

  add(mat: Mat, geo: THREE.BufferGeometry, x: Xf, paint: Paint): this {
    if (mat === 'rock') mat = 'paint'; // facets come from the normals, so one material serves both
    else if (mat === 'grass') mat = 'leaf';
    if (this.plain && (mat === 'pave' || mat === 'brick' || mat === 'leaf')) mat = 'paint';
    const g = geo.clone();
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const pos = g.attributes.position as THREE.BufferAttribute, n = pos.count;
    // Colour, light at the top and c2 at the bottom of the untransformed shape.
    g.computeBoundingBox();
    const lo = g.boundingBox!.min.y, hi = g.boundingBox!.max.y;
    const a = new THREE.Color(paint.c), b = new THREE.Color(paint.c2 ?? paint.c), t = new THREE.Color();
    const v = 1 + (this.rnd() - 0.5) * (paint.vary ?? 0);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      t.copy(b).lerp(a, hi > lo ? (pos.getY(i) - lo) / (hi - lo) : 1).multiplyScalar(v);
      col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(matrix(x));
    if (mat === 'pave' || mat === 'brick' || mat === 'leaf') boxUV(g, mat === 'pave' ? 0.2 : mat === 'brick' ? 0.24 : 0.95);
    else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.applyMatrix4(this.stack[this.stack.length - 1]);
    const list = this.parts.get(mat);
    if (list) list.push(g); else this.parts.set(mat, [g]);
    return this;
  }

  box(mat: Mat, w: number, h: number, d: number, x: Xf, paint: Paint, bevel = 0.08): this {
    return this.add(mat, roundedBox(w, h, d, Math.min(bevel, w / 2.2, h / 2.2, d / 2.2)), x, paint);
  }
  /** A bevelled block whose top and bottom differ in size. Good for limbs, clothing and carved stone. */
  taper(mat: Mat, w1: number, d1: number, w2: number, d2: number, h: number, x: Xf, paint: Paint, bevel = 0.03): this {
    const W = Math.max(w1, w2), D = Math.max(d1, d2), g = roundedBox(W, h, D, Math.min(bevel, w1 / 2.2, w2 / 2.2, h / 2.2, d1 / 2.2, d2 / 2.2)).clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + 0.5; p.setX(i, (p.getX(i) / W) * (w2 + (w1 - w2) * t)); p.setZ(i, (p.getZ(i) / D) * (d2 + (d1 - d2) * t)); }
    return this.add(mat, g, x, paint);
  }
  ball(mat: Mat, rx: number, ry: number, rz: number, x: Xf, paint: Paint, detail = 2): this {
    return this.add(mat, ico(detail), { ...x, s: [rx, ry, rz] }, paint);
  }
  tube(mat: Mat, r1: number, r2: number, h: number, x: Xf, paint: Paint, sides = 12): this {
    return this.add(mat, new THREE.CylinderGeometry(r1, r2, h, sides), x, paint);
  }

  build(mats: Record<Mat, THREE.Material>, shadow = true): THREE.Group {
    const out = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const g = mergeGeometries(list, false)!;
      list.forEach((q) => q.dispose());
      const mesh = new THREE.Mesh(g, mats[mat]);
      mesh.castShadow = shadow && mat !== 'glow' && mat !== 'glass';
      mesh.receiveShadow = mat !== 'glow' && mat !== 'glass';
      g.computeBoundingSphere();
      out.add(mesh);
    }
    this.parts.clear();
    return out;
  }
}

const cache = new Map<string, THREE.BufferGeometry>();
/** A box with bevelled edges in 44 triangles; blended normals make the bevel read as rounded. */
function roundedBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const k = `${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)},${r.toFixed(2)}`;
  let g = cache.get(k);
  if (g) return g;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], H = [w / 2, h / 2, d / 2];
  const S = [-1, 1], id = (sx: number, sy: number, sz: number, ax: number) => (((sx + 1) / 2) * 4 + ((sy + 1) / 2) * 2 + (sz + 1) / 2) * 3 + ax;
  for (const sx of S) for (const sy of S) for (const sz of S) for (let ax = 0; ax < 3; ax++) {
    const sg = [sx, sy, sz];
    for (let c = 0; c < 3; c++) { pos.push(sg[c] * (H[c] - (c === ax ? 0 : r))); nor.push(c === ax ? sg[c] : 0); }
  }
  const P = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const tri = (a: number, b: number, c: number) => { // wind outwards from the centre
    const A = P(a), n = P(b).sub(A).cross(P(c).sub(A));
    if (n.dot(P(a).add(P(b)).add(P(c))) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  const quad = (a: number, b: number, c: number, e: number) => { tri(a, b, c); tri(b, e, c); };
  const at = (ax: number, v: number, u: number, q: number, f: number) => { const o = [0, 0, 0]; o[ax] = v; o[(ax + 1) % 3] = u; o[(ax + 2) % 3] = q; return id(o[0], o[1], o[2], f); };
  for (let ax = 0; ax < 3; ax++) {
    for (const v of S) quad(at(ax, v, -1, -1, ax), at(ax, v, 1, -1, ax), at(ax, v, -1, 1, ax), at(ax, v, 1, 1, ax));
    const u = (ax + 1) % 3, q = (ax + 2) % 3; // the four edges running along this axis
    for (const a of S) for (const b of S) quad(at(ax, -1, a, b, u), at(ax, 1, a, b, u), at(ax, -1, a, b, q), at(ax, 1, a, b, q));
  }
  for (const sx of S) for (const sy of S) for (const sz of S) tri(id(sx, sy, sz, 0), id(sx, sy, sz, 1), id(sx, sy, sz, 2));
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(48), 2)); g.setIndex(idx);
  cache.set(k, g);
  return g;
}
function ico(detail: number): THREE.BufferGeometry {
  const k = `ico${detail}`;
  let g = cache.get(k);
  if (!g) {
    const raw: THREE.BufferGeometry = detail < 0 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, detail);
    raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); g = mergeVertices(raw, 1e-4);
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    // Smooth normals: on a unit sphere the normal is the position.
    g.setAttribute('normal', (g.attributes.position as THREE.BufferAttribute).clone());
    cache.set(k, g);
  }
  return g;
}

/** Project a texture on from the nearest axis, so paving size is constant on every platform. */
function boxUV(g: THREE.BufferGeometry, k: number): void {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax > az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Craggy underside of a floating island: rings of the outline shrinking downwards with noise, flat shaded. */
export function crag(outline: [number, number][], depth: number, seed: number): THREE.BufferGeometry {
  const rnd = rng(seed), rings = 4, n = outline.length;
  const pts: THREE.Vector3[][] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, k = r === 0 ? 0.97 : (1 - t) ** 0.62 * 0.93;
    pts.push(outline.map(([x, z], i) => {
      const j = r === 0 ? 1 : 0.8 + rnd() * 0.34;
      const y = -depth * (t ** 1.15) * (r === 0 ? 1 : 0.85 + rnd() * 0.3) - (r > 0 && i % 3 === 0 ? depth * 0.07 : 0);
      return new THREE.Vector3(x * k * j, y, z * k * j);
    }));
  }
  const tri: number[] = [];
  const put = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = pts[r][i], b = pts[r][j], c = pts[r + 1][i], d = pts[r + 1][j];
    put(a, b, c); put(b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.computeVertexNormals();
  return g;
}
export const ring = (r: number, n = 14): [number, number][] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r];
});
export const rect = (hx: number, hz: number, per = 5): [number, number][] => {
  const o: [number, number][] = [];
  for (let i = 0; i < per; i++) o.push([hx, -hz + (2 * hz * i) / per]);
  for (let i = 0; i < per; i++) o.push([hx - (2 * hx * i) / per, hz]);
  for (let i = 0; i < per; i++) o.push([-hx, hz - (2 * hz * i) / per]);
  for (let i = 0; i < per; i++) o.push([-hx + (2 * hx * i) / per, -hz]);
  return o;
};
