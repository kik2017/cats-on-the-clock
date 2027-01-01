import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { Office } from './office.js';
import { WIDE, TALL } from './room.js';
import { Labels } from './labels.js';
import { arrange, LIMITS, PAPER, tokenText } from './model.js';
import { sampleState, sampleFigures, LENGTH, KEEP, REST, HOLD } from './sample.js';
import { STATUS, APPS, glyph } from './theme.js';
import { Card, Staff, Hand } from './card.js';
import { Connect } from './connect.js';
import { Tour } from './tour.js';
import { Door, canFloat } from './door.js';
import { Share, FORMATS, ticketClock } from './share.js';
import { memory, clock, since, frame, giveBack } from './marks.js';
import { scrap } from './shapes.js';

const $ = id => document.getElementById(id);
const trial = document.documentElement.hasAttribute('data-trial');
const params = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches && !params.has('motion');

// ---- picture ----------------------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'low-power' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(11, 1, 5, 900)      // a very long lens: the room keeps its shape, like a model on a table;
scene.add(new THREE.HemisphereLight('#FFF9F0', '#B9AE9C', 2.15));
const sun = new THREE.DirectionalLight('#FFE9CC', 1.95);
sun.position.set(-15, 24, 12); sun.target.position.set(0, 0, -1);      // upper left, about 50 degrees up
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -13, near: 2, far: 60 });
sun.shadow.radius = 4; sun.shadow.normalBias = 0.035; sun.shadow.bias = -0.0004; sun.shadow.intensity = 0.72;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#FFF1DC', 0.55); fill.position.set(12, 8, 10); scene.add(fill);
const office = new Office(calm, frame.tall ? TALL : WIDE); scene.add(office.object);
const labels = new Labels($('labels'));

const FAR = 360, controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.12, minPolarAngle: 0.25, maxPolarAngle: 1.42, minDistance: 16, maxDistance: FAR, zoomSpeed: 0.8 });
let view = { kind: 'home' }, moved = false, slid = false, glide = null, touchedAt = 0;      // moved: a hand has turned the room, gone closer or slid it; slid: the last of these
controls.addEventListener('start', () => { moved = true; glide = null; touchedAt = performance.now(); });
controls.addEventListener('change', () => { touchedAt = performance.now(); });

