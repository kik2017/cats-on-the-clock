// The room: a small old public office. Plaster walls with a painted lower half, oak, petrol paint, and in the
// foreground the one door everybody has to queue at: yours. Few things stand about, on purpose.
import * as THREE from 'three';
import { part, mesh, merge, box, soft, ball, rod, cone, canvasTexture, contactShadow, seeded } from './shapes.js';
import { PAINT } from './theme.js';

export const DOOR = { x: -7.35, z: 6.0, yaw: 0.35 };             // your door, turned a little towards the queue
const n = { x: Math.sin(DOOR.yaw), z: Math.cos(DOOR.yaw) }, along = { x: Math.cos(DOOR.yaw), z: -Math.sin(DOOR.yaw) };
const LANE = 7.26, STEP = 1.9, STAGGER = [0, -0.03, -0.08, 0.05, 0.16, -0.08, 0.10, -0.05], LEAN = [0, 0, 0.16, -0.2, 0.05, 0.22, -0.12, 0.1];
// where the waiting cats sit: the first at the door, the others along the front; not quite in a straight line
const along0 = (i, step = STEP) => (i === 0
  ? { x: DOOR.x + n.x * 1.12 + 0.1, z: DOOR.z + n.z * 1.12, yaw: -2.05 }
  : { x: DOOR.x + n.x * 1.12 + 0.12 + i * step, z: LANE + STAGGER[i], yaw: (i === 1 ? -1.3 : -0.92) + LEAN[i] });
// Two plans of the same room. Wide: the teams two by two. Tall, for a picture that is higher than it is wide: a hall
// with one team behind the other and an aisle beside them, from the staff door down to yours; the queue turns up the aisle.
// pantry: where idle cats stand about, with z counted from its own back wall (pantryOf puts it into the room). In the wide plan it is a side
// room to the right, behind nobody and in front of nobody; in the tall one, where there is no width to spare, the strip behind the last team.
// Its places lie in two loose arcs of three, open to a lane, so that whoever has to go can go, however full it is.
// row: so many cats wait in a line along the front, step apart; the rest up the aisle. x0, x1, front: the floor. floor: how far the boards go on in front, for the eye only. back: the back wall for 1, 2, ... rows
// of teams. slots: the places for teams. door: the staff door. more: where "+3 more" stands when the queue is longer.
export const SIGN = 'DEPARTMENT OF CAT AFFAIRS';
export const WIDE = { name: 'wide', x0: -9.7, x1: 9.7, front: 8.7, floor: 8.7, wall: 2.9, back: [-4.2, -10.95], door: 0, spot: i => along0(i), step: STEP, row: 8, more: { x: 8.75, z: 7.35 },
  slots: [{ x: -4.6, z: 0, row: 1 }, { x: 4.6, z: 0, row: 1 }, { x: -4.6, z: -6.75, row: 2 }, { x: 4.6, z: -6.75, row: 2 }],
  windows: [-7.9, -6.75, -5.6, -4.45, -3.3], clock: 0, sign: { x: 4.2, w: 5.6 }, drawers: 7.95, plant: { x: 9.0, z: 7.95 },
  pantry: { side: true, z: -1.7, x0: 9.7, x1: 13.7, depth: 6.9, arcs: [[11.7, 3.0], [11.7, 6.0]], machines: [11.0, 12.5], sign: 11.75, bin: 13.35 } };
export const TALL = { name: 'tall', x0: -9.7, x1: 1.95, front: 8.7, floor: 15, wall: 2.9, back: [-7.7, -14.45, -21.2, -27.95], door: 0.55,
  spot: i => (i < 4 ? along0(i, 2.25) : { x: 1.2 + STAGGER[i], z: LANE - 2.3 * (i - 3), yaw: -0.5 + LEAN[i] }), step: 2.25, row: 4, more: { x: 1.2, z: -3.3 },
  slots: [0, 1, 2, 3].map(i => ({ x: -4.6, z: -6.75 * i, row: i + 1 })),
  windows: [-5.55], clock: -4.5, sign: { x: -1.75, w: 4.4 }, drawers: -2.0, plant: { x: -9.05, z: 3.0 },
  pantry: { x0: -9.7, x1: -0.15, depth: 3.75, arcs: [[-7.6, 2.75], [-2.05, 2.75]], machines: [-8.45, -6.95], sign: -7.7, bin: -9.35 } };
