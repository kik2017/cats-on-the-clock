// Keeps the room in step with the arrangement from model.js: who has which desk, who walks where.
import * as THREE from 'three';
import { Cat } from './cat.js';
import { Desk, TOP, SEAT, SEAT_Z, STAND_Z, scrollCode } from './desk.js';
import { Room, WIDE, DOOR, SIGN, MACHINES, RATTLE, pantryOf } from './room.js';
import { bundles } from './model.js';
import { Floor, parked, over, where, TICK } from './nav.js';
import { part, mesh, merge, box, rod, hash, scrap, bubble, TALKS, GLAD, treatMesh } from './shapes.js';
import { lookOf, LINE, GINGER, COATS, TREATS } from './theme.js';

const COL = [1.36, 3.22], ROWS = [0.32, 2.72];
// eight desk places in a team: first one row in front of the lead, so that nobody sits hidden behind another
const PLACES = [[-COL[0], 0], [COL[0], 0], [-COL[1], 0], [COL[1], 0], [COL[0], 1], [-COL[0], 1], [COL[1], 1], [-COL[1], 1]]
  .map(([x, r]) => ({ x, z: ROWS[r], yaw: x < 0 ? 0.24 : -0.24 }));
const LEAD = { x: 0, z: -2.0, yaw: 0 };
const HOP = 0.5;      // seconds from the chair to the floor
const ink = new THREE.MeshBasicMaterial({ color: LINE, transparent: true, opacity: 0.62, depthWrite: false });
// a rug is as large as its team needs, with a margin
function rugFor(team) {
  const p = [...team.places.values()].filter(q => q !== LEAD), M = 0.34;
  return { x0: Math.min(-1.1, ...p.map(q => q.x - 0.72)) - M, x1: Math.max(1.1, ...p.map(q => q.x + 0.72)) + M, z0: LEAD.z - 1.15, z1: Math.max(LEAD.z + 0.9, ...p.map(q => q.z + 0.80)) + M };
}

// how far each layer of a rug reaches over its size, sideways and in depth: the edge, the rug, then the trim and the rug inside it.
// No two end in the same place: of two colours in one plane nobody can say which is seen
const EDGES = [[[0.11, 0.11], [0, 0]], [[0.11, 0.11], [0, 0], [-0.13, -0.13], [-0.2, -0.2]], [[0.11, 0.11], [0, 0], [-0.12, 0.002], [-0.3, 0.004]]];
const STRETCH = 1.8, GLANCE = 1.7;      // seconds
const TURN = 3.4, SAID = 2.5, CHOOSE = 5, BETWEEN = 9;      // in the pantry: one talks for a turn, its bubble a little shorter; so long at a machine, and so long until the next one goes
const FALL = 0.32, LANDS = 0.55, ENJOYS = 3.4;      // a machine that is pressed: how long the thing falls, when it is in your hand, and how long a cat enjoys it

export class Office {
  constructor(calm = false, plan = WIDE) {
    this.object = new THREE.Group();
    this.calm = calm; this.plan = plan;
    this.sign = SIGN; this.long = 600; this.knocked = -9;      // long: seconds of work after which a cat stretches
    this.room = new Room(plan, this.sign); this.object.add(this.room.object);
    this.floor = new Floor();
    this.teams = new Map();      // lead id -> { slot, colour, places: Map id -> place, group, lines }
    this.desks = new Map();      // node id -> { desk, team, place, x, z, yaw, there }
    this.cats = new Map();       // node id -> actor
    this.leaving = [];           // actors on their way out, and desks being cleared
    this.pantry = new Map();     // node id -> its place there, 0 to 5: three to an arc, the middle one first
    this.visit = null; this.hungry = BETWEEN / 2; this.trips = 0;      // who is at a machine: { id, machine, left, wait }. hungry: seconds until the next one goes
    this.talk = [0, 1].map(() => { const s = new THREE.Sprite(bubble(0)); s.center.set(0.5, 0.1); s.visible = false; s.renderOrder = 4; this.object.add(s); return s; });
    // the machines and what you give away. None of it is written down anywhere, and nothing about a session looks at it
    this.falling = null; this.treats = new Map(); this.landed = null;      // { treat, thing, at }; cat -> { drinks, left, thing, heart }; landed(treat): called when it is in your hand
    this.t = 0; this.door = 0; this.queue = []; this.waiting = 0; this.settled = false; this.version = 0;
    this.room.setRows(1); this.replan();
  }
  // where the pantry goes with the back wall, the wall stays while somebody is there
  get rows() { return Math.max(1, this.minRows ?? 1, this.pantry.size && !this.plan.pantry.side ? this.kept ?? 1 : 1, ...[...this.teams.values()].map(t => this.plan.slots[t.slot].row)); }
  get nook() { return pantryOf(this.plan, this.room.want); }
  get aisle() { return this.plan.name === 'tall' && this.queue.length > this.plan.row; }      // the queue turns up the aisle
  // the same people in the other plan of the room; everybody is put in place at once
  setPlan(plan) {
    if (plan === this.plan) return false;
    this.clear(); scrap(this.room.object);
    this.plan = plan; this.room = new Room(plan, this.sign); this.object.add(this.room.object); this.floorKey = null; this.minRows = 1; this.clear();
    return true;
  }

  setSign(words) { this.sign = words; this.room.setSign(words); }

