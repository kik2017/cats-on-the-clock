// The picture to share: the office as it is now with a few measured figures, painted here and saved as a file. It is sent nowhere.
//   figures()  what is counted, each with its own period; one that is not known is null and is left off
//   paint()    puts the room, the tickets and the figures on a canvas
//   Share      the paper with the preview, the two formats, the box for names, and Save
import { clockText } from './model.js';
import { text, span, clock, since, giveBack } from './marks.js';

const FONT = 'Bahnschrift, "DIN Alternate", "Gill Sans", system-ui, sans-serif', INK = '#203332', PAPER = '#FFF5DE', BAR = '#162A2B', FAINT = '#4F6059', YELLOW = '#FFE047';
// room: how much of the height the room gets; the rest is paper
export const FORMATS = { wide: { w: 1600, h: 900, room: 624 }, tall: { w: 1080, h: 1920, room: 1240 } };
export const MAKER = '© 2026 @waitingonthecat';

const day = at => new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
const known = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const both = t => t.waits > 1 && known(t.longest) && known(t.waited) && span(t.waited) !== span(t.longest);

// From what the office's server says about today, or from the sample run. Gives { list: [[figure, what it is, its period]], notes: [lines] }
export function figures(f, sample = false) {
  const list = [], notes = [], put = (v, says, words, when) => { if (known(v)) list.push([says(v), words(v), when]); };
  const span12 = sample ? 'sample run' : 'last 12 hours';      // both counted by the same rule: lib/facts.mjs
  put(f?.sessions, String, v => (v === 1 ? 'lead session' : 'lead sessions'), span12);
  put(f?.helpers, String, v => (v === 1 ? 'helper' : 'helpers') + (f.sessions === 1 ? ' it started' : ' they started'), span12);
  const t = f?.today, when = sample ? 'sample run' : 'today';
  if (t && known(t.waits)) {
    put(t.waits, String, v => (v === 1 ? 'time a cat queued at my door' : 'times a cat queued at my door'), when);
    // One wait, and all the time somebody stood there. Where both read the same, the second says nothing and is left off
    if (t.waits) { put(t.longest, span, () => 'the longest wait of one cat', when); if (both(t)) put(t.waited, span, () => 'total time with a cat at my door', when); }
  }
  if (sample) notes.push('Made-up sessions from the sample run.');
  else if (t && known(t.from) && known(t.to)) {
    // what was not recorded is said, as it can only make a figure too low
    const began = known(t.before) && t.before > 0 ? 'recording since ' + clock(t.from + t.before) : 'recording since before midnight', gaps = known(t.missing) ? t.missing - (t.before ?? 0) : 0;
    notes.push(`Today: ${day(t.to)}, ${clock(t.from)} to ${clock(t.to)}, ${began}${gaps >= 60e3 ? `, ${span(gaps)} of it not recorded` : ''}.`);
    if (both(t)) notes.push('The total counts time with several cats at the door only once.');
    if (f.codex === 'out') notes.push('Waits of Codex are not counted.'); else if (f.codex === 'unsure') notes.push('Waits of Codex may be missing.');
  }
  return { list, notes };
}