// Where the camera must stand to have all points in the picture, seen from a given side.
function fit(points, azimuth, elevation, pad, low = false, { w, h } = frame) {   // low: leave spare height above, not below
  const cam = camera.clone(), p = new THREE.Vector3();
  const dir = new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
  const target = points.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(points.length);
  let far = 80; cam.aspect = w / h;
  for (let i = 0; i < 24; i++) {
    cam.position.copy(target).addScaledVector(dir, far); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const q of points) { p.copy(q).project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const L = -1 + 2 * pad.left / w, R = 1 - 2 * pad.right / w, B = -1 + 2 * pad.bottom / h, T = 1 - 2 * pad.top / h;
    const tan = Math.tan(cam.fov * Math.PI / 360) * far, right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, ((x0 + x1) / 2 - (L + R) / 2) * tan * cam.aspect * 0.9).addScaledVector(up, (low ? y0 - B : (y0 + y1) / 2 - (B + T) / 2) * tan * 0.9);
    far *= 1 + (Math.max((x1 - x0) / (R - L), (y1 - y0) / (T - B)) - 1) * 0.8;
  }
  return { position: target.clone().addScaledVector(dir, far), target, far };
}
// Tall: everything that says something stays inside the part a clip shows freely. The room is seen as steeply as it can
// be without getting smaller, and a paper at the bottom takes its place from the picture. A long paper scrolls (style.css: 62 %
// of the height at most), so that there is always a place left for the room.
const paperTop = () => [...document.querySelectorAll('.paper:not([hidden])')].reduce((y, e) => Math.min(y, e.getBoundingClientRect().top), frame.h);
function wantedTall() {
  const { w, h, safe } = frame, head = $('corners').getBoundingClientRect();
  const top = head.bottom + 0.012 * h, bottom = Math.max((safe.bottom + 0.025) * h, h - paperTop() + 0.012 * h), pad = { left: safe.left * w, right: safe.right * w, top, bottom: Math.min(bottom, h - top - 0.12 * h) };
  if (view.kind === 'cat') { const box = office.bounds('cat', view.id); if (box) return fit(box, 0.12, 0.5, { ...pad, top: pad.top + 0.05 * h }); }
  if (view.kind === 'door') return fit(office.bounds('door'), 0.08, 0.46, pad, 'low');
  if (view.kind === 'pantry') return fit(office.bounds('pantry'), 0.06, 0.62, pad);
  if (view.kind === 'team' && office.teams.has(view.id)) return fit(office.bounds('team', view.id), 0.10, 0.60, pad);
  const all = [0.50, 0.56, 0.62, 0.68, 0.74, 0.80, 0.86].map(steep => fit(office.bounds('home'), 0.02, steep, pad));
  return all.filter(v => v.far <= all[0].far * 1.03).at(-1);
}
function wanted() {
  if (frame.tall) return wantedTall();
  const tall = innerWidth / innerHeight < 1;
  const pad = { left: 24, right: 24, top: Math.max(tall ? 170 : 62, document.querySelector('header').offsetHeight + 18), bottom: tall ? 60 : 20 };
  if (view.kind !== 'home') pad.top += $('corners').offsetHeight;
  // the picture makes room for a paper that lies on it
  for (const paper of [sheet, share]) if (paper.open && !narrow()) pad.left += leftOf(paper.el);
  if (staff.open && !narrow()) pad.right += innerWidth - $('staff').getBoundingClientRect().left;      // to the right, as your door is on the left
  if (tour.on) pad.bottom += $('tour').offsetHeight + 6;
  if (view.kind === 'cat') { const box = office.bounds('cat', view.id); if (box) return fit(box, tall ? 0.3 : 0.2, 0.5, { ...pad, right: pad.right + (tour.on || narrow() ? 0 : 200), bottom: pad.bottom + 30 }); }
  if (view.kind === 'door') return fit(office.bounds('door'), tall ? 0.3 : 0.12, 0.40, { ...pad, bottom: pad.bottom + 40 }, true);
  if (view.kind === 'pantry') return fit(office.bounds('pantry'), 0.14, 0.62, { ...pad, bottom: pad.bottom + 24 });
  if (view.kind === 'team' && office.teams.has(view.id)) return fit(office.bounds('team', view.id), tall ? 0.3 : 0.22, 0.56, { ...pad, bottom: pad.bottom + 30 });
  return tall ? fit(office.bounds('home'), 0.05, 0.96, pad) : fit(office.bounds('home'), 0.16, 0.62, pad);
}
let aimed = null;      // where the camera is, or is on its way to. A sheet that grows a little at a time adds up against this
function look(kind, id, now) {
  drift.x = drift.y = 0; for (const [by, p] of pushes) if (p.until < Infinity) pushes.delete(by);      // what is left of a slide does not end the way there
  view = { kind, id }; moved = slid = false; wayBack();      // first the button, as the room makes way for it
  const to = wanted(); aimed = to.position.clone();
  controls.maxDistance = Math.max(FAR, to.far, camera.position.distanceTo(controls.target));      // a long paper sends the camera further back than a hand may
  if (now || calm) { camera.position.copy(to.position); controls.target.copy(to.target); controls.update(); glide = null; }
  else glide = { from: { position: camera.position.clone(), target: controls.target.clone() }, to, q: 0 };
  dirty = true;
}
// "Back to the whole office" is there whenever less than the whole office is: at one cat, your door or a team, and also
// when a hand has slid the view, or gone so close that a part of the room is outside the window
function whole() {
  if (!moved) return view.kind === 'home';
  if (slid) return false;
  const p = new THREE.Vector3(), low = document.querySelector('header').getBoundingClientRect().bottom;
  return office.bounds('home').every(q => { p.copy(q).project(camera); const x = (p.x + 1) / 2 * frame.w, y = (1 - p.y) / 2 * frame.h; return p.z < 1 && x > -8 && x < frame.w + 8 && y > low - 8 && y < frame.h + 8; });
}
function wayBack() { const b = $('btnBack'), off = whole(); if (b.hidden === off) return; const held = document.activeElement === b; b.hidden = off; if (held) giveBack('btnHome'); }
const home = () => { backTo = null; look('home'); };
// ---- sliding the view: the arrow keys, or the pad, held ----
// Left, right, up and down as you see them, whichever way the room is turned: the view goes there, over the floor.
const SLIDE = 0.5;      // how fast: in one second it goes this part of the window (of the shorter of its two sides). The number to change
const EDGE = 1;         // how far past the floor's edge the middle of the view may go, in metres of the room
const STEP = 0.14, EVERY = 380;      // with reduced motion: one step, as a part of the window, and the time to the next while held, in ms
const WAYS = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }, KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const pushes = new Map(), drift = { x: 0, y: 0 };      // a key or a finger -> { way, from, until, next }
let looked = null;      // what the view looked at in the last picture
const push = (by, way) => { pushes.set(by, { way, from: performance.now(), until: Infinity, next: 0 }); touchedAt = performance.now(); };
const release = by => { const p = pushes.get(by); if (p && p.until === Infinity) p.until = Math.max(performance.now(), p.from + 160); };      // a short tap goes a little way too
// the floor of the office and of its pantry, and how far outside of both a place is
const floors = () => { const p = office.plan, n = office.nook; return [[p.x0, p.x1, office.room.want, p.front], [n.x0, n.x1, n.z0, n.z1]].map(([a, b, c, d]) => [a - EDGE, b + EDGE, c - EDGE, d + EDGE]); };
const inside = ([a, b, c, d], p) => ({ x: Math.min(b, Math.max(a, p.x)), z: Math.min(d, Math.max(c, p.z)) });
function nearest(p) { let best = null; for (const f of floors()) { const q = inside(f, p), out = Math.hypot(q.x - p.x, q.z - p.z); if (!best || out < best.out) best = { ...q, out }; } return best; }
// where the middle of the window meets the floor: that is what the view looks at. From the first slide on the room also turns about it
function middle() { const to = controls.target.clone().sub(camera.position); return camera.position.clone().addScaledVector(to, -camera.position.y / to.y); }
function settle() { const m = middle(), far = m.distanceTo(camera.position); if (far < controls.minDistance) return m; controls.target.copy(m); controls.maxDistance = Math.max(controls.maxDistance, far); return m; }
// how far it may still go from here in this direction, up to 8 metres
function room(at, dir) {
  const now = nearest(at).out, open = q => { const o = nearest({ x: at.x + dir.x * q, z: at.z + dir.z * q }).out; return o < 1e-6 || o < now; };
  let a = 0, b = 0; while (b < 8 && open(b + 0.25)) b = a += 0.25; if (b >= 8) return 8;
  for (b = a + 0.25; b - a > 0.004;) { const m = (a + b) / 2; if (open(m)) a = m; else b = m; } return a;
}
function slide(dt) {
  const at = performance.now(), want = { x: 0, y: 0 };
  for (const [by, p] of pushes) {
    if (at >= p.until && (!calm || p.next) || (KEYS[by] && !roaming())) { pushes.delete(by); continue; }
    if (calm) { if (at < p.next) continue; p.next = at + EVERY; }
    want.x += WAYS[p.way][0]; want.y += WAYS[p.way][1];
  }
  for (const k of ['x', 'y']) { if (calm) drift[k] = want[k]; else { drift[k] += (want[k] - drift[k]) * Math.min(1, dt * 10); if (!want[k] && Math.abs(drift[k]) < 0.02) drift[k] = 0; } }
  if (!drift.x && !drift.y) return;
  moved = slid = true; glide = null; touchedAt = at; dirty = true;
  const m = settle(), to = m.clone().sub(camera.position), far = to.length(), flat = Math.hypot(to.x, to.z), ahead = { x: to.x / flat, z: to.z / flat }, right = { x: -ahead.z, z: ahead.x };
  const part = 2 * far * Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect) * (calm ? STEP : SLIDE * dt);
  // seen from low down the floor is foreshortened, so up and down it goes further over the floor for the same way on the screen
  for (const [axis, by] of [[right, drift.x * part], [ahead, drift.y * part / Math.max(0.3, -to.y / far)]]) {
    if (!by) continue;
    const dir = { x: axis.x * Math.sign(by), z: axis.z * Math.sign(by) }, go = Math.min(Math.abs(by), room(m, dir) * (calm ? 1 : Math.min(1, dt * 5)));      // slower and slower towards the edge
    for (const p of [m, camera.position, controls.target]) { p.x += dir.x * go; p.z += dir.z * go; }
  }
  looked = { m, target: controls.target.clone() };
}
// The drag with the right button, or with two fingers, slides it too, and stops at the same edge
function leash() {
  const m = middle();
  if (looked && moved && !glide && looked.target.distanceTo(controls.target) > 1e-3) {
    slid = true; settle(); const q = nearest(m), was = nearest(looked.m).out, to = q.out < 1e-6 || q.out <= was ? m : was > 1e-6 ? looked.m : q, x = to.x - m.x, z = to.z - m.z;
    for (const p of [m, camera.position, controls.target]) { p.x += x; p.z += z; }
  }
  looked = { m, target: controls.target.clone() };
}
// The arrow keys are for the view when the keyboard is on the room or on nothing. A button of the bar that was only clicked is nothing
// too; inside a card, a list, a panel, the tour or a field, and among the cats, they do what they do there.
let byHand = true;
addEventListener('pointerdown', () => { byHand = true; }, true); addEventListener('keydown', e => { if (['Tab', 'Enter', ' '].includes(e.key)) byHand = false; }, true);
const roaming = () => { const a = document.activeElement; return !a || a === document.body || !!a.closest('#view, #pad, #machines') || (byHand && a.matches('header button, #corners button')); };
addEventListener('keydown', e => { const way = KEYS[e.key]; if (!way || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || !roaming()) return; e.preventDefault(); if (!e.repeat) push(e.key, way); });
addEventListener('keyup', e => { if (KEYS[e.key]) release(e.key); }); addEventListener('blur', () => pushes.clear());
const pad = $('pad');
pad.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || e.button) return; b.setPointerCapture(e.pointerId); push('pad' + e.pointerId, b.dataset.way); });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(end, e => release('pad' + e.pointerId));
pad.addEventListener('click', e => { const way = e.target.closest('button')?.dataset.way; if (way && !e.detail) { push('pad', way); release('pad'); } });      // Enter or Space on it
pad.addEventListener('contextmenu', e => e.preventDefault());      // a long press of a finger
// Where the pad lies: in the lower right corner, or the first place to the left of it where it covers no paper, no ticket and not YOU;
// where the tickets take all of the lower edge, at the right above them and their cats. Beside no paper that fills the lower edge is
// there a place: then it is away. For a ticket or YOU it waits until the hand has left it, so that it never runs away under a finger.
let lies = null, rested = 0;
function placePad() {
  const at = performance.now(), u = frame.tall ? Math.max(1, frame.w / 600) : 1, w = 134 * u, h = 91 * u, first = { x: frame.w - w - 12 * u, y: frame.h - h - 12 * u }, hit = (p, r) => p.x < r.right + 6 && p.x + w > r.left - 6 && p.y < r.bottom + 6 && p.y + h > r.top - 6;
  if (pushes.size || pad.matches(':hover')) rested = at + 900;
  const boxes = what => [...document.querySelectorAll(what)].filter(e => e.style.visibility !== 'hidden').map(e => e.getBoundingClientRect()).filter(r => r.width), papers = boxes('.paper:not([hidden]):not(#card), #key[open] #marks, .menu nav');
  const beside = all => { const p = { ...first }; for (let r; p.x >= 6 && (r = all.find(r => hit(p, r)));) p.x = r.left - w - 8; return p.x < 6 ? null : p; };
  if (at > rested || !lies || lies.x > first.x || lies.y > first.y || papers.some(r => hit(lies, r))) {
    const card = boxes('#card:not([hidden])'), says = [youSign(), ...boxes('.label.ticket')], foot = beside([...papers, ...card]);
    lies = beside([...papers, ...card, ...says]);
    if (!lies && foot) { const all = [...papers, ...card, ...says, ...office.queue.map(cat => spot({ cat })).filter(Boolean)]; lies = foot; for (let r; lies && (r = all.find(r => hit(lies, r)));) { lies.y = r.top - h - 8; if (lies.y < 0.35 * frame.h) lies = null; } }
  }
  if (pad.hidden !== !lies) { const mine = pad.contains(document.activeElement); pad.hidden = !lies; if (!lies && mine) giveBack('btnHome'); }
  if (lies) { const to = `translate(${(lies.x / u).toFixed(1)}px, ${(lies.y / u).toFixed(1)}px)`; if (pad.style.transform !== to) pad.style.transform = to; }
}
const signPoints = [[-8.05, 2.3], [-8.05, 3.0], [-6.7, 2.3], [-6.7, 3.0]].map(([x, y]) => new THREE.Vector3(x, y, 6.1 + (-7.35 - x) * 0.36));
function youSign() { const p = signPoints.map(q => q.clone().project(camera)), x = p.map(q => (q.x + 1) / 2 * frame.w), y = p.map(q => (1 - q.y) / 2 * frame.h); return { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) }; }
const narrow = () => frame.narrow, leftOf = el => el.getBoundingClientRect().right;
let dirty = true, held = false, drawn = 0;
// where a paper may begin, and where it has to end while the tour's paper lies at the bottom
function margins() {
  const set = (name, px) => { const v = Math.round(px) + 'px'; if (document.body.style.getPropertyValue(name) !== v) document.body.style.setProperty(name, v); };
  const beside = frame.narrow ? [] : [sheet, share].filter(p => p.open).map(p => leftOf(p.el));
  set('--lefty', Math.max(0, ...beside)); set('--righty', staff.open && !frame.narrow ? innerWidth - $('staff').getBoundingClientRect().left : 0);
  set('--under', document.querySelector('header').offsetHeight); set('--w', frame.w); set('--h', frame.h);
  const u = frame.tall ? String(Math.max(1, frame.w / 600).toFixed(3)) : '1'; if (document.body.style.getPropertyValue('--u') !== u) document.body.style.setProperty('--u', u); set('--floor', tour.on ? innerHeight - $('tour').getBoundingClientRect().top : 0);
}
function lens() {      // the canvas and the lens, in the size of the window
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(frame.w, frame.h, false);
  camera.aspect = frame.w / frame.h; camera.updateProjectionMatrix();
}
function resize() {
  const w = frame.w, h = frame.h;
  lens();
  document.body.classList.toggle('tall', frame.tall); document.body.classList.toggle('film', frame.old); document.body.classList.toggle('high', !frame.tall && w / h < 1); menu(false);
  margins();
  if (office.setPlan(frame.tall ? TALL : WIDE)) { sunlight(); office.minRows = mode === 'sample' ? office.plan.back.length : 1; card.close(); lastKey = ''; moved = slid = false; view = { kind: 'home' }; arrangeNow(); for (let i = 0; i < 60; i++) office.update(1 / 30, camera); }
  if (!moved) look(view.kind, view.id, true);
  dirty = true;
  if (held) draw();
}
addEventListener('resize', resize); new ResizeObserver(() => { margins(); if (!moved && aimed && wanted().position.distanceTo(aimed) > 0.3) look(view.kind, view.id); }).observe(document.querySelector('header'), { box: 'border-box' });      // it grows when its words need another line, and the room makes way
// in the tall picture the room makes way for a sheet, also when the sheet's words grow
const sheets = new ResizeObserver(() => { if (frame.tall && !moved && aimed && wanted().position.distanceTo(aimed) > 0.3) look(view.kind, view.id); });
for (const id of ['card', 'sheet', 'staff', 'share', 'tour']) sheets.observe($(id));
function menu(open) { $('btnMenu').setAttribute('aria-expanded', open); document.body.classList.toggle('menu', open); }
$('btnMenu').onclick = () => menu($('btnMenu').getAttribute('aria-expanded') !== 'true');
$('nav').addEventListener('click', e => { if (e.target.closest('button')) menu(false); });
// the light falls on the whole floor of the plan, no more, so that the shadows stay sharp
function sunlight(p = office.plan) {
  const back = p.back.at(-1), z = (p.name === 'tall' ? (back + p.front) / 2 : -1), x = (p.x0 + p.x1) / 2;
  sun.target.position.set(x, 0, z); sun.position.set(x - 15, 24, z + 13); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, p.name === 'tall' ? { left: -13, right: 13, top: 21, bottom: -21 } : { left: -16, right: 18, top: 14, bottom: -14 }); sun.shadow.camera.updateProjectionMatrix();
}
sunlight();

