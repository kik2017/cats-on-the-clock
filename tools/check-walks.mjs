// Runs the room without a browser and measures every cat against every other cat, every desk and the plant, at every
// step: in the sample run, and in a full house of 36 cats where far more happens than any day would bring. In both plans.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { Office, WIDE, TALL } from './headless.mjs';
import { arrange, LIMITS, bundles } from '../public/model.js';
import { sampleState, LENGTH, KEEP, REST } from '../public/sample.js';
import { GINGER, TREATS, treatArt } from '../public/theme.js';

const STEP = 1 / 30;
const BODY = 0.72;      // a cat of size 1 is about this wide. The middles of two cats may never be nearer than that
export function measure(office, seen) {
  const floor = [...office.cats.values(), ...office.leaving].filter(a => a.phase === 'walk' || (a.phase === 'there' && ['queue', 'pantry', 'machine'].includes(a.at.kind)));
  for (const [i, a] of floor.entries()) {
    for (const b of floor.slice(i + 1)) { const d = Math.hypot(a.x - b.x, a.z - b.z) / (a.cat.size + b.cat.size) * 2; if (d < seen.near) { seen.near = d; seen.who = [a.node.name, a.phase, a.at?.key, b.node.name, b.phase, b.at?.key, office.t.toFixed(1)].join(' '); } }
    // a desk that is put down where a cat is just walking: it has a second to step out of the way
    if (a.phase === 'walk' && !a.stale && !(a.freed > office.t) && office.floor.solid(a.x, a.z, 0.16)) (seen.furniture ??= []).push([a.node.name, a.x.toFixed(2), a.z.toFixed(2), office.t.toFixed(1)].join(' '));
  }
  const waits = [...office.cats.values()].filter(a => a.goal && (a.phase === 'walk' || a.phase === 'out' || a.at?.key !== a.goal.key));
  for (const a of office.cats.values()) { if (a.at?.key === a.goal?.key && a.phase === 'there') a.since = office.t; seen.longest = Math.max(seen.longest ?? 0, office.t - (a.since ??= office.t)); }
  seen.moving = Math.max(seen.moving ?? 0, floor.filter(a => a.phase === 'walk').length); seen.late = waits.length;
}
function step(office, seen) { const from = performance.now(); office.update(STEP, null); const took = performance.now() - from; seen.worst = Math.max(seen.worst ?? 0, took); (seen.took ??= []).push(took); measure(office, seen); }

export function sampleWalk(laps = 2, plan = WIDE) {
  const office = new Office(false, plan), seen = { near: 9, cats: 0 }; office.minRows = plan.back.length; office.settled = true;
  for (let lap = 0; lap < laps; lap++) for (let t = 0, n = 0; t < LENGTH; t += STEP, n++) {
    if (n % 3 === 0) { const s = sampleState(t, 1e12 + lap * LENGTH * 1000, lap); office.show(arrange(s, s.now, new Set(office.desks.keys()), { ...LIMITS, keep: KEEP, rest: REST }, new Set(office.pantry.keys()))); }
    step(office, seen); seen.cats = Math.max(seen.cats, office.cats.size);
  }
  return seen;
}
export function fullHouse(minutes, seed = 1, busy = 0.9, plan = WIDE) {
  let a = seed; const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const office = new Office(false, plan), seen = { near: 9, cats: 0, queue: 0 }; let now = 1e12, n = 0;
  const fresh = (id, parent) => ({ id, parent, kind: parent ? 'subagent' : 'session', app: 'claude', name: id, status: 'working', tool: null, startedAt: now, endedAt: null, lastEventAt: now, waitingSince: null, waitCut: false });
  let nodes = [0, 1, 2, 3].flatMap(t => [fresh('T' + t, null), ...Array.from({ length: 8 }, (_, i) => fresh(`T${t}-${i}`, 'T' + t))]);
  const show = () => office.show(arrange({ nodes }, now, new Set(office.desks.keys())));
  show();
  for (let t = 0; t < minutes * 60; t += STEP) {
    now += STEP * 1000;
    if (t < minutes * 60 - 25 && r() < STEP * busy) {      // then a while of peace, in which everybody has to arrive
      const i = Math.floor(r() * nodes.length), o = nodes[i], q = r(), set = s => { nodes[i] = { ...o, status: s, lastEventAt: now, waitingSince: s === 'waiting' ? now - Math.floor(r() * 3) * 60e3 : null, endedAt: s === 'done' || s === 'failed' ? now : null }; };
      if (o.status === 'waiting') set('working'); else if (q < 0.6) set('waiting'); else if (q < 0.75) set('done'); else if (q < 0.85) set('failed');
      else if (o.parent) nodes[i] = fresh(o.parent + '-n' + n++, o.parent); else set('working');      // one goes home, a new one comes in
      if (r() < 0.12) nodes = nodes.map(m => (m.status === 'waiting' && r() < 0.7 ? { ...m, status: 'working', waitingSince: null } : m));      // many answered at once
      show();
    }
    step(office, seen); seen.cats = Math.max(seen.cats, office.cats.size); seen.queue = Math.max(seen.queue, office.queue.length);
  }
  return Object.assign(seen, { office });
}

