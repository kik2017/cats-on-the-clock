// Sound. Off until it is switched on, made here with Web Audio, and only ever for something that happened:
//   knock     a cat starts waiting for you
//   answered  its wait is over
//   done      one is done
//   failed    one failed
// There are two sets of them, notes and cats, both written for this office.
// Ear listens to the list of sessions and says what happened; Sound plays it. Nothing sounds for its own sake.
// Two softer ones, drop and yum, answer your own click on a machine in the pantry and on a cat you give something to.
export const SETS = {
  notes: { name: 'Notes', says: [['Knocking', 'a cat starts waiting for you'], ['Two notes up', 'one is answered, or done'], ['Two notes down', 'one failed'], ['A soft clunk', 'you pressed a machine in the pantry']] },
  cat: { name: 'Cat', says: [['A meow', 'a cat starts waiting for you'], ['A short trill, rising', 'one is answered'], ['A purr', 'one is done'], ['A small mew, falling', 'one failed'], ['A soft clunk', 'you pressed a machine in the pantry'], ['Three small bites', 'a cat has what you gave it']] },
};
const FIRST = ['knock', 'failed', 'done', 'answered'];      // when several things happen at once, the one that needs you is heard

export class Ear {
  constructor() { this.forget(); }
  forget() { this.known = null; }      // another list: what is in it has not just happened
  // nodes: the whole list, also those the room has no place for. Says the one thing worth a sound, or null.
  hear(nodes) {
    const was = this.known, now = new Map(), heard = new Set();
    for (const n of nodes) {
      if (n.kind === 'workflow') continue;
      now.set(n.id, { status: n.status, since: n.waitingSince });
      if (!was) continue;
      const b = was.get(n.id) ?? was.get(n.was);
      if (n.status === 'waiting') { if (b?.status !== 'waiting' || (n.waitingSince && b.since && n.waitingSince !== b.since)) heard.add('knock'); }
      else if (!b || b.status === n.status) continue;      // one that is new to the list with its end behind it is old news
      else if (n.status === 'failed') heard.add('failed');
      else if (n.status === 'done') heard.add('done'); else if (b.status === 'waiting') heard.add('answered');
    }
    // who has gone from the list is remembered, so that it is not news when it comes back
    if (was) for (const [id, b] of was) if (!now.has(id) && now.size + 1 < 4000) now.set(id, b);
    this.known = now;
    return FIRST.find(k => heard.has(k)) ?? null;
  }
}

// ---- the notes. at: when, on the clock of ctx. Each is over within a second -------------------------
const swell = (ctx, out, at, loud, long, rise = 0.004) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + long); g.connect(out); return g; };
const tone = (ctx, out, at, { from, to = from, loud, long, type = 'sine', rise }) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long * 0.6); o.connect(swell(ctx, out, at, loud, long, rise)); o.start(at); o.stop(at + long + 0.02); };
function rap(ctx, out, at, loud) {      // knuckles on a wooden door: a dull body and a short dry click
  tone(ctx, out, at, { from: 210, to: 128, loud, long: 0.13 }); tone(ctx, out, at, { from: 415, to: 330, loud: loud * 0.35, long: 0.06, type: 'triangle' });
  const n = Math.round(ctx.sampleRate * 0.03), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0, s = 1; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741824 - 1; }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(); src.buffer = b; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.4;
  src.connect(f); f.connect(swell(ctx, out, at, loud * 0.8, 0.03, 0.001)); src.start(at);
}
export function make(ctx, kind, at = ctx.currentTime, out = ctx.destination, set = 'notes') {
  if (set === 'cat') return VOICE[kind]?.(ctx, out, at);
  if (kind === 'knock') [0, 0.17, 0.34].forEach((t, i) => rap(ctx, out, at + t, [0.24, 0.19, 0.26][i]));
  if (kind === 'done' || kind === 'answered') [[0, 523], [0.11, 784]].forEach(([t, f]) => { tone(ctx, out, at + t, { from: f, loud: 0.085, long: 0.34, rise: 0.008 }); tone(ctx, out, at + t, { from: f * 3, loud: 0.012, long: 0.12 }); });
  if (kind === 'failed') [[0, 311], [0.2, 208]].forEach(([t, f]) => { tone(ctx, out, at + t, { from: f, to: f * 0.97, loud: 0.12, long: 0.42, rise: 0.012, type: 'triangle' }); });
}

