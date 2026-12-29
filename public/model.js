// From the engine's list of nodes to what the office shows. No drawing here, so it can be tested alone.
export const LIMITS = {
  teams: 4,                 // team areas in the room
  members: 8,               // desks for one team, besides the lead's
  queue: 8,                 // cats standing at your door
  pantry: 6,                // idle cats in the pantry
  rest: 30e3,               // so long nothing may be heard of an idle session before its cat goes there
  keep: { done: 3 * 60e3, failed: 10 * 60e3, idle: 10 * 60e3 },   // how long a desk stays after the last sign of life
};
const RANK = { waiting: 0, failed: 1, working: 2, done: 3, idle: 4 };       // for a desk: a failure is never crowded out
const TEAM_RANK = { waiting: 0, working: 1, failed: 2, done: 3, idle: 4 };  // for a place in the room
const alive = n => n.status === 'working' || n.status === 'waiting';

// seated: the ids of those with a desk now (so nobody loses a desk to an equal). resting: of those in the pantry now
export function arrange(state, now, seated = new Set(), limits = LIMITS, resting = new Set()) {
  const all = new Map(state.nodes.map(n => [n.id, n]));
  // a workflow is a grouping, not an agent: its agents report to whoever started it
  const boss = n => {
    let p = n.parent && all.get(n.parent);
    for (let i = 0; p && p.kind === 'workflow' && i < 20; i++) p = p.parent && all.get(p.parent);
    return p && p !== n ? p : null;
  };
  const agents = state.nodes.filter(n => n.kind !== 'workflow');
  const top = n => { let t = n; for (let i = 0; i < 50; i++) { const p = boss(t); if (!p) break; t = p; } return t; };
  const recent = n => alive(n) || now - Math.max(n.endedAt ?? 0, n.lastEventAt ?? 0, n.startedAt ?? 0) < limits.keep[n.status];
  const when = n => n.lastEventAt ?? n.startedAt ?? 0;
  const order = (a, b) => RANK[a.status] - RANK[b.status] || seated.has(b.id) - seated.has(a.id) || when(b) - when(a) || (a.id < b.id ? -1 : 1);

  const trees = new Map();
  for (const n of agents) {
    const t = top(n);
    if (!trees.has(t.id)) trees.set(t.id, { lead: t, nodes: [], show: [] });
    const tree = trees.get(t.id);
    tree.nodes.push(n);
    if (recent(n)) tree.show.push(n);
  }
  const best = t => Math.min(...t.show.map(n => TEAM_RANK[n.status]));
  const wanted = [...trees.values()].filter(t => t.show.length)
    .sort((a, b) => best(a) - best(b) || seated.has(b.lead.id) - seated.has(a.lead.id) || Math.max(...b.show.map(when)) - Math.max(...a.show.map(when)));

  const teams = wanted.slice(0, limits.teams).map(t => {
    const picked = new Map();
    for (const n of t.show.filter(n => n !== t.lead).sort(order)) {
      // whoever stands between it and the lead gets a desk too, so the line of report has no gap
      const chain = [n];
      for (let p = boss(n); p && p !== t.lead && chain.length < 20; p = boss(p)) chain.push(p);
      const fresh = chain.filter(c => !picked.has(c.id));
      if (picked.size + fresh.length <= limits.members) for (const c of fresh) picked.set(c.id, c);
    }
    const left = t.show.filter(n => n !== t.lead && !picked.has(n.id));
    return {
      lead: t.lead,
      members: [...picked.values()].map(n => ({ node: n, boss: boss(n).id }))
        .sort((a, b) => (a.node.startedAt ?? 0) - (b.node.startedAt ?? 0) || (a.node.id < b.node.id ? -1 : 1)),
      hidden: left.length,
    };
  });
  // every waiting node counts, whether or not it has a desk
  const queue = agents.filter(n => n.status === 'waiting').sort((a, b) => (a.waitingSince ?? 0) - (b.waitingSince ?? 0) || (a.id < b.id ? -1 : 1));
  const count = s => agents.filter(n => n.status === s).length;
  const shown = new Set(teams.flatMap(t => [t.lead.id, ...t.members.map(m => m.node.id)]));
  // The pantry is for idle sessions and nobody else: whoever works, waits, has failed or is done is never in this list. A session is
  // idle once its turn is over, never between two tools; it goes when it has been quiet for a while, so that a quick next
  // question finds it at its desk. Whoever is there stays, then those with a desk come before those the room has no rug for.
  const there = n => resting.has(n.id) || (n.was && resting.has(n.was));
  const pantry = agents.filter(n => n.status === 'idle' && (shown.has(n.id) || recent(n)) && (there(n) || now - when(n) >= limits.rest))
    .sort((a, b) => !!there(b) - !!there(a) || shown.has(b.id) - shown.has(a.id) || when(a) - when(b) || (a.id < b.id ? -1 : 1)).slice(0, limits.pantry);
  const rests = new Set(pantry.map(n => n.id)), seen = new Set([...shown, ...rests]);
  const cut = wanted.slice(limits.teams).filter(t => t.show.some(n => !rests.has(n.id))), door = queue.slice(0, limits.queue);
  const people = staff(wanted, boss, new Set([...seen, ...door.map(n => n.id)]));
  return {
    teams, pantry, queue: door, queueMore: Math.max(0, queue.length - limits.queue),
    counts: { working: count('working'), waiting: queue.length, failed: people.filter(n => n.status === 'failed').length },   // those the list has: fresh ones, and an older one whose helper is still at work
    total: agents.length,
    teamsHidden: cut.length,
    aliveHidden: agents.filter(n => alive(n) && !shown.has(n.id)).length,
    notShown: agents.length - seen.size,
    staff: people, staffLeft: agents.length - people.length,
  };
}

