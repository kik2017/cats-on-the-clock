// Checks of the settings, the engine and the Connect press. A stand-in plays the engine; then the real copy in
// vendor/ is started once, on a port of its own, with every folder it could write to moved into a temporary one.
// Nothing here ever talks to the usual port 58431, and the real settings files are compared before and after.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile, execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readSettings, DEFAULTS, SIGN_MAX } from '../lib/settings.mjs';
import { tryout } from './check-try.mjs';
import { standin } from './standin.mjs';
import { seal, wanted } from './engine-seal.mjs';
import { contents, inGit, pack, FOLDER, HOST, TAR } from './package.mjs';
import { bare, launch } from './try-package.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = text => console.log('ok  ' + text);
const OFFICE = 58475, ENGINE = 58477;      // never 58431

const own = [path.join(os.homedir(), '.claude', 'settings.json'), path.join(os.homedir(), '.codex', 'hooks.json')];
const prints = () => own.map(f => { try { return createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch { return 'none'; } }).join(' ');
const neighbours = () => own.map(f => { try { return fs.readdirSync(path.dirname(f)).filter(n => /^(settings|hooks)\.json/.test(n)).sort().join(); } catch { return ''; } }).join('|');

async function office(env, folder = root, args = []) {
  const e = { ...process.env, OFFICE_PORT: String(OFFICE), OFFICE_DASHBOARD: `http://127.0.0.1:${ENGINE}`, OFFICE_START_ENGINE: '0', ...env };
  assert(!e.OFFICE_DASHBOARD.includes(':58431'));
  const app = spawn(process.execPath, [path.join(folder, 'server.mjs'), ...args], { env: e });
  let text = ''; app.stdout.on('data', d => { text += d; }); app.stderr.on('data', d => { text += d; });
  for (let i = 0; i < 400 && !text.includes('cats on the clock: ') && app.exitCode === null; i++) await sleep(50);
  return Object.assign(app, { said: () => text, over: () => new Promise(r => { if (app.exitCode !== null || app.signalCode) r(); else app.on('exit', r); app.kill(); }) });
}
// everything the page is told: there it is "the engine", and only a path may hold the other name
// Not in a path either, as the office's own engine lies in vendor/engine. Only an engine somebody else installed
// may lie in a folder with that name: the path is then shown as it is (foreign).
let foreign = false;
const WORD = { test: said => (foreign ? /(?<![\w\/\\.-])dashboard(?![\w\/\\-])/i : /dashboard/i).test(said) }, strings = v => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const ask = (url, { method = 'GET', headers = {}, body, port = OFFICE } = {}) => new Promise((yes, no) => {
  const q = http.request({ host: '127.0.0.1', port, path: url, method, headers, agent: false }, r => { let t = ''; r.setEncoding('utf8'); r.on('data', d => { t += d; }); r.on('end', () => { let json = null; try { json = JSON.parse(t); } catch { /* not JSON */ } if (port === OFFICE && json) for (const said of strings(json)) assert(!WORD.test(said), `the page would read: ${said}`); yes({ code: r.statusCode, text: t, json, headers: r.headers }); }); });
  q.on('error', no); q.end(body);
});
const free = port => new Promise(yes => { const q = http.get({ host: '127.0.0.1', port, agent: false }, r => { r.resume(); yes(false); }); q.on('error', e => yes(e.code === 'ECONNREFUSED')); });
const gone = async port => { for (let i = 0; i < 100; i++) { if (await free(port)) return true; await sleep(50); } return false; };

function settings(tmp) {
  const f = path.join(tmp, 'settings.json'), put = v => fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v)), read = (env = {}) => readSettings(f, env);
  assert.deepEqual(read(), { ...DEFAULTS, mistake: false, notes: [] });
  put({ port: 50001, engine: 'http://127.0.0.1:50002', startEngine: false }); assert.deepEqual(read(), { port: 50001, engine: 'http://127.0.0.1:50002', startEngine: false, sign: null, mistake: false, notes: [] });
  assert.deepEqual(read({ OFFICE_PORT: '50003', OFFICE_DASHBOARD: 'http://127.0.0.1:50004/x', OFFICE_START_ENGINE: '1' }), { port: 50003, engine: 'http://127.0.0.1:50004', startEngine: true, sign: null, mistake: false, notes: [] });
  ok('settings: defaults without a file, the file, and environment variables on top');
  for (const bad of ['{ "startEngine": true', '[]', 'null', { startEngine: 'false' }, { startEngine: 1 }, { startEngine: null }, { engine: 'http://example.com:58431' }, { engine: 5 }]) { put(bad); assert.deepEqual([read().startEngine, read().mistake, read({ OFFICE_START_ENGINE: '1' }).mistake], [false, true, false], JSON.stringify(bad)); assert(read().notes.length, JSON.stringify(bad)); }
  put({}); assert.equal(read({ OFFICE_START_ENGINE: 'yes' }).startEngine, false);
  assert.equal(read({ OFFICE_DASHBOARD: 'http://example.com:58431' }).engine, DEFAULTS.engine); assert.equal(read({ OFFICE_PORT: '80' }).port, DEFAULTS.port);
  for (const good of ['ÅSA’S TEAM', 'Büro 7: cats & co.', '猫の部屋', 'x'.repeat(SIGN_MAX)]) { put({ sign: good }); assert.deepEqual([read().sign, read().notes, read().startEngine], [good, [], true]); }
  put({ sign: '  two   words ' }); assert.equal(read().sign, 'two words');
  put({ sign: 'ONE' }); assert.equal(read({ OFFICE_SIGN: 'TWO' }).sign, 'TWO'); assert.equal(read({ OFFICE_SIGN: '<i>' }).sign, 'ONE');
  for (const bad of ['<b>hi</b>', '&lt;script&gt;', '" onload="x', 'x'.repeat(SIGN_MAX + 1), 'two\nlines', 'a\u202eb', 'a\u0000b', '`${1}`', '{}', '', '   ', 7, true, ['a'], { a: 1 }]) { put({ sign: bad }); const r = read(); assert.strictEqual(r.sign, null, JSON.stringify(bad)); assert.equal(r.notes.length, 1); assert(!r.notes[0].includes('hi<')); }
  ok(`the sign: up to ${SIGN_MAX} plain letters of any alphabet; markup, more lines and anything else leave the wall as it is, and are said out loud`);
  ok('settings that cannot be understood never allow a start, never leave this computer, and are said out loud');
}