// ---- the cat ------------------------------------------------------------------------------------------------
// A voice is a buzz with a pitch that moves, sent through three resonances that move too, as a mouth does when it opens and
// closes. Every line: [part of the length, value]. Nothing is recorded, and nothing is taken from elsewhere.
const bend = (param, at, long, line, k = 1) => { line.forEach(([t, v], i) => (i ? param.exponentialRampToValueAtTime(v * k, at + t * long) : param.setValueAtTime(v * k, at))); };
function voice(ctx, out, at, { long, pitch, mouth, loud, wobble = 0, flutter = 0, breath = 0 }) {
  const end = at + long, all = ctx.createGain(), soft = ctx.createBiquadFilter(); bend(all.gain, at, long, loud); soft.type = 'lowpass'; soft.frequency.value = 4200; all.connect(soft); soft.connect(out);
  const buzz = ctx.createOscillator(); buzz.type = 'sawtooth'; bend(buzz.frequency, at, long, pitch);
  if (wobble) { const w = ctx.createOscillator(), g = ctx.createGain(); w.frequency.value = 6.5; g.gain.value = wobble; w.connect(g); g.connect(buzz.frequency); w.start(at); w.stop(end); }
  // a flutter of the voice: the r in a trill, the beat in a purr
  let into = all; if (flutter) { into = ctx.createGain(); into.gain.value = 0.55; const f = ctx.createOscillator(), g = ctx.createGain(); f.frequency.value = flutter; g.gain.value = 0.45; f.connect(g); g.connect(into.gain); f.start(at); f.stop(end); into.connect(all); }
  const from = [buzz]; if (breath) { const n = Math.ceil(ctx.sampleRate * long), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0, s = 7; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741824 - 1) * breath; } const src = ctx.createBufferSource(); src.buffer = b; from.push(src); }
  for (const [line, q, part] of mouth) { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = q; bend(f.frequency, at, long, line); g.gain.value = part; for (const s of from) s.connect(f); f.connect(g); g.connect(into); }
  for (const s of from) { s.start(at); s.stop(end); }
}
const VOICE = {
  // mee-ow, asking: the mouth opens and closes again, the pitch goes up and comes down
  knock: (ctx, out, at) => voice(ctx, out, at, { long: 0.72, wobble: 7, loud: [[0, 0.0002], [0.1, 0.16], [0.38, 0.3], [0.7, 0.17], [1, 0.0002]], pitch: [[0, 470], [0.22, 690], [0.5, 640], [1, 400]], mouth: [[[[0, 420], [0.4, 1050], [1, 520]], 5, 1], [[[0, 2300], [0.4, 1750], [1, 950]], 7, 0.75], [[[0, 3300], [1, 2900]], 8, 0.3]] }),
  // brrip
  answered: (ctx, out, at) => voice(ctx, out, at, { long: 0.36, flutter: 27, loud: [[0, 0.0002], [0.15, 0.24], [0.8, 0.28], [1, 0.0002]], pitch: [[0, 360], [0.6, 520], [1, 760]], mouth: [[[[0, 520], [1, 980]], 4, 1], [[[0, 1500], [1, 2200]], 6, 0.5]] }),
  done: (ctx, out, at) => voice(ctx, out, at, { long: 0.92, flutter: 24, breath: 0.5, loud: [[0, 0.0002], [0.12, 0.3], [0.45, 0.2], [0.6, 0.3], [1, 0.0002]], pitch: [[0, 78], [0.5, 70], [1, 74]], mouth: [[[[0, 190], [1, 170]], 2, 1], [[[0, 420], [1, 380]], 2.5, 0.8], [[[0, 1100], [1, 900]], 2, 0.22]] }),
  failed: (ctx, out, at) => voice(ctx, out, at, { long: 0.62, wobble: 5, loud: [[0, 0.0002], [0.12, 0.2], [0.5, 0.16], [1, 0.0002]], pitch: [[0, 560], [0.3, 520], [1, 300]], mouth: [[[[0, 760], [1, 430]], 5, 1], [[[0, 1500], [1, 850]], 6, 0.4]] }),
};

