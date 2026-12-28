// A desk with a laptop and a chair. The cat sits at -z and looks to +z. One light says the state: the round mark on
// the back of the laptop's lid, or a cross when the work failed. Nothing else on a desk is lit.
import * as THREE from 'three';
import { part, mesh, merge, solid, box, soft, ball, rod, canvasTexture, contactShadow, seeded, shared } from './shapes.js';
import { STATUS, PAINT } from './theme.js';

export const TOP = 0.76, SEAT = 0.46;
export const SEAT_Z = -0.66, STAND_Z = -1.28;   // where the cat sits, and where it stands before hopping up
const lit = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, new THREE.MeshBasicMaterial({ color: v })]));
const off = new THREE.MeshLambertMaterial({ color: '#7E8A86' });
// small and in the corner for the ordinary states, so that a wait or a failure stands out among them
const small = merge([part(new THREE.CircleGeometry(0.062, 20), '#fff', [0.185, 0.095, 0])]), disc = merge([part(new THREE.CircleGeometry(0.118, 24), '#fff')]);
const cross = merge([1, -1].map(s => part(new THREE.PlaneGeometry(0.36, 0.085), '#fff', [0, 0, 0], [0, 0, s * Math.PI / 4])));
// the plate on the front of the desk says which tool the session runs in. Not on the lid: a cat that is done sleeps on that
const round = (r, z, c) => part(rod(r, r, 0.02, 28), c, [0, 0, z], [Math.PI / 2, 0, 0]), square = (w, z, c) => part(box(w, w, 0.02), c, [0, 0, z]);
const PLATES = { claude: merge([round(0.165, 0, PAINT.ink), round(0.138, 0.008, PAINT.paper)]), codex: merge([square(0.31, 0, PAINT.paper), square(0.245, 0.008, PAINT.ink)]) };
const code = canvasTexture(256, 176, (g, w, h) => {
  g.fillStyle = PAINT.ink; g.fillRect(0, 0, w, h);
  const r = seeded(5);
  g.fillStyle = STATUS.working;
  for (let y = 14; y < h; y += 18) { const x = 14 + Math.floor(r() * 3) * 20; g.globalAlpha = 0.55 + r() * 0.45; g.fillRect(x, y, 30 + r() * (w - x - 60), 7); }
});
code.wrapT = THREE.RepeatWrapping;
const screens = { on: new THREE.MeshBasicMaterial({ map: code }), failed: new THREE.MeshBasicMaterial({ color: '#C22F48' }), off: new THREE.MeshBasicMaterial({ color: '#2B3A39' }) };
for (const g of [small, disc, cross, ...Object.values(PLATES)]) shared(g);
export const scrollCode = t => { code.offset.y = -(t * 0.12) % 1; };

