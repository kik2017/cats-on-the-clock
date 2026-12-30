// Words over the picture. One label for one cat and no more: a yellow ticket with the wait clock, or a card with the
// name and under it the running tool. From far away helpers show only the tool; their names come when you go closer.
import * as THREE from 'three';
import { glyph, appTag, APPS } from './theme.js';
import { clockText } from './model.js';
import { frame, since } from './marks.js';
import { DOOR } from './room.js';

const v = new THREE.Vector3(), NEAR = 82;       // pixels for one unit of floor, from which helpers are named
const text = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class Labels {
  constructor(root) { this.root = root; this.all = new Map(); this.names = true; this.panels = []; }

  put(key, cls, x, y, z, html, { scale = 1, rank = 5, max = 0, below = false, gap = 0, side = 0, else: other = 0 } = {}) {
    v.set(x, y, z).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.2) return;
    let e = this.all.get(key);
    if (!e) { const el = document.createElement('div'); this.root.append(el); this.all.set(key, e = { el }); }
    if (e.cls !== cls) { e.el.className = 'label ' + cls; e.cls = cls; e.w = 0; }
    if (e.html !== html) { e.el.innerHTML = html; e.html = html; e.w = 0; }
    if (max && Math.abs(max - (e.max ?? 0)) > 1) { e.el.style.maxWidth = max.toFixed(0) + 'px'; e.max = max; e.w = 0; }
    const over = other && (1 - v.set(x, other, z).project(this.camera).y) / 2 * this.h; v.set(x, y, z).project(this.camera);
    Object.assign(e, { seen: true, side, over, mid: (v.x + 1) / 2 * this.w, x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h + (below ? gap : -gap), scale, rank, below, far: this.camera.position.distanceTo(v.set(x, y, z)) });
  }
  // the cat whose label lies under this point of the screen
  at(x, y) {
    for (const [key, e] of [...this.all].sort((a, b) => a[1].rank - b[1].rank)) if (e.shown && e.box && x >= e.box.x0 && x <= e.box.x1 && y >= e.box.y0 && y <= e.box.y1) return key.slice(1);
    return null;
  }
  // pixels that one unit of floor takes at this place: text follows the zoom, within limits
  px(x, z) { const far = this.camera.position.distanceTo(v.set(x, 0.5, z)); return this.h / (2 * far * Math.tan(this.camera.fov * Math.PI / 360)); }

  // Where the tickets of the queue hang: over the cats, a little lower where the first one would touch your sign, and at their feet
  // where that is not enough. It goes by the size of the picture alone, so no ticket jumps when the next cat moves up.
  hang(size) {
    const s = this.office.plan.spot(0), p = this.px(s.x, s.z), k = size(p), y = (x, y, z) => (1 - v.set(x, y, z).project(this.camera).y) / 2 * this.h;
    const sign = Math.max(...[-0.63, 0.63].map(x => y(DOOR.x + x, 2.33, DOOR.z + 0.1 - x * 0.36))), over = sign + 1 - (y(s.x, 1.62, s.z) - (12 + (this.names && p > 34 ? 66 : 51)) * k);
    return { feet: over > 11 * k, gap: 12 * k - Math.max(0, over) };
  }
  draw(office, camera, w, h, now) {
    Object.assign(this, { office, camera, w, h });
    for (const e of this.all.values()) e.seen = false;
    // in a clip the words have to be read on a phone, so they grow with the room; a ticket keeps to its cat's place in the queue
    const big = Math.max(1, w / 720), near = NEAR * (frame.tall ? big * 0.8 : 1);
    const size = p => (frame.tall ? Math.min(2.6, Math.max(0.92 * big, p / 68)) : Math.min(1.5, Math.max(0.92, p / 78)));
    const ticket = p => (frame.tall ? Math.min(3, Math.max(0.6, p / 42)) : size(p));
    const hang = frame.tall ? { feet: true } : this.hang(size);
    for (const [id, a] of office.cats) {
      const d = office.desks.get(id), n = a.node, s = a.status, lead = a.lead;
      if (s === 'waiting') {
        const aisle = frame.tall && a.at?.kind === 'queue' && a.at.index >= office.plan.row, p = this.px(a.x, a.z), side = !frame.tall && hang.feet && a.at?.kind === 'queue', k = side ? Math.max(0.6, Math.min(ticket(p), office.plan.step * p / 78)) : ticket(p) * (aisle ? 0.85 : 1);      // one behind the other there is no room for names, and the mark is the plate from its desk
        // a wait the engine could not follow has no length, only a beginning
        const time = !n.waitingSince ? 'waiting' : n.waitCut ? 'since ' + since(n.waitingSince, now) : clockText(now - n.waitingSince);
        const c = a.cat.now, head = c ? c.hipY + 0.4 * Math.sin(c.pitch) + c.headY : 1;
        const name = this.names && p > 34 && !aisle && a.at?.kind === 'queue' && a.phase === 'there' ? `<span>${text(n.name)}</span>` : '';
        // tall: the front row has its tickets at its feet, where the floor is empty, so that they cover neither a cat nor your sign
        const feet = hang.feet && a.phase === 'there' && a.at?.kind === 'queue' && a.at.index < office.plan.row, [y, z] = feet ? [0, a.z + 0.5] : [a.y + (head + 0.47) * a.cat.size, a.z];
        this.put('w' + id, 'ticket' + (n.waitCut ? ' cut' : '') + (feet ? ' feet' : ''), a.x, y, z, aisle ? `<b>${time}${Object.hasOwn(APPS, n.app ?? '') ? `<i class="plate ${n.app}"></i>` : ''}</b>` : `<b>${time}</b>` + name + appTag(n.app), { scale: k, rank: 0, below: feet, gap: hang.feet || a.phase !== 'there' ? 12 * k : hang.gap, max: name ? Math.max((office.plan.step - 0.14) * p / k, (side ? 5 : 20) + time.length * (n.waitCut ? 7.5 : 14)) : 999 });      // a name may be cut short, a clock never
      }
      // in the pantry the name lies at the cat's feet, as the bubbles are over its head; its desk keeps the name of the rug
      const away = s === 'idle' && office.pantry.has(id);
      if (away && this.names && a.phase === 'there' && a.at.kind === 'pantry') {
        const p = this.px(a.x, a.z), k = size(p) * 0.92;
        if (p > (lead ? 28 : near)) this.put('p' + id, 'card rests', a.x, 0, a.z + 0.95, `<b>${text(n.name)}</b>` + (p > near ? `<span>${appTag(n.app)}</span>` : ''), { scale: k, rank: 4, max: 1.3 * p / k });
      }
      if (!d) continue;
      const p = this.px(d.x, d.z), k = size(p), back = s === 'done' ? 0 : -0.62, named = this.names && (lead || p > near);
      const hidden = lead ? office.arranged?.teams.find(t => t.lead.id === id)?.hidden : 0;
      const name = named ? `<b>${s === 'waiting' || away ? glyph(s) : ''}${text(n.name)}</b>` : '';
      // the word for the tool stands on every card that is near enough to be read, names on or off
      // (a waiting one has it on its ticket, and its plate is on the desk it left)
      const app = (lead || p > near) && (s !== 'waiting' || name) ? appTag(n.app) : '';
      const doing = s === 'working' ? text(n.tool ?? '') : s === 'failed' || s === 'done' ? glyph(s) + s : '';
      const under = app || doing ? `<span${s === 'failed' || s === 'done' ? ' class="s"' : ''}>${app}${app && doing ? '&ensp;' : ''}${doing}</span>` : '';
      const more = hidden ? `<span class="more">+${hidden} not shown</span>` : '';
      if (!name && !under && !more) continue;
      if (s === 'waiting' && !lead) continue;       // it is at the door, with its name; here only the empty chair
      if (p < 26 && !lead && s !== 'failed') continue;       // no room for a word
      const far = !lead && s === 'working' && !name && !app, y = s === 'done' ? 1.30 : lead ? 2.02 : 1.80;
      // tall: the teams stand one behind the other, so a lead's name goes beside its desk, on its own rug, not over it on the next one;
      // where that place is taken, in a full house, it hangs over the desk as in the wide room
      const beside = lead && frame.tall;
      // there it may be as long as the bare floor beside it, up to where a clip is covered or the queue comes up the aisle
      // (nearly to the end of it with the whole office in view, where it is far away and a wide letter makes a name too long)
      const floor = beside && !office.aisle ? ((1 - frame.safe.right) * w - (v.set(d.x + d.desk.w / 2 + 0.1, 0.72, d.z).project(camera).x + 1) / 2 * w) / p : 0, free = Math.max(3.4, this.whole && floor > 6.35 ? Math.min(9, floor - 0.05) : Math.min(6.2, floor - 0.15));
      this.put('n' + id, `card${lead ? ' lead' : ''}${far ? ' far' : ''} ${s}`, d.x + Math.sin(d.yaw) * back, beside ? 0.72 : y, d.z + Math.cos(d.yaw) * back, name + under + more, { else: beside ? y : 0, side: beside ? (d.desk.w / 2 + 0.1) * p : 0, scale: k, rank: s === 'failed' ? 1 : lead ? 2 : 5, max: Math.max((beside ? free : lead ? 3.4 : 1.84) * p / k, !name && (s === 'failed' || s === 'done') ? 999 : app || s === 'failed' || s === 'done' ? 66 : 0) });      // a name may be cut short, "failed" never
    }
    const more = office.arranged?.queueMore;
    if (more) { const m = office.plan.more; this.put('more', 'ticket plain', m.x, 0.9, m.z, `+${more} more`, { scale: size(this.px(m.x, m.z)), rank: 0 }); }
    this.sort();
    for (const [key, e] of this.all) if (!e.seen) { e.el.remove(); this.all.delete(key); }
  }

  // No two labels lie on each other, and none lies on the face of a cat that sits nearer to you, or in the pantry. The more important
  // one keeps its place; the other steps up a little, and is left out if that is not enough. A wait clock never is.
  sort() {
    // tall: where a clip is covered by other people's buttons no word may stand; a wait is always shown,
    // except close to one cat or one team, where the others' tickets run out at the edges and the header still counts them
    const { safe } = frame, W = this.w, H = this.h, off = !frame.tall ? this.panels : [...this.panels, { x0: -W, x1: 3 * W, y0: -H, y1: safe.top * H }, { x0: -W, x1: 3 * W, y0: (1 - safe.bottom) * H, y1: 3 * H }, { x0: (1 - safe.right) * W, x1: 3 * W, y0: -H, y1: 3 * H }, { x0: -W, x1: 0, y0: -H, y1: 3 * H }];
    const list = [...this.all.values()].filter(e => e.seen).sort((a, b) => a.rank - b.rank || b.y - a.y), kept = [];
    for (const e of list) if (!e.w) { e.w = e.el.offsetWidth; e.hh = e.el.offsetHeight; }
    for (const e of list) if (e.side) e.x += e.side + e.w * e.scale / 2;
    // the tickets of the front row hang on one line, so that the waits compare at a glance
    const row = list.filter(e => e.below), line = Math.max(...row.map(e => e.y)); for (const e of row) e.y = frame.tall ? line : Math.min(e.y, H - e.hh * e.scale - 3);
    const faces = [...this.office.cats.values()].filter(a => a.cat.now).map(a => {
      const c = a.cat, y = a.y + (c.now.hipY + 0.4 * Math.sin(c.now.pitch) + c.now.headY) * c.size, r = 0.33 * c.size * this.px(a.x, a.z), far = this.camera.position.distanceTo(v.set(a.x, a.y, a.z));
      v.set(a.x, y, a.z).project(this.camera);
      const x = (v.x + 1) / 2 * this.w, q = (1 - v.y) / 2 * this.h;
      return { far, rests: a.at?.kind === 'pantry', x0: x - r, x1: x + r, y0: q - r * 1.35, y1: q + r * 0.8 };
    });
    const hit = (a, b, by) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > by && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > by;
    const place = () => { for (const e of list) {
      const w = e.w * e.scale / 2, h = e.hh * e.scale, step = e.below ? -h * 0.5 : e.side ? h * 0.25 : h * 0.5;
      let r = null, y = e.y;
      for (let i = 0; i <= (e.rank === 0 ? 8 : 2) && !r; i++) {
        y = e.y - i * step;
        const at = e.below ? { x0: e.x - w, x1: e.x + w, y0: y, y1: y + h } : { x0: e.x - w, x1: e.x + w, y0: y - h, y1: y };
        if (kept.some(k => hit(k, at, 1)) || ((e.rank || this.close) && off.some(k => hit(k, at, e.rank ? 0 : 2))) || (e.rank > 1 && faces.some(k => (k.far < e.far - 0.4 || k.rests && e.rank !== 4) && hit(k, at, 6)))) continue;
        r = at;
      }
      const must = e.rank === 0 && !this.close;
      if (!r && e.over) {
        const at = { x0: e.mid - w, x1: e.mid + w, y0: e.over - h, y1: e.over };
        if (!kept.some(k => hit(k, at, 1)) && !off.some(k => hit(k, at, 0))) { r = at; y = e.over; e.x = e.mid; }
      }
      if (!r && must) y = e.y;
      if (r) kept.push(r);
      e.box = r ?? { x0: e.x - w, x1: e.x + w, y0: y - h, y1: y };
      const show = !!r || must;
      if (e.shown !== show) { e.shown = show; e.el.style.visibility = show ? '' : 'hidden'; }
      e.el.style.transform = `translate(${(e.x - e.w / 2).toFixed(1)}px, ${(e.below ? y : y - e.hh).toFixed(1)}px) scale(${e.scale.toFixed(3)})`;
      e.el.style.transformOrigin = e.below ? '50% 0' : '50% 100%';
      e.el.style.zIndex = 1000 - e.rank * 100;
    } };
    const xs = list.map(e => e.x); place();
    // where they do not fit side by side one hangs a line lower: then all of them go up, so that none ends under a paper
    const under = Math.max(...row.map(e => e.box.y1)) - this.floor;
    if (under > 0) { for (const e of row) e.y -= under; list.forEach((e, i) => { e.x = xs[i]; }); kept.length = 0; place(); }
  }
}
