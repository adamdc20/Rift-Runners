/**
 * A test-only player that walks the route using the same controls as a child.
 * Used by unit tests (thousands of simulated seconds) and by the browser test build. Never in the release bundle.
 */
import type { World, Intent } from './world';

export class Bot {
  target = 0;
  private stuck = 0;
  private last = '';
  private prevJump = false;
  constructor(private w: World, private early = 0.6) { this.resync(); }

  resync(): void { this.target = this.w.nodeIndex; }

  /** World-space intent for this step. `goal` overrides the route (used to walk to an answer). */
  think(goal?: { x: number; z: number }): Intent {
    const w = this.w, p = w.player, L = w.level;
    const out: Intent = { x: 0, z: 0, jumpPressed: false, jumpHeld: false };
    goal ??= this.lane();
    if (p.rescue > 0) { this.target = Math.max(0, w.nodeIndex - 1); return out; }
    let n = L.nodes[Math.min(this.target, L.nodes.length - 1)];
    if (!goal) {
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      const near = n.wait !== undefined ? w.groundAt(p.x, p.z, p.y + 0.3)?.id === n.wait && p.grounded && d < 4 : d < (this.early > 0.9 ? 1.3 : 0.9) && Math.abs(n.y - p.y) < 1.2 && p.grounded;
      if (near && this.target < L.nodes.length - 1) { this.target++; n = L.nodes[this.target]; }
      // Springs throw us past a node; pick up the route from wherever we land.
      for (let i = this.target + 1; i <= Math.min(this.target + 2, L.nodes.length - 1) && p.grounded; i++) {
        const q = L.nodes[i];
        if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5 && Math.abs(q.y - p.y) < 0.8) { this.target = i; n = q; }
      }
    }
    let tx = goal?.x ?? n.x, tz = goal?.z ?? n.z;
    const under = p.grounded ? L.solids[p.ground] : undefined;
    if (!goal && n.wait !== undefined) {
      const m = L.solids[n.wait];
      tx = m.x; tz = m.z;
      const gap = Math.hypot(m.x - p.x, m.z - p.z) - m.hx;
      const reach = this.early > 0.9 ? 5 : 4.2;
      const ready = m.move
        ? gap < reach && m.y - p.y < 1.4 && m.y - p.y > -1.6
        : m.blink ? m.on && m.show > 0.95 && gap < reach : true;
      if (p.grounded && !ready && under?.id !== n.wait) {
        // Wait close to the edge without walking off.
        const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1;
        const back = this.early > 0.9 ? 2 : 0.9; // slow reactions: wait further from the edge
        const edge = !w.groundAt(p.x + (dx / l) * back, p.z + (dz / l) * back, p.y + 0.4, 0);
        if (edge) return out;
      }
    }
    if (!goal && n.ride && under?.move) {
      const gap = Math.hypot(tx - p.x, tz - p.z), up = n.y - p.y;
      if (gap > 7.6 || up > 1.5) return out;
    }
    const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz);
    if (l > 0.25) { const k = Math.min(1, l / 1.2); out.x = (dx / l) * k; out.z = (dz / l) * k; }
    if (p.grounded && l > 0.6) {
      const ux = dx / l, uz = dz / l;
      const ahead = w.groundAt(p.x + ux * this.early, p.z + uz * this.early, p.y + 0.5, 0.05);
      const wall = this.blocked(ux, uz);
      if (!ahead || p.y - ahead.y > 1.2 || wall) out.jumpPressed = true;
      for (const s of L.sweepers) {
        if (Math.abs(p.y - s.y) > 0.4) continue;
        const ax = Math.cos(s.angle + s.speed * 0.22), az = Math.sin(s.angle + s.speed * 0.22);
        const ex = p.x - s.x, ez = p.z - s.z;
        if (Math.abs(ex * ax + ez * az) < s.len + 0.3 && Math.abs(-ex * az + ez * ax) < 0.9) out.jumpPressed = true;
      }
    }
    out.jumpHeld = !p.grounded && (n.glide === true || l > 2.2 || p.vy > 0);
    if (this.prevJump && out.jumpPressed) out.jumpPressed = false; // must release between presses
    this.prevJump = out.jumpPressed;
    // Shake loose if nothing has changed for a while.
    const key = `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
    this.stuck = key === this.last ? this.stuck + 1 : 0; this.last = key;
    if (this.stuck > 900) { out.jumpPressed = true; this.stuck = 0; }
    return out;
  }

  /** After Number Paths is solved: the answer platform, then its raised stones. */
  private lane(): { x: number; z: number } | undefined {
    const w = this.w, p = w.player, S = w.level.solids;
    const s = w.level.stations.find((q) => q.mechanic === 'paths' && w.states[q.id].phase === 'solved');
    if (!s) return undefined;
    const opt = s.pathIds.findIndex((l) => S[l[0]].on);
    if (opt < 0) return undefined;
    const pts = [s.answerIds[opt], ...s.pathIds[opt]].map((i) => S[i]);
    if (p.y < s.y - 2) return S.filter((q) => q.look === 'spring' && Math.abs(q.y - p.y) < 2).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    for (let i = pts.length - 1; i >= 0; i--) {
      if (Math.hypot(pts[i].x - p.x, pts[i].z - p.z) < (p.grounded ? pts[i].hx + 0.2 : 0)) { this.at = i; break; }
      if (p.grounded && Math.hypot(s.x - p.x, s.z - p.z) < 9) this.at = -1;
    }
    if (this.at >= 3) { this.resync(); return undefined; }
    return pts[this.at + 1];
  }
  private at = -1;

  private blocked(ux: number, uz: number): boolean {
    const w = this.w, p = w.player;
    const g = w.groundAt(p.x + ux * 0.8, p.z + uz * 0.8, p.y + 2, 0.1);
    return !!g && g.y - p.y > 0.5 && g.y - p.y < 2;
  }
}