// Everything in the pantry as places of the room. seats: by arc, the middle one first; machines: where a cat stands in front of each
const ARC = [{ x: 0, z: 0, yaw: 0 }, { x: -1.32, z: 0.42, yaw: 1.05 }, { x: 1.32, z: 0.42, yaw: -1.05 }];
export function pantryOf(plan, back) {
  const p = plan.pantry, z = p.z ?? back;
  return { ...p, z0: z, z1: z + p.depth, seats: p.arcs.flatMap(([x, at], arc) => ARC.map(s => ({ arc, x: x + s.x, z: z + at + s.z, yaw: s.yaw }))), machines: p.machines.map(x => ({ x, z: z + 1.52, yaw: Math.PI })) };
}
export const queueSpot = WIDE.spot;
const FONT = 'Bahnschrift, "DIN Alternate", "Gill Sans", system-ui, sans-serif';

const boards = canvasTexture(1024, 1024, (g, w) => {
  const r = seeded(11), rows = 14, h = w / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 400;
    while (x < w) {
      const l = 420 + r() * 380, v = r() - 0.5;
      g.fillStyle = `hsl(${31 + v * 3} ${36 + v * 5}% ${62.5 + v * 4.5}%)`; g.fillRect(x, j * h, l, h);
      g.strokeStyle = 'rgba(92,62,38,.22)'; g.lineWidth = 2; g.strokeRect(x, j * h, l, h);
      x += l;
    }
  }
});
boards.wrapS = boards.wrapT = THREE.RepeatWrapping;