  clear() {
    for (const a of [...this.cats.values(), ...this.leaving]) this.object.remove(a.cat.object);
    for (const d of this.desks.values()) scrap(d.desk.object);
    for (const t of this.teams.values()) scrap(t.group);
    for (const d of this.fading ?? []) scrap(d.object);
    this.takeBack(); for (const a of [...this.treats.keys()]) this.finish(a);
    this.pantry.clear(); this.visit = null; this.hungry = BETWEEN / 2; this.kept = 1;
    this.cats.clear(); this.desks.clear(); this.teams.clear(); this.leaving = []; this.fading = []; this.queue = [];
    this.waiting = 0; this.door = 0; this.settled = false; this.arranged = null; this.version++; this.knocked = -9;
    this.room.setRows(this.rows); this.room.back = this.room.want; this.room.place(); this.replan();
  }

  rename(from, to) {   // a started session has reported in under its real id: same cat, same desk
    for (const map of [this.cats, this.desks, this.pantry]) if (map.has(from) && !map.has(to)) { map.set(to, map.get(from)); map.delete(from); }
    if (this.teams.has(from) && !this.teams.has(to)) { this.teams.set(to, this.teams.get(from)); this.teams.delete(from); }
    for (const t of this.teams.values()) if (t.places.has(from)) { t.places.set(to, t.places.get(from)); t.places.delete(from); }
  }

  // arranged: the result of arrange(). instant: put everyone in place at once (the first picture of a live office:
  // those sessions did not just arrive, so no cat may walk in for them)
  show(arranged, { instant = !this.settled } = {}) {
    this.arranged = arranged; this.version++;
    const people = new Map();
    for (const t of arranged.teams) { people.set(t.lead.id, { node: t.lead, team: t, lead: true }); for (const m of t.members) people.set(m.node.id, { node: m.node, team: t, boss: m.boss }); }
    // at your door without a rug, as the room is full: the list knows whether it is a lead
    const depth = new Map(arranged.staff.map(r => [r.id, r.depth]));
    for (const n of arranged.queue) if (!people.has(n.id)) people.set(n.id, { node: n, team: null, lead: depth.get(n.id) === 0 });
    const rests = arranged.pantry ?? [];      // also an idle one that has no rug, as the room is full
    for (const n of rests) if (!people.has(n.id)) people.set(n.id, { node: n, team: null, lead: depth.get(n.id) === 0 });
    for (const { node } of people.values()) if (node.was && !this.cats.has(node.id) && this.cats.has(node.was)) this.rename(node.was, node.id);

    // team areas
    const wanted = new Map(arranged.teams.map(t => [t.lead.id, t.lead.look ?? null]));
    for (const [id, t] of this.teams) if (wanted.get(id) !== t.look) { scrap(t.group); this.teams.delete(id); }      // gone, or its project has only now become known: then it gets its own rug
    for (const t of arranged.teams) if (!this.teams.has(t.lead.id)) {
      const used = new Set([...this.teams.values()].map(x => x.slot)), slot = this.plan.slots.findIndex((_, i) => !used.has(i));
      if (slot < 0) continue;
      const look = t.lead.look ?? null, colour = lookOf(look), group = new THREE.Group(), s = this.plan.slots[slot];
      group.position.set(s.x, 0, s.z);
      const rug = [mesh([part(box(1, 0.02, 1), colour.edge, [0, 0.010, 0])], { cast: false }), mesh([part(box(1, 0.024, 1), colour.rug, [0, 0.012, 0])], { cast: false })];
      // the trim is the rug again with something lighter or darker showing at its border
      if (colour.trim) rug.push(mesh([part(box(1, 0.0275, 1), colour.trim === 1 ? colour.cloth : LINE, [0, 0.01375, 0])], { cast: false }), mesh([part(box(1, 0.031, 1), colour.rug, [0, 0.0155, 0])], { cast: false }));
      group.add(...rug);
      this.object.add(group);
      this.teams.set(t.lead.id, { slot, look, colour, places: new Map(), group, rug, size: null, lines: null, key: '', grow: 0 });
    }
    this.settle(new Set(rests.map(n => n.id)));
    this.kept = this.rows; this.room.setRows(this.rows);
    if (instant || this.calm) { this.room.back = this.room.want; this.room.place(); }

    // desks
    for (const [id, d] of this.desks) {
      const p = people.get(id);
      if (p?.team && this.teams.get(p.team.lead.id) === d.team) continue;
      d.there = false; this.desks.delete(id); d.team.places.delete(id);
      // one that was never drawn, as the tab is hidden, is just gone; with reduced motion so is every other
      if (this.calm || !d.desk.grow) scrap(d.desk.object); else (this.fading ??= []).push(d.desk);
    }
    for (const [id, p] of people) if (p.team && !this.desks.has(id)) {
      const team = this.teams.get(p.team.lead.id);
      if (!team) continue;
      let place = LEAD;
      if (!p.lead) {
        const taken = new Set(team.places.values()), free = PLACES.filter(q => !taken.has(q)), near = team.places.get(p.boss);
        if (free.length > 1) free.splice(free.indexOf(PLACES[7]) >>> 0, 1);       // the place behind your door is the last to be given
        // a helper of a helper sits next to the one it reports to
        place = p.boss === p.team.lead.id || !near ? free[0] : free.sort((a, b) => Math.hypot(a.x - near.x, (a.z - near.z) * 1.1) - Math.hypot(b.x - near.x, (b.z - near.z) * 1.1))[0];
        if (!place) continue;
      }
      team.places.set(id, place);
      const desk = new Desk(!!p.lead, team.colour), s = this.plan.slots[team.slot], d = { desk, team, place, x: s.x + place.x, z: s.z + place.z, yaw: place.yaw, there: true };
      desk.object.position.set(d.x, 0, d.z); desk.object.rotation.y = d.yaw;
      if (instant || this.calm) desk.grow = 1;
      this.object.add(desk.object); this.desks.set(id, d);
    }
    for (const t of arranged.teams) this.drawLines(t);
    if (instant) for (const t of this.teams.values()) t.still = true;
    this.replan();

    // the queue at your door
    const before = new Map([...this.cats].map(([id, a]) => [id, a.status]));
    this.queue = arranged.queue.map(n => n.id); this.waiting = arranged.counts.waiting;
    for (const [id, p] of people) {
      let a = this.cats.get(id);
      if (!a) {
        a = this.newCat(id, p);
        this.cats.set(id, a);
        if (instant || this.calm) a.place = true;
      } else this.dress(id, a, p);
      if (this.calm) a.place = true;      // nobody walks: everybody is where it belongs
      const was = before.get(id), is = p.node.status;
      if (is === 'waiting' && was !== 'waiting' && !instant) this.knocked = this.t;      // the others look up for a moment
      // after a long piece of work, and only once it is over, a cat stretches. How long is known only if it began here
      if (is === 'working' && was !== undefined && was !== 'working' && was !== 'waiting' || is === 'working' && was === undefined && !instant) a.began = this.t;
      if (is === 'idle' || is === 'done') { if (was === 'working' && a.began !== undefined && this.t - a.began >= this.long) a.stretch = STRETCH; a.began = undefined; }
      if (is === 'failed') a.began = undefined;
      a.node = p.node; a.status = is; a.lead = !!p.lead;
      if (before.get(id) === 'waiting' && p.node.status === 'working') this.door = 1.7;    // answered
    }
    for (const [id, a] of this.cats) if (!people.has(id)) {
      this.cats.delete(id);
      if (this.calm || a.phase === 'out') { this.object.remove(a.cat.object); continue; }      // it never came in, or nobody walks
      this.leaving.push(a); a.goal = this.exit();
    }
    for (const [id, a] of this.cats) this.send(a, this.goalOf(id, a));
    this.settled = true;
  }

