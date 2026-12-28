// Who walks where, and when. A walk is a track: a place on the floor for every twentieth of a second. A cat gets a new
// track only if it stays clear of the furniture and, at every moment, of the tracks all other cats already have. So
// two cats can never meet: whoever cannot go yet keeps the track it has, or its place, and asks again a moment later.
// The search is A* over the floor and time. It is led by the true walking distance, so it hardly looks sideways.
export const TICK = 0.05;
const CELL = 0.25, PAD = 0.34, PACE = 2.5, SPAN = 720, KEEP = 0.03;
const MOVES = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];      // a cell takes two ticks, a slant three: PACE
export const WALKING = 0.54, SITTING = 0.36;      // how much room a cat needs around its middle, for size 1

const APART = (WALKING + SITTING) * 1.24 + 2 * KEEP + CELL * Math.SQRT1_2;      // 1.24: a lead, the largest cat

// a place that is kept: a track with one entry
export const parked = p => ({ from: 0, x: [p.x], z: [p.z], goal: p });
export const over = (track, t) => t >= track.from + (track.x.length - 1) * TICK - 1e-6;
export function where(track, t, out = {}) {
  const n = track.x.length - 1, q = Math.min(n, Math.max(0, (t - track.from) / TICK)), i = Math.min(n, Math.floor(q)), j = Math.min(n, i + 1), f = q - i;
  out.x = track.x[i] + (track.x[j] - track.x[i]) * f; out.z = track.z[i] + (track.z[j] - track.z[i]) * f;
  return out;
}

export class Floor {
  // room: the part where the middle of a cat may be. rects: what stands on it
  set(room, rects) {
    this.room = room; this.rects = rects;
    this.w = Math.ceil((room.x1 - room.x0) / CELL); this.h = Math.ceil((room.z1 - room.z0) / CELL);
    const n = this.w * this.h;
    this.blocked = new Uint8Array(n); this.far = new Int32Array(n); this.seen = new Uint32Array(n * (SPAN / 8)); this.run = 0;
    for (let k = 0; k < n; k++) if (this.solid(this.x(k), this.z(k))) this.blocked[k] = 1;
  }
  x(k) { return this.room.x0 + (k % this.w + 0.5) * CELL; }
  z(k) { return this.room.z0 + (Math.floor(k / this.w) + 0.5) * CELL; }
  solid(x, z, pad = PAD) {
    if (x < this.room.x0 || x > this.room.x1 || z < this.room.z0 || z > this.room.z1) return true;
    for (const r of this.rects) if (x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad) return true;
    return false;
  }
  cell(p) {      // the free cell nearest to a point
    const i = Math.min(this.w - 1, Math.max(0, Math.floor((p.x - this.room.x0) / CELL))), j = Math.min(this.h - 1, Math.max(0, Math.floor((p.z - this.room.z0) / CELL)));
    let best = -1, d = 1e9;
    for (let b = Math.max(0, j - 10); b <= Math.min(this.h - 1, j + 10); b++) for (let a = Math.max(0, i - 7); a <= Math.min(this.w - 1, i + 7); a++) {
      const k = b * this.w + a, e = this.blocked[k] ? 1e9 : (this.x(k) - p.x) ** 2 + (this.z(k) - p.z) ** 2;
      if (e < d) { d = e; best = k; }
    }
    return best;
  }
  each(k, visit) {      // the free cells next to one; a slant may not cut a corner
    const x = k % this.w, z = Math.floor(k / this.w);
    for (const [dx, dz, ticks] of MOVES) {
      const a = x + dx, c = z + dz, n = c * this.w + a;
      if (a < 0 || c < 0 || a >= this.w || c >= this.h || this.blocked[n] || (dx && dz && (this.blocked[z * this.w + a] || this.blocked[c * this.w + x]))) continue;
      visit(n, ticks);
    }
  }
  measure(goal, taken) {      // ticks from every cell to the goal, round those who sit: through one it counts as a long detour
    const { far } = this, rings = [[goal]];
    far.fill(1e6); far[goal] = 0;
    for (let g = 0; g < rings.length; g++) for (const k of rings[g] ?? []) if (far[k] === g) this.each(k, (n, ticks) => { const at = g + ticks + taken[n] * 200; if (at < far[n]) { far[n] = at; (rings[at] ??= []).push(n); } });
  }

