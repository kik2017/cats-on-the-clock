// What only a browser can measure, in the sample run: the tall picture made for clips. It needs Chrome or Edge, and
// starts an office of its own on a port of its own. Run by check.mjs, or alone: node tools/check-page.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { browser, installed } from './shots.mjs';
import { standin } from './standin.mjs';
const PORT = 58475, PAGE = `http://127.0.0.1:${PORT}/`, here = path.dirname(fileURLToPath(import.meta.url)), sleep = ms => new Promise(r => setTimeout(r, ms));

export async function office(work) {
  const app = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: { ...process.env, OFFICE_PORT: String(PORT), OFFICE_DASHBOARD: 'http://127.0.0.1:58476', OFFICE_START_ENGINE: '0', OFFICE_SIGN: 'THE NIGHT SHIFT' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let b;
  try { await new Promise(r => app.stdout.on('data', d => { if (String(d).includes('cats on the clock: ')) r(); })); b = await browser(); await work(b, app); assert.deepEqual([...new Set(b.log)].filter(m => !(app.killed && m.startsWith('Failed to load resource'))), [], 'the page complained'); }
  finally { await b?.close(); app.kill(); }
}
const seek = (b, t) => b.run(`(() => { const o = __office; o.seek(${t}); o.run(); o.hold(); })()`), press = (b, what) => b.run(`document.querySelector('${what}').click()`);

// everything on the page that says something, as parts of the frame; the label of the source has to be the topmost thing where it is
const MEASURE = `(() => {
  const o = __office, W = document.getElementById('view').getBoundingClientRect().width, H = innerHeight, box = r => [r.left / W, r.top / H, r.right / W, r.bottom / H], says = [];
  const seen = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  for (const e of document.querySelectorAll('.label, #source, #counts, #btnMenu, .menu nav')) if (seen(e)) says.push([e.textContent, box(e.getBoundingClientRect()), e.className]);
  for (const p of document.querySelectorAll('.paper:not([hidden])')) { const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), edge = p.getBoundingClientRect(), list = p.querySelector('ul')?.getBoundingClientRect();
    for (let n; (n = walk.nextNode());) if (n.data.trim() && seen(n.parentElement) && !n.parentElement.closest('.sr')) { const r = document.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (n.parentElement.closest('ul') && list && q.bottom > list.bottom) continue; says.push(['sheet: ' + n.data.trim(), box(q), 'sheet']); } }
  const s = document.getElementById('source').getBoundingClientRect(), top = document.elementFromPoint((s.left + s.right) / 2, (s.top + s.bottom) / 2);
  const at = (x, y, z) => { const v = o.camera.position.clone().set(x, y, z).project(o.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
  const sign = [[-8.0, 2.35], [-8.0, 2.95], [-6.75, 2.35], [-6.75, 2.95]].map(([x, y]) => at(x, y, 6.1 + (-7.35 - x) * 0.36));
  return { says, label: top?.closest('#source') ? s.width && document.getElementById('source').textContent.trim() : 'covered', wide: document.documentElement.scrollWidth <= innerWidth,
    sign: [Math.min(...sign.map(p => p[0])), Math.min(...sign.map(p => p[1])), Math.max(...sign.map(p => p[0])), Math.max(...sign.map(p => p[1]))],
    door: at(-6.8, 0.5, 7.2)[1], teams: [...o.office.teams.values()].map(t => at(t.group.position.x, 0, t.group.position.z)[1]),
    card: (() => { const a = o.office.cats.get(o.card.id), e = document.querySelector('.paper:not([hidden])'); return a && [at(a.x, 0, a.z)[1], e.getBoundingClientRect().top / H]; })() };
})()`;
const SAFE = { top: 0.10, bottom: 0.80, right: 0.87 };      // what TikTok's own buttons leave free
// a picture is measured when it stands still: a slow or busy computer takes longer over the way there
const PLACES = `JSON.stringify([__office.camera.position.toArray().map(v => +v.toFixed(2)), ...[...document.querySelectorAll('.label, .paper:not([hidden]), #source')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })])`;
async function still(b, most = 25000) { let was = null; for (const end = Date.now() + most; Date.now() < end; await sleep(250)) { const is = await b.run(PLACES); if (is === was) return; was = is; } }
export async function tall(ok) {
  let n = 0;
  const look = async (b, what, { room = false, says = 'SAMPLE' } = {}) => {
    await still(b); const m = await b.run(MEASURE); n++;
    assert.equal(m.label, says, what + ': the source label is ' + m.label); assert(m.wide, what + ': wider than the frame');
    for (const [words, [x0, y0, x1, y1], cls] of m.says) {
      assert(x0 >= -0.001 && x1 <= SAFE.right + 0.004 && y0 >= SAFE.top - 0.004 && y1 <= SAFE.bottom + 0.004, `${what}: "${words}" stands where a clip is covered: ${[x0, y0, x1, y1].map(v => v.toFixed(3))}`);
      m.tickets = (m.tickets ?? 0) + cls.includes('ticket');
      if (cls.includes('ticket')) assert(!(x0 < m.sign[2] && x1 > m.sign[0] && y0 < m.sign[3] && y1 > m.sign[1]), `${what}: a ticket covers YOU`);
    }
    if (room) { assert(m.door > 0.6 && m.door < SAFE.bottom, `${what}: your door is at ${m.door}`); assert(m.teams.every(y => y < m.door && y > SAFE.top), what + ': the teams are not above your door'); }
    if (m.card) assert(m.card[0] < m.card[1], what + ': the card covers its cat');
    return m;
  };
  await office(async b => {
    for (const [w, h] of [[1080, 1920], [720, 1280]]) {      // the menu may be scrolled, but not run out of the free part
      const size = `${w} by ${h}`; await b.size(w, h); await b.go(PAGE + '?sample&motion');
      for (const t of [6, 24, 39.6, 55, 80]) { await seek(b, t); await sleep(500); await look(b, `${size}, second ${t}`, { room: true }); }
      await seek(b, 39.6); await b.run(`__office.view('door')`); await sleep(200); await look(b, size + ', your door');
      await b.run(`__office.view('home')`);
      for (const name of ['Opening hours', 'Packing list', 'Checkout form', 'Garden journal']) { await b.run(`(() => { const o = __office; o.card.open([...o.office.cats].find(([, a]) => a.node.name === '${name}')[0]); })()`); await sleep(1300); assert((await look(b, `${size}, the card of ${name}`)).card, 'no card'); await b.run('__office.card.close()'); await sleep(1100); }
      await press(b, '#btnStaff'); await sleep(1200); await look(b, size + ', the staff list'); await press(b, '#staff .shut');
      // a sheet that grows a little at a time: the room makes way for all of it
      await b.run(`(async () => { const s = document.getElementById('sheet'), e = document.createElement('div'); e.id = 'grows'; document.getElementById('btnConnect').click(); await new Promise(r => setTimeout(r, 600)); const from = __office.camera.position.toArray(); s.append(e); for (let i = 1; i <= 40; i++) { e.style.height = i * 4 + 'px'; await new Promise(r => setTimeout(r, 40)); } })()`); await sleep(1300);
      { await still(b); const m = await b.run(`[Math.max(...[...document.querySelectorAll('.label.ticket')].map(e => e.getBoundingClientRect().bottom)), document.getElementById('sheet').getBoundingClientRect().top, !!document.getElementById('grows')]`); assert(m[0] <= m[1] + 1, size + ': the tickets are under a sheet that grew: ' + m); }
      await press(b, '#sheet .shut'); await sleep(300);
      await press(b, '#btnConnect'); await sleep(1500); await look(b, size + ', Connect'); await press(b, '#sheet .shut');
      await b.run(`document.getElementById('btnMenu').click(); document.getElementById('key').open = true`); await sleep(300); await look(b, size + ', the menu with the Key'); await press(b, '#btnMenu');
      await press(b, '#btnTour'); for (let i = 1; i <= 8; i++) { await sleep(1200); const m = await look(b, `${size}, step ${i} of the tour`); if (i === 5) assert(m.says.filter(s => s[2].includes('ticket')).length === 3); if (i < 8) await press(b, '#tour [data-do=next]'); } await press(b, '#tour .skip');
    }
    // no lead's name is cut short while the floor beside it is bare
    for (const [w, h] of [[360, 740], [390, 844], [720, 1280]]) { await b.size(w, h); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await sleep(400); const cut = await b.run(`[...document.querySelectorAll('.label.card.lead b')].map(e => [e.textContent, e.scrollWidth - e.clientWidth])`); assert.equal(cut.length, 4); assert(cut.every(c => c[1] <= 1), `a name is cut beside bare floor at ${w}: ${cut}`); }
    await b.size(720, 1280); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6);
    // the setting reaches the wall, as paint and as nothing else, and the paper is explained and said in words
    assert.equal(await b.run('__office.office.sign'), 'THE NIGHT SHIFT'); assert.equal(await b.run(`document.documentElement.outerHTML.includes('NIGHT SHIFT')`), false);
    assert(await b.run(`document.getElementById('marks').textContent.includes('One bundle: up to 100 thousand')`)); await b.run(`(() => { const o = __office; o.card.open([...o.office.cats].find(([, a]) => a.node.name === 'Checkout form')[0]); })()`); await sleep(200);
    assert.match(await b.run(`document.getElementById('card').textContent`), /Tokens used\s*about [\d.]+ million/); await b.run('__office.card.close()');
    await b.size(1600, 900); await b.go(PAGE + '?sample&motion&tall'); await seek(b, 39.6); await sleep(600); await look(b, '?tall in a wide window', { room: true });
    await b.go(PAGE + '?sample&motion'); assert.equal(await b.run(`document.body.classList.contains('tall') + __office.office.plan.name`), 'falsewide');
    await b.size(720, 1280); await b.go(PAGE + '?sample&motion&wide'); assert.equal(await b.run(`document.body.classList.contains('tall') + __office.office.plan.name`), 'falsewide');
    assert.equal(await b.run(`document.getElementById('name').getClientRects().length`), 0);      // the old room for filming: no name in the picture
    // the header with its name: every button inside the window at any width, and nothing over anything else
    for (const w of [1920, 1600, 1440, 1421, 1420, 1366, 1280, 1279, 1200, 1100, 1024, 900, 820, 768]) {
      await b.size(w, Math.min(900, w)); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await sleep(250);
      const bad = await b.run(`(() => { document.getElementById('hidden').textContent = '12 quiet or finished, not shown'; if (document.querySelector('header').offsetHeight > (innerWidth < 1280 ? 95 : 44)) return ['the header grows'];
        const e = [...document.querySelectorAll('header > :not(nav), nav > *')].map(x => [x.id || x.className, x.getBoundingClientRect()]).filter(([, r]) => r.width), out = [];
        for (const [n, r] of e) if (r.left < 0 || r.right > innerWidth) out.push(n + ' leaves the window'); for (const [n, r] of e) for (const [m, q] of e) if (n < m && r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5) out.push(n + ' on ' + m); if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls');
        const name = document.getElementById('name').getBoundingClientRect(), s = document.getElementById('source').getBoundingClientRect(); if (!name.width) out.push('no name'); else if (document.getElementById('hidden').scrollHeight > document.getElementById('hidden').clientHeight + 1) out.push('the line about cats not shown is cut'); else if (name.left < s.right || name.left - s.right > 30) out.push('the name is not beside the label'); return out; })()`);
      assert.deepEqual(bad, [], 'the header at ' + w);
    }
    // the Key: inside the window at any size, also at 200 % zoom, and readable to its last line
    for (const [w, h] of [[400, 700], [620, 700], [640, 360], [700, 700], [771, 700], [853, 480], [960, 540], [1024, 768], [1200, 600], [1279, 720], [1280, 720], [1366, 600], [1600, 900]]) {
      await b.size(w, h); await b.go(PAGE + '?sample&motion&wide'); await b.run(`document.getElementById('key').open = true`); await sleep(200);
      assert.deepEqual(await b.run(`(() => { const m = document.getElementById('marks'), r = m.getBoundingClientRect(), head = document.querySelector('header').getBoundingClientRect(); m.scrollTop = 1e6; return [r.left >= 0 && r.right <= innerWidth + 0.5, r.top >= head.bottom - 1, document.getElementById('credit').getBoundingClientRect().bottom <= Math.min(innerHeight, r.bottom) + 0.5, r.height > 90]; })()`), [true, true, true, true], `the Key at ${w} by ${h}`);
    }
    // the tour's paper covers no cat, in none of its steps
    for (const [w, h] of [[1280, 720], [1600, 900]]) { await b.size(w, h); await b.go(PAGE + '?sample&motion'); await press(b, '#btnTour'); for (let i = 1; i <= 6; i++) { await still(b);
      assert.deepEqual(await b.run(`(() => { const o = __office, t = document.getElementById('tour').getBoundingClientRect(); return [...o.office.cats.values()].filter(a => a.status === 'waiting').filter(a => { const v = o.camera.position.clone().set(a.x, 0.6, a.z).project(o.camera), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; return x > t.left && x < t.right && y > t.top && y < t.bottom; }).map(a => a.node.name); })()`), [], `step ${i} of the tour covers who waits, at ${w}`); await press(b, '#tour [data-do=next]'); } }
    assert.deepEqual(await b.run(`['seek', 'office', 'camera', 'controls', 'card', 'sheet', 'staff', 'tour', 'hold', 'view', 'run', 'stats'].filter(k => !(k in __office))`), []);
  });
  // made-up sessions through the real way in: a full house of 36, and one team of which everybody waits
  let nodes = []; const engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' } });
  try {
    await office(async b => {
      for (const [teams, waits] of [[4, (t, i) => (t + i) % 4 === 0], [1, () => true]]) {
        const now = Date.now(); let q = 0;
        nodes = [...Array(teams * 9).keys()].map(k => { const t = Math.floor(k / 9), i = k % 9, wait = i > 0 && waits(t, i); return { id: 'n' + k, parent: i ? 'n' + t * 9 : null, kind: i ? 'agent' : 'session', app: k % 3 ? 'claude' : 'codex', name: 'Made-up name ' + k, status: wait ? 'waiting' : 'working', tool: { name: 'Edit' }, startedAt: now - 6e5, lastEventAt: now, waitingSince: wait ? now - 1000 * (9 + 37 * q++) : null, endedAt: null }; });
        await b.size(1080, 1920); await b.go(PAGE + '?motion'); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await sleep(4000);
        const m = await look(b, `${teams} full teams`, { room: true, says: 'LIVE' }); assert(m.tickets >= 8, 'tickets: ' + m.tickets);
      }
    });
  } finally { await engine.drop(); }
  ok(`tall, ${n} moments and papers in two sizes: SAMPLE (or LIVE) is in the frame at all times, no word stands where a clip is covered, no ticket on YOU, no card on its cat; the wall has the lettering from the settings`);
}