  // A session can turn out to be somebody's helper, or get a rug of its own later. Its cat then looks the part: same
  // cat, same place, other coat, size and neckwear.
  dress(id, a, p) {
    const team = p.team && this.teams.get(p.team.lead.id);
    if (a.cat.lead === !!p.lead && (!team || a.team === team) && a.cat.cloth === this.cloth(p)) return;
    const same = a.cat.lead === !!p.lead && (!team || a.team === team), { cat, coat } = this.newCat(id, p, same && a.coat), was = a.cat;
    cat.now = was.now; cat.step = was.step; cat.place = was.place; this.object.remove(was.object);
    Object.assign(a, { cat, coat, team: team ?? a.team, lead: !!p.lead }); if (a.phase === 'walk') { a.stale = true; a.ask = 0; }
  }

  cloth(p) { return lookOf((p.team?.lead ?? p.node).look).cloth; }
  newCat(id, p, keep) {      // keep: a coat it has already
    const team = p.team && this.teams.get(p.team.lead.id), lead = !!p.lead;
    let coat = GINGER;
    if (keep) coat = keep; else if (!lead) {
      const used = new Set([...this.cats.values()].filter(a => a.team === team && a.coat !== GINGER).map(a => a.coat)), first = hash(id) % COATS.length;
      coat = COATS.map((_, i) => COATS[(first + i) % COATS.length]).find(c => !used.has(c)) ?? COATS[first];
    }
    const cat = new Cat(coat, this.cloth(p), lead, (hash(id) % 1000) / 160);
    this.object.add(cat.object);
    // out: behind the staff door, one after the other. at: the place it has. track: where it is on the floor, when
    return { id, cat, coat, team, lead, x: this.plan.door, y: 0, z: this.room.want - 1.0, yaw: 0, phase: 'out', goal: null, at: null, track: null, hop: 0, ask: 0, stuck: 0 };
  }
  exit() { return { key: 'exit', kind: 'exit', x: this.plan.door, y: 0, z: this.room.want - 1.15, yaw: Math.PI }; }

