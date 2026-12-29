// What the office says in figures, from what the engine has measured: the figures for the card that can be shared, and the one line
// for a terminal. Only numbers and times come out of here. What the engine does not say is null, never a guess.
const HOURS = 12 * 3600e3;      // the engine keeps sending a session for twelve hours after its last sign of life
const num = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const list = state => (Array.isArray(state?.nodes) ? state.nodes.filter(n => n && typeof n === 'object') : null);

// state: GET /api/state, stats: GET /api/stats, codex: whether Codex is connected; each may be missing
export function figuresOf(state, stats, { codex = false, version = null } = {}) {
  const nodes = list(state), now = num(state?.now), t = stats?.today, w = t?.wait, d = t?.down;
  let sessions = null, helpers = null;
  // One rule for both: a session counts when it, or anyone it started, has been heard from. One that nobody started is a lead,
  // all others are helpers, also a helper's own. A session that was asked for but has not come yet ("p:") is none.
  if (nodes && now !== null) {
    const all = new Map(nodes.map(n => [n.id, n])), heard = new Set();
    for (const n of nodes) if (now - (num(n.lastEventAt) ?? 0) <= HOURS && !String(n.id).startsWith('p:')) for (let at = n; at && !heard.has(at); at = all.get(at.parent)) heard.add(at);
    const real = [...heard].filter(n => n.kind !== 'workflow'), leads = real.filter(n => !all.has(n.parent)).length;
    sessions = leads; helpers = real.length - leads;
  }
  const day = num(t?.from) !== null && num(t?.to) !== null && num(w?.count) !== null && stats?.sample !== true;
  return {
    sessions, helpers,
    // waited: the time in which at least one was waiting, so waits at the same time are in it once. missing: what was not recorded today;
    // before: the part of that from before the engine's first day
    today: day ? { from: t.from, to: t.to, waits: w.count, longest: num(w.longestMs), waited: num(w.ms), missing: num(d?.ms), before: num(d?.beforeMs) } : null,
    // the engine this office carries does not count waits of Codex; another version might
    codex: !codex && !nodes?.some(n => n.app === 'codex') ? 'none' : version === '0.3.0' ? 'out' : 'unsure',
  };
}

// ---- the line for a terminal --------------------------------------------------------------------------------
// "2 working · 1 at door 4m": counted as in the office's header, with the longest wait. No names. Empty when nothing is known.
const pad = n => String(n).padStart(2, '0');
function wait(n, now) {
  const at = num(n.waitingSince); if (at === null || at === 0) return '';
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (n.waitCut === true) { const d = new Date(at); return s < 86400 ? ` since ${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; }      // the office was closed in between: how long is not known
  return s < 60 ? ` ${s}s` : s < 3600 ? ` ${Math.floor(s / 60)}m` : s < 86400 ? ` ${Math.floor(s / 3600)}h${pad(Math.floor(s / 60) % 60)}m` : ` ${Math.floor(s / 86400)}d`;
}
// ago: how old the state is, as its clock stands still from the moment it was sent
export function lineOf(state, ago = 0) {
  const nodes = list(state)?.filter(n => n.kind !== 'workflow'), now = num(state?.now); if (!nodes || now === null) return '';
  const working = nodes.filter(n => n.status === 'working').length, door = nodes.filter(n => n.status === 'waiting').sort((a, b) => (num(a.waitingSince) || Infinity) - (num(b.waitingSince) || Infinity));
  return [working && `${working} working`, door.length && `${door.length} at door${wait(door[0], now + ago)}`].filter(Boolean).join(' · ') || 'all quiet';
}
// what may be put into a terminal: such a line and nothing else, whoever answers at the address
export const isLine = text => /^(?:all quiet|(?=\d)(?:\d{1,5} working)?(?:(?:^| · )\d{1,5} at door(?: (?:\d{1,2}[sm]|\d{1,2}h\d\dm|\d{1,5}d|since \d\d:\d\d))?)?)$/.test(text);