// ---- data -------------------------------------------------------------------------------------------------
let ear = null, sound = null, mode = null, live = null, state = null, offset = 0, up = false, lostAt = null, everUp = false;
const run = { base: 0, t: 0, lap: 0, hold: false, extra: 0 };      // hold: the run stands still, its clocks go on (extra, ms)
const sampleLimits = { ...LIMITS, keep: KEEP, rest: REST };
const seated = () => new Set(office.desks.keys()), resting = () => new Set(office.pantry.keys());
const arranged = () => arrange(state, now(), seated(), mode === 'sample' ? sampleLimits : LIMITS, resting());

function start(next, at = 0) {      // at: the second of the sample run to begin with, everyone in place
  share.close(); live?.close(); live = null; mode = next; state = null; latest = null; up = false; lostAt = null; everUp = false;
  office.minRows = mode === 'sample' ? office.plan.back.length : 1;      // the sample keeps the long room throughout
  card.close(); hand.drop(); clearTimeout(lostTimer); lostTimer = null;
  office.long = mode === 'sample' ? 40 : 600;      // the sample's minute is short, and so is its long task
  office.clear(); office.t = 0; lastKey = ''; ear?.forget();
  if (mode === 'sample') { Object.assign(run, { base: Date.now() - at * 1000, t: at, lap: 0, hold: false, extra: 0 }); office.settled = !at; }
  else {
    live = new EventSource('/live');
    live.addEventListener('state', e => { state = JSON.parse(e.data); offset = state.now - Date.now(); listen(); arrangeNow(); });
    live.addEventListener('link', e => { const m = JSON.parse(e.data); up = m.up; if (up) { everUp = true; lostAt = null; } else lose(m.lostAt); words(); dirty = true; });
    live.onerror = () => { up = false; lose(); words(); dirty = true; };   // the office's own server is gone
  }
  $('btnSample').setAttribute('aria-pressed', mode === 'sample');
  $('btnSample').textContent = mode === 'sample' ? 'Go to live' : 'Show sample';
  look('home', null, true); words();
}
const now = () => (mode === 'sample' ? run.base + run.t * 1000 + run.extra : lost() ? state?.now ?? Date.now() : Date.now() + offset);
const lost = () => mode === 'live' && !up && lostAt !== null;
// Contact has ended: every clock stays at the moment of the last one, not at the last change. Only once, until it is back.
function lose(at = Date.now()) { if (lostAt !== null) return; lostAt = at; if (state) state.now = Math.max(state.now, at + offset); }