  // Who has which place in the pantry. Nobody is left to talk to the wall: one that is alone in its arc joins the others, or is joined
  settle(ids) {
    const seats = this.pantry, arc = s => Math.floor(s / 3), free = k => [0, 1, 2].map(i => k * 3 + i).find(s => ![...seats.values()].includes(s)), size = k => [...seats.values()].filter(s => arc(s) === k).length;
    for (const id of seats.keys()) if (!ids.has(id)) seats.delete(id);
    for (const id of ids) if (!seats.has(id)) { const k = [0, 1].sort((a, b) => (size(b) === 1) - (size(a) === 1) || size(b) - size(a)).find(k => size(k) < 3); if (k === undefined) break; seats.set(id, free(k)); }
    const last = k => [...seats].filter(([, s]) => arc(s) === k).at(-1)[0];
    for (const [k, o] of [[1, 0], [0, 1]]) { if (size(k) === 1 && size(o) === 3) seats.set(last(o), free(k)); else if (size(k) === 1 && size(o) && size(o) < 3) seats.set(last(k), free(o)); }
    for (const k of [0, 1]) if (size(k) === 2 && free(k) === k * 3) seats.set(last(k), k * 3);      // two sit side by side, not with a gap between
    if (this.visit && !seats.has(this.visit.id)) this.visit = null;
  }
  // Now and then one of those who are there goes to a machine and comes back
  snack(dt) {
    if (this.calm) return;
    const v = this.visit;
    if (v) { const a = this.cats.get(v.id); v.wait -= dt; if (a?.phase === 'there' && a.at.kind === 'machine') v.left -= dt; if (v.left > 0 && v.wait > 0) return; this.visit = null; this.hungry = BETWEEN; if (a && this.pantry.has(v.id)) this.send(a, this.goalOf(v.id, a)); return; }
    if ((this.hungry -= dt) > 0) return;
    const all = [...this.pantry.keys()].filter(id => { const a = this.cats.get(id); return a?.phase === 'there' && a.at.kind === 'pantry' && a.status === 'idle'; });
    if (!all.length || all.length < this.pantry.size) return;
    const id = all[this.trips % all.length]; this.visit = { id, machine: this.trips++ % 2, left: CHOOSE, wait: 25 }; this.send(this.cats.get(id), this.goalOf(id, this.cats.get(id)));
  }

  // ---- the machines ----
  // which machine a line of sight meets first, and where; one whose wall is not drawn cannot be pressed
  machineAt(ray) {
    const n = this.room.nook.position.z, box3 = new THREE.Box3(), at = new THREE.Vector3(); let best = null;
    if (this.room.nookWall.visible) this.plan.pantry.machines.forEach((x, i) => { if (!ray.intersectBox(box3.set(new THREE.Vector3(x - 0.66, 0, n + 0.08), new THREE.Vector3(x + 0.66, 2.05, n + 0.86)), at)) return; const far = at.distanceTo(ray.origin); if (!best || far < best.far) best = { i, far }; });
    return best;
  }
  // it rattles, and one thing falls out of it, whichever it likes
  press(i, chance = Math.random) {
    const all = TREATS.filter(t => t.from === MACHINES[i]), treat = all[Math.min(all.length - 1, Math.floor(chance() * all.length))];
    this.takeBack(); this.room.machines[i].userData.rattle = RATTLE;
    const thing = treatMesh(treat); thing.scale.setScalar(2); thing.position.set(this.plan.pantry.machines[i] - 0.1, 1, 0.98); this.room.nook.add(thing);
    this.falling = { treat, thing, at: 0 };
    return treat;
  }
  takeBack() { if (this.falling) scrap(this.falling.thing); this.falling = null; }
  falls(dt) {
    const f = this.falling; if (!f) return;
    f.at += this.calm ? LANDS : dt; const q = Math.min(1, f.at / FALL), up = Math.max(0, f.at - FALL) / (LANDS - FALL);
    f.thing.position.y = 1.15 - 0.95 * q * q + 0.2 * Math.sin(Math.min(1, up) * Math.PI); f.thing.position.z = 0.98 + 0.25 * Math.min(1, up); f.thing.rotation.set(0, 0, (1 - q) * 2.6);
    if (f.at >= LANDS) { this.takeBack(); this.landed?.(f.treat); }
  }
  // A cat takes what it is given. This is a thing at its mouth and a heart beside its head for a moment, and nothing else: its
  // session, its place, its ticket, its desk and its lamp are none of this function's business.
  give(id, treat) {
    const a = this.cats.get(id); if (!a || !treat) return false;
    this.finish(a);
    const thing = treatMesh(treat), heart = new THREE.Sprite(bubble(GLAD)), drinks = treat.from === 'drinks'; heart.center.set(0.5, 0.1); heart.renderOrder = 4; heart.visible = false; this.object.add(heart);
    a.cat.hold(thing, drinks); this.treats.set(a, { thing, heart, drinks, left: ENJOYS });
    return true;
  }
  finish(a) { const g = this.treats.get(a); if (!g) return; scrap(g.thing); g.heart.removeFromParent(); this.treats.delete(a); }
  enjoy(dt, everyone) {
    for (const [a, g] of this.treats) {
      if ((g.left -= dt) <= 0 || !everyone.includes(a)) { this.finish(a); continue; }
      const c = a.cat.now, q = ENJOYS - g.left, grow = this.calm ? 1 : Math.max(0.01, Math.min(1, q / 0.2, g.left / 0.2)), size = 0.62 * grow, k = a.cat.size;
      if (!g.drinks) g.thing.scale.setScalar(1.7 / Math.sqrt(k) * (1 - 0.22 * Math.floor(Math.min(3.99, q / ENJOYS * 4.4))));      // bite by bite
      g.heart.visible = !!c && a.phase !== 'out'; if (!c) continue;
      // beside the head, so that it touches neither a ticket nor a name over it; on the other side where one that failed smokes
      g.heart.scale.set(size * 1.2, size, 1); g.heart.position.set(a.x + (a.status === 'failed' ? -0.62 : 0.6) * k, a.y + (c.hipY + 0.4 * Math.sin(c.pitch) + c.headY - 0.04) * k, a.z);
    }
  }