const letters = (text, w, h, { ink = PAINT.ink, paper = null, size = 0.7, spacing = 0 } = {}) => new THREE.MeshBasicMaterial({ transparent: !paper, map: canvasTexture(1024, Math.round(1024 * h / w), (g, W, H) => {
  if (paper) { g.fillStyle = paper; g.fillRect(0, 0, W, H); }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * size}px ${FONT}`; g.letterSpacing = spacing * H + 'px';
  const wide = g.measureText(text).width / (W * 0.97); if (wide > 1) { g.font = `700 ${H * size / wide}px ${FONT}`; g.letterSpacing = spacing * H / wide + 'px'; }
  g.fillText(text, W / 2 + spacing * H / 2, H * 0.55);
}) });

// a door on a hinge in an opening whose face is at z = 0
function doorway(width, height, { leaf, frame, inside, thick = 0.14, panes = false }) {
  const o = new THREE.Group();
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: inside })); beyond.position.set(0, height / 2, -0.10); o.add(beyond);
  o.add(mesh([
    ...[-1, 1].map(s => part(box(thick, height + thick, 0.26), frame, [s * (width + thick) / 2, (height + thick) / 2, 0.03])), part(box(width + thick * 2, thick, 0.26), frame, [0, height + thick / 2, 0.03]),
  ]));
  const hinge = new THREE.Group(); hinge.position.set(-width / 2, 0, 0.02); o.add(hinge);
  const lighter = new THREE.Color(leaf).offsetHSL(0, 0, 0.045);
  hinge.add(mesh([
    part(soft(width - 0.02, height - 0.02, 0.07, 0.015), leaf, [width / 2, height / 2, 0]),
    part(box(width - 0.36, height * 0.40, 0.085), panes ? '#D8E2D6' : lighter, [width / 2, height * 0.70, 0]), part(box(width - 0.36, height * 0.28, 0.085), lighter, [width / 2, height * 0.25, 0]),
    ...(panes ? [part(box(0.04, height * 0.40, 0.095), leaf, [width / 2, height * 0.70, 0])] : []),
    part(ball(0.06, 1), '#D8B35E', [width - 0.13, height * 0.46, 0.085]), part(rod(0.05, 0.05, 0.02, 12), '#D8B35E', [width - 0.13, height * 0.46, 0.045], [Math.PI / 2, 0, 0]),
  ]));
  return { object: o, hinge, open: 0, beyond };
}

// A machine with things a cat would want, all of them made up. It stands with its back at z = 0; its light is a plain warm white,
// as no colour of a state may glow here. All that is not light is one shape.
function machine(x, kind, out, light) {
  const c = kind === 'snacks' ? PAINT.snacks : PAINT.drinks, W = 1.28, H = 1.98, D = 0.72, F = 0.1 + D, put = (g, colour, at, turn, size) => out.push(part(g, colour, [x + at[0], at[1], at[2]], turn, size));
  put(soft(W, H, D, 0.05), c, [0, H / 2 + 0.05, 0.1 + D / 2]); put(box(W - 0.12, 0.1, D - 0.1), PAINT.petrolDeep, [0, 0.05, 0.1 + D / 2]);
  put(box(0.94, 1.2, 0.03), PAINT.petrolDeep, [-0.1, 0.98, F]); light.push(part(new THREE.PlaneGeometry(0.86, 1.12), '#FFF3D6', [x - 0.1, 0.98, F + 0.018]));
  // what it is for, over the glass: a fish, or a mug with a paw's print
  light.push(part(new THREE.PlaneGeometry(1.1, 0.25), '#FFF3D6', [x, 1.79, F + 0.004]));
  if (kind === 'snacks') { put(ball(1, 1), c, [-0.04, 1.79, F + 0.01], [0, 0, 0], [0.19, 0.075, 0.02]); put(cone(0.09, 0.13, 3), c, [0.19, 1.79, F + 0.01], [0, 0, Math.PI / 2], [1, 1, 0.2]); put(ball(0.016, 1), PAINT.paper, [-0.14, 1.80, F + 0.03]); }
  else { put(box(0.2, 0.17, 0.02), c, [-0.02, 1.785, F + 0.01]); put(new THREE.TorusGeometry(0.05, 0.016, 6, 12), c, [0.1, 1.79, F + 0.01]); put(ball(0.035, 1), PAINT.paper, [-0.02, 1.765, F + 0.02], [0, 0, 0], [1.2, 0.9, 0.4]); for (const k of [-1, 0, 1]) put(ball(0.015, 1), PAINT.paper, [-0.02 + k * 0.04, 1.82 - Math.abs(k) * 0.012, F + 0.025]); }
  // four shelves
  for (let j = 0; j < 4; j++) { const y = 0.47 + j * 0.28; put(box(0.88, 0.02, 0.1), PAINT.petrol, [-0.1, y, F + 0.05]);
    for (let i = 0; i < 4; i++) { const at = -0.42 + i * 0.213, z = F + 0.06, tone = (kind === 'snacks' ? ['#D98A4A', '#7E9BB5', '#C9A15A', '#B77F9A'] : ['#C98B5A', '#7FA8A0', '#E4DCC8', '#8C7BA6'])[(i + j) % 4];
      if (kind === 'snacks') {
        if (j === 3) { put(ball(1, 1), tone, [at, y + 0.08, z], [0, 0, 0], [0.075, 0.04, 0.025]); put(cone(0.04, 0.06, 3), tone, [at + 0.08, y + 0.08, z], [0, 0, Math.PI / 2], [1, 1, 0.5]); }      // a dried fish
        else if (j === 2) { put(rod(0.07, 0.07, 0.07, 12), tone, [at, y + 0.045, z]); put(rod(0.055, 0.055, 0.008, 12), PAINT.paper, [at, y + 0.084, z]); }      // a tin
        else if (j === 1) { put(ball(1, 1), tone, [at, y + 0.055, z], [0, 0, 0], [0.075, 0.045, 0.04]); for (const s of [-1, 1]) put(ball(0.02, 1), tone, [at - 0.045, y + 0.1, z + s * 0.02]); put(box(0.07, 0.01, 0.01), tone, [at + 0.09, y + 0.05, z]); }      // a sugar mouse
        else { put(soft(0.13, 0.17, 0.05, 0.02), tone, [at, y + 0.095, z]); put(ball(1, 0), PAINT.paper, [at, y + 0.095, z + 0.03], [0, 0, 0], [0.04, 0.025, 0.008]); }      // a bag of crunchies
      } else if (j === 0 || j === 3) { put(box(0.11, 0.13, 0.08), tone, [at, y + 0.075, z]); put(cone(0.078, 0.06, 4), PAINT.paper, [at, y + 0.165, z], [0, Math.PI / 4, 0]); }      // a carton of milk
      else { put(rod(0.045, 0.05, 0.13, 10), tone, [at, y + 0.075, z]); put(rod(0.018, 0.035, 0.05, 8), tone, [at, y + 0.165, z]); put(rod(0.02, 0.02, 0.018, 8), PAINT.petrolDeep, [at, y + 0.195, z]); }      // a bottle
    } }
  // buttons, a slot, and the flap where it comes out
  put(box(0.15, 0.3, 0.02), PAINT.petrolDeep, [0.5, 1.2, F]); for (let k = 0; k < 6; k++) put(ball(0.02, 0), PAINT.paper, [0.47 + (k % 2) * 0.06, 1.28 - Math.floor(k / 2) * 0.075, F + 0.015]);
  put(box(0.04, 0.1, 0.02), '#D8B35E', [0.5, 0.95, F]); put(box(0.7, 0.16, 0.03), PAINT.petrolDeep, [-0.1, 0.22, F]);
}

// your office from outside: a front with the door in it and YOU over it. The room has it, and so has Cat CCTV
export function yourFront() {
  const w = 4.0, yw = 1.42, yh = 1.95, yH = 2.12, HALF = 1.05, front = new THREE.Group();
  const q = [], side = (w - yw) / 2;
  for (const s of [-1, 1]) { const x = s * (w + yw) / 4; q.push(part(box(side, HALF, 0.16), PAINT.dado, [x, HALF / 2, -0.08]), part(box(side, yH - HALF, 0.16), PAINT.wall, [x, (yH + HALF) / 2, -0.08]), part(box(side, 0.055, 0.21), PAINT.petrol, [x, HALF, -0.075]), part(box(side, 0.13, 0.21), PAINT.petrol, [x, 0.065, -0.075]), part(box(side, 0.06, 0.2), PAINT.petrol, [x, yH + 0.03, -0.08])); }
  front.add(mesh(q));
  const door = doorway(yw, yh, { leaf: PAINT.petrol, frame: PAINT.petrolDeep, inside: '#F3E2B8', thick: 0.17 }); front.add(door.object);
  const sw = 1.62, sh = 0.62, sy = yh + 0.17 + sh / 2 + 0.05;
  front.add(mesh([part(soft(sw + 0.12, sh + 0.12, 0.10, 0.02), PAINT.petrolDeep, [0, sy, 0.05])]));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), letters('YOU', sw, sh, { paper: PAINT.paper, ink: PAINT.petrolDeep, size: 0.86, spacing: 0.10 })); plate.position.set(0, sy, 0.105); plate.userData.own = true; front.add(plate);
  return { object: front, door, w };
}

export class Room {
  constructor(plan = WIDE, sign = SIGN) {
    this.plan = plan;
    const ROOM = plan, o = this.object = new THREE.Group(), W = ROOM.x1 - ROOM.x0, cx = (ROOM.x0 + ROOM.x1) / 2, H = ROOM.wall, HALF = 1.05;
    this.back = ROOM.back[0]; this.run = 0;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(W, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: boards })); this.floor.receiveShadow = true; o.add(this.floor);
    this.slab = mesh([part(box(W + 0.36, 0.32, 1), PAINT.petrol, [-0.06, -0.165, 0])]); o.add(this.slab);
    // boards worn by paws in front of your door
    const worn = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTexture(512, 256, (g, w, h) => {
      const r = seeded(8), soft = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h / 2);
      soft.addColorStop(0, 'rgba(70,45,28,.20)'); soft.addColorStop(1, 'rgba(70,45,28,0)');
      g.fillStyle = soft; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) { const x = w * (0.2 + r() * 0.6), y = h * (0.2 + r() * 0.6), l = 10 + r() * 34, q = r() * 0.8 - 0.4; g.strokeStyle = `rgba(70,45,28,${0.10 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + l * q); g.stroke(); }
    }) })); worn.position.set(DOOR.x + n.x * 0.9, 0.006, DOOR.z + n.z * 0.9); worn.rotation.y = DOOR.yaw; worn.userData.own = true; o.add(worn);

    // back wall: painted lower half, a row of high windows, one plain door for the staff
    const back = this.backWall = new THREE.Group(); o.add(back);
    const dw = 1.2, dh = 1.75, p = [], seg = (x0, x1, y0, y1, c) => p.push(part(box(x1 - x0, y1 - y0, 0.2), c, [(x0 + x1) / 2, (y0 + y1) / 2, -0.1]));
    const dx = plan.door;
    for (const [a, b] of [[ROOM.x0 - 0.2, dx - dw / 2], [dx + dw / 2, ROOM.x1]]) { seg(a, b, 0, HALF, PAINT.dado); seg(a, b, HALF, H, PAINT.wall); p.push(part(box(b - a, 0.055, 0.25), PAINT.petrol, [(a + b) / 2, HALF, -0.095]), part(box(b - a, 0.13, 0.25), PAINT.petrol, [(a + b) / 2, 0.065, -0.095])); }
    seg(dx - dw / 2, dx + dw / 2, dh, H, PAINT.wall);
    p.push(part(box(W + 0.2, 0.05, 0.22), PAINT.petrol, [cx - 0.1, H + 0.025, -0.1]));
    back.add(mesh(p));
    this.staff = doorway(dw, dh, { leaf: PAINT.dado, frame: PAINT.petrol, inside: '#22302F', thick: 0.08 }); this.staff.beyond.position.z = -1.45; this.staff.object.position.x = dx; back.add(this.staff.object);
    back.add(mesh([part(box(dw, 0.04, 1.4), '#7D6A55', [dx, -0.02, -0.8])]));
    const glass = [], bars = [];
    for (const x of plan.windows) {
      glass.push(part(new THREE.PlaneGeometry(0.9, 1.15), '#DCE6DA', [x, 2.02, 0.008]));
      for (const s of [-1, 1]) bars.push(part(box(0.06, 1.27, 0.07), PAINT.petrol, [x + s * 0.48, 2.02, 0.02]));
      for (const y of [1.41, 2.22, 2.63]) bars.push(part(box(1.0, y === 2.22 ? 0.04 : 0.06, 0.07), PAINT.petrol, [x, y, 0.02]));
    }
    back.add(new THREE.Mesh(mesh(glass).geometry, new THREE.MeshBasicMaterial({ vertexColors: true })), mesh(bars));
    // the name of the house, and the clock, which tells the real time of day
    const title = this.title = new THREE.Mesh(new THREE.PlaneGeometry(plan.sign.w, 0.42)); this.setSign(sign); title.position.set(plan.sign.x, 2.36, 0.012); title.userData.own = true; back.add(title);
    const kx = plan.clock, ky = 2.36;
    back.add(mesh([part(rod(0.30, 0.30, 0.07, 32), PAINT.petrol, [kx, ky, 0.03], [Math.PI / 2, 0, 0]), part(rod(0.255, 0.255, 0.02, 32), PAINT.paper, [kx, ky, 0.07], [Math.PI / 2, 0, 0]), ...Array.from({ length: 12 }, (_, i) => part(box(0.018, i % 3 ? 0.03 : 0.055, 0.01), PAINT.petrol, [kx + Math.sin(i * Math.PI / 6) * 0.21, ky + Math.cos(i * Math.PI / 6) * 0.21, 0.083], [0, 0, -i * Math.PI / 6]))]));
    this.hands = [[0.12, 0.028], [0.185, 0.018]].map(([l, w]) => { const m = mesh([part(box(w, l, 0.01), PAINT.ink, [0, l / 2, 0])], { cast: false }); m.position.set(kx, ky, 0.09); back.add(m); return m; });
    // a wall of card drawers: the one big piece of furniture
    const drawers = [part(soft(2.5, 1.62, 0.5, 0.02), PAINT.walnut, [0, 0.81, 0.28])], cards = new THREE.Group(); cards.position.x = plan.drawers; back.add(cards);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const x = -1.01 + i * 0.404, y = 0.25 + j * 0.29; drawers.push(part(box(0.36, 0.245, 0.04), PAINT.oak, [x, y, 0.53]), part(box(0.15, 0.075, 0.02), PAINT.paper, [x, y + 0.035, 0.555]), part(box(0.10, 0.022, 0.03), '#C9A860', [x, y - 0.055, 0.56])); }
    cards.add(mesh(drawers)); const ds = contactShadow(3.4, 1.7); ds.position.set(0, 0.021, 0.35); cards.add(ds);

    // left wall
    const left = this.leftWall = new THREE.Group(); o.add(left);
    this.leftPart = mesh([part(box(0.2, HALF, 1), PAINT.dado, [ROOM.x0 - 0.1, HALF / 2, 0]), part(box(0.2, H - HALF, 1), PAINT.wall, [ROOM.x0 - 0.1, (H + HALF) / 2, 0]), part(box(0.25, 0.055, 1.003), PAINT.petrol, [ROOM.x0 - 0.095, HALF, 0]), part(box(0.25, 0.13, 1.003), PAINT.petrol, [ROOM.x0 - 0.095, 0.065, 0]), part(box(0.22, 0.05, 1.003), PAINT.petrol, [ROOM.x0 - 0.1, H + 0.025, 0])]);
    left.add(this.leftPart);

    // your office: a front with the door in it, low rails behind, and a very large empty chair
    const you = yourFront(), front = you.object, w = you.w; this.yours = you.door; front.position.set(DOOR.x, 0, DOOR.z); front.rotation.y = DOOR.yaw; o.add(front);
    const A = { x: DOOR.x - along.x * w / 2, z: DOOR.z - along.z * w / 2 }, B = { x: DOOR.x + along.x * w / 2, z: DOOR.z + along.z * w / 2 }, zb = 3.95;
    o.add(mesh([
      part(box(0.12, 0.72, B.z - zb), PAINT.dado, [B.x - 0.06, 0.36, (B.z + zb) / 2]), part(box(0.18, 0.05, B.z - zb + 0.06), PAINT.petrol, [B.x - 0.06, 0.745, (B.z + zb) / 2]),
      part(box(B.x - ROOM.x0, 0.72, 0.12), PAINT.dado, [(B.x + ROOM.x0) / 2, 0.36, zb]), part(box(B.x - ROOM.x0, 0.05, 0.18), PAINT.petrol, [(B.x + ROOM.x0) / 2, 0.745, zb]),
      part(soft(0.95, 1.05, 0.22, 0.09), PAINT.walnut, [-7.6, 1.32, 4.42], [-0.1, 0.5, 0]), part(soft(1.0, 0.2, 0.95, 0.08), PAINT.walnut, [-7.45, 0.85, 4.85], [0, 0.5, 0]), part(rod(0.07, 0.07, 0.75, 8), PAINT.petrolDeep, [-7.45, 0.4, 4.85]),
    ]));
    // the runner reaches one place past the last one waiting
    this.runner = mesh([part(box(1, 0.022, 1.5), PAINT.runnerEdge, [0.5, 0.011, 0]), part(box(1, 0.026, 1.3), PAINT.runner, [0.5, 0.013, 0])], { cast: false }); this.runner.position.set(queueSpot(0).x - 1.0, 0, LANE); o.add(this.runner);
    this.runEnd = mesh([part(box(0.1, 0.024, 1.5), PAINT.runnerEdge, [0, 0.0145, 0])], { cast: false }); o.add(this.runEnd);

    // the pantry: tiles on the floor, two machines, a bin and its name on the wall; as a side room it has a floor and a wall of its own
    const P = plan.pantry, nook = this.nook = new THREE.Group(), things = [], light = [], pw = P.x1 - P.x0, mid = (P.x0 + P.x1) / 2; o.add(nook);
    const tiles = canvasTexture(256, 256, (g, s) => { g.fillStyle = PAINT.tile; g.fillRect(0, 0, s, s); g.fillStyle = PAINT.tileDark; for (const [x, y] of [[0, 0], [1, 1]]) g.fillRect(x * s / 2, y * s / 2, s / 2, s / 2); g.strokeStyle = 'rgba(60,60,50,.18)'; g.lineWidth = 3; for (const k of [0, 0.5, 1]) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, s); g.moveTo(0, k * s); g.lineTo(s, k * s); g.stroke(); } });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(pw / 1.3, P.depth / 1.3);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(pw, P.depth).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tiles })); ground.position.set(mid, 0.008, P.depth / 2); ground.receiveShadow = true; ground.userData.own = true; nook.add(ground);
    if (P.side) {
      nook.add(mesh([part(box(pw, 0.32, P.depth + 0.2), PAINT.petrol, [mid + 0.18, -0.177, P.depth / 2 - 0.05])]));
      things.push(part(box(pw + 0.1, HALF, 0.2), PAINT.dado, [mid + 0.05, HALF / 2, -0.1]), part(box(pw + 0.1, H - HALF, 0.2), PAINT.wall, [mid + 0.05, (H + HALF) / 2, -0.1]), part(box(pw + 0.1, 0.055, 0.25), PAINT.petrol, [mid + 0.05, HALF, -0.095]), part(box(pw + 0.1, 0.13, 0.25), PAINT.petrol, [mid + 0.05, 0.065, -0.095]), part(box(pw + 0.1, 0.05, 0.22), PAINT.petrol, [mid + 0.05, H + 0.025, -0.1]));
    } else things.push(part(box(0.07, 0.012, P.depth), PAINT.oakDeep, [P.x1, 0.006, P.depth / 2]), part(box(pw, 0.012, 0.07), PAINT.oakDeep, [mid, 0.006, P.depth]));
    machine(P.machines[0], 'snacks', things, light); machine(P.machines[1], 'drinks', things, light);
    things.push(part(rod(0.17, 0.14, 0.5, 12), PAINT.petrol, [P.bin, 0.25, 0.32]), part(rod(0.18, 0.18, 0.04, 12), PAINT.petrolDeep, [P.bin, 0.52, 0.32]));
    this.nookWall = new THREE.Group(); nook.add(this.nookWall); this.nookWall.add(mesh(things), new THREE.Mesh(merge(light), new THREE.MeshBasicMaterial({ vertexColors: true })));
    for (const x of P.machines) { const s = contactShadow(1.9, 1.5); s.position.set(x, 0.021, 0.55); nook.add(s); }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), letters('PANTRY', 1.9, 0.36, { ink: PAINT.petrol, size: 0.86, spacing: 0.10 })); plate.position.set(P.sign, 2.42, 0.012); plate.userData.own = true; this.nookWall.add(plate);

    // one plant, a big one
    const r = seeded(4), leaves = [part(rod(0.46, 0.34, 0.62, 14), PAINT.petrol, [0, 0.31, 0]), part(rod(0.41, 0.41, 0.02, 14), '#4A3A2C', [0, 0.62, 0])];
    for (let i = 0; i < 13; i++) { const a = i * 2.4, t = 0.18 + 0.75 * i / 13, l = 1.5 - i * 0.05 + r() * 0.2; leaves.push(part(cone(0.17, l, 4), ['#57745A', '#4B6850', '#658264'][i % 3], [Math.sin(a) * Math.sin(t) * l * 0.5, 0.6 + Math.cos(t) * l * 0.5, Math.cos(a) * Math.sin(t) * l * 0.5], [t * Math.cos(a), 0, -t * Math.sin(a)], [1, 1, 0.5])); }
    const plant = new THREE.Group(); plant.add(mesh(leaves), contactShadow(1.9, 1.9)); plant.position.set(plan.plant.x, 0, plan.plant.z); o.add(plant);

    this.fixed = [{ x0: ROOM.x0, x1: B.x + 0.1, z0: zb - 0.1, z1: DOOR.z + 0.55 }, { x0: plan.plant.x - 0.55, x1: plan.plant.x + 0.55, z0: plan.plant.z - 0.5, z1: plan.plant.z + 0.5 }];
    this.place();
  }
  setSign(words) { const was = this.title.material; this.title.material = letters(words, this.plan.sign.w, 0.42, { ink: PAINT.petrol, size: 0.86, spacing: 0.10 }); was?.map?.dispose(); was?.dispose(); }      // painted, so it can only ever be letters
  setRows(rows) { this.want = this.plan.back[rows - 1]; }
  get pantry() { return pantryOf(this.plan, this.want); }
  obstacles() {
    const z = this.want, x = this.plan.drawers, p = this.pantry, all = [...this.fixed, { x0: x - 1.35, x1: x + 1.35, z0: z, z1: z + 0.6 }, { x0: p.machines[0].x - 0.66, x1: p.machines[1].x + 0.66, z0: p.z0, z1: p.z0 + 0.84 }, { x0: p.bin - 0.18, x1: p.bin + 0.18, z0: p.z0, z1: p.z0 + 0.5 }];
    if (p.side) all.push({ x0: p.x0 + 0.04, x1: p.x1 + 1, z0: z - 2, z1: p.z0 }, { x0: p.x0 + 0.04, x1: p.x1 + 1, z0: p.z1 + 0.04, z1: this.plan.front + 1 });      // beside the side room there is no floor
    return all;
  }
  place() {
    const ROOM = this.plan, z = this.back, d = ROOM.floor - z, m = (ROOM.floor + z) / 2, W = ROOM.x1 - ROOM.x0;
    this.floor.scale.z = d; this.floor.position.set((ROOM.x0 + ROOM.x1) / 2, 0, m);
    const uv = this.floor.geometry.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (i % 2) * W / 7, i < 2 ? d / 7 : 0);
    uv.needsUpdate = true;
    this.slab.scale.set(1, 1, d + 0.2); this.slab.position.set((ROOM.x0 + ROOM.x1) / 2, -0.012, m - 0.05);
    this.backWall.position.z = z; this.nook.position.z = ROOM.pantry.z ?? z;
    this.leftPart.scale.z = d - 0.02; this.leftPart.position.z = m - 0.01;
  }
  update(dt, waiting, answered, staffBusy, camera, calm = false) {
    this.want ??= this.back;
    if (Math.abs(this.want - this.back) > 0.01) { this.back += (this.want - this.back) * Math.min(1, dt * 3.2); this.place(); }
    else if (this.back !== this.want) { this.back = this.want; this.place(); }
    const swing = (door, want, by) => { door.open += (want - door.open) * (calm ? 1 : Math.min(1, dt * 6)); door.hinge.rotation.y = door.open * by; };
    swing(this.staff, staffBusy ? 1 : 0, 1.7); swing(this.yours, answered ? 1 : 0, -0.7);
    const places = Math.min(this.plan.row, waiting + 1), want = 1.75 + (places - 1) * this.plan.step;
    this.run += (want - this.run) * (calm || !this.run ? 1 : Math.min(1, dt * 2.5));
    this.runner.scale.x = this.run; this.runEnd.position.set(this.runner.position.x + this.run - 0.05, 0, LANE);
    if (camera) { this.backWall.visible = camera.position.z > this.back - 0.2; this.nookWall.visible = camera.position.z > this.nook.position.z - 0.2; this.leftWall.visible = camera.position.x > this.plan.x0 - 0.2; }
    const now = new Date();
    this.hands[0].rotation.z = -(now.getHours() % 12 + now.getMinutes() / 60) * Math.PI / 6; this.hands[1].rotation.z = -now.getMinutes() * Math.PI / 30;
  }
}