// The staff list: one row for each session that is alive or ended lately, whether or not the room has a place for it.
// A row holds these fields and no others.
export const ROW = ['id', 'team', 'depth', 'boss', 'name', 'app', 'status', 'tool', 'startedAt', 'endedAt', 'lastEventAt', 'waitingSince', 'waitCut', 'inRoom'];
function staff(trees, boss, here) {
  const early = (a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0) || (a.id < b.id ? -1 : 1);
  const teams = trees.map(t => {
    const on = new Map([[t.lead.id, t.lead]]), under = new Map(), rows = [];
    // whoever stands between is listed too, so that nobody hangs in the air
    for (const n of t.show) for (let p = n, i = 0; p && !on.has(p.id) && i < 50; p = boss(p), i++) on.set(p.id, p);
    for (const n of on.values()) if (n !== t.lead) { const b = boss(n)?.id; if (!under.has(b)) under.set(b, []); under.get(b).push(n); }
    const add = (n, depth) => {
      const all = { ...n, team: t.lead.id, depth, boss: depth ? boss(n).id : null, inRoom: here.has(n.id) };
      rows.push(Object.fromEntries(ROW.map(k => [k, all[k] ?? null])));
      for (const m of (under.get(n.id) ?? []).sort(early)) if (on.delete(m.id)) add(m, depth + 1);
    };
    add(t.lead, 0);
    return { rows, lead: t.lead, rank: Math.min(...t.show.map(n => TEAM_RANK[n.status])) };
  });
  // in the order of the room's rules, but quiet: a list that is being read does not change places at every sign of life
  return teams.sort((a, b) => a.rank - b.rank || early(a.lead, b.lead)).flatMap(t => t.rows);
}

// the wait clock, written as the engine writes it: 00:47, or 1:02:47 from an hour
export function clockText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), pad = n => String(n).padStart(2, '0');
  return (s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) : pad(Math.floor(s / 60))) + ':' + pad(s % 60);
}

// The paper on a desk: tokens used so far, in five steps of ten times each. No figure, no paper.
export const PAPER = [1e5, 1e6, 1e7, 1e8];      // one bundle up to the first, five above the last
export const bundles = n => (Number.isFinite(n) && n > 0 ? 1 + PAPER.filter(p => n > p).length : 0);
export function tokenText(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  const say = (v, word) => `about ${v < 10 ? +v.toFixed(1) : Math.round(v)}${word}`;
  return n < 1000 ? 'under 1 thousand' : n < 999500 ? say(n / 1e3, ' thousand') : n < 999.5e6 ? say(n / 1e6, ' million') : say(n / 1e9, ' billion');
}