  goalOf(id, a, sits) {
    const q = sits ? -1 : this.queue.indexOf(id);
    if (q >= 0) { const s = this.plan.spot(q); return { key: 'q' + q, kind: 'queue', index: q, x: s.x, y: 0, z: s.z, yaw: s.yaw }; }
    const rest = sits || q >= 0 ? undefined : this.pantry.get(id);
    if (rest !== undefined) {
      const m = this.visit?.id === id ? this.visit.machine : -1, s = m < 0 ? this.nook.seats[rest] : this.nook.machines[m];
      return { key: (m < 0 ? 'pantry' + rest : 'machine' + m) + ',' + s.z, kind: m < 0 ? 'pantry' : 'machine', seat: rest, x: s.x, y: 0, z: s.z, yaw: s.yaw };
    }
    const d = this.desks.get(id);
    if (!d) return this.exit();
    const top = a.status === 'done', sin = Math.sin(d.yaw), cos = Math.cos(d.yaw), at = (x, z) => ({ x: d.x + x * cos + z * sin, z: d.z - x * sin + z * cos });
    // a cat that is done sleeps on its closed laptop
    const seat = top ? at(d.desk.lead ? 0.1 : 0.02, -0.02) : at(0, SEAT_Z + 0.03), stand = at(0, STAND_Z);
    return { key: (top ? 'top' : 'seat') + d.x + ',' + d.z, kind: top ? 'top' : 'seat', desk: d, x: seat.x, y: top ? TOP + 0.03 : SEAT, z: seat.z, yaw: d.yaw + (top ? 0.5 : 0), stand };
  }

  send(a, goal) {
    if (a.goal?.key !== goal.key) a.ask = a.stuck = 0;
    a.goal = goal;
    if (a.at?.key === goal.key) a.at = goal;
    if (!a.place) return;
    a.place = false;                                 // straight to its place
    Object.assign(a, { x: goal.x, y: goal.y, z: goal.z, yaw: goal.yaw, phase: 'there', at: goal, track: goal.stand ? null : parked(goal) });
  }
  // Gives a cat that is not where it should be a way there. Until there is one it keeps the track it has: that one
  // is clear, as every later track was laid around it.
  lead(a, others) {
    const g = a.goal, to = g.stand ?? g, now = this.t, seat = a.phase === 'there' && a.at?.stand;
    if (seat && g.desk === a.at.desk) return this.jump(a, g, 'there');       // chair to desk top, or back
    const from = seat || (a.phase === 'out' ? { x: this.plan.door, z: this.room.want - 1.0 } : { x: a.x, z: a.z });
    let track = this.floor.plan(from, to, { now, others, size: a.cat.size, delay: seat ? HOP / TICK : 0, leaves: g.kind === 'exit' });
    this.asked = (this.asked ?? 0) + 1;
    if (track) a.stuck = 0;
    else {
      a.stuck ||= now; a.ask = 0.2 + Math.min(0.5, (now - a.stuck) * 0.2);
      // two that want each other's place: this one makes room for a moment
      if (seat || a.phase === 'out' || now - a.stuck < 1 || !others.some(o => o.goal && Math.hypot(o.goal.x - a.x, o.goal.z - a.z) < 1)) return;
      const spots = [...Array(8).keys()].map(this.plan.spot), seats = [...this.desks].map(([id, d]) => this.goalOf(id, { status: 'working' }, d).stand);
      const side = this.floor.aside(a, [...spots, ...seats, ...this.nook.seats, ...this.nook.machines, { x: this.plan.door, z: this.room.want + 0.6 }, ...others.map(o => ({ x: o.track.x.at(-1), z: o.track.z.at(-1) }))]);
      track = side && this.floor.plan(from, side, { now, others, size: a.cat.size });
      if (!track) return;
      a.stuck = 0;
    }
    a.track = track; a.track.key = track.goal === to ? g.key : 'aside'; if (a.stale) a.freed = now + 1; a.stale = false; a.at = null;
    if (seat) this.jump(a, { x: seat.x, y: 0, z: seat.z, yaw: Math.atan2(track.x[Math.min(track.x.length - 1, HOP / TICK + 8)] - seat.x, track.z[Math.min(track.z.length - 1, HOP / TICK + 8)] - seat.z) }, 'walk');
    else a.phase = 'walk';
  }
  // At most two are led in one step, so that a full house does not have to think all at once.
  leadAll(everyone, dt) {
    const late = [];
    for (const a of everyone) {
      a.ask -= dt;
      if (!a.goal || a.phase === 'hop' || a.ask > 0) continue;
      if (a.phase === 'walk' ? a.track.key !== a.goal.key || a.stale : a.at?.key !== a.goal.key) late.push(a);
    }
    if (!late.length) return;
    // who goes out first, then who leaves the queue, the queue from the front, those going back to work, those with time for the pantry; who comes in is last
    const turn = a => (a.phase === 'out' ? 200 : a.goal.kind === 'exit' ? 0 : a.at?.kind === 'queue' && a.goal.kind !== 'queue' ? 0.5 : a.goal.kind === 'queue' ? 1 + a.goal.index : a.goal.kind === 'pantry' || a.goal.kind === 'machine' ? 150 : 100);
    late.sort((a, b) => turn(a) - turn(b));
    for (const a of late.slice(0, 2)) this.lead(a, everyone.filter(o => o !== a && o.track).map(o => ({ track: o.track, size: o.cat.size, goal: o.goal })));
  }
  jump(a, to, then) { a.phase = 'hop'; a.hop = 0; a.from = { x: a.x, y: a.y, z: a.z, yaw: a.yaw }; a.to = to; a.then = then; }