// a cat that is answered on its way to the door turns back then and there
function turnsBack() {
  const office = new Office(); let now = 1e12;
  const node = (id, parent, status, more) => ({ id, parent, kind: 'session', app: 'claude', name: id, status, tool: null, startedAt: now, lastEventAt: now, endedAt: null, waitingSince: null, waitCut: false, ...more });
  const show = status => office.show(arrange({ nodes: [node('L', null, 'working'), node('a', 'L', status, { waitingSince: status === 'waiting' ? now - 60e3 : null })] }, now)), run = s => { for (let t = 0; t < s; t += STEP) office.update(STEP, null); };
  show('working'); run(1); show('waiting'); run(2.2);
  const a = office.cats.get('a'), far = () => Math.hypot(a.x - WIDE.spot(0).x, a.z - WIDE.spot(0).z), was = far(); assert.equal(a.phase, 'walk');
  show('working'); run(0.1); assert.match(a.track.key, /^seat/); run(0.5); assert(far() > was + 0.4); run(6); assert.equal(a.phase, 'there'); assert.match(a.at.key, /^seat/);
}

// Any day at all, made up by chance: sessions come, wait, are answered, change whom they report to, end and go. After each stretch
// of it nothing more happens, and then everybody has to arrive, however they stood in each other's way.
export function anyDay(plan, seed, rounds) {
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)], office = new Office(false, plan); let list = [], n = 0, now = 1e9;
  const fresh = parent => ({ id: 'n' + ++n, parent, kind: 'session', app: 'claude', name: 'n' + n, status: 'working', tool: null, startedAt: now, endedAt: null, lastEventAt: now, waitingSince: null, tokens: 5 });
  const show = () => office.show(arrange({ nodes: list }, now, new Set(office.desks.keys()))), run = s => { for (let i = 0; i < s * 30; i++) { office.update(STEP, null); now += 33; } };
  const under = (x, m) => { for (let up = m; up; up = list.find(o => o.id === up.parent)) if (up === x) return true; return false; };
  for (let k = 0; k < rounds; k++) {
    for (let i = 0; i < 25; i++) {
      const q = r(), x = pick(list);
      if (q < 0.35 || !x) list.push(fresh(list.filter(m => !m.parent).length > 2 + r() * 3 ? pick(list).id : null));
      else if (q < 0.6) { const wait = x.status !== 'waiting'; x.status = wait ? 'waiting' : 'working'; x.waitingSince = wait ? now : null; }
      else if (q < 0.7) Object.assign(x, { status: pick(['done', 'failed', 'idle']), endedAt: now, waitingSince: null });
      else if (q < 0.75) { const to = pick(list); if (!under(x, to)) x.parent = to.id; }
      else if (q < 0.95 && list.length > 45) list = list.filter(m => !under(x, m));
      if (x) x.lastEventAt = now; show(); run(r() * 1.5);
    }
    for (let s = 0; office.busy && s < 90; s++) run(1);
    if (office.busy) return `after round ${k + 1}: ` + [...office.cats.values(), ...office.leaving].filter(a => a.phase !== 'there').map(a => `${a.node.name} at ${a.x.toFixed(2)}, ${a.z.toFixed(2)} on its way to ${a.goal.key}`).join('; ');
  }
  return null;
}