// room: a canvas with the room; tickets: [{ x, y, clock, name }] and cards: [{ x, y, name }], in parts of the room's picture.
// Gives back every word it painted with its place, for the checks.
export function paint(canvas, { format, sample, room, tickets, cards, list, notes }) {
  const { w, h, room: H } = FORMATS[format], tall = format === 'tall', g = canvas.getContext('2d'), said = [];
  canvas.width = w; canvas.height = h;
  const say = (words, x, y, size, { colour = INK, weight = 600, align = 'left', max = 1e9, space = 0 } = {}) => {
    g.letterSpacing = space + 'px'; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = colour;
    const set = s => { g.font = `${weight} ${s}px ${FONT}`; return g.measureText(words).width; };
    let wide = set(size); if (wide > max) wide = set(size *= max / wide);      // other letters are wider: smaller, never cut
    g.fillText(words, x, y); const x0 = align === 'center' ? x - wide / 2 : align === 'right' ? x - wide : x; said.push([words, x0, y - size * 0.78, x0 + wide, y + size * 0.22]); return wide;
  };
  const box = (x, y, bw, bh, colour) => { g.fillStyle = colour; g.beginPath(); g.roundRect(x, y, bw, bh, 5); g.fill(); };
  g.fillStyle = '#1D3335'; g.fillRect(0, 0, w, h); g.drawImage(room, 0, 0, w, H);

  // names of the leads, if they are wanted, then who waits, over them
  const name = s => { const all = [...s]; return all.length > 24 ? all.slice(0, 23).join('') + '…' : s; }, taken = [], S = (tall ? 1.35 : 1) * (tickets.length > 4 ? 0.85 : 1);
  const place = (x, y, bw, bh) => { x = Math.min(w - bw / 2 - 8, Math.max(bw / 2 + 8, x)); let top = y - bh; for (let i = 0; i < 12 && taken.some(t => x - bw / 2 < t[2] && x + bw / 2 > t[0] && top < t[3] && top + bh > t[1]); i++) top -= bh * 0.35; top = Math.max(8, top); taken.push([x - bw / 2 - 2, top - 2, x + bw / 2 + 2, top + bh + 2]); return [x, top]; };
  for (const t of tickets) {
    const words = t.name ? name(t.name) : '', size = 27 * S, small = 15 * S; g.letterSpacing = '0px'; g.font = `700 ${size}px ${FONT}`; const a = g.measureText(t.clock).width; g.font = `600 ${small}px ${FONT}`;
    const bw = Math.max(a, words ? g.measureText(words).width : 0) + 20 * S, bh = (words ? 56 : 38) * S, [x, top] = place(t.x * w, t.y * H, bw, bh);
    g.fillStyle = YELLOW; g.fillRect(x - 1.5, top + bh, 3, Math.max(0, t.y * H - top - bh));      // a stalk, where the ticket had to go higher
    box(x - bw / 2, top, bw, bh, YELLOW); g.beginPath(); g.moveTo(x - 7, top + bh - 0.5); g.lineTo(x + 7, top + bh - 0.5); g.lineTo(x, top + bh + 8); g.fill();
    say(t.clock, x, top + 29 * S, size, { colour: '#1F1B06', weight: 700, align: 'center' }); if (words) say(words, x, top + 48 * S, small, { colour: '#1F1B06', align: 'center' });
  }
  for (const c of cards) { const size = 17 * S; g.font = `700 ${size}px ${FONT}`; const words = name(c.name), bw = g.measureText(words).width + 20 * S, bh = 29 * S, [x, top] = place(c.x * w, c.y * H, bw, bh); box(x - bw / 2, top, bw, bh, PAPER); say(words, x, top + 21 * S, size, { weight: 700, align: 'center' }); }

  // the paper: figures side by side, or two by two; a double rule over them, as on an office form
  g.fillStyle = PAPER; g.fillRect(0, H, w, h - H);
  // made up is made up, also when somebody cuts a piece out: right across the paper behind the figures, and a stamp on the room
  if (sample) { say('SAMPLE', w / 2, H + (tall ? 400 : 206), tall ? 300 : 250, { colour: '#EBDDBB', weight: 700, align: 'center', max: w - 40, space: tall ? 8 : 60 }); stamp(g, w * (tall ? 0.56 : 0.62), H * (tall ? 0.942 : 0.86), tall ? 84 : 76, said); }
  g.fillStyle = INK; g.fillRect(0, H + 10, w, 2); g.fillRect(0, H + 16, w, 2);
  // wide: who was there takes less room than the waits, and a thin line stands between the two
  const M = tall ? 64 : 56, who = list.filter(l => /^(?:lead|helper)/.test(l[1])).length, waits = list.length - who, unit = (w - 2 * M) / (who * 0.78 + waits || 1), wide = i => (tall ? (w - 2 * M) / 2 : unit * (i < who ? 0.78 : 1));
  if (!tall && who && waits) { g.fillStyle = '#20333266'; g.fillRect(M + who * wide(0) - 22, H + 46, 2, 118); }
  list.forEach(([figure, what, when], i) => {
    const at = tall && list.length === 5 && i > 2 ? i + 1 : i;      // tall: the longest wait and the total stand side by side
    const x = tall ? M + (at % 2) * wide(i) : M + Math.min(i, who) * wide(0) + Math.max(0, i - who) * unit, y = H + (tall ? 102 + Math.floor(at / 2) * 156 : 100), max = wide(i) - (i < who ? 34 : 20);
    say(figure, x, y, tall ? 84 : 72, { weight: 700, max }); say(what, x, y + (tall ? 42 : 36), tall ? 27 : 22, { max }); say(when, x, y + (tall ? 76 : 63), tall ? 24 : 19, { colour: FAINT, weight: 500, max });
  });
  if (!list.length) say('No figures yet', M, H + 100, tall ? 60 : 52, { weight: 700 });
  notes.forEach((n, i) => say(n, M, h - (tall ? 62 : 26) - (notes.length - 1 - i) * (tall ? 31 : 22), tall ? 22 : 16, { colour: FAINT, weight: 500, max: w - 2 * M - (tall ? 0 : 440) }));
  say(`cats on the clock  ${MAKER}`, w - M, h - (tall ? 24 : 26), tall ? 22 : 17, { align: 'right', max: tall ? w - 2 * M : 420 });
  return said;
}
function stamp(g, x, y, size, said) {
  g.save(); g.translate(x, y); g.rotate(-0.07); g.font = `700 ${size}px ${FONT}`; g.letterSpacing = size * 0.16 + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText('SAMPLE').width + size * 0.5, h = size * 1.2; g.globalAlpha = 0.9; g.fillStyle = BAR; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 8); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = PAPER; g.lineWidth = size / 18; g.setLineDash([size / 5, size / 9]); g.strokeRect(-w / 2 + size / 11, -h / 2 + size / 11, w - size / 5.5, h - size / 5.5); g.fillStyle = PAPER; g.fillText('SAMPLE', size * 0.08, size * 0.05); g.restore();
  said.push(['SAMPLE', x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
}
export const ticketClock = (n, now) => (!n.waitingSince ? 'waiting' : n.waitCut ? 'since ' + since(n.waitingSince, now) : clockText(now - n.waitingSince));

export class Share {
  // app: { mode(), lost(), ready(), sampleFigures(), picture(format): { room, tickets, cards }, changed() }
  constructor(app) {
    Object.assign(this, { app, el: document.getElementById('share'), format: 'wide', names: false, got: null, busy: false, canvas: document.createElement('canvas'), said: [] });
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const what = b.dataset.do; if (what === 'close') this.close(); else if (what === 'save') this.save(); else { this.format = what; this.draw(); } });
    this.el.addEventListener('change', e => { if (e.target.id === 'shareNames') { this.names = e.target.checked; this.draw(); } });
  }
  get open() { return !this.el.hidden; }
  async show() {
    this.from = document.activeElement; this.names = false; this.got = null; this.note = ''; this.el.hidden = false; this.shell(); this.app.changed();
    this.el.focus({ preventScroll: true }); await this.load();
  }
  close() { if (!this.open) return; const inside = this.el.contains(document.activeElement); this.el.hidden = true; this.canvas.width = this.canvas.height = 0; this.el.replaceChildren(); if (inside) giveBack(this.from, 'btnShare'); this.app.changed(); }

  async load() {
    if (this.app.mode() === 'live') { try { const r = await fetch('/figures', { cache: 'no-store' }); this.got = r.ok ? await r.json() : null; } catch { this.got = null; } }
    if (this.open) this.draw();
  }
  shell() {
    this.el.innerHTML = `<button class="shut" data-do="close" aria-label="Close">×</button><h2>A picture to share</h2><div class="look"></div>
      <div class="pick" role="group" aria-label="Format"><button data-do="wide">Wide</button><button data-do="tall">Tall</button></div>
      <label><input type="checkbox" id="shareNames"> Show the names of your sessions</label>
      <p class="note" role="status"></p><p class="ends"><button class="main" data-do="save">Save picture</button></p>`;
    this.el.querySelector('.look').append(this.canvas); this.canvas.setAttribute('role', 'img');
  }
  draw() {
    const { app } = this, sample = app.mode() === 'sample', off = app.lost() || !app.ready(), say = this.el.querySelector('.note');
    for (const b of this.el.querySelectorAll('.pick button')) b.setAttribute('aria-pressed', b.dataset.do === this.format);
    this.el.querySelector('[data-do=save]').disabled = off; this.canvas.hidden = off; this.el.classList.toggle('upright', this.format === 'tall');
    if (off) { say.textContent = app.lost() ? 'There is no data now, so there is nothing to show.' : 'Waiting for the first data.'; return; }
    const { list, notes } = figures(sample ? app.sampleFigures() : this.got, sample), { room, tickets, cards } = app.picture(this.format);
    this.said = paint(this.canvas, { format: this.format, sample, room, tickets: this.names ? tickets : tickets.map(t => ({ ...t, name: '' })), cards: this.names ? cards : [], list, notes });
    this.canvas.setAttribute('aria-label', `The picture: ${list.map(l => l.join(', ')).join('; ')}`);
    say.textContent = this.note || `Saved on this computer and sent nowhere.${sample ? '' : ' Look at it before you post it: the lettering on your wall is on it too.'}`;
  }
  // the name of the file, with nothing of yours in it
  file(at = new Date()) { return `cats-on-the-clock-${this.app.mode() === 'sample' ? 'sample-' : ''}${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}-${this.format}.png`; }
  async save() {
    const blob = await new Promise(r => this.canvas.toBlob(r, 'image/png')), say = this.el.querySelector('.note');
    if (!blob) { if (say) say.textContent = 'The browser could not make the picture.'; return; }
    const at = URL.createObjectURL(blob), a = document.createElement('a'); a.setAttribute('href', at); a.download = this.file(); a.click();      // a file for the browser's own downloads, not a way to another page
    setTimeout(() => URL.revokeObjectURL(at), 60000); if (say) say.textContent = `Saved as ${a.download}, where your browser puts downloads.`;
  }
}