  replan() {
    const rects = this.room.obstacles();
    for (const d of this.desks.values()) {
      const w = d.desk.w / 2 + 0.03, k = d.desk.d / 2 + 0.03, c = d.desk.lead ? 0.42 : 0.32, x = d.x + SEAT_Z * Math.sin(d.yaw);
      rects.push({ x0: d.x - w, x1: d.x + w, z0: d.z - k, z1: d.z + k }, { x0: x - c, x1: x + c, z0: d.z + SEAT_Z - (d.desk.lead ? 0.45 : 0.3), z1: d.z });      // the desk, and the chair behind it
    }
    const key = JSON.stringify([this.room.want, rects.length, [...this.desks.keys()]]);
    if (key === this.floorKey) return;
    this.floorKey = key;
    const wall = this.room.want;      // with a door in it
    rects.push({ x0: this.plan.x0 - 1, x1: this.plan.door - 0.55, z0: wall - 2, z1: wall }, { x0: this.plan.door + 0.55, x1: this.plan.x1 + 1, z0: wall - 2, z1: wall });
    this.floor.set({ x0: this.plan.x0 + 0.34, x1: Math.max(this.plan.x1, this.plan.pantry.x1) - 0.3, z0: wall - 1.3, z1: this.plan.front - 0.05 }, rects);
    for (const a of [...this.cats.values(), ...this.leaving]) if (a.track && this.floor.crosses(a.track, this.t)) { a.stale = true; a.ask = 0; }
  }

  // who reports to whom, drawn on the rug from desk to desk
  drawLines(t) {
    const team = this.teams.get(t.lead.id);
    if (!team) return;
    const key = t.members.map(m => m.node.id + '>' + m.boss + (team.places.has(m.node.id) ? '' : '-')).join('|');
    if (key === team.key) return;
    team.key = key;
    if (team.lines) { team.group.remove(team.lines); team.lines.geometry.dispose(); team.lines = null; }
    const out = [], Y = 0.028, W = 0.045, c = '#FFFFFF';
    const bar = (x0, z0, x1, z1, w = W, colour = c) => out.push(part(box(Math.abs(x1 - x0) + w, 0.012, Math.abs(z1 - z0) + w), colour, [(x0 + x1) / 2, Y, (z0 + z1) / 2]));
    const dot = (x, z, r = 0.12, colour = c) => out.push(part(rod(r, r, 0.016, 16), colour, [x, Y, z]));
    let far = null;
    for (const m of t.members) {
      const p = team.places.get(m.node.id), b = team.places.get(m.boss);
      if (!p) continue;
      if (b && b !== LEAD) {
        // a helper's own helper: its line leaves the helper's desk, in front of both desks
        const zz = Math.max(p.z, b.z) + 0.56, side = Math.sign(p.x - b.x) * 0.3;
        if (b.z === p.z) { bar(b.x + side, b.z + 0.36, b.x + side, zz); bar(b.x + side, zz, p.x, zz); bar(p.x, zz, p.x, p.z + 0.36); }
        else { const xx = b.x + (b.x < 0 ? -0.93 : 0.93); bar(b.x, b.z + 0.56, xx, b.z + 0.56); bar(b.x, b.z + 0.36, b.x, b.z + 0.56); bar(xx, b.z + 0.56, xx, p.z + 0.56); bar(xx, p.z + 0.56, p.x, p.z + 0.56); bar(p.x, p.z + 0.56, p.x, p.z + 0.36); }
        dot(b.x + (b.z === p.z ? side : 0), b.z + 0.46, 0.07);
      } else {
        const zz = p.z + 0.74, edge = p.x;
        bar(0, zz, edge, zz); bar(edge, zz, edge, p.z + 0.2);
        far = Math.max(far ?? -9, zz);
      }
    }
    if (far !== null) { bar(0, LEAD.z + 0.5, 0, far, 0.06); dot(0, LEAD.z + 0.64, 0.09); }
    if (out.length) { team.lines = new THREE.Mesh(merge(out), ink); team.lines.renderOrder = 3; team.group.add(team.lines); }
  }

  get busy() { // somebody is on the way
    return this.door > 0 || this.leaving.length > 0 || [...this.cats.values()].some(a => a.phase !== 'there'); }

