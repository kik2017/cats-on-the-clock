// The engine: the session dashboard whose sessions the office shows (on the page and in the window it is only ever "the
// engine"). One that is already running is used as it is.
// Only when nothing at all listens at its address, and the settings allow it, is the unchanged copy in vendor/ started.
// Everything goes over HTTP. This file never opens the engine's data or any tool's settings.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const NEEDS = '0.3.0';                  // the first engine with the connection check the panel shows
export const TOOLS = ['claude', 'codex'];
export const ACTIONS = ['install', 'remove'];
const MAX = 1e6;
// Loaded into the engine we start: it ends when the office does, however the office ended.
const LEASH = "data:text/javascript,process.stdin.on('end',()=>process.exit(0)).on('error',()=>process.exit(0)).resume()";

const older = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); return (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) < 0; };
const isVersion = v => typeof v === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v);
const time = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// what the engine says about itself, as the office calls it; a path that holds the name stays as it is
const plain = v => v.replace(/\b([Tt])he dashboard\b(?![\w/\\-])/g, '$1he engine');
const words = (v, max) => (typeof v === 'string' ? plain(v).slice(0, max) : '');
const exact = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');      // file names

// The engine tells what Connect would add, but has no such words for taking it out. Its entries are the same ones, so
// this turns the one text into the other, for the events that have an entry now.
function takenOut(text, { missing = [], interrupt }) {
  // what Connect would add today can be more than what is in the file: Interrupt only when the engine has seen it there
  const out = [], there = names => names.filter(n => !missing.includes(n) && (n !== 'Interrupt' || interrupt === 'on'));
  for (const part of text.split('\n\n')) {
    const one = /^Added to "hooks\.(\w+)" \([^)]*\):\n([\s\S]+)$/.exec(part), many = /^Added to each of these \d+ events \([^)]*\):\n[ \t]*(\w[\w, ]*)(?:\n([\s\S]+))?$/.exec(part);
    if (one && there([one[1]]).length) out.push(`Taken out of "hooks.${one[1]}":\n${one[2]}`);
    if (many) {
      const events = there(many[1].split(', ').map(e => e.trim()));
      if (interrupt === 'on' && !events.includes('Interrupt')) events.push('Interrupt');
      if (events.length) out.push(`Taken out of ${events.length === 1 ? 'this event' : `each of these ${events.length} events (one entry each)`}:\n  ${events.join(', ')}${many[2] ? '\n' + many[2] : ''}`);
    }
  }
  return [...out, 'This is how the engine writes its entries now. One it wrote earlier may look a little different and is taken out too.',
    'Everything else in the file stays. If the engine made the file and nothing else is in it, the file goes too.'].join('\n\n');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createEngine({ address, mayStart, mistake = false, folder, dataDir, say = console.log }) {
  const { port } = new URL(address);
  let child = null, starting = false, stopped = false;

  function ask(url, { body, token, wait = 4000, max = MAX } = {}) {
    return new Promise((yes, no) => {
      const text = body === undefined ? null : JSON.stringify(body);
      const req = http.request(address + url, {
        method: text === null ? 'GET' : 'POST', agent: false,
        headers: text === null ? {} : { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text), origin: address, 'x-ccdash-token': token },
      }, res => {
        let got = '';
        res.setEncoding('utf8');
        res.on('data', d => { got += d; if (got.length > max) req.destroy(new Error('too long')); });
        res.on('end', () => { let json = null; try { json = JSON.parse(got); } catch { /* not ours */ } yes({ status: res.statusCode, json }); });
        res.on('error', no);
      });
      const late = setTimeout(() => req.destroy(Object.assign(new Error('no answer'), { code: 'LATE' })), wait);
      req.on('error', no); req.on('close', () => clearTimeout(late));
      req.end(text ?? undefined);
    });
  }

  // Something the engine measures, only to be read. Null when it does not come in time
  const read = async (url, wait = 1500) => { try { const { status: code, json } = await ask(url, { wait, max: 8e6 }); return code === 200 ? json : null; } catch { return null; } };

  // What answers at the address: up | old | other | silent | missing. `setup` holds the engine's token and
  // folders, so it stays in this file.
  async function look() {
    let reply;
    try { reply = await ask('/api/setup'); } catch (e) { return { state: e.code === 'ECONNREFUSED' ? 'missing' : e.code === 'LATE' ? 'silent' : 'other' }; }
    const s = reply.json;
    if (reply.status === 200 && isVersion(s?.version) && s.claude && s.codex) return { state: older(s.version, NEEDS) ? 'old' : 'up', version: s.version, setup: s };
    try { if (Array.isArray((await ask('/api/state')).json?.nodes)) return { state: 'old', version: null }; } catch { /* not ours */ }
    return { state: 'other' };
  }

  // What the page may know about one tool: no folder, no names, no token.
  function tool(name, s) {
    const signals = ['installed', 'partial'].includes(s.hooks) ? s.hooks : 'missing', heard = s.heard ?? {};
    const last = Math.max(0, ...['hook', ...(name === 'codex' ? ['files'] : [])].map(k => time(heard[k]?.last) ?? 0)) || null;
    const reading = s.reading === true;
    const connected = name === 'claude' ? { installed: 'yes', partial: 'partly', missing: 'no' }[signals]
      : reading && signals === 'installed' ? 'yes' : reading || signals !== 'missing' ? 'partly' : 'no';
    return { found: s.found === true, connected, heardAt: last, ...(name === 'codex' ? { reading, alerts: signals === 'installed', alertsHeard: !!heard.hook } : {}) };
  }

  async function status() {
    const { state, version = null, setup } = await look();
    return {
      state: state === 'missing' && starting ? 'starting' : state, version, needs: NEEDS, own: !!child, mayStart, mistake, address,
      actions: ACTIONS,
      tools: state === 'up' ? { claude: tool('claude', setup.claude), codex: tool('codex', setup.codex) } : null,
    };
  }

  // What a press would change. Changes nothing itself.
  async function preview(name, action) {
    const { state, setup } = await look();
    if (state !== 'up') return { ok: false, error: 'The engine is not ready.' };
    const signals = setup[name].hooks;
    if (action === 'remove') {
      if (tool(name, setup[name]).connected === 'no') return { ok: false, error: 'This tool is not connected any more.' };
      if (signals === 'missing') return { ok: true, action, file: null, exists: false, text: '' };      // Codex, read but without its alerts
    }
    const { status: code, json } = await ask(`/api/setup/preview?tool=${name}`);
    if (code !== 200 || !json) return { ok: false, error: words(json?.error, 600) || 'The engine did not say what would change.' };
    let text = words(json.text, 20000);
    // true of what the file says, but not of how it is laid out: the engine writes it anew
    if (json.exists === true) text = text.replace('Nothing else in the file changes.', 'Everything else in the file keeps its value. Its line breaks and spacing may change; Disconnect puts back the ones it had if nothing else has changed since.');
    return { ok: true, action, file: exact(json.file, 1000), exists: json.exists === true, text: action === 'remove' ? takenOut(text, setup[name]) : text };
  }

  // The one kind of thing the office can ask to have changed, on the user's press: the engine's own guarded write.
  async function change(name, action) {
    if (!TOOLS.includes(name) || !ACTIONS.includes(action)) throw new Error('not one of the fixed values');
    const { state, setup } = await look();
    if (state !== 'up') return { ok: false, error: 'The engine is not ready. Nothing was changed.' };
    const now = tool(name, setup[name]), { token } = setup, signals = setup[name].hooks;
    const failed = json => ({ ok: false, error: words(json?.error, 600) || 'The engine refused.' });
    const read = async on => { const { status: code, json } = await ask('/api/setup/config', { body: { codex: on }, token }); return code === 200 && json?.ok ? null : failed(json); };
    const write = async () => {
      const { status: code, json } = await ask('/api/setup/hooks', { body: { tool: name, action }, token, wait: 20000 });
      return code === 200 && json?.ok ? { ok: true, file: exact(json.file, 1000), backup: exact(json.backup, 1000) || null, note: words(json.note, 2000) } : failed(json);
    };
    const none = { ok: true, file: null, backup: null, note: '' };
    if (action === 'remove') {
      if (now.connected === 'no') return { ok: true, already: true };
      const done = signals === 'missing' ? none : await write();      // the file first: when that fails, nothing has changed
      if (!done.ok || !now.reading) return done;
      const no = await read(false);
      return no ? { ...no, error: `${no.error} The engine still reads Codex's session files.${done.backup ? ` Its entries are out of the hooks file; the backup is ${path.win32.basename(done.backup)}.` : ''}` } : done;
    }
    if (!now.found) return { ok: false, error: 'This tool was not found on this computer. Nothing was changed.' };
    if (now.connected === 'yes') return { ok: true, already: true };
    let after = '';
    if (name === 'codex' && !now.reading) {
      const no = await read(true);
      if (no) return no;
      after = ' The engine now reads Codex\'s session files; only the approval alerts are missing.';
    }
    if (signals === 'installed') return none;
    const done = await write();
    return done.ok ? done : { ...done, error: done.error + after };
  }

  async function launch() {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const from = Date.now();
    const mine = child = spawn(process.execPath, ['--import', LEASH, path.join(folder, 'server.mjs')], {
      cwd: dataDir, windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'],
      env: { ...process.env, CCDASH_PORT: port, CCDASH_DATA: dataDir },
    });
    mine.stdin.on('error', () => {});
    mine.stderr.on('data', d => process.stderr.write(`engine: ${d}`));
    mine.on('error', e => say(`The engine could not be started: ${e.message}`));
    mine.on('close', () => {
      if (child !== mine) return;
      child = null;
      if (stopped) return;
      say('The engine has stopped.');
      if (Date.now() - from > 60000) start().catch(() => {});      // it had been well: once more
    });
    for (let i = 0; i < 100 && child === mine; i++) { await sleep(150); if ((await look()).state === 'up') return true; }
    return false;
  }

  /** Uses what answers; starts the copy in vendor/ only when nothing listens there and the settings allow it. */
  async function start() {
    let { state, version } = await look();
    if (state === 'missing' && mayStart) {
      starting = true;
      try {
        // a engine that is just being restarted gets the time to come back
        for (let i = 0; i < 2 && state === 'missing'; i++) { await sleep(700); ({ state, version } = await look()); }
        if (state === 'missing' && !stopped) {
          if (await launch()) say(`Started the engine that comes with the office, at ${address}`);
          else say(`The engine did not start at ${address}.`);
          return;
        }
      } finally { starting = false; }
    }
    say(state === 'up' ? `Using the engine at ${address} (version ${version})` : {
      missing: `No engine answers at ${address}, and the settings say not to start one.`,
      old: `The engine at ${address} is ${version ? `version ${version}` : 'an older version'}. The office needs ${NEEDS} or newer.`,
      other: `Another program answers at ${address}. The engine cannot run there.`,
      silent: `Something at ${address} does not answer in time.`,
    }[state]);
  }

  function stop() { stopped = true; child?.stdin.end(); child?.kill(); }
  return { start, stop, status, preview, change, read };
}
