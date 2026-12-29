// Cat CCTV: your door alone, in a small window that stays on top of the others. It shows the cat at the front of the
// queue, how many wait and the oldest clock, and it does nothing else: a click brings the office forward.
// It is cheap on purpose: one door and one cat, without shadows, twelve pictures a second and none while nothing moves.
import * as THREE from 'three';
import { Cat } from './cat.js';
import { yourFront } from './room.js';
import { part, mesh, box, scrap } from './shapes.js';
import { PAINT, appTag } from './theme.js';
import { clockText } from './model.js';
import { text, clock, since } from './marks.js';

export const SIZE = { width: 340, height: 230 };
const RATE = 12, STEP = 1000 / RATE;
// whether this browser can keep a window of a page on top of all others
export const canFloat = () => typeof globalThis.documentPictureInPicture?.requestWindow === 'function';

// The words in the window, from what the office knows. Nothing here that the office does not show itself.
//   see: { label, lost, last, waiting, first: a session or null, names, now }
export function words({ label, lost, last, waiting, first, names, now }) {
  if (lost) return { label, count: '', clock: '', name: '', app: '', line: last ? 'No data since ' + since(last, Date.now()) : 'No data yet' };
  if (!first) return { label, count: '', clock: '', name: '', app: '', line: label === 'CONNECTING' ? '' : 'Nobody is waiting' };
  // a wait the engine could not follow has no length, only a beginning
  const clock = !first.waitingSince ? 'waiting' : first.waitCut ? 'since ' + since(first.waitingSince, now) : clockText(now - first.waitingSince);
  return { label, count: `${waiting} waiting`, clock, cut: !first.waitingSince || !!first.waitCut, name: names ? first.name : '', app: first.app, line: '' };
}

export class Door {
  // app: { see(), cat(id): { coat, cloth, lead, seed } or null, forward(), pass(): the sample goes on without its page, changed(), calm }
  constructor(app) { Object.assign(this, { app, win: null, floats: false, drawn: 0, frames: 0 }); }
  get open() { return !!this.win && !this.win.closed; }

  // Only a press opens it: the browser insists on that. Gives back 'top', 'plain' or 'blocked'.
  async show() {
    if (this.open) return this.floats ? 'top' : 'plain';
    let win = null; this.floats = false;
    if (canFloat()) try { win = await documentPictureInPicture.requestWindow({ ...SIZE }); this.floats = true; } catch { /* then an ordinary one */ }
    // an ordinary small window of this same page, empty until it is filled below; it leads nowhere
    win ??= window.open('', 'your-door', `popup=yes,width=${SIZE.width},height=${SIZE.height + 24}`);
    if (!win) return 'blocked';
    this.win = win; this.fill(win.document);
    win.addEventListener('pagehide', () => this.gone(win)); addEventListener('pagehide', this.away = () => this.close());
    this.timer = win.setInterval(() => this.tick(), STEP); this.last = performance.now(); this.tick(); this.app.changed();
    return this.floats ? 'top' : 'plain';
  }
  close() { const win = this.win; if (!win) return; this.gone(win); win.close(); }
  gone(win) {
    if (this.win !== win) return;
    win.clearInterval(this.timer); removeEventListener('pagehide', this.away);
    if (this.cat) this.scene.remove(this.cat.object); scrap(this.front.object); this.scene.traverse(o => { if (o.userData.own) o.material.dispose(); });
    this.renderer.dispose(); this.renderer.forceContextLoss();
    Object.assign(this, { win: null, cat: null, who: null, renderer: null, scene: null, front: null, html: null, key: null });
    this.app.changed();
  }

