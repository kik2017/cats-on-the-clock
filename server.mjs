// The office's own small server. No packages. It serves the page, passes the engine's state on to it, and hands on one
// press of Connect or Disconnect. Its only tie to the engine, a session dashboard, is HTTP (lib/engine.mjs). Settings: settings.json.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readSettings } from './lib/settings.mjs';
import { createEngine, TOOLS, ACTIONS } from './lib/engine.mjs';
import { figuresOf, lineOf } from './lib/facts.mjs';
import { looks } from './lib/look.mjs';

const HOST = '127.0.0.1';
const here = path.dirname(fileURLToPath(import.meta.url));
const settings = readSettings(path.join(here, 'settings.json'));
const PORT = settings.port, DASHBOARD = settings.engine, HOME = `http://${HOST}:${PORT}`, START = HOME + (process.env.OFFICE_TRIAL === '1' ? '/?sample' : '');
const OPEN = process.argv.includes('--open') && process.env.OFFICE_OPEN !== '0';       // open the page in the browser, as the launchers ask
const TRIAL = process.env.OFFICE_TRIAL === '1';      // bin/try.mjs: the sample run and nothing else. No engine is asked, and nothing can be connected
const MIN_GAP = 500;       // ms between two states sent to a page
const SILENCE = 32000;     // the engine pings every 15 s; two of them missed means it is lost
const LINGER = 5000;       // keep the engine connection this long after the last page has gone
const MAX_BODY = 1024;     // the press is one short word
const MAX_NODES = 2000;    // more sessions than any computer runs. What answers at the engine's address may be anything
const MAX_BLOCK = 8e6;     // letters in one message of the engine; one with 230 sessions in it has 0.2 million
const MAX_PAGES = 50, MAX_CONNECTIONS = 200;

const engine = createEngine({
  address: DASHBOARD, mayStart: settings.startEngine, mistake: settings.mistake, folder: path.join(here, 'vendor', 'engine'),
  dataDir: path.join(process.env.OFFICE_DATA ? path.resolve(process.env.OFFICE_DATA) : path.join(here, 'data'), 'engine'),
});
let ready = false;         // the engine has been looked for, and started if that was needed

// ---- what the page may know -------------------------------------------------------------------------------
// A list of what is let through, not of what is held back: tool detail, folders, session ids and the reason
// text never leave this function. Ids become short codes that mean nothing outside this page.
const code = id => (id ? createHash('sha1').update(String(id)).digest('base64url').slice(0, 12) : null);
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const KINDS = ['session', 'subagent', 'teammate', 'workflow'];
const APPS = ['claude', 'codex'];       // the tools the office has a mark for; anything else is passed on as nothing
const STATES = ['working', 'waiting', 'idle', 'done', 'failed'];

