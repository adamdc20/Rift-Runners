/** The explorer: an original character built from soft shapes, one jointed rig, posed by code. */
import * as THREE from 'three';
import { Batch, type Mat, type Xf } from './batch';
import { outfitColours, type OutfitColours } from './palette';
import type { OutfitId } from '../progress/types';

export interface HeroPose {
  speed: number; // 0..1
  grounded: boolean; vy: number; gliding: boolean; launching: boolean; bubble: boolean;
}
type Joint = THREE.Group;
const SKIN = '#e2a47c', SKIN2 = '#c67f5f', SOLE = '#f3f0ea', GLOVE = '#33303a', DARK = '#2a2630';

export class Hero {
  readonly root = new THREE.Group();
  private body: Joint = new THREE.Group(); private torso: Joint = new THREE.Group(); private head: Joint = new THREE.Group();
  private armL: Joint = new THREE.Group(); private armR: Joint = new THREE.Group(); private foreL: Joint = new THREE.Group(); private foreR: Joint = new THREE.Group();
  private legL: Joint = new THREE.Group(); private legR: Joint = new THREE.Group(); private shinL: Joint = new THREE.Group(); private shinR: Joint = new THREE.Group();
  private jets = new THREE.Group();
  private bubble: THREE.Mesh;
  private phase = 0; private t = 0; private squash = 0; private lids: THREE.Object3D = new THREE.Group();
  celebrate = false;
  outfit: OutfitId = 'explorer';

