// Click a cat: one paper beside it with what the office knows about that session, and nothing more than that.
// Also the way there by keyboard: one stop for Tab, arrow keys from cat to cat, Enter to open. And the staff list, which
// says the same of everyone at once.
import * as THREE from 'three';
import { glyph, appTag, APPS, treatArt } from './theme.js';
import { clockText, tokenText } from './model.js';
import { text, ago, clock, since, frame, giveBack } from './marks.js';

const SAYS = { working: 'Working', waiting: 'Waiting for you', idle: 'Idle', done: 'Done', failed: 'Failed' };
const answerIn = app => (Object.hasOwn(APPS, app ?? '') ? `Answer in ${APPS[app]}` : '');      // where, in words only
const toolName = tool => (tool?.length === 48 ? tool + '…' : tool);      // the server passes on 48 letters at most
const v = new THREE.Vector3(), ray = new THREE.Raycaster(), ball = new THREE.Sphere(), box = new THREE.Box3(), back = new THREE.Matrix4(), one = new THREE.Ray();

export class Card {
  // app: { office, labels, camera, state(), now(), mode(), lost(), left(), right(), top(), bottom(), go(id), there(id), back(id) }
  constructor(app) {
    Object.assign(this, { app, id: null, version: -1 });
    this.el = document.getElementById('card'); this.line = document.getElementById('leader'); this.list = document.getElementById('cats');
    this.el.querySelector('.shut').onclick = () => this.close(true);
    this.el.querySelector('.go').onclick = () => app.go(this.id);
    this.el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); this.close(true); } });
    this.list.addEventListener('keydown', e => this.walk(e));
    this.list.addEventListener('click', e => { const id = e.target.closest('button')?.dataset.id; if (id) app.pick(id); });
    // the ring for the keyboard is drawn where the cat is
    this.list.addEventListener('focusin', () => app.redraw()); this.list.addEventListener('focusout', () => app.redraw());
  }

  // ---- which cat is under this point ----
  hit(x, y) { return this.under(x, y).id ?? null; }
  // a cat, or one of the two machines in the pantry: whatever is nearer to you
  under(x, y) {
    const { office, labels, camera } = this.app, over = labels.at(x, y);
    if (over && office.cats.has(over)) return { id: over };
    ray.setFromCamera(new THREE.Vector2(x / frame.w * 2 - 1, 1 - y / frame.h * 2), camera);
    let best = null, far = Infinity;
    const take = (id, at, by = 0) => { if (!at) return; const d = at.distanceTo(ray.ray.origin) + by; if (d < far) { far = d; best = id; } };
    for (const [id, a] of office.cats) take(id, ray.ray.intersectSphere(ball.set(v.set(a.x, a.y + 0.5 * a.cat.size, a.z), 0.58 * a.cat.size), new THREE.Vector3()));
    for (const [id, d] of office.desks) {
      if (!office.cats.has(id)) continue;
      const o = d.desk.object; o.updateMatrixWorld();
      one.copy(ray.ray).applyMatrix4(back.copy(o.matrixWorld).invert());
      const at = one.intersectBox(box.set(v.set(-d.desk.w / 2, 0, -0.95), new THREE.Vector3(d.desk.w / 2, 1.15, d.desk.d / 2 + 0.05)), new THREE.Vector3());
      take(id, at && at.applyMatrix4(o.matrixWorld), 0.05);
    }
    const m = office.machineAt(ray.ray); if (m && m.far < far) return { machine: m.i };
    return best === null ? {} : { id: best };
  }

  // ---- keyboard ----
  order() {
    const { office } = this.app, ids = [...office.queue];
    for (const t of office.arranged?.teams ?? []) for (const id of [t.lead.id, ...t.members.map(m => m.node.id)]) if (!ids.includes(id)) ids.push(id);
    for (const n of office.arranged?.pantry ?? []) if (!ids.includes(n.id)) ids.push(n.id);
    return ids.filter(id => office.cats.has(id));
  }
  walk(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], all = [...this.list.children];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const i = all.indexOf(document.activeElement), next = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + step + all.length) % all.length;
    all[next]?.focus(); all.forEach((b, k) => { b.tabIndex = k === next ? 0 : -1; });
  }
  buttons() {
    const { office, labels } = this.app, key = office.version + '|' + labels.names;
    if (key === this.version) return;
    this.version = key;
    const held = document.activeElement?.parentElement === this.list ? document.activeElement.dataset.id : null, old = new Map([...this.list.children].map(b => [b.dataset.id, b]));
    const ids = this.order();
    ids.forEach((id, i) => {
      let b = old.get(id); old.delete(id);
      if (!b) { b = document.createElement('button'); b.dataset.id = id; b.tabIndex = -1; }
      const n = office.cats.get(id).node, says = [labels.names ? n.name : this.role(id, false), APPS[n.app], SAYS[n.status].toLowerCase()].filter(Boolean).join(', ');
      if (b.ariaLabel !== says) b.ariaLabel = says;
      if (this.list.children[i] !== b) this.list.insertBefore(b, this.list.children[i] ?? null);
    });
    for (const b of old.values()) b.remove();
    const all = [...this.list.children];
    if (held && !this.list.contains(document.activeElement)) (all.find(b => b.dataset.id === held) ?? all[0])?.focus();
    if (!all.some(b => b.tabIndex === 0)) all.forEach((b, k) => { b.tabIndex = k ? -1 : 0; });
    else { let first = true; for (const b of all) if (b.tabIndex === 0) { if (!first) b.tabIndex = -1; first = false; } }
  }

  // ---- the paper ----
  open(id) {
    if (!this.app.office.cats.has(id)) return;
    this.id = id; this.html = null; this.el.hidden = false; this.side = null; this.at = null;
    this.fill(); this.el.focus({ preventScroll: true });
    this.app.changed(id); this.app.redraw();
  }
  close(back = false) {
    if (this.id === null) return;
    const id = this.id;
    this.id = null; this.el.hidden = true; this.line.style.display = 'none';
    this.app.changed(null);
    if (back && !this.app.back(id)) giveBack([...this.list.children].find(b => b.dataset.id === id), this.list.children[0], 'btnStaff');
    this.app.redraw();
  }

  boss(id) {
    const a = this.app.office.arranged, by = a?.teams.flatMap(t => t.members).find(m => m.node.id === id)?.boss ?? this.app.office.cats.get(id)?.node.parent;
    return by && this.app.state()?.nodes.find(n => n.id === by && n.kind !== 'workflow');
  }
  role(id, named = this.app.labels.names) {
    const a = this.app.office.cats.get(id), n = a.node;
    if (a.lead || !n.parent) return 'Lead';
    const by = this.boss(id);
    if (!by) return 'Helper';
    return named ? `Helper of ${by.name}` : this.app.office.cats.get(by.id)?.lead ? 'Helper of the lead' : 'Helper of another helper';
  }
  fill() {
    const { app } = this, a = app.office.cats.get(this.id);
    if (!a) return this.close(this.el.contains(document.activeElement));
    const n = a.node, now = app.now(), s = n.status, names = app.labels.names, sample = app.mode() === 'sample';
    const from = s === 'waiting' ? n.waitingSince : s === 'done' || s === 'failed' ? n.endedAt : null;
    let state = SAYS[s], note = '';
    if (s === 'waiting') {
      state = !from ? 'Waiting for you' : n.waitCut ? `Waiting for you since ${since(from, now)}` : `Waiting for you <time>${clockText(now - from)}</time>`;
      if (from && n.waitCut) note = 'The engine was not running during a part of this wait, so its length is not known.';
    } else if (from) state += ` ${ago(now - from)}`;
    const rows = [], where = s === 'waiting' ? answerIn(n.app) : '';
    if (n.tool && s === 'working') rows.push([n.app === 'codex' ? 'Last used' : 'Tool now', text(toolName(n.tool)).replace(/_+/g, '$&<wbr>')]);      // Codex's files do not say what runs at this moment
    if (n.startedAt) rows.push(['Started', `${clock(n.startedAt)}, ${ago(now - n.startedAt)}`]);
    if (n.lastEventAt && (s === 'working' || s === 'idle')) rows.push(['Last activity', ago(now - n.lastEventAt)]);
    if (tokenText(n.tokens ?? NaN)) rows.push(['Tokens used', tokenText(n.tokens)]);
    const html = `<h2 id="cardName">${names ? text(n.name) : a.lead ? 'A lead' : 'A helper'}</h2><p class="who">${appTag(n.app)} ${text(this.role(this.id))}</p>` +
      `<p class="is ${s}">${glyph(s)}<span>${state}</span></p>${note ? `<p class="note">${note}</p>` : ''}` +
      (where ? `<p class="answer">${where}${sample ? '<small>This is a sample. No reply is needed.</small>' : ''}</p>` : '') +
      `<dl>${rows.map(([k, x]) => `<dt>${k}</dt><dd>${x}</dd>`).join('')}</dl>` + (app.lost() ? '<p class="note">As last seen. The engine is not answering now.</p>' : '');
    if (html !== this.html) { this.el.querySelector('.facts').innerHTML = this.html = html; this.h = 0; }
    const go = this.el.querySelector('.go'), near = app.there(this.id);
    if (go.hidden !== near) { if (near && document.activeElement === go) this.el.focus({ preventScroll: true }); go.hidden = near; this.h = 0; }
  }

  // called after every drawn picture
  draw() {
    this.buttons();
    const { office, camera } = this.app, spot = (a, up = 0.5) => { v.set(a.x, a.y + up * a.cat.size, a.z).project(camera); return { x: (v.x + 1) / 2 * frame.w, y: (1 - v.y) / 2 * frame.h }; };
    const reach = a => { const p = spot(a, 0), q = spot(a, 1); return Math.max(14, Math.hypot(p.x - q.x, p.y - q.y) * 0.75); };
    const held = document.activeElement?.parentElement === this.list && office.cats.get(document.activeElement.dataset.id);
    if (held) { const p = spot(held), r = reach(held); Object.assign(document.activeElement.style, { left: p.x - r + 'px', top: p.y - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px' }); }
    if (this.id === null) return;
    const a = office.cats.get(this.id);
    if (!a) return this.close(this.el.contains(document.activeElement));      // its session is gone, but not the keyboard's place
    this.fill();
    if (!this.h) { this.w = this.el.offsetWidth; this.h = this.el.offsetHeight; }
    const p = spot(a, a.mode === 'sleep' ? 0.22 : 0.5), r = reach(a), narrow = frame.narrow, L = this.app.left() + 24, edge = this.app.right(), R = edge - 24, T = this.app.top() + 16, B = this.app.bottom() - (narrow ? 12 : 24);
    if (frame.tall) { this.el.style.transform = ''; this.line.style.display = 'none'; return; }      // a sheet at the bottom
    if (narrow) { this.el.style.transform = `translate(${((innerWidth - this.w) / 2).toFixed(0)}px, ${(B - this.h).toFixed(0)}px)`; this.line.style.display = 'none'; return; }
    const gap = r + 44, right = p.x + gap + this.w <= R, left = p.x - gap - this.w >= L;
    const y = Math.min(B - this.h, Math.max(T, p.y - this.h * 0.42)), place = side => Math.min(R - this.w, Math.max(L, side > 0 ? p.x + gap : p.x - gap - this.w));
    // the side where it hides fewer cats; once chosen it stays there while it fits
    const hides = side => { const x = place(side); let k = 0; for (const o of office.cats.values()) { const q = spot(o); if (q.x > x - 10 && q.x < x + this.w + 10 && q.y > y - 20 && q.y < y + this.h + 20) k += o === a ? 9 : 1; } return k; };
    if (!this.side || (this.side > 0 ? !right && left : !left && right)) this.side = right && left ? (hides(-1) < hides(1) ? -1 : 1) : right || !left ? 1 : -1;
    const x = place(this.side);
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const x1 = this.side > 0 ? x : x + this.w, y1 = Math.min(y + this.h - 14, Math.max(y + 14, p.y)), x0 = p.x + this.side * r * 0.8, seen = p.x > L - 12 && p.x < edge && p.y > T - 10 && p.y < innerHeight && (x1 - x0) * this.side > 4;
    this.line.style.display = seen ? '' : 'none';
    if (seen) this.line.innerHTML = `<path d="M${x0.toFixed(1)} ${p.y.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}"/><circle cx="${x0.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4"/>`;
  }
}

// ---- what you hold ----------------------------------------------------------------------------------------
// A press on a machine puts one thing in your hand, and the next cat you click has it. While you hold it the page says so in one
// line, and Escape or the button beside the line puts it back. It is kept here and nowhere else, and gone with the page.
export class Hand {
  // app: { office, sound(kind), spot(machine), quiet(), redraw() }: quiet: nothing in the room moves now, so nothing falls either
  constructor(app) {
    Object.assign(this, { app, treat: null, at: null, from: null });
    this.el = document.getElementById('hand'); this.near = document.getElementById('held'); this.cats = document.getElementById('cats'); this.says = this.cats.ariaLabel; this.list = document.getElementById('machines');
    this.el.addEventListener('click', e => { if (e.target.closest('button')) this.putBack(true); });
    this.list.addEventListener('click', e => { const i = e.target.closest('button')?.dataset.machine; if (i) this.press(Number(i), true); });
    this.list.addEventListener('focusin', () => app.redraw()); this.list.addEventListener('focusout', () => app.redraw());
    app.office.landed = treat => this.take(treat);
  }
  get busy() { return !!this.treat || !!this.app.office.falling; }
  press(i, keys = false) {
    if (this.app.quiet()) return;
    this.drop(); this.from = keys ? this.list.children[i] : null;
    this.app.office.press(i); this.app.sound('drop'); this.app.redraw();
  }
  take(treat) {
    this.treat = treat; this.cats.ariaLabel = `Cats. Arrow keys go from one to the next, Enter gives it ${treat.name}.`;
    this.el.innerHTML = `${treatArt(treat)}<span><i>You have ${treat.name}. </i>Click a cat to give it</span><button>Put it back</button>`;
    this.near.innerHTML = treatArt(treat); this.follow(); this.app.redraw();
  }
  // to this cat; says whether there was something to give
  give(id) {
    if (!this.treat || !this.app.office.give(id, this.treat)) return false;
    this.drop(); this.app.sound('yum'); this.app.redraw(); return true;
  }
  putBack(byButton = false) { if (!this.busy) return false; const inside = byButton || this.el.contains(document.activeElement); this.drop(); if (inside) giveBack(this.from, 'btnPantry'); this.app.redraw(); return true; }
  drop() { this.app.office.takeBack(); if (!this.treat) return; this.treat = null; this.cats.ariaLabel = this.says; this.el.replaceChildren(); this.near.hidden = true; this.near.replaceChildren(); }
  // the pointer of a mouse is at this place of the room, or not on the room (null)
  follow(at = this.at) { this.at = at; this.near.hidden = !this.treat || !at; if (at && this.treat) this.near.style.transform = `translate(${Math.min(at.x + 12, frame.w - 44)}px, ${Math.min(at.y + 10, frame.h - 44)}px)`; }
  // the ring for the keyboard is drawn where the machine is
  draw() {
    const b = document.activeElement; if (b?.parentElement !== this.list) return;
    const r = this.app.spot(Number(b.dataset.machine)); if (r) Object.assign(b.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.right - r.left + 8 + 'px', height: r.bottom - r.top + 8 + 'px' });
  }
}

// ---- the staff list ---------------------------------------------------------------------------------------
// One row for each session the office holds, also those the room has no place for. A row is a button that goes to its cat.
export class Staff {
  // app: { arranged(), labels, now(), lost(), lostAt(), inRoom(id), chosen(), go(id), changed() }
  constructor(app) {
    Object.assign(this, { app, pick: 'all', rows: new Map(), at: 0, seen: '' });
    this.el = document.getElementById('staff'); this.list = this.el.querySelector('ul');
    this.el.querySelector('.shut').onclick = () => this.close(true);
    for (const b of this.el.querySelectorAll('[data-pick]')) b.onclick = () => { this.pick = b.dataset.pick; this.list.scrollTop = 0; this.draw(true); };
    this.list.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.getAttribute('aria-disabled') !== 'true') this.app.go(b.dataset.id); });
    this.list.addEventListener('keydown', e => this.walk(e));
  }
  get open() { return !this.el.hidden; }
  show() { if (this.open) return; this.from = document.activeElement; this.el.hidden = false; this.draw(true); this.app.changed(); this.el.focus({ preventScroll: true }); }
  close(back = false) {
    if (!this.open) return;
    this.el.hidden = true;
    if (back) giveBack(this.from, 'btnStaff');
    this.app.changed();
  }
  focus(id) { const b = this.open && this.rows.get(id)?.b; if (b?.isConnected) { this.stop(b); b.focus({ preventScroll: true }); } return !!b?.isConnected; }

  buttons() { return [...this.list.querySelectorAll('button')]; }
  stop(b) { for (const o of this.buttons()) o.tabIndex = o === b ? 0 : -1; }      // the one stop for Tab
  walk(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = this.buttons();
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const i = all.indexOf(document.activeElement), next = all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : Math.min(all.length - 1, Math.max(0, i + step))];
    if (next) { this.stop(next); next.focus(); }
  }

  words(n, names, all) {
    const { app } = this, now = app.now(), s = n.status, boss = n.boss && all.find(m => m.id === n.boss), only = this.pick === 'waiting';
    const who = !n.depth ? 'Lead' : names ? `Helper of ${boss?.name ?? 'somebody'}` : boss?.depth ? 'Helper of another helper' : 'Helper of the lead';
    const when = s === 'waiting' ? (!n.waitingSince ? '' : n.waitCut ? `since ${since(n.waitingSince, now)}` : clockText(now - n.waitingSince))
      : s === 'done' || s === 'failed' ? (n.endedAt ? ago(now - n.endedAt) : '') : n.lastEventAt ? `active ${ago(now - n.lastEventAt)}` : '';
    const doing = s === 'waiting' ? answerIn(n.app) : s === 'working' && n.tool ? (n.app === 'codex' ? 'last used ' : '') + toolName(n.tool) : '', near = app.inRoom(n);
    return { near, title: doing.length > 24 ? doing : '', html: `${glyph(s)}<span class="who"><b>${names ? text(n.name) : n.depth ? 'A helper' : 'A lead'}</b> ${appTag(n.app)}</span> <span class="when">${when}</span> ` +
      `<span class="does">${only ? `<span class="sr">${SAYS[s]}, </span>${doing ? `<span class="tool">${text(doing)}</span>, ` : ''}${text(who)}` : `<span class="sr">${text(who)}, </span>${SAYS[s]}${doing ? `, <span class="tool">${text(doing)}</span>` : ''}`}</span>${near ? '' : ' <span class="out">not in the room</span>'}` };
  }
  draw(now = false) {
    if (!this.open) return;
    const { app } = this, at = performance.now(), a = app.arranged(), names = app.labels.names, chosen = app.chosen(), key = [names, app.lost(), chosen, a?.staff.map(n => n.id + n.status)].join();
    if (!now && key === this.seen && at - this.at < 250) return;
    this.at = at; this.seen = key;
    const all = a?.staff ?? [], waiting = all.filter(n => n.status === 'waiting').sort((x, y) => (x.waitingSince ?? 0) - (y.waitingSince ?? 0) || (x.id < y.id ? -1 : 1));
    const put = (el, words) => { if (el.textContent !== words) el.textContent = words; };
    const some = this.pick === 'waiting' ? waiting : all;
    for (const b of this.el.querySelectorAll('[data-pick]')) { const mine = b.dataset.pick === this.pick; b.setAttribute('aria-pressed', mine); put(b.querySelector('b'), String(b.dataset.pick === 'waiting' ? waiting.length : all.length)); }
    const note = this.el.querySelector('.note'); note.hidden = !app.lost();
    put(note, app.lost() ? `As last seen${app.lostAt() ? `, at ${app.lostAt()}` : ''}. The engine is not answering now.` : '');
    const rest = this.el.querySelector('.rest');
    put(rest, !some.length ? (this.pick === 'waiting' ? 'Nobody is waiting for you.' : 'Nobody is working, and nobody has finished lately.') : this.pick === 'all' && a.staffLeft ? `${a.staffLeft} more finished or went quiet earlier. They are not listed.` : ''); rest.hidden = !rest.textContent;
    // the buttons stay the same ones, so that a press or the keyboard's place is not lost when a clock goes on
    const held = this.list.contains(document.activeElement) ? this.buttons().indexOf(document.activeElement) : -1, had = document.activeElement, old = new Set(this.rows.keys());
    some.forEach((n, i) => {
      let r = this.rows.get(n.id); old.delete(n.id);
      if (!r) { const li = document.createElement('li'), b = document.createElement('button'); b.dataset.id = n.id; b.tabIndex = -1; li.append(b); this.rows.set(n.id, r = { li, b }); }
      const w = this.words(n, names, all), cls = `${n.status}${n.depth || this.pick === 'waiting' ? '' : ' lead'}`;
      if (r.html !== w.html) r.b.innerHTML = r.html = w.html;
      if (r.title !== w.title) { r.title = w.title; w.title ? r.b.title = w.title : r.b.removeAttribute('title'); }
      if (r.li.className !== cls) r.li.className = cls;
      r.li.style.setProperty('--in', this.pick === 'waiting' ? 0 : Math.min(3, n.depth));
      w.near ? r.b.removeAttribute('aria-disabled') : r.b.setAttribute('aria-disabled', 'true');
      n.id === chosen ? r.b.setAttribute('aria-current', 'true') : r.b.removeAttribute('aria-current');
      if (this.list.children[i] !== r.li) this.list.insertBefore(r.li, this.list.children[i] ?? null);
    });
    for (const id of old) { this.rows.get(id).li.remove(); this.rows.delete(id); }
    const left = this.buttons();
    if (left.filter(b => b.tabIndex === 0).length !== 1) this.stop(left.find(b => b.tabIndex === 0) ?? left[0]);
    if (held >= 0 && document.activeElement !== had) { const b = had.isConnected ? had : left[Math.min(held, left.length - 1)]; if (b) { this.stop(b); b.focus({ preventScroll: true }); } else this.el.focus(); }
  }
}