// Heard as soon as the list comes, not with the picture: a hidden tab draws nothing, but it still knocks.
function listen() { const what = ear?.hear(state.nodes); if (what && !held) sound.tell(what); }

let lastKey = '', latest = null;      // latest: the newest arrangement, of which the room only needs the changes
function arrangeNow() {
  if (mode === 'sample') { state = sampleState(run.t, run.base, run.lap); listen(); }
  if (!state) return;
  const a = arranged();
  latest = a;
  const key = JSON.stringify([a.teams.map(t => [t.lead, t.members, t.hidden]), a.queue.map(n => [n.id, n.waitingSince, n.app]), a.queueMore, a.pantry, a.counts, a.notShown, a.teamsHidden]);
  if (key === lastKey) return;
  lastKey = key;
  const rows = office.room.want, aisle = office.aisle, first = !office.settled;
  office.show(a);
  if ((office.room.want !== rows || office.aisle !== aisle) && !moved) look(view.kind, view.id, first);
  words(); dirty = true;
}

const label = () => (lost() ? 'DISCONNECTED' : mode === 'sample' ? 'SAMPLE' : up && state ? 'LIVE' : 'CONNECTING');
function words() {
  const src = $('source'); src.className = label().toLowerCase(); src.lastElementChild.textContent = label();
  document.body.classList.toggle('lost', lost()); if (lost()) hand.drop();
  $('lost').hidden = !lost() || sheet.open;
  // an engine that stays away: say what to do, once for each time it goes
  if (!lost()) { clearTimeout(lostTimer); lostTimer = null; if (sheet.open && sheet.why === 'lost') sheet.close(); }
  else if (lostTimer === null) lostTimer = setTimeout(() => { if (lost() && !sheet.open && !staff.open && !share.open && !tour.on) sheet.show({ why: 'lost' }); }, 3000);
  if (sheet.open) sheet.draw();
  staff.draw(true);
  if (lost()) $('lostSince').textContent = state ? 'NO DATA SINCE ' + since(state.now, Date.now()) : 'NO DATA YET';
  const a = office.arranged;
  $('counts').innerHTML = !a || lost() ? '' : ['working', 'waiting', 'failed'].map(s => `<span class="${a.counts[s] ? '' : 'none'}">${glyph(s)}<b>${a.counts[s]}</b> <span class="word">${s === 'waiting' ? 'waiting for you' : s}</span></span>`).join('');
  const bits = [];
  if (a) {
    if (a.teamsHidden) bits.push(`<b>${a.teamsHidden} more team${a.teamsHidden > 1 ? 's' : ''} not shown</b>`);
    if (a.aliveHidden) bits.push(`<b>${a.aliveHidden} working or waiting without a desk here</b>`);
    if (a.notShown - a.aliveHidden > 0) bits.push(`${a.notShown - a.aliveHidden} quiet or finished, not shown`);
  }
  $('hidden').innerHTML = lost() ? '' : bits.join(', ');
  const quiet = $('quiet');
  quiet.hidden = lost() || mode !== 'live' || !state || a?.teams.length > 0;
  quiet.textContent = 'Nobody is working, and nobody has finished lately.';
}
// the lettering on the wall, if this office has one of its own; a server that does not know the question changes nothing
fetch('/sign').then(r => (r.ok ? r.json() : null)).then(r => { if (typeof r?.sign === 'string' && r.sign) { office.setSign(r.sign.slice(0, 40)); dirty = true; if (held) draw(); } }).catch(() => {});
$('marks').innerHTML = Object.keys(STATUS).map(s => `<span>${glyph(s)}${s === 'waiting' ? 'waiting for you' : s}</span>`).join('') +
  '<hr>' + Object.entries(APPS).map(([k, name]) => `<span><i class="plate ${k}"></i>runs in ${name}</span>`).join('') + '<small>On the front of its desk, and in words on its card or ticket</small><hr>' +
  `<span class="heard"><b>Paper on a desk</b>: tokens that session has used, also those read from a cache. One bundle: up to ${tokenText(PAPER[0]).slice(6)}. Each one more: ten times as many, up to five</span><small>No paper: no figure yet</small><hr><span class="heard"><b>Rug and collar</b>: the same project always has the same</span><span class="heard"><b>Cat CCTV</b>: your door as it is now, in a small window</span><span class="heard"><b>Pantry</b>: a cat in it is idle: its turn is over, and it is ready for your next prompt. The bubbles are only for fun</span><span class="heard"><b>Vending machines</b>: press one, then click a cat to give it what falls out. That is only for fun too</span><span class="heard"><b>Move the view</b>: arrow keys, or the four arrows in the corner of the room. A drag turns it</span>` + '<hr><small>Press S for the staff list</small>';
