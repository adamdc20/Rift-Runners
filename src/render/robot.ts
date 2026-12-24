/** The Rift Guardian: a round, friendly maintenance robot that hovers on a soft ring of light. */
import * as THREE from 'three';
import { Batch, type Mat } from './batch';

export type Mood = 'waiting' | 'thinking' | 'happy';

export class Guardian {
  readonly root = new THREE.Group();
  private body = new THREE.Group(); private head = new THREE.Group(); private armL = new THREE.Group(); private armR = new THREE.Group();
  private face: THREE.CanvasTexture; private fg: CanvasRenderingContext2D;
  private batt: THREE.CanvasTexture; private bg: CanvasRenderingContext2D;
  private t = Math.random() * 5; private mood: Mood | '' = ''; private fill = -1; private shown = 0;
  private aside = 0; asideTo = 0;
  charge = 0;

  constructor(mats: Record<Mat, THREE.Material>, private home: THREE.Vector3, private side: THREE.Vector3, yaw: number) {
    const P = (c: string, c2?: string) => ({ c, c2 });
    const cream = '#f6ecd6', cream2 = '#d9c39d', amber = '#F6B749', slate = '#5d6b7c';
    const b = new Batch(3);
    b.ball('paint', 0.72, 0.7, 0.62, { p: [0, 0, 0] }, P(cream, cream2), 3);
    b.add('paint', new THREE.TorusGeometry(0.69, 0.075, 8, 28), { p: [0, -0.1, 0], r: [Math.PI / 2, 0, 0], s: [1.03, 0.9, 1] }, P(amber));
    b.tube('paint', 0.42, 0.24, 0.36, { p: [0, -0.68, 0] }, P(slate, '#3b4655'), 18);
    b.add('glow', new THREE.TorusGeometry(0.33, 0.055, 8, 24), { p: [0, -0.88, 0], r: [Math.PI / 2, 0, 0] }, P('#5ff5e2'));
    b.box('paint', 0.98, 0.5, 0.2, { p: [0, 0.03, 0.5] }, P(slate), 0.09);
    b.tube('paint', 0.2, 0.26, 0.2, { p: [0, 0.68, 0] }, P(slate), 14);
    this.body.add(b.build(mats));
    const h = new Batch(5);
    h.ball('paint', 0.76, 0.56, 0.6, { p: [0, 0.42, 0] }, P(cream, cream2), 3);
    h.ball('paint', 0.62, 0.4, 0.3, { p: [0, 0.4, 0.38] }, P('#22384a'), 3);
    h.add('paint', new THREE.TorusGeometry(0.6, 0.06, 8, 28), { p: [0, 0.42, 0.34], s: [1.04, 0.72, 1] }, P(amber));
    for (const s of [-1, 1]) {
      h.tube('paint', 0.21, 0.21, 0.16, { p: [s * 0.77, 0.42, 0], r: [0, 0, Math.PI / 2] }, P(amber), 18);
      h.add('glow', new THREE.CircleGeometry(0.13, 18), { p: [s * 0.86, 0.42, 0], r: [0, (s * Math.PI) / 2, 0] }, P('#5ff5e2'));
    }
    h.tube('paint', 0.025, 0.035, 0.36, { p: [0.24, 1.08, 0], r: [0, 0, -0.25] }, P(slate), 8);
    h.ball('glow', 0.1, 0.1, 0.1, { p: [0.29, 1.29, 0] }, P('#ffc95e'), 2);
    h.ball('paint', 0.3, 0.1, 0.24, { p: [0, 0.94, 0] }, P(amber), 2);
    this.head.add(h.build(mats)); this.head.position.y = 0.7;
    for (const [g, s] of [[this.armL, -1], [this.armR, 1]] as const) {
      const a = new Batch(6);
      a.ball('paint', 0.17, 0.17, 0.17, { p: [0, 0, 0] }, P(slate), 2);
      a.tube('paint', 0.1, 0.12, 0.42, { p: [s * 0.05, -0.24, 0] }, P(cream, cream2), 12);
      a.tube('paint', 0.16, 0.15, 0.12, { p: [s * 0.05, -0.46, 0] }, P(amber), 14);
      a.ball('paint', 0.18, 0.17, 0.17, { p: [s * 0.05, -0.6, 0] }, P(cream), 2);
      g.add(a.build(mats)); g.position.set(s * 0.76, 0.18, 0.05);
    }
    const plane = (w: number, hh: number, tw: number, th: number): [THREE.Mesh, THREE.CanvasTexture, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas'); c.width = tw; c.height = th;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return [new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })), t, c.getContext('2d')!];
    };
    const [fm, ft, fg] = plane(0.98, 0.56, 224, 128); this.face = ft; this.fg = fg; fm.position.set(0, 0.42, 0.685); this.head.add(fm);
    const [bm, bt, bg] = plane(0.84, 0.4, 210, 100); this.batt = bt; this.bg = bg; bm.position.set(0, 0.03, 0.61); this.body.add(bm);
    this.body.add(this.head, this.armL, this.armR);
    this.body.scale.setScalar(0.92);
    this.root.add(this.body);
    this.root.rotation.y = yaw; // local +z faces the player
    this.setMood('waiting'); this.drawBattery(0);
  }