  constructor(private mats: Record<Mat, THREE.Material>, private shadow = true) {
    this.root.add(this.body);
    this.body.add(this.torso, this.legL, this.legR);
    this.torso.add(this.head, this.armL, this.armR);
    this.armL.add(this.foreL); this.armR.add(this.foreR); this.legL.add(this.shinL); this.legR.add(this.shinR);
    this.body.position.y = 0.62;
    this.torso.position.y = 0.02; this.head.position.y = 0.56;
    this.armL.position.set(-0.265, 0.42, 0); this.armR.position.set(0.265, 0.42, 0);
    this.foreL.position.y = this.foreR.position.y = -0.22;
    this.legL.position.set(-0.125, 0, 0); this.legR.position.set(0.125, 0, 0);
    this.shinL.position.y = this.shinR.position.y = -0.27;
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 16), new THREE.MeshBasicMaterial({ color: '#8ff5e8', transparent: true, opacity: 0.28, depthWrite: false }));
    this.bubble.position.y = 0.8; this.bubble.visible = false; this.root.add(this.bubble);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 10, 1, true).translate(0, -0.27, 0), new THREE.MeshBasicMaterial({ color: '#7ffcee', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    for (const x of [-0.1, 0.1]) { const j = jet.clone(); j.position.set(x, 0.12, 0.33); this.jets.add(j); }
    this.torso.add(this.jets);
    this.dress('explorer');
  }

  /** Forward is -z. */
  dress(id: OutfitId): void {
    this.outfit = id;
    const k: OutfitColours = outfitColours[id];
    const fill = (j: Joint, make: (b: Batch) => void) => {
      for (const o of [...j.children]) if (o.userData.skin) { j.remove(o); o.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); }
      const b = new Batch(4); make(b);
      const g = b.build(this.mats, this.shadow); g.userData.skin = true; j.add(g);
    };
    const P = (c: string, c2?: string) => ({ c, c2 });
    const at = (x: number, y: number, z: number, r?: Xf['r']): Xf => ({ p: [x, y, z], r });
    fill(this.torso, (b) => {
      // Jacket, hem, zip and pockets
      b.ball('paint', 0.255, 0.31, 0.195, at(0, 0.28, 0), P(k.jacket, k.jacket), 3);
      b.tube('paint', 0.235, 0.262, 0.17, at(0, 0.1, 0), P(k.jacket), 18);
      b.tube('paint', 0.268, 0.262, 0.06, at(0, 0.03, 0), P(k.trim), 18);
      b.box('paint', 0.035, 0.36, 0.02, at(0, 0.25, -0.196), P(k.trim), 0.01);
      b.box('paint', 0.13, 0.12, 0.05, at(-0.13, 0.14, -0.195, [0, 0.35, 0]), P(k.shirt), 0.02);
      b.box('paint', 0.13, 0.12, 0.05, at(0.13, 0.14, -0.195, [0, -0.35, 0]), P(k.shirt), 0.02);
      b.tube('paint', 0.27, 0.27, 0.045, at(0, 0.075, 0), P('#6d4a35'), 18);
      b.box('paint', 0.08, 0.075, 0.04, at(0, 0.075, -0.262), P(k.trim), 0.015);
      b.box('paint', 0.09, 0.13, 0.09, at(0.25, 0.0, 0.05), P('#7d573d'), 0.025);
      // Chunky hood round the neck
      b.add('paint', new THREE.TorusGeometry(0.165, 0.072, 8, 18), { p: [0, 0.505, 0.015], r: [Math.PI / 2 + 0.16, 0, 0], s: [1, 1.05, 1] }, P(k.hood));
      b.ball('paint', 0.17, 0.12, 0.11, at(0, 0.47, 0.14), P(k.hood), 2);
      // Round energy pack
      b.ball('paint', 0.2, 0.22, 0.13, at(0, 0.27, 0.235), P(k.pack, '#b9b2a4'), 3);
      b.box('paint', 0.3, 0.07, 0.13, at(0, 0.1, 0.24), P('#6b6470'), 0.03);
      b.add('paint', new THREE.TorusGeometry(0.115, 0.028, 8, 20), at(0, 0.28, 0.35), P('#5d6472'));
      b.add('glow', new THREE.CircleGeometry(0.095, 20), at(0, 0.28, 0.368), P('#5ff5e2'));
      b.add('glow', new THREE.CircleGeometry(0.042, 14), at(0, 0.28, 0.372), P('#ffffff'));
      for (const x of [-0.14, 0.14]) { b.box('paint', 0.05, 0.42, 0.03, at(x, 0.31, -0.165, [0.12, 0, 0]), P('#7d573d'), 0.012); b.tube('paint', 0.035, 0.045, 0.09, at(x * 0.72, 0.08, 0.32), P('#5d6472'), 10); }
      b.tube('paint', 0.085, 0.1, 0.1, at(0, 0.53, 0), P(SKIN2), 12);
    });
    fill(this.head, (b) => {
      b.ball('paint', 0.235, 0.235, 0.225, at(0, 0.2, 0), P(SKIN, SKIN2), 3);
      b.ball('paint', 0.15, 0.09, 0.1, at(0, 0.075, -0.1), P(SKIN), 2);
      for (const s of [-1, 1]) {
        b.ball('paint', 0.045, 0.06, 0.035, at(s * 0.235, 0.18, 0.01), P(SKIN, SKIN2), 2);
        b.ball('paint', 0.05, 0.066, 0.028, at(s * 0.088, 0.185, -0.205, [0, -s * 0.36, 0]), P('#ffffff'), 2);
        b.ball('paint', 0.03, 0.043, 0.02, at(s * 0.084, 0.182, -0.226, [0, -s * 0.36, 0]), P('#4a2c1c'), 2);
        b.ball('paint', 0.01, 0.012, 0.01, at(s * 0.084 + 0.012, 0.2, -0.243), P('#ffffff'), 1);
        b.box('paint', 0.085, 0.022, 0.03, at(s * 0.09, 0.272, -0.212, [0.2, -s * 0.36, -s * 0.12]), P(DARK), 0.008);
        b.ball('paint', 0.035, 0.02, 0.012, at(s * 0.135, 0.115, -0.188, [0, -s * 0.6, 0]), P('#ea8f74'), 1);
      }
      b.ball('paint', 0.022, 0.018, 0.022, at(0, 0.14, -0.232), P(SKIN2), 1);
      b.add('paint', new THREE.TorusGeometry(0.05, 0.011, 6, 12, Math.PI), { p: [0, 0.1, -0.21], r: [0.25, 0, Math.PI] }, P('#7a3426'));
      // Tousled hair: a cap plus swept tufts, deliberately asymmetrical
      const H = P(k.hair, '#3a1f17');
      b.ball('paint', 0.252, 0.2, 0.245, at(0, 0.29, 0.035), H, 3);
      b.ball('paint', 0.22, 0.18, 0.12, at(0, 0.17, 0.15), H, 2);
      const tuft = (x: number, y: number, z: number, rx: number, rz: number, l: number, w = 0.085) =>
        b.add('paint', new THREE.ConeGeometry(w, l, 6), { p: [x, y, z], r: [rx, 0, rz] }, { c: '#7a4a30', c2: k.hair });
      tuft(0.02, 0.5, 0, -0.5, -0.15, 0.26, 0.1); tuft(-0.12, 0.48, 0.02, -0.4, 0.55, 0.24); tuft(0.13, 0.47, 0.04, -0.3, -0.7, 0.24); tuft(0.0, 0.47, 0.13, 0.7, 0.1, 0.25);
      tuft(-0.2, 0.38, 0.06, 0, 1.2, 0.22); tuft(0.21, 0.36, 0.06, 0.1, -1.3, 0.22); tuft(0.1, 0.42, 0.18, 1.1, -0.4, 0.24); tuft(-0.1, 0.4, 0.19, 1.2, 0.5, 0.24);
      tuft(-0.13, 0.28, 0.23, 1.9, 0.3, 0.2); tuft(0.12, 0.27, 0.23, 2, -0.2, 0.2); tuft(0, 0.2, 0.25, 2.3, 0, 0.2);
      tuft(-0.11, 0.4, -0.18, -1.7, 0.5, 0.2, 0.075); tuft(0.03, 0.42, -0.19, -1.6, -0.1, 0.22, 0.08); tuft(0.14, 0.39, -0.16, -1.6, -0.6, 0.2, 0.07);
      // Goggles pushed up on a band
      b.add('paint', new THREE.TorusGeometry(0.243, 0.024, 6, 26), { p: [0, 0.31, 0.01], r: [Math.PI / 2 - 0.18, 0, 0] }, P(k.band));
      for (const s of [-1, 1]) {
        b.add('paint', new THREE.TorusGeometry(0.06, 0.02, 7, 14), at(s * 0.075, 0.345, -0.232, [0.25, -s * 0.25, 0]), P(k.band));
        b.add('glow', new THREE.CircleGeometry(0.052, 14), { p: [s * 0.075, 0.347, -0.24], r: [0.25 , Math.PI - s * 0.25, 0] }, P('#ffb84d'));
      }
    });
    for (const [j, f, s] of [[this.armL, this.foreL, -1], [this.armR, this.foreR, 1]] as const) {
      fill(j, (b) => {
        b.ball('paint', 0.098, 0.1, 0.098, at(0, -0.01, 0), P(k.jacket), 2);
        b.tube('paint', 0.086, 0.082, 0.21, at(0, -0.115, 0), P(k.jacket), 12);
        b.box('paint', 0.02, 0.075, 0.075, at(s * 0.09, -0.07, 0), P(k.trim), 0.01);
      });
      fill(f, (b) => {
        b.tube('paint', 0.1, 0.092, 0.1, at(0, -0.03, 0), P(k.trim), 12);
        b.tube('paint', 0.052, 0.048, 0.13, at(0, -0.12, 0), P(SKIN, SKIN2), 10);
        b.ball('paint', 0.07, 0.08, 0.07, at(0, -0.215, 0), P(GLOVE), 2);
        b.ball('paint', 0.045, 0.045, 0.05, at(0, -0.285, -0.012), P(SKIN), 1);
        b.tube('paint', 0.074, 0.07, 0.03, at(0, -0.165, 0), P(k.trim), 12);
      });
    }
    for (const [j, f, s] of [[this.legL, this.shinL, -1], [this.legR, this.shinR, 1]] as const) {
      fill(j, (b) => {
        b.ball('paint', 0.128, 0.12, 0.13, at(0, -0.02, 0), P(k.trousers), 2);
        b.tube('paint', 0.122, 0.118, 0.24, at(0, -0.14, 0), P(k.trousers), 12);
        b.box('paint', 0.045, 0.14, 0.13, at(s * 0.11, -0.15, 0), P(k.trousers, DARK), 0.02);
      });
      fill(f, (b) => {
        b.ball('paint', 0.122, 0.1, 0.125, at(0, -0.02, 0), P(k.trousers), 2);
        b.tube('paint', 0.072, 0.07, 0.12, at(0, -0.14, 0), P('#e8dfd2'), 10);
        b.tube('paint', 0.098, 0.105, 0.11, at(0, -0.215, 0), P(k.boots), 12);
        b.ball('paint', 0.112, 0.092, 0.17, at(0, -0.27, -0.05), P(k.boots), 2);
        b.box('paint', 0.225, 0.07, 0.345, at(0, -0.325, -0.045), P(SOLE, '#c9c3bb'), 0.034);
        b.box('paint', 0.14, 0.028, 0.03, at(0, -0.22, -0.125, [0.5, 0, 0]), P(SOLE), 0.01);
      });
    }
    this.head.add(this.lids);
  }

  land(speed: number): void { this.squash = Math.min(0.24, speed * 0.018); }

  update(dt: number, p: HeroPose, calm: boolean): void {
    this.t += dt; this.squash *= Math.exp(-11 * dt);
    const s = p.speed;
    this.phase += dt * (5.5 + s * 9) * (s > 0.05 ? 1 : 0);
    const w = Math.sin(this.phase), c = Math.cos(this.phase);
    const k = 1 - Math.exp(-16 * dt);
    const to = (o: THREE.Object3D, x: number, y = 0, z = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
    let bob = 0;
    this.jets.visible = p.gliding || p.launching;
    if (this.jets.visible) this.jets.scale.set(1, calm ? 1 : 0.8 + Math.sin(this.t * 50) * 0.2, 1);
    this.bubble.visible = p.bubble;
    if (this.celebrate) {
      const h = Math.sin(this.t * 5);
      bob = Math.max(0, h) * 0.12;
      to(this.torso, -0.08, 0.1, 0.05); to(this.head, -0.15 + h * 0.05, 0, 0);
      to(this.armR, 0.25, 0, 2.65 + h * 0.1); to(this.foreR, 0.2); to(this.armL, 0.7, 0, -0.55); to(this.foreL, 1.6);
      to(this.legL, 0.05, 0, -0.12); to(this.legR, 0.05, 0, 0.12); to(this.shinL, -0.05); to(this.shinR, -0.05);
    } else if (!p.grounded) {
      if (p.gliding) {
        const f = Math.sin(this.t * 7) * 0.06;
        to(this.torso, -0.3); to(this.head, 0.25); to(this.armL, -0.3, 0, -1.35 + f); to(this.armR, -0.3, 0, 1.35 - f); to(this.foreL, 0.25); to(this.foreR, 0.25);
        to(this.legL, -0.35 + f); to(this.legR, -0.1 - f); to(this.shinL, -0.5); to(this.shinR, -0.7);
      } else if (p.vy > 0) {
        to(this.torso, -0.12); to(this.head, 0.12); to(this.armL, 2.1, 0, -0.35); to(this.armR, 1.2, 0, 0.35); to(this.foreL, 0.6); to(this.foreR, 0.9);
        to(this.legL, 1.05); to(this.legR, -0.35); to(this.shinL, -1.35); to(this.shinR, -0.5);
      } else {
        to(this.torso, -0.05); to(this.head, -0.05); to(this.armL, 0.9, 0, -1); to(this.armR, 0.9, 0, 1); to(this.foreL, 0.6); to(this.foreR, 0.6);
        to(this.legL, 0.55); to(this.legR, 0.1); to(this.shinL, -0.8); to(this.shinR, -0.4);
      }
    } else if (s > 0.05) {
      const a = 0.35 + s * 0.65;
      bob = Math.abs(c) * 0.075 * s;
      to(this.torso, -0.1 - s * 0.14, w * 0.13 * s, 0); to(this.head, 0.12 + s * 0.05, -w * 0.09 * s, 0);
      to(this.legL, w * a); to(this.legR, -w * a);
      to(this.shinL, -Math.max(0, -c) * 1.4 * a - 0.15); to(this.shinR, -Math.max(0, c) * 1.4 * a - 0.15);
      to(this.armL, -w * a * 0.95, 0, -0.14); to(this.armR, w * a * 0.95, 0, 0.14); to(this.foreL, 0.5 + s * 0.75); to(this.foreR, 0.5 + s * 0.75);
    } else {
      const b = calm ? 0 : Math.sin(this.t * 2.1);
      to(this.torso, -0.02 + b * 0.012); to(this.head, 0.02 - b * 0.02, calm ? 0 : Math.sin(this.t * 0.6) * 0.22);
      to(this.armL, 0.03 + b * 0.03, 0, -0.17); to(this.armR, 0.03 - b * 0.03, 0, 0.17); to(this.foreL, 0.22); to(this.foreR, 0.22);
      to(this.legL, 0.02, 0, -0.06); to(this.legR, -0.02, 0, 0.06); to(this.shinL, 0); to(this.shinR, 0);
    }
    this.body.position.y = 0.62 + bob - this.squash * 0.5;
    const stretch = p.grounded ? 0 : THREE.MathUtils.clamp(p.vy * 0.007, -0.06, 0.08);
    this.body.scale.set(1 + this.squash * 0.5 - stretch * 0.5, 1 - this.squash + stretch, 1 + this.squash * 0.5 - stretch * 0.5);
  }
}
