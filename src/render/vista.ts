/** The far view: the colossal broken Rift Gate the explorer is heading for, and the giant ruins either side of the route. */
import * as THREE from 'three';
import type { Level } from '../sim/level';
import { rng } from '../sim/rng';
import { Batch, crag, ring, type Mat } from './batch';

const P = (c: string, c2?: string, vary = 0) => ({ c, c2, vary });
export const GATE_AHEAD = 120, GATE_R = 58;

export class Vista {
  readonly group = new THREE.Group();
  private rift: THREE.ShaderMaterial; private stone: THREE.ShaderMaterial; private light: THREE.ShaderMaterial;
  /** Built once per course; two draw calls plus the light inside the gate. */
  constructor(L: Level, sun: THREE.Vector3) {
    const far = (glow: boolean) => new THREE.ShaderMaterial({
      vertexColors: true, uniforms: { sun: { value: sun.clone().normalize() } },
      vertexShader: 'varying vec3 c, n, w; void main(){ c = color; n = normalize(mat3(modelMatrix) * normal); w = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.); }',
      // Air between the eye and the stone turns it paler and bluer; the foot of everything sinks into cloud.
      fragmentShader: `uniform vec3 sun; varying vec3 c, n, w; void main(){
        float d = distance(w, cameraPosition); vec3 q = normalize(n);
        vec3 lit = ${glow ? 'c * 1.05' : 'c * (vec3(.34,.38,.68) * (.75 + .25 * q.y) + vec3(1.25,1.02,.74) * max(0., dot(q, sun)))'};
        float air = ${glow ? 'clamp(d / 1500., 0., .35)' : 'clamp(.06 + d / 1150., 0., .5)'};
        lit = mix(lit, vec3(.47,.67,.93), air); lit = mix(vec3(.86,.93,.98), lit, smoothstep(-30., 16., w.y));
        gl_FragColor = vec4(lit, 1.);\n#include <colorspace_fragment>\n }`,
    });
    this.stone = far(false); this.light = far(true);
    const b = new Batch(21, true), r = rng(L.seed + 91), p = L.portal, s = L.start;
    // The gate stands beyond the portal, square to the way in, so it is dead ahead from the first step.
    const dx = p.x - s.x, dz = p.z - s.z, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, -dz), off0 = -34, gx = s.x + (dx / len) * (len + GATE_AHEAD) + Math.cos(yaw) * off0, gz = s.z + (dz / len) * (len + GATE_AHEAD) + Math.sin(yaw) * off0, gy = p.y + 56;
    b.push({ p: [gx, gy, gz], r: [0, -yaw, 0] });
    const stones = 26, broken = new Set([3, 4, 20]);
    for (let i = 0; i < stones; i++) {
      const a = (i / stones) * Math.PI * 2, out = broken.has(i) ? 13 + r() * 9 : 0, w = ((Math.PI * 2) / stones) * GATE_R;
      b.push({ p: [Math.cos(a) * (GATE_R + out), Math.sin(a) * (GATE_R + out) + out * 0.3, 0], r: [0, 0, a - Math.PI / 2 + (out ? (r() - 0.5) * 0.9 : 0)] });
      b.taper('paint', w * 1.16, 15 + (i % 2) * 3, w * 0.92, 13, 12 + (i % 3 === 0 ? 4 : 0), {}, P('#c98f72', '#7d5470', 0.16), 0.9);
      if (!out) b.box('glow', w * 0.8, 1.1, 13.6, { p: [0, -5.4, 0] }, P('#5ff5e2'), 0.2);
      if (!out && i % 3 === 0) b.box('glow', 1.3, 7, 1, { p: [0, 1, 9.2] }, P('#8dfff0'), 0.2);
      b.pop();
    }
    // Shoulders, twin towers and the crag that carries it all.
    for (const x of [-1, 1]) {
      b.taper('paint', 15, 18, 24, 24, 96, { p: [x * 64, -50, 0] }, P('#b18a7c', '#6f5a78', 0.1), 1.2);
      b.taper('paint', 11, 12, 15, 16, x < 0 ? 120 : 90, { p: [x * 82, x < 0 ? 4 : -20, 6] }, P('#c9a184', '#76607c', 0.1), 1);
      b.taper('paint', 17, 17, 13, 13, 5, { p: [x * 82, x < 0 ? 64 : 25, 6] }, P('#d8b494', '#8a6a78'), 0.8);
      b.box('glow', 1.4, 24, 0.8, { p: [x * 82, x < 0 ? 40 : 6, 13.4] }, P('#5ff5e2'), 0.2);
    }
    b.add('rock', crag(ring(98, 18), 80, 5), { p: [0, -92, 0], s: [1.1, 1, 0.5] }, P('#7a5f72', '#4b4468'));
    b.pop();
    // Giant broken spires and arches rising out of the cloud on both sides, nearest ones largest.
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, t = (i + 0.3) / 13, off = 72 + r() * 95, h = 120 + r() * 75, w = 9 + r() * 9;
      const x = s.x + dx * t + Math.cos(yaw) * off * side, z = s.z + dz * t + Math.sin(yaw) * off * side;
      b.push({ p: [x, -112, z], r: [0, r() * 3, (r() - 0.5) * 0.05] });
      b.taper('paint', w * 0.7, w * 0.7, w * 1.25, w * 1.3, h, { p: [0, h / 2, 0] }, P('#bd957f', '#5f5174', 0.14), 1);
      b.taper('paint', w * 0.95, w * 0.95, w * 0.75, w * 0.75, 3.4, { p: [0, h * 0.72, 0] }, P('#d8b494', '#8a6a78'), 0.7);
      if (i % 3) b.taper('paint', w * 0.32, w * 0.6, w * 0.6, w * 0.66, h * 0.16, { p: [w * 0.12, h * 1.07, 0], r: [0, 0, 0.12] }, P('#c9a184', '#8a6a78'), 0.5);
      if (i % 4 === 0) for (let k = 0; k < 6; k++) { const a = 0.3 + (k / 7) * 2; b.taper('paint', 7, 5, 6, 5, 5.4, { p: [side * -1 * (15 - Math.cos(a) * 15), h * 0.66 + Math.sin(a) * 15, 0], r: [0, 0, side * (Math.PI / 2 - a)] }, P('#c9a184', '#76607c', 0.15), 0.5); }
      if (i % 2) b.box('glow', 0.9, h * 0.2, w * 1.02, { p: [0, h * 0.86, 0] }, P('#46d8cb'), 0.1);
      b.pop();
    }
    const g = b.build({ paint: this.stone, glow: this.light } as unknown as Record<Mat, THREE.Material>, false);
    g.traverse((o) => { o.frustumCulled = false; (o as THREE.Mesh).receiveShadow = false; });
    this.rift = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t; varying vec2 u; void main(){ float r = length(u), a = atan(u.y,u.x);
        float w = sin(a*2. + r*8. - t*.5)*.5+.5, v = sin(a*5. - r*12. - t*.8)*.5+.5;
        vec3 c = mix(vec3(.10,.55,.86), vec3(.38,.98,.92), w*.65 + v*.25); c = mix(c, vec3(1.,.99,.9), smoothstep(.62,0.,r)*.85);
        gl_FragColor = vec4(c, smoothstep(1.,.9,r) * (.62 + .3*smoothstep(.7,0.,r) + .12*w*v)); }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(GATE_R - 5, 48), this.rift); disc.position.set(gx, gy, gz); disc.rotation.y = -yaw; disc.renderOrder = -9; disc.frustumCulled = false;
    this.group.add(g, disc);
  }
  update(t: number): void { this.rift.uniforms.t.value = t; }
  dispose(): void { this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.rift.dispose(); this.stone.dispose(); this.light.dispose(); }
}
