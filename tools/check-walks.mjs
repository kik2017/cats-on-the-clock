// Runs the room without a browser and measures every cat against every other cat, every desk and the plant, at every
// step: in the sample run, and in a full house of 36 cats where far more happens than any day would bring. In both plans.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { Office, WIDE, TALL } from './headless.mjs';
import { arrange, LIMITS, bundles } from '../public/model.js';
import { sampleState, LENGTH, KEEP } from '../public/sample.js';
import { GINGER } from '../public/theme.js';

const STEP = 1 / 30;
const BODY = 0.72;      // a cat of size 1 is about this wide. The middles of two cats may never be nearer than that
export function measure(office, seen) {
  const floor = [...office.cats.values(), ...office.leaving].filter(a => a.phase === 'walk' || (a.phase === 'there' && a.at.kind === 'queue'));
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
    if (n % 3 === 0) { const s = sampleState(t, 1e12 + lap * LENGTH * 1000, lap); office.show(arrange(s, s.now, new Set(office.desks.keys()), { ...LIMITS, keep: KEEP })); }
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
    const s = sampleState(t, 0); office.show(arrange(s, s.now, new Set(office.desks.keys()), { ...LIMITS, keep: KEEP })); office.update(STEP, null); assert(!office.leaving.length && !office.fading.length);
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
    const s = sampleState(t, 0), key = JSON.stringify(s.nodes); if (key !== last) { last = key; office.show(arrange(s, s.now, new Set(office.desks.keys()), { ...LIMITS, keep: KEEP })); }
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

export function walks(ok) {
  const fine = (s, name) => {
    assert(s.near >= BODY, `${name}: ${s.near.toFixed(2)} apart: ${s.who}`); assert(!s.furniture, `${name}: in the furniture: ${s.furniture?.[0]}`); assert.equal(s.late, 0, `${name}: somebody never arrived`);
  };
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
if (process.argv[1] === fileURLToPath(import.meta.url)) walks(t => console.log('ok  ' + t));
