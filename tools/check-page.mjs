// What only a browser can measure, in the sample run: the tall picture made for clips. It needs Chrome or Edge, and
// starts an office of its own on a port of its own. Run by check.mjs, or alone: node tools/check-page.mjs
// One part of it, or some: node tools/check-page.mjs tall (or sound, live, hands, door, card, corners, pantry, treats, slide, pad, moved, depth)
// On a machine that draws slowly everything here comes later, so nothing is looked at after a fixed time: `until` waits for a
// thing to be there, `comes` for a reading to be right, `frames` for the page to have drawn. To try that: OFFICE_SOFTWARE=1 OFFICE_SLOW=20
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { browser, guard, installed, started } from './shots.mjs';
import { standin } from './standin.mjs';
const PORT = 58475, PAGE = `http://127.0.0.1:${PORT}/`, here = path.dirname(fileURLToPath(import.meta.url)), sleep = ms => new Promise(r => setTimeout(r, ms));

export async function office(work) {
  const app = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: { ...process.env, OFFICE_PORT: String(PORT), OFFICE_DASHBOARD: 'http://127.0.0.1:58476', OFFICE_START_ENGINE: '0', OFFICE_SIGN: 'THE NIGHT SHIFT' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let b; started.add(app);
  try { await new Promise((r, no) => { app.on('exit', () => { started.delete(app); no(new Error('the office did not start')); }); app.stdout.on('data', d => { if (String(d).includes('cats on the clock: ')) r(); }); }); b = await browser(); await work(b, app); assert.deepEqual([...new Set(b.log)].filter(m => !(app.killed && m.startsWith('Failed to load resource'))), [], 'the page complained'); }
  finally { await b?.close(); app.kill(); }
}
const MOST = 40000;
const until = async (b, js, what = js, most = MOST) => { for (const end = Date.now() + most; !(await b.run(`!!(${js})`)); await sleep(40)) if (Date.now() > end) throw new Error('never came: ' + what); };
const comes = async (read, want, what, most = MOST) => { let is; for (const end = Date.now() + most; !isDeepStrictEqual(is = await read(), want) && Date.now() < end; await sleep(40)); assert.deepEqual(is, want, what); };
const frames = (b, n = 3) => b.run(`new Promise(r => { let n = ${n}; (function next() { n-- ? requestAnimationFrame(next) : r(); })(); })`);
// A second of the sample, held. Its clocks go on meanwhile, so that whoever is over or idle would go home while a slow machine is still
// looking: they stay longer by as much time as has gone since, and everybody who is there at that second stays there
const seek = (b, t) => b.run(`import('/sample.js').then(({ KEEP }) => { const o = __office; if (!o.stays) { const keep = o.stays = { ...KEEP }, was = o.seek; let from = null; o.seek = t => { from = null; was.call(o, t); from = performance.now(); };
  for (const k in keep) Object.defineProperty(KEEP, k, { get: () => keep[k] + (from === null ? 0 : performance.now() - from) }); } o.seek(${t}); o.run(); o.hold(); })`);
// A click and a tap as a hand makes them: it does not wait for the page between down and up. Sent one after the other, each waits for
// the page's answer, and on a slow machine that made a press of two seconds, which rightly is no click.
const clickAt = (b, x, y, window) => Promise.all(['mousePressed', 'mouseReleased'].map(type => b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }, window)));
const tapAt = (b, x, y) => Promise.all([['touchStart', [{ x, y }]], ['touchEnd', []]].map(([type, touchPoints]) => b.send('Input.dispatchTouchEvent', { type, touchPoints })));
// a cat of the pantry walks to a machine now and then. Whoever is to be clicked there sits, and does not get up in the next seconds
const sits = (b, name) => until(b, `(o => { const a = [...o.cats.values()].find(a => a.node.name === '${name}'); return a.status !== 'idle' || a.phase === 'there' && a.at.kind === 'pantry' && (o.visit ? o.visit.id !== a.node.id : o.hungry > 3); })(__office.office)`, name + ' sits');
// The picture to share before and after something is done, at one and the same instant: a second later the clock on the wall has moved
// on, or a cat has gone home. How many dots differ, and whether there is a picture at all. The third is of nothing done
const twoPhotos = (b, does) => b.run(`(() => { const o = __office, take = () => { const { room } = o.share.app.picture('wide'); return room.getContext('2d').getImageData(0, 0, room.width, room.height).data; }, unlike = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) n += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 6; return n; };
  const one = take(), same = take(); let ink = 0; for (let i = 0; i < one.length; i += 4) ink += one[i] > 60; ${does}; return [unlike(one, same), unlike(one, take()), ink > 1e5]; })()`);