  update(dt, camera) {
    this.t += dt;
    const t = this.t, everyone = [...this.cats.values(), ...this.leaving], p = {};
    this.falls(dt); this.snack(dt); this.leadAll(everyone, dt);
    const talks = this.chat();
    let staffBusy = false;
    for (const a of everyone) {
      let mode = 'idle', speed = 0;
      if (a.phase === 'walk') {
        const x = a.x, z = a.z;
        where(a.track, t, p); a.x = p.x; a.z = p.z;
        const dx = a.x - x, dz = a.z - z;
        speed = Math.hypot(dx, dz) / (dt || 1);
        if (speed > 0.25) a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 10);
        mode = speed > 0.12 ? 'walk' : a.goal.kind === 'queue' ? 'wait' : 'idle'; a.y += (0 - a.y) * Math.min(1, dt * 12);
        if (over(a.track, t) && a.track.key === a.goal.key) {
          if (a.goal.kind === 'exit') a.gone = true;
          else if (a.goal.stand) this.jump(a, a.goal, 'there');
          else { a.phase = 'there'; a.at = a.goal; }
        }
        if (Math.abs(a.x - this.plan.door) < 1.2 && a.z < this.room.want + 2.0) staffBusy = true;
      } else if (a.phase === 'hop') {
        a.hop = Math.min(1, a.hop + dt / HOP);
        const q = a.hop, e = q * q * (3 - 2 * q), f = a.from, g = a.to;
        a.x = f.x + (g.x - f.x) * e; a.z = f.z + (g.z - f.z) * e;
        a.y = f.y + (g.y - f.y) * e + Math.sin(q * Math.PI) * 0.28;
        a.yaw = turn(a.yaw, g.yaw, dt * 9);
        mode = 'hop';
        if (q >= 1) { a.phase = a.then; a.y = g.y; if (a.then === 'there') { a.at = g; a.track = null; } }
      }
      if (a.phase === 'there') {
        a.x = a.at.x; a.z = a.at.z; a.y = a.at.y; if (a.at.kind !== 'pantry') a.yaw = turn(a.yaw, a.at.yaw, dt * 8);
        if (a.at.kind === 'pantry' && a.status === 'idle') a.yaw = turn(a.yaw, talks.get(a)?.yaw ?? a.at.yaw, dt * 3);
        mode = a.at.kind === 'queue' ? 'wait' : a.status === 'idle' && a.at.kind === 'pantry' ? (talks.has(a) ? 'chat' : 'idle') : a.status === 'idle' && a.at.kind === 'machine' ? 'choose' : { working: 'type', waiting: 'idle', failed: 'fail', done: 'sleep', idle: 'idle' }[a.status];
        if (a.stretch > 0) { a.stretch -= dt; if ((mode === 'idle' || mode === 'sleep') && a.at.stand && a.status !== 'waiting' && !this.calm) mode = 'stretch'; else a.stretch = 0; }
      }
      a.mode = mode;
      const cat = a.cat;
      cat.place = a.at?.index ?? -1; cat.object.visible = a.phase !== 'out';
      // in the queue the face turns to whoever is looking: that is who they wait for
      let face = mode === 'chat' ? talks.get(a).face : 0;
      if (mode === 'wait' && camera) { face = Math.atan2(camera.position.x - a.x, camera.position.z - a.z) - a.yaw; face = Math.max(-1.25, Math.min(1.25, Math.atan2(Math.sin(face), Math.cos(face)))); }
      // somebody knocks: who sits at a desk looks over, each a little later than the other, and goes on with what it does
      let glance = 0; const since = t - this.knocked - (cat.seed % 1) * 0.8;
      if (!this.calm && a.phase === 'there' && (mode === 'type' || mode === 'idle' || mode === 'chat') && a.status !== 'waiting' && since > 0 && since < GLANCE) glance = Math.sin(since / GLANCE * Math.PI) ** 0.6;
      const door = Math.atan2(DOOR.x - a.x, DOOR.z - a.z) - a.yaw, side = Math.max(-1.0, Math.min(1.0, Math.atan2(Math.sin(door), Math.cos(door))));
      cat.object.position.set(a.x, a.y, a.z); cat.object.rotation.y = a.yaw;
      cat.update(dt, t, mode, { speed, deskY: TOP + 0.03 - SEAT, deskZ: 0.52, face, talks: !!talks.get(a)?.talks, glance, over: side, treat: this.treats.get(a), calm: this.calm });
      cat.shade.visible = a.y < 0.1 || mode === 'sleep';
    }
    this.enjoy(dt, everyone);
    this.leaving = this.leaving.filter(a => !a.gone || (this.object.remove(a.cat.object), false));
    for (const [id, a] of [...this.cats]) if (a.gone) { this.object.remove(a.cat.object); this.cats.delete(id); }
    for (const [id, d] of this.desks) {
      const a = this.cats.get(id), status = a?.status;
      if (a) { d.desk.setApp(a.node.app); d.desk.setPaper(bundles(a.node.tokens)); }
      if (status && status !== d.desk.status) d.desk.set(status);
      d.desk.update(dt, this.calm ? 0 : t, true);
    }
    this.fading = (this.fading ?? []).filter(d => { d.update(dt, t, false); if (d.grow > 0) return true; scrap(d.object); return false; });
    for (const T of this.teams.values()) {
      const want = rugFor(T), now = T.size ??= { x0: -0.5, x1: 0.5, z0: -2.5, z1: -1.5 }, by = this.calm || T.still ? 1 : Math.min(1, dt * 4);
      for (const k in want) now[k] += (want[k] - now[k]) * by;
      T.still = false;
      T.rug.forEach((m, i) => { const [x, z] = EDGES[T.colour.trim][i]; m.scale.set(now.x1 - now.x0 + x * 2, 1, now.z1 - now.z0 + z * 2); m.position.set((now.x0 + now.x1) / 2, 0, (now.z0 + now.z1) / 2); });
    }
    this.door = Math.max(0, this.door - dt);
    if (!this.calm) scrollCode(t);
    this.room.update(dt, this.queue.length, this.door > 0, staffBusy, camera, this.calm);
  }

  // Who talks to whom in the pantry: in each arc one after the other has its turn, the rest look at it. Two make a talk, one does not.
  // Gives each of them how far it turns its body and its head, and shows the bubble of whoever talks.
  chat() {
    const out = new Map(), t = this.calm ? 0 : this.t, seats = this.nook.seats;
    for (const k of [0, 1]) {
      const s = this.talk[k], all = [...this.pantry].filter(([id, seat]) => Math.floor(seat / 3) === k && this.cats.get(id)?.status === 'idle' && this.cats.get(id).phase === 'there' && this.cats.get(id).at.kind === 'pantry').sort((a, b) => a[1] - b[1]).map(([id, seat]) => ({ a: this.cats.get(id), seat }));
      s.visible = false;
      if (all.length < 2) continue;
      const n = Math.floor((t + k * 1.6) / TURN), at = (t + k * 1.6) - n * TURN, one = all[n % all.length], next = all[(n + 1) % all.length];
      for (const { a, seat } of all) {
        // the one in the middle turns to where the others are, and half back to the room, so that its face is seen
        const to = a === one.a ? next.a : one.a, near = all.filter(o => o.a !== a), yaw = seat % 3 ? seats[seat].yaw : near.length > 1 ? 0 : Math.sign(near[0].a.x - a.x) * 0.5, d = Math.atan2(to.x - a.x, to.z - a.z) - a.yaw;
        out.set(a, { yaw, face: Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(d), Math.cos(d)))), talks: a === one.a });
      }
      if (at > SAID) continue;
      const grow = this.calm ? 1 : Math.min(1, at / 0.18, (SAID - at) / 0.15 + 0.01), size = 0.74 * grow; s.material = bubble((n * 3 + k * 2) % TALKS); s.visible = true; s.scale.set(size * 1.2, size, 1); s.position.set(one.a.x, 1.32 * one.a.cat.size, one.a.z);
    }
    return out;
  }

  // corners of the picture for the camera
  bounds(kind, id) {
    const box3 = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => new THREE.Vector3(x, y, z))));
    if (kind === 'all') { const p = this.plan, n = this.nook; return box3(p.x0 - 1, Math.max(p.x1, n.x1) + 1, -2, p.wall + 1, Math.min(this.room.want, this.room.back) - 2.5, Math.max(p.front, p.floor) + 1); }      // everything there is, with room to spare
    if (kind === 'door') { const last = this.plan.spot(Math.max(2, Math.min(7, this.queue.length - 1))); if (this.plan.name === 'tall') return [...box3(-8.9, Math.max(-1.0, last.x + 1.1), 0, 1.2, 6.2, 8.2), new THREE.Vector3(-7.3, -1.6, 9.0), new THREE.Vector3(-7.35, 3.0, 6.0)]; return [...box3(this.plan.x0 + 0.3, last.x + 1.3, 0, 1.8, 6.2, 8.3), new THREE.Vector3(-7.35, 3.0, 6.0)]; }
    if (kind === 'team') { const t = this.teams.get(id); if (t) { const s = this.plan.slots[t.slot]; const r = rugFor(t); return [...box3(s.x + r.x0, s.x + r.x1, 0, 0.8, s.z + r.z0, s.z + r.z1), new THREE.Vector3(s.x, 2.9, s.z - 2.7)]; } }
    if (kind === 'cat') { const a = this.cats.get(id); if (a && this.plan.name === 'tall') return box3(a.x - 2.7, a.x + 2.7, 0, 2.2, a.z - 1.6, a.z + 1.8); return a ? box3(a.x - 1.5, a.x + 1.5, 0, 2.0, a.z - 1.1, a.z + 1.3) : null; }
    const back = this.room.want, n = this.nook, nook = [...box3(n.x0, n.x1, 0, 0, n.z0, n.z1), new THREE.Vector3(n.x0, 2.7, n.z0), new THREE.Vector3(n.x1, 2.7, n.z0)];
    if (kind === 'pantry') return nook;
    // tall: what has to be seen, not the bare edges of the floor, which may run out of the picture
    if (this.plan.name === 'tall') { const last = this.plan.slots[this.rows - 1].z; return [...box3(-8.9, this.aisle ? 2.5 : 1.1, 0, 0, last - 3, 8.2), new THREE.Vector3(-7.3, -1.6, 9.0), new THREE.Vector3(-0.2, -1.6, 9.0), new THREE.Vector3(-4.6, 2.6, last - 2.6), new THREE.Vector3(-8.5, 3.0, 6.6), new THREE.Vector3(-8.9, 2.1, n.z0 + 0.6), new THREE.Vector3(-0.4, 1.2, n.z0 + 2)]; }
    return [...nook, ...box3(this.plan.x0, this.plan.x1, 0, 0, back, this.plan.front), new THREE.Vector3(this.plan.x0, 3, back), new THREE.Vector3(this.plan.x1, 3, back), new THREE.Vector3(this.plan.x0 - 0.2, 3, this.plan.front)];
  }
}
function turn(from, to, by) { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + d * Math.min(1, by); }