// Whoever waits is answered in any order. After each answer everybody has to arrive: nobody may be left standing beside the
// door, where the way out is narrow. Eight sessions of all sizes wait in a settled queue, and one of them is answered.
export function answered(plan, cases, seed = 11) {
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, now = 1e12, stuck = [];
  const people = ['A', 'B', 'C', 'D', ...(seed % 2 ? [] : ['E', 'F'])].flatMap(l => [[l, null], [l + '1', l], [l + '2', l]]);
  for (let c = 0; c < cases; c++) {
    const order = people.map(p => p[0]).map(id => [r(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 1 + c % 8), waits = new Map(order.map((id, i) => [id, i + 1])), office = new Office(false, plan);
    const show = () => office.show(arrange({ nodes: people.map(([id, parent]) => ({ id, parent, kind: 'session', app: 'claude', name: id, status: waits.has(id) ? 'waiting' : 'working', tool: null, startedAt: 1, endedAt: null, lastEventAt: now, waitingSince: waits.get(id) ?? null })) }, now, new Set(office.desks.keys())));
    const run = s => { for (let i = 0; i < s * 30; i++) office.update(STEP, null); };
    show(); run(1); const who = c % 3 ? order[Math.floor(r() * order.length)] : order[0]; waits.delete(who); show(); for (let s = 0; office.busy && s < 60; s++) run(1);
    if (office.busy) stuck.push(`${order.join(' ')}, ${who} answered`);
  }
  return stuck;
}

// Who turns out to be a helper looks like one, and who gets a rug of its own like a lead, wherever it is at that moment
function roles() {
  const now = 1e12, node = (id, parent, status = 'working', at = null) => ({ id, parent, kind: 'session', app: 'claude', name: id, status, tool: null, startedAt: 1, lastEventAt: now, endedAt: null, waitingSince: at }), office = new Office();
  const show = (...nodes) => office.show(arrange({ nodes }, now, new Set(office.desks.keys()))), run = s => { for (let t = 0; t < s; t += STEP) office.update(STEP, null); };
  let catParts = 0; const looks = lead => { catParts ||= office.cats.get('A').cat.object.children.length; for (const [id, a] of office.cats) { const l = lead.includes(id); assert.deepEqual([id, a.cat.lead, a.coat === GINGER, a.cat.size > 1], [id, l, l, l]); if (office.desks.has(id)) assert.equal(a.team, office.desks.get(id).team, id + ' wears another team\'s colour'); assert.equal(a.cat.object.parent, office.object); } assert.equal(office.object.children.filter(o => o.children.length === catParts).length, office.cats.size + office.leaving.length, 'a cat that nobody owns'); };
  show(node('A', null), node('B', null), node('a1', 'A')); run(1); looks(['A', 'B']); show(node('A', null), node('B', 'A'), node('a1', 'A')); looks(['A']); run(14); looks(['A']); assert(!office.busy); assert.equal(office.cats.size, 3);
  show(node('A', null), node('B', 'a1', 'waiting', 5), node('a1', 'A')); run(2); show(node('A', null), node('B', null, 'waiting', 5), node('a1', 'A')); looks(['A', 'B']); run(14); looks(['A', 'B']);
  const five = ['A', 'B', 'C', 'D', 'E'].map((id, i) => node(id, null, 'waiting', 5 + i)); show(...five); run(20); assert.equal(office.teams.size, 4); looks(['A', 'B', 'C', 'D', 'E']); show(...five.slice(1)); run(20); looks(['B', 'C', 'D', 'E']); assert(office.desks.has('E')); assert(!office.busy);
}

// Reduced motion: whatever happens, nobody is ever on the way
function atOnce() {
  let n = 0; for (const plan of [WIDE, TALL]) { const office = new Office(true, plan); for (let t = 0; t < LENGTH; t += 0.5) {
    const s = sampleState(t, 0); office.show(arrange(s, s.now, new Set(office.desks.keys()), { ...LIMITS, keep: KEEP, rest: REST }, new Set(office.pantry.keys()))); office.update(STEP, null); assert(!office.leaving.length && !office.fading.length);
    for (const [id, a] of office.cats) { const g = office.goalOf(id, a); assert.equal(a.phase, 'there', `${a.node.name} is on its way with reduced motion`); assert(Math.hypot(a.x - g.x, a.z - g.z) < 1e-6); n++; } } }
  return n;
}
// Whatever is taken out of the room gives its shapes back; and in a tab that draws nothing nothing piles up
function freed() {
  const office = new Office(), seen = new Map(), now = 1e12, person = (id, parent, status = 'working') => ({ id, parent, kind: 'session', app: 'codex', name: id, status, tool: null, startedAt: 1, lastEventAt: now, endedAt: null, waitingSince: null, tokens: 5e6 });
  const show = nodes => { office.show(arrange({ nodes }, now, new Set(office.desks.keys()))); office.object.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.set(o.geometry, false); o.geometry.addEventListener('dispose', () => seen.set(o.geometry, true)); } }); };
  const crew = k => ['x', 'y', 'z'].flatMap(l => [person(l + k, null, 'failed'), person(l + k + '1', l + k), person(l + k + '2', l + k + '1')]);
  for (let k = 0; k < 12; k++) { show(crew(k)); for (let i = 0; i < 60; i++) office.update(STEP, null); }
  show([]); for (let i = 0; i < 40 * 30; i++) office.update(STEP, null); assert(!office.busy); const left = new Set(); office.object.traverse(o => left.add(o.geometry));
  const kept = [...seen].filter(([g, gone]) => !gone && !left.has(g) && !g.userData.shared).length; assert.equal(kept, 0, 'shapes were never given back');
  const was = [...seen.values()].filter(Boolean).length; assert(was > 12 * 9 * 5, was + ' given back');
  for (let k = 100; k < 200; k++) office.show(arrange({ nodes: crew(k) }, now, new Set(office.desks.keys())));      // hidden: no picture between
  assert(office.leaving.length + office.fading.length + office.cats.size + office.desks.size <= 18, 'cats and desks pile up in a hidden tab'); return was;
}