$('key').lastElementChild.insertAdjacentHTML('beforeend', '<small id="credit">© 2026 @waitingonthecat · MIT</small>');
// ---- sound --------------------------------------------------------------------------------------------------
// Off until it is switched on. An office that was started before it had sound has no such file: then there is no switch.
import('./sound.js').then(({ Ear, Sound, SETS }) => {
  const b = $('btnSound');
  ear = new Ear(); if (state) ear.hear(state.nodes);
  const changed = () => {
    const waits = sound.on && !sound.ready;
    b.setAttribute('aria-pressed', sound.on); b.textContent = waits ? 'Sound: click the page' : 'Sound';
    b.title = !sound.on ? 'Sound is off' : waits ? 'Sound is on. The browser lets this page be heard after your first click on it' : 'Sound is on. The Key says what you hear';
  };
  sound = window.__office.sound = new Sound({ on: memory.get('sound') === 'on', voice: memory.get('sounds') ?? 'notes', changed: () => changed() });
  b.onclick = () => { if (sound.on && !sound.ready) return sound.start(); sound.set(!sound.on); memory.set('sound', sound.on ? 'on' : 'off'); };
  $('marks').insertAdjacentHTML('beforeend', '<hr><div id="sounds"></div>');
  const list = () => { $('sounds').innerHTML = `<span class="sets" role="group" aria-label="Which sounds">${Object.entries(SETS).map(([id, s]) => `<button data-set="${id}" aria-pressed="${sound.voice === id}">${s.name}</button>`).join('')}</span>` + SETS[sound.voice].says.map(([what, when]) => `<span class="heard"><b>${what}</b>: ${when}</span>`).join('') + '<small>Sound is off until you switch it on. Several at once make one sound</small>'; };
  $('sounds').onclick = e => { const id = e.target.dataset?.set; if (!id) return; sound.choose(id); memory.set('sounds', id); list(); $('sounds').querySelector(`[data-set=${id}]`).focus({ preventScroll: true }); };
  list();
  b.hidden = false; changed();
}).catch(() => {});
const go = next => { history.replaceState(null, '', next === 'sample' ? '?sample' : './'); start(next); if (next === 'live') greet(); };
$('btnSample').onclick = () => { const next = mode === 'sample' ? 'live' : 'sample'; if (tour.on) { before = next; tour.stop(); } else go(next); };
$('btnTour').onclick = () => { if (tour.on) return; sheet.close(); staff.close(); share.close(); tour.start(); };
const list = () => { if (staff.open) return staff.close(true); sheet.close(); share.close(); staff.show(); };
$('btnShare').onclick = () => { if (share.open) return share.close(); if (tour.on) tour.stop(); sheet.close(); staff.close(); card.close(); share.show(); };
$('btnStaff').onclick = list; $('hidden').onclick = () => { if (!staff.open) list(); };
addEventListener('keydown', e => { if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !e.defaultPrevented) list(); });
$('btnConnect').onclick = $('lostHelp').onclick = () => { if (sheet.open) return sheet.close(); if (tour.on) tour.stop(); staff.close(); share.close(); sheet.show(); };
function names(on) { labels.names = on; $('btnNames').setAttribute('aria-pressed', on); office.version++; dirty = true; }
$('btnNames').onclick = () => { names(!labels.names); if (tour.on) tour.names = labels.names; };      // the tour shows them, but a press during it holds after it too
$('btnHome').onclick = $('btnBack').onclick = home; $('btnDoor').onclick = () => look('door'); $('btnPantry').onclick = () => look('pantry');
// a double click on a team goes to it
const ray = new THREE.Raycaster();
$('view').addEventListener('dblclick', e => {
  ray.setFromCamera(new THREE.Vector2(e.clientX / frame.w * 2 - 1, 1 - e.clientY / frame.h * 2), camera);
  const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  if (!at) return;
  const on = card.under(e.clientX, e.clientY); if (on.id || on.machine !== undefined) return;      // that was meant for the cat, or the machine
  for (const [id, t] of office.teams) { const p = t.group.position; if (Math.abs(at.x - p.x) < 4.3 && Math.abs(at.z - p.z) < 3.5) return look('team', id); }
  const n = office.nook; if (at.x > n.x0 && at.x < n.x1 && at.z > n.z0 && at.z < n.z1) return look('pantry');
  look(at.z > 4 && at.x < office.plan.x1 ? 'door' : 'home');
});