  setMood(m: Mood): void {
    if (m === this.mood) return; this.mood = m;
    const g = this.fg; g.clearRect(0, 0, 224, 128);
    g.strokeStyle = g.fillStyle = '#6ffbe9'; g.lineWidth = 13; g.lineCap = 'round';
    for (const x of [66, 158]) {
      g.beginPath();
      if (m === 'happy') { g.arc(x, 66, 21, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else if (m === 'thinking') { g.ellipse(x, 54, 11, 15, 0, 0, 7); g.fill(); }
      else { g.ellipse(x, 58, 13, 20, 0, 0, 7); g.fill(); }
    }
    g.lineWidth = 8; g.beginPath();
    if (m === 'happy') g.arc(112, 76, 22, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (m === 'thinking') { g.moveTo(99, 98); g.lineTo(126, 95); }
    else g.arc(112, 84, 14, 0.2 * Math.PI, 0.8 * Math.PI);
    g.stroke();
    this.face.needsUpdate = true;
  }
  private drawBattery(f: number): void {
    const q = Math.round(f * 40) / 40; if (q === this.fill) return; this.fill = q;
    const g = this.bg; g.clearRect(0, 0, 210, 100);
    g.fillStyle = '#173044'; g.beginPath(); g.roundRect(4, 8, 180, 84, 18); g.fill(); g.beginPath(); g.roundRect(186, 34, 18, 32, 7); g.fill();
    g.fillStyle = '#34506a'; g.beginPath(); g.roundRect(16, 20, 156, 60, 10); g.fill();
    g.fillStyle = q >= 0.99 ? '#F6B749' : '#23C7B1'; if (q > 0.02) { g.beginPath(); g.roundRect(16, 20, 156 * q, 60, 10); g.fill(); }
    this.batt.needsUpdate = true;
  }

  dispose(): void { this.face.dispose(); this.batt.dispose(); }

  update(dt: number, calm: boolean): void {
    this.t += dt;
    this.aside += (this.asideTo - this.aside) * (1 - Math.exp(-1.8 * dt));
    this.shown += (this.charge - this.shown) * (1 - Math.exp(-3 * dt));
    this.drawBattery(this.shown);
    const hov = calm ? 0 : Math.sin(this.t * 1.7) * 0.07;
    this.root.position.lerpVectors(this.home, this.side, this.aside); this.root.position.y += 1.12 + hov;
    const wave = this.mood === 'happy' ? 1 : 0, w = calm ? 0 : Math.sin(this.t * 8);
    const k = 1 - Math.exp(-8 * dt);
    const to = (o: THREE.Object3D, x: number, z: number) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; };
    to(this.armR, wave ? -0.1 : -0.25, wave ? 2.5 + w * 0.3 : 0.22); to(this.armL, this.mood === 'thinking' ? -1.7 : -0.25, this.mood === 'thinking' ? 0.5 : -0.22);
    to(this.head, this.mood === 'thinking' ? -0.12 : 0, (this.mood === 'thinking' ? 0.16 : 0) + (calm ? 0 : Math.sin(this.t * 0.9) * 0.04));
  }
}
