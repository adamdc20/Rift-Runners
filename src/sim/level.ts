/**
 * Sky Ruins, described as plain data. No renderer types here: the drawing layer reads this list and
 * the movement code collides with it. A seed picks the order of obstacle stretches and final mechanics.
 */
import type { Mechanic } from '../maths/types';
import { rng } from './rng';

export type Look =
  | 'terrace' | 'garden' | 'island' | 'answer' | 'path' | 'mover' | 'lift' | 'spring'
  | 'rift' | 'rail' | 'wall' | 'gate' | 'pedestal' | 'console' | 'bridge' | 'step' | 'pillar' | 'detour' | 'planter';

export interface Solid {
  id: number;
  shape: 'box' | 'disc';
  /** Centre of the TOP face. */
  x: number; y: number; z: number;
  /** Half extents along local right / forward. Disc: hx is the radius. */
  hx: number; hz: number;
  /** Thickness below the top. */
  h: number;
  /** Heading: forward = (sin a, 0, -cos a). */
  a: number;
  look: Look;
  /** Collidable right now. */
  on: boolean;
  /** Home position, before movement. */
  bx: number; by: number; bz: number;
  vx: number; vy: number; vz: number;
  move?: { x: number; y: number; z: number; period: number; phase: number };
  blink?: { period: number; on: number; offset: number };
  /** 0..1, how visible a blinking/appearing platform is. */
  show: number;
  /** Vertical offset set by puzzles (a sinking answer platform). */
  sink: number;
  sinkTo: number;
  spring?: { x: number; y: number; z: number; apex: number };
  station?: number;
  option?: number;
}

export interface Station {
  id: number;
  encounter: number;
  mechanic: Mechanic;
  rounds: number;
  x: number; y: number; z: number; a: number;
  /** Player inside this circle sees the question. */
  zone: { x: number; z: number; r: number };
  /** Interaction points for the three answers, or the single bridge console. */
  spots: { x: number; y: number; z: number; r: number }[];
  sign: { x: number; y: number; z: number };
  answerIds: number[];
  /** Per answer: stepping stones that rise after a correct choice. */
  pathIds: number[][];
  gateId: number;
  detourIds: number[];
  bridgeId: number;
  bridge?: { x: number; y: number; z: number; length: number };
  robot?: { x: number; y: number; z: number; aside: { x: number; y: number; z: number } };
  /** Reaching this checkpoint means the station has been passed. */
  exitCheckpoint: number;
}

export type DecorKind =
  | 'arch' | 'tree' | 'bush' | 'flowers' | 'column' | 'chevron' | 'lamp' | 'vine' | 'signArch' | 'waterfall' | 'brokenArch' | 'rock' | 'crate';
export interface Decor { kind: DecorKind; x: number; y: number; z: number; a: number; s: number; v: number }

export interface Checkpoint { id: number; x: number; y: number; z: number; a: number; seg: number }
export interface Crystal { id: number; x: number; y: number; z: number }
export interface Sweeper { x: number; y: number; z: number; len: number; speed: number; angle: number; phase: number }
export interface Tip { x: number; z: number; r: number; text: 'move' | 'jump' | 'glide' | 'spring' | 'rift' | 'mover' | 'sweeper' | 'lift' }

/** Ordered route used for camera direction and by the test bot. */
export interface Node {
  x: number; y: number; z: number; a: number;
  /** Camera distance and height here. */
  dist: number; high: number;
  /** Stand still until this moving/blinking solid can be reached. */
  wait?: number;
  /** Stay on the ridden platform until this close to the next node. */
  ride?: boolean;
  station?: number;
  glide?: boolean;
}

export interface Level {
  seed: number;
  solids: Solid[];
  stations: Station[];
  decor: Decor[];
  checkpoints: Checkpoint[];
  crystals: Crystal[];
  sweepers: Sweeper[];
  tips: Tip[];
  nodes: Node[];
  portal: { x: number; y: number; z: number; a: number };
  start: { x: number; y: number; z: number; a: number };
  plan: string[];
}