// ---- the papers: a cat's card, the Connect panel, the tour ------------------------------------------------
const redraw = () => { dirty = true; };
const card = new Card({ office, labels, camera, redraw, pick: id => { if (!hand.give(id)) card.open(id); }, state: () => state, now, mode: () => mode, lost,
  left: () => (sheet.open && !narrow() ? leftOf($('sheet')) : share.open && !narrow() ? leftOf($('share')) : 0), top: () => $('corners').getBoundingClientRect().bottom - 4, bottom: () => (tour.on ? $('tour').getBoundingClientRect().top + 2 : innerHeight),
  right: () => (staff.open && !narrow() ? $('staff').getBoundingClientRect().left : innerWidth), back: id => staff.focus(id),
  // in a tall picture the card lies at the bottom, so the camera goes where the cat is not under it, and back after
  changed(id) {
    if (!frame.tall) return;
    if (id === null) { if (backTo && !moved) look(backTo.kind, backTo.id); backTo = null; return; }
    margins(); backTo ??= tour.on ? null : { ...view }; look('cat', id);
  },
  go: id => look('cat', id), there: id => view.kind === 'cat' && view.id === id && !moved });
const hand = new Hand({ office, redraw, quiet: lost, sound: kind => { if (!held) sound?.toy?.(kind); }, spot: machine => spot({ machine }) });
const staff = new Staff({ arranged: () => latest, labels, now, lost, lostAt: () => (state ? since(state.now, Date.now()) : ''), chosen: () => card.id, inRoom: n => n.inRoom && office.cats.has(n.id),
  go(id) { if (!office.cats.has(id)) return; if (narrow()) staff.close(); look('cat', id); card.open(id); },      // a narrow window has room for one of the two
  changed() { $('btnStaff').setAttribute('aria-pressed', staff.open); margins(); if (!moved) look(view.kind, view.id); dirty = true; } });
const sheet = new Connect({ trial, mode: () => mode, lost, lostAt: () => (state ? since(state.now, Date.now()) : ''),
  live: () => go('live'), sample: () => go('sample'), tour: () => tour.start(),
  changed: () => { $('btnConnect').setAttribute('aria-pressed', sheet.open); margins(); words(); if (!moved) look(view.kind, view.id); } });
const share = new Share({ mode: () => mode, lost, ready: () => !!latest, picture, sampleFigures: () => sampleFigures(run.t, run.extra),
  changed() { $('btnShare').setAttribute('aria-pressed', share.open); margins(); if (!moved) look(view.kind, view.id); } });
let before = 'live', lostTimer = null, backTo = null;
const tour = new Tour({ office, labels, names, card, staff, look, spot,
  begin() { before = mode; start('sample', HOLD); run.hold = true; arrangeNow(); },
  end(connect) { if (connect || before === 'sample') { run.hold = false; run.base += run.extra; run.extra = 0; look('home'); if (connect) sheet.show(); } else go(before); } });

