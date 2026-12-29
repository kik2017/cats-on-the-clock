// One cat, from simple shapes. It faces +z and its feet are at y = 0. The body is a spine between hips and
// chest that can lie level (walking) or stand up (sitting); each leg is stretched from the body to wherever
// its paw is wanted, so every pose is a list of numbers and poses blend into each other.
import * as THREE from 'three';
import { part, merge, solid, box, ball, rod, cone, contactShadow, shared } from './shapes.js';

const SPINE = 0.40, PINK = '#FF9FB0', NOSE = '#F0788C';
const cache = new Map();

function shapes(coat, cloth, lead) {
  const key = [coat.fur, coat.dark, coat.patches, cloth, lead].join();
  if (cache.has(key)) return cache.get(key);
  const { fur, dark, pale } = coat;
  // torso: lies along +z, belly at -y
  const torso = [
    part(ball(1), fur, [0, 0.01, 0.0], [0, 0, 0], [0.25, 0.235, 0.25]),
    part(ball(1), fur, [0, 0, 0.18], [0, 0, 0], [0.215, 0.205, 0.30]),
    part(ball(1, 1), fur, [0, 0, 0.38], [0, 0, 0], [0.17, 0.165, 0.15]),
    part(ball(1), pale, [0, -0.075, 0.18], [0, 0, 0], [0.165, 0.165, 0.27]),
    ...[-1, 1].map(s => part(ball(1, 1), fur, [s * 0.15, -0.06, 0.0], [0, 0, 0], [0.13, 0.16, 0.17])),
  ];
  if (coat.stripes) for (const z of [0.02, 0.15, 0.28]) torso.push(part(rod(1, 1, 0.045, 14), dark, [0, 0.012, z], [Math.PI / 2, 0, 0], [0.222 - Math.abs(z - 0.05) * 0.12, 1, 0.222 - z * 0.12]));
  if (coat.patches) torso.push(part(ball(1, 1), dark, [0.09, 0.09, 0.08], [0, 0, 0], [0.16, 0.14, 0.17]), part(ball(1, 1), coat.patches, [-0.1, 0.08, 0.26], [0, 0, 0], [0.13, 0.12, 0.13]));
  // neckwear in the team's colour: a kerchief for the team, a collar and tie for the lead
  if (lead) {
    torso.push(part(rod(0.19, 0.215, 0.09, 12), '#FFFFFF', [0, 0, 0.42], [Math.PI / 2, 0, 0]));
    torso.push(part(box(0.10, 0.06, 0.09), cloth, [0, -0.225, 0.40]));
    torso.push(part(rod(0.085, 0.05, 0.25, 4), cloth, [0, -0.245, 0.235], [Math.PI / 2, 0, 0], [1.05, 1, 0.45]));
    torso.push(part(cone(0.085, 0.09, 4), cloth, [0, -0.243, 0.07], [-Math.PI / 2, 0, 0], [1.05, 1, 0.45]));
  } else {
    torso.push(part(rod(0.185, 0.235, 0.11, 12), cloth, [0, -0.005, 0.40], [Math.PI / 2, 0, 0]));
    torso.push(part(cone(0.15, 0.2, 3), cloth, [0, -0.2, 0.29], [-Math.PI / 2, Math.PI, 0], [1, 1, 0.35]));
  }

  const face = coat.points ? dark : pale;
  const head = [
    part(ball(1), fur, [0, 0, 0], [0, 0, 0], [0.365, 0.30, 0.31]),
    part(ball(1), fur, [0, -0.07, 0.03], [0, 0, 0], [0.375, 0.225, 0.29]),        // cheeks
    part(ball(1), face, [0, -0.105, 0.215], [0, 0, 0], [0.175, 0.115, 0.13]),
    part(ball(1, 0), NOSE, [0, -0.045, 0.342], [0, 0, 0], [0.036, 0.024, 0.02]),
    part(box(0.012, 0.045, 0.01), '#4A2A22', [0, -0.087, 0.347]),
    part(box(0.055, 0.012, 0.01), '#4A2A22', [-0.024, -0.112, 0.342], [0, 0, -0.5]),
    part(box(0.055, 0.012, 0.01), '#4A2A22', [0.024, -0.112, 0.342], [0, 0, 0.5]),
  ];
  if (!coat.points) for (const s of [-1, 1]) head.push(part(ball(1, 1), PINK, [s * 0.255, -0.085, 0.20], [0, s * 0.8, 0], [0.05, 0.03, 0.02]));
  if (fur !== '#35343F') for (const s of [-1, 1]) for (const k of [0, 1]) head.push(part(box(0.19, 0.009, 0.009), '#5A4038', [s * 0.35, -0.075 - k * 0.05, 0.19], [0, s * -0.35, s * (0.1 - k * 0.22)]));
  if (coat.stripes) for (const x of [-0.1, 0, 0.1]) head.push(part(box(0.038, 0.05, 0.17), dark, [x, 0.262 - Math.abs(x) * 0.25, 0.13], [0.55, 0, 0]));
  if (coat.patches) head.push(part(ball(1, 1), dark, [-0.17, 0.1, 0.05], [0, 0, 0], [0.19, 0.2, 0.225]), part(ball(1, 1), coat.patches, [0.17, 0.12, -0.02], [0, 0, 0], [0.18, 0.18, 0.2]));

  const earColour = s => (coat.points ? dark : coat.patches ? (s < 0 ? dark : coat.patches) : fur);
  const ear = s => merge([
    part(cone(0.135, 0.27, 4), earColour(s), [0, 0.12, 0], [0, Math.PI / 4, 0], [1, 1, 0.62]),
    part(cone(0.085, 0.19, 4), PINK, [0, 0.10, 0.038], [0, Math.PI / 4, 0], [1, 1, 0.5]),
  ]);

  const EX = 0.15, EY = 0.015, EZ = 0.268;
  const pair = make => merge([-1, 1].flatMap(make));
  const light = parseInt(coat.eye.slice(1, 3), 16) > 128;
  const open = pair(s => [
    part(ball(1), light ? coat.eye : '#1A1413', [s * EX, EY, EZ], [0, s * 0.35, 0], [0.066, 0.082, 0.04]),
    ...(light ? [part(ball(1), '#17120F', [s * EX * 1.02, EY, EZ + 0.022], [0, s * 0.35, 0], [0.038, 0.062, 0.03])] : []),
    part(ball(1, 1), '#FFFFFF', [s * EX + 0.022, EY + 0.032, EZ + 0.040], [0, 0, 0], [0.021, 0.024, 0.014]),
    part(ball(1, 0), '#FFFFFF', [s * EX - 0.022, EY - 0.03, EZ + 0.040], [0, 0, 0], [0.011, 0.012, 0.010]),
  ]);
  const ink = fur === '#35343F' ? '#E9DFC8' : '#2A1A16';
  const closed = pair(s => [-1, 1].map(k => part(box(0.062, 0.018, 0.02), ink, [s * EX + k * 0.027, EY - 0.012, EZ + 0.028], [0, s * 0.35, k * 0.42])));
  const wide = pair(s => [
    part(ball(1), '#FFFFFF', [s * EX, EY + 0.02, EZ], [0, s * 0.35, 0], [0.092, 0.105, 0.045]),
    part(ball(1, 1), '#1A1413', [s * EX, EY + 0.02, EZ + 0.040], [0, 0, 0], [0.026, 0.03, 0.012]),
  ]);
  const mouth = merge([part(ball(1, 1), '#6A1F2A', [0, -0.15, 0.30], [0.2, 0, 0], [0.055, 0.06, 0.04])]);
  const legColour = coat.points ? dark : fur;
  const set = {
    torso: merge(torso), head: merge(head), earL: ear(-1), earR: ear(1), open, closed, wide, mouth,
    leg: merge([part(rod(0.068, 0.062, 1, 8), legColour, [0, 0.5, 0])]),
    paw: merge([part(ball(1, 1), coat.paw, [0, 0.0, 0.02], [0, 0, 0], [0.085, 0.062, 0.10])]),
    tail: [0, 1, 2, 3, 4].map(i => merge([part(rod(0.05, 0.056, 0.15, 8), i === 4 || coat.points ? (coat.stripes || coat.points ? dark : pale === fur ? fur : pale) : coat.stripes && i % 2 ? dark : fur, [0, 0.07, 0]), part(ball(0.054, 1), coat.points || (i === 4 && coat.stripes) ? dark : fur, [0, 0, 0]), ...(i === 4 ? [part(ball(0.052, 1), coat.stripes || coat.points ? dark : pale, [0, 0.145, 0])] : [])])),
  };
  Object.values(set).flat().forEach(shared);      // made once for each coat and colour, and used again by the next cat like it
  cache.set(key, set);
  return set;
}