export interface LevelOptions { assist: boolean }

/** World metres spanned by every Rift Engineering bridge, whatever length the question uses. */
export const BRIDGE_SPAN = 14;
/** How far a wrong answer platform is lowered: down to the retry garden. */
export const RETRY_DROP = 5;

export function buildLevel(seed: number, opt: LevelOptions): Level {
  const rnd = rng(seed);
  const wide = opt.assist ? 1.3 : 1;
  const slow = opt.assist ? 1.6 : 1;
  const L: Level = {
    seed, solids: [], stations: [], decor: [], checkpoints: [], crystals: [], sweepers: [], tips: [], nodes: [],
    portal: { x: 0, y: 0, z: 0, a: 0 }, start: { x: 0, y: 0, z: 0, a: 0 }, plan: [],
  };
  // Cursor: where the next piece begins, and which way "forward" is.
  let cx = 0, cy = 0, cz = 0, a = 0;
  const at = (f: number, r: number, u = 0) => ({
    x: cx + Math.sin(a) * f + Math.cos(a) * r,
    y: cy + u,
    z: cz - Math.cos(a) * f + Math.sin(a) * r,
  });
  const advance = (f: number, u = 0, turn = 0) => {
    const p = at(f, 0, u);
    cx = p.x; cy = p.y; cz = p.z; a += turn;
  };
  const add = (shape: 'box' | 'disc', look: Look, f: number, r: number, u: number, hx: number, hz: number, h: number, extra: Partial<Solid> = {}): Solid => {
    const p = at(f, r, u);
    const s: Solid = {
      id: L.solids.length, shape, look, ...p, bx: p.x, by: p.y, bz: p.z, hx, hz, h, a, on: true,
      vx: 0, vy: 0, vz: 0, show: 1, sink: 0, sinkTo: 0, ...extra,
    };
    L.solids.push(s);
    return s;
  };
  const box = (look: Look, f: number, r: number, u: number, hx: number, hz: number, h: number, extra?: Partial<Solid>) => add('box', look, f, r, u, hx, hz, h, extra);
  const disc = (look: Look, f: number, r: number, u: number, rad: number, h = 1, extra?: Partial<Solid>) => add('disc', look, f, r, u, rad, rad, h, extra);
  const decor = (kind: DecorKind, f: number, r: number, u = 0, s = 1, turn = 0) => {
    L.decor.push({ kind, ...at(f, r, u), a: a + turn, s, v: rnd() });
  };
  const node = (f: number, r: number, u = 0, n: Partial<Node> = {}) => {
    L.nodes.push({ ...at(f, r, u), a, dist: 6.2, high: 3.1, ...n });
  };
  const gem = (f: number, r: number, u: number) => { L.crystals.push({ id: L.crystals.length, ...at(f, r, u + 0.95) }); };
  const checkpoint = (f: number, r = 0) => {
    const id = L.checkpoints.length;
    L.checkpoints.push({ id, ...at(f, r), a, seg: id });
    return id;
  };
  const tip = (f: number, r: number, rad: number, text: Tip['text']) => { const p = at(f, r); L.tips.push({ x: p.x, z: p.z, r: rad, text }); };
  /** Low side walls: keep small explorers on the safe areas without hiding the view. */
  const rails = (f0: number, f1: number, r: number) => {
    for (const side of [-1, 1]) box('rail', (f0 + f1) / 2, side * r, 0.95, 0.22, (f1 - f0) / 2, 0.95);
  };
  const greenery = (f: number, r: number) => {
    const k = rnd();
    decor(k < 0.4 ? 'tree' : k < 0.7 ? 'bush' : 'flowers', f, r, 0, (0.8 + rnd() * 0.5) * (k < 0.4 ? 0.72 : 1), rnd() * 6);
  };

  // ---------------------------------------------------------------- obstacle stretches
  const stretches: Record<string, () => void> = {
    /** Side-to-side and to-and-fro platforms. */
    movers() {
      const s1 = rnd() < 0.5 ? 1 : -1;
      tip(1, 0, 4, 'mover');
      const m = (f: number, move: { r: number; f: number }, period: number, phase: number) => {
        const s = disc('mover', f, 0, 0, 1.9 * wide, 0.7);
        s.move = { x: Math.cos(a) * move.r + Math.sin(a) * move.f, y: 0, z: Math.sin(a) * move.r - Math.cos(a) * move.f, period: period * slow, phase };
        return s;
      };
      const m1 = m(5, { r: 3.2 * s1, f: 0 }, 5.5, 0);
      node(-0.8, 0); node(5, 0, 0, { wait: m1.id });
      gem(5, 0, 0);
      disc('island', 10.4, 0, 0.3, 2.1 * wide, 2.4);
      node(10.4, 0, 0.3); gem(10.4, 0, 0.3); decor('lamp', 11.4, 1.4, 0.3);
      const m2 = m(17.4, { r: 0, f: 3 }, 6.5, 1);
      node(11.6, 0, 0.3); node(17.4, 0, 0, { wait: m2.id });
      for (const g of [-1.5, 1.5]) gem(17.4 + g * 1.4, 0, 0.8);
      disc('island', 24.4, 0, 0.6, 2.3, 2.6);
      node(24.4, 0, 0.6, { ride: true }); decor('bush', 25.3, -1.3, 0.6);
      advance(26.7, 0.6);
    },
    /** Spring pads up a broken tower, then a long glide back down. */
    skyHop() {
      tip(1, 0, 4, 'spring');
      disc('island', 4.6, 0, 0.2, 2.2, 2.4);
      const p1 = disc('spring', 5, 0, 0.5, 1.15, 0.3);
      disc('pillar', 12.5, 0, 4, 2.5, 7);
      const t1 = at(11.7, 0, 4); p1.spring = { ...t1, apex: 2.6 };
      node(-0.5, 0); node(5, 0, 0.5); node(11.7, 0, 4); gem(8.5, 0, 5);
      const p2 = disc('spring', 13.4, 0, 4.3, 1.1, 0.3);
      node(13.4, 0, 4.3);
      disc('pillar', 21.5, 0, 9, 3.4, 12);
      const t2 = at(20.2, 0, 9); p2.spring = { ...t2, apex: 2.6 };
      node(20.2, 0, 9); gem(17, 0, 10.3);
      { const save = [cx, cy, cz]; advance(21.5, 9); checkpoint(-0.6); tip(1, 0, 3.6, 'glide'); [cx, cy, cz] = save as [number, number, number]; }
      decor('column', 22.6, 2.3, 9, 0.7); decor('column', 22.6, -2.3, 9, 0.7); decor('chevron', 23.4, 0, 9);
      node(24.2, 0, 9, { dist: 8.4, high: 4.4 });
      for (let i = 0; i < 5; i++) gem(27.4 + i * 2.6, 0, 8.6 - i * 1.25);
      disc('garden', 42.4, 0, 1.2, 5, 4);
      node(41, 0, 1.2, { glide: true, dist: 8.4 });
      greenery(43.4, 3.6); greenery(43.4, -3.6);
      advance(47.3, 1.2);
    },
    /** Turning beams to hop over. They only nudge. */
    sweepers() {
      tip(1, 0, 4, 'sweeper');
      const dir = rnd() < 0.5 ? 1 : -1;
      const ring = (f: number, u: number, d: number) => {
        disc('garden', f, 0, u, 5, 3);
        disc('pillar', f, 0, u + 1.1, 0.6, 1.1);
        L.sweepers.push({ ...at(f, 0, u), len: 4.7, speed: (d * 1.05) / slow, angle: 0, phase: rnd() * 6 });
        for (const r of [-2.8, 2.8]) gem(f, r, u);
        node(f - 4.2, 0, u, { dist: 8.6, high: 5 }); node(f - 2, 2.6, u, { dist: 8.6, high: 5 }); node(f + 2, 2.6, u, { dist: 8.6, high: 5 }); node(f + 4.2, 0, u);
      };
      node(-0.5, 0);
      ring(7.4, 0.2, dir);
      disc('island', 15.2, 0, 0.7, 1.7 * wide, 2); node(15.2, 0, 0.7);
      ring(22.8, 1, -dir);
      advance(27.8, 1);
    },
    /** Lift, broken column tops and a stone beam. */
    lifts() {
      tip(1, 0, 4, 'lift');
      const l1 = disc('lift', 4.4, 0, 2, 2.3 * wide, 0.7);
      l1.move = { x: 0, y: 2, z: 0, period: 7 * slow, phase: 0 };
      node(-0.6, 0); node(4.4, 0, 0, { wait: l1.id });
      disc('pillar', 9.6, 0, 3.8, 2.2, 9); node(9.6, 0, 3.8, { ride: true }); gem(9.6, 0, 3.8);
      { const save = [cx, cy, cz]; advance(9.6, 3.8); checkpoint(0); [cx, cy, cz] = save as [number, number, number]; } // no second wait for the lift
      const s = rnd() < 0.5 ? 1 : -1;
      disc('pillar', 13.7, s * 2, 4.6, 1.5 * wide, 9); node(13.7, s * 2, 4.6); gem(13.7, s * 2, 4.6);
      disc('pillar', 17.8, -s * 1.4, 5, 1.5 * wide, 9); node(17.8, -s * 1.4, 5); gem(17.8, -s * 1.4, 5);
      box('step', 25, 0, 5, 1.05 * wide, 4.4, 0.8); node(21.5, 0, 5); node(28.6, 0, 5);
      gem(23, 0, 5); gem(25, 0, 5); gem(27, 0, 5);
      advance(29.4, 5);
    },
    /** Rift tiles that fade in and out on a steady beat. */
    riftTiles() {
      tip(1, 0, 4, 'rift');
      node(-0.6, 0);
      const period = 5 * slow;
      const steps: [number, number][] = [[3.8, 0], [7.4, 1.4], [11.2, 0], [15, -1.4], [18.6, 0]];
      steps.forEach(([f, r], i) => {
        const fixed = i === 2;
        const t = fixed
          ? disc('island', f, r, i * 0.2, 1.9, 2.2)
          : box('rift', f, r, i * 0.2, 1.75 * wide, 1.75 * wide, 0.45, { blink: { period, on: opt.assist ? 1 : 0.72, offset: i % 2 ? 0.5 : 0 } });
        node(f, r, i * 0.2, fixed ? {} : { wait: t.id });
        gem(f, r, i * 0.2);
      });
      advance(20.8, 0.9);
      disc('garden', 4, 0, 0, 4, 3); node(4, 0, 0); greenery(5.6, 2.6);
      advance(8, 0);
    },
  };

  // ---------------------------------------------------------------- encounters
  const stationBase = (encounter: number, mechanic: Mechanic, rounds: number, zoneF: number, zoneR: number): Station => {
    const z = at(zoneF, 0);
    return {
      id: L.stations.length, encounter, mechanic, rounds, ...at(0, 0), a, zone: { x: z.x, z: z.z, r: zoneR }, spots: [],
      sign: at(0, 0), answerIds: [], pathIds: [], gateId: -1, detourIds: [], bridgeId: -1, exitCheckpoint: -1,
    };
  };

  const encounters: Record<Mechanic, (e: number, rounds: number) => void> = {
    /** Three answer platforms. The right one raises stepping stones; a wrong one sinks to a garden. */
    paths(e, rounds) {
      box('terrace', 5, 0, 0, 8.6, 5, 3.4);
      checkpoint(2.6);
      rails(0.6, 8.2, 8.3);
      decor('tree', 1.8, -7, 0, 1.05); decor('flowers', 3.6, 7, 0, 1.1); decor('bush', 1.6, 7, 0, 1.1); decor('flowers', 4.6, -7, 0, 1);
      for (const r of [-5.6, 0, 5.6]) decor('chevron', 8.4, r);
      const st = stationBase(e, 'paths', rounds, 9, 13.5);
      st.sign = at(20.5, 0, 6.6);
      decor('signArch', 20.5, 0, -1, 1);
      node(2.6, 0, 0, { dist: 8, high: 4.3 });
      node(7.6, 0, 0, { dist: 8.6, high: 4.5, station: st.id });
      // Retry garden underneath.
      box('garden', 14, 0, -RETRY_DROP - 0.35, 10, 4.6, 3);
      for (const r of [-9, 9]) { decor('tree', 12, r, -RETRY_DROP - 0.35, 0.8); decor('flowers', 16.5, r, -RETRY_DROP - 0.35, 1); }
      for (const r of [-2.9, 2.9]) {
        const sp = disc('spring', 10.9, r, -RETRY_DROP, 1.1, 0.35);
        sp.spring = { ...at(6.6, r * 0.6), apex: 1.8 };
      }
      [-5.6, 0, 5.6].forEach((r, i) => {
        const p = disc('answer', 14, r, 0, 2.35 * (opt.assist ? 1.08 : 1), 0.8, { station: st.id, option: i });
        st.answerIds.push(p.id);
        st.spots.push({ ...at(14, r), r: 2.3 });
        const ids: number[] = [];
        for (let k = 1; k <= 3; k++) {
          const t = k / 4;
          ids.push(disc('path', 14.8 + k * 3.3, r * (1 - t * t * 0.9), 0.15 * k, 1.35 * wide, 0.6, { on: false, show: 0, station: st.id }).id);
        }
        st.pathIds.push(ids);
      });
      L.stations.push(st);
      advance(28.6, 0.6);
      box('terrace', 3.4, 0, 0, 4.4, 3.4, 3);
      node(1.5, 0, 0, { dist: 8.4, high: 4.4 }); node(5.6, 0);
      st.exitCheckpoint = checkpoint(2.4);
      decor('lamp', 1, 3.6); decor('lamp', 1, -3.6); greenery(5.6, 3.4);
      advance(6.8);
    },
    /** The Rift Guardian minds a gateway. Fill its battery and it strolls aside. */
    gate(e, rounds) {
      box('terrace', 9, 0, 0, 7.4, 9, 3.6);
      checkpoint(2.4);
      rails(0.6, 9, 7.1); // left open further on for the long way round
      box('rail', 13.6, 7.1, 0.95, 0.22, 4, 0.95);
      decor('tree', 2, 5.8, 0, 1); decor('flowers', 4, 5.9, 0, 1.1); decor('bush', 2, -6.2, 0, 0.8); decor('flowers', 6.4, -5.9, 0, 1);
      const st = stationBase(e, 'gate', rounds, 9, 9.5);
      for (const side of [-1, 1]) box('wall', 16.6, side * 4.9, 2.9, 2.5, 0.75, 2.9);
      decor('arch', 16.6, 0, 0, 1);
      st.gateId = box('gate', 16.6, 0, 2.9, 2.4, 0.25, 2.9).id;
      st.robot = { ...at(14.2, 2.95), aside: at(13.4, 5.2) };
      st.sign = at(16.6, 0, 6.3);
      [-4.1, 0, 4.1].forEach((r) => {
        box('pedestal', 9.4 + Math.abs(r) * 0.15, r, 0.55, 0.62, 0.62, 0.55, { station: st.id });
        st.spots.push({ ...at(9.4 + Math.abs(r) * 0.15, r, 0.55), r: 1.75 });
      });
      node(2.4, 0, 0, { dist: 7.4, high: 3.7 });
      node(6.4, 0, 0, { dist: 7.8, high: 3.8, station: st.id });
      // Shortcut straight on.
      box('step', 20.4, 0, 0, 1.7, 2.5, 0.8);
      gem(19.4, 0, 0); gem(21, 0, 0);
      node(12.4, 2.4, 0); node(14.6, 0, 0); node(20, 0, 0);
      // The long way round, raised only after coaching.
      ([[13.6, -9.4, 0.2], [17.6, -11, 0.5], [21.6, -9.4, 0.7], [24.4, -6, 0.4]] as const).forEach(([f, r, u]) =>
        st.detourIds.push(disc('detour', f, r, u, 1.75 * wide, 0.7, { on: false, show: 0, station: st.id }).id));
      L.stations.push(st);
      advance(22.9);
      box('terrace', 3.4, 0, 0, 4.4, 3.4, 3);
      node(2, 0, 0); node(5.6, 0);
      st.exitCheckpoint = checkpoint(2.6);
      greenery(5.4, 3.3); decor('lamp', 1, 3.7);
      advance(6.8);
    },
    /** Choose pieces that exactly span the gap. */
    bridge(e, rounds) {
      box('terrace', 5.5, 0, 0, 6.6, 5.5, 3.6);
      checkpoint(2.4);
      rails(0.6, 9.6, 6.3);
      decor('crate', 2.4, 5, 0, 1); decor('crate', 3.6, 4.8, 0, 0.8, 0.5); decor('tree', 1.8, -5, 0, 1); decor('flowers', 4.6, -5.1, 0, 1.1);
      for (const r of [-2.6, 2.6]) decor('column', 10.2, r, 0, 0.9);
      const st = stationBase(e, 'bridge', rounds, 6.5, 6.4);
      const c = box('console', 7.4, 3.2, 1.05, 0.75, 0.5, 1.05, { station: st.id });
      st.spots.push({ x: c.x, y: cy, z: c.z, r: 2.3 });
      st.sign = at(11 + BRIDGE_SPAN + 1, 0, 6.4);
      decor('signArch', 11 + BRIDGE_SPAN + 1, 0, 0, 0.72);
      node(2.4, 0); node(6, 2.2, 0, { station: st.id }); node(9.6, 0);
      st.bridge = { ...at(11, 0), length: BRIDGE_SPAN };
      st.bridgeId = box('bridge', 11 + BRIDGE_SPAN / 2, 0, 0, 1.6 * wide, BRIDGE_SPAN / 2, 0.6, { on: false, show: 0, station: st.id }).id;
      for (let i = 0; i < 4; i++) gem(13 + i * 3.3, 0, 0);
      L.stations.push(st);
      advance(11 + BRIDGE_SPAN);
      box('terrace', 3.6, 0, 0, 4.6, 3.6, 3);
      node(1.5, 0); node(5.8, 0);
      st.exitCheckpoint = checkpoint(2.6);
      greenery(5.6, -3.4); greenery(5.4, 3.4);
      advance(7.2);
    },
  };

  // ---------------------------------------------------------------- the route
  const order = ['movers', 'skyHop', 'sweepers', 'lifts', 'riftTiles'];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  // The first stretch after the first puzzle should always be a gentle one.
  const gentle = order.findIndex((o) => o === 'movers' || o === 'skyHop');
  [order[0], order[gentle]] = [order[gentle], order[0]];
  const fourth: Mechanic = rnd() < 0.5 ? 'paths' : 'gate';
  const fifth: Mechanic = rnd() < 0.34 ? 'bridge' : fourth === 'paths' ? 'gate' : 'paths';
  let bend = rnd() < 0.5 ? 1 : -1;
  const turn = () => { a = bend * (0.18 + rnd() * 0.22); bend = -bend; };

  // Arrival terrace: learn to move, then to jump.
  box('terrace', 6, 0, 0, 6.6, 8, 4);
  L.start = { ...at(1.5, 0), a };
  checkpoint(1.5);
  tip(1, 0, 6, 'move');
  rails(-1.4, 10.8, 6.3);
  box('rail', -1.7, 0, 0.95, 6.3, 0.22, 0.95);
  decor('arch', 0.2, 0, 0, 1.2); decor('tree', 3, -5.6, 0, 0.85); decor('flowers', 5, -5, 0, 1.2); decor('bush', 1.6, 5, 0, 1.2);
  decor('flowers', 5.4, 5, 0, 1.2); decor('tree', 9.4, 5, 0, 0.9); decor('bush', 9.6, -5, 0, 1);
  decor('chevron', 8.6, 0); decor('chevron', 11.6, 0);
  node(1.5, 0); node(8, 0); node(13, 0);
  for (const f of [5, 7, 9]) gem(f, 0, 0);
  tip(11.5, 0, 4.5, 'jump');
  disc('island', 17.8, 0, 0.2, 2.2, 2.4); node(17.8, 0, 0.2); gem(17.8, 0, 0.2);
  disc('island', 22.8, 1.4, 0.9, 2.1, 2.6); node(22.8, 1.4, 0.9); gem(22.8, 1.4, 0.9); decor('bush', 23.8, 2.7, 0.9, 0.7);
  disc('island', 27.8, 0, 1.4, 2.2, 2.6); node(27.8, 0, 1.4); gem(27.8, 0, 1.4);
  advance(32.4, 1.4);
  L.plan.push('arrival');

  const mechanics: Mechanic[] = ['paths', ...(seed % 2 ? ['gate', 'bridge'] : ['bridge', 'gate']) as Mechanic[], fourth, fifth];
  const rounds = mechanics.map((m) => (m === 'gate' ? 2 : 1));
  mechanics.forEach((m, e) => {
    L.plan.push(m);
    encounters[m](e, rounds[e]);
    const s = order[e];
    if (e < 4) { turn(); L.plan.push(s); stretches[s](); advance(2.4, 0.2); }
  });
  // Final stretch: a last short climb to the portal, never two set-pieces in a row after the last question.
  turn();
  for (let i = 0; i < 4; i++) {
    disc('pillar', 3.9 + i * 4.3, i % 2 ? 1.1 : -1.1, 0.5 + i * 0.6, 1.8 * wide, 8);
    node(3.9 + i * 4.3, i % 2 ? 1.1 : -1.1, 0.5 + i * 0.6); gem(3.9 + i * 4.3, i % 2 ? 1.1 : -1.1, 0.5 + i * 0.6);
  }
  advance(19.6, 2.4);
  box('terrace', 9, 0, 0, 8, 9, 4.4);
  checkpoint(2.4);
  rails(0.6, 17, 7.7);
  box('step', 12.4, 0, 0.4, 4.2, 3, 0.4); box('step', 13, 0, 0.8, 3.4, 2.4, 0.4);
  L.portal = { ...at(13.4, 0, 0.8), a };
  decor('tree', 3, -6.4, 0, 1.2); decor('tree', 3, 6.4, 0, 1.2); decor('flowers', 7, -6.4, 0, 1.3); decor('flowers', 7, 6.4, 0, 1.3);
  decor('bush', 14, -6.2, 0, 1.3); decor('bush', 14, 6.2, 0, 1.3); decor('chevron', 6, 0);
  for (const r of [-2, 0, 2]) gem(5, r, 0);
  node(3, 0, 0, { dist: 9, high: 4.4 }); node(8, 0, 0, { dist: 9.6, high: 4.4 }); node(13.2, 0, 0.8, { dist: 9.6, high: 4.4 });
  L.plan.push('finale');
  return L;
}