// The room for the picture to share: the same people in a room of their own, in the plan that fits its shape, everybody at its
// place. Drawn once on a canvas of its own size, twice as fine, and gone again before the next picture of the page.
const paper = document.createElement('canvas');
function picture(format) {
  const { w, room: h } = FORMATS[format], plan = format === 'tall' ? TALL : WIDE, one = new Office(false, plan), was = { position: camera.position.clone(), rotation: camera.quaternion.clone() }, at = new THREE.Vector3();
  one.setSign(office.sign); one.show(arranged(), { instant: true });
  office.object.visible = false; scene.add(one.object); sunlight(plan);
  const pad = format === 'tall' ? { left: 24, right: 24, top: 100, bottom: 60 } : { left: 40, right: 40, top: 40, bottom: 12 }, size = { w, h };
  const to = format === 'tall' ? fit(one.bounds('home'), 0.05, 0.56, pad, false, size) : fit(one.bounds('home'), 0.16, 0.56, pad, false, size);
  camera.position.copy(to.position); camera.lookAt(to.target); camera.aspect = w / h; camera.updateProjectionMatrix();
  for (let i = 0; i < 40; i++) one.update(1 / 30, camera);
  reach(one);
  renderer.setPixelRatio(1); renderer.setSize(w * 2, h * 2, false); renderer.render(scene, camera);
  paper.width = w; paper.height = h; const g = paper.getContext('2d'); g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, w, h); g.drawImage(renderer.domElement, 0, 0, w, h);
  const spot = (x, y, z) => { at.set(x, y, z).project(camera); return { x: (at.x + 1) / 2, y: (1 - at.y) / 2 }; };
  const tickets = one.queue.map(id => one.cats.get(id)).map(a => ({ ...spot(a.x, 1.38 * a.cat.size, a.z), clock: ticketClock(a.node, now()), name: a.node.name }));
  const cards = [...one.desks].filter(([id]) => one.cats.get(id)?.lead).map(([id, d]) => ({ ...spot(d.x, 2.05, d.z - 0.6), name: one.cats.get(id).node.name }));
  scene.remove(one.object); one.clear(); scrap(one.object); office.object.visible = true; sunlight();
  camera.position.copy(was.position); camera.quaternion.copy(was.rotation); lens(); draw();
  return { room: paper, tickets, cards };
}

// where a cat or a desk is on the screen
function spot({ cat, desk, desks, cats, machine }) {
  if (desks || cats) { const all = (desks?.map(d => spot({ desk: d })) ?? cats.map(c => spot({ cat: c }))).filter(Boolean); return all.length ? { left: Math.min(...all.map(r => r.left)), right: Math.max(...all.map(r => r.right)), top: Math.min(...all.map(r => r.top)), bottom: Math.max(...all.map(r => r.bottom)) } : null; }
  const a = office.cats.get(cat), d = office.desks.get(desk);
  if (!a && !d && machine === undefined) return null;
  const h = d ? d.desk.w / 2 + 0.12 : 0.5, mx = office.nook.machines[machine]?.x, mz = office.nook.z0, box = machine !== undefined ? [mx - 0.64, mx + 0.64, 0, 2.03, mz + 0.1, mz + 0.82] : d ? [d.x - h, d.x + h, 0, 1.55, d.z - 0.9, d.z + 0.5] : [a.x - h, a.x + h, 0, 1.15 * a.cat.size, a.z - h, a.z + h], p = new THREE.Vector3();
  let left = 1e9, right = -1e9, top = 1e9, bottom = -1e9;
  for (let i = 0; i < 8; i++) { p.set(box[i & 1], box[2 + (i >> 1 & 1)], box[4 + (i >> 2)]).project(camera); const x = (p.x + 1) / 2 * frame.w, y = (1 - p.y) / 2 * frame.h; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  return { left, right, top, bottom };
}

// a click or tap that did not turn the room
let down = null;
$('view').addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null; });
$('view').addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || e.timeStamp - down.at > 700) return;
  const { id, machine } = card.under(e.clientX, e.clientY);
  if (e.pointerType !== 'mouse') hand.follow(null);
  if (machine !== undefined) { card.close(); hand.press(machine); } else if (id) { if (!hand.give(id)) card.open(id); } else card.close();
  dirty = true;
});
$('view').addEventListener('pointermove', e => { const mouse = e.pointerType === 'mouse'; hand.follow(mouse ? { x: e.clientX, y: e.clientY } : null); if (!e.buttons) { const on = mouse ? card.under(e.clientX, e.clientY) : {}; $('view').classList.toggle('over', !!on.id || on.machine !== undefined); } });
$('view').addEventListener('pointerleave', () => hand.follow(null));
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  // what you hold goes back first, whatever else is open, and that is all this press does; then what the keyboard is in
  if (hand.putBack()) e.stopPropagation(); else if (sheet.open && $('sheet').contains(document.activeElement)) sheet.close(); else if (share.open && $('share').contains(document.activeElement)) share.close(); else if (card.id !== null) card.close(true); else if (staff.open) staff.close(true); else if (sheet.open) sheet.close(); else if (share.open) share.close(); else return;
  e.preventDefault();
}, true);

// Opening the live office: the Connect panel comes by itself only when nothing is connected.
let greeted = false;
async function greet() {
  await sheet.load();
  if (mode !== 'live' || greeted || sheet.open || staff.open || share.open || tour.on) return;
  if (sheet.nothing) { greeted = true; sheet.show({ why: 'nothing' }); }
}