const add = (parent, geometry) => { const m = new THREE.Mesh(geometry, solid); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
const UP = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();

// the numbers of a pose; paws are [x, y, z] for left (-x) and right (+x)
const rest = () => ({ pitch: 1.12, hipY: 0.2, hipZ: -0.1, headX: 0, headY: 0.27, headZ: 0.05, look: 0, nod: 0, tilt: 0,
  fl: [-0.08, 0.05, 0.2], fr: [0.08, 0.05, 0.2], bl: [-0.18, 0.05, 0.16], br: [0.18, 0.05, 0.16], ears: 0, lift: 0.25, curl: 0.5, side: 0.4 });

export class Cat {
  constructor(coat, cloth, lead, seed = 0) {
    const g = shapes(coat, cloth, lead), o = this.object = new THREE.Group();
    this.lead = lead; this.cloth = cloth; this.seed = seed;
    this.size = lead ? 1.24 : 1;
    o.scale.setScalar(this.size);
    this.torso = add(o, g.torso);
    this.head = new THREE.Group(); this.head.rotation.order = 'YXZ'; o.add(this.head);
    add(this.head, g.head);
    this.ears = [add(this.head, g.earL), add(this.head, g.earR)];
    this.open = add(this.head, g.open); this.closed = add(this.head, g.closed); this.wide = add(this.head, g.wide); this.mouth = add(this.head, g.mouth);
    for (const m of [this.open, this.closed, this.wide, this.mouth]) m.castShadow = false;
    this.legs = ['fl', 'fr', 'bl', 'br'].map((name, i) => ({ name, leg: add(o, g.leg), paw: add(o, g.paw), x: i % 2 ? 1 : -1, back: i > 1 }));
    this.tail = [];
    let at = o;
    for (const t of g.tail) { const s = new THREE.Group(); s.position.y = this.tail.length ? 0.135 : 0; at.add(s); add(s, t); this.tail.push(s); at = s; }
    this.shade = contactShadow(0.95, 0.95); o.add(this.shade);
    this.pose = rest(); this.now = null; this.mode = 'idle'; this.step = 0; this.face = 0; this.place = -1;
  }

  // What it was given is at its mouth, whatever its head does: a snack across it, a drink tipped towards it
  hold(thing, drinks) { thing.scale.setScalar(1.7 / Math.sqrt(this.size)); thing.position.set(0, drinks ? -0.27 : -0.21, drinks ? 0.52 : 0.38); thing.rotation.set(drinks ? -0.75 : 0.15, 0, 0); this.head.add(thing); }

  // glance, over: how much of a look to the side, and how far; the paws go on with what they do.
  // mode: walk | type | idle | wait | sleep | fail | hop | stretch | chat (face: to whom; talks: it is its turn) | choose, at a machine. t: seconds. speed: ground speed while walking.
  // treat: { left: 1 to 0, drinks } while it has something at its mouth. It lifts one paw to it, and goes on with what it does.
  // deskY: height of the desk top above this cat's feet, so paws and laptop meet whatever the cat's size.
  update(dt, t, mode, { speed = 0, deskY = 0.3, deskZ = 0.44, face = 0, talks = false, glance = 0, over = 0, floorY = 0, treat = null, calm = false } = {}) {
    const p = rest(), s = this.seed, sin = Math.sin, k = this.size;
    if (calm) t = 0;
    let eyes = 'open', sway = 0.18, swaySpeed = 1.3;
    const paw = (q, x, y, z) => { q[0] = x; q[1] = y; q[2] = z; };
    if (mode === 'walk') {
      this.step += dt * speed * 1.05 / k;
      const f = this.step * Math.PI * 2, reach = 0.17;
      Object.assign(p, { pitch: 0.12 + 0.03 * sin(f * 2), hipY: 0.37 + 0.016 * sin(f * 2), hipZ: -0.2, headY: 0.23, headZ: 0.17, look: 0, nod: 0.04 * sin(f * 2 + 1), tilt: 0.03 * sin(f), lift: 1.25, curl: 0.35, side: 0 });
      const foot = (q, x, z, phase) => { const w = f + phase; paw(q, x, 0.05 + Math.max(0, sin(w)) * 0.13, z - Math.cos(w) * reach); };
      foot(p.bl, -0.12, -0.2, 0); foot(p.fl, -0.12, 0.2, Math.PI * 0.5); foot(p.br, 0.12, -0.2, Math.PI); foot(p.fr, 0.12, 0.2, Math.PI * 1.5);
      sway = 0.16; swaySpeed = 5;
    } else if (mode === 'hop') {
      Object.assign(p, { pitch: 0.45, hipY: 0.33, hipZ: -0.2, headY: 0.24, headZ: 0.14, lift: 1.1, curl: 0.2 });
      paw(p.fl, -0.12, 0.2, 0.42); paw(p.fr, 0.12, 0.2, 0.42); paw(p.bl, -0.13, 0.03, -0.36); paw(p.br, 0.13, 0.03, -0.36);
    } else if (mode === 'type') {
      const y = deskY / k + 0.06, z = deskZ / k, w = t * 11 + s * 7, busy = calm ? 0 : 0.35 + 0.65 * Math.max(0, sin(t * 0.9 + s * 3) + 0.55);
      Object.assign(p, { pitch: 1.05, nod: 0.17 + 0.03 * sin(t * 2.2 + s), look: 0.10 * sin(t * 0.7 + s * 5), tilt: 0.04 * sin(t * 1.1 + s), headY: 0.27 + 0.008 * sin(t * 5.5 + s), lift: 0.1, curl: 0.55 });
      paw(p.fl, -0.13 + 0.03 * sin(t * 2.3 + s), y + Math.max(0, sin(w)) * 0.10 * Math.min(1, busy), z);
      paw(p.fr, 0.13 + 0.03 * sin(t * 1.9 + s), y + Math.max(0, -sin(w)) * 0.10 * Math.min(1, busy), z);
    } else if (mode === 'wait') {
      // the head turns to you; the front one also taps at the door
      const beat = (t * 0.55 + s * 1.7) % 6;
      // each in its own way: the first looks up at the handle, the second straight at you, the rest now and then
      const turn = (t * 0.17 + s * 1.3) % 3, mine = this.place === 1 ? 1 : turn < 1.5 ? 1 : turn < 2.2 ? 0.25 : -0.35;
      Object.assign(p, { look: face * mine, tilt: this.place === 1 ? 0.05 : 0.13 * sin(t * 0.8 + s * 4), nod: this.place === 1 ? 0.02 : -0.10, ears: 0.05 * sin(t * 3 + s), lift: 0.12, curl: 0.9, side: 0.9 });
      sway = 0.5; swaySpeed = 3.4;
      // the third has stopped expecting anything
      if (this.place === 2) { p.nod = 0.20; p.side = -0.9; p.tilt = 0.06 * sin(t * 0.8 + s); }
      if (this.place === 0) { p.look = 0.25; p.nod = -0.34; if (beat < 2.6) paw(p.fr, 0.12, 0.60 + 0.10 * sin(t * 13), 0.40); else if (beat > 4.4) { p.look = face * 0.7; p.nod = -0.1; } }
    } else if (mode === 'chat') {
      // sits at its ease; who talks nods and waves a paw, who listens tilts its head
      Object.assign(p, { look: face, nod: talks ? 0.06 * sin(t * 7 + s) : 0.03 + 0.03 * sin(t * 1.3 + s), tilt: talks ? 0.07 * sin(t * 3.1 + s) : 0.12 * sin(t * 0.6 + s * 4), ears: 0.04 * sin(t * 2 + s), curl: 0.7, side: 0.8 });
      if (talks && !calm) paw(p.fr, 0.15, 0.36 + 0.08 * sin(t * 5 + s), 0.36);
      sway = 0.32; swaySpeed = 1.9;
    } else if (mode === 'choose') {
      // stands up at a machine, looks up and down the shelves and pats at a button
      const beat = (t * 0.6 + s) % 2;
      Object.assign(p, { pitch: 1.3, look: 0.18 * sin(t * 1.1 + s), nod: -0.24 + 0.16 * sin(t * 0.9 + s), lift: 0.5, curl: 0.8, side: 0.7 });
      paw(p.fl, -0.1, 0.42, 0.36); paw(p.fr, 0.14, 0.72 + (beat < 1 ? 0.06 * sin(t * 11) : 0), 0.38); sway = 0.4; swaySpeed = 2.6;
    } else if (mode === 'stretch') {
      // paws far out on the desk, chest low, a long back, eyes shut; then it does what its state says
      const y = deskY / k + 0.05, z = deskZ / k + 0.16;
      Object.assign(p, { pitch: 0.42, hipY: 0.30, hipZ: -0.22, headY: 0.20, headZ: 0.12, nod: -0.22, tilt: 0.05 * sin(t * 2), ears: 0.35, lift: 1.15, curl: 0.25, side: 0 });
      paw(p.fl, -0.16, y, z); paw(p.fr, 0.16, y, z); eyes = 'closed'; sway = 0.1; swaySpeed = 2;
    } else if (mode === 'sleep') {
      Object.assign(p, { pitch: 0.06, hipY: 0.17, hipZ: -0.16, headX: 0.09, headY: 0.045 + 0.012 * sin(t * 1.5 + s), headZ: 0.15, look: 0.35, nod: 0.22, tilt: 0.16, ears: 0.12, lift: -0.12, curl: 0, side: 1.15 });
      paw(p.fl, -0.12, 0.045, 0.42); paw(p.fr, 0.15, 0.045, 0.40); paw(p.bl, -0.2, 0.05, 0.02); paw(p.br, 0.2, 0.05, 0.02);
      eyes = 'closed'; sway = 0.03; swaySpeed = 0.8;
    } else if (mode === 'fail') {
      // paws to its cheeks, ears flat, eyes wide
      Object.assign(p, { pitch: 1.2, headY: 0.29, nod: -0.05 + 0.02 * sin(t * 9 + s), look: 0.16 * sin(t * 2.1 + s), tilt: 0.05 * sin(t * 1.3), ears: 1.0, lift: 0.9, curl: 0.05 });
      const y = 0.79, wob = 0.012 * sin(t * 9 + s);
      paw(p.fl, -0.335, y + wob, 0.22); paw(p.fr, 0.335, y - wob, 0.22);
      eyes = 'wide'; sway = 0.05; swaySpeed = 6;
    } else {
      const beat = (t * 0.4 + s * 2.3) % 7;     // idle: sits, looks about; a resting animation and nothing else
      Object.assign(p, { look: 0.45 * sin(t * 0.35 + s * 6), nod: 0.02, tilt: 0.05 * sin(t * 0.5 + s) });
      if (beat < 1.3) { paw(p.fr, 0.10, 0.62 + 0.05 * sin(t * 7), 0.33); p.look = 0.1; p.nod = 0.30; p.tilt = -0.2; eyes = 'closed'; }
    }
    if (treat && !['walk', 'hop', 'stretch', 'sleep'].includes(mode)) {
      const beat = calm ? 0 : sin(t * (treat.drinks ? 5 : 15)); p.nod += treat.drinks ? 0.03 * beat - (mode === 'wait' && !this.place ? 0 : 0.2) : 0.06 * beat;
      const up = p.hipY + SPINE * sin(p.pitch) + p.headY, out = p.hipZ + SPINE * Math.cos(p.pitch) + p.headZ;
      paw(p.fl, p.headX + 0.4 * sin(p.look) - 0.1, up - 0.25 - 0.3 * p.nod, out + 0.36 * Math.cos(p.look));
    }
    if (glance) { p.look += (over - p.look) * glance; p.nod += (-0.04 - p.nod) * glance; if (glance > 0.3) eyes = 'open'; }
    if (eyes === 'open' && !calm && (t * 0.9 + s * 3.1) % 4.2 < 0.14) eyes = 'closed';
    this.open.visible = eyes === 'open'; this.closed.visible = eyes === 'closed'; this.wide.visible = this.mouth.visible = eyes === 'wide';

    // blend towards the pose
    const c = this.now ??= structuredClone(p), slow = Math.min(1, 1 - Math.exp(-dt * 11)), quick = Math.min(1, 1 - Math.exp(-dt * 32));
    for (const key in p) {
      if (Array.isArray(p[key])) for (let i = 0; i < 3; i++) c[key][i] += (p[key][i] - c[key][i]) * (mode === 'walk' || mode === 'type' ? quick : slow);
      else c[key] += (p[key] - c[key]) * slow;
    }

    // put the body where the numbers say
    const T = this.torso, cy = Math.cos(c.pitch), sy = Math.sin(c.pitch);
    T.position.set(0, c.hipY, c.hipZ); T.rotation.x = -c.pitch;
    const chestY = c.hipY + SPINE * sy, chestZ = c.hipZ + SPINE * cy;
    this.head.position.set(c.headX, chestY + c.headY, chestZ + c.headZ);
    this.head.rotation.set(c.nod, c.look, c.tilt);
    for (const [i, ear] of this.ears.entries()) {
      const side = i ? 1 : -1, twitch = !calm && (t * 0.6 + s * 2 + i * 1.3) % 5 < 0.12 ? 0.25 : 0;
      ear.position.set(side * (0.205 + c.ears * 0.06), 0.205 - c.ears * 0.05, -0.02);
      ear.rotation.set(-0.08 - c.ears * 0.25, side * 0.28, side * (-0.30 - c.ears * 0.85 - twitch));
    }
    for (const L of this.legs) {
      const along = L.back ? 0.02 : 0.31, out = L.back ? 0.13 : 0.14, drop = -0.06;
      a.set(L.x * out, c.hipY + along * sy + drop * cy, c.hipZ + along * cy - drop * sy);
      b.fromArray(c[L.name]);
      d.subVectors(b, a);
      const len = Math.max(0.02, d.length());
      L.leg.position.copy(a); L.leg.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); L.leg.scale.set(1, len, 1);
      L.paw.position.copy(b);
    }
    // now and then the tail of one that sits gives a quick flick
    const beat = (t * 0.5 + s * 2.7) % 6, flick = !calm && beat < 0.4 && (mode === 'type' || mode === 'idle' || mode === 'chat') ? 0.55 * sin(beat / 0.4 * Math.PI * 2) : 0;
    const w = calm ? 0 : sin(t * swaySpeed + s * 4) * sway + flick;
    this.tail.forEach((seg, i) => {
      if (!i) { seg.position.set(0, c.hipY + 0.02, c.hipZ - 0.2); seg.rotation.set(-(Math.PI / 2 - c.lift), 0, 0); seg.rotation.z = c.side * 0.5 + w * 0.5; }
      else seg.rotation.set(c.curl * 0.42 * (c.side > 0.8 ? 0.25 : 1), 0, c.side * 0.5 + w * (0.3 + i * 0.12));
    });
    this.shade.position.y = (floorY / k) + 0.02;
    this.shade.visible = floorY > -0.02;
  }
}
