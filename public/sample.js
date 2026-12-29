// The made-up run. Every name here is invented. It produces the same shape the engine sends, so the office
// cannot tell the difference; the page's label can, and always says SAMPLE.
export const HOLD = 39.6;      // the second that shows every state at once: the tour and the pictures stop here
export const LENGTH = 116;      // seconds, then it starts again
// a sample minute is short, so desks are cleared sooner than in live mode
export const KEEP = { done: 15e3, failed: 26e3, idle: 75e3 };
export const REST = 2500;      // and an idle cat goes to the pantry sooner

// [seconds, status, tool] steps; the node exists from its first step on, and is gone from the list after LENGTH
const CAST = [
  ['bakery', null, 'Bakery website', [[0, 'working'], [3, 'working', 'Agent'], [7, 'working', 'Read'], [12, 'working', 'Edit'], [18, 'working', 'Bash'], [25, 'working'], [31, 'working', 'Edit'], [39, 'working', 'Read'], [47, 'working', 'mcp__Kitchen_Browser__browser_batch'], [55, 'working'], [60, 'working', 'Write'], [68, 'idle'], [92, 'done']]],
  ['hours', 'bakery', 'Opening hours', [[3.2, 'working'], [8, 'working', 'Read'], [12, 'working', 'Edit'], [17, 'waiting'], [46, 'working', 'Bash'], [53, 'working', 'Edit'], [61, 'done']]],
  ['menu', 'bakery', 'Menu photos', [[4.2, 'working'], [10, 'working', 'WebFetch'], [19, 'working', 'Write'], [27, 'done']]],
  ['checkout', 'bakery', 'Checkout form', [[5.2, 'working'], [11, 'working', 'Agent'], [15, 'working', 'Edit'], [24, 'working', 'Read'], [33, 'working', 'Edit'], [44, 'working'], [50, 'working', 'Bash'], [63, 'done']]],
  ['cards', 'checkout', 'Card test', [[11.5, 'working'], [18, 'working', 'Bash'], [26, 'failed']]],
  ['prices', 'bakery', 'Price list', [[29, 'working'], [37, 'working', 'Read'], [43, 'working', 'Edit'], [57, 'working', 'Bash'], [65, 'done']]],

  ['trip', null, 'Trip planner', [[1.6, 'working'], [5, 'working', 'Agent'], [11, 'working', 'Grep'], [17, 'working', 'Edit'], [22, 'waiting'], [52, 'working', 'Edit'], [58, 'working', 'Bash'], [66, 'working'], [70, 'done']]],
  ['map', 'trip', 'Map view', [[6, 'working'], [13, 'working', 'Edit'], [21, 'working', 'Bash'], [28, 'working', 'Edit'], [40, 'working', 'Read'], [49, 'working', 'Edit'], [62, 'done']]],
  ['trains', 'trip', 'Train times', [[7, 'working'], [14, 'working', 'WebSearch'], [23, 'working', 'WebFetch'], [36, 'working', 'Write'], [48, 'working', 'Bash'], [59, 'done']]],
  ['packing', 'trip', 'Packing list', [[8, 'working'], [16, 'working', 'Write'], [24, 'working', 'Edit'], [30, 'waiting'], [56, 'working', 'Write'], [64, 'done']]],

  ['recipes', null, 'Recipe box', [[9, 'working'], [13, 'working', 'Agent'], [20, 'working', 'Read'], [29, 'working', 'Edit'], [38, 'working', 'Bash'], [51, 'working', 'Edit'], [60, 'idle'], [76, 'working', 'Read'], [82, 'working', 'Edit'], [89, 'done']]],
  ['import', 'recipes', 'Import recipes', [[13.6, 'working'], [21, 'working', 'Read'], [30, 'working', 'Bash'], [42, 'working', 'Edit'], [54, 'working'], [58, 'done']]],
  ['units', 'import', 'Unit converter', [[21.5, 'working'], [29, 'working', 'Edit'], [37, 'working', 'Bash'], [45, 'working', 'Edit'], [55, 'done']]],
  ['garden', null, 'Garden journal', [[12, 'working'], [18, 'working', 'Agent'], [24, 'working', 'Read'], [34, 'working', 'Edit'], [46, 'working', 'Bash'], [56, 'working', 'Edit'], [65, 'done']]],
  ['water', 'garden', 'Watering plan', [[18.6, 'working'], [26, 'working', 'Read'], [35, 'working', 'Edit'], [48, 'working', 'Bash'], [59, 'done']]],
  ['seeds', 'garden', 'Seed list', [[33.5, 'working'], [44, 'working', 'Read'], [51, 'working', 'Write'], [62, 'done']]],
  ['search', 'recipes', 'Recipe search', [[15, 'working'], [23, 'working', 'Grep'], [31, 'working', 'Edit'], [41, 'working'], [50, 'working', 'Edit'], [66, 'done']]],

  // three that were opened and left alone for now: the room has no rug free for them, so they are in the pantry only
  ['album', null, 'Photo album', [[13, 'idle'], [81, 'waiting'], [94, 'working', 'Write'], [99, 'done']]],
  ['reading', null, 'Reading list', [[16, 'idle'], [90, 'done']]],
  ['receipts', null, 'Receipts', [[20, 'idle']]],
];