// ---- Cat CCTV: your door in a small window --------------------------------------------------------------------------------------------
const door = new Door({ calm,
  see: () => ({ label: label(), lost: lost(), last: state?.now ?? null, waiting: latest?.counts.waiting ?? 0, first: latest?.queue[0] ?? null, names: labels.names, now: now() }),
  cat(id) { const a = office.cats.get(id); return a ? { coat: a.coat, cloth: a.cat.cloth, lead: a.lead, seed: a.cat.seed } : null; },
  forward: () => window.focus(),
  pass() { const at = performance.now(); if (held || at - last < 1000) return; const dt = Math.min(5, (at - last) / 1000); last = at; pass(dt); arrangeNow(); },
  changed() { $('btnWindow').setAttribute('aria-pressed', door.open); } });
$('btnWindow').onclick = async () => {
  if (door.open) return door.close();
  const b = $('btnWindow'), how = await door.show();
  b.title = how === 'blocked' ? 'The browser did not let the window open. Allow pop-ups for this page and try again' : canFloat() ? 'Your door in a small window that stays on top of the others' : 'Your door in a small window. This browser cannot keep it on top of the others';
  if (how === 'blocked') { b.textContent = 'Cat CCTV: blocked'; setTimeout(() => { b.textContent = 'Cat CCTV'; }, 6000); }
};
if (!canFloat() && matchMedia('(pointer: coarse)').matches) $('btnWindow').hidden = true;      // a phone has no small windows
if (!canFloat()) $('btnWindow').title = 'Your door in a small window. This browser cannot keep it on top of the others';

// ---- time -------------------------------------------------------------------------------------------------
function pass(dt) {      // the sample's clock
  if (mode !== 'sample') return;
  if (run.hold) run.extra += dt * 1000; else run.t += dt;
  if (run.t >= LENGTH) { run.t -= LENGTH; run.lap++; run.base += LENGTH * 1000; }
}
function step(dt) {
  pass(dt);
  arrangeEvery -= dt;
  if (arrangeEvery <= 0) { arrangeEvery = mode === 'sample' ? 0.1 : 1; arrangeNow(); }
  office.update(dt, camera);
}
let arrangeEvery = 0, last = 0;
// The lens sees from just before the room to just behind it, wherever it stands. The graphics card has only so many steps of depth, and nearly all of them lie
// close to the lens: with a fixed start, from far away the layers of a rug, 4 mm apart, fell on the same step and showed in patches.
const CLOSE = 0.5;      // as near as it ever sees: so a cat right before it is not cut away either
function reach(one = office) {
  camera.updateMatrixWorld(); const deep = one.bounds('all').map(q => -q.applyMatrix4(camera.matrixWorldInverse).z);
  camera.near = Math.max(CLOSE, Math.min(...deep)); camera.far = Math.max(CLOSE * 2, ...deep); camera.updateProjectionMatrix();
}
function draw() {
  reach(); renderer.render(scene, camera);
  if (drawn % 30 === 0 || held) labels.panels = [...document.querySelectorAll('header, #corners button, #pad:not([hidden]), #hand:not(:empty), #key[open], .paper:not([hidden])')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => ({ x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }));
  labels.close = frame.tall && !moved && (view.kind === 'cat' || view.kind === 'team'); labels.whole = !moved && view.kind === 'home';
  labels.floor = frame.tall && !moved && !labels.close ? paperTop() - 4 : Infinity;      // no ticket hangs lower; close to one cat the others' may run out of the picture
  labels.draw(office, camera, frame.w, frame.h, now());
  card.draw(); hand.draw(); tour.draw(); staff.draw(); if (moved) wayBack(); placePad();
  dirty = false; drawn++;
}
// Half the usual frame rate is enough for cats; full rate only while the camera is being moved.
function tick(at) {
  requestAnimationFrame(tick);
  if (held) return;
  const moving = glide || pushes.size || at - touchedAt < 400;
  if (at - last < (moving ? 10 : lost() ? 200 : 31)) return;
  let dt = Math.min(5, (at - last) / 1000); last = at;
  if (glide) {
    glide.q = Math.min(1, glide.q + Math.min(dt, 0.05) / 0.9);
    const e = glide.q * glide.q * (3 - 2 * glide.q);
    camera.position.lerpVectors(glide.from.position, glide.to.position, e); controls.target.lerpVectors(glide.from.target, glide.to.target, e);
    if (glide.q >= 1) glide = null;
  }
  leash(); slide(Math.min(dt, 0.05)); controls.update(); leash();
  if (lost()) { if (dirty || moving) draw(); return; }      // nothing moves without data
  // after a pause (a hidden tab) catch up in small steps, so no cat jumps through a desk
  while (dt > 0) { step(Math.min(dt, 0.06)); dt -= 0.06; }
  draw();
}

// A try-out (bin/try.mjs) has the sample run only.
if (trial) { params.set('sample', ''); $('btnSample').hidden = true; }
// The first time: the welcome, over the sample run, so that the room is never empty. Not when a mode was asked for.
const first = params.has('first') || (!params.has('sample') && !memory.get('welcomed'));
start(params.has('sample') || first ? 'sample' : 'live', first ? 24 : 0);
resize();
if (first) sheet.show({ first: true }); else greet();
requestAnimationFrame(tick);

// For the picture script only: hold the clock, run the sample to a moment, choose a view.
window.__office = {
  seek(t) { held = true; start('sample'); for (let s = 0; s < t; s += 1 / 30) step(1 / 30); },
  office, camera, controls, middle, draw, card, hand, sheet, staff, tour, door, share, renderer,
  hold(on = true) { run.hold = on; },
  view(kind, name) { const id = name && [...office.cats].find(([, a]) => a.node.name === name)?.[0]; look(kind, id, true); office.update(1e-6, camera); draw(); return { ...renderer.info.render }; },
  get moving() { return !!glide; },
  run() { held = false; last = performance.now(); },
  stats: () => ({ drawn, cats: office.cats.size, desks: office.desks.size, queue: office.queue.length, mode, up, names: labels.names, lost: lost(), t: run.t, label: $('source').textContent.trim() }),
};
