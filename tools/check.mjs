// Checks that need no dashboard, and a browser only for the last part (check-page.mjs, left out where there is none): the arranging rules, the staff list, that the page stands alone, the sample run, the walks, and the server against a
// stand-in engine with made-up nodes. Then the settings, the engine and the Connect
// press (check-connect.mjs). Takes about two minutes. Run: node tools/check.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Connect } from '../public/connect.js';
import { readSettings } from '../lib/settings.mjs';
import { arrange, LIMITS, clockText, ROW, bundles, tokenText } from '../public/model.js';
import { sampleState, LENGTH, KEEP, REST, HOLD } from '../public/sample.js';
import { appTag } from '../public/theme.js';
import { span, ago, text, clock, since } from '../public/marks.js';
import { Ear, Sound } from '../public/sound.js';
import { connectChecks } from './check-connect.mjs';
import { contents, inGit, FOLDER, NODE, SUMS, TARGETS } from './package.mjs';
import { notes } from './release-notes.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = text => console.log('ok  ' + text);
const NOW = 1e12, node = (id, parent, status, more = {}) => ({ id, parent, kind: parent ? 'subagent' : 'session', name: id, status, tool: null, startedAt: NOW - 1000, endedAt: null, lastEventAt: NOW - 1000, waitingSince: null, waitCut: false, ...more });
const see = (nodes, seated) => arrange({ nodes }, NOW, seated);

function rules() {
  let a = see([node('A', null, 'idle', { lastEventAt: 0, startedAt: 0 }), node('a1', 'A', 'working'), node('Old', null, 'idle', { lastEventAt: 0, startedAt: 0 })]);
  assert.deepEqual(a.teams.map(t => t.lead.id), ['A']); assert.equal(a.notShown, 1);
  ok('a quiet lead is shown when a helper works; a quiet session is not');
  a = see([node('A', null, 'working'), node('w', 'A', 'working', { kind: 'workflow' }), node('x', 'w', 'working')]);
  assert.deepEqual(a.teams[0].members.map(m => [m.node.id, m.boss]), [['x', 'A']]);
  ok('agents of a workflow report to whoever started it');
  a = see([node('A', null, 'working'), node('mid', 'A', 'done', { lastEventAt: 0, startedAt: 0, endedAt: 0 }), node('deep', 'mid', 'working')]);
  assert.deepEqual(a.teams[0].members.map(m => [m.node.id, m.boss]).sort(), [['deep', 'mid'], ['mid', 'A']]);
  ok('whoever stands between a helper and the lead keeps a desk');
  const many = [node('A', null, 'working'), ...Array.from({ length: 14 }, (_, i) => node('h' + i, 'A', i === 13 ? 'waiting' : 'working', { waitingSince: i === 13 ? NOW - 5000 : null }))];
  a = see(many); assert.equal(a.teams[0].members.length, LIMITS.members); assert.equal(a.teams[0].hidden, 14 - LIMITS.members); assert(a.teams[0].members.some(m => m.node.id === 'h13'));
  assert.equal(a.aliveHidden, 14 - LIMITS.members); assert.equal(a.counts.working, 14);
  ok('a full team says how many it leaves out, and never leaves out one that waits');
  many[5].status = 'failed'; a = see(many); assert(a.teams[0].members.some(m => m.node.status === 'failed')); assert.equal(a.counts.failed, 1); ok('a failure is not crowded out by those at work');
  a = see([node('A', null, 'failed', { endedAt: NOW - 12 * 60e3, lastEventAt: NOW - 12 * 60e3, startedAt: 0 }), node('a1', 'A', 'working')]); assert.equal(a.teams[0].lead.status, 'failed'); assert.equal(a.staff.filter(r => r.status === 'failed').length, 1); assert.equal(a.counts.failed, 1);
  ok('the header counts every failure that the room and the list show, also an old one whose helper still works');
  a = see(Array.from({ length: 12 }, (_, i) => node('T' + i, null, 'waiting', { waitingSince: NOW - i * 1000 })));
  assert.equal(a.teams.length, LIMITS.teams); assert.equal(a.teamsHidden, 8); assert.equal(a.queue.length, LIMITS.queue); assert.equal(a.queueMore, 4); assert.equal(a.queue[0].id, 'T11'); assert.equal(a.counts.waiting, 12);
  ok('the queue is longest wait first, and counts those that do not fit');
  a = see([node('A', null, 'done', { endedAt: NOW - LIMITS.keep.done + 1000, lastEventAt: 0, startedAt: 0 })]); assert.equal(a.teams.length, 1);
  a = see([node('A', null, 'done', { endedAt: NOW - LIMITS.keep.done - 1000, lastEventAt: 0, startedAt: 0 })]); assert.equal(a.teams.length, 0);
  ok('a done desk is cleared after three minutes');
  assert.deepEqual([47e3, 3767e3, -5].map(clockText), ['00:47', '1:02:47', '00:00']); ok('the wait clock is written as in the engine');
}

// what the engine may send as `app`, and what the page is given for it
const TOOLS = [['claude', 'claude'], ['codex', 'codex'], ['Codex', null], ['gemini', null], ['constructor', null], ['', null], [undefined, null], [null, null], [7, null], [['codex'], null], [{ name: 'codex' }, null]];

function marks() {
  assert(appTag('claude').includes('>Claude<')); assert(appTag('codex').includes('>Codex<')); assert.notEqual(appTag('claude'), appTag('codex'));
  for (const [sent, given] of TOOLS) if (!given && !Array.isArray(sent)) assert.equal(appTag(sent), '', String(sent));
  ok('a mark for Claude and one for Codex; none for an unknown or missing tool');
  const s = sampleState(39.6, 0).nodes, by = new Map(s.map(n => [n.id, n]));
  assert(s.some(n => n.app === 'codex' && by.get(n.parent)?.app === 'claude' && !by.get(n.parent).parent), 'a Codex helper under a Claude lead');
  assert(s.some(n => n.app === 'codex' && n.status === 'waiting'), 'a Codex cat at the door'); assert(s.some(n => n.app === 'claude' && n.status === 'waiting'));
  assert(sampleState(48, 0).nodes.some(n => n.status === 'working' && n.tool?.length > 30), 'the sample needs a tool name longer than a row of the card');
  ok('the sample has a Codex helper under a Claude lead, and both tools at the door');
}

function list() {
  const rows = (nodes, seated) => see(nodes, seated).staff, quiet = { lastEventAt: 0, startedAt: 0, endedAt: 0 };
  const some = rows([node('B', null, 'working', { startedAt: 5 }), node('b2', 'B', 'working', { startedAt: 9 }), node('b1', 'B', 'done', { startedAt: 6 }), node('deep', 'b1', 'working', { startedAt: 8 }), node('w', 'B', 'working', { kind: 'workflow' }), node('x', 'w', 'working', { startedAt: 7 }),
    node('A', null, 'waiting', { startedAt: 7, waitingSince: NOW - 9 }), node('mid', 'A', 'done', quiet), node('low', 'mid', 'working'), node('Old', null, 'idle', quiet)]);
  assert.deepEqual(some.map(r => [r.id, r.depth, r.boss, r.team]), [['A', 0, null, 'A'], ['mid', 1, 'A', 'A'], ['low', 2, 'mid', 'A'], ['B', 0, null, 'B'], ['b1', 1, 'B', 'B'], ['deep', 2, 'b1', 'B'], ['x', 1, 'B', 'B'], ['b2', 1, 'B', 'B']]);
  ok('the staff list: by team, the lead first, helpers under whom they report to; a team that waits comes first; no old sessions');
  const many = Array.from({ length: 7 }, (_, t) => [node('T' + t, null, 'working'), ...Array.from({ length: 12 }, (_, i) => node(`T${t}-${i}`, 'T' + t, i === 11 ? 'waiting' : 'working', { waitingSince: i === 11 ? NOW - 1000 * (t + 1) : null }))]).flat(), a = see([...many, node('Old', null, 'done', quiet)]);
  const room = new Set([...a.teams.flatMap(t => [t.lead.id, ...t.members.map(m => m.node.id)]), ...a.queue.map(n => n.id)]);
  assert.equal(a.staff.length, many.length); assert.equal(new Set(a.staff.map(r => r.id)).size, many.length); assert.equal(a.staffLeft, 1); for (const r of a.staff) assert.equal(r.inRoom, room.has(r.id), r.id); assert(a.staff.some(r => !r.inRoom));
  ok(`the staff list has everyone once, also the ${a.staff.filter(r => !r.inRoom).length} of ${many.length} that the room has no place for, and says so`);
  const secret = rows([node('S', null, 'working', { detail: 'SECRET', cwd: 'SECRET', sid: 'SECRET', surface: 'SECRET', model: 'SECRET', reason: 'SECRET' })]); assert(!JSON.stringify(secret).includes('SECRET'));
  for (const r of [...some, ...secret, ...a.staff]) assert.deepEqual(Object.keys(r), ROW);
  assert.deepEqual(ROW, ['id', 'team', 'depth', 'boss', 'name', 'app', 'status', 'tool', 'startedAt', 'endedAt', 'lastEventAt', 'waitingSince', 'waitCut', 'inRoom']); ok('a row of the list holds the fixed fields and no others');
}

