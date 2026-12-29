// Small helpers: simple shapes, painted by vertex colour and merged, so a whole desk is one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

export const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const tint = new THREE.Color();

// at: [x, y, z], turn: [x, y, z] radians, size: number or [x, y, z]
export function part(geometry, colour, at = [0, 0, 0], turn = [0, 0, 0], size = 1) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.deleteAttribute('uv');
  const s = typeof size === 'number' ? [size, size, size] : size;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...s)));
  g.computeVertexNormals();
  tint.set(colour);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const merge = parts => mergeGeometries(parts);
export function mesh(parts, { cast = true, receive = true, material = solid } = {}) {
  const m = new THREE.Mesh(Array.isArray(parts) ? merge(parts) : parts, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
// What leaves the room for good gives its shapes back, or the graphics memory keeps them. Shapes that many things share stay.
export const shared = geometry => { geometry.userData.shared = true; return geometry; };
export function scrap(object) { object.removeFromParent(); object.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } }); }
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const soft = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, detail = 2) => new THREE.IcosahedronGeometry(r, detail);
export const rod = (r1, r2, h, sides = 10) => new THREE.CylinderGeometry(r1, r2, h, sides);
export const cone = (r, h, sides = 6) => new THREE.ConeGeometry(r, h, sides);

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// a round soft spot, used for contact shadows under things and for the glow of a lamp
const spot = canvasTexture(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(0.7, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
const flat = shared(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
const shadeMaterial = new THREE.MeshBasicMaterial({ map: spot, color: '#2A2A20', transparent: true, opacity: 0.36, depthWrite: false });
export function contactShadow(w, d, y = 0.02) {
  const m = new THREE.Mesh(flat, shadeMaterial);
  m.scale.set(w, 1, d); m.position.y = y; m.renderOrder = 1;
  return m;
}
export function glowSpot(w, d, y = 0.03) {
  const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: spot, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.scale.set(w, 1, d); m.position.y = y; m.renderOrder = 2;
  return m;
}
export function glowBall(size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}
// The things in the machines, standing on y = 0, about 0.15 high: on the shelves, on their way out and at a cat's mouth
const cream = '#FFF5DE', GOODS = {
  fish: t => [part(ball(1, 1), t, [0, 0.045, 0], [0, 0, 0], [0.075, 0.04, 0.025]), part(cone(0.04, 0.06, 3), t, [0.08, 0.045, 0], [0, 0, Math.PI / 2], [1, 1, 0.5])],
  tin: t => [part(rod(0.07, 0.07, 0.07, 12), t, [0, 0.035, 0]), part(rod(0.055, 0.055, 0.008, 12), cream, [0, 0.074, 0])],
  mouse: t => [part(ball(1, 1), t, [0, 0.045, 0], [0, 0, 0], [0.075, 0.045, 0.04]), ...[-1, 1].map(s => part(ball(0.02, 1), t, [-0.045, 0.09, s * 0.02])), part(box(0.07, 0.01, 0.01), t, [0.09, 0.04, 0])],
  bag: t => [part(soft(0.13, 0.17, 0.05, 0.02), t, [0, 0.085, 0]), part(ball(1, 0), cream, [0, 0.085, 0.03], [0, 0, 0], [0.04, 0.025, 0.008])],
  milk: t => [part(box(0.11, 0.13, 0.08), t, [0, 0.065, 0]), part(cone(0.078, 0.06, 4), cream, [0, 0.155, 0], [0, Math.PI / 4, 0])],
  bottle: t => [part(rod(0.045, 0.05, 0.13, 10), t, [0, 0.065, 0]), part(rod(0.018, 0.035, 0.05, 8), t, [0, 0.155, 0]), part(rod(0.02, 0.02, 0.018, 8), '#1B3836', [0, 0.185, 0])],
  can: t => [part(rod(0.048, 0.048, 0.14, 12), t, [0, 0.07, 0]), part(rod(0.04, 0.046, 0.012, 12), '#D8D3DE', [0, 0.146, 0]), part(ball(1, 0), cream, [0, 0.075, 0.046], [0, 0, 0], [0.03, 0.018, 0.008])],
  cup: t => [part(rod(0.055, 0.04, 0.12, 12), t, [0, 0.06, 0]), part(rod(0.06, 0.06, 0.016, 12), '#523426', [0, 0.128, 0]), part(rod(0.007, 0.007, 0.08, 6), '#2E6F78', [0.015, 0.165, 0], [0, 0, -0.25])],
};
export const good = (id, tone) => GOODS[id](tone);
const made = new Map();
export function treatMesh({ id, tone }) { if (!made.has(id)) made.set(id, shared(merge(good(id, tone)))); return mesh(made.get(id)); }
// What cats in the pantry talk about: a bubble with a small picture in it. Pictures only, never a letter, as nobody said it.
const TALK = [
  g => { for (const x of [-32, 0, 32]) { g.beginPath(); g.arc(x, 0, 10, 0, 7); g.fill(); } },
  g => { g.beginPath(); g.ellipse(-8, 0, 34, 18, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(20, 0); g.lineTo(46, -19); g.lineTo(46, 19); g.fill(); g.fillStyle = '#FFF9EC'; g.beginPath(); g.arc(-26, -4, 4, 0, 7); g.fill(); },
  g => { g.fillRect(-28, -18, 40, 42); g.lineWidth = 8; g.beginPath(); g.arc(14, 2, 13, -1.4, 1.4); g.stroke(); g.lineWidth = 5; for (const x of [-18, -2]) { g.beginPath(); g.moveTo(x, -25); g.quadraticCurveTo(x + 8, -31, x, -38); g.stroke(); } },
  g => { g.beginPath(); g.arc(-4, 0, 27, 0, 7); g.fill(); g.strokeStyle = '#FFF9EC'; g.lineWidth = 4; for (const k of [-12, 0, 12]) { g.beginPath(); g.arc(-4 + k, k - 22, 30, 0.7, 2.4); g.stroke(); } g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(16, 18); g.quadraticCurveTo(34, 32, 46, 18); g.stroke(); },
  g => { g.beginPath(); g.ellipse(0, 12, 19, 15, 0, 0, 7); g.fill(); for (const [x, y] of [[-26, -4], [-10, -19], [10, -19], [26, -4]]) { g.beginPath(); g.ellipse(x, y, 8, 11, x / 60, 0, 7); g.fill(); } },
  // a heart, for one that has been given something; nobody talks about that
  g => { g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(-58, -4, -30, -44, 0, -16); g.bezierCurveTo(30, -44, 58, -4, 0, 34); g.fill(); },
];
export const GLAD = TALK.length - 1, TALKS = GLAD;
const bubbles = [];
export function bubble(i) {
  return (bubbles[i] ??= new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: canvasTexture(192, 160, (g, w) => {
    const shape = grow => { g.beginPath(); g.ellipse(w / 2, 62, 82 + grow, 54 + grow, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(w / 2 - 18 - grow, 104); g.lineTo(w / 2 + 18 + grow, 104); g.lineTo(w / 2, 142 + grow * 1.6); g.fill(); };
    g.fillStyle = '#244744'; shape(6); g.fillStyle = '#FFF9EC'; shape(0);
    g.translate(w / 2, 62); g.fillStyle = g.strokeStyle = '#244744'; g.lineCap = 'round'; TALK[i](g);
  }) }));
}
export const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