async function press() {
  const fake = await standin(ENGINE), app = await office({ OFFICE_START_ENGINE: '0' });
  try {
    const page = await ask('/connect'), token = page.json.token, posts = () => fake.asked.filter(a => a.startsWith('POST')).length;
    assert.equal(page.json.state, 'up'); assert(token.length === 64); assert(!page.text.includes('made-up-token')); assert(!page.text.includes('Users')); assert(!Object.keys(page.headers).some(h => h.startsWith('access-control')));
    ok('the page learns what is connected, but no folder and not the engine\'s token');
    const good = { host: `127.0.0.1:${OFFICE}`, origin: `http://127.0.0.1:${OFFICE}`, 'x-office-token': token, 'content-type': 'application/json' }, body = '{"tool":"claude","action":"install"}', off = '{"tool":"claude","action":"remove"}';
    const without = k => { const h = { ...good }; delete h[k]; return h; };
    const refused = {
      'another Host': { ...good, host: 'evil.example' }, 'a Host with another port': { ...good, host: '127.0.0.1:58431' },
      'no Origin': without('origin'), 'another Origin': { ...good, origin: 'http://evil.example' }, 'Origin null': { ...good, origin: 'null' }, 'an Origin on another port': { ...good, origin: 'http://127.0.0.1:58431' },
      'https Origin': { ...good, origin: `https://127.0.0.1:${OFFICE}` }, 'an Origin that only begins alike': { ...good, origin: good.origin + '.evil.example' },
      'no token': without('x-office-token'), 'an empty token': { ...good, 'x-office-token': '' }, 'a wrong token': { ...good, 'x-office-token': 'f'.repeat(64) }, 'half a token': { ...good, 'x-office-token': token.slice(0, 32) }, 'the dashboard\'s token': { ...good, 'x-office-token': 'made-up-token' },
      'a form\'s content type': { ...good, 'content-type': 'text/plain' }, 'no content type': without('content-type'), 'a cross-site request': { ...good, 'sec-fetch-site': 'cross-site' }, 'a large body': { ...good, 'content-length': '5000' },
    };
    for (const [what, headers] of Object.entries(refused)) assert.equal((await ask('/connect', { method: 'POST', headers, body: what === 'a large body' ? body.padEnd(5000) : body })).code, 403, what);
    assert.equal(posts(), 0); ok(`refuses the press with ${Object.keys(refused).length} wrong kinds of Host, Origin, token, type or size, and passes none of them on`);
    for (const b of ['{"tool":"gemini","action":"install"}', '{"tool":["claude"],"action":"install"}', '{"tool":"constructor","action":"install"}', '{}', 'null', 'x', '', '{"action":"remove"}',
      '{"tool":"claude"}', '{"tool":"claude","action":"show"}', '{"tool":"claude","action":"Remove"}', '{"tool":"claude","action":["remove"]}', '{"tool":"claude","action":"constructor"}', '{"tool":"claude","action":null}', '{"tool":"claude","action":true}']) assert.equal((await ask('/connect', { method: 'POST', headers: good, body: b })).code, 400, b);
    assert.equal((await ask('/connect', { method: 'POST', headers: { ...good, 'transfer-encoding': 'chunked' }, body: body.padEnd(3000) })).code, 400);
    // the same in many small pieces, of which the first is a good press by itself
    assert.equal(await new Promise((yes, no) => { const q = http.request({ host: '127.0.0.1', port: OFFICE, path: '/connect', method: 'POST', headers: good }, r => { r.resume(); yes(r.statusCode); }); q.on('error', no); q.write(body); let n = 0; const more = () => { if (n++ < 60) { q.write(' '.repeat(50)); setTimeout(more, 2); } else q.end(); }; more(); }), 400);
    for (const [m, u] of [['POST', '/connect/preview'], ['PUT', '/connect'], ['DELETE', '/connect'], ['OPTIONS', '/connect'], ['POST', '/live'], ['POST', '/']]) assert.equal((await ask(u, { method: m, headers: good, body })).code, 405, m + u);
    for (const u of ['tool=nothing&action=install', 'tool=claude', 'tool=claude&action=show', 'tool=claude&action=']) assert.equal((await ask('/connect/preview?' + u)).code, 400, u);
    assert.equal(posts(), 0); ok('takes only the two tool names and the two actions, and only on its one route');

    const shown = (await ask('/connect/preview?tool=claude&action=install')).json; assert(shown.ok && shown.action === 'install' && shown.exists && shown.text.includes('hooks.SessionStart') && shown.file.endsWith('settings.json')); assert.equal(posts(), 0);
    ok('shows what will be added and to which file before anything is changed');
    fake.at.refuse = 'The dashboard says: this file is not valid JSON'; assert.deepEqual((await ask('/connect', { method: 'POST', headers: good, body })).json, { ok: false, error: 'The engine says: this file is not valid JSON' }); fake.at.refuse = null; fake.presses.length = 0;
    ok('passes on the reason when the engine cannot make the change');
    const done = (await ask('/connect', { method: 'POST', headers: { ...good, 'sec-fetch-site': 'same-origin' }, body })).json;
    assert(done.ok && done.backup.includes('.bak-')); assert.deepEqual(fake.presses, [['/api/setup/hooks', { tool: 'claude', action: 'install' }]]);
    assert((await ask('/connect', { method: 'POST', headers: good, body })).json.already); assert.equal(fake.presses.length, 1);
    ok('one press on Connect sends one install; a second press sends nothing');
    assert((await ask('/connect', { method: 'POST', headers: { ...good, host: `localhost:${OFFICE}`, origin: `http://localhost:${OFFICE}` }, body: '{"tool":"codex","action":"install"}' })).json.ok);
    assert.deepEqual(fake.presses.slice(1), [['/api/setup/config', { codex: true }], ['/api/setup/hooks', { tool: 'codex', action: 'install' }]]);
    const after = (await ask('/connect')).json.tools; assert.equal(after.claude.connected, 'yes'); assert.equal(after.codex.connected, 'yes');
    ok('for Codex: reading on, then the approval alerts');
    // an engine somebody else installed: the name of its folder is the truth about the file, so it is shown, and only there
    foreign = true; fake.at.folder = 'C:/tools/cc-dashboard'; const away = (await ask('/connect/preview?tool=claude&action=remove')).json.text; assert(away.includes('C:/tools/cc-dashboard/hook-forward.mjs')); foreign = false; fake.at.folder = null;
    ok('the old name is in nothing the page is told, previews and paths included; only the path of an engine from elsewhere is shown as it is');
    // and out again
    fake.presses.length = 0; const sent = posts(), out = (await ask('/connect/preview?tool=claude&action=remove')).json, press = b => ask('/connect', { method: 'POST', headers: good, body: b }).then(r => r.json);
    assert(out.ok && out.action === 'remove' && out.exists && out.file.endsWith('settings.json')); assert.match(out.text, /^Taken out of "hooks\.SessionStart":/); assert.match(out.text, /each of these 15 events/); assert(!/Added|new key|Interrupt/.test(out.text)); assert.equal(posts(), sent);
    fake.at.claude.missing = ['Stop']; fake.at.claude.interrupt = 'on'; const fewer = (await ask('/connect/preview?tool=claude&action=remove')).json.text; assert.match(fewer, /each of these 15 events/); assert(!/ Stop,/.test(fewer) && fewer.includes('Interrupt')); fake.at.claude.missing = []; delete fake.at.claude.interrupt;
    // connected when Interrupt was not known yet; the engine would add it today, but it is not in the file
    fake.at.text = t => t.replace('15 events', '16 events').replace('TeammateIdle', 'TeammateIdle, Interrupt'); fake.at.claude.interrupt = 'too old'; const without16 = (await ask('/connect/preview?tool=claude&action=remove')).json.text; assert.match(without16, /each of these 15 events/); assert(!without16.includes('Interrupt'), 'Interrupt is shown but not there');
    fake.at.claude.interrupt = 'on'; assert.match((await ask('/connect/preview?tool=claude&action=remove')).json.text, /each of these 16 events[^]*Interrupt/); fake.at.text = null; delete fake.at.claude.interrupt;
    { fake.at.text = () => 'Added to each of these 3 events (one extra entry each):\n' + ' '.repeat(19900) + '!'; const from = Date.now(); assert((await ask('/connect/preview?tool=claude&action=remove')).json.ok); assert(Date.now() - from < 250, `a strange preview holds the office for ${Date.now() - from} ms`); fake.at.text = null; }
    assert(!/Nothing else in the file changes/.test((await ask('/connect/preview?tool=claude&action=install')).json.text));
    ok('shows what Disconnect will take out, and of which file, before anything is changed; Interrupt only when it is there');
    const gone = await press(off); assert(gone.ok && gone.backup.includes('.bak-') && gone.note); assert.deepEqual(fake.presses, [['/api/setup/hooks', { tool: 'claude', action: 'remove' }]]); assert((await press(off)).already); assert.equal(fake.presses.length, 1);
    assert.equal((await ask('/connect')).json.tools.claude.connected, 'no'); assert.equal((await ask('/connect/preview?tool=claude&action=remove')).json.ok, false); ok('one press on Disconnect sends one removal; a second press sends nothing');
    fake.presses.length = 0; fake.at.refuse = 'locked'; assert.equal((await press('{"tool":"codex","action":"remove"}')).ok, false); assert.equal(fake.at.codex.reading, true); assert.equal(fake.presses.length, 1); fake.at.refuse = null; fake.presses.length = 0;
    assert((await press('{"tool":"codex","action":"remove"}')).ok); assert.deepEqual(fake.presses, [['/api/setup/hooks', { tool: 'codex', action: 'remove' }], ['/api/setup/config', { codex: false }]]);
    fake.at.codex.reading = true; fake.presses.length = 0; const reads = (await ask('/connect/preview?tool=codex&action=remove')).json; assert(reads.ok && reads.file === null); assert((await press('{"tool":"codex","action":"remove"}')).ok); assert.deepEqual(fake.presses, [['/api/setup/config', { codex: false }]]);
    ok('for Codex: the file first, and only when that worked the reading; no file is touched when there is nothing in it');
    fake.at.claude.hooks = 'missing'; fake.at.claude.found = false; fake.presses.length = 0;
    assert.equal((await ask('/connect', { method: 'POST', headers: good, body })).json.ok, false); assert.equal(fake.presses.length, 0); ok('nothing is sent for a tool that is not on this computer');
    for (const [version, state] of [['0.2.0', 'old'], ['0.3.1', 'up'], ['0.10.0', 'up'], ['1.0.0', 'up'], [null, 'old'], ['0.3.0\u001b]0;gotcha\u0007', 'old'], ['0.3.0' + 'x'.repeat(3000), 'old'], ['1.2.3\n', 'old']]) { fake.at.version = version; const r = (await ask('/connect')).json; assert.equal(r.state, state, JSON.stringify(version).slice(0, 60)); assert(!r.version || /^[\d.]+$/.test(r.version), 'a version that is none is passed on'); }
    fake.at.version = '0.2.9'; fake.at.claude.found = true; assert.equal((await ask('/connect', { method: 'POST', headers: good, body })).json.ok, false); assert.equal(fake.presses.length, 0);
    await fake.drop(); assert.equal((await ask('/connect')).json.state, 'missing'); assert.equal((await ask('/connect', { method: 'POST', headers: good, body })).json.ok, false);
    ok('knows an engine that is too old, or not there, and then sends nothing');
    const other = http.createServer((q, r) => { r.writeHead(404); r.end('hello'); }); await new Promise(r => other.listen(ENGINE, '127.0.0.1', r));
    assert.equal((await ask('/connect')).json.state, 'other'); await new Promise(r => { other.close(r); other.closeAllConnections(); }); ok('knows another program on the engine\'s port');
  } finally { await app.over(); await fake.drop().catch(() => {}); }
}

