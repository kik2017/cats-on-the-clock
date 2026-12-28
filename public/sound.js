// Sound. Off until it is switched on, made here with Web Audio, and only ever for something that happened:
//   knock   a cat starts waiting for you
//   done    one of them is answered, or done
//   failed  one failed
// Ear listens to the list of sessions and says what happened; Sound plays it. Nothing sounds for its own sake.
export const SAYS = { knock: ['Knocking', 'a cat starts waiting for you'], done: ['Two notes up', 'one is answered, or done'], failed: ['Two notes down', 'one failed'] };
const FIRST = ['knock', 'failed', 'done'];      // when several things happen at once, the one that needs you is heard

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
      else if (n.status === 'done' || b.status === 'waiting') heard.add('done');
    }
    // who has gone from the list is remembered, so that it is not news when it comes back
    if (was) for (const [id, b] of was) if (!now.has(id) && now.size + 1 < 4000) now.set(id, b);
    this.known = now;
    return FIRST.find(k => heard.has(k)) ?? null;
  }
}

// ---- the three sounds. at: when, on the clock of ctx. Each is over within a second -------------------------
const swell = (ctx, out, at, loud, long, rise = 0.004) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + long); g.connect(out); return g; };
const tone = (ctx, out, at, { from, to = from, loud, long, type = 'sine', rise }) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long * 0.6); o.connect(swell(ctx, out, at, loud, long, rise)); o.start(at); o.stop(at + long + 0.02); };
function rap(ctx, out, at, loud) {      // knuckles on a wooden door: a dull body and a short dry click
  tone(ctx, out, at, { from: 210, to: 128, loud, long: 0.13 }); tone(ctx, out, at, { from: 415, to: 330, loud: loud * 0.35, long: 0.06, type: 'triangle' });
  const n = Math.round(ctx.sampleRate * 0.03), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0, s = 1; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741824 - 1; }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(); src.buffer = b; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.4;
  src.connect(f); f.connect(swell(ctx, out, at, loud * 0.8, 0.03, 0.001)); src.start(at);
}
export function make(ctx, kind, at = ctx.currentTime, out = ctx.destination) {
  if (kind === 'knock') [0, 0.17, 0.34].forEach((t, i) => rap(ctx, out, at + t, [0.24, 0.19, 0.26][i]));
  if (kind === 'done') [[0, 523], [0.11, 784]].forEach(([t, f]) => { tone(ctx, out, at + t, { from: f, loud: 0.085, long: 0.34, rise: 0.008 }); tone(ctx, out, at + t, { from: f * 3, loud: 0.012, long: 0.12 }); });
  if (kind === 'failed') [[0, 311], [0.2, 208]].forEach(([t, f]) => { tone(ctx, out, at + t, { from: f, to: f * 0.97, loud: 0.12, long: 0.42, rise: 0.012, type: 'triangle' }); });
}

const GAP = 1500;      // ms from one sound to the next; what happens in between makes one sound together
export class Sound {
  // changed(): the switch has to be drawn again
  constructor({ on = false, changed = () => {}, context = () => new AudioContext() } = {}) {
    Object.assign(this, { on: false, changed, context, ctx: null, last: -1e9, next: null, timer: null, played: [] });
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
    if (on) this.start(); else { this.ctx?.suspend?.(); this.changed(); }
  }
  tell(kind, now = performance.now()) {
    if (!kind || !this.on || !this.ready) return;
    if (this.timer !== null || now - this.last < GAP) {
      if (!this.next || FIRST.indexOf(kind) < FIRST.indexOf(this.next)) this.next = kind;
      this.timer ??= setTimeout(() => { const k = this.next; this.timer = this.next = null; if (this.on && this.ready) this.play(k); }, Math.max(0, this.last + GAP - now));
    } else this.play(kind, now);
  }
  play(kind, now = performance.now()) { this.last = now; this.played.push(kind); if (this.played.length > 50) this.played.shift(); make(this.ctx, kind, this.ctx.currentTime + 0.01); }
}