// Names come from elsewhere. Letters of any alphabet stay, and the joiners that emoji and some scripts need; control characters
// and those that turn the reading direction, with which a name could pose as another, do not.
const plain = (v, max) => String(v ?? '').slice(0, 1000).replace(/\s+/g, ' ').replace(/[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '').slice(0, max).replace(/[\ud800-\udbff]$/, '');      // no half emoji at the cut

export function cleanNode(n) {
  if (!n || typeof n.id !== 'string' || !STATES.includes(n.status)) return null;
  return {
    id: code(n.id),
    parent: code(n.parent),
    // a started session is first known by a placeholder "p:<appId>"; this lets the page keep the same cat
    was: n.appId && !n.id.startsWith('p:') ? code('p:' + n.appId) : null,
    kind: KINDS.includes(n.kind) ? n.kind : 'session',
    app: APPS.includes(n.app) ? n.app : null,
    name: plain(n.name, 80),
    status: n.status,
    tool: n.tool?.name ? plain(n.tool.name, 48) || null : null,   // the name only
    startedAt: num(n.startedAt),
    endedAt: num(n.endedAt),
    lastEventAt: num(n.lastEventAt),
    waitingSince: num(n.waitingSince),
    waitCut: n.waitCut === true,
    tokens: Number.isFinite(n.tokens?.total) && n.tokens.total >= 0 ? Math.round(n.tokens.total) : null,      // the total, nothing of what it is made of
  };
}
const lookFor = looks();
function cleanState(s) {
  const raw = Array.isArray(s.nodes) ? s.nodes : [], look = lookFor(raw);
  let nodes = raw.map(n => { const c = cleanNode(n); if (c) c.look = look.get(n.id) ?? null; return c; }).filter(Boolean);
  if (nodes.length > MAX_NODES) nodes = [...['waiting', 'working'].flatMap(is => nodes.filter(n => n.status === is)), ...nodes.filter(n => n.status !== 'waiting' && n.status !== 'working')].slice(0, MAX_NODES);
  return { now: num(s.now) ?? Date.now(), nodes };
}

// ---- the one connection to the engine ------------------------------------------------------------------
const pages = new Set();
let up = null, connected = false, lastState = null, lostAt = null;
let retry = null, retryIn = 2000, silence = null, linger = null, pending = null, sentAt = 0;
let gotAt = 0, heardAt = 0;      // when the last state came, and when anything at all did

// The engine sends a state only when something has changed, so the one kept here may be old. Its clock is put forward by
// its age before it goes out, or every wait would seem shorter than it is. at: the last moment it was known to be true.
const aged = (at = Date.now()) => frame('state', { ...lastState, now: lastState.now + Math.max(0, at - gotAt) });

const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
const toPages = text => { for (const res of pages) if (res.writableLength < 4e6) res.write(text); };

function sendState() {
  if (pending || !lastState) return;
  pending = setTimeout(() => { pending = null; sentAt = Date.now(); if (lastState) toPages(aged()); },
    Math.max(0, sentAt + MIN_GAP - Date.now()));
}

function heard() {
  clearTimeout(silence); heardAt = Date.now();
  silence = setTimeout(() => up?.destroy(new Error('silent')), SILENCE);
  if (connected) return;
  connected = true; lostAt = null; retryIn = 2000;
  toPages(frame('link', { up: true }));
}

function connect() {
  clearTimeout(retry); retry = null;
  if (up || !pages.size || !ready || TRIAL) return;
  const req = up = http.get(DASHBOARD + '/api/stream', { headers: { accept: 'text/event-stream' } });
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(silence);
    up = null;
    if (pages.size && (connected || !lostAt)) { lostAt = connected && Date.now() - heardAt > SILENCE - 1000 ? heardAt : Date.now(); connected = false; toPages(frame('link', { up: false, lostAt })); }
    if (pages.size) { retry = setTimeout(connect, retryIn); retryIn = Math.min(retryIn * 1.5, 10000); }
  };
  req.setTimeout(SILENCE, () => req.destroy(new Error('silent')));
  req.on('error', end);
  req.on('close', end);
  req.on('response', res => {
    if (res.statusCode !== 200) { res.resume(); req.destroy(); return; }
    res.setEncoding('utf8');
    let buf = '';
    res.on('data', chunk => {
      buf += chunk;
      if (buf.length > MAX_BLOCK) return req.destroy();
      let at;
      while ((at = buf.search(/\r?\n\r?\n/)) >= 0) {
        const block = buf.slice(0, at);
        buf = buf.slice(at).replace(/^\r?\n\r?\n/, '');
        let event = 'message', data = '';
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          else if (line.startsWith('data:')) data += line.slice(5).trim();
        }
        heard();
        if (event === 'state') { try { lastState = cleanState(JSON.parse(data)); gotAt = Date.now(); sendState(); } catch { /* a broken block is skipped */ } }
      }
    });
    res.on('end', end);
    res.on('error', end);
  });
}

function live(req, res) {
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin' });
  res.write('retry: 2000\n\n');
  clearTimeout(linger);
  pages.add(res);
  if (up && connected) { res.write(frame('link', { up: true })); if (lastState) res.write(aged()); }
  else if (lostAt) {
    // the last picture is still shown, marked as disconnected
    if (lastState) res.write(aged(lostAt));
    res.write(frame('link', { up: false, lostAt }));
  }
  if (!up) { retryIn = 2000; connect(); }
  const ping = setInterval(() => res.write(frame('ping', {})), 15000);
  res.on('close', () => {
    clearInterval(ping);
    pages.delete(res);
    if (!pages.size) linger = setTimeout(() => { clearTimeout(retry); clearTimeout(pending); retry = pending = null; connected = false; lostAt = null; lastState = null; up?.destroy(); }, LINGER);
  });
}