const press = async (b, what) => { await until(b, `(e => e && !e.disabled)(document.querySelector('${what}'))`, what); await b.run(`document.querySelector('${what}').click()`); };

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
async function still(b, most = 60000) { let was = null; for (const end = Date.now() + most; Date.now() < end; await sleep(250)) { await frames(b); const is = await b.run(PLACES); if (is === was && !(await b.run('__office.moving'))) return; was = is; } }
// Letters as wide as those of a Linux that has none of the page's own (DejaVu Sans), on any machine: there words take the most room
const widen = b => b.run(`(() => { const e = document.createElement('b'), s = document.createElement('style'); e.textContent = 'Back to the whole office'; e.style.cssText = 'position: fixed; font-weight: 600; font-size: 14px; white-space: nowrap'; document.body.append(e); s.textContent = '* { letter-spacing: ' + Math.max(0, (189.5 - e.getBoundingClientRect().width) / 24 / 14).toFixed(3) + 'em }'; e.remove(); document.head.append(s); })()`);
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
      for (const name of ['Opening hours', 'Packing list', 'Checkout form', 'Garden journal']) { await b.run(`(() => { const o = __office; o.card.open([...o.office.cats].find(([, a]) => a.node.name === '${name}')[0]); })()`); await until(b, `!document.getElementById('card').hidden`); await sleep(1300); assert((await look(b, `${size}, the card of ${name}`)).card, 'no card'); await b.run('__office.card.close()'); await sleep(1100); }
      await press(b, '#btnStaff'); await until(b, `!document.getElementById('staff').hidden`); await sleep(1200); await look(b, size + ', the staff list'); await press(b, '#staff .shut');
      // a sheet that grows a little at a time: the room makes way for all of it
      await b.run(`(async () => { const s = document.getElementById('sheet'), e = document.createElement('div'); e.id = 'grows'; document.getElementById('btnConnect').click(); await new Promise(r => setTimeout(r, 600)); for (let i = 0; i < 1000 && !__office.sheet.info; i++) await new Promise(r => setTimeout(r, 40)); s.append(e); for (let i = 1; i <= 40; i++) { e.style.height = i * 4 + 'px'; await new Promise(r => setTimeout(r, 40)); } })()`); await sleep(1300);
      { await still(b); const m = await b.run(`[Math.max(...[...document.querySelectorAll('.label.ticket')].map(e => e.getBoundingClientRect().bottom)), document.getElementById('sheet').getBoundingClientRect().top, !!document.getElementById('grows')]`); assert(m[0] <= m[1] + 1, size + ': the tickets are under a sheet that grew: ' + m); }
      await press(b, '#sheet .shut'); await sleep(300);
      await press(b, '#btnConnect'); await until(b, '__office.sheet.open && __office.sheet.info'); await sleep(1500); await look(b, size + ', Connect'); await press(b, '#sheet .shut');
      await b.run(`document.getElementById('btnMenu').click(); document.getElementById('key').open = true`); await sleep(300); await look(b, size + ', the menu with the Key'); await press(b, '#btnMenu');
      await press(b, '#btnTour'); for (let i = 1; i <= 9; i++) { await sleep(1200); const m = await look(b, `${size}, step ${i} of the tour`); if (i === 5) assert(m.says.filter(s => s[2].includes('ticket')).length === 3); if (i < 9) await press(b, '#tour [data-do=next]'); } await press(b, '#tour .skip');
    }
    // a sheet of any height: it leaves the room its place and scrolls, and no ticket hangs under it, also where other letters make
    // the tickets so wide that they do not fit side by side (Linux without these fonts)
    for (const [w, h] of [[720, 1280], [390, 844]]) {
      await b.size(w, h); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6);
      await b.run(`(() => { const s = document.createElement('style'); s.textContent = '.wider .label.ticket b { letter-spacing: 2px }'; document.head.append(s); document.getElementById('btnConnect').click(); })()`);
      for (const [more, letters] of [[0, 0], [160, 0], [160, 2], [900, 2], [900, 0]]) {
        await until(b, '__office.sheet.open && __office.sheet.info'); await b.run(`(() => { document.body.classList.toggle('wider', ${letters > 0}); const s = document.getElementById('sheet'), e = document.getElementById('grows') ?? Object.assign(document.createElement('div'), { id: 'grows' }); s.append(e); e.style.height = '${more}px'; })()`); await sleep(1100); await still(b);      // a ticket is measured again when its clock ticks
       
        const [n, high, low, head, top, ends] = await b.run(`(() => { const t = [...document.querySelectorAll('.label.ticket')].map(e => e.getBoundingClientRect()), s = document.getElementById('sheet'), at = s.getBoundingClientRect().top; s.scrollTop = 1e6; const last = document.getElementById('grows').getBoundingClientRect().bottom <= innerHeight; s.scrollTop = 0; return [t.length, Math.min(...t.map(r => r.top)), Math.max(...t.map(r => r.bottom)), document.querySelector('header').getBoundingClientRect().bottom, at, last]; })()`);
        assert(n === 3 && high > head && low <= top && ends, `${w} by ${h}, a sheet ${more} higher, letters ${letters} apart: ${n} tickets from ${high} to ${low}, between ${head} and ${top}; its end can be read: ${ends}`);
      }
    }
    // no lead's name is cut short while the floor beside it is bare: only where its card reaches the part a clip covers. The word for a state is never cut
    for (const [w, h] of [[360, 640], [360, 740], [390, 844], [720, 1280]]) { await b.size(w, h); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); 
      const whole = async letters => { await until(b, `document.querySelectorAll('.label.card.lead b').length === 4`, 'four names of leads'); await still(b); const cut = await b.run(`[...document.querySelectorAll('.label.card.lead b')].map(e => [e.textContent, e.scrollWidth - e.clientWidth, Math.round(innerWidth * ${SAFE.right} - e.closest('.label').getBoundingClientRect().right)])`); assert(cut.every(c => c[1] <= 1 || c[2] < 8), `a name is cut beside bare floor at ${w} by ${h}, ${letters}: ${cut}`); };
      const names = () => b.run(`document.getElementById('btnNames').click()`); await whole('its own letters'); await names(); await until(b, `!document.querySelector('.label.card.lead b')`, 'no names'); await widen(b); await names(); await whole('wide letters');
      const words = await b.run(`(() => { const s = document.createElement('style'); s.textContent = '.label.card span { letter-spacing: 1.5px }'; document.head.append(s); return [...document.querySelectorAll('.label.failed span.s, .label.done span.s')].map(e => [e.textContent, e.scrollWidth - e.clientWidth]); })()`); assert(words.length && words.every(c => c[1] <= 1), `the word for a state is cut at ${w}: ${words}`); }
    await b.size(720, 1280); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6);
    // the setting reaches the wall, as paint and as nothing else, and the paper is explained and said in words
    await comes(() => b.run('__office.office.sign'), 'THE NIGHT SHIFT'); assert.equal(await b.run(`document.documentElement.outerHTML.includes('NIGHT SHIFT')`), false);
    assert(await b.run(`document.getElementById('marks').textContent.includes('One bundle: up to 100 thousand')`)); await b.run(`(() => { const o = __office; o.card.open([...o.office.cats].find(([, a]) => a.node.name === 'Checkout form')[0]); })()`);
    await until(b, `/Tokens used\\s*about [\\d.]+ million/.test(document.getElementById('card').textContent)`, 'the tokens in words'); await b.run('__office.card.close()');
    await b.size(1600, 900); await b.go(PAGE + '?sample&motion&tall'); await seek(b, 39.6); await sleep(600); await look(b, '?tall in a wide window', { room: true });
    await b.go(PAGE + '?sample&motion'); assert.equal(await b.run(`document.body.classList.contains('tall') + __office.office.plan.name`), 'falsewide');
    await b.size(720, 1280); await b.go(PAGE + '?sample&motion&wide'); assert.equal(await b.run(`document.body.classList.contains('tall') + __office.office.plan.name`), 'falsewide');
    assert.equal(await b.run(`document.getElementById('name').getClientRects().length`), 0);      // the old room for filming: no name in the picture
    // the header with its name: every button inside the window at any width, and nothing over anything else
    for (const w of [1920, 1600, 1440, 1421, 1420, 1366, 1280, 1279, 1200, 1100, 1024, 900, 820, 768]) {
      await b.size(w, Math.min(900, w)); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await frames(b);
      const bad = await b.run(`(() => { document.getElementById('hidden').textContent = '12 quiet or finished, not shown'; 
        // one line where the words fit on one, with two short ones for the cats not shown; two where they do not
        const h = document.querySelector('header'), gap = parseFloat(getComputedStyle(h).columnGap), need = [...h.children].map(x => x.id === 'hidden' ? parseFloat(getComputedStyle(x).flexBasis) : x.tagName === 'NAV' ? [...x.children].reduce((s, c) => s + (c.offsetWidth && c.offsetWidth + 2), 0) : x.offsetWidth).filter(Boolean).reduce((s, v) => s + v + gap, 28 - gap);
        if (h.offsetHeight > (innerWidth < 1280 || need > innerWidth ? 105 : 44)) return ['the header is ' + h.offsetHeight + ' high, its words need ' + need];
        const e = [...document.querySelectorAll('header > :not(nav), nav > *')].map(x => [x.id || x.className, x.getBoundingClientRect()]).filter(([, r]) => r.width), out = [];
        for (const [n, r] of e) if (r.left < 0 || r.right > innerWidth) out.push(n + ' leaves the window'); for (const [n, r] of e) for (const [m, q] of e) if (n < m && r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5) out.push(n + ' on ' + m); if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls');
        const name = document.getElementById('name').getBoundingClientRect(), s = document.getElementById('source').getBoundingClientRect(); if (!name.width) out.push('no name'); else if (document.getElementById('hidden').scrollHeight > document.getElementById('hidden').clientHeight + 1) out.push('the line about cats not shown is cut'); else if (name.left < s.right || name.left - s.right > 30) out.push('the name is not beside the label'); return out; })()`);
      assert.deepEqual(bad, [], 'the header at ' + w);
    }
    // narrower than that its buttons stand closer together, or take a second line: none of them is outside the window, with wide letters neither
    await b.size(700, 700); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6);
    for (const letters of ['its own letters', 'wide letters']) { if (letters === 'wide letters') await widen(b); for (const w of [620, 640, 660, 680, 700, 720, 739, 740, 768, 819, 820]) for (const h of [360, w, w + 80]) { await b.size(w, h); await frames(b); assert.deepEqual(await b.run(`[...document.querySelectorAll('header > :not(nav), nav > *')].map(e => [e.id || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < 0 || r.right > innerWidth || r.top < 0)).map(([n]) => n)`), [], `outside the window at ${w} by ${h}, ${letters}`); } }
    // the Key: inside the window at any size, also at 200 % zoom, and readable to its last line
    for (const [w, h] of [[400, 700], [620, 700], [640, 360], [700, 700], [771, 700], [853, 480], [960, 540], [1024, 768], [1200, 600], [1279, 720], [1280, 720], [1366, 600], [1600, 900]]) {
      // at once when it opens, and still when the header has become another line higher
      await b.size(w, h); await b.go(PAGE + '?sample&motion&wide'); for (const higher of [0, 30]) assert.deepEqual(await b.run(`(() => { document.querySelector('header').style.paddingBottom = '${higher || ''}' && '${higher}px'; document.getElementById('key').open = true; const m = document.getElementById('marks'), r = m.getBoundingClientRect(), head = document.querySelector('header').getBoundingClientRect(); m.scrollTop = 1e6; return [r.left >= 0 && r.right <= innerWidth + 0.5, r.top >= head.bottom - 1, document.getElementById('credit').getBoundingClientRect().bottom <= Math.min(innerHeight, r.bottom) + 0.5, r.height > (${higher} ? 60 : 90)]; })()`), [true, true, true, true], `the Key at ${w} by ${h}, the header ${higher} higher`);
      await comes(() => b.run(`parseFloat(document.body.style.getPropertyValue('--under')) - Math.round(document.querySelector('header').offsetHeight)`), 0, 'the papers do not follow the header');
    }
    // the tour's paper covers no cat, in none of its steps
    for (const [w, h] of [[1280, 720], [1600, 900]]) { await b.size(w, h); await b.go(PAGE + '?sample&motion'); await press(b, '#btnTour'); for (let i = 1; i <= 7; i++) { await still(b);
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
        await b.size(1080, 1920); await b.go(PAGE + '?motion'); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await until(b, `document.querySelectorAll('.label.ticket').length >= 8`, 'eight tickets'); await sleep(2500);
        const m = await look(b, `${teams} full teams`, { room: true, says: 'LIVE' }); assert(m.tickets >= 8, 'tickets: ' + m.tickets);
        for (const [w, h] of [[1600, 900], [1366, 768], [1000, 800], [700, 700]]) {      // the same queue in the wide view: every wait is in the window, none on YOU, none on another
          await b.size(w, h); await b.go(PAGE + '?motion'); await until(b, `document.querySelectorAll('.label.ticket').length >= 8`, 'eight tickets, wide'); await sleep(2500); await still(b);
          const { says, sign } = await b.run(MEASURE), all = says.filter(s => s[2].includes('ticket')).map(s => s[1]), on = (p, q) => p[0] < q[2] - 0.002 && q[0] < p[2] - 0.002 && p[1] < q[3] - 0.002 && q[1] < p[3] - 0.002;
          assert(all.length >= 8 && all.every((p, i) => p[0] >= 0 && p[2] <= 1 && p[3] <= 1 && !on(p, sign) && !all.some((q, k) => k < i && on(p, q))), `${teams} teams, ${w} by ${h}: a ticket is on YOU, on another or outside`);
        }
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
      await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); await until(b, '__office.sound', 'the switch, which comes a little after the page');
      assert.deepEqual(await b.run(`[__office.sound.on, !!__office.sound.ctx, document.getElementById('btnSound').getAttribute('aria-pressed'), document.getElementById('btnSound').hidden]`), [false, false, 'false', false]);
      const heard = await b.run(`(async () => { const { make } = await import('/sound.js'), out = {}; for (const name of ['notes knock', 'notes answered', 'notes done', 'notes failed', 'cat knock', 'cat answered', 'cat done', 'cat failed']) { const [set, kind] = name.split(' '), c = new OfflineAudioContext(1, 48000 * 1.5, 48000); make(c, kind, 0, c.destination, set); const d = (await c.startRendering()).getChannelData(0); let peak = 0, end = 0, cross = 0, sum = 0; d.forEach((v, i) => { peak = Math.max(peak, Math.abs(v)); if (Math.abs(v) > 0.002) end = i / 48000; if (i && v * d[i - 1] < 0) cross++; sum += v * v; }); out[name] = { peak, end, cross, loud: Math.sqrt(sum / (end * 48000)) }; } return out; })()`);
      for (const [k, h] of Object.entries(heard)) assert(h.peak > 0.05 && h.peak < 0.5 && h.end < 1 && h.loud < 0.12, k + JSON.stringify(h)); assert.equal(new Set(['knock', 'answered', 'done', 'failed'].map(k => JSON.stringify(heard['cat ' + k]))).size, 4, 'two of the cat\'s sounds are the same');
      // the two toys: softer than the softest of the eight, at their peak and as a whole, and over sooner than a second
      const toys = await b.run(`(async () => { const { toy } = await import('/sound.js'), out = {}; for (const name of ['notes drop', 'cat drop', 'notes yum', 'cat yum']) { const [set, kind] = name.split(' '), c = new OfflineAudioContext(1, 48000 * 1.5, 48000); toy(c, kind, 0, c.destination, set); const d = (await c.startRendering()).getChannelData(0); let peak = 0, end = 0, sum = 0; d.forEach((v, i) => { peak = Math.max(peak, Math.abs(v)); if (Math.abs(v) > 0.002) end = i / 48000; sum += v * v; }); out[name] = { peak, end, loud: end && Math.sqrt(sum / (end * 48000)) }; } return out; })()`), least = k => Math.min(...Object.values(heard).map(h => h[k]));
      for (const k of ['notes drop', 'cat drop', 'cat yum']) assert(toys[k].peak > 0.02 && toys[k].peak < 0.85 * least('peak') && toys[k].loud < 0.5 * least('loud') && toys[k].end < 0.6, k + JSON.stringify([toys[k], least('peak'), least('loud')])); assert.equal(toys['notes yum'].peak, 0, 'a bite in the set of notes');
      // the choice of a set is in the Key; it does not switch anything on
      await b.run(`document.getElementById('key').open = true`); assert.match(await b.run(`document.getElementById('sounds').innerText`), /Knocking/); await press(b, '[data-set=cat]'); assert.match(await b.run(`document.getElementById('sounds').innerText`), /A meow[^]*trill[^]*purr[^]*mew/); assert.deepEqual(await b.run(`[__office.sound.voice, localStorage.getItem('office.sounds'), __office.sound.on, !!__office.sound.ctx]`), ['cat', 'cat', false, false]); await b.run(`document.getElementById('key').open = false`);
      nodes = [node('a', 'working'), node('b', 'working'), node('c', 'working')];
      await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await until(b, '__office.sound && __office.office.cats.size === 3', 'three cats and the switch'); await frames(b);
      const at = await b.run(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('btnSound').getBoundingClientRect())`);
      const click = async (x, y) => { await clickAt(b, x, y); await sleep(300); };
      await click(...at); await comes(() => b.run('[__office.sound.on, __office.sound.ready, __office.sound.played.length]'), [true, true, 0]);
      await b.run('window.requestAnimationFrame = () => 0'); // one picture may still be on its way
      let drawn = -1; for (let now; (now = await b.run('__office.stats().drawn')) !== drawn; await sleep(800)) drawn = now;
      nodes = ['a', 'b', 'c'].map(id => node(id, 'waiting')); engine.push(); await until(b, '__office.sound.played.length', 'the knock'); await sleep(1000);
      assert.deepEqual(await b.run('[__office.sound.played, __office.stats().drawn]'), [['knock'], drawn], 'a hidden tab knocks once for three cats');
      await b.go(PAGE + '?motion'); await until(b, '__office.sound && __office.office.cats.size === 3', 'three cats and the switch'); await sleep(600); assert.deepEqual(await b.run('[__office.sound.on, __office.sound.voice, __office.sound.played.length]'), [true, 'cat', 0]);      // remembered; those who wait already do not knock again
      if (!(await b.run('__office.sound.ready'))) { await click(800, 450); await until(b, '__office.sound.ready'); }
      await click(...await b.run(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('btnSound').getBoundingClientRect())`)); await comes(() => b.run(`localStorage.getItem('office.sound')`), 'off');
      nodes = nodes.map(n => ({ ...n, status: 'failed', waitingSince: null })); engine.push(); await until(b, `[...__office.office.cats.values()].every(a => a.node.status === 'failed')`, 'three failures'); await sleep(600); assert.equal(await b.run('__office.sound.played.length'), 0);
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
      // at: when the clock has to stand. Without it, now; the time of one reading is not known better than it took. noticed: by then the
      // page has seen that its own office is gone; nobody else can tell it, and a slow page sees it seconds later. late: how long the last
      // list lay there before a busy page took it up, measured here; the page's clock is behind by that much until the next list
      const right = async (what, at, noticed = at) => { await frames(b); let w, late, real, off; for (const end = Date.now() + MOST; ; await sleep(100)) { const from = Date.now(); [[w], late] = await b.run(`[${WAITS}, window.late]`); real = ((at ?? (from + Date.now()) / 2) - since) / 1000; off = w ? Math.max(real - late / 1000 - seconds(w), seconds(w) - (at ? (noticed - since) / 1000 : real)) : 1e9; if (off < 2.5) return; if (Date.now() > end) assert.fail(`${what}: a wait of ${Math.round(real)} s is shown as ${w}, the list was taken up ${late} ms late`); } };
      await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(E => { window.EventSource = class extends E { constructor(...a) { super(...a); this.addEventListener('state', e => { window.late = Math.max(0, Date.now() - JSON.parse(e.data).now); }); } }; })(EventSource)` });
      await b.size(1600, 900); await b.go(PAGE); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE); await until(b, '__office.office.cats.size', 'the cat'); await sleep(5000);
      await b.go(PAGE); await until(b, '__office.office.cats.size', 'the cat'); await press(b, '#btnStaff'); await right('after a reload');
      await sleep(3500); const end = Date.now(); await engine.drop(); await until(b, `document.getElementById('source').textContent.trim() === 'DISCONNECTED'`, 'DISCONNECTED'); await sleep(1200); await right('the engine has gone', end);
      const said = await b.run(`document.getElementById('lostSince').textContent`), hm = t => new Date(t).toTimeString().slice(0, 5); assert([end - 1500, end, end + 1500].some(t => said === 'NO DATA SINCE ' + hm(t)), said);
      await engine.listen(); await until(b, `document.getElementById('source').textContent.trim() === 'LIVE'`, 'LIVE again'); await right('the engine is back'); await sleep(2500); const last = Date.now(); app.kill(); await until(b, `document.getElementById('source').textContent.trim() === 'DISCONNECTED'`, 'DISCONNECTED again'); const seen = Date.now(); await sleep(1500); await right('the office itself has stopped', last, seen); await sleep(3500); await right('and some time later', last, seen);
      await press(b, '#staff .shut'); await sleep(300); await b.run(`__office.sheet.open || document.getElementById('btnConnect').click()`); await until(b, `/The office has stopped/.test(document.getElementById('sheet').textContent)`, 'The office has stopped'); const says = await b.run(`document.getElementById('sheet').textContent`); assert(!/engine is not answering|engine does/i.test(says), 'the panel blames the engine: ' + says);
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
      const key = async (k, code) => { for (const type of ['rawKeyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code }); await frames(b); }, known = () => until(b, '__office.sheet.open && __office.sheet.info?.tools', 'the panel with both tools'), at = () => b.run(`(e => e === document.body ? 'nowhere' : e.id || e.dataset.key || e.parentElement.id + (e.dataset.id ? ' button' : ''))(document.activeElement)`), names = () => b.run(`[__office.stats().names, document.getElementById('btnNames').getAttribute('aria-pressed') === 'true', document.getElementById('labels').textContent.includes('Made-up name')]`);
      // The stand-in shares this program's thread, and the office waits four seconds for an engine. On a slow machine it is late now and then: the
      // panel says so and still has its button, which is pressed again, as a person would
      const late = async (what, i) => { const said = await b.run(`document.querySelector('#sheet .bad')?.textContent`); assert(i < 6 && /^The engine (did not answer|is not ready)\./.test(said), `${what}: ${said}`); };
      const plan = async tool => { for (let i = 1; ; i++) { await press(b, `[data-key=install-${tool}]`); await until(b, `document.querySelector('[data-key=press-${tool}], #sheet .bad')`, 'what will change'); if (await b.run(`!!document.querySelector('[data-key=press-${tool}]')`)) return; await late('what will change', i); } };
      const connect = async (tool, done, what) => { for (let i = 1; ; i++) { await plan(tool); await press(b, `[data-key=press-${tool}]`); await until(b, `(${done}) || document.querySelector('#sheet .bad')`, what); if (await b.run(`!!(${done})`)) return; await late(what, i); } };
      await b.size(1600, 900); await b.go(PAGE + '?motion'); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion');
      // nothing is connected, so the panel comes by itself: Escape shuts it, wherever the keyboard is
      await known(); await until(b, `__office.office.cats.size === 3 && document.getElementById('labels').textContent.includes('Made-up name')`, 'three cats with their names'); assert.equal(await at(), 'nowhere'); await key('Escape', 27); assert.equal(await b.run('__office.sheet.open'), false, 'Escape leaves a panel open that came by itself');
      await b.run(`document.getElementById('btnConnect').focus(); document.getElementById('btnConnect').click()`); await known(); await plan('claude'); await b.run(`document.querySelector('#sheet pre').focus()`);
      await b.run(`__office.sheet.html = null; __office.sheet.draw()`); assert.equal(await at(), 'pre-claude', 'the preview loses the keyboard when the panel is drawn again'); await key('Escape', 27); assert.equal(await b.run('__office.sheet.open'), false); assert.equal(await at(), 'btnConnect');
      // the tour, with names switched off during it, and with names off before it
      assert.deepEqual(await names(), [true, true, true]); await b.run(`document.getElementById('btnTour').focus(); document.getElementById('btnTour').click()`); await until(b, `!document.getElementById('tour').hidden`, 'the tour'); await press(b, '#btnNames'); await key('Escape', 27); await sleep(900); await frames(b); await comes(names, [false, false, false], 'names came back after the tour'); assert.equal(await at(), 'btnTour');
      await press(b, '#btnTour'); await comes(async () => (await names()).slice(0, 2), [true, true]); await press(b, '#tour .skip'); await sleep(900); await frames(b); await comes(names, [false, false, false]); await press(b, '#btnNames');
      // a card and Connect both open: Escape shuts the one the keyboard is in, and never takes the keyboard out of an open panel
      await b.run(`document.getElementById('btnConnect').focus(); document.getElementById('btnConnect').click()`); await known(); await until(b, '__office.office.cats.size === 3', 'the cats, back after the tour'); await b.run(`__office.card.open([...__office.office.cats.keys()][0]); document.querySelector('#sheet [data-key=check]').focus()`); assert.equal(await at(), 'check');
      const both = () => b.run('[__office.sheet.open, __office.card.id !== null]'); assert.deepEqual(await both(), [true, true]); await key('Escape', 27); assert.deepEqual(await both(), [false, true], 'Escape shuts the card while the keyboard is in the panel'); assert.equal(await at(), 'btnConnect'); await key('Escape', 27); assert.deepEqual(await both(), [false, false]);
      // the session of an open card ends, and its cat goes
      await b.run(`__office.card.open([...__office.office.cats.keys()][1])`); assert.equal(await at(), 'card'); nodes = nodes.filter(n => n.id !== 'n2'); engine.push(); await comes(() => b.run('__office.card.id'), null, 'the card of a session that is gone stays open'); await comes(at, 'cats button');
      await b.size(720, 1280); await until(b, `document.body.classList.contains('tall')`, 'the tall view'); for (const [open, shut] of [['btnConnect', '#sheet .shut'], ['btnStaff', '#staff .shut'], ['btnTour', '#tour .skip']]) { await press(b, '#btnMenu'); await b.run(`document.getElementById('${open}').focus()`); await press(b, '#' + open); await until(b, `document.querySelector('${shut}')?.getClientRects().length`, shut); await b.run(`document.querySelector('${shut}').focus()`); await press(b, shut); await comes(at, 'btnMenu', open + ', tall'); }
      // the backup's file name can be read: ink on paper, wide and tall
      for (const [w, h, tool] of [[1600, 900, 'claude'], [720, 1280, 'codex']]) { await b.size(w, h); engine.at.codex.hooks = 'partial'; await b.go(PAGE + '?motion'); await b.run(`__office.sheet.open || document.getElementById('btnConnect').click()`); await known(); if (tool === 'codex') await until(b, `/moved or replaced since you connected/.test(document.getElementById('sheet').textContent)`, 'the hint about a moved folder'); await connect(tool, `document.querySelector('#sheet code.name')`, 'the name of the backup');
        const [said, ink, paper, wide] = await b.run(`(e => [e.textContent, getComputedStyle(e).color, getComputedStyle(document.getElementById('sheet')).backgroundColor, e.getBoundingClientRect().right <= innerWidth])(document.querySelector('#sheet code.name'))`), light = c => c.match(/\d+/g).slice(0, 3).reduce((s, v) => s + Number(v), 0);
        assert.match(said, /\.bak-/); assert(Math.abs(light(ink) - light(paper)) > 300 && wide, `the backup's name cannot be read at ${w}: ${ink} on ${paper}`); }
      ok('the name of the backup can be read, wide and tall');
      // the first visit: connected from the welcome, and the page loaded again without closing it
      const room = () => b.run(`[document.getElementById('source').textContent.trim(), __office.sheet.open, __office.sheet.first]`), again = () => b.go(PAGE + '?motion');
      await b.size(1600, 900); engine.at.claude.hooks = engine.at.codex.hooks = 'missing'; engine.at.codex.reading = false; await b.run(`localStorage.removeItem('office.welcomed')`); await again(); await comes(room, ['SAMPLE', true, true]); await again(); await comes(room, ['SAMPLE', true, true]);
      await connect('claude', `document.querySelector('#sheet [data-key=live]')?.textContent === 'Show my sessions'`, 'Show my sessions'); assert.deepEqual(await room(), ['SAMPLE', true, true]);
      await again(); await until(b, '__office.office.cats.size', 'the cats'); await sleep(1500); await comes(room, ['LIVE', false, false], 'the welcome and the sample come back although a tool is connected'); ok('after a tool was connected on the first visit, the page opens on the live room');
      ok('Escape shuts whatever is open, also a panel that came by itself; the keyboard keeps its place when a panel is drawn again, shut, or loses its cat; names switched off stay off after the tour');
    });
  } finally { await engine.drop(); }
}

