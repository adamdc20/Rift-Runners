/**
 * The game simulation: fixed-step movement, platforms, checkpoints and puzzle state.
 * Knows nothing about drawing, HTML or maths content; the mission layer tells it what was right or wrong.
 */
import { buildLevel, RETRY_DROP, type Level, type Node, type Solid, type Station } from './level';
import { clamp } from './rng';

export const STEP = 1 / 60;
const SPEED = 6.6;
const GRAVITY = 27;
const JUMP_V = 10.6; // about 2.1 m high
const GLIDE_FALL = 3;
const RADIUS = 0.38;
const HEIGHT = 1.55;
const FOOT = 0.26;

export interface Intent {
  /** World-space direction, length 0..1. */
  x: number; z: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
}

export interface Player {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number;
  grounded: boolean;
  ground: number;
  gliding: boolean;
  /** Seconds left of a spring launch; steering is limited. */
  launch: number;
  coyote: number; buffer: number;
  airTime: number;
  /** Seconds left of being carried back to a checkpoint in a bubble. */
  rescue: number;
  bumped: number;
}

export type GameEvent =
  | { type: 'jump' | 'glide' | 'spring' | 'bump' | 'fall' | 'rescued' | 'portal' }
  | { type: 'land'; speed: number }
  | { type: 'crystal'; id: number }
  | { type: 'checkpoint'; id: number }
  | { type: 'passed'; station: number };

export interface StationState {
  phase: 'waiting' | 'open' | 'solved' | 'passed';
  round: number;
  /** Options already tried and found wrong this question. */
  tried: boolean[];
  detour: boolean;
}

export interface WorldOptions { assist: boolean; autoJump: boolean }
export interface Resume { checkpoint: number; resolved: boolean[]; crystals: number[] }

export class World {
  readonly level: Level;
  readonly player: Player;
  readonly states: StationState[];
  readonly got = new Set<number>();
  readonly events: GameEvent[] = [];
  time = 0;
  checkpoint = 0;
  finished = false;
  autoJump: boolean;
  /** Index of the nearest route node, advanced as the player progresses. */
  nodeIndex = 0;

  constructor(seed: number, opt: WorldOptions, resume?: Resume) {
    this.level = buildLevel(seed, opt);
    this.autoJump = opt.autoJump;
    this.states = this.level.stations.map(() => ({ phase: 'waiting', round: 0, tried: [false, false, false], detour: false }));
    this.player = {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true, ground: 0, gliding: false,
      launch: 0, coyote: 0, buffer: 0, airTime: 0, rescue: 0, bumped: 0,
    };
    if (resume) {
      this.checkpoint = clamp(Math.floor(resume.checkpoint) || 0, 0, this.level.checkpoints.length - 1);
      resume.crystals.forEach((c) => { if (c < this.level.crystals.length) this.got.add(c); });
      this.level.stations.forEach((s) => { if (resume.resolved[s.encounter]) this.openWay(s, 1, true); });
      // Never resume beyond a puzzle that has not been solved.
      for (const s of this.level.stations) {
        if (!resume.resolved[s.encounter] && this.checkpoint >= s.exitCheckpoint) { this.checkpoint = s.exitCheckpoint - 1; break; }
      }
    }
    this.place();
  }