// ---- the Connect panel ------------------------------------------------------------------------------------
// A press on Connect or Disconnect makes the engine change a settings file, so only this office's own page may send it. The token is
// made at every start, kept in memory, and given out only by GET /connect, which a page elsewhere cannot read.
const TOKEN = randomBytes(32).toString('hex');
const HOSTS = [`${HOST}:${PORT}`, `localhost:${PORT}`];
const digest = text => createHash('sha256').update(String(text)).digest();

function mayPress({ headers: h }) {
  return HOSTS.includes(h.host) && HOSTS.some(host => h.origin === 'http://' + host)
    && ['same-origin', undefined].includes(h['sec-fetch-site'])
    && typeof h['x-office-token'] === 'string' && timingSafeEqual(digest(h['x-office-token']), digest(TOKEN))
    && /^application\/json\s*(;|$)/i.test(h['content-type'] ?? '') && !(Number(h['content-length']) > MAX_BODY);
}
function answer(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin' });
  res.end(JSON.stringify(value));
}
const shortBody = req => new Promise(yes => {
  let text = '', size = 0;
  req.on('data', d => { size += d.length; if (size <= MAX_BODY) text += d; });
  req.on('end', () => yes(size <= MAX_BODY ? text : null)); req.on('error', () => yes(null)); req.on('close', () => yes(null));
});

let pressing = false;      // one at a time
async function connectRoute(req, res, url) {
  if (TRIAL) { req.resume(); return req.method === 'GET' && url === '/connect' ? answer(res, 200, { office: true, trial: true, pages: pages.size }) : answer(res, 403, { ok: false, error: 'refused' }); }
  if (req.method === 'POST') {
    if (url !== '/connect') return answer(res, 405, { ok: false });
    if (!mayPress(req)) { req.resume(); return answer(res, 403, { ok: false, error: 'refused' }); }
    let tool, action; try { ({ tool, action } = JSON.parse(await shortBody(req))); } catch { /* answered below */ }
    if (typeof tool !== 'string' || !TOOLS.includes(tool)) return answer(res, 400, { ok: false, error: 'unknown tool' });
    if (typeof action !== 'string' || !ACTIONS.includes(action)) return answer(res, 400, { ok: false, error: 'unknown action' });
    if (pressing) return answer(res, 409, { ok: false, error: 'Another change is being made. Try again in a moment.' });
    pressing = true;
    try { return answer(res, 200, await engine.change(tool, action)); } finally { pressing = false; }
  }
  if (url === '/connect') return answer(res, 200, { office: true, pages: pages.size, token: TOKEN, ...await engine.status() });
  const asked = new URLSearchParams(req.url.split('?')[1]), tool = asked.get('tool'), action = asked.get('action');
  if (!TOOLS.includes(tool)) return answer(res, 400, { ok: false, error: 'unknown tool' });
  if (!ACTIONS.includes(action)) return answer(res, 400, { ok: false, error: 'unknown action' });
  return answer(res, 200, await engine.preview(tool, action));
}

// ---- figures ----------------------------------------------------------------------------------------------
// For the card that can be shared: numbers and times only. Asked for when that paper opens, never by itself.
async function figures(res) {
  const [state, stats, { version, tools }] = await Promise.all([engine.read('/api/state'), engine.read('/api/stats'), engine.status()]);
  return answer(res, 200, figuresOf(state, stats, { version, codex: !!tools && tools.codex.connected !== 'no' }));
}