// Cat CCTV: what it shows, that it is cheap, that it is there while its page is hidden, and where a click leads
export async function door(ok) {
  const since = Date.now() - 65e3, person = (id, status, more) => ({ id, parent: null, kind: 'session', app: 'claude', name: 'Made-up ' + id, status, tool: null, startedAt: since - 9e5, lastEventAt: since, waitingSince: status === 'waiting' ? since : null, endedAt: null, ...more });
  let nodes = [person('a', 'working'), person('b', 'working')], calls = 0; const engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' } });
  try {
    await office(async b => {
      const gesture = code => b.send('Runtime.evaluate', { expression: code + '; 1', userGesture: true, awaitPromise: true }), toggle = () => gesture(`document.getElementById('btnWindow').click()`), D = '__office.door', says = () => b.run(`${D}.says?.innerText.replace(/\\s+/g, ' ').trim()`), label = () => b.run(`${D}.label?.textContent`);
      const windows = async () => (await b.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page' && t.url === 'about:blank');
      await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); const draws = () => b.run(`(() => { const o = __office; o.seek(39.6); o.run(); o.hold(); return o.view('home').calls; })()`), before = await draws();      // both times in the same moment of the sample: a few seconds later one cat has gone home
      assert.equal(await b.run(D + '.open'), false); await toggle(); await until(b, D + '.drawn > 2', 'Cat CCTV'); assert.equal(await b.run(`${D}.win.document.querySelectorAll('#pad, [data-way]').length`), 0, 'the four arrows stand in Cat CCTV');
      const floats = await b.run(D + '.floats'); assert.equal(floats, await b.run(`typeof documentPictureInPicture === 'object'`), 'a browser that can keep it on top was not asked to'); assert.equal(await b.run(`document.getElementById('btnWindow').getAttribute('aria-pressed')`), 'true');
      // its name on the button, on the window and in it, with the time of day, and nothing under anything else
      assert.equal(await b.run(`document.getElementById('btnWindow').textContent`), 'Cat CCTV'); assert.deepEqual(await b.run(`[${D}.win.document.title, /^Cat CCTV\\d\\d:\\d\\d$/.test(${D}.win.document.getElementById('feed').textContent), ${D}.win.getComputedStyle(${D}.win.document.getElementById('feed'), '::before').backgroundImage.split('linear-gradient').length - 1]`), ['Cat CCTV', true, 8]);
      assert(await b.run(`(() => { const d = ${D}.win.document, [t, s, l] = [d.querySelector('#feed span'), d.getElementById('says').lastElementChild, d.getElementById('source')].map(e => e.getBoundingClientRect()); return t.top >= s.bottom - 1 && l.bottom <= d.getElementById('says').firstElementChild.getBoundingClientRect().top + 1 && t.right <= ${D}.win.innerWidth && t.bottom <= ${D}.win.innerHeight; })()`), 'the name or the time in the small window lies under something');
      assert.equal(await label(), 'SAMPLE'); assert.match(await says(), /^3 waiting for you 00:\d\d Opening hours Claude$/);
      const clocks = () => b.run(`[${D}.says.querySelector('.ticket b').textContent, [...document.querySelectorAll('.label.ticket')].find(e => e.textContent.includes('Opening hours')).querySelector('b').textContent].map(t => Number(t.slice(-2)))`); let agree = 0;
      // each is written when its own window draws, on a slow machine twice a second, so one may be behind for a moment. Five times in a row they agree
      await comes(async () => { const [mine, ticket] = await clocks(); agree = Math.abs(mine - ticket) <= 1 ? agree + 1 : 0; await sleep(200); return agree >= 5 || `Cat CCTV says ${mine}, the ticket ${ticket}`; }, true, 'two clocks');
      await press(b, '#btnNames'); await comes(async () => (await says()).includes('Opening'), false, 'a hidden name stands in Cat CCTV'); await press(b, '#btnNames');
      // cheap: a small part of what the room takes, twelve pictures a second at most, and the room itself draws what it drew
      calls = await b.run(D + '.renderer.info.render.calls'); assert(calls > 5 && calls < 60 && calls * 10 < before, `Cat CCTV takes ${calls} draw calls, the room ${before}`); assert.equal(await draws(), before, 'the room draws more while Cat CCTV is open');
      const n = await b.run(D + '.drawn'); await sleep(3000); const drew = await b.run(D + '.drawn') - n; assert(drew <= 40, drew + ' pictures in three seconds');
      // nobody waits: a door, and nothing to draw again
      await b.run('__office.hold(false)'); await seek(b, 10); await comes(says, 'Nobody is waiting'); await sleep(600); const still = await b.run(D + '.drawn'); await sleep(1500); assert.equal(await b.run(D + '.drawn'), still, 'a quiet door is drawn again and again');
      await toggle(); await comes(() => b.run(D + '.open'), false); await comes(async () => (await windows()).length, 0, 'the window stays');
      // the live office behind another tab: a cat comes to the door, and a click on the window brings the office forward
      await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await until(b, '__office.office.cats.size === 2', 'two cats'); await toggle(); await comes(says, 'Nobody is waiting'); assert.equal(await label(), 'LIVE');
      const [door] = await windows(), other = await b.send('Target.createTarget', { url: 'about:blank#other' }), front = () => b.run('document.visibilityState'); await b.send('Target.activateTarget', other); await comes(front, 'hidden');
      nodes = [person('a', 'waiting', { waitingSince: Date.now() - 65e3 }), person('b', 'working')]; engine.push(); await until(b, `/^1 waiting for you 01:\\d\\d Made-up a Claude$/.test(${D}.says.innerText.replace(/\\s+/g, ' ').trim())`, 'the cat at the door'); const sent = engine.asked.length;
      const { sessionId } = await b.send('Target.attachToTarget', { targetId: door.targetId, flatten: true }); await clickAt(b, 60, 120, sessionId);
      await comes(front, 'visible', 'a click does not bring the office forward'); assert.deepEqual([engine.asked.slice(sent), engine.presses], [[], []], 'the click asked for something');
      await engine.drop(); await comes(label, 'DISCONNECTED'); assert.match(await says(), /^No data since \d\d:\d\d$/); await engine.listen(); await comes(label, 'LIVE');
      // the sample goes on while its page is behind another one
      await b.go(PAGE + '?sample&motion'); await comes(async () => (await windows()).length, 0, 'the window outlives its page'); await toggle(); await until(b, D + '.drawn', 'Cat CCTV'); await b.run('window.requestAnimationFrame = () => 0'); await sleep(1500); const t = await b.run('__office.stats().t'); await sleep(2500); assert(await b.run('__office.stats().t') > t + 1, 'the sample stands still while its page draws nothing'); await toggle();
      // a browser that cannot keep it on top: an ordinary window that says so
      await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await b.run(`Object.defineProperty(window, 'documentPictureInPicture', { value: undefined }); 1`); await toggle(); await until(b, D + '.drawn', 'the ordinary window'); assert.equal(await b.run(D + '.floats'), false); assert.equal(await b.run(`${D}.win.document.getElementById('plain').textContent`), 'This browser cannot keep it on top.'); await comes(label, 'SAMPLE'); await toggle(); await comes(() => b.run(D + '.open'), false);
      ok(`Cat CCTV: ${floats ? 'on top of the others' : 'an ordinary window, as this browser cannot keep one on top'}; its name, four corners and the time of day; the first cat, how many wait, its clock, and no name when names are off; right while its page is hidden; a click brings the office forward and asks for nothing; ${calls} draw calls against the room's ${before}, and none while nobody waits`);
    });
  } finally { await engine.drop().catch(() => {}); }
}