// Small habits must never look like another state: watched over one whole sample run, picture by picture.
function habits() {
  const office = new Office(); office.long = 40; const seen = { looked: 0, stretched: new Set(), papers: 0 }, turned = new Map();
  let last = '';
  for (let t = 0; t < LENGTH; t += 1 / 30) {
    const s = sampleState(t, 0), key = JSON.stringify(s.nodes); if (key !== last) { last = key; office.show(arrange(s, s.now, new Set(office.desks.keys()), { ...LIMITS, keep: KEEP, rest: REST }, new Set(office.pantry.keys()))); }
    office.update(1 / 30);
    for (const [id, a] of office.cats) {
      const d = office.desks.get(id); if (d) { assert.equal(d.desk.bundles, bundles(a.node.tokens)); assert.equal(d.desk.paper.visible, d.desk.bundles > 0); seen.papers = Math.max(seen.papers, d.desk.bundles); }
      if (a.phase !== 'there') continue;
      const c = a.cat, sits = a.at.kind !== 'queue';
      if (a.status === 'working' && sits) { assert.equal(a.mode, 'type', a.node.name + ' works but does ' + a.mode); assert(c.now.fl[1] > 0.2 || office.t - (turned.get(id) ?? office.t) < 0.6, 'a working cat has its paws on the keys'); if (!turned.has(id)) turned.set(id, office.t); } else turned.delete(id);
      if (a.mode === 'stretch') { assert(['idle', 'done'].includes(a.status)); seen.stretched.add(a.node.name); }
      if (a.status === 'failed') assert.equal(a.mode, 'fail'); if (!sits) assert.equal(a.mode, 'wait');
      if (a.mode === 'type' && c.now.look < -0.6) seen.looked++;
      assert(!c.closed.visible || a.mode !== 'fail');
    }
  }
  assert(seen.looked > 30 && seen.stretched.size >= 3 && seen.papers === 5, JSON.stringify([seen.looked, [...seen.stretched], seen.papers]));
  return seen;
}

// The only team in the back row is cleared at once and the wall comes forward: who is left outside? Then the rest of the room goes
function shutOut(plan) {
  const now = 1e12, out = [], person = (id, parent) => ({ id, parent, kind: 'session', app: 'claude', name: id, status: 'working', tool: null, startedAt: 1, lastEventAt: now, endedAt: null, waitingSince: null, tokens: 5 });
  for (const stays of [null, 'A', 'B', 'C', 'D']) for (const helpers of [0, 4, 8]) {
    const team = l => [person(l, null), ...Array.from({ length: helpers }, (_, i) => person(l + i, l))], office = new Office(false, plan), show = nodes => { office.show(arrange({ nodes }, now, new Set(office.desks.keys()))); for (let s = 0; office.busy && s < 60; s++) for (let i = 0; i < 30; i++) office.update(STEP, null); };
    for (const teams of [['A', 'B', 'C', 'D'], stays ? [stays] : [], []]) { show(teams.flatMap(team)); if (office.busy) out.push(`${plan.name}, ${helpers} helpers, ${teams.join('') || 'nobody'} stays: ${office.leaving.map(a => a.id)}`); }
  }
  return out;
}