async function engine(tmp) {
  assert.deepEqual(seal(), { files: wanted().files, sha256: wanted().sha256 }); ok(`the engine in vendor/ is version ${wanted().version} as released (${wanted().files} files)`);
  assert(await free(ENGINE));
  // the real program may run from here on: every place it reads or writes is in the temporary folder
  const home = path.join(tmp, 'home'), claude = path.join(home, '.claude'), codex = path.join(home, '.codex'), before = '{\n  "model": "made-up",\n  "hooks": { "Stop": [ { "hooks": [ { "type": "command", "command": "echo hi" } ] } ] }\n}\n';
  fs.mkdirSync(claude, { recursive: true }); fs.mkdirSync(codex, { recursive: true }); fs.writeFileSync(path.join(claude, 'settings.json'), before);
  const safe = { HOME: home, USERPROFILE: home, OFFICE_DATA: path.join(tmp, 'data'), CCDASH_DATA: path.join(tmp, 'data'), CLAUDE_CONFIG_DIR: claude, CODEX_HOME: codex, CCDASH_SETTINGS: path.join(claude, 'settings.json'), CCDASH_CODEX_HOOKS: path.join(codex, 'hooks.json'), CCDASH_NO_APPFILES: '1', CCDASH_CODEX: '0', CCDASH_PORT: String(ENGINE) };
  let app = await office({ ...safe, OFFICE_START_ENGINE: '0' });
  assert.match(app.said(), /settings say not to start one/); assert(await free(ENGINE)); assert.equal((await ask('/connect')).json.state, 'missing'); await app.over();
  ok('starts no engine when the settings say so');

  app = await office({ ...safe, OFFICE_START_ENGINE: '1' });
  let s = (await ask('/connect')).json; assert.equal(s.state, 'up', app.said()); assert.equal(s.own, true); assert.equal(s.version, wanted().version); assert.equal(s.tools.claude.connected, 'no');
  assert(fs.existsSync(path.join(tmp, 'data', 'engine', 'events.jsonl'))); assert(!fs.existsSync(path.join(root, 'vendor', 'engine', 'data')));
  ok('starts the engine it carries when nothing answers; its log goes to the office\'s data folder');
  const headers = { origin: `http://127.0.0.1:${OFFICE}`, 'x-office-token': s.token, 'content-type': 'application/json' };
  const shown = (await ask('/connect/preview?tool=claude&action=install')).json; assert.equal(shown.file, safe.CCDASH_SETTINGS); assert.equal(fs.readFileSync(safe.CCDASH_SETTINGS, 'utf8'), before);
  const done = (await ask('/connect', { method: 'POST', headers, body: '{"tool":"claude","action":"install"}' })).json; assert(done.ok, done.error);
  assert.equal(path.dirname(done.backup), claude); assert.equal(fs.readFileSync(done.backup, 'utf8'), before);
  const now = JSON.parse(fs.readFileSync(safe.CCDASH_SETTINGS, 'utf8')); assert.equal(now.model, 'made-up'); assert.equal(now.hooks.Stop[0].hooks[0].command, 'echo hi'); assert(JSON.stringify(now).includes(`127.0.0.1:${ENGINE}/hook`));
  const two = (await ask('/connect', { method: 'POST', headers, body: '{"tool":"codex","action":"install"}' })).json; assert(two.ok, two.error); assert.equal(two.backup, null); assert(fs.readFileSync(safe.CCDASH_CODEX_HOOKS, 'utf8').includes('hook-forward.mjs'));
  s = (await ask('/connect')).json; assert.equal(s.tools.claude.connected, 'yes'); assert.equal(s.tools.claude.heardAt, null); assert.equal(s.tools.codex.alerts, true);
  ok('Connect against the real program: the settings copy gains the hooks, keeps the rest, and its backup is the old file exactly');
  await ask('/hook', { port: ENGINE, method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: '11111111-1111-4111-8111-111111111111', prompt: 'made up' }) });
  await sleep(300); assert((await ask('/connect')).json.tools.claude.heardAt > Date.now() - 5000); ok('the first sign of life is seen');
  // the figures of the card, from the real program: two waits, partly at the same time
  { const event = (name, id) => ask('/hook', { port: ENGINE, method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hook_event_name: name, session_id: id, tool_name: 'Bash', tool_input: { command: 'made up' }, cwd: '/made/up' }) }), A = '22222222-2222-4222-8222-222222222222', B = '33333333-3333-4333-8333-333333333333';
    const none = (await ask('/figures')).json; assert.equal(none.sessions, 1); assert.equal(none.today.waits, 0); assert(none.today.before > 0 || new Date().getHours() === 0);
    await event('UserPromptSubmit', A); await event('UserPromptSubmit', B); await event('PreToolUse', A); await event('PreToolUse', B); await event('PermissionRequest', A); await sleep(700); await event('PermissionRequest', B); await sleep(700); await event('PostToolUse', A); await event('PostToolUse', B); await sleep(300);
    // a helper of A, as Claude Code reports one: a figure of its own, and no session more
    await ask('/hook', { port: ENGINE, method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hook_event_name: 'SubagentStart', session_id: A, agent_id: 'made0up0helper01', agent_type: 'general-purpose', cwd: '/made/up' }) }); await sleep(300);
    assert.equal(none.helpers, 0); const f = (await ask('/figures')).json; assert.deepEqual([f.sessions, f.helpers], [3, 1]); assert.equal(f.today.waits, 2); assert(f.today.longest >= 1300 && f.today.longest < 4000, 'longest ' + f.today.longest); assert(f.today.waited >= f.today.longest && f.today.waited < f.today.longest + 500, `waited ${f.today.waited}, longest ${f.today.longest}`); assert(!JSON.stringify(f).includes('made')); }
  ok('the figures of the card come from the real program: two waits at the same time are two waits and one stretch of time, and a helper is no lead session');
  // Disconnect against the real program: what it shows is what is there, and what it leaves is what was there before
  const full = fs.readFileSync(safe.CCDASH_SETTINGS, 'utf8'), out = (await ask('/connect/preview?tool=claude&action=remove')).json; assert(out.ok, out.error); assert.equal(out.file, safe.CCDASH_SETTINGS); assert.equal(fs.readFileSync(safe.CCDASH_SETTINGS, 'utf8'), full);
  const ours = Object.entries(JSON.parse(full).hooks).filter(([, groups]) => JSON.stringify(groups).match(/hook-forward|\/hook"/)).map(([event]) => event); assert(ours.length > 10); for (const event of ours) assert(new RegExp(`\\b${event}\\b`).test(out.text), event);
  assert(out.text.includes(`127.0.0.1:${ENGINE}/hook`) && out.text.includes('/vendor/engine/hook-forward.mjs'));
  const undone = (await ask('/connect', { method: 'POST', headers, body: '{"tool":"claude","action":"remove"}' })).json; assert(undone.ok, undone.error); assert.equal(fs.readFileSync(undone.backup, 'utf8'), full); assert.equal(fs.readFileSync(safe.CCDASH_SETTINGS, 'utf8'), before);
  const codexWas = fs.readFileSync(safe.CCDASH_CODEX_HOOKS, 'utf8'), second = (await ask('/connect', { method: 'POST', headers, body: '{"tool":"codex","action":"remove"}' })).json; assert(second.ok, second.error); assert(!fs.existsSync(safe.CCDASH_CODEX_HOOKS)); assert.equal(fs.readFileSync(second.backup, 'utf8'), codexWas);
  s = (await ask('/connect')).json; assert.equal(s.tools.claude.connected, 'no'); assert.equal(s.tools.codex.connected, 'no');
  ok('Disconnect against the real program: the settings copy is byte for byte as before Connect, and each backup is the file as it was');
  // a second office finds the first one
  const twice = await office({ ...safe, OFFICE_START_ENGINE: '1', OFFICE_OPEN: '0' }, root, ['--open']); for (let i = 0; i < 60 && twice.exitCode === null; i++) await sleep(50); assert.match(twice.said(), /already open/); assert.doesNotMatch(twice.said(), /already shows it/); assert.equal((await ask('/connect')).json.own, true);
  { const tab = http.get({ host: '127.0.0.1', port: OFFICE, path: '/live', agent: false }, r => r.resume()); tab.on('error', () => {}); await sleep(300);
    const third = await office({ ...safe, OFFICE_START_ENGINE: '1', OFFICE_OPEN: '0' }, root, ['--open']); for (let i = 0; i < 60 && third.exitCode === null; i++) await sleep(50); assert.match(third.said(), /A browser tab already shows it/); tab.destroy(); }
  ok('started twice, the second says that the office is already open and touches nothing, and whether a tab shows it');
  await app.over(); assert(await gone(ENGINE)); ok('the engine it started stops with it, also when the office is ended the hard way');

  // the real program, started by somebody else, is used and left alone
  const theirs = spawn(process.execPath, [path.join(root, 'vendor', 'engine', 'server.mjs')], { env: { ...process.env, ...safe }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 100 && await free(ENGINE); i++) await sleep(50);
    app = await office({ ...safe, OFFICE_START_ENGINE: '1' }); assert.match(app.said(), /Using the engine/); assert.equal((await ask('/connect')).json.own, false); await app.over(); await sleep(300); assert.equal(await free(ENGINE), false);
    ok('an engine that already runs is used, not started again, and not stopped');
  } finally { theirs.kill(); await gone(ENGINE); }
  return safe;
}

// The archives' contents and the launcher, without the download that the packaging script needs.
// What the launcher says when it cannot open the office, and that it finds its folder however it is started
async function launchers(dir, tmp) {
  const windows = process.platform === 'win32', system = windows ? { SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec } : {}, here = path.dirname(process.execPath);
  const env = { ...system, HOME: tmp, PATH: [here, bare(path.join(tmp, 'tools only'))].join(path.delimiter), OFFICE_START_ENGINE: '0', OFFICE_DASHBOARD: `http://127.0.0.1:${ENGINE}`, OFFICE_OPEN: '0' };
  const says = async (at, more = {}) => { const app = await launch(at, { ...env, ...more }); await app.stop(); return app.said; };
  fs.writeFileSync(path.join(tmp, 'old.cjs'), "Object.defineProperty(process, 'versions', { value: { node: '18.20.0' } });");
  assert.match(await says(dir, { NODE_OPTIONS: `--require "${path.join(tmp, 'old.cjs').replaceAll('\\', '/')}"` }), /is too old/);
  const node = path.join(dir, 'runtime', windows ? 'node.exe' : 'node'); fs.mkdirSync(path.dirname(node), { recursive: true }); if (windows) fs.copyFileSync(path.join(process.env.SystemRoot, 'System32', 'where.exe'), node); else fs.writeFileSync(node, 'not a program', { mode: 0o755 });      // on Windows a program that fails: a broken one could open a window about it
  const broken = await says(dir); assert.match(broken, /does not run on this computer/); assert.doesNotMatch(broken, /too old/); fs.rmSync(path.dirname(node), { recursive: true });
  const alone = path.join(tmp, 'alone'); fs.mkdirSync(alone); for (const f of fs.readdirSync(dir).filter(f => f.startsWith('start-office'))) fs.copyFileSync(path.join(dir, f), path.join(alone, f));
  assert.match(await says(alone), /Unpack the whole folder first/);
  // the port taken by something else: a file to make, or the one to change
  const other = http.createServer((q, r) => r.end('something else')); await new Promise(r => other.listen(OFFICE, '127.0.0.1', r));
  try {
    const file = path.join(dir, 'settings.json'); fs.writeFileSync(file, JSON.stringify({ port: OFFICE, startEngine: false })); let said = await says(dir); assert(said.includes(`Open ${file}`) && said.includes('"port": 58480'), said);
    fs.rmSync(file); said = await says(dir, { OFFICE_PORT: String(OFFICE) }); assert(said.includes(`Make a text file ${file}`) && said.includes('{ "port": 58480 }'), said);
  } finally { other.closeAllConnections(); await new Promise(r => other.close(r)); }
  ok('the launcher tells a Node.js that is too old from one that cannot run, and says when it is not unpacked; a taken port comes with the lines that change it');
  if (windows) { console.log('skip  links, odd folder names and CDPATH: those are for the launchers of Linux and the Mac'); return; }
  // the port is held here, so each of these ends by itself; what it then says, only the office itself can say
  const holds = http.createServer((q, r) => r.end('something else')); await new Promise(r => holds.listen(OFFICE, '127.0.0.1', r));
  const opened = (args, cwd, more = {}) => new Promise((yes, no) => execFile('/bin/sh', args, { cwd, env: { ...env, OFFICE_PORT: String(OFFICE), ...more }, timeout: 20000 }, (e, out, err) => (/used by another program/.test(out + err) ? yes() : no(new Error(args.join(' ') + ': ' + out + err))))).catch(e => { holds.closeAllConnections(); holds.close(); throw e; });
  const dash = path.join(tmp, '-dash dir'); fs.cpSync(dir, dash, { recursive: true }); for (const f of ['start-office.sh', 'start-office.command']) fs.copyFileSync(path.join(root, f), path.join(dash, f));      // both, as each package holds only its own
  const decoy = path.join(tmp, 'decoy'); fs.mkdirSync(path.join(decoy, '-dash dir'), { recursive: true });
  for (const name of ['start-office.sh', 'start-office.command']) {
    fs.symlinkSync(path.join('-dash dir', name), path.join(tmp, 'link-' + name)); fs.symlinkSync('link-' + name, path.join(tmp, 'again-' + name));
    for (const [args, cwd, more] of [[['--', '-dash dir/' + name], tmp], [['again-' + name], tmp], [[path.join(tmp, 'again-' + name)], '/'], [[name], dash], [['--', '-dash dir/' + name], tmp, { CDPATH: decoy }]]) await opened(args, cwd, more);
  }
  holds.closeAllConnections(); await new Promise(r => holds.close(r));
  ok('the launchers of Linux and the Mac find their folder through a link, with a name that starts with a dash, and with CDPATH set');
}

// What goes into a download is what git keeps: a file that only lies there stays out, and without git nothing is built
function onlyKept(tmp) {
  const here = path.join(tmp, 'a repository'), put = (f, text = f) => { fs.mkdirSync(path.dirname(path.join(here, f)), { recursive: true }); fs.writeFileSync(path.join(here, f), text); };
  for (const f of contents('linux-x64').map(f => f.name)) if (!f.startsWith('vendor/')) put(f); put('start-office.cmd'); put('start-office.command'); put('vendor/engine.json'); put('package.json', '{"version":"1.0.0"}'); fs.mkdirSync(path.join(here, 'tools')); fs.copyFileSync(path.join(root, 'tools', 'package.mjs'), path.join(here, 'tools', 'package.mjs'));
  const list = () => { try { return execFileSync(process.execPath, ['--input-type=module', '-e', `import { contents } from ${JSON.stringify(pathToFileURL(path.join(here, 'tools', 'package.mjs')).href)}; console.log(contents('linux-x64').map(f => f.name).join())`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().split(','); } catch (e) { return e.stderr; } };
  assert.match(String(list()), /git does not keep this folder/);
  const run = () => { try { execFileSync(process.execPath, [path.join(here, 'tools', 'package.mjs'), 'linux-x64'], { stdio: 'pipe' }); return ''; } catch (e) { return String(e.stderr); } }, said = run(); assert.match(said, /^The downloads are made from the files git keeps/); assert(!/\n\s+at /.test(said)); assert(!fs.existsSync(path.join(here, 'dist')));
  execFileSync('git', ['-C', here, 'init', '-q'], { stdio: 'pipe' }); execFileSync('git', ['-C', here, '-c', 'core.autocrlf=false', 'add', '-A'], { stdio: 'pipe' }); const before = list(); assert(Array.isArray(before), before);
  for (const f of ['docs/notes-to-myself.md', 'public/.env', 'lib/old.mjs', 'vendor/key.pem']) put(f); assert.deepEqual(list(), before); ok('a download holds what git keeps and nothing that merely lies in the folder; without git none is made');
  // committed, with only stray files beside it: nothing to say. Changed, staged or deleted: no download
  const git = (...a) => execFileSync('git', ['-C', here, ...a], { stdio: 'pipe' }), open = () => execFileSync(process.execPath, ['--input-type=module', '-e', `import { changed } from ${JSON.stringify(pathToFileURL(path.join(here, 'tools', 'package.mjs')).href)}; console.log(changed().join('|'))`], { encoding: 'utf8' }).trim();
  git('config', 'core.autocrlf', 'false'); git('config', 'user.name', 'nobody'); git('config', 'user.email', 'nobody@example.invalid'); git('config', 'commit.gpgsign', 'false'); git('commit', '-q', '-m', 'x'); assert.equal(open(), '');
  const stops = name => { const said = run(); assert.match(said, /^The downloads are made from what is committed\./); assert(said.includes(name), said); assert(!/\n\s+at /.test(said)); assert(!fs.existsSync(path.join(here, 'dist'))); };
  put('README.md', 'changed'); stops('README.md'); put('README.md'); assert.equal(open(), ''); put('public/new.js'); git('add', 'public/new.js'); stops('public/new.js'); git('rm', '-q', '--cached', 'public/new.js'); assert.equal(open(), ''); fs.rmSync(path.join(here, 'LICENSE')); assert.notEqual(run(), ''); put('LICENSE'); put('tools/other.mjs'); git('add', 'tools/other.mjs'); assert.equal(open(), '');
  ok('no download is made while a file that goes into it has a change that is not committed');
}

async function packed(tmp, safe) {
  if (!inGit()) return console.log('skip  the archives and the launcher: they are made from what git keeps, and git does not keep this folder');
  onlyKept(tmp);
  const names = contents('win-x64').map(f => f.name); for (const no of ['settings.json', '.gitignore']) assert(!names.includes(no)); for (const yes of ['LICENSE', 'NOTICES.md', 'CHANGELOG.md']) assert(names.includes(yes), yes); assert(!names.some(n => /^(data|tools|shots(?!\/office-(whole|tall)\.png$)|dist|\.private|\.github)\//.test(n))); assert(names.includes('vendor/engine/LICENSE') && names.includes('vendor/three/LICENSE'));
  const windows = process.platform === 'win32', at = path.join(tmp, 'un packed'); fs.mkdirSync(at);
  const mine = windows ? 'win-x64' : process.platform + '-x64';      // the launcher is the same on every processor
  for (const target of windows ? ['linux-x64', mine] : [mine]) {
    const files = contents(target), dir = path.join(at, target), made = pack(target, files, '9.8.7'); assert.equal(made.name, `cats-on-the-clock-9.8.7-${target}${target === 'win-x64' ? '.zip' : '.tar.gz'}`);
    fs.mkdirSync(dir); fs.writeFileSync(path.join(tmp, made.name), made.data); execFileSync(TAR, ['-xf', path.join(tmp, made.name), '-C', dir]);
    assert.deepEqual(fs.readdirSync(dir), ['cats-on-the-clock']);      // no version in it, so that a newer one lands on the same path
    for (const f of files) assert(fs.readFileSync(path.join(dir, FOLDER, f.name)).equals(f.data), f.name);
  }
  ok('the archives unpack to the same files, with both licences, and without settings, data or tools');
  if (!windows) console.log('skip  the zip for Windows was not unpacked: the tar program here cannot be trusted to open it');
  const dir = path.join(at, mine, FOLDER), env = { ...process.env, ...safe, OFFICE_DATA: '', OFFICE_PORT: String(OFFICE), OFFICE_DASHBOARD: `http://127.0.0.1:${ENGINE}`, OFFICE_OPEN: '0' }; delete env.OFFICE_DATA; delete env.OFFICE_START_ENGINE;
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ port: OFFICE, engine: `http://127.0.0.1:${ENGINE}`, startEngine: true }));
  const app = await launch(dir, env);
  try {
    assert(app.pid, app.said); const s = (await ask('/connect')).json; assert.equal(s.state, 'up'); assert.equal(s.own, true); assert.equal((await ask('/')).code, 200);
    assert(fs.existsSync(path.join(dir, 'data', 'engine', 'events.jsonl'))); ok(`unpacked into a folder with a space in its name, the launcher for ${HOST.split('-')[0]} opens the office and its engine`);
  } finally { await app.stop(); await gone(ENGINE); }
  const none = await launch(dir, { PATH: bare(path.join(tmp, 'bare')), HOME: tmp, ...(windows ? { SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec } : {}) }), text = none.said; await none.stop();
  assert.match(text, /needs Node\.js, and none was found/); ok('without any Node.js the launcher says so');
  await launchers(dir, tmp);
}

export async function connectChecks() {
  const before = prints(), beside = neighbours(), tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'office-check-')));
  try { settings(tmp); await press(); await packed(tmp, await engine(tmp)); await tryout(ok, tmp); } finally {
    for (let i = 0; i < 10; i++) { try { fs.rmSync(tmp, { recursive: true, force: true }); break; } catch { await sleep(200); } }
  }
  if (own.every(f => !fs.existsSync(f)) && prints() === before) return console.log('skip  no Claude Code or Codex settings file on this computer, so there was none to compare; none has appeared');
  assert.equal(prints(), before, 'a real settings file has changed'); assert.equal(neighbours(), beside, 'a backup appeared beside a real settings file');
  ok('the real Claude Code and Codex settings files are byte for byte as before, with no new backup beside them');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await connectChecks();