// The picture to share: what is on it, that names are off until they are ticked, and that the saved file is the picture
export async function card(ok) {
  const now = Date.now(), from = new Date(now).setHours(0, 0, 0, 0), person = (id, status, more) => ({ id, parent: null, kind: 'session', app: 'claude', name: 'Private ' + id, status, tool: { name: 'Bash', summary: 'x', since: now }, startedAt: now - 9e5, lastEventAt: now, waitingSince: status === 'waiting' ? now - 65e3 : null, endedAt: null, ...more });
  const nodes = [person('one', 'working'), person('helper', 'working', { parent: 'one', kind: 'subagent' }), ...Array.from({ length: 6 }, (_, i) => person('w' + i, 'waiting', { waitingSince: now - 6e4 * (i + 1), name: 'Private and rather long name of session ' + i }))];
  let today = { from, to: now, wait: { ms: 5400e3, count: 14, longestMs: 3725e3, open: 1, openSince: 1 }, down: { ms: 6e5, count: 1, beforeMs: 0 } }; const engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' }, stats: () => ({ now, sample: false, today }) }), into = fs.mkdtempSync(path.join(os.tmpdir(), 'office-card-'));
  try {
    await office(async b => {
      const S = '__office.share', click = w => b.run(`document.querySelector('#share [data-do=${w}]').click()`), said = () => b.run(S + '.said'), words = async () => (await said()).map(w => w[0]);
      // every word is on the picture and none stands on another one; SAMPLE lies under them on purpose
      const tidy = async (w, h) => { const all = await said(); for (const [t, x0, y0, x1, y1] of all) assert(x0 >= 0 && y0 >= 0 && x1 <= w && y1 <= h, `"${t}" runs out of the picture`); const rest = all.filter(a => a[0] !== 'SAMPLE'); rest.forEach((p, i) => rest.slice(i + 1).forEach(q => assert(p[3] <= q[1] + 1 || q[3] <= p[1] + 1 || p[4] <= q[2] + 3 || q[4] <= p[2] + 3, `"${p[0]}" stands on "${q[0]}"`))); };
      const saved = async (name, w, h) => { await click('save'); const file = path.join(into, name); for (const end = Date.now() + MOST; !(fs.existsSync(file) && fs.statSync(file).size > 5e4) && Date.now() < end;) await sleep(100); const png = fs.readFileSync(file); assert.deepEqual([png.toString('latin1', 1, 4), png.readUInt32BE(16), png.readUInt32BE(20)], ['PNG', w, h]); return png.length; };
      await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: into }); const d = new Date(), date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
      await b.size(1600, 900); await b.go(PAGE); await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await until(b, '__office.office.queue.length === 6', 'the cats'); await sleep(500); const asked = engine.asked.length;
      await press(b, '#btnShare'); await until(b, S + '.said.length > 8', 'the picture'); let w = await words(); for (const t of ['7', 'lead sessions', '1', 'helpers they started'.replace('helpers', 'helper'), 'last 12 hours', '14', 'times a cat queued at my door', '1 h 2 min', 'the longest wait of one cat', '1 h 30 min', 'total time with a cat at my door', 'The total counts time with several cats at the door only once.', 'cats on the clock  © 2026 @waitingonthecat']) assert(w.includes(t), `"${t}" is not on the picture`); assert.equal(w.filter(t => t === 'today').length, 3); assert(w.some(t => /recording since before midnight, 10 min of it not recorded\.$/.test(t)));
      assert(!w.join().match(/Private|Bash|SAMPLE/), 'a name is on it before anybody ticked the box'); await tidy(1600, 900); await saved(`cats-on-the-clock-${date}-wide.png`, 1600, 900);
      await click('tall'); assert(!(await words()).join().includes('Private')); await tidy(1080, 1920); await saved(`cats-on-the-clock-${date}-tall.png`, 1080, 1920); assert.match(await b.run(`document.querySelector('#share .note').textContent`), /^Saved as cats-on-the-clock-/);
      await press(b, '#shareNames'); assert((await words()).join().includes('Private')); await tidy(1080, 1920); await click('wide'); assert((await words()).join().includes('Private')); await tidy(1600, 900);
      assert.deepEqual([engine.asked.slice(asked).filter(a => !/^GET \/api\/(?:state|stats|setup)$/.test(a)), engine.presses], [[], []]);
      // closed and opened again: names are off again; without measured waits those figures are left out
      await click('close'); await comes(() => b.run(S + '.open'), false); today = { from, to: now }; await press(b, '#btnShare'); await until(b, S + '.got', 'the figures'); await comes(async () => (await words()).some(t => /queued|longest|total/.test(t)), false); w = await words(); assert(w.includes('lead sessions') && !w.join().includes('Private'), 'the box for names stays ticked'); await click('close');
      // the page goes on as before, and nothing of the pictures stays in the graphics memory
      const memory = () => b.run('(() => { const m = __office.renderer.info.memory; return [m.geometries, m.textures]; })()'), look = () => b.run('__office.camera.position.toArray().map(v => v.toFixed(3)).join()'); await press(b, '#btnShare'); await until(b, S + '.said.length > 3', 'the picture'); await sleep(1200); const [m, c] = [await memory(), await look()]; for (let i = 0; i < 4; i++) await click(i % 2 ? 'wide' : 'tall'); await sleep(200); const after = await memory(); assert(after[0] <= m[0] + 8 && after[1] <= m[1], `pictures stay in the graphics memory: ${m} and ${after}`);      // a few shapes are made when a cat first needs them, and are kept for all assert.equal(await look(), c); 
      await engine.drop(); await comes(() => b.run(`document.getElementById('source').textContent`), 'DISCONNECTED'); await click('tall'); assert.equal(await b.run(`document.querySelector('#share [data-do=save]').disabled`), true, 'a picture can be made without data');
      // the sample says so on the room and across the figures, each time over a good part of the width
      await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await press(b, '#btnShare'); await until(b, S + '.said.length > 8', 'the picture');
      for (const [f, W, H, room] of [['wide', 1600, 900, 624], ['tall', 1080, 1920, 1240]]) { await click(f); const marks = (await said()).filter(a => a[0] === 'SAMPLE'); assert(marks.some(a => a[4] <= room + 10 && a[3] - a[1] >= W * 0.2) && marks.some(a => a[2] >= room && a[3] - a[1] >= W * 0.7), f + ': SAMPLE is missing or small'); await tidy(W, H); }
      await saved(`cats-on-the-clock-sample-${date}-tall.png`, 1080, 1920);
      ok('the picture to share, wide and tall: measured figures with their periods, no name until the box is ticked, every word in its place, SAMPLE on the room and across the figures; the saved file is the picture, and nothing is sent');
    });
  } finally { await engine.drop().catch(() => {}); fs.rmSync(into, { recursive: true, force: true }); }
}

// The two buttons on the room: the way back, there when less than the whole office is and gone when it is all there, and the
// photo, just under the bar. Neither covers your sign, a ticket or a word of the header, at any size
export async function corners(ok) {
  await office(async b => {
    const back = () => b.run(`(e => !!e.getClientRects().length && e.textContent)(document.getElementById('btnBack'))`), WAY = 'Back to the whole office', cat = name => b.run(`(() => { const o = __office; o.card.open([...o.office.cats].find(([, a]) => a.node.name === '${name}')[0]); })()`);
    const free = `(() => {
      const o = __office, W = innerWidth, at = (x, y, z) => { const v = o.camera.position.clone().set(x, y, z).project(o.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * innerHeight]; }, out = [], hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const s = [[-8.0, 2.35], [-8.0, 2.95], [-6.75, 2.35], [-6.75, 2.95]].map(([x, y]) => at(x, y, 6.1 + (-7.35 - x) * 0.36)), sign = { left: Math.min(...s.map(p => p[0])), right: Math.max(...s.map(p => p[0])), top: Math.min(...s.map(p => p[1])), bottom: Math.max(...s.map(p => p[1])) };
      const mine = [...document.querySelectorAll('#corners button:not([hidden])')], head = document.querySelector('header').getBoundingClientRect(), papers = [...document.querySelectorAll('.paper:not([hidden])')];
      for (const e of mine) { const r = e.getBoundingClientRect(), n = e.id, top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        if (r.left < 0 || r.right > W || r.bottom > innerHeight) out.push(n + ' leaves the window'); if (!e.contains(top)) out.push(n + ' is covered by ' + (top?.id || top?.className)); if (r.top < head.bottom - 1 || r.top > head.bottom + 90) out.push(n + ' is not just under the bar'); if (hit(r, sign)) out.push(n + ' covers YOU');
        for (const t of [...document.querySelectorAll('.label'), ...papers, ...document.querySelectorAll('header > *, nav > *'), ...mine]) if (t !== e && getComputedStyle(t).visibility !== 'hidden' && t.getClientRects().length && hit(r, t.getBoundingClientRect())) out.push(n + ' lies on ' + (t.id || t.textContent)); }
      return out; })()`;
    const clear = async what => { await still(b); await comes(() => b.run(free), [], what); };      // cards look where the buttons are at every 30th picture only
    for (const [w, h] of [[1600, 900], [1280, 800], [1024, 768], [700, 700], [600, 700], [390, 844], [360, 640]]) {
      const size = ` at ${w} by ${h}`, press1 = id => b.run(`document.getElementById('${id}').click()`); await b.size(w, h); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await clear('the whole office' + size); assert.equal(await back(), false, 'a way back from the whole office' + size);
      await press1('btnDoor'); assert.equal(await back(), WAY, 'no way back from your door' + size); await clear('your door' + size); await press1('btnBack'); assert.equal(await back(), false); await still(b); const home = await b.run('__office.camera.position.toArray()');
      await cat('Checkout form'); await b.run(`document.querySelector('#card .go').click()`); assert.equal(await back(), WAY, 'no way back from a cat' + size); await clear('one cat' + size); await b.run(`document.getElementById('btnBack').focus(); document.getElementById('btnBack').click()`); assert.equal(await back(), false); assert(await b.run(`['btnHome', 'btnMenu'].includes(document.activeElement.id)`), 'the keyboard loses its place' + size);
      await b.run('__office.card.close()'); await still(b); const now = await b.run('__office.camera.position.toArray()'); assert(Math.hypot(...now.map((v, i) => v - home[i])) < 0.5, 'not the whole office' + size);
      // the photo opens the paper that the bar opened before, and the way back makes room for it
      await press1('btnDoor'); if (w >= 620) for (const [id, paper] of [['btnShare', 'share'], ['btnStaff', 'staff']]) { await press1(id); await until(b, `!document.getElementById('${paper}').hidden`); await clear(paper + ' open' + size); await press1(id); }
    }
    // beside a paper in a narrow window there is little room for the two, and less with wide letters
    await b.size(700, 700); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await b.run(`document.getElementById('btnDoor').click()`);
    for (const letters of ['its own letters', 'wide letters']) { if (letters === 'wide letters') await widen(b); for (const [id, paper] of [['btnShare', 'share'], ['btnConnect', 'sheet']]) { await press(b, '#' + id); await until(b, `!document.getElementById('${paper}').hidden`); for (const w of [620, 640, 660, 680, 700, 720]) { await b.size(w, 700); await clear(`${paper} open at ${w} by 700, ${letters}`); } await press(b, '#' + id); } }
    // no ticket on YOU: with a helper, a lead and one from the pantry at the front of the queue
    const onSign = free.replace(/const mine = [\s\S]*return out/, `for (const t of document.querySelectorAll('.label.ticket')) { const r = t.getBoundingClientRect(); if (hit(r, sign)) out.push(t.textContent + ' covers YOU'); if (r.left < 0 || r.right > W || r.bottom > innerHeight) out.push(t.textContent + ' leaves the window'); } return out`);
    for (const [w, h] of [[1920, 1080], [1600, 900], [1366, 768], [1280, 800], [1024, 768], [800, 800], [700, 700]]) {
      await b.size(w, h); await b.go(PAGE + '?sample&motion');
      for (const t of [39.6, 49, 91]) { await seek(b, t); await still(b); assert.deepEqual(await b.run(onSign), [], `${w} by ${h}, second ${t}`); }
    }
    // a hand: moved closer it comes, and far enough away again it goes
    await b.size(1280, 800); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await still(b); const wheel = by => b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 450, deltaX: 0, deltaY: by });
    for (let i = 0; i < 12; i++) await wheel(-240); await comes(back, WAY, 'no way back when a hand has gone closer'); for (let i = 0; i < 30; i++) await wheel(240); await comes(back, false, 'it stays though the whole office is there again');
    // the face: a camera with ears and a cat, drawn here, on the button outside the bar
    assert.deepEqual(await b.run(`(e => [e.textContent.trim(), !!e.closest('header'), e.querySelectorAll('svg#snap path').length > 5, e.querySelector('img, image, use') === null])(document.getElementById('btnShare'))`), ['Take a photo', false, true, true]);
    ok('the way back to the whole office: there at one cat, at your door and when a hand goes closer, and gone when all of it is in view; the photo with its cat just under the bar; neither covers YOU, a ticket, a paper or the bar, in seven sizes; no ticket covers YOU in the wide view either');
  });
}