// the sounds themselves, and the way from an event to a sound, also while the tab is hidden and draws nothing
export async function sound(ok) {
  let nodes = []; const engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' } }), node = (id, status) => ({ id, parent: null, kind: 'session', app: 'claude', name: 'Made-up name ' + id, status, tool: null, startedAt: 1, lastEventAt: 2, waitingSince: status === 'waiting' ? Date.now() : null, endedAt: null });
  try {
    await office(async b => {
      await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); await b.run('import("/sound.js").then(() => 1)'); await sleep(200);
      assert.deepEqual(await b.run(`[__office.sound.on, !!__office.sound.ctx, document.getElementById('btnSound').getAttribute('aria-pressed'), document.getElementById('btnSound').hidden]`), [false, false, 'false', false]);
      const heard = await b.run(`(async () => { const { make } = await import('/sound.js'), out = {}; for (const kind of ['knock', 'done', 'failed']) { const c = new OfflineAudioContext(1, 48000 * 1.5, 48000); make(c, kind, 0); const d = (await c.startRendering()).getChannelData(0); let peak = 0, end = 0, cross = 0, sum = 0; d.forEach((v, i) => { peak = Math.max(peak, Math.abs(v)); if (Math.abs(v) > 0.002) end = i / 48000; if (i && v * d[i - 1] < 0) cross++; sum += v * v; }); out[kind] = { peak, end, loud: Math.sqrt(sum / (end * 48000)) }; } return out; })()`);
      for (const [k, h] of Object.entries(heard)) assert(h.peak > 0.05 && h.peak < 0.5 && h.end < 1 && h.loud < 0.12, k + JSON.stringify(h));
      nodes = [node('a', 'working'), node('b', 'working'), node('c', 'working')];
      await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await sleep(900);
      const at = await b.run(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('btnSound').getBoundingClientRect())`);
      const click = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(300); };
      await click(...at); assert.deepEqual(await b.run('[__office.sound.on, __office.sound.ready, __office.sound.played.length]'), [true, true, 0]);
      await b.run('window.requestAnimationFrame = () => 0'); // one picture may still be on its way
      let drawn = -1; for (let now; (now = await b.run('__office.stats().drawn')) !== drawn; await sleep(800)) drawn = now;
      nodes = ['a', 'b', 'c'].map(id => node(id, 'waiting')); engine.push(); await sleep(1000);
      assert.deepEqual(await b.run('[__office.sound.played, __office.stats().drawn]'), [['knock'], drawn], 'a hidden tab knocks once for three cats');
      await b.go(PAGE + '?motion'); await sleep(600); assert.deepEqual(await b.run('[__office.sound.on, __office.sound.played.length]'), [true, 0]);      // remembered; those who wait already do not knock again
      if (!(await b.run('__office.sound.ready'))) { await click(800, 450); assert(await b.run('__office.sound.ready')); }
      await click(...await b.run(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('btnSound').getBoundingClientRect())`)); assert.equal(await b.run(`localStorage.getItem('office.sound')`), 'off');
      nodes = nodes.map(n => ({ ...n, status: 'failed', waitingSince: null })); engine.push(); await sleep(600); assert.equal(await b.run('__office.sound.played.length'), 0);
      ok(`sound in the browser: no sound is made before the switch; three cats at once knock once, in a tab that draws nothing; the switch is remembered; each is over in ${Math.max(...Object.values(heard).map(h => h.end)).toFixed(1)} s and no louder than ${Math.max(...Object.values(heard).map(h => h.peak)).toFixed(2)} of 1`);
    });
  } finally { await engine.drop(); }
}