// The stack of paper is data: one bundle for each step of model.js's PAPER. No other paper lies in the room.
const PAPERS = [null, ...[1, 2, 3, 4, 5].map(n => shared(merge(Array.from({ length: n }, (_, i) => [
  part(box(0.25, 0.046, 0.31), i % 2 ? '#D9CAA8' : '#F7F0DF', [0, 0.024 + i * 0.052, 0], [0, [0.05, -0.09, 0.07, -0.04, 0.1][i], 0]), part(box(0.255, 0.048, 0.05), PAINT.petrol, [0, 0.024 + i * 0.052, 0], [0, [0.05, -0.09, 0.07, -0.04, 0.1][i], 0]),
]).flat())))];
export class Desk {
  constructor(lead, team) {
    const o = this.object = new THREE.Group(), w = this.w = lead ? 2.2 : 1.36, d = this.d = lead ? 0.9 : 0.72;
    this.lead = lead; this.grow = 0;
    const top = lead ? PAINT.walnut : PAINT.oak, body = lead ? PAINT.walnutDeep : PAINT.oakDeep, parts = [];
    if (lead) {
      // solid down to the floor, with three panels
      parts.push(part(soft(w, 0.10, d, 0.02), top, [0, TOP - 0.05, 0]), part(box(w - 0.14, TOP - 0.1, 0.08), body, [0, (TOP - 0.1) / 2, d / 2 - 0.12]));
      for (const s of [-1, 1]) parts.push(part(box(0.46, TOP - 0.1, d - 0.14), body, [s * (w / 2 - 0.30), (TOP - 0.1) / 2, 0]));
      for (const x of [-0.68, 0, 0.68]) parts.push(part(box(0.58, 0.42, 0.03), top, [x, 0.35, d / 2 - 0.075]));
      parts.push(part(rod(0.055, 0.05, 0.11, 12), PAINT.paper, [-0.82, TOP + 0.055, 0.12]), part(rod(0.044, 0.044, 0.012, 12), '#4A3324', [-0.82, TOP + 0.108, 0.12]));
    } else {
      // a school-desk shape: two side boards and a drawer rail
      parts.push(part(soft(w, 0.065, d, 0.02), top, [0, TOP - 0.032, 0]), part(box(w - 0.16, 0.17, 0.05), body, [0, TOP - 0.15, d / 2 - 0.1]));
      for (const s of [-1, 1]) parts.push(part(box(0.055, TOP - 0.06, d - 0.14), body, [s * (w / 2 - 0.10), (TOP - 0.06) / 2, 0]));
    }
    // chair
    if (lead) {
      parts.push(part(soft(0.72, 0.13, 0.62, 0.04), team.cloth, [0, SEAT - 0.065, SEAT_Z]), part(soft(0.78, 0.84, 0.12, 0.05), team.cloth, [0, SEAT + 0.38, SEAT_Z - 0.38], [-0.10, 0, 0]));
      for (const s of [-1, 1]) parts.push(part(soft(0.08, 0.07, 0.5, 0.03), PAINT.walnutDeep, [s * 0.41, SEAT + 0.16, SEAT_Z]), part(box(0.05, 0.2, 0.05), PAINT.walnutDeep, [s * 0.41, SEAT + 0.05, SEAT_Z + 0.15]));
    } else parts.push(part(rod(0.27, 0.27, 0.07, 14), PAINT.oakDeep, [0, SEAT - 0.035, SEAT_Z]));
    parts.push(part(rod(0.035, 0.035, SEAT - 0.08, 6), PAINT.petrol, [0, (SEAT - 0.08) / 2, SEAT_Z]), part(rod(0.05, 0.24, 0.05, 10), PAINT.petrol, [0, 0.03, SEAT_Z]));
    o.add(mesh(parts));
    const shade = contactShadow(w * 1.3, d * 2); shade.position.z = 0.02; o.add(shade);
    const under = contactShadow(0.9, 0.9, 0.021); under.position.z = SEAT_Z; o.add(under);

    // laptop
    const lap = this.laptop = new THREE.Group(); lap.position.set(0, TOP, 0.03); lap.scale.setScalar(lead ? 1.26 : 1.12); o.add(lap);
    lap.add(mesh([part(soft(0.56, 0.03, 0.36, 0.012), '#C6C9BE', [0, 0.015, 0]), part(box(0.46, 0.006, 0.17), '#5D6B67', [0, 0.031, -0.04])]));
    this.lid = new THREE.Group(); this.lid.position.set(0, 0.03, 0.17); lap.add(this.lid);
    this.lid.add(mesh([part(soft(0.56, 0.38, 0.022, 0.01), '#253D39', [0, 0.19, 0.012])]));
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.33), screens.off); this.screen.position.set(0, 0.195, -0.001); this.screen.rotation.y = Math.PI; this.lid.add(this.screen);
    this.light = new THREE.Mesh(disc, off); this.light.position.set(0, 0.19, 0.0245); this.lid.add(this.light);
    this.lidAngle = 0;
    this.plate = new THREE.Mesh(PLATES.claude, solid); this.plate.visible = false; this.plate.receiveShadow = true;
    this.plate.position.set(0, lead ? 0.37 : TOP - 0.22, d / 2 + (lead ? -0.045 : 0.012)); if (lead) this.plate.scale.set(1.2, 1.2, 1); o.add(this.plate);
    this.paper = new THREE.Mesh(PAPERS[1], solid); this.paper.visible = false; this.paper.castShadow = this.paper.receiveShadow = true; this.paper.position.set(w / 2 - (lead ? 0.3 : 0.17), TOP, 0.02); o.add(this.paper);
    this.bundles = 0; this.pop = 0;
    // smoke from a failed machine
    this.smoke = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(ball(0.1, 1), new THREE.MeshLambertMaterial({ color: '#5E6664', flatShading: true, transparent: true })); m.userData.own = true; m.visible = false; o.add(m); return m; });
    o.scale.setScalar(0.001);
    this.set('idle');
  }
  setApp(app) {
    const g = Object.hasOwn(PLATES, app ?? '') ? PLATES[app] : null;
    this.plate.visible = !!g; if (g) this.plate.geometry = g;
  }
  setPaper(n) {      // n: bundles, 0 when there is no figure
    if (n === this.bundles) return;
    this.pop = this.bundles && n > this.bundles ? 1 : 0; this.bundles = n; this.paper.visible = n > 0; if (n) this.paper.geometry = PAPERS[n];
  }
  set(status) {
    this.status = status;
    this.light.geometry = status === 'failed' ? cross : status === 'waiting' ? disc : small;
    this.light.material = status === 'idle' || status === 'done' ? off : lit[status];
    this.screen.material = status === 'working' ? screens.on : status === 'failed' ? screens.failed : screens.off;
  }
  update(dt, t, there) {
    this.grow = Math.min(1, Math.max(0, this.grow + (there ? dt : -dt) * 2.2));
    const g = this.grow; this.object.scale.setScalar(Math.max(0.001, there ? 1 + 1.7 * (g - 1) ** 3 + 0.7 * (g - 1) ** 2 : g));
    const want = this.status === 'done' ? -Math.PI / 2 + 0.03 : 0.30;     // shut, or open leaning away from the cat
    this.lidAngle += (want - this.lidAngle) * Math.min(1, dt * 6);
    this.lid.rotation.x = this.lidAngle;
    if (this.pop) { this.pop = Math.max(0, this.pop - dt * 3); this.paper.scale.y = 1 + 0.25 * Math.sin(this.pop * Math.PI); }
    this.smoke.forEach((m, i) => {
      m.visible = this.status === 'failed';
      if (!m.visible) return;
      const q = (t * 0.32 + i / 4) % 1;
      m.position.set(0.44 + 0.10 * Math.sin(q * 5 + i * 2), TOP + 0.12 + q * 1.35, 0.05);
      m.scale.setScalar(0.5 + q * 1.5); m.material.opacity = 0.75 * (1 - q) * Math.min(1, q * 8);
    });
  }
}