// The pantry in the page: its button, the way back, a click on a cat there, names on and off, and the walk to your door
export async function pantry(ok) {
  await office(async b => {
    const O = '__office.office', who = `JSON.stringify([...${O}.pantry.keys()].map(id => ${O}.cats.get(id).status))`, back = () => b.run(`!document.getElementById('btnBack').hidden`), plates = () => b.run(`[...document.querySelectorAll('.label.rests')].map(e => e.querySelector('b').textContent).sort().join()`);
    for (const [w, h] of [[1600, 900], [1280, 800], [700, 700], [600, 700], [390, 844], [1080, 1920]]) {
      const size = ` at ${w} by ${h}`; await b.size(w, h); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await still(b); assert.equal(await b.run(who), '["idle","idle","idle"]'); assert.equal(await back(), false);
      // the whole of the pantry is in the picture of the whole office, and in its own
      const inside = () => b.run(`(() => { const o = __office; return o.office.bounds('pantry').every(q => { const v = q.clone().project(o.camera); return Math.abs(v.x) < 1.01 && Math.abs(v.y) < 1.01; }); })()`);
      assert(await inside(), 'the pantry runs out of the whole office' + size); if (w < 500 || w === 1080) await press(b, '#btnMenu'); await press(b, '#btnPantry'); await still(b); assert(await inside(), 'the pantry runs out of its own picture' + size); assert.equal(await back(), true, 'no way back from the pantry' + size);
      await comes(plates, 'Photo album,Reading list,Receipts', 'the names in the pantry' + size); await b.run(`document.getElementById('btnBack').click()`); await still(b); assert.equal(await back(), false);
    }
    await b.size(1280, 800); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await press(b, '#btnPantry'); await still(b);
    // all that is written there is names and tools: with names off nothing is
    await press(b, '#btnNames'); await sleep(200); assert.equal(await plates(), ''); await press(b, '#btnNames');
    // a click on a cat opens the same card, and it says idle
    await sits(b, 'Receipts'); const [x, y] = await b.run(`(() => { const o = __office, a = [...o.office.cats.values()].find(a => a.node.name === 'Receipts'), v = o.camera.position.clone().set(a.x, 0.6, a.z).project(o.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; })()`);
    await clickAt(b, x, y); await comes(() => b.run(`document.getElementById('card').hidden ? '' : document.getElementById('cardName').textContent + '|' + document.querySelector('#card .is span').textContent`), 'Receipts|Idle', 'the card of a cat in the pantry'); await b.run('__office.card.close()');
    assert.deepEqual(await b.run(`[...document.querySelectorAll('#cats button')].filter(b => /Photo album|Reading list|Receipts/.test(b.ariaLabel)).map(b => b.ariaLabel.split(', ').at(-1))`), ['idle', 'idle', 'idle']);
    const calls = async (view, on) => b.run(`(() => { const o = __office, n = o.office.room.nook; n.visible = ${on}; for (const id of o.office.pantry.keys()) o.office.cats.get(id).cat.object.traverse(m => { if (m !== o.office.cats.get(id).cat.object) m.layers.set(${on} ? 0 : 5); }); const c = o.view('${view}').calls; n.visible = true; return c; })()`);
    await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await b.run('__office.seek(39.6)'); const all = await calls('home', true), less = await calls('home', false), cat = (all - less) / 3; assert(all < 1100 && all - less < 160, `the pantry takes ${all - less} of ${all} draw calls`);
    // one is called: it goes to your door while the others stay, its ticket shows at once, and it is in no pantry
    await b.run('__office.seek(80.8)'); const before = await b.run(`${O}.pantry.size`); await b.run('__office.seek(81.6)'); await b.run(`__office.view('home')`);
    const at = await b.run(`(() => { const o = __office, a = [...o.office.cats.values()].find(a => a.node.name === 'Photo album'); return [a.status, a.phase, a.goal.kind, o.office.pantry.has(a.id), document.querySelectorAll('.label.ticket').length]; })()`); assert.deepEqual(at, ['waiting', 'walk', 'queue', false, 1]); assert(before >= 3 && await b.run(`${O}.pantry.size`) >= 2);
    ok(`the pantry: its button, the way back and all of it in the picture in six sizes; the same card, names only while Names is on; whoever is called leaves for your door at once with its ticket. ${all - less} of ${all} draw calls`);
  });
}

