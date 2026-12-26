/** The explorer: an original character with one jointed rig, posed by code. Forward is -z. */
import * as THREE from 'three';
import { Batch, type Mat, type Xf } from './batch';
import { outfitColours, type OutfitColours } from './palette';
import type { OutfitId } from '../progress/types';

export interface HeroPose {
  speed: number; // 0..1
  grounded: boolean; vy: number; gliding: boolean; launching: boolean; bubble: boolean;
}
type Joint = THREE.Group;
const SKIN = '#d9966c', SKIN2 = '#a9623f', SOLE = '#eef2f4', GLOVE = '#20242e', DARK = '#1b1a22', SLATE = '#3a4557', SLATE2 = '#232b39';
const HIP = 0.875, THIGH = 0.42, TAIL = 6;
const clamp = THREE.MathUtils.clamp;
const joint = (): Joint => new THREE.Group();

export class Hero {
  readonly root = new THREE.Group();
  private body = joint(); private torso = joint(); private head = joint();
  private armL = joint(); private armR = joint(); private foreL = joint(); private foreR = joint();
  private legL = joint(); private legR = joint(); private shinL = joint(); private shinR = joint(); private footL = joint(); private footR = joint();
  private wingL = joint(); private wingR = joint();
  /** Two scarf tails, each a chain that swings behind the explorer. */
  private tails: Joint[][] = [];
  private jets = new THREE.Group();
  private bubble: THREE.Mesh;
  private mats: Record<Mat, THREE.Material>;
  private phase = 0; private t = 0; private crouch = 0; private lead = 1; private wasGrounded = true;
  private yawWas = 0; private bank = 0; private open = 0;
  /** Counts footfalls so the stage can kick up dust in time with the stride. */
  steps = 0;
  celebrate = false;
  outfit: OutfitId = 'explorer';

