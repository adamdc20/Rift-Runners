/** Owns the WebGL renderer and draws the world. Reads simulation state; never changes it. */
import * as THREE from 'three';
import type { Asked } from '../sim/mission';
import type { Solid, Station } from '../sim/level';
import { clamp, rng } from '../sim/rng';
import type { World } from '../sim/world';
import type { OutfitId } from '../progress/types';
import type { BridgeQuestion, ChoiceQuestion } from '../maths/types';
import { Batch, type Mat } from './batch';
import { Hero, type HeroPose } from './hero';
import { C } from './palette';
import * as props from './props';
import { Guardian } from './robot';
import { Vista } from './vista';
import { blocks, cloud, dabs, glowDot, paving, Sign, water } from './textures';

export type View = 'home' | 'play' | 'results' | 'wardrobe';
const REST: HeroPose = { speed: 0, grounded: true, vy: 0, gliding: false, launching: false, bubble: false };
const DYNAMIC = new Set(['mover', 'lift', 'answer', 'path', 'detour', 'rift', 'gate']);
const MAX_SPARKS = 160;

const SUN = new THREE.Vector3(-17, 19, 3);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(55, 2, 0.2, 760);
  readonly hero: Hero;
  /** Direction the camera faces, used to turn stick movement into world movement. */
  camYaw = 0;
  reducedMotion = false;
  view: View = 'home';
  lost = false;
  frameMs = 16;
  quality: 'low' | 'high' = 'high';

  private scene = new THREE.Scene();
  private mats: Record<Mat, THREE.Material>;
  private sun = new THREE.DirectionalLight('#ffe2b0', 3.7);
  private vista: Vista | null = null; private streaks!: THREE.InstancedMesh; private rush = 0; private zoom = 0; private kick = 0; private stepWas = 0;
  private sky!: THREE.Mesh; private clouds = new THREE.Group(); private mist!: THREE.Mesh;
  private level = new THREE.Group();
  private dyn: { s: Solid; g: THREE.Group; ghost?: boolean }[] = [];
  private gems!: THREE.InstancedMesh; private gemPop = new Map<number, number>();
  private robots = new Map<number, Guardian>();
  private signs = new Map<number, { q: Sign; a: Sign[]; cells: THREE.Group[]; poof: number[]; slabs: THREE.Group[]; home: number[]; down: number; board: THREE.Group | null; sill: number }>();
  /** Scenery hidden once fully lost in the haze. */
  private far: { g: THREE.Object3D; x: number; z: number; r: number }[] = [];
  private bridges = new Map<number, THREE.Group>();
  private sweepers: THREE.Group[] = [];
  private curtains: { s: Station; g: THREE.Group; mat: THREE.ShaderMaterial }[] = [];
  private swirl!: THREE.ShaderMaterial;
  private falls: THREE.Texture;
  private blob: THREE.Mesh;
  private spotRing: THREE.Mesh;
  /** Shows exactly where the explorer would come down. Kept in Less movement. */
  private landRing: THREE.Mesh;
  private sparks!: THREE.Points; private spark: { life: number; max: number; v: THREE.Vector3; g: number }[] = [];
  private sparkNext = 0;
  private flags = new Map<number, THREE.Group>();
  private world: World | null = null;
  private look = { yaw: 0, pitch: 0, idle: 0 };
  private cam = { pos: new THREE.Vector3(), aim: new THREE.Vector3(), dist: 8, high: 4, up: 0, peek: 0, ready: false };
  private t = 0;
  private slow = 0;
  private pedestal!: THREE.Group;

  constructor(private canvas: HTMLCanvasElement, quality: 'low' | 'high') {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high', alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(C.sky);
    this.renderer.shadowMap.enabled = quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog('#a9cdec', 42, 155);

    const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
    const pave = paving(), brick = blocks();
    this.mats = {
      pave: lam({ map: pave }), brick: lam({ map: brick }), rock: lam({ flatShading: true }), paint: lam({}),
      leaf: lam({ map: dabs('leaf') }), grass: lam({ map: dabs('grass') }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      glass: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86 }),
    };
    for (const m of Object.values(this.mats)) this.seeThrough(m);
    this.falls = water();

    this.scene.add(new THREE.HemisphereLight('#a9ccff', '#8d6a8c', 1.55));
    // A soft fill from behind the camera keeps faces and signs readable while the sun rakes across from the left.
    const fill = new THREE.DirectionalLight('#b9d2ff', 0.8); fill.position.set(4, 6, 14); this.scene.add(fill);
    this.sun.position.copy(SUN);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -17; sc.right = sc.top = 17; sc.near = 1; sc.far = 60;
    this.sun.shadow.bias = -0.0012; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.buildSky();

    this.hero = new Hero(this.mats);
    this.scene.add(this.hero.root, this.level);
    const dot = glowDot();
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, color: '#2a1a30', transparent: true, opacity: 0.55, depthWrite: false }));
    this.spotRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    this.landRing = new THREE.Mesh(new THREE.RingGeometry(0.66, 1.06, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#101a2e', transparent: true, opacity: 0.85, depthWrite: false }));
    const core = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.98, 36).rotateX(-Math.PI / 2).translate(0, 0.012, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); core.renderOrder = 1; this.landRing.add(core); this.landRing.visible = false;
    this.scene.add(this.blob, this.spotRing, this.landRing);
    this.buildSparks(dot);
    this.buildPedestal();
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.034, 0.034, 1.2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), 18);
    this.streaks.frustumCulled = false; this.scene.add(this.streaks);

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }

  private eye = { value: new THREE.Vector3() }; private who = { value: new THREE.Vector3(0, -999, 0) };
  /** Trees, arches and walls that come between the camera and the explorer dissolve into a fine dot pattern. */
  private seeThrough(m: THREE.Material): void {
    m.onBeforeCompile = (s) => {
      s.uniforms.uEye = this.eye; s.uniforms.uWho = this.who;
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vAt;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vAt; uniform vec3 uEye, uWho;
        void main() {
          if (vAt.y > uWho.y - .75) {
            vec3 ray = uWho - uEye, q = vAt - uEye; float len = length(ray), t = dot(q, ray) / len;
            if (t > 0. && t < len - 1.3) {
              float off = length(q - ray * (t / len)), keep = smoothstep(.75, 1.7, off) + smoothstep(len - 1.9, len - 1.3, t);
              vec2 g = mod(floor(gl_FragCoord.xy / 2.), 2.); float dots = (g.x * 2. + g.y * 3. - g.x * g.y * 4. + .5) / 4.;
              if (keep < dots) discard;
            }
          }`);
    };
  }

  // ------------------------------------------------------------------ set dressing
  private buildSky(): void {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#0f4fb8') }, mid: { value: new THREE.Color('#3f9fe6') }, low: { value: new THREE.Color('#e4eefa') } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top, mid, low; varying float h; void main(){ vec3 c = mix(low, mid, smoothstep(-.05,.17,h)); c = mix(c, top, smoothstep(.1,.6,h)); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n }',
    }));
    this.sky.renderOrder = -10;
    this.scene.add(this.sky, this.clouds);
    const r = rng(77), texs = [cloud(1), cloud(2), cloud(3)];
    for (let i = 0; i < 26; i++) {
      const low = i >= 12, a = (i / (low ? 14 : 12)) * Math.PI * 2 + r() * 0.3, d = 150 + r() * 70, s = (low ? 85 : 38) + r() * 40;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.5), new THREE.MeshBasicMaterial({ map: texs[i % 3], transparent: true, depthWrite: false, fog: false, opacity: low ? 0.95 : 0.9 }));
      m.position.set(Math.cos(a) * d, low ? -34 + r() * 12 : 22 + r() * 58, Math.sin(a) * d); m.lookAt(0, m.position.y * 0.6, 0); m.renderOrder = -5;
      this.clouds.add(m);
    }
    // A soft sea of cloud far below, so falling never looks frightening.
    this.mist = new THREE.Mesh(new THREE.CircleGeometry(290, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, o: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform float t; uniform vec2 o; varying vec2 p;
        float h(vec2 q){ return fract(sin(dot(mod(q, 97.), vec2(12.9898,78.233)))*43758.5453); }
        float n(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec2 q=(p+o)*.035+vec2(t*.02,0.); float v = n(q)*.6 + n(q*2.3+3.)*.3 + n(q*5.)*.1;
          vec3 c = mix(vec3(.40,.62,.88), vec3(1.,.985,.95), smoothstep(.32,.7,v)); float a = .93*(1.-smoothstep(200.,288.,length(p))*.35);
          c = mix(c, vec3(.88,.94,.99), smoothstep(90.,250.,length(p))); gl_FragColor = vec4(c,a); }`,
    }));
    this.mist.renderOrder = -8;
    this.scene.add(this.mist);
  }

  private buildSparks(map: THREE.Texture): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * 3).fill(-999), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ map, size: 0.42, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.sparks.frustumCulled = false; this.scene.add(this.sparks);
    this.spark = Array.from({ length: MAX_SPARKS }, () => ({ life: 0, max: 1, v: new THREE.Vector3(), g: 0 }));
  }
  burst(x: number, y: number, z: number, n: number, cols: string[], power = 3, gravity = 5): void {
    if (this.reducedMotion) n = Math.ceil(n / 4);
    const pos = this.sparks.geometry.attributes.position as THREE.BufferAttribute, col = this.sparks.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const k = this.sparkNext = (this.sparkNext + 1) % MAX_SPARKS, s = this.spark[k], a = Math.random() * 6.3, e = Math.random();
      s.max = s.life = 0.5 + Math.random() * 0.6; s.g = gravity;
      s.v.set(Math.cos(a) * power * e, power * (0.4 + Math.random() * 0.8), Math.sin(a) * power * e);
      pos.setXYZ(k, x, y, z); const c = new THREE.Color(cols[i % cols.length]); col.setXYZ(k, c.r, c.g, c.b);
    }
  }

  private buildPedestal(): void {
    const b = new Batch(12);
    b.tube('pave', 1.75, 1.75, 0.2, { p: [0, -0.1, 0] }, { c: C.stoneLight }, 36);
    b.tube('brick', 1.9, 2.1, 0.5, { p: [0, -0.42, 0] }, { c: C.stone, c2: C.stoneDark }, 36);
    b.add('glow', new THREE.TorusGeometry(1.76, 0.07, 8, 44), { p: [0, -0.03, 0], r: [Math.PI / 2, 0, 0] }, { c: C.tealBright });
    this.pedestal = b.build(this.mats); this.pedestal.scale.set(0.62, 1, 0.62); this.pedestal.visible = false; this.scene.add(this.pedestal);
  }

  // ------------------------------------------------------------------ building a level
  load(world: World): void {
    this.unload();
    this.world = world; this.cam.ready = false;
    const L = world.level, r = rng(L.seed + 5);
    const chunks = new Map<number, Batch>();
    const chunk = (x: number, z: number) => { const k = Math.floor(-z / 40) * 100 + Math.floor(x / 60); let b = chunks.get(k); if (!b) chunks.set(k, (b = new Batch(k + 1))); return b; };
    for (const s of L.solids) {
      if (s.look === 'bridge') continue;
      if (DYNAMIC.has(s.look)) {
        const b = new Batch(s.look === 'answer' ? 1 : s.id);
        // Every answer platform is cut from the same pattern, so nothing but the number tells them apart.
        props.platform(b, s.look === 'answer' ? 'island' : s.look, s.shape === 'disc', s.hx, s.hz, s.h, s.look === 'answer' ? 1 : s.id);
        const g = b.build(this.mats, this.quality === 'high'); g.rotation.y = -s.a; this.level.add(g); this.dyn.push({ s, g });
      } else {
        const b = chunk(s.x, s.z).push({ p: [s.x, s.y, s.z], r: [0, -s.a, 0] });
        props.platform(b, s.look, s.shape === 'disc', s.hx, s.hz, s.h, s.id); b.pop();
      }
    }
    for (const d of L.decor) {
      const b = chunk(d.x, d.z).push({ p: [d.x, d.y, d.z], r: [0, -d.a, 0] }), q = rng(Math.floor(d.v * 1e6));
      if (d.kind === 'tree') props.tree(b, q, d.s); else if (d.kind === 'bush') props.bush(b, q, d.s); else if (d.kind === 'flowers') props.flowers(b, q, d.s);
      else if (d.kind === 'arch') props.arch(b, q, d.s, d.s > 1.1 ? 4.7 : 2.9); else if (d.kind === 'signArch') props.signArch(b, q, d.s); else if (d.kind === 'column') props.column(b, q, 1.9 * d.s, 0.5);
      else if (d.kind === 'chevron') props.chevronMark(b, d.s); else if (d.kind === 'lamp') props.lamp(b); else if (d.kind === 'crate') { b.push({ s: d.s }); props.crate(b); b.pop(); }
      b.pop();
    }
    for (const b of chunks.values()) {
      const g = b.build(this.mats, this.quality === 'high'), q = new THREE.Sphere(); g.children.forEach((m, i) => { const o = (m as THREE.Mesh).geometry.boundingSphere!; if (i) q.union(o); else q.copy(o); });
      this.far.push({ g, x: q.center.x, z: q.center.z, r: q.radius }); this.level.add(g);
    }

    // Checkpoints: small beacons that light up when reached.
    for (const c of L.checkpoints) {
      const b = new Batch(9);
      b.add('glow', new THREE.RingGeometry(0.95, 1.12, 40).rotateX(-Math.PI / 2), { p: [0, 0.035, 0] }, { c: '#ffffff' });
      b.add('glow', new THREE.RingGeometry(0.5, 0.58, 30).rotateX(-Math.PI / 2), { p: [0, 0.035, 0] }, { c: '#ffffff' });
      const g = b.build({ ...this.mats, glow: new THREE.MeshBasicMaterial({ color: '#7b97a8', transparent: true, opacity: 0.85 }) }, false);
      g.position.set(c.x, c.y, c.z); this.level.add(g); this.flags.set(c.id, g);
    }

    const gem = new THREE.OctahedronGeometry(0.3, 0); gem.scale(0.72, 1.35, 0.72);
    this.gems = new THREE.InstancedMesh(gem, new THREE.MeshLambertMaterial({ color: '#35e0cc', emissive: '#12a896', emissiveIntensity: 0.75, flatShading: true }), Math.max(1, L.crystals.length));
    this.gems.frustumCulled = false; this.level.add(this.gems);

    for (const s of L.sweepers) {
      const b = new Batch(8);
      b.box('paint', s.len * 2, 0.34, 0.34, { p: [0, 0.32, 0] }, { c: '#b18cff', c2: '#6a4fc0' }, 0.14);
      for (let x = -s.len + 0.5; x < s.len; x += 1.25) b.box('glow', 0.42, 0.36, 0.36, { p: [x, 0.32, 0] }, { c: '#ffd36b' }, 0.12);
      const g = b.build(this.mats, this.quality === 'high'); g.position.set(s.x, s.y, s.z); this.level.add(g); this.sweepers.push(g);
    }
    this.vista = new Vista(L, SUN); this.level.add(this.vista.group);
    for (const s of L.stations) this.buildStation(s);
    this.buildPortal(L.portal);

    // Distant islands beside the route: a few prefabs, reused.
    const prefabs = [1, 2, 3].map((k) => { const b = new Batch(k, true); props.farIsland(b, k * 31); return b.build(this.mats, false); });
    const nodes = L.nodes;
    for (let i = 0; i < 15; i++) {
      const n = nodes[Math.floor((i / 15) * nodes.length)], side = i % 2 ? 1 : -1, d = 27 + r() * 34, f = 6 + r() * 26;
      const g = prefabs[i % 3].clone(); const sc = 0.75 + r() * 0.8;
      g.position.set(n.x + Math.cos(n.a) * d * side + Math.sin(n.a) * f, n.y - 5 + r() * 13, n.z + Math.sin(n.a) * d * side - Math.cos(n.a) * f);
      g.rotation.y = (r() - 0.5) * 1.6; g.scale.setScalar(sc); this.level.add(g); this.far.push({ g, x: g.position.x, z: g.position.z, r: 12 });
      if (i % 3 !== 2) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 17), new THREE.MeshBasicMaterial({ map: this.falls, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
        w.position.set(2.2, -8.6, 6.4 + sc); g.add(w);
      }
    }
  }

  private buildStation(s: Station): void {
    const dir = new THREE.Vector3(Math.sin(s.a), 0, -Math.cos(s.a));
    const face = (o: THREE.Object3D) => { o.rotation.y = -s.a; return o; };
    const q = new Sign(s.mechanic === 'paths' ? 8.4 : 5.2, s.mechanic === 'paths' ? 2.8 : 1.65, 110);
    q.mesh.position.set(s.sign.x, s.sign.y, s.sign.z).addScaledVector(dir, s.mechanic === 'paths' ? -0.82 : -0.85); q.mesh.position.y = s.sign.y - (s.mechanic === 'paths' ? 0.35 : s.mechanic === 'bridge' ? 1.5 : 0); face(q.mesh);
    let board: THREE.Group | null = null; // the stone the sum is set into
    if (s.mechanic !== 'gate') { const b = new Batch(3); if (s.mechanic === 'paths') props.slab(b, 8.6, 3); else props.slab(b, 5.2, 1.65); board = b.build(this.mats, false); board.position.copy(q.mesh.position); face(board); this.level.add(board); } this.level.add(q.mesh);
    q.set('?');
    const a: Sign[] = [], cells: THREE.Group[] = [], slabs: THREE.Group[] = [];
    if (s.mechanic !== 'bridge') s.spots.forEach((o) => {
      const g = new Sign(s.mechanic === 'paths' ? 4.1 : 2.7, s.mechanic === 'paths' ? 2.25 : 1.5, 130); face(g.mesh); this.level.add(g.mesh); a.push(g);
      if (s.mechanic === 'paths') {
        g.mesh.position.set(o.x, o.y + 2.5, o.z).addScaledVector(dir, 2.75);
        const b = new Batch(3); props.slab(b, 4.1, 2.25); const c = b.build(this.mats, false); c.position.copy(g.mesh.position); face(c); this.level.add(c); slabs.push(c);
      }
      else {
        const b = new Batch(2);
        b.tube('glow', 0.24, 0.24, 0.5, { p: [0, 0, 0] }, { c: '#8ffbee', c2: '#23C7B1' }, 16);
        for (const y of [-0.3, 0.3]) b.tube('paint', 0.3, 0.3, 0.14, { p: [0, y, 0] }, { c: '#5d6b7c' }, 16);
        const c = b.build(this.mats, false); c.position.set(o.x, o.y + 0.62, o.z); this.level.add(c); cells.push(c);
        g.mesh.position.set(o.x, o.y + 1.95, o.z);
      }
    });
    this.signs.set(s.id, { q, a, cells, poof: [0, 0, 0], slabs, home: a.map((g) => g.mesh.position.y), down: 0, board, sill: q.mesh.position.y });
    if (s.robot) {
      const v = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z);
      const g = new Guardian(this.mats, v(s.robot).add(new THREE.Vector3(0, 0.75, 0)), v(s.robot.aside), -s.a); g.root.scale.setScalar(1.35); this.robots.set(s.id, g); this.level.add(g.root);
    }
    if (s.gateId >= 0) { // shimmering curtain either side of a sealed gateway
      const gate = this.world!.level.solids[s.gateId], g = new THREE.Group();
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, near: { value: 0 } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float t,near; varying vec2 u; void main(){
          float edge = smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x)*smoothstep(0.,.35,u.y)*smoothstep(1.,.45,u.y);
          float w = .55+.45*sin(u.x*46.+sin(u.y*7.-t*1.7)*1.6); gl_FragColor = vec4(mix(vec3(.62,.45,1.),vec3(.85,.78,1.),w), edge*w*near*.75); }`,
      });
      for (const x of [-11.5, 11.5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), mat); m.position.set(x, -0.6, 0); g.add(m); }
      g.position.set(gate.x, gate.y, gate.z); g.rotation.y = -s.a; this.level.add(g); this.curtains.push({ s, g, mat });
    }
    if (s.bridge) { const g = new THREE.Group(); g.position.set(s.bridge.x, s.bridge.y, s.bridge.z); g.rotation.y = -s.a; this.level.add(g); this.bridges.set(s.id, g); }
  }

  private buildPortal(p: { x: number; y: number; z: number; a: number }): void {
    const g = new THREE.Group(), b = new Batch(6), r = rng(4);
    b.push({ p: [0, 3.1, 0] }); props.archRing(b, r, 3, 0.95, 1.2, -0.62, Math.PI + 0.62, 17); b.pop();
    for (const x of [-3.1, 3.1]) { b.box('brick', 1.5, 1.7, 1.6, { p: [x, 0.3, 0] }, { c: C.stoneLight, c2: C.stoneWarm }, 0.12); b.push({ p: [x * 1.05, 1.15, 0.5] }); props.bush(b, r, 0.8); b.pop(); }
    b.add('glow', new THREE.TorusGeometry(2.5, 0.09, 8, 48), { p: [0, 3.1, 0.1] }, { c: '#aefcf2' });
    for (let i = 0; i < 9; i++) { const a = 0.3 + r() * 2.5; b.push({ p: [Math.cos(a) * 3.2, 3.1 + Math.sin(a) * 3.2, 0.65] }); props.vine(b, r, 0.7 + r() * 1.3); b.pop(); }
    g.add(b.build(this.mats, this.quality === 'high'));
    this.swirl = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, on: { value: 0.35 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t,on; varying vec2 u; void main(){ float r=length(u), a=atan(u.y,u.x);
        float w = sin(a*3. + r*9. - t*1.6)*.5+.5, w2 = sin(a*5. - r*13. - t*2.3)*.5+.5;
        vec3 c = mix(vec3(.05,.55,.62), vec3(.25,.95,.88), w*.7+.2*w2); c = mix(c, vec3(.93,1.,1.), smoothstep(.55,0.,r)*(.45+.5*on)+w*w2*.25);
        float ring = smoothstep(.02,.0,abs(fract(r*3.5 - t*.12)-.5)*.28); c = mix(c, vec3(.96,1.,1.), ring*(.25+.45*on)*smoothstep(.12,.3,r));
        gl_FragColor = vec4(c*(.72+.28*on), smoothstep(1.,.93,r)*(.62+.36*on)); }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.55, 48), this.swirl); disc.position.y = 3.1; g.add(disc);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2, 70, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#8ffbee', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 38; g.add(beam);
    g.position.set(p.x, p.y, p.z); g.rotation.y = -p.a; this.level.add(g);
  }

  unload(): void {
    this.level.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as THREE.Material | undefined; if (mt && !Object.values(this.mats).includes(mt)) mt.dispose(); });
    this.signs.forEach((s) => { s.q.dispose(); s.a.forEach((a) => a.dispose()); });
    this.robots.forEach((r) => r.dispose()); this.gems?.dispose();
    this.vista?.dispose(); this.vista = null; this.level.clear(); this.dyn = []; this.far = []; this.robots.clear(); this.signs.clear(); this.bridges.clear(); this.sweepers = []; this.curtains = []; this.flags.clear(); this.gemPop.clear(); this.world = null;
  }

  // ------------------------------------------------------------------ puzzle visuals
  /** What a station's signs say and where they stand, so tests can check what the player really sees. */
  painted(id: number): { sum: string; answers: { text: string; x: number; z: number; shown: boolean }[] } | null {
    const s = this.signs.get(id); return s ? { sum: s.q.text, answers: s.a.map((a) => ({ text: a.text, x: a.mesh.position.x, z: a.mesh.position.z, shown: a.mesh.visible })) } : null;
  }
  showQuestion(c: Asked): void {
    const s = this.signs.get(c.station.id); if (!s) return;
    s.q.set(c.question.sign);
    const tried = this.world!.states[c.station.id].tried;
    if (c.question.mechanic !== 'bridge') (c.question as ChoiceQuestion).options.forEach((o, i) => { s.a[i].set(o.label, tried[i] ? 'wrong' : 'plain'); s.a[i].mesh.visible = true; s.poof[i] = 0; });
    const g = this.robots.get(c.station.id), bat = (c.question as ChoiceQuestion).battery;
    if (g) { g.charge = bat ? bat.fill : 0.35; g.setMood(tried.some(Boolean) ? 'thinking' : 'waiting'); }
  }
  markWrong(st: Station, i: number): void { const s = this.signs.get(st.id)!; const q = this.askedLabel(st, i); if (q) s.a[i].set(q, 'wrong'); this.robots.get(st.id)?.setMood('thinking'); }
  markRight(st: Station, i: number, solution: string, done: boolean): void {
    const s = this.signs.get(st.id)!;
    if (st.mechanic !== 'bridge') { const q = this.askedLabel(st, i); if (q) s.a[i].set(q, 'right'); s.poof[i] = 1; }
    s.q.set(solution, 'right');
    const g = this.robots.get(st.id); if (g) { g.charge = 1; g.setMood('happy'); if (done) { g.asideTo = 1; this.cheer = { t: 2.4, at: g.root.position }; } }
    if (done && st.mechanic === 'gate') s.a.forEach((a, k) => { a.mesh.visible = k === i; });
    const p = this.hero.root.position; this.burst(p.x, p.y + 1.4, p.z, 34, ['#F6B749', '#5ff5e2', '#ffffff', '#c3a6ff'], 5, 7);
  }
  private labels = new Map<number, string[]>();
  setLabels(st: Station, l: string[]): void { this.labels.set(st.id, l); }
  private askedLabel(st: Station, i: number): string | undefined { return this.labels.get(st.id)?.[i]; }

  /** Restore solved stations after resuming. */
  settle(world: World): void {
    for (const s of world.level.stations) if (world.states[s.id].phase === 'passed') {
      const g = this.robots.get(s.id); if (g) { g.asideTo = 1; g.charge = 1; g.setMood('happy'); }
      this.signs.get(s.id)?.a.forEach((a) => { a.mesh.visible = false; }); this.signs.get(s.id)?.cells.forEach((c) => { c.visible = false; }); this.signs.get(s.id)!.down = 9; this.signs.get(s.id)!.slabs.forEach((c) => { c.visible = false; });
      this.signs.get(s.id)!.q.set('✓', 'right');
      if (s.bridge) this.showBridge(s, null, [], 1);
    }
  }

  /** Lay chosen modules over the gap at true scale. ratio = total / target. */
  showBridge(s: Station, q: BridgeQuestion | null, pieces: string[], ratio: number): void {
    const g = this.bridges.get(s.id)!; g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); g.clear();
    const span = s.bridge!.length, vals = q ? pieces.map((id) => { const m = q.modules.find((k) => k.id === id)!; return m.value.n / m.value.d; }) : [1, 1, 1, 1];
    const sum = vals.reduce((a, b) => a + b, 0) || 1, wide = this.world!.level.solids[s.bridgeId].hx;
    let f = 0;
    vals.forEach((v, i) => {
      const len = (v / sum) * ratio * span, b = new Batch(i + 3);
      b.box('pave', wide * 2, 0.3, len - 0.08, { p: [0, -0.15, 0] }, { c: C.stoneLight, c2: C.stone }, 0.06);
      b.box('paint', wide * 2 + 0.24, 0.26, len - 0.04, { p: [0, -0.34, 0] }, { c: i % 2 ? '#8D72DA' : '#1fa694', c2: '#33404e' }, 0.06);
      for (const x of [-1, 1]) b.box('glow', 0.12, 0.06, Math.max(0.2, len - 0.4), { p: [x * (wide - 0.12), 0.01, 0] }, { c: i % 2 ? '#c3a6ff' : C.tealBright }, 0.02);
      const m = b.build(this.mats, this.quality === 'high'); m.position.z = -(f + len / 2); m.userData.drop = this.reducedMotion || !q ? 0 : 3.5 + i * 2.2; m.position.y = m.userData.drop; g.add(m); f += len;
    });
  }
  clearBridge(s: Station): void { const g = this.bridges.get(s.id)!; g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); g.clear(); }

  gemTaken(id: number): void { this.gemPop.set(id, 1); const c = this.world!.level.crystals[id]; this.burst(c.x, c.y + 0.3, c.z, 5, ['#4fd8cc', '#8ffbee'], 2.6, 2); }

  // ------------------------------------------------------------------ per frame
  get viewYaw(): number { return this.camYaw + this.look.yaw; }
  turnCamera(dx: number, dy: number): void {
    if (!dx && !dy) return;
    this.look.yaw = clamp(this.look.yaw + dx * 0.0052, -2.6, 2.6); this.look.pitch = clamp(this.look.pitch + dy * 0.004, -0.55, 0.75); this.look.idle = 0;
  }

  /** `focus` = station whose bridge builder is open: the camera swings to the side of the gap. */
  update(dt: number, active: Station | null, spot: number, focus: Station | null): void {
    this.t += dt;
    const w = this.world; if (!w) return;
    const p = w.player, h = this.hero.root;
    if (this.view === 'play') {
      h.position.set(p.x, p.y, p.z); h.rotation.y = -p.yaw;
      this.hero.update(dt, { speed: Math.min(1, Math.hypot(p.vx, p.vz) / 6.4), grounded: p.grounded, vy: p.vy, gliding: p.gliding, launching: p.launch > 0, bubble: p.rescue > 0 }, this.reducedMotion);
      const g = w.groundAt(p.x, p.z, p.y + 0.3, 0.1);
      this.blob.visible = !!g && !p.rescue; this.landRing.visible = !!g && !p.rescue && !p.grounded && p.y - g.y > 0.3;
      if (g) { const d = p.y - g.y; this.landRing.position.set(p.x, g.y + 0.06, p.z); this.landRing.scale.setScalar(0.62 + Math.min(d, 6) * 0.05); this.blob.position.set(p.x, g.y + 0.045, p.z); this.blob.scale.setScalar(clamp(1 - d * 0.06, 0.5, 1));
        (this.blob.material as THREE.MeshBasicMaterial).opacity = clamp(0.6 - d * 0.02, 0.35, 0.6); }
    } else { this.landRing.visible = false; this.hero.update(dt, REST, this.reducedMotion); }

    for (const f of this.far) f.g.visible = Math.hypot(f.x - this.camera.position.x, f.z - this.camera.position.z) - f.r < 104;
    for (const { s, g } of this.dyn) {
      const near = Math.abs(s.x - this.camera.position.x) + Math.abs(s.z - this.camera.position.z) < 76;
      if (s.look === 'gate') { g.position.set(s.x, s.y - (1 - s.show) * 3.1, s.z); g.visible = near && s.show > 0.03; continue; }
      const ghost = !s.on && s.blink; // absent rift tiles leave a faint outline so the route stays readable
      const k = ghost ? 0.22 : s.show; g.visible = near && k > 0.02;
      g.position.set(s.x, s.y - (s.blink ? 0 : (1 - s.show) * 2.4), s.z); g.scale.setScalar(Math.max(0.02, k));
    }
    this.sweepers.forEach((g, i) => { g.rotation.y = -w.level.sweepers[i].angle; });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
    w.level.crystals.forEach((c, i) => {
      let k = 1;
      if (w.got.has(c.id)) { k = Math.max(0, (this.gemPop.get(c.id) ?? 0) - dt * 5); this.gemPop.set(c.id, k); }
      q.setFromAxisAngle(up, this.t * 1.8 + i); v.set(c.x, c.y + (this.reducedMotion ? 0 : Math.sin(this.t * 2.2 + i) * 0.09), c.z); sc.setScalar(k);
      this.gems.setMatrixAt(i, m.compose(v, q, sc));
    });
    this.gems.instanceMatrix.needsUpdate = true;
    this.robots.forEach((r) => { r.root.visible = r.root.position.distanceToSquared(this.camera.position) < 4900; r.update(dt, this.reducedMotion); });
    // Signs that slip between the camera and the explorer fade away instead of filling the screen.
    const near = this.camera.position.distanceTo(h.position);
    this.signs.forEach((s) => s.a.forEach((a) => { const d = this.camera.position.distanceTo(a.mesh.position); 
      // A sign standing between the camera and the hero turns see-through.
      let clear = 1; if (d < near && d > near * 0.4) { const u = tmpA.copy(a.mesh.position).project(this.camera), v = tmpB.set(p.x, p.y + 0.9, p.z).project(this.camera); clear = 0.42 + 0.58 * clamp(Math.max((Math.abs(u.x - v.x) - 0.09) / 0.06, (Math.abs(u.y - v.y) - 0.26) / 0.1), 0, 1); }
      a.mesh.material.opacity = clamp((d - near * 0.45) / 1.6, 0, 1) * clear; }));
    // Once solved, the three slabs drop away together to open the path.
    this.signs.forEach((s, id) => {
      const st = w.level.stations[id], gone = w.states[id].phase === 'passed' || w.states[id].phase === 'solved', close = Math.hypot(st.x - this.camera.position.x, st.z - this.camera.position.z) < 66;
      s.down = gone ? s.down + dt : 0; const fall = s.slabs.length ? Math.max(0, s.down - 0.7) ** 2 * 9 : 0;
      s.slabs.forEach((c, i) => { c.position.y = s.a[i].mesh.position.y = s.home[i] - fall; c.visible = close && fall < 7; if (fall >= 7) s.a[i].mesh.visible = false; });
      if (!close) s.a.forEach((a) => { a.mesh.material.opacity = 0; });
      // The solved sum lifts out of the way like a gate as the explorer sets off, so it never fills the picture.
      if (s.slabs.length && s.board) {
        const m = s.q.mesh.position, k = gone && !this.linger ? clamp((25 - Math.hypot(m.x - this.camera.position.x, m.z - this.camera.position.z)) / 9, 0, 1) : 0;
        const to = s.sill + k * k * 11; m.y = s.board.position.y = to < m.y ? m.y + (to - m.y) * Math.min(1, dt * 4) : Math.min(to, m.y + dt * 20); s.board.visible = close && m.y < s.sill + 10.9;
      }
    });
    // The arch carries the sum in the world. For the other puzzles the card shows it on phones, so that sign steps back.
    this.signs.forEach((s, id) => { const o = s.q.mesh.material, k = w.level.stations[id], close = Math.hypot(k.x - this.camera.position.x, k.z - this.camera.position.z) < 74, to = !close || s.q.mesh.position.y > s.sill + 10.9 || (active?.id === id && (active.mechanic === 'paths' ? !this.sumSeen && this.strip > 0 : active.mechanic === 'gate' && this.camera.aspect > 1.6)) ? 0 : 1; o.opacity += (to - o.opacity) * Math.min(1, dt * 14); s.q.mesh.visible = o.opacity > 0.03; });
    this.signs.forEach((s) => s.cells.forEach((c, i) => { c.rotation.y += dt; if (s.poof[i] > 0) c.scale.setScalar(Math.max(0.01, c.scale.x - dt * 3)); else c.scale.setScalar(Math.min(1, c.scale.x + dt * 3)); }));
    this.bridges.forEach((g) => g.children.forEach((c) => { c.userData.drop = Math.max(0, c.userData.drop - dt * 11); c.position.y = c.userData.drop; }));
    this.flags.forEach((g, id) => { const mt = (g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial; mt.color.set(id <= w.checkpoint ? '#5ff5e2' : '#f3fbff'); });

    // Highlight the answer the explorer can choose; same look for every option.
    const on = active && spot >= 0 ? active.spots[spot] : null;
    this.spotRing.visible = !!on && this.view === 'play';
    if (on && active) {
      const y = active.mechanic === 'paths' ? w.level.solids[active.answerIds[spot]].y : active.y;
      this.spotRing.position.set(on.x, y + 0.06, on.z); this.spotRing.scale.setScalar((active.mechanic === 'paths' ? 2 : 1.15) + (this.reducedMotion ? 0 : Math.sin(this.t * 5) * 0.06));
    }
    for (const c of this.curtains) { // seen only when someone tries to go round
      const dx = p.x - c.g.position.x, dz = p.z - c.g.position.z, side = Math.abs(dx * Math.cos(c.s.a) + dz * Math.sin(c.s.a)), gap = Math.abs(dx * Math.sin(c.s.a) - dz * Math.cos(c.s.a));
      const near = w.sealed(c.s) ? clamp((side - 4.5) / 2.5, 0, 1) * clamp((8 - gap) / 4, 0, 1) : 0, u = c.mat.uniforms;
      u.near.value += (near - u.near.value) * Math.min(1, dt * 5); u.t.value = this.reducedMotion ? 0 : this.t; c.g.visible = u.near.value > 0.02;
    }
    this.vista?.update(this.reducedMotion ? 1 : this.t);
    this.speedLook(dt);
    this.swirl.uniforms.t.value = this.reducedMotion ? 1 : this.t;
    this.swirl.uniforms.on.value += ((w.states.every((s) => s.phase === 'passed') ? 1 : 0.3) - this.swirl.uniforms.on.value) * Math.min(1, dt * 2);
    if (!this.reducedMotion) this.falls.offset.y = (this.t * 0.35) % 1;
    this.updateSparks(dt);
    this.updateCamera(dt, active, focus);
  }

  /** Is the sum on the arch inside the picture, clear of the edges? */
  sumInView(id: number): boolean {
    const strip = this.strip;
    const s = this.signs.get(id); if (!s || !s.slabs.length) return false;
    const v = tmpA.copy(s.q.mesh.position).project(this.camera), slack = this.sumSeen ? 0.03 : 0;
    const half = (4.2 / Math.max(1, this.camera.position.distanceTo(s.q.mesh.position))) / (Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect), tall = half * this.camera.aspect / 3;
    const clear = v.z < 1 && Math.abs(v.x) + half < 0.985 + slack && v.y + tall < 1 - strip * 2 - 0.015 + slack && half > 0.1 - slack;
    // Once the words have taken over, keep them a while: the sum must not hop back and forth.
    if (id !== this.sumFor) { this.sumFor = id; this.sumWait = 0; }
    if (!clear && this.sumSeen) this.sumWait = this.t + 1.5;
    return this.sumSeen = clear && this.t >= this.sumWait;
  }
  private sumSeen = false; private sumFor = -1; private sumWait = 0; 
  /** How far down the strip of words reaches, 0..1; the camera makes room for it. */
  strip = 0;
  /** What makes running feel fast: a wider view, wind streaks, dust from each stride and a knock on landing. None of it in calm mode. */
  private speedLook(dt: number): void {
    const p = this.world!.player, v = Math.hypot(p.vx, p.vz), live = this.view === 'play' && !this.reducedMotion && !p.rescue;
    const want = live ? clamp((v - 3.5) / 3, 0, 1) * (p.gliding || p.launch > 0 ? 1.5 : 1) : 0;
    this.rush += (want - this.rush) * (1 - Math.exp(-(want > this.rush ? 1.6 : 5) * dt)); this.kick *= Math.exp(-9 * dt);
    const z = this.rush * 6.5; if (Math.abs(z - this.zoom) > 0.02) { this.zoom = z; this.camera.fov = this.fov + z; this.camera.updateProjectionMatrix(); }
    if (this.stepWas !== this.hero.steps) { this.stepWas = this.hero.steps; if (live && p.grounded) this.burst(p.x - p.vx * 0.05, p.y + 0.06, p.z - p.vz * 0.05, 3, ['#cfae86', '#a98f86'], 1.1, 1.2); }
    const m = this.streaks.material as THREE.MeshBasicMaterial; m.opacity = clamp(this.rush - 0.35, 0, 1) * 0.9; this.streaks.visible = m.opacity > 0.02;
    if (!this.streaks.visible) return;
    const a = Math.atan2(p.vx, -p.vz), q = new THREE.Quaternion().setFromAxisAngle(tmpB.set(0, 1, 0), -a), mt = new THREE.Matrix4(), sc = new THREE.Vector3();
    for (let i = 0; i < 18; i++) {
      const k = (i * 0.618) % 1, side = (i % 2 ? 1 : -1) * (2 + k * 3.4), up = 0.3 + ((i * 0.37) % 1) * 3.6, f = 9 - ((this.t * (17 + k * 9) + i * 5.3) % 16);
      this.streaks.setMatrixAt(i, mt.compose(tmpA.set(p.x + Math.sin(a) * f + Math.cos(a) * side, p.y + up, p.z - Math.cos(a) * f + Math.sin(a) * side), q, sc.set(1, 1, 1 + k * 1.6)));
    }
    this.streaks.instanceMatrix.needsUpdate = true;
  }
  /** Landing: dust thrown outwards and a short dip of the camera, both scaled by the fall. */
  touchdown(speed: number): void {
    const p = this.world!.player, k = clamp((speed - 4) / 9, 0, 1); this.hero.land(speed); if (!this.reducedMotion) this.kick = k * 0.28;
    this.burst(p.x, p.y + 0.08, p.z, Math.round(4 + k * 8), ['#f0dcb8', '#cfae86', '#a98f86'], 1.8 + k * 1.6, 2.5);
    if (k > 0.2) this.ripple(p.x, p.y + 0.1, p.z, k);
  }

  /** A low ring of dust racing outwards from the feet. */
  private ripple(x: number, y: number, z: number, k: number): void {
    if (this.reducedMotion) return;
    const first = this.sparkNext; this.burst(x, y, z, 16, ['#e8cba0', '#cfae86'], 1, 0.6);
    for (let i = 0; i < 16; i++) { const s = this.spark[(first + 1 + i) % MAX_SPARKS], a = (i / 16) * Math.PI * 2; s.v.set(Math.cos(a) * (3.4 + k * 2.6), 0.5, Math.sin(a) * (3.4 + k * 2.6)); s.life = s.max = 0.42; }
  }
  private updateSparks(dt: number): void {
    const pos = this.sparks.geometry.attributes.position as THREE.BufferAttribute, col = this.sparks.geometry.attributes.color as THREE.BufferAttribute;
    this.spark.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt; if (s.life <= 0) { pos.setY(i, -999); return; }
      s.v.y -= s.g * dt; pos.setXYZ(i, pos.getX(i) + s.v.x * dt, pos.getY(i) + s.v.y * dt, pos.getZ(i) + s.v.z * dt);
      const k = 1 - dt * 1.6; col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
    });
    pos.needsUpdate = col.needsUpdate = true;
  }

  private updateCamera(dt: number, active: Station | null, focus: Station | null): void {
    const w = this.world!, p = w.player, c = this.cam, want = new THREE.Vector3(), aim = new THREE.Vector3();
    if (this.linger && ((Math.hypot(p.vx, p.vz) > 2.5 && (this.linger.t -= dt) < 0) || p.rescue > 0)) this.linger = null;
    active ??= this.linger?.s ?? null;
    this.pedestal.visible = this.view === 'wardrobe'; this.gems.visible = this.view === 'play';
    this.level.visible = true;
    let snap = !c.ready;
    if (this.view === 'play' && focus?.bridge) {
      const b = focus.bridge, a = b ? focus.a : 0, mid = b.length * 0.5;
      aim.set(b.x + Math.sin(a) * mid, b.y - 1.6, b.z - Math.cos(a) * mid);
      want.set(aim.x + Math.cos(a) * 11 - Math.sin(a) * 7, b.y + 7.5, aim.z + Math.sin(a) * 11 + Math.cos(a) * 7);
    } else if (this.view === 'play') {
      const n = w.level.nodes[w.nodeIndex], nx = w.level.nodes[Math.min(w.nodeIndex + 1, w.level.nodes.length - 1)];
      const moving = Math.hypot(p.vx, p.vz) > 1;
      this.look.idle += dt;
      if (this.look.idle > (moving ? 0.9 : 6)) { const k = Math.exp(-(moving ? 1.6 : 0.8) * dt); this.look.yaw *= k; this.look.pitch *= k; }
      let base = n.a + Math.atan2(Math.sin(nx.a - n.a), Math.cos(nx.a - n.a)) * 0.5, d = base - this.camYaw + 0;
      if (snap) this.camYaw = base; else { d = Math.atan2(Math.sin(d), Math.cos(d)); this.camYaw += d * (1 - Math.exp(-1.9 * dt)); }
      const kd = 1 - Math.exp(-1.8 * dt);
      const low = p.y < n.y - 3; // in the retry garden: come in closer, look slightly down
      // At a gateway, hang back so the three energy cells stay in view even beside the robot.
      const past = active?.mechanic === 'gate' && !low ? Math.max(0, (p.x - active.x) * Math.sin(active.a) - (p.z - active.z) * Math.cos(active.a) - 5.5) : 0;
      const room = this.linger ? Math.max(this.strip, 0.31) : this.strip; // make room for the praise before it appears
      c.dist += ((low ? 8.5 : n.dist + past + (active?.mechanic === 'paths' ? room * 20 : 0)) - c.dist) * (snap ? 1 : kd); c.high += ((low ? 3.4 : n.high) - c.high) * (snap ? 1 : kd);
      const tall = !active ? 0 : active.mechanic === 'paths' ? room * 6 : this.camera.aspect > 1.6 ? (active.mechanic === 'gate' ? 0.45 : 0) + (w.states[active.id].tried.some(Boolean) ? 0.4 : 0) : 0; // step back and look up a little so the strip never covers the sum on the arch
      c.up += ((active && !low ? 1.3 + tall : low ? 0 : 0.55) - c.up) * (snap ? 1 : kd); // puzzles: leave room above for the question card
      // Lower than a map view: the horizon and the gate stay in the picture, the next platform still shows its top.
      const rise = c.high * (active || low ? 0.94 : 0.8), yaw = this.camYaw + this.look.yaw, pitch = Math.atan2(rise, c.dist) + this.look.pitch, len = Math.hypot(c.dist, rise) * (active || low ? 0.97 : 0.88);
      const aspect = this.camera.aspect, wide = aspect < 1.6 ? 1.12 : 1; // iPad: step back slightly
      // A wrong platform sinks: the view stays level with the answers until the explorer is well below them.
      const eyeY = active?.mechanic === 'paths' && !low ? Math.max(p.y, active.y) : p.y;
      aim.set(p.x + Math.sin(yaw) * 2.2, eyeY + 1.55 + c.up, p.z - Math.cos(yaw) * 2.2);
      want.set(p.x - Math.sin(yaw) * Math.cos(pitch) * len * wide, eyeY + 0.6 + Math.sin(pitch) * len * wide, p.z + Math.cos(yaw) * Math.cos(pitch) * len * wide);
      if (active && active.mechanic !== 'bridge' && !low) { // keep all three cells between the thumbs
        const side = ((p.x - active.x) * Math.cos(active.a) + (p.z - active.z) * Math.sin(active.a)) * 0.8;
        for (const o of [aim, want]) { o.x -= Math.cos(active.a) * side; o.z -= Math.sin(active.a) * side; }
      }
      if (w.finished) { const e = w.level.portal; aim.set(e.x, e.y + 2.6, e.z); want.set(e.x - Math.sin(e.a) * 12.5, e.y + 3.2, e.z + Math.cos(e.a) * 12.5); }
      if (this.cheer && (this.cheer.t -= dt) > 0) { aim.lerp(this.cheer.at, 0.45); if (!snap) want.y += 0.5; } else this.cheer = null;
      // Coming down, look down a little so the landing ring is in the picture.
      const under = !p.grounded && !p.rescue && p.vy < 1 && !low ? w.groundAt(p.x, p.z, p.y + 0.3, 0.1) : null;
      c.peek += ((under ? clamp((p.y - under.y) * 0.55, 0, 1.7) : 0) - c.peek) * (snap ? 1 : 1 - Math.exp(-5 * dt)); aim.y -= c.peek;
      want.y = Math.max(want.y, n.y - 2.2); // when falling, watch from above rather than diving into the rocks
    } else {
      const s = w.level.start, a = s.a, at = (f: number, r: number, u: number, o: THREE.Vector3) => o.set(s.x + Math.sin(a) * f + Math.cos(a) * r, s.y + u, s.z - Math.cos(a) * f + Math.sin(a) * r);
      const h = this.hero.root, sway = this.reducedMotion ? 0 : Math.sin(this.t * 0.35) * 0.25;
      snap ||= this.viewWas !== this.view;
      this.blob.visible = true;
      if (this.view === 'home') { at(5.1, -1.95, 0, h.position); h.rotation.y = -a + Math.PI - 0.75; at(0.5, -0.9 + sway * 0.6, 1.25, want); at(14, 0.6, 2.2, aim); }
      else if (this.view === 'wardrobe') { at(4.9, -1.15, 0.7, h.position); h.rotation.y = -a + Math.PI - 0.45 + (this.reducedMotion ? 0 : Math.sin(this.t * 0.5) * 0.55); at(0.2, 0.2, 2.3, want); at(4.9, 0.55, 1.5, aim); this.pedestal.position.copy(h.position); }
      else { const e = w.level.portal; const pa = e.a; const put = (o: THREE.Vector3, f: number, r: number, u: number) => o.set(e.x + Math.sin(pa) * f + Math.cos(pa) * r, e.y + u, e.z - Math.cos(pa) * f + Math.sin(pa) * r);
        const far = this.camera.aspect < 1.6 ? 1 : 0; put(h.position, -5.6, 0.1 + far * 0.4, -0.8); h.rotation.y = -pa + Math.PI - 0.2; put(want, -12 - far * 3, 1, 1.5); put(aim, 0, 5.2 + far * 0.6, 1.9); }
      this.blob.position.set(h.position.x, h.position.y + 0.04, h.position.z); this.blob.scale.setScalar(1.1);
    }
    const kp = snap ? 1 : 1 - Math.exp(-7 * dt), ky = snap ? 1 : 1 - Math.exp(-(p.grounded || this.view !== 'play' || p.vy < -9 ? 6 : 3.2) * dt);
    c.pos.x += (want.x - c.pos.x) * kp; c.pos.z += (want.z - c.pos.z) * kp; c.pos.y += (want.y - c.pos.y) * ky;
    c.aim.x += (aim.x - c.aim.x) * (snap ? 1 : 1 - Math.exp(-10 * dt)); c.aim.z += (aim.z - c.aim.z) * (snap ? 1 : 1 - Math.exp(-10 * dt)); c.aim.y += (aim.y - c.aim.y) * ky;
    c.ready = true; this.viewWas = this.view;
    this.camera.position.copy(c.pos); this.camera.position.y -= this.kick; this.camera.lookAt(c.aim);
    this.eye.value.copy(c.pos); const hp = this.hero.root.position; if (this.view === 'play') this.who.value.set(hp.x, hp.y + 1, hp.z); else this.who.value.set(0, 999, 0);
    this.sky.position.copy(c.pos); this.clouds.position.set(c.pos.x, 0, c.pos.z);
    this.mist.position.set(c.pos.x, Math.min(-16, c.pos.y - 27), c.pos.z);
    const mu = (this.mist.material as THREE.ShaderMaterial).uniforms; mu.t.value = this.reducedMotion ? 0 : this.t; mu.o.value.set(c.pos.x, c.pos.z);
    // Keep the shadow box around the explorer, snapped to texels to stop shimmer.
    const f = this.hero.root.position, st = 34 / 1024 * 4, sx = Math.round((f.x + Math.sin(this.camYaw) * 6) / st) * st, sz = Math.round((f.z - Math.cos(this.camYaw) * 6) / st) * st;
    this.sun.target.position.set(sx, f.y, sz); this.sun.position.set(sx + SUN.x, f.y + SUN.y, sz + SUN.z);
  }
  private viewWas: View = 'home';
  /** Briefly turn towards the Guardian when it is helped. */
  private linger: { s: Station; t: number } | null = null;
  /** Stay on the finished sum until the player sets off. */
  admire(s: Station): void { this.linger = { s, t: 0.5 }; }
  private cheer: { t: number; at: THREE.Vector3 } | null = null;
  cut(): void { this.linger = null; this.cam.ready = false; this.look.yaw = this.look.pitch = 0; }

  render(): void { if (!this.lost) this.renderer.render(this.scene, this.camera); }

  resize(w: number, h: number, dpr: number): void {
    const max = this.quality === 'high' ? 2.5e6 : 1.2e6;
    this.renderer.setPixelRatio(Math.max(0.6, Math.min(dpr, 2, Math.sqrt(max / Math.max(1, w * h))) * this.scale));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.fov = this.camera.aspect < 1.5 ? 56 : 49; this.zoom = 0; this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }
  private scale = 1; private fov = 49;
  /** Auto quality: step down once or twice if frames are consistently slow. Returns true if the size must be reapplied. */
  watchSpeed(ms: number): boolean {
    this.frameMs += (ms - this.frameMs) * 0.04;
    this.slow = this.frameMs > 36 ? this.slow + ms : 0;
    if (this.slow < 2500 || this.scale <= 0.6) return false;
    this.slow = 0; this.frameMs = 20;
    if (this.scale === 1) this.scale = 0.75;
    else { this.scale = 0.6; this.renderer.shadowMap.enabled = false; this.sun.castShadow = false; Object.values(this.mats).forEach((m) => { m.needsUpdate = true; }); }
    return true;
  }
  forceQuality(q: 'low' | 'high'): void {
    this.quality = q; this.scale = 1; this.sun.castShadow = q === 'high'; this.renderer.shadowMap.enabled = q === 'high'; Object.values(this.mats).forEach((m) => { m.needsUpdate = true; });
  }
  redrawSigns(): void { this.signs.forEach((s) => { s.q.redraw(); s.a.forEach((a) => a.redraw()); }); }

  /** Real renders of the explorer in each outfit, used as wardrobe pictures. */
  portraits(ids: OutfitId[]): Record<string, string> {
    const W = 240, H = 300, out: Record<string, string> = {};
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 20), rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { colorSpace: THREE.SRGBColorSpace, samples: 0 });
    scene.add(new THREE.HemisphereLight('#e6f6ff', '#c79a7a', 2)); const l = new THREE.DirectionalLight('#fff1d6', 2.8); l.position.set(-2, 3, 4); scene.add(l);
    const hero = new Hero(this.mats, false); scene.add(hero.root); hero.root.rotation.y = Math.PI - 0.5; cam.position.set(0, 1.3, 3.85); cam.lookAt(0, 0.99, 0);
    const buf = new Uint8Array(W * 2 * H * 2 * 4), big = document.createElement('canvas'), c = document.createElement('canvas');
    big.width = W * 2; big.height = H * 2; c.width = W; c.height = H;
    const g = big.getContext('2d')!, img = g.createImageData(W * 2, H * 2);
    this.renderer.setClearColor(0x000000, 0);
    for (const id of ids) {
      hero.dress(id); hero.update(0.5, REST, true);
      this.renderer.setRenderTarget(rt); this.renderer.clear(); this.renderer.render(scene, cam); this.renderer.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, buf);
      for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = (y * W * 2 + x) * 4, j = ((H * 2 - 1 - y) * W * 2 + x) * 4; for (let k = 0; k < 3; k++) img.data[j + k] = buf[i + k]; img.data[j + 3] = buf[i + 3]; }
      g.putImageData(img, 0, 0); const q = c.getContext('2d')!; q.clearRect(0, 0, W, H); q.imageSmoothingQuality = 'high'; q.drawImage(big, 0, 0, W, H); out[id] = c.toDataURL('image/png');
    }
    this.renderer.setRenderTarget(null); this.renderer.setClearColor(C.sky, 1); rt.dispose();
    return out;
  }
  /** A real picture of the arena for the mission card. */
  postcard(w: number, h: number): string {
    const old = this.renderer.getPixelRatio(), size = this.renderer.getSize(new THREE.Vector2()), hv = this.hero.root.visible;
    this.hero.root.visible = this.blob.visible = false; this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false);
    const cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 420), n = this.world!.level.stations[0];
    cam.position.set(n.x - Math.sin(n.a) * 8 - Math.cos(n.a) * 9, n.y + 7.5, n.z + Math.cos(n.a) * 8 - Math.sin(n.a) * 9); cam.lookAt(n.x + Math.sin(n.a) * 17, n.y + 2, n.z - Math.cos(n.a) * 17);
    this.signs.forEach((s) => { s.q.mesh.visible = false; s.a.forEach((a) => { a.mesh.visible = false; }); s.slabs.forEach((c) => { c.visible = false; }); });
    this.renderer.render(this.scene, cam); const url = this.canvas.toDataURL('image/jpeg', 0.86);
    this.signs.forEach((s) => { s.q.mesh.visible = true; s.a.forEach((a) => { a.mesh.visible = true; }); });
    this.hero.root.visible = hv; this.renderer.setPixelRatio(old); this.renderer.setSize(size.x, size.y, false);
    return url;
  }
}
