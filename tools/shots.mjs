// Takes the pictures in shots/, in sample mode only, with the Chrome or Edge already installed here. It starts an office
// of its own beside a stand-in engine, so no real session and no real folder can get into a picture.
// Run: node tools/shots.mjs [name ...]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { standin } from './standin.mjs';

const out = process.env.SHOTS_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'shots');
const PORT = Number(process.env.SHOTS_PORT ?? 58492), OFFICE = 58474, DASHBOARD = 58476, PAGE = `http://127.0.0.1:${OFFICE}/`;
// where Chrome and Edge usually are; OFFICE_BROWSER names another one of their family
const BROWSERS = [process.env.OFFICE_BROWSER, ...({
  win32: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
}[process.platform] ?? ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/microsoft-edge'])].filter(Boolean);
const AT = 39.6;      // the second of the sample run that shows every state at once
export const SHOTS = {
  'office-whole': { t: AT, w: 1600, h: 900, view: ['home'] },
  'queue-at-your-door': { t: AT, w: 1600, h: 900, view: ['door'] },
  'pantry': { t: 72.5, w: 1600, h: 900, view: ['pantry'] },
  'team-close': { t: AT, w: 1600, h: 900, view: ['team', 'Bakery website'] },
  'office-tall': { t: AT, w: 1080, h: 1920, view: ['home'] },
  'tall-your-door': { t: AT, w: 1080, h: 1920, view: ['door'] },
};
// the papers: each is what happens before the picture is taken
const press = (page, what) => page.run(`document.querySelector('${what}').click()`), open = (page, name) => page.run(`(() => { const o = __office; o.card.open([...o.office.cats].find(([, a]) => a.node.name === '${name}')[0]); })()`);
export const PAPERS = [
  ['connect-no-engine', async p => { await press(p, '#btnConnect'); }],
  ['first-run', async (p, fake) => { await fake(); await p.go(PAGE + '?first&motion'); await hold(p); }],
  ['connect-nothing', async p => { await sample(p); await press(p, '#btnConnect'); }],
  ['connect-before', async p => { await press(p, '[data-key=install-claude]'); }],
  ['connect-one', async (p, fake) => { await press(p, '[data-key=press-claude]'); await sleep(600); (await fake()).at.claude.heard.hook = { last: Date.now() + 1000 }; await sleep(5200); }],
  ['disconnect-before', async p => { await press(p, '[data-key=remove-claude]'); }],
  ['card-working', async p => { await press(p, '#sheet .shut'); await sample(p); await open(p, 'Checkout form'); }],
  ['card-waiting', async p => { await open(p, 'Packing list'); }],
  ['tour-helpers', async p => { await press(p, '#btnTour'); await sleep(300); await press(p, '#tour [data-do=next]'); }],
  ['tour-your-door', async p => { for (let i = 0; i < 3; i++) await press(p, '#tour [data-do=next]'); }],
];
// a tool name longer than a row is wide: nothing may leave the card, and what stands on the left keeps to one line
// the first at your door is answered: it leaves in front, and the others move up without touching it
const MOVE = { 'queue-moves-up': 47.6 };
// a team's own lettering, a cat that stretches after a long task, and the look to the door when somebody knocks
const CHARM = { 'own-sign': [39.6, 'home', '', 'THE NIGHT SHIFT'], 'after-a-long-task': [59.9, 'team', 'Trip planner'], 'somebody-knocks': [30.9, 'team', 'Bakery website'] };
const KEY = { 'key': [1600, 900] };
const LONG = { 'card-long-tool': [1210, 800], 'card-long-tool-narrow': [390, 844] };
const spills = p => p.run(`(() => {
  const card = document.getElementById('card'), box = card.getBoundingClientRect(), bad = [];
  for (const e of card.querySelectorAll('*')) if (e.getClientRects().length) {
    const words = document.createRange(); words.selectNodeContents(e);
    for (const r of [e.getBoundingClientRect(), words.getBoundingClientRect()]) if (r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)) { bad.push('outside the card: ' + e.textContent); break; }
    if (e.tagName === 'DT' && words.getClientRects().length !== 1) bad.push('on two lines: ' + e.textContent);
  }
  if (!card.querySelector('dd')?.textContent.startsWith('mcp__')) bad.push('no long tool name on this card');
  return bad;
})()`);
// the staff list: wide, narrow, and with Names off
const STAFF = { 'staff-list': [1600, 900], 'staff-list-narrow': [390, 844], 'staff-list-names-off': [1600, 900] };
// the tall picture with a sheet from the bottom
const TALL = { 'tall-card': p => open(p, 'Opening hours'), 'tall-staff': p => press(p, '#btnStaff'), 'tall-connect': async (p, fake) => { await fake(); await press(p, '#btnConnect'); }, 'tall-tour': async p => { await press(p, '#btnTour'); await sleep(300); for (let i = 0; i < 4; i++) await press(p, '#tour [data-do=next]'); }, 'tall-menu': p => press(p, '#btnMenu') };
const hold = p => p.run(`(() => { const o = __office; o.seek(${AT}); o.run(); o.hold(); })()`), sample = async p => { await p.go(PAGE + '?sample&motion'); await hold(p); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

export const installed = () => BROWSERS.find(b => fs.existsSync(b));
// A check waits for many things. If one never came, it would wait until somebody stops it; so when for five minutes no command goes to the
// browser and no answer comes back, it ends and says where it was. The longest answer on a slow machine takes under a minute
const doing = { at: 0, is: '', from: null };
export const started = new Set();      // the programs of a check: they end with it
export async function guard(name, work, most = 5 * 60e3) {
  Object.assign(doing, { at: Date.now(), is: 'No command has gone to the browser yet.', from: null });
  const watch = setInterval(() => {
    if (Date.now() - doing.at < most) return;
    const lines = (doing.from?.stack.match(/check[\w-]*\.mjs:\d+/g) ?? []).join(', from ');
    fs.writeSync(2, `${name}: nothing has moved for ${Math.round(most / 1000)} seconds, so it ends here. ${doing.is}${lines && ' At ' + lines}\n`); for (const p of started) p.kill(); process.exit(1);
  }, 1000);
  try { return await work(); } finally { clearInterval(watch); }
}
// Draws with the graphics card, or in software: when OFFICE_SOFTWARE is set, and where a blank page gets no WebGL. A Linux
// machine without a card gives none; Windows has a drawing program of its own for that
let software = !!process.env.OFFICE_SOFTWARE;
export async function browser() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'office-shots-'));
  const app = spawn(installed(), ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', ...(software ? ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist']), '--disable-background-timer-throttling', 'about:blank'], { stdio: 'ignore' }); started.add(app); app.on('exit', () => started.delete(app));
  let target;
  for (let i = 0; i < 240 && !target; i++) { await sleep(250); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page'); } catch {} }
  if (!target) { app.kill(); throw new Error('the browser did not start'); }
  const ws = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(), log = [];
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let next = 0;
  // a browser that has gone answers nothing more, also not the command to close: it may be gone before it says so
  const gone = () => new Error('the browser has gone'); ws.onclose = () => { for (const w of waiting.values()) w.no(gone()); waiting.clear(); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data), w = waiting.get(m.id);
    if (m.method === 'Runtime.exceptionThrown') log.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) log.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') log.push(m.params.entry.text + ' ' + (m.params.entry.url ?? ''));
    if (w) { waiting.delete(m.id); Object.assign(doing, { at: Date.now(), is: 'The last answer was to ' + w.what }); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { if (ws.readyState !== WebSocket.OPEN) return no(gone()); const id = ++next, what = `${method} ${String(params.expression ?? params.type ?? params.url ?? '').slice(0, 200)}`; waiting.set(id, { ok, no, what }); Object.assign(doing, { at: Date.now(), is: 'No answer to ' + what, from: new Error() }); ws.send(JSON.stringify({ id, method, params, sessionId })); });      // sessionId: another window of this browser
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  if (process.env.OFFICE_SLOW) await send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.OFFICE_SLOW) });      // 20: as slow as a small machine without a graphics card
  const b = {
    log, send,
    size: (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }),
    async go(url) { await send('Page.navigate', { url }); for (let i = 0; i < 300; i++) { await sleep(100); if (await this.run('!!window.__office').catch(() => false)) return; } throw new Error('the page did not start: ' + log.join(' | ')); },
    run: async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; },
    shot: async file => fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    async close() { try { await send('Browser.close'); } catch {} ws.close(); await sleep(600); app.kill(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} },
  };
  if (await b.run(`!!document.createElement('canvas').getContext('webgl2')`)) return b;
  await b.close(); if (software) throw new Error('this browser has no WebGL, not even in software');
  console.log('note  no graphics card answers here: the browser draws in software'); software = true; return browser();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(out, { recursive: true });
  const names = process.argv.slice(2), b = await browser();
  const app = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs')], { env: { ...process.env, OFFICE_PORT: OFFICE, OFFICE_DASHBOARD: `http://127.0.0.1:${DASHBOARD}`, OFFICE_START_ENGINE: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let at = null, stand = null;      // one page and one run-up serve every picture of the same moment
  const fake = async () => (stand ??= await standin(DASHBOARD));
  try {
    await new Promise(r => { app.stdout.on('data', d => { if (String(d).includes('cats on the clock: ')) r(); }); });
    await b.size(1600, 900); await b.go(PAGE + '?sample&motion');
    for (const [name, s] of Object.entries(SHOTS)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(s.w, s.h);
      if (at !== s.t) await b.run(`__office.seek(${at = s.t})`);
      const info = await b.run(`__office.view(...${JSON.stringify(s.view)})`);
      await sleep(200);
      await b.shot(path.join(out, name + '.png'));
      console.log(name, JSON.stringify(await b.run('__office.stats()')), 'draw calls', info.calls, 'triangles', info.triangles);
    }
    await b.size(1600, 900); await sample(b);
    if (!names.length || PAPERS.some(([n]) => names.includes(n))) for (const [name, before] of PAPERS) {      // each goes on from the one before
      await before(b, fake); await sleep(1500);
      if (!names.length || names.includes(name)) { await b.shot(path.join(out, name + '.png')); console.log(name); }
    }
    for (const [name, t] of Object.entries(MOVE)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); await b.run(`__office.seek(${t}); __office.view('door')`); await sleep(300); await b.shot(path.join(out, name + '.png')); console.log(name);
    }
    for (const [name, before] of Object.entries(TALL)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(1080, 1920); await sample(b); await before(b, fake); await sleep(1800); await b.shot(path.join(out, name + '.png')); console.log(name);
    }
    for (const [name, [w, h]] of Object.entries(STAFF)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(w, h); await sample(b); if (name.endsWith('names-off')) await press(b, '#btnNames');
      await press(b, '#btnStaff'); await sleep(1500); await b.shot(path.join(out, name + '.png')); console.log(name);
    }
    for (const [name, [t, kind, who, sign]] of Object.entries(CHARM)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); await b.run(`__office.seek(${t})`); if (sign) await b.run(`__office.office.setSign('${sign}')`);
      await b.run(`__office.view('${kind}', '${who}')`); await sleep(300); await b.shot(path.join(out, name + '.png')); console.log(name);
    }
    for (const [name, [w, h]] of Object.entries(KEY)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(w, h); await sample(b); await b.run(`document.getElementById('key').open = true`); await sleep(500); await b.shot(path.join(out, name + '.png')); console.log(name);
    }
    for (const [name, [w, h]] of Object.entries(LONG)) {
      if (names.length && !names.includes(name)) continue;
      await b.size(w, h); await b.go(PAGE + '?sample&motion'); await b.run('(() => { const o = __office; o.seek(48); o.run(); o.hold(); })()'); await open(b, 'Bakery website'); await sleep(900);
      await b.shot(path.join(out, name + '.png')); const bad = await spills(b); console.log(name, bad.length ? bad : 'all inside the card'); if (bad.length) process.exitCode = 1;
    }
    if (b.log.length) console.log('page messages:\n' + [...new Set(b.log)].join('\n'));
  } finally { await b.close(); app.kill(); await stand?.drop(); }
}