// The pantry. A cat in it is idle and nothing else: at every step of every case below, a cat that stands there, or is on its way
// there, must be idle; one whose session works, waits, fails or ends may only be there for the moment it takes to get up.
const inPantry = a => ['pantry', 'machine'].includes(a.at?.kind) || (a.phase === 'walk' && /^(pantry|machine)/.test(a.track.key));
function onlyIdle(office, seen) {
  let n = 0;
  for (const [id, a] of office.cats) {
    if (!inPantry(a)) { a.overstays = 0; continue; }
    if (a.at) n++;
    if (a.status === 'idle') a.overstays = 0; else { a.overstays = (a.overstays ?? 0) + STEP; seen.over = Math.max(seen.over ?? 0, a.overstays); assert(!['chat', 'choose'].includes(a.mode), a.node.name + ' chats and is ' + a.status); }
    assert(a.status !== 'waiting' || office.queue.includes(id));
  }
  assert(n <= LIMITS.pantry && office.pantry.size <= LIMITS.pantry, n + ' in the pantry'); assert.equal(new Set(office.pantry.values()).size, office.pantry.size, 'two have one place');
  for (const id of office.pantry.keys()) assert.equal(office.cats.get(id).status, 'idle'); seen.most = Math.max(seen.most ?? 0, n);
}
// Six leads, the largest cats, stand in a full pantry, one of them perhaps at a machine. Any of them has to be able to go at once:
// it is on its way after a tenth of a second, whoever sits around it, and the time to the door is that of the walk alone.
function mayGo(plan, limit) {
  const out = { near: 9, slowest: 0, fromDesk: 0 }, now = 1e12, ids = ['A', 'B', 'C', 'D', 'E', 'F'];
  for (const to of ['waiting', 'working', 'failed', 'done']) for (const machine of [false, true]) for (let k = 0; k < 6; k++) {
    const office = new Office(false, plan), status = new Map(ids.map(i => [i, 'idle'])), show = () => office.show(arrange({ nodes: ids.map(id => ({ id, parent: null, kind: 'session', app: 'claude', name: id, status: status.get(id), tool: null, startedAt: 1, endedAt: null, lastEventAt: now - 60e3, waitingSince: status.get(id) === 'waiting' ? now : null })) }, now, new Set(office.desks.keys()), LIMITS, new Set(office.pantry.keys())));
    const run = (s, until) => { for (let t = 0; t < s; t += STEP) { office.update(STEP, null); measure(office, out); onlyIdle(office, out); if (until?.()) return t; } return s; };
    show(); office.hungry = machine ? 0 : 1e9; run(1, machine ? () => [...office.cats.values()].some(a => a.at?.kind === 'machine') : null); if (machine) run(15, () => [...office.cats.values()].some(a => a.at?.kind === 'machine'));
    assert.equal(office.pantry.size, 6); assert.equal([...office.cats.values()].some(a => a.at?.kind === 'machine'), machine, 'nobody at a machine');
    const a = office.cats.get(ids[k]), had = office.desks.has(ids[k]); status.set(ids[k], to); show(); run(0.1); assert.notEqual(a.phase, 'there', `${plan.name}: ${to}, place ${k}${machine ? ', one at a machine' : ''}: shut in`);
    if (to === 'waiting') { const s = run(30, () => a.phase === 'there' && a.at.kind === 'queue'); out.slowest = Math.max(out.slowest, s); assert(s < limit, `${plan.name}: place ${k} takes ${s.toFixed(1)} s to the door`); }
    else { run(20); if (had) { assert.equal(a.phase, 'there'); assert.match(a.at.key, to === 'done' ? /^top/ : /^seat/, to + ' and not at its desk'); } }
  }
  return out;
}
// how long the same walk takes from the desks, for comparison
function fromDesks(plan) {
  let worst = 0;
  for (const id of ['A', 'B', 'C', 'D']) { const office = new Office(false, plan), show = w => office.show(arrange({ nodes: ['A', 'B', 'C', 'D'].map(i => ({ id: i, parent: null, kind: 'session', app: 'claude', name: i, status: i === w ? 'waiting' : 'working', startedAt: 1, lastEventAt: 1e12, waitingSince: i === w ? 1e12 : null })) }, 1e12, new Set(office.desks.keys())));
    show(); office.update(STEP, null); show(id); let t = 0; for (; t < 30 && office.cats.get(id).at?.kind !== 'queue'; t += STEP) office.update(STEP, null); worst = Math.max(worst, t); }
  return worst;
}
// A day of many idle sessions: they go to rest, come back, wait, end, get helpers, and there are more of them than the pantry holds
function idleDay(plan, seed, minutes) {
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, office = new Office(false, plan), seen = { near: 9, trips: 0, bubbles: 0, walked: 0 }; let now = 1e12, k = 0;
  const fresh = parent => ({ id: 's' + ++k, parent, kind: 'session', app: 'claude', name: 's' + k, status: 'working', tool: null, startedAt: now, endedAt: null, lastEventAt: now, waitingSince: null, tokens: 5 });
  let list = Array.from({ length: 9 }, () => fresh(null)); list.push(...list.slice(0, 5).map(l => fresh(l.id)));
  const show = () => office.show(arrange({ nodes: list }, now, new Set(office.desks.keys()), { ...LIMITS, rest: 5e3, keep: { ...LIMITS.keep, idle: 90e3 } }, new Set(office.pantry.keys())));
  show();
  for (let t = 0, n = 0; t < minutes * 60; t += STEP, n++) {
    now += STEP * 1000;
    if (t < minutes * 60 - 60 && r() < STEP * 0.35) {
      const i = Math.floor(r() * list.length), q = r(), to = list[i].status === 'waiting' ? 'working' : q < 0.6 ? 'idle' : q < 0.75 ? 'waiting' : q < 0.9 ? 'working' : q < 0.95 ? 'failed' : 'done';
      list[i] = to === 'done' && !list[i].parent && r() < 0.5 ? fresh(null) : { ...list[i], status: to, lastEventAt: now, waitingSince: to === 'waiting' ? now : null, endedAt: to === 'done' || to === 'failed' ? now : null }; show();
    } else if (n % 30 === 0) show();
    const trips = office.trips; office.update(STEP, null); measure(office, seen); onlyIdle(office, seen); seen.trips += office.trips - trips;
    for (const s of office.talk) if (s.visible) { seen.bubbles++; assert([...office.cats.values()].some(a => a.at?.kind === 'pantry' && a.status === 'idle' && Math.hypot(a.x - s.position.x, a.z - s.position.z) < 1e-6), 'a bubble over nobody'); }
  }
  for (let t = 0; office.busy && t < 40; t += STEP) { office.update(STEP, null); measure(office, seen); }      // one may be on its way to a machine or back
  return Object.assign(seen, { office });
}
function pantries(ok) {
  for (const plan of [WIDE, TALL]) {
    const desks = fromDesks(plan), g = mayGo(plan, desks + 2.5); assert(g.near >= BODY, `${plan.name} pantry: ${g.near.toFixed(2)} apart: ${g.who}`); assert(!g.furniture, g.furniture?.[0]); assert((g.over ?? 0) <= 0.1, 'somebody who is not idle stays in the pantry');
    ok(`${plan.name} plan, the pantry full with ${LIMITS.pantry} leads: whoever is called is on its way in a tenth of a second from every place, 48 cases; at your door after ${g.slowest.toFixed(1)} s at most (from a desk ${desks.toFixed(1)} s)`);
    // from live to the sample the room's clock goes back to nothing: they still go to the machines
    { const o = new Office(false, plan), two = ['A', 'B'].map(id => ({ id, parent: null, kind: 'session', app: 'claude', name: id, status: 'idle', startedAt: 1, lastEventAt: 1 })); o.t = 5000; o.clear(); o.t = 0; o.show(arrange({ nodes: two }, 1e5)); for (let t = 0; t < 30; t += STEP) o.update(STEP, null); assert(o.trips >= 1, 'nobody goes to a machine after the clock was set back'); }
    const days = [3, 8, 21].map(s => idleDay(plan, s, 5)); for (const d of days) { fine(d, plan.name + ' day of idle sessions'); assert.equal(d.most, LIMITS.pantry); assert(d.trips > 5 && d.bubbles > 500, JSON.stringify([d.trips, d.bubbles])); }
    ok(`${plan.name} plan, three days of many idle sessions: never more than ${LIMITS.pantry} in the pantry, none that works, waits, has failed or is done, for longer than ${Math.max(...days.map(d => d.over ?? 0)).toFixed(2)} s; a bubble only over one who talks to another`);
  }
}
// Nothing of the pantry stands between the camera and anything that says something: your door with its sign, every place in the
// queue with its ticket, every desk with its cat and name. Seen from every side the office looks from by itself.
async function outOfTheWay(plan) {
  const THREE = await import('three'), office = new Office(false, plan), ray = new THREE.Raycaster(), views = plan === WIDE ? [[0.16, 0.62], [0.05, 0.96], [0.12, 0.40], [0.3, 0.40], [0.16, 0.56], [0.22, 0.56], [0.3, 0.56]] : [...[0.50, 0.56, 0.62, 0.68, 0.74, 0.80, 0.86].map(e => [0.02, e]), [0.08, 0.46], [0.05, 0.56], [0.10, 0.60]]; let n = 0;
  office.minRows = plan.back.length; office.room.setRows(plan.back.length); office.room.back = office.room.want; office.room.place(); office.object.updateMatrixWorld(true);
  const points = [['YOU', -8.0, 2.65, 6.3], ['YOU', -6.75, 2.65, 5.9], ['your door', -7.35, 1, 6.1], ...Array.from({ length: 8 }, (_, i) => plan.spot(i)).flatMap(s => [['a place in the queue', s.x, 0.3, s.z], ['a ticket', s.x, 1.9, s.z]]), ...plan.slots.flatMap(s => [['a lead', s.x, 1.2, s.z - 2.6], ['its name', s.x, 2.1, s.z - 2.6], ...[-3.22, -1.36, 1.36, 3.22].flatMap(x => [0.32, 2.72].map(z => ['a helper', s.x + x, 0.9, s.z + z - 0.6]))])];
  for (const [az, el] of views) for (const [what, x, y, z] of points) { ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))); const hit = ray.intersectObject(office.room.nook, true); assert.equal(hit.length, 0, `${plan.name}: the pantry covers ${what} at ${x.toFixed(1)}, ${z.toFixed(1)}, seen from ${az}, ${el}`); n++; }
  ray.set(new THREE.Vector3(office.nook.machines[0].x, 1, office.nook.z0 + 0.3), new THREE.Vector3(0, 0, 1)); assert(ray.intersectObject(office.room.nook, true).length, 'the check sees no machine');
  return n;
}
// The bubbles are pictures: painted with lines and shapes, never with letters
async function wordless() {
  const was = document.createElement, used = []; let canvases = 0;
  const pen = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? undefined : (...a) => { used.push(String(k)); return pen; }), set: () => true });
  document.createElement = () => (canvases++, { getContext: () => pen, width: 0, height: 0 });
  try { const { bubble, TALKS: chat, GLAD } = await import('../public/shapes.js?talk'), TALKS = chat + 1; assert.equal(GLAD, chat, 'the heart is talked about, or is not there'); canvases = 0; used.length = 0; for (let i = 0; i < TALKS; i++) { const from = used.length; bubble(i); assert(used.length > from + 8, 'an empty bubble'); } assert.equal(canvases, TALKS); assert(!used.some(k => /text|image/i.test(k)), 'letters in a bubble: ' + used.filter(k => /text|image/i.test(k))); return TALKS; } finally { document.createElement = was; }
}
// The machines: one press, one thing, of that machine's kind, and any of them. And a gift: the same sample run twice, once with
// something for everybody again and again, and everything that tells about a session has to be the same at every step.
function machines(ok) {
  assert.equal(new Set(TREATS.map(t => t.name)).size, 8); for (const t of TREATS) { assert(!/<text|<image|href|url\(/.test(treatArt(t)), t.id + ' is not drawn as code'); assert(!/\d|[A-Z]/.test(t.name), 'a name that could be a brand: ' + t.name); }
  for (const plan of [WIDE, TALL]) {
    const office = new Office(false, plan), got = [], nook = office.room.nook, empty = nook.children.length; office.landed = t => got.push(t); const run = s => { for (let t = 0; t < s; t += STEP) office.update(STEP, null); };
    run(0.5); for (const [i, kind] of ['snacks', 'drinks'].entries()) {
      const seen = new Set(); for (let k = 0; k < 40; k++) { const said = office.press(i, () => (k % 40) / 40); assert.equal(nook.children.length, empty + 1, 'more than one thing falls'); assert(got.length === 0, 'it is in your hand before it has fallen'); run(1); assert.deepEqual(got.splice(0).map(t => t.id), [said.id], 'one press, one thing'); assert.equal(said.from, kind); assert.equal(nook.children.length, empty); seen.add(said.id); }
      assert.equal(seen.size, 4, 'some of it never falls'); for (const edge of [0, 0.9999999, 1]) assert.equal(office.press(i, () => edge).from, kind); assert(office.room.machines[i].userData.rattle > 0); run(1); got.length = 0; assert.equal(office.room.machines[i].rotation.z, 0, 'it stays askew');
    }
    office.press(0); run(0.2); office.press(1); run(1); assert.deepEqual(got.splice(0).map(t => t.from), ['drinks'], 'pressed again: only the last one'); office.press(0); office.takeBack(); run(1); assert.equal(got.length, 0); assert.equal(office.falling, null);
    const by = {}; for (let k = 0; k < 4000; k++) { const t = office.press(k % 2); by[t.id] = (by[t.id] ?? 0) + 1; } office.takeBack(); assert(Object.values(by).every(n => n > 380 && n < 620), 'not by chance: ' + JSON.stringify(by));
  }
  ok('the machines: one press lets one thing fall, a snack or a drink as the machine says, each of the eight about as often; pressed again, only the last one');
  let gifts = 0; const states = new Set();
  for (const plan of [WIDE, TALL]) {
    const pair = [0, 1].map(() => { const o = new Office(false, plan); o.minRows = plan.back.length; o.settled = true; return o; }), size = o => { let n = 0; o.object.traverse(() => n++); return n; };
    const tells = o => JSON.stringify([[...o.cats].map(([id, a]) => [id, a.node, a.status, a.phase, a.mode, a.x, a.y, a.z, a.yaw, a.goal?.key, a.at?.key, a.cat.closed.visible && a.status === 'done', a.cat.wide.visible]), o.queue, o.waiting, [...o.pantry], o.trips, o.visit, [...o.desks].map(([id, d]) => [id, d.desk.status, d.x, d.z]), o.rows, o.version]);
    for (let t = 0, n = 0; t < LENGTH; t += STEP, n++) {
      if (n % 3 === 0) { const s = sampleState(t, 1e12); for (const o of pair) o.show(arrange(s, s.now, new Set(o.desks.keys()), { ...LIMITS, keep: KEEP, rest: REST }, new Set(o.pantry.keys()))); }
      if (n % 60 === 30 && t < LENGTH - 6) { pair[1].press(n % 2); let i = n / 30 | 0; for (const [id, a] of pair[1].cats) { assert(pair[1].give(id, TREATS[i++ % 8])); states.add(a.status); gifts++; } }
      for (const o of pair) o.update(STEP, null);
      assert.equal(tells(pair[1]), tells(pair[0]), `${plan.name}, second ${t.toFixed(1)}: a gift has changed something`);
      // the first at the door goes on knocking, with the paw it knocks with, and whoever sits keeps its other paw where it was
      for (const [id, a] of pair[1].cats) if (a.mode === 'wait' || a.mode === 'type') { const b = pair[0].cats.get(id).cat.now; assert.deepEqual(a.cat.now.fr, b.fr, a.mode + ' stops for a gift'); }
    }
    assert.equal(pair[1].treats.size, 0, 'somebody never finishes'); assert.equal(size(pair[1]), size(pair[0]), 'something is left behind');
    const one = pair[1], any = [...one.cats.keys()][0]; if (any) { one.give(any, TREATS[0]); one.give(any, TREATS[5]); assert.equal(one.treats.size, 1, 'two things at one mouth'); one.clear(); assert.equal(one.treats.size, 0); } assert.equal(one.give('nobody', TREATS[0]), false);
  }
  assert.deepEqual([...states].sort(), ['done', 'failed', 'idle', 'waiting', 'working']);
  ok(`${gifts} gifts to cats in every state, in both plans: at every step each session, place, queue, desk and count is the same as in a run without them; whoever knocks goes on knocking, whoever types goes on typing`);
}
const fine = (s, name) => {
  assert(s.near >= BODY, `${name}: ${s.near.toFixed(2)} apart: ${s.who}`); assert(!s.furniture, `${name}: in the furniture: ${s.furniture?.[0]}`); assert.equal(s.late, 0, `${name}: somebody never arrived`);
};

export async function walks(ok) {
  const [a, b] = [await outOfTheWay(WIDE), await outOfTheWay(TALL)]; ok(`the pantry covers neither YOU, a ticket, a place in the queue, a desk nor a lead's name: ${a + b} lines of sight in both plans`); ok(`${await wordless()} pictures in the bubbles, painted without one letter`);
  machines(ok); pantries(ok);
  for (const plan of [WIDE, TALL]) {
    const sample = sampleWalk(2, plan); fine(sample, plan.name + ' sample');
    ok(`${plan.name} plan, the sample run twice: no cat ever in another, in a desk or in the plant (never nearer than ${sample.near.toFixed(2)}, a cat is ${BODY} wide)`);
    const houses = [[1.5, 77, 0.9], [1.5, 154, 0.9], [2, 385, 0.3]].map(a => fullHouse(...a, plan)); houses.forEach((h, i) => fine(h, `${plan.name} full house ${i + 1}`));
    for (const { office } of houses) for (const [i, id] of office.queue.entries()) { const a = office.cats.get(id), s = plan.spot(i); assert.equal(a.phase, 'there'); assert(Math.hypot(a.x - s.x, a.z - s.z) < 0.01); }      // in the order of the queue
    assert(houses.every(h => h.cats === 36) && houses.some(h => h.queue === 8) && Math.max(...houses.map(h => h.moving)) >= 10);
    const all = houses.flatMap(h => h.took), mean = all.reduce((x, y) => x + y) / all.length;
    ok(`${plan.name} plan, a full house of 36 cats, up to ${Math.max(...houses.map(h => h.moving))} on the way at once: the same, everybody arrives, and the queue stands in order (never nearer than ${Math.min(...houses.map(h => h.near)).toFixed(2)}; ${mean.toFixed(2)} ms for one step)`);
    assert.deepEqual(shutOut(plan), []); ok(`${plan.name} plan, whole teams cleared at once: nobody is shut out when the back wall comes forward`);
    for (let i = 1; i < 8; i++) assert(Math.hypot(plan.spot(i).x - plan.spot(i - 1).x, plan.spot(i).z - plan.spot(i - 1).z) > 1.8);
  }
  for (const plan of [WIDE, TALL]) { const stuck = [...answered(plan, 160), ...answered(plan, 80, 12)]; assert.deepEqual(stuck, [], `${plan.name}: somebody never came back to its desk, ${stuck.length} times`); }
  ok('answered out of a queue of any length and in any order, 480 times: everybody is back at its desk or in its place, nobody stays beside the door');
  // the long ones are days on which a cat once stepped aside to where it blocked the front of the queue, or found no way round those who sit
  for (const [plan, days] of [[WIDE, [[1, 6], [2, 126], [3, 6]]], [TALL, [[1, 6], [2, 6], [3, 6], [17, 40], [25, 6]]]]) for (const [seed, rounds] of days) assert.equal(anyDay(plan, seed, rounds), null, `${plan.name}, day ${seed}: somebody never arrives`);
  ok('eight days made up by chance, about 5000 changes: after each stretch everybody arrives');
  roles(); ok('a session that becomes a helper looks like one, and the reverse, also with more leads at your door than the room has rugs');
  ok(`reduced motion: nobody ever walks, ${atOnce()} places looked at`); ok(`what is cleared away gives its shapes back (${freed()} of them), and nothing piles up in a tab that draws nothing`);
  const h = habits(); ok(`habits: a working cat types all through, also when it looks to the door; a stretch comes only after the work is over (${h.stretched.size} in the sample run), and paper stands where there is a figure`);
  turnsBack(); ok('a clear gap between the places at your door; a cat that is answered on its way there turns back at once');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await walks(t => console.log('ok  ' + t));