  // from, to: points. now: the time. others: [{ track, size }]. size: of this cat. delay: ticks it stays where it is
  // first. leaves: it is gone once it is there, so the place need not stay free.
  // Gives a track, or null when there is no way just now.
  plan(from, to, { now, others, size = 1, delay = 0, leaves = false }) {
    const start = this.cell(from), goal = this.cell(to), me = WALKING * size + KEEP, still = SITTING * size + KEEP;
    if (start < 0 || goal < 0) return null;
    // where everybody else is at each tick from now
    let last = 0;
    const them = others.map(({ track, size: s }) => {
      const ends = Math.max(0, Math.ceil((track.from + (track.x.length - 1) * TICK - now) / TICK)), n = track.leaves ? ends : ends + 1, x = new Float32Array(Math.max(1, n)), z = new Float32Array(Math.max(1, n)), p = {};
      for (let i = 0; i < n; i++) { where(track, now + i * TICK, p); x[i] = p.x; z[i] = p.z; }
      last = Math.max(last, n);
      return { x, z, n, ends, up: Math.round((track.up ?? 0) / TICK + (track.from - now) / TICK), leaves: track.leaves, walk: WALKING * s, sit: SITTING * s, near: null };
    });
    const moving = them.filter(o => o.ends > 0 || o.leaves), sitting = them.filter(o => !moving.includes(o)), taken = new Uint8Array(this.w * this.h);
    for (const o of sitting) {      // those who sit still are marked on the floor once, so that the search need not ask for them at every tick
      const r = me + o.sit, n = Math.ceil(r / CELL), i = Math.floor((o.x[0] - this.room.x0) / CELL), j = Math.floor((o.z[0] - this.room.z0) / CELL);
      for (let b = j - n; b <= j + n; b++) for (let a = i - n; a <= i + n; a++) { const k = b * this.w + a; if (a >= 0 && b >= 0 && a < this.w && b < this.h && (this.x(k) - o.x[0]) ** 2 + (this.z(k) - o.z[0]) ** 2 < r * r) taken[k] = 1; }
    }
    const free = (x, z, tick, mine, who = them) => {
      for (const o of who) {
        if (o.leaves && tick >= o.n) continue;
        const i = tick < o.n ? tick : o.n - 1, r = mine + (tick < o.ends && tick >= o.up ? o.walk : o.sit), a = x - o.x[i], b = z - o.z[i], d = a * a + b * b;
        if (d >= r * r) continue;
        // a cat that sat next to another needs more room as soon as it gets up: at first it may only move apart
        o.near ??= (from.x - o.x[0]) ** 2 + (from.z - o.z[0]) ** 2;
        if (tick > 12 || d < o.near - 1e-3 || o.near < (still + o.sit) ** 2 - 1e-2) return false;
      }
      return true;
    };
    const stays = tick => { for (let t = tick; t <= Math.max(tick, last); t++) if (!free(to.x, to.z, t, still)) return false; return true; };
    if (!leaves && !free(to.x, to.z, 1e6, still)) return null;      // somebody sits there and is not about to go
    for (let t = 0; t <= delay; t++) if (!free(from.x, from.z, t, delay ? me : still)) return null;
    this.measure(goal, taken);
    if (this.far[start] >= 1e6) return null;

    const cells = [start], ticks = [delay], came = [-1], rests = [1], open = [], run = ++this.run, X = k => this.x(k), Z = k => this.z(k);
    let f = delay + this.far[start], end = -1, looked = 0;
    open[f] = [0];
    for (; f < open.length && end < 0 && looked < 3000; f++) while (open[f]?.length) {
      const s = open[f].pop(), k = cells[s], t = ticks[s], mark = k * (SPAN / 8) + (t >> 3);
      if (this.seen[mark] === run) continue;
      this.seen[mark] = run; looked++;
      if (k === goal && (leaves || stays(t + 2))) { end = s; break; }
      // until its first step it still sits, and needs no more room than that
      const go = (n, by) => {
        const rest = +(n === k && rests[s]);
        if (t + by >= SPAN - 8 || this.seen[n * (SPAN / 8) + (t + by >> 3)] === run) return;
        const who = rest || t < 12 || taken[n] !== taken[k] ? them : moving;
        if (who === moving && taken[n]) return;
        for (let i = 1; i <= by; i++) if (!free(X(k) + (X(n) - X(k)) * i / by, Z(k) + (Z(n) - Z(k)) * i / by, t + i, rest ? still : me, who)) return;
        rests.push(rest); (open[t + by + this.far[n]] ??= []).push(cells.push(n) - 1); ticks.push(t + by); came.push(s);
      };
      go(k, 2); this.each(k, go);      // stand for a moment, or take a step
    }
    this.looked = looked;
    if (end < 0) return null;

    // one point for each tick, then the corners are rounded off as far as that stays clear
    const x = [], z = [];
    for (let s = end, b = end; s >= 0; b = s, s = came[s]) { const n = ticks[b] - ticks[s]; for (let i = n; i > 0; i--) { x[ticks[s] + i] = X(cells[s]) + (X(cells[b]) - X(cells[s])) * i / n; z[ticks[s] + i] = Z(cells[s]) + (Z(cells[b]) - Z(cells[s])) * i / n; } }
    for (let s = end; s >= 0; s = came[s]) if (rests[s]) { delay = ticks[s]; break; }
    for (let i = 0; i <= delay; i++) { x[i] = from.x; z[i] = from.z; }
    const n = x.length; x.push((x[n - 1] + to.x) / 2, to.x); z.push((z[n - 1] + to.z) / 2, to.z);
    for (const by of [24, 12, 6, 3, 1, 8, 4, 2, 1]) for (let i = delay + 1; i < x.length - 1; i++) {
      const s = Math.min(by, i - delay, x.length - 1 - i), a = (x[i - s] + x[i + s]) / 2, b = (z[i - s] + z[i + s]) / 2, step = PACE * 1.5 * TICK;
      if (Math.hypot(a - x[i - 1], b - z[i - 1]) > step || Math.hypot(a - x[i + 1], b - z[i + 1]) > step) continue;      // round, not faster
      if (!this.solid(a, b, PAD - 0.02) && free(a, b, i, me)) { x[i] = a; z[i] = b; }
    }
    return { from: now, x, z, goal: to, leaves, up: delay * TICK };      // up: seconds until its first step
  }
  // does a track run through something that was put there later?
  crosses(track, t) {
    for (let i = Math.max(0, Math.floor((t - track.from) / TICK)); i < track.x.length - 1; i++) if (this.solid(track.x[i], track.z[i], PAD - 0.1)) return true;
    return false;
  }
  // a free place near by where nobody wants to go: for two that want to change places. So far from every such place that another
  // can still walk up to it: the room a large cat needs beside one that sits, and half a cell's slant, as walks end in a cell
  aside(p, taken) {
    let best = null, d = 1e9;
    for (let k = 0; k < this.blocked.length; k++) if (!this.blocked[k]) {
      const x = this.x(k), z = this.z(k), e = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (e < d && e > 0.5 && !taken.some(q => Math.hypot(q.x - x, q.z - z) < APART)) { d = e; best = { x, z }; }
    }
    return best;
  }
}