// The machines in the pantry can be pressed, and what falls out is given to the next cat that is clicked: with a mouse, a finger and
// the keyboard. Nothing about a session is different after it, nothing is stored and nothing is sent.
export async function treats(ok) {
  let engine = null, nodes = [];
  try { await office(async b => {
    const O = '__office.office', mouse = async (x, y, moved = true) => { if (moved) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await clickAt(b, x, y); };
    const finger = (x, y) => tapAt(b, x, y), key = async (k, code) => { for (const type of ['rawKeyDown', ...(k === 'Enter' ? ['char'] : []), 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code, ...(type === 'char' ? { text: '\r' } : {}) }); await frames(b); };
    // a point of the screen at which this cat, or this machine, is what a click means. A machine is aimed at above the heads of the cats:
    // one of them may walk up to it before the click is there
    const spot = what => b.run(`(() => { const o = __office, v = o.camera.position.clone(), n = o.office.nook, a = [...o.office.cats].find(([, a]) => a.node.name === ${JSON.stringify(what)}); for (const y of a ? [0.5, 0.8, 0.3, 1.0, 1.5, 1.9, 0.1] : [1.9, 1.7, 1.5, 1.0, 0.5]) for (const dx of [0, 0.3, -0.3, 0.5, -0.5]) { a ? v.set(a[1].x + dx * 0.6, a[1].y + y * a[1].cat.size, a[1].z) : v.set(n.machines[${typeof what === 'number' ? what : 0}].x + dx, y, n.z0 + 0.84); v.project(o.camera); const x = (v.x + 1) / 2 * document.getElementById('view').clientWidth, q = (1 - v.y) / 2 * innerHeight, u = o.card.under(x, q); if ((a ? u.id === a[0] : u.machine === ${typeof what === 'number' ? what : -1}) && document.elementFromPoint(x, q)?.id === 'view') return [x, q]; } return null; })()`);
    const at = async what => { if (typeof what === 'string') await sits(b, what); const p = await spot(what); assert(p, 'nowhere to click ' + what); return p; }, has = () => b.run('__office.hand.treat?.from ?? null'), line = () => b.run(`document.getElementById('hand').innerText.replace(/\\s+/g, ' ').trim()`), open = () => b.run(`document.getElementById('card').hidden ? null : document.getElementById('cardName').textContent`), 
      // who has been given something since this was last asked; noted when it happens, as a cat has eaten after three seconds
      notes = () => b.run(`(o => { const was = o.give; o.given = []; o.give = (id, ...more) => { o.given.push(o.cats.get(id).node.name); return was.call(o, id, ...more); }; })(${O})`), given = () => b.run(`${O}.given.splice(0).join()`);
    // what says something about the sessions: the list, the bar, the tickets, the figures of the picture, and what the browser keeps or has asked for
    const tells = () => b.run(`(async () => { const { sampleFigures } = await import('/sample.js'), o = __office; return JSON.stringify([o.office.arranged.staff, o.office.arranged.counts, o.office.queue, [...o.office.pantry], document.getElementById('counts').innerText, document.getElementById('hidden').innerText, [...document.querySelectorAll('.label.ticket')].map(e => [e.querySelector('span')?.textContent, e.style.visibility]), sampleFigures(o.stats().t, 0), { ...localStorage }, { ...sessionStorage }, document.cookie]); })()`);
    for (const [w, h, hand, view] of [[1600, 900, mouse, ''], [1280, 800, mouse, 'btnPantry'], [700, 700, mouse, ''], [600, 700, finger, 'btnPantry'], [390, 844, finger, ''], [360, 640, finger, 'btnPantry'], [1080, 1920, mouse, 'btnPantry']]) {
      const size = ` at ${w} by ${h}`; await b.size(w, h, hand === finger); await b.send('Emulation.setTouchEmulationEnabled', { enabled: hand === finger }); await b.go(PAGE + '?sample&motion'); await notes(); await seek(b, 39.6); if (view) await b.run(`document.getElementById('${view}').click()`); await still(b);
      await until(b, `performance.getEntriesByType('resource').some(e => e.name.endsWith('/sign'))`, 'the last thing the page asks for by itself'); const before = await tells(), asked = () => b.run(`performance.getEntriesByType('resource').map(e => e.name).filter(n => !/\\.js$/.test(n)).length`), was = await asked(), pantryCat = 'Receipts';
      assert.deepEqual([await has(), await line()], [null, '']); await hand(...await at(pantryCat)); await comes(open, pantryCat, 'with empty hands a click opens the card' + size); await b.run('__office.card.close()'); await still(b);
      for (const [i, kind] of [[0, 'snacks'], [1, 'drinks']]) {
        await hand(...await at(i)); await comes(has, kind, `machine ${i}${size}`); assert.equal(await open(), null); assert.match(await line(), /^(You have an? [a-z ]+\. )?Click a cat to give it Put it back$/);
        // the line lies on the room without covering anything that says something, or running out of the window
        const lies = await b.run(`(() => { const W = document.getElementById('view').clientWidth, r = document.getElementById('hand').getBoundingClientRect(), hits = q => r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5; const o = __office, at = (x, y, z) => { const v = o.camera.position.clone().set(x, y, z).project(o.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * innerHeight]; }, all = o.office.bounds('pantry').map(p => at(p.x, 0, p.z)), out = [];
          if (r.left < 0 || r.right > W || r.top < document.querySelector('header').getBoundingClientRect().bottom - 1) out.push('outside'); const s = [at(-8, 2.95, 6.3), at(-6.75, 2.35, 5.9)]; if (hits({ left: s[0][0], right: s[1][0], top: s[0][1], bottom: s[1][1] })) out.push('on YOU');
          for (const e of [...document.querySelectorAll('.label, #btnBack, #btnShare')]) if (e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && hits(e.getBoundingClientRect())) out.push('on ' + e.textContent); for (const x of o.office.nook.machines) { const [px, py] = at(x.x, 1, x.z - 0.7); if (px > r.left && px < r.right && py > r.top && py < r.bottom) out.push('on a machine'); } return out; })()`); assert.deepEqual(lies, [], 'the line' + size);
        assert.equal(await b.run(`document.getElementById('held').hidden`), hand === finger, 'the thing at the pointer' + size);
        const to = i ? 'Photo album' : pantryCat; await hand(...await at(to)); await comes(has, null, 'the click gives it' + size); assert.equal(await open(), null, 'the card opens although something is given' + size); assert.equal(await given(), to); assert.equal(await line(), ''); assert.equal(await b.run(`document.getElementById('held').hidden`), true);
      }
      assert.equal(await tells(), before, 'something is different after two gifts' + size); assert.equal(await asked(), was, 'a gift asks somebody');
      await hand(...await at(pantryCat)); await comes(open, pantryCat, 'and with empty hands again it opens' + size); await b.run('__office.card.close()');
    }
    ok('a press on a machine and the next click on a cat, by mouse and by finger, in seven sizes: the cat has it and no card opens; with empty hands the card opens; the line covers nothing, and sessions, bar, tickets and figures are what they were');
    await b.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await b.size(1600, 900); await b.go(PAGE + '?sample&motion'); await seek(b, 39.6); await still(b);
    // the three at your door and one of every other kind: each ticket is in view all the time, and no heart lies on YOU or under a ticket's clock
    for (const view of ['btnHome', 'btnDoor']) { for (const name of ['Opening hours', 'Trip planner', 'Packing list', 'Card test', 'Checkout form']) {
      await seek(b, 39.6); await press(b, '#' + view); await still(b); if (view === 'btnDoor' && !(await spot(name))) continue;
      await b.run('__office.hand.press(0)'); await comes(has, 'snacks'); const was = await b.run(`(a => [a.status, a.mode, a.at.key])([...${O}.cats.values()].find(a => a.node.name === '${name}'))`); await mouse(...await at(name));
      const [is, tickets, heart] = await b.run(`new Promise(yes => { const from = performance.now(); (function see() { const o = __office, a = [...o.office.cats.values()].find(a => a.node.name === '${name}'), g = o.office.treats.get(a); if (!(g?.left < 3)) return performance.now() - from > 9000 ? yes(['${name} in ${view} has nothing']) : requestAnimationFrame(see); const h = g.heart, W = innerWidth, at = (x, y, z) => { const v = o.camera.position.clone().set(x, y, z).project(o.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * innerHeight]; }, [x, y] = at(h.position.x, h.position.y, h.position.z), up = y - at(h.position.x, h.position.y + h.scale.y, h.position.z)[1], s = [at(-8, 2.95, 6.3), at(-6.75, 2.35, 5.9)];
        yes([[a.status, a.mode, a.at.key], [...document.querySelectorAll('.label.ticket')].filter(e => { const r = e.getBoundingClientRect(); return e.style.visibility !== 'hidden' && r.width > 20 && /^\\d\\d:\\d\\d/.test(e.textContent); }).length, x - up * 0.6 < s[1][0] && x + up * 0.6 > s[0][0] && y - up < s[1][1] && y > s[0][1]]); })(); })`);
      assert.deepEqual([is, tickets, heart], [was, 3, false], name + ': the wait, the state or YOU'); assert.deepEqual([await has(), await open()], [null, null]); } }
    // putting it back: Escape first of all, whatever else is open; the button; another press swaps; a click beside a cat changes nothing
    await seek(b, 39.6); await press(b, '#btnHome'); await still(b); await mouse(...await at(0)); await comes(has, 'snacks'); await key('Escape', 27); assert.deepEqual([await has(), await line()], [null, '']); await mouse(...await at('Garden journal')); await comes(open, 'Garden journal');
    await b.run('__office.hand.press(1)'); await comes(has, 'drinks'); await key('Escape', 27); assert.deepEqual([await has(), await open()], [null, 'Garden journal'], 'Escape puts it back, and nothing else'); await key('Escape', 27); assert.equal(await open(), null);
    await mouse(...await at(1)); await comes(has, 'drinks'); await mouse(...await at(0)); await comes(has, 'snacks', 'another machine swaps it'); await mouse(4, 890); await sleep(200); assert.equal(await has(), 'snacks'); const button = await b.run(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.querySelector('#hand button').getBoundingClientRect())`); await mouse(...button); await comes(has, null, 'the button puts it back');
    await mouse(...await at(0)); await key('Escape', 27); await sleep(900); assert.equal(await has(), null, 'Escape while it still falls');
    // during the tour Escape puts it back and leaves the tour alone
    await press(b, '#btnTour'); for (let i = 0; i < 6; i++) await press(b, '#tour [data-do=next]'); assert.match(await b.run(`document.getElementById('tour').textContent`), /press a vending machine, then click a cat/); await still(b); await mouse(...await at(1)); await comes(has, 'drinks'); await key('Escape', 27); assert.deepEqual([await has(), await b.run('__office.tour.on')], [null, true]); await key('Escape', 27); assert.equal(await b.run('__office.tour.on'), false);
    ok('it goes back with Escape, before anything else that is open, and with the button; another press swaps it; the wait of everyone at your door stays on show while it eats, and no heart lies on YOU');
    // the keyboard: the machines are two stops for Tab after the cats, Enter presses, and Enter on a cat gives
    await b.go(PAGE + '?sample&motion'); await notes(); await seek(b, 39.6); await still(b); const focus = () => b.run('document.activeElement.ariaLabel');
    await b.run(`document.querySelector('#cats button[tabindex="0"]').focus()`); await key('Tab', 9); assert.equal(await focus(), 'Snack machine'); await still(b); const ring = await b.run(`(r => [r.width, r.height, getComputedStyle(document.activeElement).opacity])(document.activeElement.getBoundingClientRect())`); assert(ring[0] > 40 && ring[1] > 60 && ring[2] === '1', 'no ring at the machine: ' + ring);
    await key('Enter', 13); await comes(has, 'snacks'); assert.match(await b.run(`document.getElementById('cats').ariaLabel`), /Enter gives it/); await b.run(`document.querySelector('#cats button[tabindex="0"]').focus()`); await key('ArrowRight', 39); const second = await focus(); await key('Enter', 13); await comes(has, null); assert.equal(await open(), null); assert.equal((await given()), second.split(',')[0]); assert.match(await b.run(`document.getElementById('cats').ariaLabel`), /Enter opens its card/);
    await key('Enter', 13); await comes(open, second.split(',')[0]); await key('Escape', 27);
    ok('the keyboard can do it too: Tab reaches the machines, Enter presses, Enter on a cat gives');
    // the picture to share has a room of its own, so it is the same to the last dot while everybody eats
    await b.run(`import('/theme.js').then(m => { window.TREATS = m.TREATS; })`); assert.deepEqual(await twoPhotos(b, `let i = 0; for (const id of o.office.cats.keys()) o.office.give(id, TREATS[i++ % 8]); for (i = 0; i < 6; i++) o.office.update(0.05, o.camera)`), [0, 0, true], 'a gift is on the picture to share'); assert(await b.run(`${O}.treats.size > 12`));
    const cost = async on => b.run(`(() => { const o = __office; ${on ? 'o.office.press(0); for (const id of [...o.office.cats.keys()].slice(0, 1)) o.office.give(id, o.office.falling.treat); o.office.update(0.05, o.camera);' : ''} return o.view('home').calls; })()`); await b.run('__office.seek(39.6)'); const plain = await cost(false), busy = await cost(true); assert(busy < 1100 && busy - plain <= 6, `${plain} and ${busy} draw calls`);
    // an engine that has gone away: nothing in the room moves, so nothing falls either, and nothing is held
    nodes = [{ id: 'n1', parent: null, kind: 'session', app: 'claude', name: 'Made-up name', status: 'working', tool: null, startedAt: Date.now(), lastEventAt: Date.now(), waitingSince: null, endedAt: null }]; engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' } });
    await b.run(`localStorage.setItem('office.welcomed', '1')`); await b.go(PAGE + '?motion'); await until(b, `${O}.cats.size === 1`, 'the cat'); await b.run('__office.hand.press(0)'); await comes(has, 'snacks', 'live too'); await engine.drop(); engine = null; await until(b, '__office.stats().lost', 'DISCONNECTED'); assert.equal(await has(), null); await b.run('__office.hand.press(0)'); await sleep(900); assert.equal(await has(), null);
    ok(`the machines and a gift take ${busy - plain} draw calls while something falls and one cat eats, ${plain} without; none of it is on the picture to share; with the engine gone nothing falls`);
  }); } finally { await engine?.drop(); }
}

// Sliding the view, with the arrow keys and with the pad: the right way on the screen however the room is turned, never off the floor,
// and in nobody's way. By hand: real presses of keys, of a mouse and of a finger.
function hand(b) {
  const CODES = { Left: 37, Up: 38, Right: 39, Down: 40 }, down = (k, code = CODES[k]) => b.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: CODES[k] ? 'Arrow' + k : k, windowsVirtualKeyCode: code }), up = (k, code = CODES[k]) => b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: CODES[k] ? 'Arrow' + k : k, windowsVirtualKeyCode: code });
  const mouse = (type, x, y, button = 'left') => b.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : button, buttons: type === 'mousePressed' ? (button === 'right' ? 2 : 1) : 0, clickCount: 1 }), click = async (x, y) => { await mouse('mouseMoved', x, y); await clickAt(b, x, y); };
  const drag = async (from, to, button) => { await mouse('mouseMoved', ...from); await mouse('mousePressed', ...from, button); for (let i = 1; i <= 8; i++) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from[0] + (to[0] - from[0]) * i / 8, y: from[1] + (to[1] - from[1]) * i / 8, button, buttons: button === 'right' ? 2 : 1 }); await mouse('mouseReleased', ...to, button); };
  const finger = (type, points) => b.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const at = () => b.run(`(m => [m.x, m.z])(__office.middle())`), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), way = () => b.run(`!document.getElementById('btnBack').hidden`), view = async id => { await b.run(`document.getElementById('${id}').click()`); await still(b); };
  const arrow = name => b.run(`(e => { const r = e.getBoundingClientRect(); return e.getClientRects().length ? [r.left + r.width / 2, r.top + r.height / 2] : null; })(document.querySelector('#pad [data-way=${name.toLowerCase()}]'))`);
  const fresh = async (w, h, more = '&motion') => { await b.size(w, h); await b.go(PAGE + '?sample' + more); await seek(b, 39.6); await still(b); };
  return { down, up, mouse, click, drag, finger, at, far, way, view, arrow, fresh };
}
export async function slide(ok) {
  await office(async b => {
    const { down, up, mouse, click, drag, finger, at, far, way, view, arrow, fresh } = hand(b);
    const HOW = { key: { on: down, off: up }, pad: { on: async k => { const p = await arrow(k); await mouse('mouseMoved', ...p); await mouse('mousePressed', ...p); }, off: async k => mouse('mouseReleased', ...await arrow(k)) }, finger: { on: async k => finger('touchStart', [await arrow(k)]), off: () => finger('touchEnd', []) } };
    const WAY = { Left: [1, 0], Right: [-1, 0], Up: [0, 1], Down: [0, -1] };      // what lay in the middle goes the other way
    // The page itself writes down where the view is at every picture. A reading from here can come seconds late on a slow machine, and by then
    // the view may lie at the edge of the floor, where it is right to stop. on: it still goes half a second and four pictures after the
    // press, when a short tap is long over
    const TRACE = `(() => { if (!window.trace) { for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { window.pressed ??= performance.now(); }, true); (function look() { const m = __office.middle(); window.trace?.push([performance.now(), m.x, m.z]); requestAnimationFrame(look); })(); } window.trace = []; window.pressed = null; })()`;
    const on = `(() => { const seen = window.pressed === null ? [] : window.trace.filter(q => q[0] > window.pressed), a = seen.find((q, i) => i >= 4 && q[0] > window.pressed + 500), b = seen.at(-1); return !!a && Math.hypot(a[1] - b[1], a[2] - b[2]) > 0.3; })()`;
    const goes = async (how, k, what) => {
      await b.run(TRACE); const from = await at(); await HOW[how].on(k); await comes(async () => far(await at(), from) > 0.6, true, what + ' does not move'); await comes(() => b.run(on), true, what + ' does not go on while it is held'); await HOW[how].off(k);
      await still(b); const rest = await at(); await sleep(200); assert(far(await at(), rest) < 0.01, what + ' does not stop');
      const [x, y] = await b.run(`(() => { const o = __office, v = o.camera.position.clone().set(${from[0]}, 0, ${from[1]}).project(o.camera); return [v.x * o.camera.aspect, -v.y]; })()`), [wx, wy] = WAY[k]; assert(x * wx + y * wy > 0.02 && Math.abs(x * wy) + Math.abs(y * wx) < 0.12 * Math.abs(x * wx + y * wy) + 0.004, `${what} goes the wrong way: ${x.toFixed(3)}, ${y.toFixed(3)}`);
    };
    for (const [w, h, hows] of [[1600, 900, ['key', 'pad']], [390, 844, ['finger']]]) {
      if (hows[0] === 'finger') { await b.size(w, h, true); await b.send('Emulation.setTouchEmulationEnabled', { enabled: true }); }
      await fresh(w, h); for (const turn of [0, 1100]) {
        for (const how of hows) for (const k of ['Left', 'Right', 'Up', 'Down']) { await b.run(`document.getElementById('btnHome').click()`); await still(b); if (turn) { hows[0] === 'finger' ? await b.run(`(() => { const o = __office, a = ${turn / 300}, p = o.camera.position, t = o.controls.target, x = p.x - t.x, z = p.z - t.z; p.x = t.x + x * Math.cos(a) + z * Math.sin(a); p.z = t.z + z * Math.cos(a) - x * Math.sin(a); o.controls.dispatchEvent({ type: 'start' }); })()`) : await drag([200, 300], [200 + turn, 300]); await still(b); } await goes(how, k, `${how} ${k}, turned ${turn}, at ${w}`); assert.equal(await way(), true, 'no way back after sliding'); }
      }
    }
    await b.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    ok('four arrow keys and four arrows on the pad, by mouse and by finger, slide the view the right way on the screen, also with the room turned; it goes on while held and stops when let go');

    // the edge: the middle of the view stays on the floor, a metre more at most, and is there at last without a jolt
    const off = `(() => { const o = __office.office, m = __office.middle(), p = o.plan, n = o.nook, out = (a, b, c, d) => Math.hypot(Math.max(0, a - m.x, m.x - b), Math.max(0, c - m.z, m.z - d)); return Math.min(out(p.x0, p.x1, o.room.want, p.front), out(n.x0, n.x1, n.z0, n.z1)); })()`, seen = `__office.office.bounds('home').concat([...__office.office.cats.values()].map(a => a.cat.object.position.clone())).filter(q => { const v = q.clone().project(__office.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }).length`;
    for (const [w, h] of [[1280, 800], [720, 1280]]) { await fresh(w, h); for (const [turn, k] of [[0, 'Left'], [0, 'Right'], [0, 'Up'], [0, 'Down'], ...(w > h ? [[900, 'Left'], [900, 'Up']] : [])]) {
      await view('btnHome'); if (turn) { await drag([200, 500], [200 + turn * w / 1280, 500]); await still(b); } await down(k); let was = await at(), rests = 0; for (const end = Date.now() + 3 * MOST; rests < 5 && Date.now() < end;) { await sleep(100); await frames(b); const is = await at(); rests = far(is, was) < 0.004 && await b.run(off) > 0.5 ? rests + 1 : 0; was = is; } await up(k); const o = await b.run(off);
      assert(o < Math.SQRT2 + 0.02 && o > 0.5, `${k} at ${w}, turned ${turn}: ${o.toFixed(2)} off the floor`); assert(await b.run(seen) >= 1, 'the office is out of the picture'); }
      // and the drag that was there before stops there too
      for (const to of w > h ? [[-900, 0], [900, 0], [0, -500], [0, 500]] : [[-900, 0], [0, 500]]) { await view('btnHome'); for (let i = 0; i < 2; i++) await drag([w / 2 - to[0] / 2 * w / 1280, h / 2 - to[1] / 2 * h / 800], [w / 2 + to[0] / 2 * w / 1280, h / 2 + to[1] / 2 * h / 800], 'right'); await still(b); assert(await b.run(off) < Math.SQRT2 + 0.02, `the drag ${to} at ${w} goes ${await b.run(off)} off the floor`); assert(await b.run(seen) >= 1); assert.equal(await way(), true, `no way back after the drag ${to} at ${w}`); } }
    ok('the view stops at the edge of the floor, by key and by drag, in both plans and turned, and the office is still in the picture');

    // the way back: there after the shortest tap, though all of the office is still in the window. It brings all of it back
    await fresh(1600, 900); const home = await at(), all = await b.run('__office.camera.position.toArray()'); assert.equal(await way(), false); await down('Left'); await up('Left'); await still(b); assert(far(await at(), home) > 0.15, 'a short tap does nothing'); assert.equal(await way(), true); await click(...await b.run(`(r => [r.left + 20, r.top + 10])(document.getElementById('btnBack').getBoundingClientRect())`)); await still(b); assert(Math.hypot(...(await b.run('__office.camera.position.toArray()')).map((v, i) => v - all[i])) < 0.2); assert.equal(await way(), false);
    // a slide ends a glide that is under way, as a drag does
    await view('btnDoor'); const door = await at(); await view('btnHome'); assert(far(door, home) > 8); await b.run(`document.getElementById('btnDoor').click()`); assert.equal(await b.run('__office.moving'), true); await down('Right'); await comes(() => b.run('__office.moving'), false); await up('Right'); await still(b); assert(far(await at(), door) > 3, 'a slide does not end a glide'); assert.equal(await way(), true);
    // where the keyboard is in something else, the arrows are for that
    const stays = async what => { await still(b); const was = await at(); for (const k of ['Down', 'Right', 'Up', 'Left']) { await down(k); await sleep(120); await up(k); } await still(b); assert(far(await at(), was) < 0.01, 'the arrows move the room from inside ' + what); };
    await view('btnHome'); await b.run(`__office.staff.show()`); await stays('the staff list'); await b.run('__office.staff.close()'); await b.run(`__office.card.open([...__office.office.cats.keys()][0])`); await stays('a card'); await b.run('__office.card.close()');
    await press(b, '#btnConnect'); await stays('the Connect panel'); await b.run('__office.sheet.close()'); await press(b, '#btnShare'); await until(b, `!!document.getElementById('shareNames')`); await b.run(`document.getElementById('shareNames').focus()`); await stays('a field'); await b.run('__office.share.close()');
    await press(b, '#btnTour'); await stays('the tour'); await press(b, '#tour .skip'); await seek(b, 39.6); await still(b);
    await b.run(`document.querySelector('#cats button[tabindex="0"]').focus()`); const cat = await b.run('document.activeElement.dataset.id'); await down('Right'); await up('Right'); assert.notEqual(await b.run('document.activeElement.dataset.id'), cat, 'the arrows no longer go from cat to cat'); await stays('the cats');
    await b.run('document.activeElement.blur()'); await down('Tab', 9); await up('Tab', 9); await b.run(`document.getElementById('btnDoor').focus()`); await stays('a button of the bar, by keyboard'); await b.run('document.activeElement.blur()');
    // but a button that was only clicked is not where the keyboard is; and a list that opens takes the arrows at once
    await click(...await b.run(`(r => [r.left + 20, r.top + 10])(document.getElementById('btnPantry').getBoundingClientRect())`)); await still(b); assert.equal(await b.run('document.activeElement.id'), 'btnPantry'); await goes('key', 'Left', 'the key after a click in the bar');
    await down('Right'); await sleep(150); await down('s', 83); await up('s', 83); await until(b, '__office.staff.open', 'S opens the staff list'); await still(b); const under = await at(); await sleep(400); assert(far(await at(), under) < 0.01, 'the view goes on under the staff list'); await up('Right'); await b.run('__office.staff.close()');
    await b.run('document.activeElement.blur()'); await still(b); const was = await at(); for (const k of ['w', 'a', 'd', 'h', 'j', 'k', 'l']) { await down(k, k.toUpperCase().charCodeAt(0)); await sleep(30); await up(k, k.toUpperCase().charCodeAt(0)); } await still(b); assert(far(await at(), was) < 0.01, 'a letter moves the view');
    ok('the way back is there after the shortest tap and brings the whole office back; in the staff list, a card, a panel, a field, the tour and among the cats the arrows leave the room alone; S opens the list, and no letter moves the view');

  });
}

// The pad: what it may not cover, in every view, beside every paper and after sliding
export async function pad(ok) {
  await office(async b => {
    // where it lies does not depend on the way there, so the views change at once: with every way drawn, this takes an hour without a graphics card
    const { down, up, mouse, arrow, view, fresh: open } = hand(b), fresh = (w, h) => open(w, h, ''); await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const free = `(() => { const o = __office, p = document.getElementById('pad'); if (p.hidden) return ['away']; const W = document.getElementById('view').getBoundingClientRect().width, r = p.getBoundingClientRect(), hit = q => r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5, out = [];
      const s = [[-8.0, 2.35], [-8.0, 2.95], [-6.75, 2.35], [-6.75, 2.95]].map(([x, y]) => { const v = o.camera.position.clone().set(x, y, 6.1 + (-7.35 - x) * 0.36).project(o.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * innerHeight]; }); if (hit({ left: Math.min(...s.map(q => q[0])), right: Math.max(...s.map(q => q[0])), top: Math.min(...s.map(q => q[1])), bottom: Math.max(...s.map(q => q[1])) })) out.push('on YOU');
      if (r.left < 0 || r.right > W || r.bottom > innerHeight || r.top < 0.35 * innerHeight - 1) out.push('not in the lower part'); for (const e of document.querySelectorAll('.label, header, header > *, nav > *, .menu nav, #key[open] #marks, .paper:not([hidden]), #corners button, #hand:not(:empty)')) if (e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && hit(e.getBoundingClientRect())) out.push('on ' + (e.id || e.textContent));
      for (const x of [0.02, 0.2, 0.35, 0.5, 0.65, 0.98]) for (const y of [0.03, 0.25, 0.5, 0.75, 0.97]) if (!p.contains(document.elementFromPoint(r.left + x * r.width, r.top + y * r.height))) out.push('something lies on it, or a press goes through it'); return out; })()`;
    const places = []; const clear = async (what, may = false) => { await still(b); let is; for (const end = Date.now() + MOST; ; await sleep(100)) { is = await b.run(free); if (!is.length || (may && is[0] === 'away') || Date.now() > end) break; } if (!(may && is[0] === 'away')) assert.deepEqual(is, [], 'the pad, ' + what); };
    for (const [w, h] of [[1600, 900], [1280, 800], [1024, 768], [700, 700], [600, 700], [390, 844], [360, 640], [1080, 1920]]) {
      const size = `${w} by ${h}`; await fresh(w, h); await clear('the whole office at ' + size); places.push([size, await b.run(`(r => [r.width, r.height, document.getElementById('view').getBoundingClientRect().width - r.right, innerHeight - r.bottom].map(Math.round))(document.getElementById('pad').getBoundingClientRect())`)]);
      await b.run('__office.hand.press(0)'); await until(b, '!!__office.hand.treat'); for (const id of ['btnDoor', 'btnPantry']) { await view(id); await clear(id + ' with something in the hand at ' + size); } await b.run('__office.hand.putBack()');
      for (const k of [1280, 700, 390].includes(w) ? ['Left', 'Up', 'Right', 'Down'] : ['Left', 'Up']) { await view('btnDoor'); await down(k); await sleep(700); await up(k); await clear(`${k} from your door at ${size}`); }
      for (const k of ['Left', 'Down']) { await view('btnHome'); await down(k); await sleep(900); await up(k); await clear(`${k} from the whole office at ${size}`); }
      await view('btnHome'); for (const id of ['btnStaff', 'btnShare', 'btnConnect']) { await press(b, '#' + id); await clear(id + ' at ' + size, w < 620 || w === 1080); await press(b, '#' + id); }
      if (w >= 700 && w !== 1080) { await b.run(`document.getElementById('key').open = true`); await clear('the Key at ' + size); await b.run(`document.getElementById('key').open = false`); } else { await press(b, '#key summary'); await clear('the Key at ' + size, true); }
      await fresh(w, h); await b.run(`__office.card.open([...__office.office.cats].find(([, a]) => a.node.name === 'Receipts')[0])`); await clear('a card at ' + size, w < 1000 || w === 1080); await b.run('__office.card.close()'); await press(b, '#btnTour'); for (let i = 0; i < 10; i++) { if ([1600, 1024, 390].includes(w) || i === 4) await clear(`step ${i + 1} of the tour at ${size}`, w < 1000 || w === 1080); if (i < 9) await press(b, '#tour [data-do=next]'); }
    }
    // eight at your door, whose tickets take all of the lower edge: there too it finds a place
    const now = Date.now(); let nodes = Array.from({ length: 8 }, (_, i) => ({ id: 'n' + i, parent: null, kind: 'session', app: 'claude', name: 'Made-up name ' + i, status: 'waiting', tool: null, startedAt: now - 1e6, lastEventAt: now, waitingSince: now - 9e4 + i * 5e3, endedAt: null })); const engine = await standin(58476, { nodes: () => nodes, claude: { hooks: 'installed' } });
    try { await b.run(`localStorage.setItem('office.welcomed', '1')`); for (const [w, h] of [[1600, 900], [1024, 768], [700, 700], [390, 844]]) { await b.size(w, h); await b.go(PAGE); await until(b, `document.querySelectorAll('.label.ticket').length === 8`, 'eight tickets'); for (const id of ['btnHome', 'btnDoor']) { await view(id); await sleep(1000); await clear(`eight waiting, ${id} at ${w}`); } }
      // YOU slid under it by a hand, with nobody at the door: it goes out of the way, but not while a hand is on it
      nodes = [{ id: 'one', parent: null, kind: 'session', app: 'claude', name: 'Made-up name', status: 'working', tool: null, startedAt: now - 1e6, lastEventAt: now, waitingSince: null, endedAt: null }]; engine.push(); await b.size(1280, 800); await b.go(PAGE); await until(b, `__office.office.cats.size === 1`, 'one cat'); await still(b); assert.equal(await b.run(`document.querySelectorAll('.label.ticket').length`), 0); const aim = p => b.run(`(() => { const o = __office, r = document.getElementById('pad').getBoundingClientRect(), v = o.camera.position.clone(), m = o.middle(), d = o.controls.target.clone(); for (let i = 0; i < 12; i++) { v.set(${p}).project(o.camera); const x = (v.x + 1) / 2 * innerWidth - (r.left + r.width / 2), y = (1 - v.y) / 2 * innerHeight - (r.top + 66), k = 0.02; o.camera.position.x += x * k; o.controls.target.x += x * k; o.camera.position.z += y * k; o.controls.target.z += y * k; o.camera.updateMatrixWorld(); } })()`);
      const right = await arrow('Up'); await mouse('mouseMoved', ...right); await sleep(300); const lay = await b.run(`document.getElementById('pad').getBoundingClientRect().left`); await aim('-7.4, 2.6, 6.1'); await sleep(1500); assert.equal(await b.run(`document.getElementById('pad').getBoundingClientRect().left`), lay, 'it runs away under the hand'); assert((await b.run(free)).includes('on YOU'), 'the check does not put YOU under it'); await mouse('mouseMoved', 640, 400); await clear('YOU under it');
    } finally { await engine.drop(); }
    ok(`the pad covers neither YOU, a ticket, a name, a paper, the Key, the bar, what you hold, the photo nor the way back, in eight sizes, all views, the steps of the tour, with eight waiting and after sliding: ${places.map(([s, p]) => `${s} ${p[0]} x ${p[1]}, ${p[2]} and ${p[3]} from the corner`).join('; ')}`);

  });
}

// A press on the pad is no click on the room, and from a view that was moved everything else works
export async function moved(ok) {
  await office(async b => {
    const { down, up, mouse, click, drag, way, view, arrow, fresh } = hand(b);
    // with a cat right under it, and something in the hand
    await fresh(1280, 800); await b.run('__office.hand.press(0)'); await until(b, '!!__office.hand.treat'); for (const name of ['Up', 'Down', null]) {
      await mouse('mouseMoved', ...await arrow('Up')); const p = name ? await arrow(name) : (([x, y]) => [x - 40, y])(await arrow('Up')); const id = await b.run(`(() => { const o = __office, a = [...o.office.cats.values()].find(a => a.node.name === 'Receipts'), v = o.camera.position.clone(); for (let i = 0; i < 200; i++) { v.set(a.x, a.y + 0.5 * a.cat.size, a.z).project(o.camera); const x = ((v.x + 1) / 2 * innerWidth - ${p[0]}) * 0.02, y = ((1 - v.y) / 2 * innerHeight - ${p[1]}) * 0.02; for (const q of [o.camera.position, o.controls.target]) { q.x += x; q.z += y; } o.camera.updateMatrixWorld(); } return o.card.under(${p[0]}, ${p[1]}).id ?? null; })()`); assert(id, 'the check puts no cat under the pad');
      await clickAt(b, ...p); await sleep(250); assert.deepEqual(await b.run(`[__office.card.id, !!__office.hand.treat, __office.office.treats.size]`), [null, true, 0], 'a press on the pad is a click on the room'); }
    // whoever lets go of an arrow and asks for a place at once gets there
    await b.run('__office.hand.putBack()'); await view('btnHome'); const there = await b.run('__office.camera.position.toArray()'); await down('Right'); await sleep(400); await up('Right'); await b.run(`document.getElementById('btnHome').click()`); await still(b); assert.equal(await way(), false, 'the rest of a slide ends the way back'); assert(Math.hypot(...(await b.run('__office.camera.position.toArray()')).map((v, i) => v - there[i])) < 0.2);
    // and from a view that was moved everything else works: a cat, a machine, a gift, going to one cat, your door, the pantry
    await b.run('__office.hand.putBack()'); await view('btnHome'); await drag([300, 300], [420, 330]); await down('Right'); await sleep(500); await up('Right'); await still(b);
    const spot = what => b.run(`(() => { const o = __office, v = o.camera.position.clone(), n = o.office.nook, a = [...o.office.cats].find(([, a]) => a.node.name === ${JSON.stringify(what)}); for (const y of a ? [0.5, 0.8, 0.3, 1.2, 1.7] : [1.9, 1.7, 1.2]) for (const dx of [0, 0.3, -0.3, 0.5, -0.5]) { a ? v.set(a[1].x + dx * 0.6, y * a[1].cat.size, a[1].z) : v.set(n.machines[0].x + dx, y, n.z0 + 0.84); v.project(o.camera); const x = (v.x + 1) / 2 * innerWidth, q = (1 - v.y) / 2 * innerHeight, u = o.card.under(x, q); if ((a ? u.id === a[0] : u.machine === 0) && document.elementFromPoint(x, q)?.id === 'view') return [x, q]; } return null; })()`);
    await click(...await spot('Garden journal')); await comes(() => b.run(`document.getElementById('card').hidden ? null : document.getElementById('cardName').textContent`), 'Garden journal'); await press(b, '#card .go'); await still(b); await b.run('__office.card.close()'); await down('Right'); await sleep(200); await up('Right'); await view('btnPantry'); await down('Up'); await sleep(150); await up('Up'); await still(b);
    await click(...await spot(0)); await until(b, '!!__office.hand.treat', 'a machine from a moved view'); await sits(b, 'Receipts'); await click(...await spot('Receipts')); await until(b, '__office.office.treats.size === 1', 'a gift from a moved view'); assert.equal(await b.run('__office.card.id'), null); await view('btnDoor'); assert.equal(await way(), true); await view('btnHome'); assert.equal(await way(), false);
    // it is on no picture: the one to share has a camera of its own
    const from = await b.run('[__office.camera.position.toArray(), __office.controls.target.toArray()]'); await down('Left'); await until(b, `__office.camera.position.distanceTo({ x: ${from[0][0]}, y: ${from[0][1]}, z: ${from[0][2]} }) > 1`, 'the view has moved'); await up('Left'); await still(b);
    assert.deepEqual(await twoPhotos(b, `o.camera.position.fromArray(${JSON.stringify(from[0])}); o.controls.target.fromArray(${JSON.stringify(from[1])}); o.controls.update(); o.camera.updateMatrixWorld()`), [0, 0, true], 'the picture to share follows the view');
    ok('a press on the pad, or between its arrows, is no click on the cat behind it; from a view that was moved the cats, the machines, a gift, your door and the pantry work; the picture to share does not follow the view');

    // reduced motion: steps, not a glide
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await fresh(1280, 800, ''); await b.run(`window.seenAt = []; (function look() { const x = __office.middle().x; if (!(Math.abs(x - window.seenAt.at(-1)?.[0]) < 0.01)) window.seenAt.push([x, performance.now()]); requestAnimationFrame(look); })()`); await down('Right'); await until(b, 'window.seenAt.length > 3', 'steps'); await up('Right'); const steps = await b.run('window.seenAt'); steps.slice(2).forEach((s, i) => assert(s[1] - steps[i + 1][1] > 250, 'with reduced motion it glides')); await b.send('Emulation.setEmulatedMedia', { features: [] });
    ok('with reduced motion the view goes in steps, about three in a second');
  });
}

// What lies in front is seen in front, at every distance a hand can reach. Two things can spoil that, and both show as patches that come
// and go while the room turns: two colours in one and the same plane, and a graphics card that has too few steps of depth left for
// things that lie close together. The first is looked for in the shapes, the second is worked out from the lens, and then pictures are compared
const TWINS = `(async gap => {      // pairs of faces that look the same way, overlap, have two colours and lie in one plane (gap: less than this apart, in metres)
  const T = await import('three'), root = __office.office.object, planes = new Map(), found = new Map(), colour = new T.Color(); root.updateMatrixWorld(true);
  root.traverse(m => { if (!m.isMesh || m.material.transparent) return; const { position: p, color: c } = m.geometry.attributes, ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) { const id = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k), at = id.map(k => new T.Vector3().fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld)), face = at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0]));
      if (face.length() < 1e-7 || face.normalize().y < -0.5) continue;      // the camera is never under the floor
      const key = face.toArray().map(v => Math.round(v * 500)).join(); if (!planes.has(key)) planes.set(key, []);
      planes.get(key).push({ face, at, far: face.dot(at[0]), colour: c ? colour.fromBufferAttribute(c, id[0]).getHexString() : 'picture ' + m.id }); } });
  const shared = (a, b) => { let poly = a; for (let i = 0; i < 3 && poly.length; i++) { const [x, y] = b[i], [u, v] = b[(i + 1) % 3], side = q => (u - x) * (q[1] - y) - (v - y) * (q[0] - x); poly = poly.flatMap((s, j) => { const e = poly[(j + 1) % poly.length], p = side(s), q = side(e), t = p / (p - q); return [...p >= 0 ? [s] : [], ...(p >= 0) !== (q >= 0) ? [[s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]] : []]; }); }
    return poly.reduce((sum, p, i) => { const q = poly[(i + 1) % poly.length]; return sum + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0); };      // the area two triangles have in common
  for (const all of planes.values()) { const n = all[0].face, u = new T.Vector3(...Math.abs(n.x) > 0.8 ? [0, 1, 0] : [1, 0, 0]).cross(n).normalize(), v = n.clone().cross(u); all.sort((a, b) => a.far - b.far); for (const f of all) f.flat = f.at.map(p => [p.dot(u), p.dot(v)]);
    all.forEach((a, i) => { for (let j = i + 1; j < all.length && all[j].far - a.far < gap; j++) { const b = all[j]; if (a.colour !== b.colour && shared(a.flat, b.flat) > 1e-5) found.set([a.colour, b.colour].sort().join(' and ') + ', facing ' + n.toArray().map(x => x.toFixed(2)), a.at[0].toArray().map(x => x.toFixed(2)).join()); } }); }
  return [...found].map(([what, at]) => what + ', at ' + at); })`;
// The page gets a few tools: __depth.set puts the camera somewhere as a hand would, .seen is the office's own picture from there, .best the
// same with all steps of depth spent on the room, and .patches how many places of 8 by 8 dots are half or more another colour
const DEPTH = `window.__depth = (() => { const o = __office, { camera: c, renderer: r } = o, gl = r.getContext(), render = r.render.bind(r), rad = Math.PI / 180; let scene; r.render = (s, lens) => { if (lens === c) scene = s; render(s, lens); }; o.draw(); r.render = render;
  const read = () => { const { drawingBufferWidth: w, drawingBufferHeight: h } = gl, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  return { bits: gl.getParameter(gl.DEPTH_BITS),
    set({ at: [x, y, z], round, steep, far }) { c.position.set(x + far * Math.sin(round * rad) * Math.cos(steep * rad), y + far * Math.sin(steep * rad), z + far * Math.cos(round * rad) * Math.cos(steep * rad)); c.lookAt(x, y, z); c.updateMatrixWorld(); o.office.update(1e-9, c); },      // a wall goes when the camera is behind it
    seen() { o.draw(); return read(); },
    best(far) { const { near, far: end } = c; c.near = Math.max(0.3, far - 45); c.far = far + 60; c.updateProjectionMatrix(); render(scene, c); c.near = near; c.far = end; c.updateProjectionMatrix(); return read(); },
    patches(a, b) { const w = gl.drawingBufferWidth, places = new Map(); for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) { const k = (i / 4 % w >> 3) + 4096 * (Math.floor(i / 4 / w) >> 3); places.set(k, (places.get(k) ?? 0) + 1); } return [...places.values()].filter(n => n >= 32).length; } }; })(); 1`;
export async function depth(ok) {
  await office(async b => {
    const LAYER = 0.0035, STEPS = 8, told = [];      // the layers of a rug are 3.5 mm apart at least. Patches were seen with 3 steps of depth between two of them, and none with 4: this asks for twice as many
    for (const [w, h, more] of [[1280, 720, ''], [720, 1280, '&tall']]) {
      await b.size(w, h); await b.go(PAGE + '?sample&motion' + more); await until(b, '!!window.__office');
      for (const t of [20, 47]) { await b.run(`__office.seek(${t})`); assert.deepEqual(await b.run(TWINS + '(0.0005)'), [], `two colours in one plane, ${t} s into the sample${more}`); }
      await b.run(`__office.seek(20); __office.view('home')`); await b.run(DEPTH);
      // from everywhere: nothing of the room lies before the start of the lens or behind its end, but for what is closer than half a metre, and the layers of a rug are far enough apart
      const lens = await b.run(`(async () => { const T = await import('three'), o = __office, d = __depth, { camera: c, renderer: r } = o, all = new T.Box3().setFromObject(o.office.object, true), v = new T.Vector3(), render = r.render, bad = []; let n = 0, least = 1e9; r.render = () => {};
        const corners = [all.min.x, all.max.x].flatMap(x => [all.min.y, all.max.y].flatMap(y => [all.min.z, all.max.z].map(z => [x, y, z]))), home = o.controls.target.toArray(), rugs = [...o.office.teams.values()].map(t => t.group.position), p = o.office.plan;
        try { for (const at of [home, [p.x0, 0, o.office.room.want], [p.x1, 0, o.office.room.want], [p.x0, 0, p.front], [p.x1, 0, p.front]]) for (const far of [o.controls.minDistance, 30, 60, 90, 150, 220, 300, o.controls.maxDistance, 1200])      // a hand gets as far as maxDistance; on a small screen a long paper sends the camera to 850
           for (const steep of [8.64, 30, 54, 75.68]) for (let round = 0; round < 360; round += 30) {
          d.set({ at, round, steep, far }); o.draw(); n++; const deep = q => -v.set(...q).applyMatrix4(c.matrixWorldInverse).z, zs = corners.map(deep), first = Math.min(...zs), last = Math.max(...zs), rug = Math.max(...rugs.map(q => deep([q.x, 0, q.z]))) + 4, step = rug * rug * (c.far - c.near) / (c.far * c.near * 2 ** d.bits);
          least = Math.min(least, ${LAYER} / step);
          if (c.near > Math.max(0.5, first) || c.far < last || ${LAYER} / step < ${STEPS}) bad.push({ at, far, steep, round, near: c.near, first, last, steps: ${LAYER} / step }); } } finally { r.render = render; }
        return { n, least, bad: bad.slice(0, 3), many: bad.length }; })()`);
      assert.deepEqual([lens.many, lens.bad], [0, []], 'the lens' + more);
      // and as it is drawn here: turning a little at the furthest, steep and less so; and close, with a cat right before the camera
      const views = more ? [[360, 75.68, 45], [360, 54, 10]] : [[360, 75.68, 45], [360, 75.68, 45.2], [360, 75.68, 45.8], [360, 75.68, 46.8], [330, 75.68, 0], [360, 54, 15], [87, 30, 285], [87, 30, 135], [16, 8.64, 30, [-9, 0, -10]], [16, 8.64, 90, [-9, 0, 0]]];
      for (const [far, steep, round, at] of views) assert.equal(await b.run(`(() => { const d = __depth; d.set({ at: ${JSON.stringify(at ?? null)} ?? __office.controls.target.toArray(), round: ${round}, steep: ${steep}, far: ${far} }); const seen = d.seen(); return d.patches(seen, d.best(${far})); })()`), 0, `patches at ${far} m, ${steep} degrees up, turned by ${round}${more}`);
      told.push(`${lens.n} places of the camera, ${lens.least.toFixed(0)} steps of depth or more, ${views.length} pictures`);
    }
    // the picture to share has a camera of its own: it takes the same care
    await b.size(1280, 720); await b.go(PAGE + '?sample&motion'); await until(b, '!!window.__office'); await b.run('__office.seek(20)');
    for (const format of ['wide', 'tall']) { const steps = await b.run(`(() => { const { camera: c, renderer: r, share, controls } = __office, render = r.render.bind(r); let first; r.render = (s, lens) => { if (lens === c) first ??= { near: lens.near, far: lens.position.length() }; render(s, lens); }; try { share.app.picture('${format}'); } finally { r.render = render; } return ${LAYER} * first.near * 2 ** 24 / (first.far + 30) ** 2; })()`); assert(steps > STEPS, `the picture to share, ${format}: ${steps} steps`); }
    ok(`no patches where things lie close together, near or far: no two colours in one plane, in both rooms; nothing cut away by the lens. Wide: ${told[0]}; tall: ${told[1]}`);
  });
}

const PARTS = { sound, live, hands, door, card, corners, pantry, treats, slide, pad, moved, depth, tall };
export async function pageChecks(ok, ...only) {
  for (const name of only) if (!Object.hasOwn(PARTS, name)) throw new Error(`there is no part ${name}, only ${Object.keys(PARTS).join(', ')}`);
  if (process.env.OFFICE_NO_BROWSER) return console.log('skip  the checks in a browser: OFFICE_NO_BROWSER is set');
  if (!installed()) return console.log('skip  the checks in a browser: no Chrome or Edge here (OFFICE_BROWSER can name one)');
  for (const [name, part] of Object.entries(PARTS)) if (!only.length || only.includes(name)) await guard('the part ' + name, () => part(ok));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await pageChecks(t => console.log('ok  ' + t), ...process.argv.slice(2));