// All run in Claude but these: a team of Codex's own, and two Codex helpers under a Claude lead.
const CODEX = new Set(['garden', 'water', 'seeds', 'packing', 'prices', 'reading']);

// How each project looks: the number that a real one gets from its name. Two of the rugs are trimmed
const LOOK = { bakery: 0, trip: 25, recipes: 14, garden: 3, album: 8, reading: 6, receipts: 21 };
const lookOf = id => { let at = id; for (let up; (up = CAST.find(c => c[0] === at)[1]); at = up); return LOOK[at]; };

// Made-up token totals: what each has used by the end of the run. It grows from its first step on, a little every three
// seconds. One has no figure, as it can happen with real ones: its desk stays without paper.
const TOKENS = { bakery: 31e6, hours: 1.4e6, menu: 420e3, checkout: 5.2e6, cards: 260e3, prices: 800e3, trip: 6.4e6, map: 2.1e6, trains: 700e3, packing: 90e3, recipes: 260e6, import: 12e6, garden: 1.7e6, water: 340e3, seeds: 60e3, search: 3e6, album: 150e3 };
const tokens = (id, from, to, t) => (TOKENS[id] && t >= from + 3 ? Math.round(TOKENS[id] * Math.min(1, Math.floor((t - from) / 3) * 3 / Math.max(3, to - from))) : null);

// The run so far in figures, counted as the engine counts a real day: a wait still open goes on until now, and the time in
// which somebody waited has waits at the same time in it once. extra: ms the clocks went on while the run stood still
export function sampleFigures(t, extra = 0) {
  const waits = CAST.flatMap(([, , , steps]) => steps.flatMap(([at, status], i) => (status === 'waiting' && at <= t ? [[at * 1000, (steps[i + 1]?.[0] ?? 1e9) <= t ? steps[i + 1][0] * 1000 : t * 1000 + extra]] : []))).sort((a, b) => a[0] - b[0]);
  let waited = 0, to = 0; for (const [a, b] of waits) { waited += Math.max(0, b - Math.max(a, to)); to = Math.max(to, b); }
  const here = CAST.filter(([, , , steps]) => steps[0][0] <= t), sessions = here.filter(([, parent]) => !parent).length;
  return { sessions, helpers: here.length - sessions, today: { waits: waits.length, longest: Math.max(0, ...waits.map(([a, b]) => b - a)), waited } };
}

// t: seconds into the run. base: what the wall clock said at t = 0. lap keeps ids of different rounds apart.
export function sampleState(t, base, lap = 0) {
  const nodes = [];
  for (const [id, parent, name, steps] of CAST) {
    const past = steps.filter(s => s[0] <= t);
    if (!past.length) continue;
    const [at, status, tool] = past.at(-1), ended = status === 'done' || status === 'failed';
    nodes.push({
      id: id + lap, parent: parent && parent + lap, was: null, kind: parent ? 'subagent' : 'session', app: CODEX.has(id) ? 'codex' : 'claude', name, status, tool: tool ?? null,
      startedAt: base + steps[0][0] * 1000, endedAt: ended ? base + at * 1000 : null, lastEventAt: base + at * 1000,
      waitingSince: status === 'waiting' ? base + at * 1000 : null, waitCut: false, look: lookOf(id), tokens: tokens(id, steps[0][0], steps.at(-1)[0], t),
    });
  }
  return { now: base + t * 1000, nodes };
}