// The page stands alone: nothing in it opens a page elsewhere, and what is behind it is "the engine". The word is not
// looked for in strings only but kept out of public/ altogether, comments too, so nothing can slip through.
function alone() {
  const dir = path.join(root, 'public'), files = fs.readdirSync(dir, { recursive: true }).filter(f => fs.statSync(path.join(dir, f)).isFile());
  // Cat CCTV's fallback opens an empty window of the page itself, and that line is the only one of its kind
  const EMPTY = "window.open('', 'your-door',"; assert.equal(fs.readFileSync(path.join(dir, 'door.js'), 'utf8').split(EMPTY).length, 2);
  // and so is the line that hands the picture to the browser's own downloads: a file made in the page, never an address
  const FILE = "const at = URL.createObjectURL(blob), a = document.createElement('a'); a.setAttribute('href', at); a.download = this.file(); a.click();"; assert.equal(fs.readFileSync(path.join(dir, 'share.js'), 'utf8').split(FILE).length, 2);
  
  const STYLES = "for (const href of ['/style.css', '/door.css']) { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('href', href);"; assert(fs.readFileSync(path.join(dir, 'door.js'), 'utf8').includes(STYLES));
  const EXCEPT = { 'door.js': [EMPTY, STYLES], 'share.js': [FILE] };
  for (const f of files) {
    const has = (EXCEPT[f] ?? []).reduce((all, line) => all.replace(line, ''), fs.readFileSync(path.join(dir, f), 'utf8')), no = (what, bad) => assert(!bad.test(has), `${f} holds ${what}: ${has.match(bad)?.[0]}`);
    no('the word', /dashboard/i); no('a web address', /\b(?:https?|wss?):\/\/(?!['"`])/i); no('a link that is set', /setAttribute\(\s*['"`](?:href|src|action)/); no('the address of the engine', /58431|127\.0\.0\.1|localhost/); no('a link', /<a[\s>]|\.href\b|createElement\(\s*['"`]a['"`]|target=/i);
    no('a way to another page', /window\.open|[^.\w]open\(['"`]|location\.(?:assign|replace)|location\s*=[^=]|<(?:iframe|form|object|embed|meta http)/i); no('a request that is not to the office itself', /fetch\((?!['"`]\/(?:connect|sign|figures)\b)|EventSource\((?!['"`]\/live)|XMLHttpRequest|WebSocket|sendBeacon/);
    if (f.endsWith('.html')) assert.deepEqual([...has.matchAll(/(?:href|src)="([^"]*)"/g)].map(m => m[1]), ['data:,', '/style.css', '/main.js']);
  }
  // what the server and the engine's keeper say, also in errors that no check brings about
  for (const f of ['server.mjs', 'lib/engine.mjs', 'lib/settings.mjs']) for (const line of fs.readFileSync(path.join(root, f), 'utf8').split('\n')) assert(!/\b(?:the|a|an|no|this|that|your) dashboard\b/i.test(line.replace(/(^|\s)\/\/ .*/, '').replace('\\b([Tt])he dashboard\\b', '')), `${f} says: ${line.trim()}`);
  ok(`nothing in the page leads to another page, and it never says the word for one (${files.length} files)`);
}

// the engine's folder has a name of its own; the old one may be named only where the licences are
function names() {
  const files = ['server.mjs', 'package.json', ...['lib', 'tools', 'public'].flatMap(d => fs.readdirSync(path.join(root, d)).map(f => d + '/' + f)), ...fs.readdirSync(root).filter(f => f.startsWith('start-'))];
  for (const f of files.filter(f => !f.startsWith('tools/check'))) assert(!/cc-dashboard/i.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
  assert(![...fs.readdirSync(path.join(root, 'vendor')), ...fs.readdirSync(path.join(root, 'shots'))].some(f => /dashboard/i.test(f))); ok('no file of the office has or uses the old name of the engine\'s folder');
}

// Who is in the pantry: idle sessions and nobody else, after a quiet while, and never more than it holds
function pantry() {
  const quiet = s => ({ lastEventAt: NOW - s * 1000 }), ids = a => a.pantry.map(n => n.id), rest = LIMITS.rest / 1000;
  let a = see([node('A', null, 'idle', quiet(rest - 1)), node('B', null, 'idle', quiet(rest)), node('b1', 'B', 'idle', quiet(rest + 5)), ...['working', 'waiting', 'failed', 'done'].map(s => node(s, null, s, { ...quiet(120), waitingSince: s === 'waiting' ? NOW - 120e3 : null, endedAt: s === 'failed' || s === 'done' ? NOW - 120e3 : null }))]);
  assert.deepEqual(ids(a).sort(), ['B', 'b1']); assert(rest >= 20 && rest <= 120, 'too quick, or never'); ok(`the pantry: only who is idle, a lead or a helper, and not before ${rest} quiet seconds; nobody who works, waits, has failed or is done`);
  // who is there stays while it is idle, whatever is heard of it; at the first other state it is out of the list, in the same moment
  const there = new Set(['A']), at = status => ids(arrange({ nodes: [node('A', null, status, { ...quiet(0), waitingSince: status === 'waiting' ? NOW : null })] }, NOW, new Set(['A']), LIMITS, there));
  assert.deepEqual(['idle', 'working', 'waiting', 'failed', 'done'].map(s => at(s).length), [1, 0, 0, 0, 0]); assert.deepEqual(arrange({ nodes: [node('A', null, 'waiting', { waitingSince: NOW })] }, NOW, new Set(['A']), LIMITS, there).queue.map(n => n.id), ['A']);
  // full: who is there stays, then who has a desk; the rest keep their desks. An old idle session is not brought back for it
  const many = Array.from({ length: 11 }, (_, i) => node('I' + i, null, 'idle', quiet(60 + i))); a = arrange({ nodes: [...many, node('Old', null, 'idle', { lastEventAt: 0, startedAt: 0 })] }, NOW, new Set(['I0']), LIMITS, new Set(['I9', 'I10']));
  assert.equal(a.pantry.length, LIMITS.pantry); assert.deepEqual(ids(a).slice(0, 2).sort(), ['I10', 'I9']); assert(ids(a).includes('I0')); assert.equal(a.teams.length, LIMITS.teams); assert(!ids(a).includes('Old'));
  // whoever is seen there counts as seen, and the counts in the bar are what they were
  const shown = new Set([...a.teams.map(t => t.lead.id), ...ids(a)]); assert.equal(a.notShown, 12 - shown.size); assert.equal(a.teamsHidden, 11 - shown.size); assert(a.staff.filter(r => ids(a).includes(r.id)).every(r => r.inRoom)); assert.deepEqual(a.counts, { working: 0, waiting: 0, failed: 0 });
  ok(`the pantry holds ${LIMITS.pantry}: who is there stays until its state changes, then it is out at once; the rest stay at their desks, and the counts in the bar mean what they meant`);
  // the sample shows it: several at the second the tour holds, later one that goes back to its desk and one that goes to your door while others are there
  let resting = new Set(), desks = new Set(), most = 0, went = { working: 0, waiting: 0 }; for (let t = 0; t < LENGTH; t += 0.1) { const s = sampleState(t, 0), b = arrange(s, s.now, desks, { ...LIMITS, keep: KEEP, rest: REST }, resting), now = new Set(ids(b)); for (const id of resting) if (!now.has(id)) { const to = s.nodes.find(n => n.id === id).status; if (to in went && now.size >= 2 && (to === 'waiting' || desks.has(id))) went[to]++; } if (Math.abs(t - HOLD) < 0.06) assert(now.size >= 3, 'nobody in the pantry when the tour stands still'); most = Math.max(most, now.size); resting = now; desks = new Set(b.teams.flatMap(x => [x.lead.id, ...x.members.map(m => m.node.id)])); }
  assert(most >= 5 && went.working && went.waiting, JSON.stringify([most, went])); ok(`the sample run has up to ${most} in the pantry; one goes back to its desk and one to your door while others stay`);
}

function sample() {
  const seen = new Set(), all = new Set(); let longest = 0, rests = new Set();
  for (let t = 0; t < LENGTH; t += 0.5) {
    const s = sampleState(t, 0), a = arrange(s, s.now, new Set(), { ...LIMITS, keep: KEEP, rest: REST }, rests); rests = new Set(a.pantry.map(n => n.id));
    [...a.teams.flatMap(x => [x.lead, ...x.members.map(m => m.node)]), ...a.pantry].forEach(n => { seen.add(n.status + (n.tool ? '+tool' : '')); all.add(n.name); });
    assert.equal(a.aliveHidden, 0); assert(a.teamsHidden <= s.nodes.filter(n => n.status === 'idle' && s.now - n.lastEventAt < REST).length, 'a team without a rug at ' + t); longest = Math.max(longest, a.queue.length);
    if (t === LENGTH - 0.5) assert.equal(a.teams.length + a.pantry.length, 0, 'the room is empty when the run ends');
  }
  for (const s of ['working', 'working+tool', 'waiting', 'idle', 'done', 'failed']) assert(seen.has(s), s);
  ok(`the sample passes through every state (${all.size} cats, ${longest} waiting at once, ${LENGTH} s)`);
}

async function server() {
  const secret = 'SECRET-c:/private/path', streams = new Set(), asked = []; let crowd = 0;
  const state = () => JSON.stringify({ now: Date.now(), runs: [{ name: secret }], nodes: [{ ...node('s:one', null, 'waiting'), name: 'Made-up session', detail: secret, cwd: secret, sid: secret, surface: secret, appId: secret, model: secret, waitingSince: Date.now() - 9000, tool: { name: 'Bash', summary: secret, since: 1 } }, { id: 'bad', status: 'odd' },
    // helpers of a Claude session: what they run in is read from themselves only, not from their parent or their name
    { ...node('s:lead', null, 'working'), name: 'tool-lead', app: 'claude' }, ...TOKENS.map(([tokens], i) => ({ ...node('k' + i, 's:lead', 'working'), name: 'tokens-' + i, tokens })), ...TOOLS.map(([app], i) => ({ ...node('t' + i, 's:lead', 'working'), name: `tool-${i} codex`, app })), ...Array.from({ length: crowd }, (_, i) => ({ ...node('q' + i, null, i === crowd - 1 ? 'waiting' : 'done'), name: i === crowd - 1 ? 'the last one waits' : 'crowd' })),
    { ...node('odd', null, 'working'), name: 'od\u202ed \u001b]0;x\u0007na\u0000me \u200f\u2066\u{1F468}\u200d\u{1F4BB} \u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645', tool: { name: 'Ba\u001bsh\u202e' } },
    { ...node('cut', null, 'working'), name: 'c'.repeat(79) + '\u{1F431}', tool: { name: 't'.repeat(47) + '\u{1F431}' } }] });
  const fake = http.createServer((q, r) => { asked.push(q.method + ' ' + q.url + ' ' + q.headers.host); if (q.url !== '/api/stream') { r.writeHead(404); return r.end('{}'); } r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write(`event: state\ndata: ${state()}\n\n`); streams.add(r); r.on('close', () => streams.delete(r)); });
  const listen = () => new Promise(r => fake.listen(58476, '127.0.0.1', r));
  await listen();
  const app = spawn(process.execPath, [path.join(root, 'server.mjs')], { env: { ...process.env, OFFICE_PORT: '58475', OFFICE_DASHBOARD: 'http://127.0.0.1:58476', OFFICE_START_ENGINE: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise(r => app.stdout.once('data', r));
    const ask = (p, o = {}) => new Promise((yes, no) => { const q = http.request({ host: '127.0.0.1', port: 58475, path: p, method: o.method ?? 'GET', headers: o.headers ?? {} }, r => { r.resume(); yes(r.statusCode); }); q.on('error', no); q.end(); });
    const codes = await Promise.all([ask('/'), ask('/main.js'), ask('/vendor/three/build/three.module.js'), ask('/', { method: 'POST' }), ask('/', { headers: { host: 'evil.example' } }), ask('/../server.mjs'), ask('/%2e%2e/server.mjs'), ask('/README.md'), ask('/tools/check.mjs')]);
    assert.deepEqual(codes, [200, 200, 200, 405, 403, 404, 404, 404, 404]); ok('serves its own page only; refuses POST, other hosts and other files');
    assert.deepEqual(asked.splice(0).map(a => a.split(' ').slice(0, 2).join(' ')), ['GET /api/setup', 'GET /api/state']); ok('looks once for the engine at the start, then asks it for nothing while no live page is open');
    assert.deepEqual(await Promise.all([ask('/vendor/engine/public/index.html'), ask('/vendor/engine/public/tour.js'), ask('/settings.json'), ask('/lib/engine.mjs')]), [404, 404, 404, 404]); ok('never serves the engine it carries, its settings or its own code');
    let text = '';
    const page = http.get({ host: '127.0.0.1', port: 58475, path: '/live' }, r => { r.setEncoding('utf8'); r.on('data', d => { text += d; }); });
    page.on('error', () => {});
    const until = async (what, ms = 9000) => { for (let t = 0; t < ms; t += 50) { if (text.includes(what)) return; await sleep(50); } throw new Error('never saw ' + what); };
    await until('Made-up session');
    assert(!text.includes('SECRET'), 'something private got through'); assert(text.includes('"tool":"Bash"')); assert(!text.includes('s:one'));
    const fixed = ['id', 'parent', 'was', 'kind', 'app', 'name', 'status', 'tool', 'startedAt', 'endedAt', 'lastEventAt', 'waitingSince', 'waitCut', 'tokens', 'look']; for (const l of text.split('\n').filter(l => l.startsWith('data: {"now"')).slice(0, 1)) for (const n of JSON.parse(l.slice(6)).nodes) assert.deepEqual(Object.keys(n), fixed);
    ok('passes on the tool name but no detail, folder, id or model');
    const got = JSON.parse(text.slice(0, text.lastIndexOf('\n\n')).split('\n').filter(l => l.startsWith('data: {"now"')).at(-1).slice(6)).nodes;
    TOOLS.forEach(([sent, given], i) => { const n = got.find(n => n.name === `tool-${i} codex`); assert(n && 'app' in n); assert.strictEqual(n.app, given, 'app ' + JSON.stringify(sent)); });
    TOKENS.forEach(([sent, given], i) => assert.strictEqual(got.find(n => n.name === 'tokens-' + i).tokens, given, 'tokens ' + JSON.stringify(sent))); ok('passes on the token total as a number or nothing, and nothing of what it is made of');
    { const odd = got.find(n => n.tool === 'Bash' && n.name.startsWith('odd')); assert.equal(odd?.name, 'odd ]0;xname \u{1F468}\u200d\u{1F4BB} \u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645'); } ok('names lose control characters and those that turn the reading direction, and keep the joiners of emoji and Persian');
    { const cut = got.find(n => n.name.startsWith('ccc')); assert.deepEqual([cut?.name, cut?.tool], ['c'.repeat(79), 't'.repeat(47)]); } ok('a long name is not cut in the middle of an emoji');
    for (const p of ['/connect', '/connect/preview?tool=claude&action=install', '/live', '/sign', '/figures']) for (const site of ['cross-site', 'same-site', 'none']) assert.equal(await ask(p, { headers: { 'sec-fetch-site': site } }), 403, p + ' ' + site); assert.equal(await ask('/sign', { headers: { 'sec-fetch-site': 'same-origin' } }), 200); ok('answers nothing but its files to a request that a browser marks as coming from another site');
    { const held = await Promise.all(Array.from({ length: 49 }, () => new Promise((yes, no) => { const q = http.get({ host: '127.0.0.1', port: 58475, path: '/live', agent: false }, r => { r.resume(); yes(q); }); q.on('error', () => {}); q.on('close', () => no(new Error('refused'))); })));
      assert.equal(await ask('/live'), 503); assert.equal(await ask('/'), 200); held.forEach(q => q.destroy()); await sleep(200); ok('at most 50 pages are served live at once; one more gets the page, but no stream'); }
    // a page elsewhere may ask as often as it likes: what is refused gives its place back at once
    { const refused = () => new Promise((yes, no) => { const s = net.connect(58475, '127.0.0.1', () => s.write('GET / HTTP/1.1\r\nHost: evil.example\r\n\r\n')); let got = ''; s.on('data', d => { got += d; }); s.on('error', no); const late = setTimeout(() => { s.destroy(); no(new Error('a refusal keeps its connection')); }, 2000); s.on('end', () => { clearTimeout(late); yes(got.split(' ')[1]); }); });
      for (let i = 0; i < 6; i++) assert.deepEqual(new Set(await Promise.all(Array.from({ length: 50 }, refused))), new Set(['403'])); assert.equal(await ask('/'), 200); ok('a refused request loses its connection, so 300 refusals leave room for the next page'); }
    ok('passes on which tool it is only as claude or codex; unknown or missing becomes nothing');
    // Nothing has changed for a while. A page that opens now gets that state with its age, not as if it were new
    const first = () => new Promise((yes, no) => { let got = ''; const q = http.get({ host: '127.0.0.1', port: 58475, path: '/live', agent: false }, r => { r.setEncoding('utf8'); r.on('data', d => { got += d; const m = got.match(/data: (\{"now".*)\n\n/); if (m) { yes(JSON.parse(m[1]).now); q.destroy(); } }); }); q.on('error', e => (e.code === 'ECONNRESET' ? 0 : no(e))); });
    await sleep(2500); assert(Math.abs(await first() - Date.now()) < 400, 'a kept state goes out with its old clock');
    text = ''; for (const r of streams) r.destroy(); await new Promise(r => { fake.close(r); fake.closeAllConnections(); });
    await until('"up":false'); ok('says so when the engine goes away'); const lostAt = Number(text.match(/"lostAt":(\d+)/)[1]); await sleep(1200); assert(Math.abs(await first() - lostAt) < 400, 'as last seen: the time of the last contact');
    ok('a state that is kept goes out with its age, and with the time of the last contact once the engine has gone');
    text = ''; crowd = 5000; await listen(); await until('"up":true'); await until('Made-up session'); await sleep(300); { const many = JSON.parse(text.match(/data: (\{"now".*)\n\n/)[1]).nodes; assert.equal(many.length, 2000); assert(many.some(n => n.name === 'the last one waits')); assert(text.length < 1e6); } ok('comes back by itself when the engine does; of 5000 sessions 2000 are passed on, and nobody who waits is left out');
    // one message of the engine may be large, but not without end
    { const block = (size, name) => { for (const r of streams) r.write(`event: state\ndata: ${JSON.stringify({ now: Date.now(), pad: 'x'.repeat(size), nodes: [{ ...node('big', null, 'working'), name }] })}\n\n`); };
      text = ''; block(7e6, 'seven million'); await until('seven million'); text = ''; block(9e6, 'nine million'); await until('"up":false'); await until('"up":true'); assert(!text.includes('nine million')); assert.equal(await ask('/'), 200); ok('a message of the engine over 8 million letters is not read: the office lets go, stays up and asks again'); }
    // the sessions go on while the last page closes, so that a state is always about to go out when the office lets go
    crowd = 0; const goesOn = setInterval(() => { for (const r of streams) r.write(`event: state\ndata: ${state()}\n\n`); }, 60); await sleep(300); page.destroy(); await sleep(5900); clearInterval(goesOn);
    assert.equal(streams.size, 0); assert.equal(app.exitCode, null, 'the office ends when the last page closes'); assert.equal(await ask('/'), 200); text = ''; assert(Math.abs(await first() - Date.now()) < 1500); ok('lets go of the engine after the last page has closed, also in the middle of much work, and is there for the next page');
    assert(asked.every(a => a === 'GET /api/stream 127.0.0.1:58476'), asked.join()); ok(`only ever sent GET /api/stream (${asked.length} times)`);
  } finally { app.kill(); fake.close(); fake.closeAllConnections(); }
}

function card() {
  assert.deepEqual([0, 59e3, 60e3, 3599e3, 3600e3, 5400e3, 864e5, 3 * 864e5].map(span), ['0 s', '59 s', '1 min', '59 min', '1 h 0 min', '1 h 30 min', '1 day', '3 days']);
  assert.equal(since(NOW - 864e5 + 1, NOW), clock(NOW - 864e5 + 1)); assert(since(NOW - 50 * 3600e3, NOW).endsWith(', ' + clock(NOW - 50 * 3600e3)), 'since when, without its day'); assert.match(since(NOW - 50 * 3600e3, NOW), new RegExp('^\\D*' + new Date(NOW - 50 * 3600e3).getDate() + '\\b')); assert.equal(ago(-5), 'just now'); assert.equal(text('<img src=x onerror="a">&'), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;'); assert.equal(text(null), ''); ok('a card says how long in words, and a name can never become markup');
}

// what the engine may say about tokens, and what the page may get
const TOKENS = [[{ in: 1, out: 2, cw: 3, cr: 4, total: 79813, helpers: 0, estimated: true }, 79813], [{ total: 0 }, 0], [{ total: 12.6 }, 13], [null, null], [undefined, null], [5000, null], ['5000', null], [{}, null], [{ total: null }, null], [{ total: '7' }, null], [{ total: -4 }, null], [{ total: { a: 1 } }, null], [{ total: [9] }, null]];
const NAME = 'cats on the clock';
function name() {
  const text = f => fs.readFileSync(path.join(root, f), 'utf8'), page = text('public/index.html');
  assert(page.includes(`<title>${NAME}</title>`)); assert(text('README.md').startsWith(`# ${NAME}\n`)); assert.equal(JSON.parse(text('package.json')).name, 'cats-on-the-clock'); assert(text('public/tour.js').includes(NAME));
  assert(text('public/connect.js').includes(`<h2>${NAME}</h2><p class="tag">i thought i was timing them.</p>`)); assert(text('start-office.cmd').includes('title ' + NAME)); assert(text('start-office.sh').includes(NAME)); assert.equal(FOLDER, 'cats-on-the-clock');
  for (const f of ['README.md', 'public/connect.js']) assert.equal(text(f).split('Published by @waitingonthecat').length, 2, f);
  for (const f of ['README.md', 'public/index.html', 'public/connect.js', 'public/tour.js', 'public/card.js', 'start-office.cmd', 'start-office.sh', 'start-office.command']) assert(!/\bOffice\b/.test(text(f)), 'the working name is still in ' + f);
  ok('the name: title, header, welcome, tour, README, package and launchers; the working name is gone from what a user reads');
}

function release() {
  const text = f => fs.readFileSync(path.join(root, f), 'utf8'), { version, license } = JSON.parse(text('package.json')), log = text('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+) \(\d{4}-\d\d-\d\d\)$/m);
  assert.equal(log?.[1], version, 'the changelog does not begin with this version'); assert.equal(license, 'MIT'); assert(text('LICENSE').startsWith('MIT License\n\nCopyright (c) 2026 kik2017 (@waitingonthecat)\n'));
  const notices = text('NOTICES.md'), three = text('vendor/three/build/three.core.js').match(/REVISION\s*=\s*"(\d+)"|REVISION\s*=\s*'(\d+)'/), engine = JSON.parse(text('vendor/engine.json'));
  assert(notices.includes(`three.js 0.${three?.[1] ?? three?.[2]}.0`)); assert(notices.includes(`${engine.name} ${engine.version}`)); assert(notices.includes(`Node.js ${NODE}`)); assert(text('public/main.js').includes('© 2026 @waitingonthecat · MIT'));
  for (const f of ['vendor/three/LICENSE', 'vendor/engine/LICENSE']) assert(notices.includes(f) && fs.existsSync(path.join(root, f)));
  const seen = [...text('README.md').matchAll(/\]\((?!https?:|#)([^)]+)\)|src="(?!https?:)([^"]+)"/g)].map(m => m[1] ?? m[2]); for (const p of seen) assert(fs.existsSync(path.join(root, p)), 'the README points at a missing ' + p);
  // what the program refers to is there, and what the README tells to type exists
  const readme = text('README.md'), { scripts } = JSON.parse(text('package.json')); assert(text('public/connect.js').includes('The README says how to take them out') && readme.includes('\n## Moved or replaced the folder\n')); 
  // the words the README tells people to look for are the panel's own, and its example of an entry taken out by hand is right
  const panel = text('public/connect.js'); for (const word of ['Show my sessions', 'Finish connecting', 'Partly connected', 'Found on this computer', 'Disconnect']) assert(readme.includes(word) && panel.includes(word), word); assert(panel.includes('neither Finish connecting nor Disconnect does it')); assert(!/\b1[4-7] (of|entries|events|hooks|lines)\b/.test(readme + text('docs/details.md')), 'a count of entries, which changes with the version of Claude Code');
  { const [before, after] = [...readme.matchAll(/```json\n("SessionStart"[^]*?)```/g)].map(m => JSON.parse(`{${m[1]}}`).SessionStart); assert.equal(before.length, 2); assert(before[1].hooks[0].args[0].endsWith('/vendor/engine/hook-forward.mjs')); assert.deepEqual(after, before.slice(0, 1)); }
  assert(readme.includes('{ "port": 58480 }') && text('server.mjs').includes('58480'));
  // what the panel says to write for another address is something the office reads, and is in the README; a mistake in the file is called one
  { const says = more => Connect.prototype.engine.call({ info: { address: 'http://127.0.0.1:58431', needs: '0.3.0', version: '0.2.0', mayStart: true, mistake: false, ...more } })[1], tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'office-check-')), 'settings.json');
    try { for (const state of ['other', 'old']) { const line = says({ state }).match(/<code>(\{.*?\})<\/code>/)[1]; fs.writeFileSync(tmp, line); const { engine, notes, startEngine } = readSettings(tmp, {}); assert.deepEqual([engine, notes, startEngine], ['http://127.0.0.1:58490', [], true]); assert(readme.includes(line.slice(2))); assert(!says({ state, address: 'http://127.0.0.1:58490' }).includes('58490" }')); }
      const both = [...readme.matchAll(/```json\n(\{ "port".*)\n```/g)].at(-1)[1]; fs.writeFileSync(tmp, both); assert.deepEqual([readSettings(tmp, {}).port, readSettings(tmp, {}).engine], [58480, 'http://127.0.0.1:58490']);
      fs.writeFileSync(tmp, '{ port: 58487 }'); const { startEngine: mayStart, mistake } = readSettings(tmp, {}); for (const state of ['missing', 'old']) { assert.match(says({ state, mayStart, mistake }), /There is a mistake in/); assert(!says({ state, mayStart, mistake }).includes('startEngine')); assert.match(says({ state, mayStart: false }), /is set not to start.*startEngine/); }
    } finally { fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); } } ok('the panel shows what to write for another address of the engine, and says when settings.json has a mistake in it');
  for (const [, c] of readme.matchAll(/npm run (\w+)/g)) assert(scripts[c], c); for (const [, f] of readme.matchAll(/\bnode ([\w/.-]+\.mjs)/g)) assert(fs.existsSync(path.join(root, f)), f);
  // a download: the README's links work in it, and nothing in it speaks as it did when this was a private thing. The engine is an unchanged copy
  if (inGit()) for (const target of TARGETS) { const files = contents(target), sent = files.map(c => c.name); for (const p of seen) assert(sent.includes(p), `the README points at ${p}, which no download has`); for (const f of files.filter(f => !f.name.startsWith('vendor/') && !/\.(png|woff2?)$/.test(f.name))) assert(!/private prototype|\bowner\b|not announced|not to be published/i.test(f.data.toString()), `${f.name} is written for insiders`); }
  assert.deepEqual(TARGETS, ['win-x64', 'win-arm64', 'darwin-x64', 'darwin-arm64', 'linux-x64', 'linux-arm64']); assert(Object.values(SUMS).every(s => /^[0-9a-f]{64}$/.test(s)) && new Set(Object.values(SUMS)).size === 6);
  assert(notes(text('CHANGELOG.md'), version).includes('The first release.') || version !== '1.0.0'); assert.throws(() => notes(text('CHANGELOG.md'), '0.0.1')); assert.throws(() => notes('## 2.0.0 (2027-01-01)\n\n## 1.0.0 (2026-01-01)\n\n- x\n', '2.0.0'));
  for (const f of fs.readdirSync(path.join(root, '.github', 'workflows'))) for (const [, used] of text('.github/workflows/' + f).matchAll(/uses:\s*(\S+)/g)) assert.match(used, /@[0-9a-f]{40}$/, `${f}: ${used} is not pinned to a commit`);
  // the browser's checks are shared out among several machines there: none is left out, and none is run twice
  const parts = text('tools/check-page.mjs').match(/\nconst PARTS = \{ (.*?) \}/)[1].split(', '), given = text('.github/workflows/checks.yml').match(/\n +parts: \[(.*)\]\n/)[1].split(/,? /); assert.deepEqual(given.toSorted(), parts.toSorted(), 'the parts in checks.yml');
  // only the job that makes the draft may write, and it runs nothing of ours
  const [, build, draft] = text('.github/workflows/release.yml').match(/\n  build:\n([^]*)\n  draft:\n([^]*)$/); assert(!/write/.test(build)); assert(/retention-days: 1\n/.test(build), 'the files handed on are kept for more than a day'); assert(/contents: write/.test(draft)); assert(!/checkout|setup-node|\bnode\b|npm/.test(draft), 'the job that may write runs code');
  assert(/gh release create .*--draft/.test(draft)); assert(!/--draft=false|release edit/.test(text('.github/workflows/release.yml')));
  if (process.platform !== 'win32') for (const f of ['start-office.sh', 'start-office.command']) assert(fs.statSync(path.join(root, f)).mode & 0o100, f + ' may not be run');
  ok(`version ${version}: the changelog, the licence and the notices agree with what is here`);
}

// What everybody may read: nothing in it may come from the computer it was made on.
function traces() {
  const built = new Set(['data', 'dist', 'runtime', 'node_modules']), away = new Set(['.git', '.private', 'vendor', 'settings.json', 'shots']), files = [], walk = dir => { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) if (!built.has(e.name) && (dir || !away.has(e.name))) e.isDirectory() ? walk(path.join(dir, e.name)) : files.push(path.join(dir, e.name)); };
  walk(''); const plain = s => s.replaceAll('\\\\', '/').replaceAll('\\', '/').toLowerCase(), home = plain(os.homedir()), here = plain(path.resolve(root));
  for (const f of files.filter(f => !f.endsWith('.log'))) { const said = fs.readFileSync(path.join(root, f), 'utf8'), low = plain(said);
    assert(home.length < 4 || !low.includes(home), f + ' names a home folder'); assert(here.length < 4 || !low.includes(here), f + ' names the folder it lies in'); assert(!/[\w.+-]+@[\w-]+\.(?:com|net|org|io|dev)\b/i.test(said), f + ' has an e-mail address'); }
  ok(`no home folder, no path of this computer and no e-mail address in the ${files.length} files that are not carried from elsewhere`);
}

function paper() {
  assert.deepEqual([null, undefined, NaN, '5', 0, 1, 1e5, 1e5 + 1, 1e6, 2e6, 1e7, 5e7, 1e8, 4e8, 1e12].map(bundles), [0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual([null, -1, 0, 999, 1e5, 340400, 999600, 1e6, 2702359, 414661857, 2e9].map(tokenText), ['', '', 'under 1 thousand', 'under 1 thousand', 'about 100 thousand', 'about 340 thousand', 'about 1 million', 'about 1 million', 'about 2.7 million', 'about 415 million', 'about 2 billion']);
  const steps = new Set(), last = new Map(); let none = false;
  for (let t = 0; t < LENGTH; t += 0.5) for (const n of sampleState(t, 0).nodes) { assert(n.tokens === null || Number.isInteger(n.tokens)); assert((n.tokens ?? 0) >= (last.get(n.id) ?? 0)); last.set(n.id, n.tokens); steps.add(bundles(n.tokens)); none ||= n.status === 'done' && n.tokens === null; }
  assert.deepEqual([...steps].sort(), [0, 1, 2, 3, 4, 5]); assert(none); ok('paper on a desk: five steps of ten times each, none without a figure; the sample shows them all, and never less than before');
}

// the words of Cat CCTV: the office's own, and none that it does not know
async function door() {
  await import('./headless.mjs'); const { words } = await import('../public/door.js');
  const first = { name: 'Made-up name', app: 'codex', waitingSince: NOW - 83e3 }, see = { label: 'LIVE', lost: false, last: NOW, waiting: 3, first, names: true, now: NOW };
  assert.deepEqual(words(see), { label: 'LIVE', count: '3 waiting', clock: '01:23', cut: false, name: 'Made-up name', app: 'codex', line: '' });
  assert.equal(words({ ...see, names: false }).name, ''); assert(!JSON.stringify(words({ ...see, names: false })).includes('Made-up'));
  assert.deepEqual([words({ ...see, first: { ...first, waitCut: true } }).clock, words({ ...see, first: { ...first, waitCut: true } }).cut], ['since ' + since(NOW - 83e3, NOW), true]); assert.equal(words({ ...see, first: { ...first, waitingSince: null } }).clock, 'waiting');
  assert.deepEqual([words({ ...see, waiting: 0, first: null }).line, words({ ...see, label: 'CONNECTING', waiting: 0, first: null }).line], ['Nobody is waiting', '']);
  const lost = words({ ...see, label: 'DISCONNECTED', lost: true }); assert.deepEqual([lost.label, lost.count, lost.clock, lost.name], ['DISCONNECTED', '', '', '']); assert.match(lost.line, /^No data since /);
  const file = f => fs.readFileSync(path.join(root, f), 'utf8');
  // its name everywhere a person reads it, and no word or colour as if it kept anything
  for (const f of ['README.md', 'docs/details.md', 'CHANGELOG.md', ...fs.readdirSync(path.join(root, 'public')).map(f => 'public/' + f)]) assert(!/door.?window/i.test(file(f)), f + ' still has the old name');
  for (const f of ['README.md', 'docs/details.md', 'CHANGELOG.md', 'public/index.html', 'public/tour.js', 'public/main.js']) assert(file(f).includes('Cat CCTV'), f);
  assert(!/\brec\b|record|var\(--red\)|\bred\b/i.test(file('public/door.js') + file('public/door.css').replace('.disconnected { color: var(--red); }', '')), 'Cat CCTV looks as if it records');
  ok('Cat CCTV: its name everywhere, nothing that says it records; how many wait and the first one\'s clock; no name when names are off, no length for a wait that is not known, no clock once the engine has gone');
}

// the figures for the card and the terminal: what they count, that nothing but numbers comes out, and that what is missing stays missing
async function facts() {
  await import('./headless.mjs'); const { figuresOf } = await import('../lib/facts.mjs'), { figures, ticketClock } = await import('../public/share.js'), { sampleFigures } = await import('../public/sample.js'), H = 3600e3;
  const n = (id, parent, ago, more) => ({ id, parent, kind: 'session', app: 'claude', name: 'SECRET', cwd: 'SECRET', status: 'idle', lastEventAt: NOW - ago, ...more }), state = { now: NOW, nodes: [n('a', null, 0), n('a1', 'a', 0), n('b', null, 13 * H), n('b1', 'b', H), n('c', null, 13 * H), n('w', null, 0, { kind: 'workflow' }), n('w1', 'w', 0), n('a2', 'a1', 0), n('b2', 'b', 13 * H), n('p:x', 'a', 0)] };
  const day = { from: NOW - 9 * H, to: NOW, wait: { ms: 5e6, count: 14, longestMs: 4e6, open: 1, openSince: 1, SECRET: 1 }, down: { ms: 9e5, count: 2, beforeMs: 3e5 } }, all = figuresOf(state, { sample: false, today: day }, { version: '0.3.0' });
  // one rule for both: a and b lead (b through b1), a1, a2, b1 and w1 help; not c and b2, heard from too long ago, not the workflow, not the one that never came
  assert.deepEqual(all, { sessions: 2, helpers: 4, today: { from: day.from, to: NOW, waits: 14, longest: 4e6, waited: 5e6, missing: 9e5, before: 3e5 }, codex: 'none' }); assert(!JSON.stringify(all).includes('SECRET'));
  assert.equal(figuresOf(null, null).helpers, null); assert.deepEqual([figuresOf(null, null).sessions, figuresOf(state, null).today, figuresOf(state, { sample: true, today: day }).today, figuresOf(state, { today: { ...day, wait: { ms: 'x' } } }).today], [null, null, null, null]);
  assert.deepEqual([figuresOf(state, null, { codex: true, version: '0.3.0' }).codex, figuresOf({ now: NOW, nodes: [n('x', null, 0, { app: 'codex' })] }, null, { version: '0.4.0' }).codex], ['out', 'unsure']);
  const said = figures({ ...all, codex: 'out' }); assert.deepEqual(said.list.map(l => [l[0], l[2]]), [['2', 'last 12 hours'], ['4', 'last 12 hours'], ['14', 'today'], ['1 h 6 min', 'today'], ['1 h 23 min', 'today']]);
  assert.deepEqual(said.list.map(l => l[1]), ['lead sessions', 'helpers they started', 'times a cat queued at my door', 'the longest wait of one cat', 'total time with a cat at my door']); assert.deepEqual(figures({ sessions: 1, helpers: 1 }).list.map(l => l[1]), ['lead session', 'helper it started']);
  // the total goes where it would say the same as the longest wait: one wait only, or all at the same time
  for (const same of [{ waits: 1, waited: 4e6 }, { waits: 3, waited: 4e6 + 500 }]) { const one = figures({ ...all, today: { ...all.today, ...same } }); assert.equal(one.list.length, 4); assert(!JSON.stringify(one).includes('otal')); } for (const l of said.list) assert.equal(l.length, 3);
  assert.match(said.notes[0], /^Today: .+ to .+, recording since .+, 10 min of it not recorded\.$/); assert(said.notes.includes('The total counts time with several cats at the door only once.') && said.notes.includes('Waits of Codex are not counted.'));
  assert.match(figures({ ...all, today: { ...all.today, before: 0, missing: 0 } }).notes[0], /recording since before midnight\.$/); assert.deepEqual(figures({ sessions: 1, today: null }).list, [['1', 'lead session', 'last 12 hours']]); assert.deepEqual([figures(null).list, figures({ sessions: null, helpers: null, today: { ...all.today, longest: null, waited: null } }).list.length], [[], 1]);
  assert.deepEqual([ticketClock({ waitingSince: NOW - 61e3 }, NOW), ticketClock({}, NOW), ticketClock({ waitingSince: NOW - 61e3, waitCut: true }, NOW)], ['01:01', 'waiting', 'since ' + since(NOW - 61e3, NOW)]);
  // the sample's figures, against its own states a tenth of a second at a time
  let waited = 0, longest = 0; const times = new Set(); for (let t = 0; t <= 60; t = Math.round((t + 0.1) * 10) / 10) { const w = sampleState(t, NOW).nodes.filter(n => n.status === 'waiting'); if (w.length) waited += 100; for (const x of w) { times.add(x.id + x.waitingSince); longest = Math.max(longest, NOW + t * 1000 - x.waitingSince); } }
  const f = sampleFigures(60), there = sampleState(60, NOW).nodes; assert.deepEqual([f.sessions, f.helpers], [there.filter(n => !n.parent).length, there.filter(n => n.parent).length]); assert(f.helpers > f.sessions); assert.equal(f.today.waits, times.size); assert(Math.abs(f.today.longest - longest) <= 150 && Math.abs(f.today.waited - waited) <= 400, JSON.stringify([f, longest, waited])); assert(figures(f, true).list.every(l => l[2] === 'sample run'));
  ok('the figures for the card: lead sessions and helpers by one rule, waits, the longest one and the total time with a cat at the door, each with its period; what is not known is left out, and nothing but numbers passes');
}

// the same project looks the same, today, tomorrow and in the next version, and its name does not leave the server
async function own() {
  const { project, lookOf, looks, LOOKS } = await import('../lib/look.mjs'), { Office } = await import('./headless.mjs'), theme = await import('../public/theme.js');
  for (const [folder, name] of [['C:\\Work\\Bakery', 'bakery'], ['/home/x/bakery/', 'bakery'], ['/x/Bakery/.claude/worktrees/odd-name', 'bakery'], ['C:\\x\\bakery\\.claude\\worktrees\\a\\b', 'bakery'], ['C:\\', null], ['/', null], ['', null], [undefined, null], [7, null]]) assert.equal(project(folder), name, String(folder));
  assert.deepEqual(['bakery', 'trip-planner', 'cats on the clock', 'api', '\u00fcbung'].map(lookOf), [32, 0, 28, 20, 11]);      // never change these: everybody's cats would look different
  assert.equal(lookOf(null), null); assert.equal(new Set(Array.from({ length: 2000 }, (_, i) => lookOf('made up ' + i))).size, LOOKS);
  assert.equal(new Set(Array.from({ length: LOOKS }, (_, i) => JSON.stringify(theme.lookOf(i)))).size, LOOKS); assert.deepEqual([LOOKS, -1, 1.5, null, 'x', undefined].map(theme.lookOf), Array(6).fill(theme.lookOf(null)));
  const see = looks(), first = see([{ id: 'p:9', appId: '9' }, { id: 'a', cwd: '/x/bakery' }, { id: 'h', parent: 'a', cwd: '/x/other' }, { id: 'hh', parent: 'h' }]); assert.deepEqual([...first.values()], [null, 32, 32, 32]);
  assert.deepEqual([...see([{ id: 'a', cwd: '/x/bakery/src/deep' }, { id: 'b', cwd: '/elsewhere/BAKERY' }, { id: 'p:9', appId: '9', cwd: '/x/api' }]).values()], [32, 32, 20]); assert.deepEqual([...see([{ id: 'real', appId: '9', cwd: '/x/api/sub' }]).values()], [20]);
  // in the room: the rug and the neckwear follow the project, not the place; what becomes known later is put right, on the same cat
  const at = (id, look, parent = null) => ({ id, parent, was: null, kind: parent ? 'subagent' : 'session', app: 'claude', name: id, status: 'working', tool: null, startedAt: NOW, lastEventAt: NOW, waitingSince: null, waitCut: false, tokens: null, endedAt: null, look }), room = new Office(true), put = (...nodes) => room.show(arrange({ now: NOW, nodes }, NOW, new Set(), LIMITS), { instant: true });
  const wears = id => room.cats.get(id).cat.cloth, rug = id => room.teams.get(id).colour.rug; put(at('one', 7), at('two', 30), at('helper', 30, 'two')); assert.deepEqual([wears('one'), rug('one'), wears('two'), wears('helper'), rug('two')], [7, 7, 30, 30, 30].map((l, i) => theme.lookOf(l)[i === 1 || i === 4 ? 'rug' : 'cloth']));
  assert.equal(room.cats.get('two').coat, theme.GINGER); const coat = room.cats.get('helper').coat; put(at('two', null), at('helper', null, 'two')); assert.equal(wears('helper'), theme.lookOf(null).cloth); put(at('two', 30), at('helper', 30, 'two')); assert.deepEqual([wears('helper'), rug('two')], [theme.lookOf(30).cloth, theme.lookOf(30).rug]); assert.equal(room.cats.get('helper').coat, coat);
  ok(`the same project always gets the same one of ${LOOKS} looks, wherever it lies and whoever works in it; the lead stays ginger, and only a number leaves the server`);
}

// the line for a terminal, as the real script prints it: right with an office, and silent without one, whoever answers instead
async function line() {
  const { lineOf, isLine } = await import('../lib/facts.mjs'), n = (status, ago, more) => ({ kind: 'session', name: 'SECRET', status, waitingSince: ago === undefined ? null : NOW - ago * 1000, ...more }), of = (...nodes) => lineOf({ now: NOW, nodes });
  const cases = [[of(), 'all quiet'], [of(n('idle'), n('failed'), n('done')), 'all quiet'], [of(n('working'), n('working'), n('waiting', 250)), '2 working · 1 at door 4m'], [of(n('waiting', 47)), '1 at door 47s'], [of(n('waiting', 3725), n('waiting', 90)), '2 at door 1h02m'], [of(n('waiting', 2.5 * 86400)), '1 at door 2d'], [of(n('waiting')), '1 at door'], [of(n('working'), n('working', undefined, { kind: 'workflow' })), '1 working'], [of(n('waiting', 3600, { waitCut: true })), `1 at door since ${new Date(NOW - 36e5).toTimeString().slice(0, 5)}`], [of(n('waiting', 2 * 86400, { waitCut: true })), '1 at door']];
  for (const [is, want] of cases) { assert.equal(is, want); assert(isLine(is), is); } assert.equal(lineOf({ now: NOW, nodes: [n('waiting', 50)] }, 20e3), '1 at door 1m'); assert.deepEqual([lineOf(null), lineOf({ nodes: [] }), lineOf({ now: NOW, nodes: 'x' })], ['', '', '']);
  for (const bad of ['', ' ', 'hello', '2 working\n', '\u001b[31m2 working', '2 working · ', ' · 1 at door', '2 working · 1 at door 4m; rm', '1 at door Private']) assert.equal(isLine(bad), false, JSON.stringify(bad));
  const run = (port = 58475) => new Promise(yes => { const from = Date.now(), p = spawn(process.execPath, [path.join(root, 'line.mjs')], { env: { ...process.env, OFFICE_PORT: String(port) }, stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = ''; p.stdin.on('error', () => {}); p.stdin.write('{"made":"up"}'); p.stdout.setEncoding('utf8').on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; }); p.on('close', code => { p.stdin.destroy(); yes({ out, err, code, ms: Date.now() - from }); }); });
  const silent = r => { assert.deepEqual([r.out, r.err, r.code], ['', '', 0]); assert(r.ms < 3000, r.ms + ' ms'); };
  silent(await run());
  // something else on that port: one that never answers, one that sends orders to the terminal, one that never stops
  for (const say of [() => {}, (q, r) => r.end('\u001b]0;pwned\u0007 2 working'), (q, r) => { r.write('2 working'); setInterval(() => r.write(' and more'), 5).unref(); }, (q, r) => { r.writeHead(500); r.end('2 working'); }]) { const other = http.createServer(say); await new Promise(r => other.listen(58475, '127.0.0.1', r)); silent(await run()); other.closeAllConnections(); await new Promise(r => other.close(r)); }
  const { standin } = await import('./standin.mjs'), engine = await standin(58476, { nodes: () => [node('a', null, 'working'), node('b', 'a', 'working'), { ...node('c', null, 'waiting'), name: 'SECRET', waitingSince: Date.now() - 250e3 }] });
  const app = spawn(process.execPath, [path.join(root, 'server.mjs')], { env: { ...process.env, OFFICE_PORT: '58475', OFFICE_DASHBOARD: 'http://127.0.0.1:58476', OFFICE_START_ENGINE: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise(r => app.stdout.once('data', r)); const want = '2 working · 1 at door 4m\n';
    const got = await run(); assert.deepEqual([got.out, got.err, got.code], [want, '', 0]);
    const ask = headers => new Promise((yes, no) => { http.get({ host: '127.0.0.1', port: 58475, path: '/line', headers }, r => { let t = ''; r.setEncoding('utf8').on('data', d => { t += d; }).on('end', () => yes([r.statusCode, t])); }).on('error', no); });
    assert.deepEqual([(await ask({ 'sec-fetch-site': 'cross-site' }))[0], (await ask({ 'sec-fetch-site': 'same-site' }))[0], (await ask({ host: 'evil.example' }))[0]], [403, 403, 403]);
    // with a live page open the office knows already, and ten questions at once are one question to the engine
    await sleep(1100); let n = engine.asked.length; await Promise.all(Array.from({ length: 10 }, () => ask({}))); assert.equal(engine.asked.length - n, 1);
    const page = http.get({ host: '127.0.0.1', port: 58475, path: '/live', agent: false }, r => r.resume()); page.on('error', () => {}); await sleep(600); n = engine.asked.length; assert.equal((await run()).out, want); assert.equal(engine.asked.length, n); page.destroy();
    await engine.drop(); await sleep(1200); silent(await run()); assert.deepEqual(await ask({}), [204, '']);
  } finally { app.kill(); await engine.drop().catch(() => {}); await new Promise(r => (app.exitCode === null && app.signalCode === null ? app.once('exit', r) : r())); }
  ok('the line for a terminal: right with an office; nothing at all, no error and no waiting, without one, without an engine, or when another program answers');
}

// what is worth a sound, and that many events make one
async function sound() {
  const n = (id, status, more = {}) => ({ id, status, kind: 'session', was: null, waitingSince: status === 'waiting' ? 5 : null, ...more }), ear = new Ear();
  const hear = (...nodes) => ear.hear(nodes);
  assert.equal(hear(n('a', 'waiting'), n('b', 'working'), n('c', 'failed')), null);      // what was so before the page was opened
  assert.equal(hear(n('a', 'waiting'), n('b', 'working'), n('c', 'failed')), null);
  assert.equal(hear(n('a', 'waiting'), n('b', 'waiting', { waitingSince: 9 })), 'knock'); assert.equal(hear(n('a', 'working'), n('b', 'waiting', { waitingSince: 9 })), 'answered');
  assert.equal(hear(n('a', 'done'), n('b', 'failed')), 'failed'); assert.equal(hear(n('a', 'done')), null); assert.equal(hear(n('a', 'done'), n('b', 'failed')), null);      // gone and back again
  assert.equal(hear(n('a', 'done'), n('x', 'done'), n('y', 'failed')), null); assert.equal(hear(n('a', 'idle'), n('x', 'working')), null);      // old news, and nothing to say
  assert.equal(hear(n('p:1', 'waiting')), 'knock'); assert.equal(hear(n('real', 'waiting', { was: 'p:1' })), null); assert.equal(hear(n('real', 'waiting', { waitingSince: 77 })), 'knock');      // the same cat under its real id; then another wait
  assert.equal(hear(n('w', 'waiting', { kind: 'workflow' })), null);
  ear.forget(); assert.equal(hear(n('z', 'waiting')), null);
  // the whole sample run, a tenth of a second at a time: each sound belongs to a step of the run
  const by = { knock: 0, answered: 0, done: 0, failed: 0 }, e2 = new Ear(); for (let t = 0; t < LENGTH; t += 0.1) { const k = e2.hear(sampleState(t, 0).nodes); if (k) by[k]++; }
  assert.equal(by.knock, 4); assert.equal(by.failed, 1); assert.equal(by.answered, 4); assert(by.done >= 9);
  const all = ['knock', 'failed', 'done'], quiet = new Sound({ context: () => assert.fail('sound was made while it is off') }); all.forEach(k => quiet.tell(k)); assert.deepEqual([quiet.on, quiet.ctx, quiet.played], [false, null, []]);
  const node = () => new Proxy(() => {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : node()), set: () => true, apply: () => node() }), fake = { state: 'running', sampleRate: 100, currentTime: 0, destination: {}, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createBuffer: () => ({ getChannelData: () => [] }) };
  const s = new Sound({ context: () => fake }); s.set(true); await sleep(5); for (let i = 0; i < 40; i++) s.tell(['done', 'failed', 'knock'][i % 3]);
  assert.deepEqual(s.played, ['done']); await sleep(1700); assert.deepEqual(s.played, ['done', 'knock']);
  s.set(false); s.tell('knock'); await sleep(20); assert.equal(s.played.length, 2);
  ok('sound: off until switched on; a knock, an answer, an end and a failure are heard once each, old news never; 40 events at once make one sound and one more after it');
}

// the two sounds of the pantry: only with the switch on, the cat's only with the cat's voice, and never in the way of one of the four
async function toys() {
  let made = 0, cut = 0; const node = () => new Proxy(() => {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'disconnect' ? () => { cut++; } : node()), set: () => true, apply: () => node() });
  const fake = () => ({ state: 'running', sampleRate: 100, currentTime: 0, destination: {}, createGain: node, createOscillator: () => { made++; return node(); }, createBiquadFilter: node, createBufferSource: node, createBuffer: () => ({ getChannelData: () => [] }) }), what = s => [s.last, s.next, s.timer, [...s.played]], heard = f => { made = 0; const said = f(); assert.equal(said, made > 0, 'it says it sounded, or the reverse'); return said; };
  const off = new Sound({ context: () => assert.fail('a toy makes sound while it is off') }); assert.deepEqual([off.toy('drop'), off.toy('yum'), off.ctx], [false, false, null]);
  const s = new Sound({ context: fake }); s.set(true); await sleep(5); const was = what(s);
  assert.deepEqual([heard(() => s.toy('drop', 1e6)), heard(() => s.toy('yum', 1e6))], [true, false], 'the notes have no voice for a bite'); s.voice = 'cat'; assert.deepEqual([heard(() => s.toy('drop', 1e6)), heard(() => s.toy('yum', 1e6))], [true, true]);
  assert.deepEqual(what(s), was, 'a toy counts as a sound about a session');      // so it delays none and is remembered nowhere
  cut = 0; s.tell('knock', 1e6 + 1); assert.deepEqual([s.played, s.last, cut], [['knock'], 1e6 + 1, 1], 'a knock right after a toy waits for it, or lies on it');
  assert.equal(heard(() => s.toy('drop', 1e6 + 900)), false, 'a toy lies on a knock'); assert.equal(heard(() => s.toy('yum', 1e6 + 1300)), true); const last = s.last; s.tell('done', 1e6 + 1310); assert(s.timer !== null && s.next === 'done' && s.last === last); assert.equal(heard(() => s.toy('drop', 1e6 + 1400)), false, 'a toy just before a sound that is due');
  s.set(false); assert.equal(heard(() => s.toy('drop', 2e6)), false);
  ok('the two toy sounds: silent with Sound off, the bites only in the cat\'s voice; none lies on, delays or outlasts a sound about a session, which comes at once and cuts them off');
}

rules(); marks(); paper(); name(); release(); traces(); await sound(); await toys(); await door(); await facts(); await line(); await own(); card(); list(); alone(); names(); pantry(); sample(); await (await import('./check-walks.mjs')).walks(ok); await server(); await connectChecks(); await (await import('./check-page.mjs')).pageChecks(ok);
console.log('all checks passed');