// The live page against a made-up engine that says something only when something has changed, as the real one does
const WAITS = `[...document.querySelectorAll('#staff .when')].map(e => e.textContent)`, seconds = s => s.split(':').reduce((a, v) => a * 60 + Number(v), 0);
export async function live(ok) {
  const since = Date.now() - 100e3, person = (id, parent, status, more) => ({ id, parent, kind: 'session', app: 'claude', name: 'Made-up ' + id, status, tool: null, startedAt: since - 9e5, lastEventAt: since, waitingSince: status === 'waiting' ? since : null, endedAt: null, ...more });
  let nodes = [person('a', null, 'waiting')]; const engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' } });
  try {
    await office(async (b, app) => {
      const right = async (what, at = Date.now()) => { await sleep(300); at = at || Date.now(); const [w] = await b.run(WAITS), off = (at - since) / 1000 - seconds(w); assert(Math.abs(off) < 2.5, `${what}: a wait of ${Math.round((at - since) / 1000)} s is shown as ${w}`); return w; };
      await b.size(1600, 900); await b.go(PAGE); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE); await sleep(5000);
      await b.go(PAGE); await sleep(700); await press(b, '#btnStaff'); await right('after a reload', 0);
      await sleep(3500); const end = Date.now(); await engine.drop(); await sleep(1200); await right('the engine has gone', end);
      const said = await b.run(`document.getElementById('lostSince').textContent`), hm = t => new Date(t).toTimeString().slice(0, 5); assert([end - 1500, end, end + 1500].some(t => said === 'NO DATA SINCE ' + hm(t)), said);
      await engine.listen(); await sleep(4500); await right('the engine is back', 0); await sleep(2500); const last = Date.now(); app.kill(); await sleep(1500); await right('the office itself has stopped', last); await sleep(3500); await right('and some time later', last);
      await press(b, '#staff .shut'); await sleep(300); await b.run(`__office.sheet.open || document.getElementById('btnConnect').click()`); await sleep(900); const says = await b.run(`document.getElementById('sheet').textContent`); assert.match(says, /The office has stopped/); assert(!/engine is not answering|engine does/i.test(says), 'the panel blames the engine: ' + says);
      ok('the wait clock is right after a reload, stays at the last contact when the engine or the office itself goes away, and is right again after it');
    });
  } finally { await engine.drop().catch(() => {}); }
}