// The line for a terminal. With a live page open the last state is here already; else the engine is asked once, and its answer
// serves every terminal that asks within a second. No engine: no line.
let once = null;
async function line(res) {
  let text = '';
  if (up && connected && lastState) text = lineOf(lastState, Date.now() - gotAt);
  else {
    if (!once || Date.now() - once.at > 1000) once = { at: Date.now(), state: engine.read('/api/state', 250) };
    const { at, state } = once, got = await state; text = lineOf(got, got ? Date.now() - at : 0);
  }
  res.writeHead(text ? 200 : 204, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin' }); res.end(text);
}

// ---- files ------------------------------------------------------------------------------------------------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const files = new Map();
for (const [dir, prefix] of [['public', '/'], ['vendor/three', '/vendor/three/']]) {       // not the engine's pages
  for (const f of fs.readdirSync(path.join(here, dir), { recursive: true, withFileTypes: true })) {
    const full = path.join(f.parentPath, f.name);
    if (f.isFile() && TYPES[path.extname(f.name)]) files.set(prefix + path.relative(path.join(here, dir), full).replaceAll('\\', '/'), full);
  }
}
files.set('/', path.join(here, 'public', 'index.html'));
// the page has one inline block, the import map; only that exact text may run inline
const inline = fs.readFileSync(files.get('/'), 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1] ?? '';
const CSP = `default-src 'none'; script-src 'self' 'sha256-${createHash('sha256').update(inline).digest('base64')}'; ` +
  "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const server = http.createServer((req, res) => {
  const no = status => { res.writeHead(status, { 'content-type': 'text/plain', connection: 'close' }); res.end(); };      // a refusal does not keep one of the places
  if (!HOSTS.includes(req.headers.host)) return no(403);
  const url = req.url.split('?')[0];
  // what is not a file is for this page alone. A page elsewhere could not read the answer; it does not get one either
  if (['/connect', '/connect/preview', '/live', '/sign', '/figures'].includes(url) && !['same-origin', undefined].includes(req.headers['sec-fetch-site'])) return no(403);
  if (['/connect', '/connect/preview'].includes(url) && ['GET', 'POST'].includes(req.method)) {
    return void connectRoute(req, res, url).catch(() => answer(res, 200, { ok: false, error: 'The engine did not answer.' }));
  }
  if (req.method !== 'GET') return no(405);
  if (url === '/live') return pages.size >= MAX_PAGES ? no(503) : live(req, res);
  if (url === '/sign') return answer(res, 200, { sign: settings.sign });
  if (TRIAL && ['/line', '/figures'].includes(url)) return no(404);
  if (url === '/line') return ['same-origin', 'none', undefined].includes(req.headers['sec-fetch-site']) ? void line(res).catch(() => res.end()) : no(403);      // none: typed into the address bar
  if (url === '/figures') return void figures(res).catch(() => answer(res, 200, {}));
  const file = files.get(url);
  if (!file) return no(404);
  fs.readFile(file, (err, body) => {
    if (err) return no(404);
    if (TRIAL && url === '/') body = String(body).replace('<html lang="en">', '<html lang="en" data-trial>');
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] + '; charset=utf-8',
      'cache-control': url.startsWith('/vendor/') ? 'max-age=86400' : 'no-store',
      'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    });
    res.end(body);
  });
});

server.maxConnections = MAX_CONNECTIONS;

// ---- start and stop ---------------------------------------------------------------------------------------
function openPage() {
  const HOME = START;
  const [program, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', HOME]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [HOME]];
  const p = spawn(program, args, { stdio: 'ignore', detached: true });
  p.on('error', () => console.log(`Open ${HOME} in your browser.`)); p.unref();
}
server.on('error', async e => {
  if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1); }
  // started twice: show the one that runs
  const there = await fetch(HOME + '/connect', { signal: AbortSignal.timeout(5000) }).then(r => r.json()).catch(() => null);
  if (!there?.office) {
    const file = path.join(here, 'settings.json'), other = PORT === 58480 ? 58490 : 58480;
    console.error(`Port ${PORT} is used by another program, so the office needs another five-digit number.\n` + (fs.existsSync(file)
      ? `Open ${file}\nand change its port, for example to "port": ${other}. Then start the office again.`
      : `Make a text file ${file}\nwith this in it:\n{ "port": ${other} }\nThen start the office again.`)); process.exit(1);
  }
  console.log(`The office is already open at ${HOME}`);
  // not a second tab beside a live one; the window then stays, to say where the first one is
  if (there.pages) console.log('A browser tab already shows it.'); else if (OPEN) openPage();
  setTimeout(() => process.exit(OPEN && !there.pages ? 0 : 1), 300);
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0));
process.on('exit', () => engine.stop());

for (const note of settings.notes) console.log(note);
server.listen(PORT, HOST, async () => {
  if (TRIAL) { console.log(`cats on the clock, the sample run: ${START}\nNothing here is real, and nothing of yours is read. Ctrl+C ends it.`); if (OPEN) openPage(); return; }
  await engine.start().catch(e => console.error(e.message));       // only once the port is ours
  ready = true; connect();
  console.log(`cats on the clock: ${HOME}   (sample run: ${HOME}/?sample)   pid ${process.pid}`);
  if (process.argv.includes('--open')) console.log('Keep this window open. Closing it closes the office.');
  if (OPEN) openPage();
});