  /** Put the player at the current checkpoint, facing the route. */
  place(): void {
    const c = this.level.checkpoints[this.checkpoint];
    const p = this.player;
    Object.assign(p, { x: c.x, y: c.y + 0.02, z: c.z, vx: 0, vy: 0, vz: 0, yaw: c.a, grounded: true, gliding: false, launch: 0, rescue: 0, airTime: 0 });
    let best = 0, bd = Infinity;
    this.level.nodes.forEach((n, i) => { const d = Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - p.y); if (d < bd) { bd = d; best = i; } });
    this.nodeIndex = best;
  }

  // ------------------------------------------------------------------ puzzles
  /** The station whose question the player is standing at, if any. */
  activeStation(): Station | null {
    const p = this.player;
    for (const s of this.level.stations) {
      const st = this.states[s.id];
      if (st.phase === 'solved' || st.phase === 'passed') continue;
      const inside = Math.hypot(p.x - s.zone.x, p.z - s.zone.z) < s.zone.r && Math.abs(p.y - s.y) < RETRY_DROP + 3;
      // A new question waits until the explorer is safely standing at the puzzle.
      if (st.phase === 'waiting' && (!p.grounded || Math.abs(p.y - s.y) > 1 || (p.x - s.x) * Math.sin(s.a) - (p.z - s.z) * Math.cos(s.a) < 0.4)) continue;
      if (inside) return s;
    }
    return null;
  }

  /** Which answer (or console = 0) the player can act on now, or -1. */
  reachable(s: Station): number {
    const p = this.player, st = this.states[s.id];
    if (!p.grounded || st.phase !== 'open') return -1;
    let best = -1, bd = Infinity;
    s.spots.forEach((o, i) => {
      if (s.mechanic !== 'bridge' && st.tried[i]) return;
      const d = Math.hypot(p.x - o.x, p.z - o.z);
      if (d < o.r && Math.abs(p.y - o.y) < 1.3 && d < bd) { bd = d; best = i; }
    });
    return best;
  }

  /** A gateway that is still shut, with no long way round opened yet. */
  sealed(s: Station): boolean { const st = this.states[s.id]; return s.gateId >= 0 && !st.detour && (st.phase === 'waiting' || st.phase === 'open'); }

  openQuestion(id: number): void { const st = this.states[id]; if (st.phase === 'waiting') st.phase = 'open'; }

  wrong(id: number, option: number): void {
    const s = this.level.stations[id], st = this.states[id];
    if (option >= 0 && option < 3) st.tried[option] = true;
    if (s.mechanic === 'paths' && s.answerIds[option] !== undefined) this.level.solids[s.answerIds[option]].sinkTo = RETRY_DROP;
  }

  /** Fresh question at the same place (after coaching, or for the next round). */
  freshQuestion(id: number, nextRound: boolean): void {
    const s = this.level.stations[id], st = this.states[id];
    st.tried = [false, false, false];
    if (nextRound) st.round++;
    for (const a of s.answerIds) this.level.solids[a].sinkTo = 0;
  }

  openDetour(id: number): void {
    const s = this.level.stations[id];
    if (!s.detourIds.length) return;
    this.states[id].detour = true;
    for (const d of s.detourIds) this.level.solids[d].on = true;
  }

  solve(id: number, option: number): void { this.openWay(this.level.stations[id], option, false); }

  private openWay(s: Station, option: number, instant: boolean): void {
    this.states[s.id].phase = instant ? 'passed' : 'solved';
    const S = this.level.solids;
    if (s.mechanic === 'paths') {
      for (const a of s.answerIds) S[a].sinkTo = 0;
      for (const p of s.pathIds[clamp(option, 0, 2)]) { S[p].on = true; if (instant) S[p].show = 1; }
    } else if (s.mechanic === 'gate') {
      S[s.gateId].on = false;
      if (instant) S[s.gateId].show = 0;
    } else {
      S[s.bridgeId].on = true;
      if (instant) S[s.bridgeId].show = 1;
    }
  }

  // ------------------------------------------------------------------ stepping
  step(input: Intent): void {
    const dt = STEP;
    this.time += dt;
    this.moveSolids(dt);
    const p = this.player;
    if (this.finished) { p.vx = p.vz = 0; this.vertical(dt); return; }
    if (p.rescue > 0) { this.stepRescue(dt); return; }

    // Ride moving platforms.
    const G = p.grounded ? this.level.solids[p.ground] : undefined;
    if (G) { p.x += G.vx * dt; p.z += G.vz * dt; p.y += G.vy * dt; }

    const mag = Math.min(1, Math.hypot(input.x, input.z));
    p.buffer = input.jumpPressed ? 0.2 : Math.max(0, p.buffer - dt);
    p.coyote = p.grounded ? 0.2 : Math.max(0, p.coyote - dt);
    p.launch = Math.max(0, p.launch - dt);
    p.bumped = Math.max(0, p.bumped - dt);

    if (p.launch <= 0) {
      const k = p.bumped > 0 ? 4 : p.grounded ? 13 : 6.5;
      const blend = 1 - Math.exp(-k * dt);
      p.vx += (input.x * SPEED - p.vx) * blend;
      p.vz += (input.z * SPEED - p.vz) * blend;
    }
    if (mag > 0.08) {
      const want = Math.atan2(input.x, -input.z);
      let d = want - p.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.yaw += d * (1 - Math.exp(-14 * dt));
    }

    if (this.autoJump && p.grounded && mag > 0.35 && this.shouldAutoJump(input.x / mag, input.z / mag)) p.buffer = 0.1;
    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = JUMP_V; p.grounded = false; p.coyote = 0; p.buffer = 0; p.airTime = 0;
      this.events.push({ type: 'jump' });
    }

    this.horizontal(dt);
    const wantGlide = input.jumpHeld || (this.autoJump && mag > 0.35 && p.airTime > 0.45);
    const glide = !p.grounded && p.vy < 0 && p.launch <= 0 && wantGlide;
    if (glide && !p.gliding) this.events.push({ type: 'glide' });
    p.gliding = glide;
    this.vertical(dt);
    this.sweep();
    this.pickups();
    this.progress();
  }

  private moveSolids(dt: number): void {
    const ease = 1 - Math.exp(-5 * dt);
    for (const s of this.level.solids) {
      if (s.move) {
        const m = s.move, w = (this.time / m.period + m.phase / 4) * Math.PI * 2, k = clamp(Math.sin(w) * 1.45, -1, 1); // rests at each end so it can be judged
        const nx = s.bx + m.x * k, ny = s.by + m.y * k, nz = s.bz + m.z * k;
        s.vx = (nx - s.x) / dt; s.vy = (ny - s.y) / dt; s.vz = (nz - s.z) / dt;
        s.x = nx; s.y = ny; s.z = nz;
      } else if (s.look === 'answer') {
        const d = clamp(s.sinkTo - s.sink, -3.4 * dt, 2.1 * dt);
        s.sink += d; s.vy = -d / dt; s.y = s.by - s.sink;
      }
      if (s.blink) {
        const t = (((this.time / s.blink.period + s.blink.offset) % 1) + 1) % 1;
        const held = this.player.grounded && this.player.ground === s.id; // never vanishes underfoot
        s.on = held || t < s.blink.on;
        // Fade in on arrival and shrink as a warning before leaving.
        s.show = s.blink.on >= 1 || held ? 1 : s.on ? Math.min(1, t * 9, (s.blink.on - t) * 5 + 0.25) : 0;
      } else {
        s.show += ((s.on ? 1 : 0) - s.show) * ease;
      }
    }
  }

  private local(s: Solid, x: number, z: number): [number, number] {
    const dx = x - s.x, dz = z - s.z, c = Math.cos(s.a), n = Math.sin(s.a);
    return [dx * c + dz * n, dx * n - dz * c]; // right, forward
  }
  private over(s: Solid, x: number, z: number, pad: number): boolean {
    if (s.shape === 'disc') return (x - s.x) ** 2 + (z - s.z) ** 2 < (s.hx + pad) ** 2;
    const [r, f] = this.local(s, x, z);
    return Math.abs(r) < s.hx + pad && Math.abs(f) < s.hz + pad;
  }
  /** Highest surface under a point no higher than `top`. */
  groundAt(x: number, z: number, top: number, pad = FOOT): Solid | null {
    let best: Solid | null = null;
    for (const s of this.level.solids) if (s.on && s.y <= top && (!best || s.y > best.y) && this.over(s, x, z, pad)) best = s;
    return best;
  }

  private horizontal(dt: number): void {
    const p = this.player;
    const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
    p.x = nx; p.z = nz;
    // An unsolved gateway is sealed all the way across, so nobody can glide round the wall and miss the puzzle.
    for (const s of this.level.stations) {
      if (!this.sealed(s)) continue;
      const g = this.level.solids[s.gateId], dx = Math.sin(s.a), dz = -Math.cos(s.a), f = (p.x - g.x) * dx + (p.z - g.z) * dz + 0.7;
      if (f > 0 && f < 1.2 && Math.abs((p.x - g.x) * dz - (p.z - g.z) * dx) < 24) { p.x -= f * dx; p.z -= f * dz; }
    }
    const lift = p.grounded ? 0.5 : p.vy <= 0 ? 1 : 0.3; // step up / ledge help
    for (const s of this.level.solids) {
      if (!s.on || s.y - p.y < 0.02 || s.y - s.h > p.y + HEIGHT || !this.over(s, p.x, p.z, RADIUS)) continue;
      const climb = s.y - p.y;
      if (climb <= lift && !['rail', 'wall', 'gate'].includes(s.look)) {
        if (this.over(s, p.x, p.z, FOOT)) { p.y = s.y; if (p.vy < 0) { p.vy = 0; } }
        continue;
      }
      if (s.shape === 'disc') {
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1e-6, push = s.hx + RADIUS;
        p.x = s.x + (dx / d) * push; p.z = s.z + (dz / d) * push;
      } else {
        const [r, f] = this.local(s, p.x, p.z);
        const pr = s.hx + RADIUS - Math.abs(r), pf = s.hz + RADIUS - Math.abs(f);
        const c = Math.cos(s.a), n = Math.sin(s.a);
        if (pr < pf) { const k = pr * Math.sign(r || 1); p.x += c * k; p.z += n * k; }
        else { const k = pf * Math.sign(f || 1); p.x += n * k; p.z -= c * k; }
      }
    }
  }

  private vertical(dt: number): void {
    const p = this.player;
    const was = p.y, wasGrounded = p.grounded;
    if (!p.grounded) {
      p.vy -= GRAVITY * dt;
      if (p.gliding) p.vy = Math.max(p.vy, -GLIDE_FALL);
      p.vy = Math.max(p.vy, -24);
      p.y += p.vy * dt;
      p.airTime += dt;
    }
    if (p.vy <= 0) {
      const g = this.groundAt(p.x, p.z, was + (wasGrounded ? 0.5 : 0.12));
      const reach = wasGrounded ? 0.32 : 0;
      if (g && p.y <= g.y + reach) {
        if (!wasGrounded) {
          this.events.push({ type: 'land', speed: -p.vy });
          p.launch = 0;
        }
        p.y = g.y; p.vy = 0; p.grounded = true; p.gliding = false; p.airTime = 0; p.ground = g.id;
        if (g.spring) this.launch(g);
        return;
      }
    }
    if (wasGrounded) { p.vy = 0; p.airTime = 0; }
    p.grounded = false;
  }

  /** Spring pads aim for a fixed landing point, so they always work. */
  private launch(g: Solid): void {
    const p = this.player, t = g.spring!;
    const top = Math.max(t.y, p.y) + t.apex;
    const vy = Math.sqrt(2 * GRAVITY * (top - p.y));
    const T = vy / GRAVITY + Math.sqrt((2 * (top - t.y)) / GRAVITY);
    p.vy = vy; p.vx = (t.x - p.x) / T; p.vz = (t.z - p.z) / T;
    p.launch = T + 0.1; p.grounded = false; p.coyote = 0; p.airTime = 0;
    p.yaw = Math.atan2(p.vx, -p.vz);
    this.events.push({ type: 'spring' });
  }

  private sweep(): void {
    const p = this.player;
    for (const s of this.level.sweepers) {
      s.angle = s.phase + this.time * s.speed;
      if (p.y > s.y + 0.55 || p.y < s.y - 0.5 || p.bumped > 0.35) continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      const ax = Math.cos(s.angle), az = Math.sin(s.angle);
      const along = dx * ax + dz * az, side = -dx * az + dz * ax;
      if (Math.abs(along) < s.len && Math.abs(side) < 0.5) {
        const dir = Math.sign(s.speed) * Math.sign(along || 1);
        p.vx = -az * dir * 5 ; p.vz = ax * dir * 5;
        p.vy = 5.2; p.grounded = false; p.coyote = 0; p.bumped = 0.6;
        this.events.push({ type: 'bump' });
      }
    }
  }

  private pickups(): void {
    const p = this.player;
    for (const c of this.level.crystals) {
      if (this.got.has(c.id)) continue;
      if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 1.3 && Math.abs(c.y - p.y - 0.8) < 1.5) {
        this.got.add(c.id);
        this.events.push({ type: 'crystal', id: c.id });
      }
    }
  }

  private progress(): void {
    const p = this.player, L = this.level;
    if (p.grounded) {
      for (const c of L.checkpoints) {
        if (c.id > this.checkpoint && Math.abs(c.y - p.y) < 1 && Math.hypot(c.x - p.x, c.z - p.z) < 4.2) {
          this.checkpoint = c.id;
          for (const s of L.stations) {
            if (s.exitCheckpoint <= c.id && this.states[s.id].phase !== 'passed') {
              const solved = this.states[s.id].phase === 'solved';
              this.states[s.id].phase = 'passed';
              if (!solved) this.events.push({ type: 'passed', station: s.id });
            }
          }
          this.events.push({ type: 'checkpoint', id: c.id });
        }
      }
      if (Math.hypot(L.portal.x - p.x, L.portal.z - p.z) < 1.7 && Math.abs(p.y - L.portal.y) < 1.4 && this.states.every((s) => s.phase === 'passed')) {
        this.finished = true;
        this.events.push({ type: 'portal' });
      }
    }
    // Route tracking for the camera.
    for (let i = Math.max(0, this.nodeIndex - 2); i <= Math.min(L.nodes.length - 1, this.nodeIndex + 3); i++) {
      if (this.nodeCost(L.nodes[i]) < this.nodeCost(L.nodes[this.nodeIndex]) - 0.2) this.nodeIndex = i;
    }
    const c = L.checkpoints[this.checkpoint];
    const floor = Math.min(c.y, L.nodes[this.nodeIndex].y) - 11;
    // Nothing below to land on: rescue early instead of making the child wait out a long fall.
    const hopeless = !p.grounded && p.y < floor + 5.5 && !this.level.solids.some((s) => s.on && s.y < p.y && s.y > p.y - 9 && this.over(s, p.x, p.z, 1.5));
    if (p.y < floor || hopeless) {
      p.rescue = 0.9; p.gliding = false; p.launch = 0;
      this.events.push({ type: 'fall' });
    }
  }
  private nodeCost(n: Node): number { const p = this.player; return Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - p.y) * 0.3; }

  private stepRescue(dt: number): void {
    const p = this.player;
    p.rescue -= dt;
    p.vx = p.vz = 0; p.vy = Math.max(-3, p.vy * 0.9);
    p.y += p.vy * dt;
    if (p.rescue <= 0) { this.place(); this.events.push({ type: 'rescued' }); }
  }

  /** Jump for the player at an edge or against a low step (assist option). */
  private shouldAutoJump(dx: number, dz: number): boolean {
    const p = this.player;
    const here = this.level.solids[p.ground];
    if (here?.spring) return false;
    const ahead = this.groundAt(p.x + dx * 0.55, p.z + dz * 0.55, p.y + 0.5, 0.05);
    if (!ahead || p.y - ahead.y > 1.2) return true;
    for (const s of this.level.solids) {
      if (!s.on || s.look === 'rail' || s.look === 'wall' || s.look === 'gate' || s.look === 'console' || s.look === 'pedestal') continue;
      const climb = s.y - p.y;
      if (climb > 0.5 && climb < 1.9 && s.y - s.h < p.y + HEIGHT && this.over(s, p.x + dx * 0.7, p.z + dz * 0.7, RADIUS)) return true;
    }
    return false;
  }
}