// ---- two toys -------------------------------------------------------------------------------------------------
// They come from your own click in the pantry and say nothing about a session, so they are softer than every sound above and like none
// of them. drop: something small falls through a machine. yum: three small bites, and only the cat has a voice for that.
export function toy(ctx, kind, at = ctx.currentTime, out = ctx.destination, set = 'notes') {
  if (kind === 'drop') {
    tone(ctx, out, at, { from: 170, to: 112, loud: 0.05, long: 0.1, type: 'triangle' });
    tone(ctx, out, at + 0.1, { from: 760, to: 190, loud: 0.03, long: 0.2, rise: 0.02 });
    tone(ctx, out, at + 0.33, { from: 230, to: 150, loud: 0.045, long: 0.09 });
  }
  if (kind === 'yum' && set === 'cat') for (const [t, up] of [[0, 1], [0.17, 1.06], [0.34, 1.12]]) voice(ctx, out, at + t, { long: 0.12, loud: [[0, 0.0002], [0.25, 0.12], [0.6, 0.085], [1, 0.0002]], pitch: [[0, 300 * up], [0.4, 330 * up], [1, 290 * up]], mouth: [[[[0, 380], [0.4, 900], [1, 340]], 5, 1], [[[0, 1300], [0.4, 1900], [1, 1200]], 7, 0.4]] });
}
const REST = 1100;      // ms after a sound about a session in which a toy keeps quiet: none of those is longer

const GAP = 1500;      // ms from one sound to the next; what happens in between makes one sound together
export class Sound {
  // changed(): the switch has to be drawn again
  constructor({ on = false, voice = 'notes', changed = () => {}, context = () => new AudioContext() } = {}) {
    Object.assign(this, { on: false, voice: voice in SETS ? voice : 'notes', changed, context, ctx: null, last: -1e9, next: null, timer: null, played: [] });
    this.wake = e => { if (this.on && e.target?.id !== 'btnSound') this.start(); };      // the switch itself knows what a press on it means
    if (on) { this.on = true; if (typeof addEventListener === 'function') for (const e of ['pointerdown', 'keydown']) addEventListener(e, this.wake); }
  }
  // the browser lets a page sound only after a press on it
  get ready() { return this.ctx?.state === 'running'; }
  async start() {
    try { this.ctx ??= this.context(); if (this.ctx.state === 'suspended') await this.ctx.resume(); } catch { /* a browser without it stays silent */ }
    if (this.ready && typeof removeEventListener === 'function') for (const e of ['pointerdown', 'keydown']) removeEventListener(e, this.wake);
    this.changed();
  }
  set(on) {
    this.on = on; clearTimeout(this.timer); this.timer = this.next = null;
    if (on) this.start(); else { this.hush(); this.ctx?.suspend?.(); this.changed(); }
  }
  tell(kind, now = performance.now()) {
    if (!kind || !this.on || !this.ready) return;
    if (this.timer !== null || now - this.last < GAP) {
      if (!this.next || FIRST.indexOf(kind) < FIRST.indexOf(this.next)) this.next = kind;
      this.timer ??= setTimeout(() => { const k = this.next; this.timer = this.next = null; if (this.on && this.ready) this.play(k); }, Math.max(0, this.last + GAP - now));
    } else this.play(kind, now);
  }
  // A toy. It keeps quiet while a sound about a session is heard or about to be, and stops at once when one comes; it never
  // touches when that one is due.
  toy(kind, now = performance.now()) {
    if (!this.on || !this.ready || this.timer !== null || now - this.last < REST || (kind === 'yum' && this.voice !== 'cat')) return false;
    this.hush(); const g = this.toys = this.ctx.createGain(); g.connect(this.ctx.destination); toy(this.ctx, kind, this.ctx.currentTime + 0.01, g, this.voice); return true;
  }
  hush() { this.toys?.disconnect(); this.toys = null; }
  play(kind, now = performance.now()) { this.hush(); this.last = now; this.played.push(kind); if (this.played.length > 50) this.played.shift(); make(this.ctx, kind, this.ctx.currentTime + 0.01, this.ctx.destination, this.voice); }
  // the other set; if sound is on, it introduces itself
  choose(voice) { if (!(voice in SETS)) return; this.voice = voice; if (this.on && this.ready) make(this.ctx, 'knock', this.ctx.currentTime + 0.01, this.ctx.destination, voice); }
}