  fill(doc) {
    doc.title = 'Cat CCTV'; doc.documentElement.lang = 'en'; doc.body.className = 'doorway'; doc.body.replaceChildren();
    for (const href of ['/style.css', '/door.css']) { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('href', href); doc.head.append(l); }
    const b = doc.createElement('button'); b.id = 'forward'; b.title = 'Bring the office forward'; b.onclick = () => this.app.forward();
    const canvas = doc.createElement('canvas'), says = doc.createElement('span'), label = doc.createElement('span'); says.id = 'says'; label.id = 'source'; label.innerHTML = '<b></b>';
    const feed = doc.createElement('span'); feed.id = 'feed'; feed.innerHTML = '<span>Cat CCTV<time></time></span>';      // what a door camera shows: four corners and the time of day. It keeps nothing
    b.append(canvas, feed, label, says); doc.body.append(b);
    if (!this.floats) { const p = doc.createElement('p'); p.id = 'plain'; p.textContent = 'This browser cannot keep it on top.'; doc.body.append(p); }
    this.says = says; this.label = label; this.time = feed.querySelector('time'); this.canvas = canvas; this.html = this.key = null;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(this.win.devicePixelRatio || 1, 1.5));
    const s = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(14, 1, 1, 60);
    s.add(new THREE.HemisphereLight('#FFF9F0', '#B9AE9C', 2.3)); const sun = new THREE.DirectionalLight('#FFE9CC', 1.9); sun.position.set(-6, 9, 8); s.add(sun);
    this.front = yourFront(); s.add(this.front.object);
    const floor = mesh([part(box(9, 0.1, 6), PAINT.oak, [0, -0.05, 1.5]), part(box(3.0, 0.02, 1.5), PAINT.runnerEdge, [0.75, 0.01, 1.0]), part(box(2.84, 0.024, 1.3), PAINT.runner, [0.75, 0.013, 1.0])], { cast: false, receive: false }); this.front.object.add(floor);
    // the wall goes on to the right, behind the words
    this.front.object.add(mesh([part(box(7, 1.05, 0.16), PAINT.dado, [5.4, 0.525, -0.08]), part(box(7, 1.07, 0.16), PAINT.wall, [5.4, 1.585, -0.08]), part(box(7, 0.055, 0.21), PAINT.petrol, [5.4, 1.05, -0.075]), part(box(7, 0.13, 0.21), PAINT.petrol, [5.4, 0.065, -0.075]), part(box(7, 0.06, 0.2), PAINT.petrol, [5.4, 2.15, -0.08])], { cast: false, receive: false }));
  }

  tick() {
    const at = performance.now(), dt = Math.min(0.5, (at - this.last) / 1000), { win, app } = this;
    this.last = at; this.frames++;
    app.pass();      // a page behind other windows draws nothing, and its sample would stand still
    const see = app.see(), is = words(see), who = see.first?.id ?? null, doc = win.document;
    const html = `${is.count ? `<b class="slip">${is.count}<i> for you</i></b>` : ''}${is.clock ? `<span class="ticket${is.cut ? ' cut' : ''}"><b>${text(is.clock)}</b>${is.name ? `<span>${text(is.name)}</span>` : ''}${appTag(is.app)}</span>` : ''}${is.line ? `<b class="slip">${text(is.line)}</b>` : ''}`;
    if (html !== this.html) { this.says.innerHTML = this.html = html; doc.getElementById('forward').setAttribute('aria-label', ['Cat CCTV', is.label, is.count ? is.count + ' for you' : is.line, is.clock && 'the first for ' + is.clock, is.name].filter(Boolean).join(', ') + '. Bring the office forward'); }
    if (this.label.textContent !== is.label) { this.label.firstElementChild.textContent = is.label; this.label.className = is.label.toLowerCase(); doc.body.classList.toggle('lost', see.lost); }
    const time = see.lost || is.label === 'CONNECTING' ? '' : clock(Date.now()); if (this.time.textContent !== time) this.time.textContent = time;
    const look = who && app.cat(who), dress = look && [look.coat.fur, look.cloth, look.lead].join();
    if (who !== this.who || dress !== this.dress) {
      if (this.cat) this.scene.remove(this.cat.object);
      this.cat = look ? new Cat(look.coat, look.cloth, look.lead, look.seed) : null; this.who = look ? who : null; this.dress = dress;
      if (this.cat) { this.cat.object.position.set(1.12, 0.03, 0.95); this.cat.object.rotation.y = -0.3; if (!look.lead) this.cat.object.scale.setScalar(1.24); this.cat.place = 1; this.scene.add(this.cat.object); }
      this.key = null;
    }
    // the quiet door, a lost engine and reduced motion need one picture and no more
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, key = [w, h, this.who, see.lost].join(), moves = !!this.cat && !app.calm && !see.lost;
    if (doc.hidden || !w || !h || (key === this.key && !moves)) return;
    if (key !== this.key) { this.renderer.setSize(w, h, false); this.aim(w / h); this.key = key; }
    this.cat?.update(dt, at / 1000, 'wait', { face: 0.15, calm: app.calm });
    this.renderer.render(this.scene, this.camera); this.drawn++;
  }
  // the door stands left, the cat before its right side, and the words have the right part of the window
  aim(aspect) {
    const c = this.camera, high = 3.2, far = high / 2 / Math.tan(c.fov * Math.PI / 360); c.aspect = aspect;
    const wide = high * aspect, x = -0.98 + wide / 2; c.position.set(x, 1.3 + far * 0.13, far); c.lookAt(x, 1.3, 0); c.updateProjectionMatrix();
  }
}