  constructor(mats: Record<Mat, THREE.Material>, private shadow = true) {
    // A cool edge light keeps the explorer clear of bright stone and sky.
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    paint.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float edge = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.);
        outgoingLight += (vec3(.10, .15, .2) + diffuseColor.rgb * vec3(.6, .8, 1.)) * edge * .55;\n#include <opaque_fragment>`);
    };
    this.mats = { ...mats, paint };
    const rig = new THREE.Group(); rig.scale.set(1.14, 1.04, 1.14); this.root.add(rig); rig.add(this.body);
    this.body.add(this.torso, this.legL, this.legR);
    this.torso.add(this.head, this.armL, this.armR, this.wingL, this.wingR);
    this.armL.add(this.foreL); this.armR.add(this.foreR); this.legL.add(this.shinL); this.legR.add(this.shinR); this.shinL.add(this.footL); this.shinR.add(this.footR);
    this.body.position.y = HIP;
    this.head.position.y = 0.575; this.head.scale.set(1.12, 1.2, 1.12);
    this.armL.position.set(-0.225, 0.455, 0); this.armR.position.set(0.225, 0.455, 0);
    this.foreL.position.y = this.foreR.position.y = -0.255;
    this.legL.position.set(-0.1, -0.02, 0); this.legR.position.set(0.1, -0.02, 0);
    this.shinL.position.y = this.shinR.position.y = -THIGH;
    this.footL.position.y = this.footR.position.y = -0.375;
    this.wingL.position.set(-0.11, 0.42, 0.24); this.wingR.position.set(0.11, 0.42, 0.24);
    for (const x of [-0.045, 0.055]) {
      const chain: Joint[] = []; let at: THREE.Object3D = this.torso;
      for (let i = 0; i < TAIL; i++) { const j = joint(); j.position.set(i ? 0 : x, i ? -0.125 : 0.53, i ? 0 : 0.12); j.rotation.y = i ? 0.16 : x < 0 ? -0.35 : 0.3; at.add(j); at = j; chain.push(j); }
      this.tails.push(chain);
    }
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 16), new THREE.MeshBasicMaterial({ color: '#8ff5e8', transparent: true, opacity: 0.26, depthWrite: false }));
    this.bubble.position.y = 0.9; this.bubble.visible = false; this.root.add(this.bubble);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 10, 1, true).translate(0, -0.3, 0), new THREE.MeshBasicMaterial({ color: '#8ffff0', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    for (const x of [-0.075, 0.075]) { const j = jet.clone(); j.position.set(x, 0.12, 0.22); this.jets.add(j); }
    this.torso.add(this.jets);
    this.dress('explorer');
  }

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

    fill(this.body, (b) => { // pelvis, belt and hip pouch
      b.taper('paint', 0.27, 0.19, 0.25, 0.18, 0.17, at(0, 0, 0), P(k.trousers, DARK), 0.05);
      b.taper('paint', 0.29, 0.205, 0.285, 0.2, 0.05, at(0, 0.085, 0), P(SLATE, SLATE2), 0.015);
      b.box('paint', 0.075, 0.06, 0.03, at(0.03, 0.085, -0.108), P(k.trim), 0.01);
      b.taper('paint', 0.07, 0.11, 0.08, 0.13, 0.13, at(-0.165, 0.01, 0.03, [0, 0, -0.12]), P(SLATE, SLATE2), 0.02);
      b.box('paint', 0.012, 0.03, 0.09, at(-0.21, 0.045, 0.03, [0, 0, -0.12]), P(k.trim), 0.004);
    });
    fill(this.torso, (b) => {
      // Dark base layer at the waist, then a cropped jacket that widens to the shoulders.
      b.taper('paint', 0.27, 0.185, 0.25, 0.175, 0.16, at(0, 0.14, 0), P('#2a3040', DARK), 0.05);
      b.taper('paint', 0.41, 0.235, 0.3, 0.215, 0.29, at(0, 0.335, 0), P(k.jacket, k.jacket2), 0.06);
      b.taper('paint', 0.3, 0.215, 0.36, 0.26, 0.1, at(0, 0.165, 0), P(k.jacket, k.jacket2), 0.02); b.taper('paint', 0.362, 0.262, 0.366, 0.266, 0.026, at(0, 0.118, 0), P(k.trim, k.trim2), 0.008);
      // Slashed front panel and offset zip
      b.taper('paint', 0.2, 0.02, 0.11, 0.02, 0.27, at(0.04, 0.335, -0.112, [0.03, 0, -0.16]), P(k.shirt), 0.008);
      b.box('paint', 0.02, 0.3, 0.02, at(-0.055, 0.33, -0.121, [0.03, 0, -0.22]), P(k.trim), 0.006);
      b.box('glow', 0.07, 0.016, 0.012, at(0.12, 0.42, -0.124), P('#5ff5e2'), 0.004);
      // Shoulder yoke, with one hard guard on the left only
      b.taper('paint', 0.3, 0.2, 0.43, 0.23, 0.07, at(0, 0.485, 0.005), P(k.jacket, k.jacket), 0.03);
      b.taper('paint', 0.1, 0.16, 0.15, 0.2, 0.075, at(-0.215, 0.505, 0, [0, 0, 0.42]), P(k.trim, k.trim2), 0.025);
      b.taper('paint', 0.09, 0.14, 0.12, 0.17, 0.05, at(-0.262, 0.458, 0, [0, 0, 0.75]), P(SLATE, SLATE2), 0.02);
      // Cross strap
      b.box('paint', 0.045, 0.43, 0.014, at(0, 0.34, -0.124, [0.03, 0, 0.72]), P(SLATE2), 0.005);
      // Scarf wrapped high round the neck
      b.taper('paint', 0.2, 0.2, 0.27, 0.25, 0.085, at(0, 0.545, 0.0, [-0.1, 0, 0.05]), P(k.hood, k.trim2), 0.035);
      b.taper('paint', 0.17, 0.17, 0.22, 0.21, 0.06, at(0.005, 0.59, 0.005, [-0.14, 0.2, -0.06]), P(k.hood), 0.03);
      b.tube('paint', 0.058, 0.066, 0.14, at(0, 0.6, 0), P(SKIN2), 10);
      // Rift pack: a slim shell round a bright core, with the glider folded either side
      b.taper('paint', 0.21, 0.09, 0.17, 0.08, 0.34, at(0, 0.33, 0.155), P(SLATE, SLATE2), 0.03);
      b.taper('paint', 0.17, 0.07, 0.12, 0.05, 0.13, at(0, 0.44, 0.19, [-0.18, 0, 0]), P(k.pack), 0.025);
      b.taper('paint', 0.12, 0.06, 0.08, 0.05, 0.1, at(0, 0.2, 0.19, [0.12, 0, 0]), P(k.pack), 0.02);
      b.box('glow', 0.05, 0.13, 0.03, at(0, 0.325, 0.2), P('#5ff5e2'), 0.012);
      b.box('glow', 0.022, 0.09, 0.034, at(0, 0.325, 0.202), P('#ffffff'), 0.008);
      for (const x of [-0.075, 0.075]) b.tube('paint', 0.032, 0.045, 0.08, at(x, 0.15, 0.18), P('#59657a', SLATE2), 8);
    });
    for (const [w, s] of [[this.wingL, -1], [this.wingR, 1]] as const) fill(w, (b) => { // three overlapping blades
      for (let i = 0; i < 3; i++) {
        const L = 0.62 - i * 0.12;
        b.push({ r: [0, 0, s * (i * 0.26)] });
        b.taper('paint', 0.085, 0.014, 0.03, 0.01, L, at(0, -L / 2 - 0.02, i * 0.014), P(i ? SLATE : k.pack, SLATE), 0.006);
        b.box('glow', 0.012, L * 0.86, 0.018, at(s * 0.034, -L / 2, i * 0.014), P('#5ff5e2'), 0.004); b.pop();
      }
    });
    this.tails.forEach((chain, n) => chain.forEach((j, i) => fill(j, (b) => {
      const w = (n ? 0.085 : 0.1) * (1 - i * 0.05); b.taper('paint', w, 0.014, w * 0.96, 0.012, 0.135, at(0, -0.062, 0), P(i === TAIL - 1 ? k.jacket : k.hood, i > 2 ? k.trim2 : k.hood), 0.004);
    })));
    fill(this.head, (b) => {
      // One skin tone from brow to chin; a small wedge of a nose; hooded, level eyes.
      b.ball('paint', 0.133, 0.15, 0.15, at(0, 0.2, 0.004), P(SKIN), 3);
      b.taper('paint', 0.236, 0.215, 0.12, 0.14, 0.17, at(0, 0.112, -0.024), P(SKIN, '#c98660'), 0.06);
      b.taper('paint', 0.014, 0.02, 0.034, 0.036, 0.056, at(0, 0.158, -0.141, [0.12, 0, 0]), P('#e0a07a', SKIN), 0.007);
      for (const s of [-1, 1]) {
        b.ball('paint', 0.024, 0.042, 0.03, at(s * 0.136, 0.17, 0.012), P(SKIN, SKIN2), 1);
        b.ball('paint', 0.033, 0.024, 0.014, at(s * 0.057, 0.19, -0.137, [0, -s * 0.34, 0]), P('#f4f6f7'), 2);
        b.ball('paint', 0.0185, 0.0225, 0.01, at(s * 0.0545, 0.19, -0.147, [0, -s * 0.3, 0]), P('#2a7f86', '#14484e'), 2);
        b.ball('paint', 0.0105, 0.0135, 0.006, at(s * 0.054, 0.191, -0.155), P('#0b1016'), 1);
        b.ball('paint', 0.0045, 0.005, 0.003, at(s * 0.054 + 0.006, 0.198, -0.16), P('#ffffff'), 0);
        b.taper('paint', 0.072, 0.02, 0.08, 0.026, 0.017, at(s * 0.058, 0.2125, -0.141, [0.1, -s * 0.34, s * 0.05]), P('#c98660'), 0.006); // upper lid
        b.box('paint', 0.076, 0.007, 0.016, at(s * 0.058, 0.2035, -0.1465, [0.1, -s * 0.34, s * 0.05]), P(DARK), 0.003);
        b.taper('paint', 0.074, 0.018, 0.066, 0.018, 0.015, at(s * 0.06, 0.24, -0.139, [0.15, -s * 0.36, s * 0.12]), P(k.hair, k.hair2), 0.005);
      }
      b.box('paint', 0.046, 0.008, 0.012, at(-0.004, 0.092, -0.119, [0, 0.05, 0.03]), P('#7a3a2a'), 0.003); // half a smile
      b.box('paint', 0.024, 0.008, 0.012, at(0.027, 0.0962, -0.1155, [0, -0.25, 0.42]), P('#7a3a2a'), 0.003);
      // Hair: rows of overlapping locks swept back from the brow and down to the collar, one pale streak
      const H = P(k.hair, k.hair2);
      b.ball('paint', 0.14, 0.13, 0.142, at(0, 0.243, 0.032), P(k.hair2), 2);
      const lock = (x: number, y: number, z: number, rx: number, rz: number, l: number, w = 0.06, c = H) => b.taper('paint', w * 0.22, w * 0.18, w * 1.6, w, l, { p: [x, y, z], r: [rx, 0, rz] }, c, 0.008);
      lock(-0.055, 0.37, -0.085, 0.75, -0.5, 0.2, 0.065); lock(0.015, 0.395, -0.08, 0.7, -0.6, 0.23, 0.07, P(k.streak, k.hair)); lock(0.08, 0.375, -0.06, 0.8, -0.85, 0.2, 0.06);
      lock(-0.07, 0.385, 0.0, 1.0, -0.3, 0.21, 0.065); lock(0.01, 0.41, 0.01, 1.0, -0.45, 0.24, 0.075, P(k.streak, k.hair)); lock(0.085, 0.385, 0.015, 1.05, -0.75, 0.21, 0.065);
      for (const [y, z, n, rx, l, w] of [[0.36, 0.115, 4, 1.75, 0.19, 0.07], [0.285, 0.155, 5, 2.25, 0.19, 0.066], [0.205, 0.15, 5, 2.65, 0.17, 0.06], [0.14, 0.12, 4, 2.9, 0.13, 0.052]] as const)
        for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; lock(u * 0.115, y - Math.abs(u) * 0.012, z - u * u * 0.075, rx, -u * 0.55 + 0.12, l, w, P(k.hair, i % 2 ? k.hair2 : k.hair)); }
      // Visor pushed up on the brow
      b.add('paint', new THREE.TorusGeometry(0.153, 0.013, 6, 26), { p: [0, 0.285, 0.008], r: [Math.PI / 2 - 0.14, 0, 0] }, P(SLATE2));
      for (const s of [-1, 1]) {
        b.taper('paint', 0.1, 0.03, 0.085, 0.03, 0.062, at(s * 0.052, 0.305, -0.15, [0.3, -s * 0.36, s * 0.06]), P(SLATE, SLATE2), 0.012);
        b.taper('glow', 0.082, 0.012, 0.066, 0.012, 0.04, at(s * 0.054, 0.308, -0.166, [0.3, -s * 0.36, s * 0.06]), P(k.lens, k.trim2), 0.006);
      }
    });
    for (const [j, f, s] of [[this.armL, this.foreL, -1], [this.armR, this.foreR, 1]] as const) {
      fill(j, (b) => {
        b.taper('paint', 0.115, 0.13, 0.15, 0.155, 0.12, at(0, 0.01, 0), P(k.jacket), 0.045);
        b.taper('paint', 0.142, 0.15, 0.1, 0.105, 0.29, at(0, -0.13, 0), P(k.jacket, k.jacket2), 0.035);
        b.box('paint', 0.012, 0.15, 0.035, at(s * 0.057, -0.12, 0, [0, 0, s * 0.05]), P(k.shirt), 0.004);
      });
      fill(f, (b) => {
        b.taper('paint', 0.096, 0.1, 0.092, 0.095, 0.11, at(0, -0.02, 0), P(k.jacket2, '#2a3040'), 0.035);
        if (s < 0) { // Rift gauntlet: a tool for reading energy, on one arm only
          b.taper('paint', 0.12, 0.125, 0.09, 0.095, 0.19, at(0, -0.125, 0), P(SLATE, SLATE2), 0.025);
          b.taper('paint', 0.05, 0.13, 0.04, 0.1, 0.13, at(-0.05, -0.115, 0), P(k.trim, k.trim2), 0.015);
          b.box('glow', 0.02, 0.085, 0.03, at(-0.078, -0.115, 0), P('#5ff5e2'), 0.006);
        } else {
          b.taper('paint', 0.092, 0.095, 0.07, 0.072, 0.19, at(0, -0.115, 0), P('#2a3040', DARK), 0.025);
          for (const y of [-0.13, -0.16, -0.19]) b.taper('paint', 0.084, 0.086, 0.08, 0.082, 0.018, at(0, y, 0, [0, 0, 0.08]), P(k.shirt), 0.006);
        }
        b.taper('paint', 0.075, 0.085, 0.066, 0.08, 0.085, at(0, -0.255, -0.004), P(GLOVE), 0.02);
        b.taper('paint', 0.05, 0.074, 0.04, 0.05, 0.07, at(-s * 0.008, -0.315, -0.012, [0.5, 0, 0]), P(GLOVE), 0.016);
        b.box('paint', 0.026, 0.06, 0.028, at(-s * 0.035, -0.258, -0.04, [0.5, 0, s * 0.3]), P(GLOVE), 0.01);
      });
    }
    for (const [j, f, q, s] of [[this.legL, this.shinL, this.footL, -1], [this.legR, this.shinR, this.footR, 1]] as const) {
      fill(j, (b) => {
        b.taper('paint', 0.15, 0.17, 0.18, 0.195, 0.13, at(0, 0.015, 0), P(k.trousers), 0.05);
        b.taper('paint', 0.182, 0.196, 0.118, 0.13, THIGH + 0.05, at(0, -THIGH / 2 - 0.01, 0), P(k.trousers, k.trousers2), 0.045);
        b.box('paint', 0.012, 0.24, 0.04, at(s * 0.074, -0.17, 0, [0, 0, -s * 0.06]), P(k.trim, k.trim2), 0.004);
        if (s > 0) { b.taper('paint', 0.15, 0.165, 0.145, 0.16, 0.03, at(0, -0.2, 0), P(SLATE2), 0.008); b.taper('paint', 0.05, 0.1, 0.05, 0.09, 0.12, at(0.092, -0.2, 0, [0, 0, -0.06]), P(SLATE, SLATE2), 0.016); }
      });
      fill(f, (b) => {
        b.taper('paint', 0.112, 0.122, 0.112, 0.12, 0.12, at(0, -0.01, 0.002), P(k.trousers2), 0.04);
        b.taper('paint', 0.105, 0.04, 0.08, 0.035, 0.12, at(0, -0.005, -0.062, [0.06, 0, 0]), P(SLATE, SLATE2), 0.016); // knee guard
        b.box('paint', 0.05, 0.014, 0.012, at(0, 0.025, -0.084, [0.06, 0, 0]), P(k.trim), 0.004);
        b.taper('paint', 0.122, 0.136, 0.1, 0.108, 0.22, at(0, -0.11, 0.008), P(k.trousers2, k.trousers2), 0.035);
        b.taper('paint', 0.132, 0.142, 0.1, 0.115, 0.2, at(0, -0.275, 0.004), P(k.boots, k.boots2), 0.03); // boot shaft
        b.taper('paint', 0.142, 0.152, 0.138, 0.148, 0.03, at(0, -0.185, 0.004), P(SLATE2), 0.008);
        b.box('paint', 0.06, 0.09, 0.012, at(0, -0.27, -0.066, [-0.1, 0, 0]), P(k.shirt), 0.004);
      });
      fill(q, (b) => {
        b.taper('paint', 0.1, 0.13, 0.115, 0.29, 0.09, at(0, -0.015, -0.045), P(k.boots, k.boots2), 0.03);
        b.taper('paint', 0.1, 0.09, 0.115, 0.11, 0.05, at(0, -0.032, -0.15), P(SLATE, SLATE2), 0.02);
        b.taper('paint', 0.12, 0.3, 0.128, 0.315, 0.035, at(0, -0.072, -0.048), P(SOLE, '#59657a'), 0.012);
        b.box('glow', 0.122, 0.016, 0.06, at(0, -0.062, 0.085), P('#5ff5e2'), 0.004);
      });
    }
  }

  land(speed: number): void { this.crouch = Math.max(this.crouch, clamp((speed - 3) / 11, 0, 1)); }

  update(dt: number, p: HeroPose, calm: boolean): void {
    this.t += dt; this.crouch *= Math.exp(-6.5 * dt);
    const s = p.speed, before = Math.floor(this.phase / Math.PI);
    // Long strides rather than quick little steps.
    if (s > 0.05 && p.grounded) this.phase += dt * (4 + s * 8);
    if (Math.floor(this.phase / Math.PI) !== before && p.grounded && s > 0.4) this.steps++;
    if (this.wasGrounded && !p.grounded) this.lead = Math.sin(this.phase) >= 0 ? 1 : -1;
    this.wasGrounded = p.grounded;
    // Lean into turns.
    let turn = this.root.rotation.y - this.yawWas; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yawWas = this.root.rotation.y;
    const lean = calm || dt <= 0 ? 0 : clamp((turn / Math.max(dt, 0.004)) * 0.07 * s, -0.32, 0.32); this.bank += (lean - this.bank) * (1 - Math.exp(-8 * dt));

    const k = 1 - Math.exp(-17 * dt), sn = Math.sin(this.phase), cs = Math.cos(this.phase);
    const to = (o: THREE.Object3D, x: number, y = 0, z = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
    let lift = 0, wings = 0, trail = 0.25;
    this.jets.visible = p.gliding || p.launching;
    if (this.jets.visible) this.jets.scale.set(1, calm ? 1 : 0.85 + Math.sin(this.t * 50) * 0.2, 1);
    this.bubble.visible = p.bubble;

    if (this.celebrate) {
      const h = Math.sin(this.t * 4.2); lift = Math.max(0, h) * 0.05;
      to(this.body, 0, 0.12, 0); to(this.torso, 0.06, -0.12, 0.04); to(this.head, 0.12, 0.05, 0);
      to(this.armR, 0.2, 0, 2.75 + h * 0.08); to(this.foreR, 0.35); to(this.armL, -0.2, 0, -0.62); to(this.foreL, 0.45, 0, 1.35);
      to(this.legL, 0.14, 0, -0.14); to(this.legR, -0.1, 0, 0.12); to(this.shinL, -0.2); to(this.shinR, -0.02); to(this.footL, 0.06); to(this.footR, 0.12);
    } else if (!p.grounded) {
      const A = this.lead > 0 ? [this.legL, this.shinL, this.footL, this.armR, this.foreR, 1] as const : [this.legR, this.shinR, this.footR, this.armL, this.foreL, -1] as const;
      const B = this.lead > 0 ? [this.legR, this.shinR, this.footR, this.armL, this.foreL, -1] as const : [this.legL, this.shinL, this.footL, this.armR, this.foreR, 1] as const;
      if (p.gliding) { // flat out behind the open wings
        const f = calm ? 0 : Math.sin(this.t * 6) * 0.05; wings = 1; trail = 1.25;
        to(this.body, -0.62, 0, this.bank * 1.3); to(this.torso, -0.12); to(this.head, 0.62);
        to(this.armL, -0.55, 0, -0.95 + f); to(this.armR, -0.55, 0, 0.95 - f); to(this.foreL, 0.35); to(this.foreR, 0.35);
        to(this.legL, -0.3 + f); to(this.legR, -0.08 - f); to(this.shinL, -0.35); to(this.shinR, -0.75); to(this.footL, -0.7); to(this.footR, -0.7);
      } else if (p.vy > 1.5) { // drive off one leg, knee high, opposite arm punching up
        trail = 0.1; wings = p.launching ? 0.5 : 0;
        to(this.body, -0.1, 0, 0); to(this.torso, -0.02, this.lead * 0.22, 0); to(this.head, 0.16);
        to(A[0], 1.55); to(A[1], -1.75); to(A[2], -0.35); to(B[0], -0.42); to(B[1], -0.22); to(B[2], -0.85);
        to(A[3], 2.5, 0, A[5] * 0.22); to(A[4], 0.5); to(B[3], -0.75, 0, B[5] * 0.35); to(B[4], 1.2);
      } else { // spot the landing: arms wide, feet reaching
        trail = 1.7; const r = clamp(-p.vy / 9, 0, 1);
        to(this.body, -0.16 + r * 0.12); to(this.torso, -0.18, this.lead * 0.1); to(this.head, -0.12);
        to(A[0], 1.05 - r * 0.4); to(A[1], -1.35 + r * 0.8); to(A[2], 0.15); to(B[0], 0.35 + r * 0.1); to(B[1], -1.1 + r * 0.6); to(B[2], 0.05);
        to(A[3], 0.5, 0, A[5] * 1.35); to(A[4], 0.55); to(B[3], 0.2, 0, B[5] * 1.2); to(B[4], 0.7);
      }
    } else if (s > 0.05) {
      trail = 0.35 + s * 1.05; lift = Math.abs(sn) * 0.075 * s - 0.02 * s;
      const reach = 0.3 + s * 0.68, stride = (leg: Joint, shin: Joint, foot: Joint, a: number, c: number) => {
        const hip = a * reach + 0.2 * s, bend = -(0.18 + 0.12 * s + (0.6 + 1.2 * s) * Math.max(0, c * 0.94 + a * 0.2)); // heel tucks up as the leg swings through
        to(leg, hip); to(shin, bend); to(foot, c > 0 ? -0.35 * s : clamp(-(hip + bend), -0.7, 0.35));
      };
      stride(this.legL, this.shinL, this.footL, sn, cs); stride(this.legR, this.shinR, this.footR, -sn, -cs);
      to(this.body, -0.05 - s * 0.1, -sn * 0.14 * s, this.bank); to(this.torso, -0.05 - s * 0.16, sn * 0.34 * s, -this.bank * 0.3); to(this.head, 0.06 + s * 0.2, -sn * 0.2 * s, -this.bank * 0.4);
      to(this.armL, -sn * (0.35 + s * 0.75) + 0.05, 0, -0.16); to(this.armR, sn * (0.35 + s * 0.75) + 0.05, 0, 0.16); to(this.foreL, 0.55 + s * 1.05); to(this.foreR, 0.55 + s * 1.05);
    } else { // ready: feet planted wide, one hand on the hip, looking ahead
      const b = calm ? 0 : Math.sin(this.t * 1.9), g = calm ? 0 : Math.sin(this.t * 0.45);
      to(this.body, 0, 0.16, -0.025); to(this.torso, 0.03 + b * 0.012, -0.06, 0.04); to(this.head, 0.02 - b * 0.012, -0.08 + g * 0.3, 0);
      to(this.armL, -0.28, 0, -0.68 - b * 0.015); to(this.foreL, 0.42, 0, 1.4); to(this.armR, 0.08, 0, 0.2 + b * 0.02); to(this.foreR, 0.38);
      to(this.legL, 0.2, 0, -0.15); to(this.legR, -0.1, 0, 0.13); to(this.shinL, -0.24); to(this.shinR, -0.05); to(this.footL, 0.04, 0.25); to(this.footR, 0.15, -0.3);
    }
    // Landings are absorbed by the legs; a hard one drops to a hand on the ground.
    const q = p.grounded && !this.celebrate ? this.crouch * (s > 0.4 ? 0.6 : 1) : 0;
    if (q > 0.01) {
      const j = Math.min(1, k * 1.5) * q; this.legL.rotation.x += 1.15 * j; this.legR.rotation.x += 0.75 * j; this.shinL.rotation.x -= 1.95 * j; this.shinR.rotation.x -= 1.9 * j; this.footL.rotation.x += 0.7 * j; this.footR.rotation.x += 0.5 * j;
      this.torso.rotation.x -= 0.6 * j; this.armR.rotation.x += 0.5 * j; this.foreR.rotation.x -= 0.4 * j; this.armL.rotation.z -= 0.6 * j; this.head.rotation.x += 0.45 * j;
    }
    this.body.position.y = HIP + lift - q * 0.3;
    // Glider blades: folded down the back, or fanned out.
    this.open += (wings - this.open) * (1 - Math.exp(-14 * dt));
    this.wingL.rotation.set(0.12 * (1 - this.open), 0, 0.02 - this.open * 1.8); this.wingR.rotation.set(0.12 * (1 - this.open), 0, -0.02 + this.open * 1.8);
    const ws = 0.62 + this.open * 0.95; this.wingL.scale.set(1 + this.open * 0.9, ws, 1); this.wingR.scale.set(1 + this.open * 0.9, ws, 1);
    // Scarf: rises with speed, ripples along its length.
    const kt = 1 - Math.exp(-9 * dt), pitch = this.body.rotation.x + this.torso.rotation.x;
    this.tails.forEach((chain, n) => chain.forEach((j, i) => {
      const wave = calm ? 0 : Math.sin(this.t * (4 + trail * 7) - i * 1.05 + n * 1.3) * (0.05 + trail * 0.11) * (0.4 + i * 0.16);
      const x = (i ? -trail * 0.055 : -trail - pitch * 0.8 - 0.12) + wave, z = i ? Math.sin(this.t * 3 + i + n * 2) * (calm ? 0 : 0.035) : (n ? 0.12 : -0.14) - this.bank * 1.2;
      j.rotation.x += (x - j.rotation.x) * kt; j.rotation.z += (z - j.rotation.z) * kt;
    }));
  }
}