// Where the keyboard is, what Escape shuts, and that names stay off for who switched them off
export async function hands(ok) {
  let nodes = [1, 2, 3].map(i => ({ id: 'n' + i, parent: null, kind: 'session', app: 'claude', name: 'Made-up name ' + i, status: 'working', tool: null, startedAt: Date.now() - 6e5, lastEventAt: Date.now(), waitingSince: null, endedAt: null }));
  const engine = await standin(58476, { nodes: () => nodes });
  try {
    await office(async b => {
      const key = async (k, code) => { for (const type of ['rawKeyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code }); await sleep(150); }, at = () => b.run(`(e => e === document.body ? 'nowhere' : e.id || e.dataset.key || e.parentElement.id + (e.dataset.id ? ' button' : ''))(document.activeElement)`), names = () => b.run(`[__office.stats().names, document.getElementById('btnNames').getAttribute('aria-pressed') === 'true', document.getElementById('labels').textContent.includes('Made-up name')]`);
      await b.size(1600, 900); await b.go(PAGE + '?motion'); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await sleep(1500);
      // nothing is connected, so the panel came by itself: Escape shuts it, wherever the keyboard is
      assert.equal(await b.run('__office.sheet.open'), true); assert.equal(await at(), 'nowhere'); await key('Escape', 27); assert.equal(await b.run('__office.sheet.open'), false, 'Escape leaves a panel open that came by itself');
      await b.run(`document.getElementById('btnConnect').focus(); document.getElementById('btnConnect').click()`); await sleep(400); await press(b, '[data-key=install-claude]'); await sleep(500); await b.run(`document.querySelector('#sheet pre').focus()`);
      await b.run(`__office.sheet.html = null; __office.sheet.draw()`); assert.equal(await at(), 'pre-claude', 'the preview loses the keyboard when the panel is drawn again'); await key('Escape', 27); assert.equal(await b.run('__office.sheet.open'), false); assert.equal(await at(), 'btnConnect');
      // the tour, with names switched off during it, and with names off before it
      assert.deepEqual(await names(), [true, true, true]); await b.run(`document.getElementById('btnTour').focus(); document.getElementById('btnTour').click()`); await sleep(300); await press(b, '#btnNames'); await key('Escape', 27); await sleep(900); assert.deepEqual(await names(), [false, false, false], 'names came back after the tour'); assert.equal(await at(), 'btnTour');
      await press(b, '#btnTour'); await sleep(300); assert.deepEqual((await names()).slice(0, 2), [true, true]); await press(b, '#tour .skip'); await sleep(900); assert.deepEqual(await names(), [false, false, false]); await press(b, '#btnNames');
      // a card and Connect both open: Escape shuts the one the keyboard is in, and never takes the keyboard out of an open panel
      await b.run(`document.getElementById('btnConnect').focus(); document.getElementById('btnConnect').click()`); await sleep(400); await b.run(`__office.card.open([...__office.office.cats.keys()][0]); document.querySelector('#sheet [data-key=check]').focus()`); assert.equal(await at(), 'check');
      const both = () => b.run('[__office.sheet.open, __office.card.id !== null]'); assert.deepEqual(await both(), [true, true]); await key('Escape', 27); assert.deepEqual(await both(), [false, true], 'Escape shuts the card while the keyboard is in the panel'); assert.equal(await at(), 'btnConnect'); await key('Escape', 27); assert.deepEqual(await both(), [false, false]);
      // the session of an open card ends, and its cat goes
      await b.run(`__office.card.open([...__office.office.cats.keys()][1])`); assert.equal(await at(), 'card'); nodes = nodes.filter(n => n.id !== 'n2'); engine.push(); await sleep(1200); assert.equal(await b.run('__office.card.id'), null); assert.match(await at(), /^cats button$/);
      await b.size(720, 1280); await sleep(400); for (const [open, shut] of [['btnConnect', '#sheet .shut'], ['btnStaff', '#staff .shut'], ['btnTour', '#tour .skip']]) { await press(b, '#btnMenu'); await b.run(`document.getElementById('${open}').focus()`); await press(b, '#' + open); await sleep(400); await b.run(`document.querySelector('${shut}').focus()`); await press(b, shut); await sleep(300); assert.equal(await at(), 'btnMenu', open + ', tall'); }
      // the backup's file name can be read: ink on paper, wide and tall
      for (const [w, h, tool] of [[1600, 900, 'claude'], [720, 1280, 'codex']]) { await b.size(w, h); await b.go(PAGE + '?motion'); await sleep(700); engine.at.codex.hooks = 'partial'; await b.run(`__office.sheet.open || document.getElementById('btnConnect').click()`); await sleep(500); if (tool === 'codex') assert.match(await b.run(`document.getElementById('sheet').textContent`), /moved or replaced since you connected/); await press(b, `[data-key=install-${tool}]`); await sleep(500); await press(b, `[data-key=press-${tool}]`); await sleep(900);
        const [said, ink, paper, wide] = await b.run(`(e => [e.textContent, getComputedStyle(e).color, getComputedStyle(document.getElementById('sheet')).backgroundColor, e.getBoundingClientRect().right <= innerWidth])(document.querySelector('#sheet code.name'))`), light = c => c.match(/\d+/g).slice(0, 3).reduce((s, v) => s + Number(v), 0);
        assert.match(said, /\.bak-/); assert(Math.abs(light(ink) - light(paper)) > 300 && wide, `the backup's name cannot be read at ${w}: ${ink} on ${paper}`); }
      ok('the name of the backup can be read, wide and tall');
      // the first visit: connected from the welcome, and the page loaded again without closing it
      const room = () => b.run(`[document.getElementById('source').textContent.trim(), __office.sheet.open, __office.sheet.first]`), again = async () => { await b.go(PAGE + '?motion'); await sleep(1500); };
      await b.size(1600, 900); engine.at.claude.hooks = engine.at.codex.hooks = 'missing'; engine.at.codex.reading = false; await b.run(`localStorage.removeItem('office.welcomed')`); await again(); assert.deepEqual(await room(), ['SAMPLE', true, true]); await again(); assert.deepEqual(await room(), ['SAMPLE', true, true]);
      await press(b, '[data-key=install-claude]'); await sleep(500); await press(b, '[data-key=press-claude]'); await sleep(900); assert.deepEqual([...await room(), await b.run(`document.querySelector('#sheet [data-key=live]').textContent`)], ['SAMPLE', true, true, 'Show my sessions']);
      await again(); assert.deepEqual(await room(), ['LIVE', false, false], 'the welcome and the sample come back although a tool is connected'); ok('after a tool was connected on the first visit, the page opens on the live room');
      ok('Escape shuts whatever is open, also a panel that came by itself; the keyboard keeps its place when a panel is drawn again, shut, or loses its cat; names switched off stay off after the tour');
    });
  } finally { await engine.drop(); }
}

export async function pageChecks(ok) {
  if (process.env.OFFICE_NO_BROWSER) return console.log('skip  the checks in a browser: OFFICE_NO_BROWSER is set');
  if (!installed()) return console.log('skip  the checks in a browser: no Chrome or Edge here (OFFICE_BROWSER can name one)');
  await sound(ok); await live(ok); await hands(ok); if (!process.env.ONLY_SOUND) await tall(ok);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await pageChecks(t => console.log('ok  ' + t));
