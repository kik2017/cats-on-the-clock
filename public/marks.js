// Small things the card, the Connect panel and the tour share: safe text, time in words, and a line from a paper to
// what it is about.
export const text = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function span(ms) {      // how long, in words
  const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return s < 60 ? `${s} s` : m < 60 ? `${m} min` : h < 24 ? `${h} h ${m % 60} min` : `${d} day${d > 1 ? 's' : ''}`;
}
export const ago = ms => (ms < 5000 ? 'just now' : span(ms) + ' ago');
export const clock = at => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
export const since = (at, now) => (now - at < 864e5 ? '' : new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ') + clock(at);      // after a day a clock alone would mislead

// Gives the keyboard's place back to where it was. In the tall view that button may be behind Menu again.
export function giveBack(...to) { [...to, 'btnMenu'].map(e => (typeof e === 'string' ? document.getElementById(e) : e)).find(e => e?.isConnected && e !== document.body && e.getClientRects().length)?.focus({ preventScroll: true }); }

// what a browser can remember; where it may not, nothing is remembered and nothing breaks
export const memory = {
  get(key) { try { return localStorage.getItem('office.' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('office.' + key, value); } catch { /* asked again next time */ } },
};

// The part of the window the office is drawn in: all of it, or with ?tall in a wide window a 9:16 strip on the left.
// Tall is the hall: its own plan of the room, and papers that come up from the bottom. In a clip other people's buttons
// lie over the top, the bottom and the right edge, so nothing that says something may stand there: safe, as parts of the frame.
const asked = new URLSearchParams(globalThis.location?.search ?? ''), forced = asked.has('tall');
export const frame = {
  safe: { top: 0.10, bottom: 0.20, left: 0.035, right: 0.13 },
  get w() { return forced ? Math.min(innerWidth, Math.round(innerHeight * 9 / 16)) : innerWidth; }, get h() { return innerHeight; },
  old: asked.has('wide'),
  get tall() { return forced || (!asked.has('wide') && innerWidth / innerHeight < 0.75); },
  get narrow() { return this.tall || innerWidth < 620; },      // papers at the bottom, one at a time
};
