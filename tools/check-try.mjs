// The one command to try it, as npm would run it: packed, put in place offline and started by its name. Nothing is published and
// nothing is fetched: npm works on the packed file, with a cache and settings of its own. Left out where there is no npm.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { browser, installed } from './shots.mjs';
import { standin } from './standin.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 58475, ENGINE = 58476, sleep = ms => new Promise(r => setTimeout(r, ms));
const near = path.dirname(process.execPath), npm = [path.join(near, 'node_modules/npm/bin/npm-cli.js'), path.join(near, '../lib/node_modules/npm/bin/npm-cli.js'), '/usr/share/nodejs/npm/bin/npm-cli.js'].find(f => fs.existsSync(f));

export async function tryout(ok, tmp) {
  const about = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); assert.equal(about.private, true, 'package.json must stay private until the owner publishes');
  if (!npm) return console.log('skip  the one command to try it: there is no npm here');
  const dir = path.join(tmp, 'one command'), away = path.join(dir, 'elsewhere'); fs.mkdirSync(away, { recursive: true });
  const own = { ...process.env, npm_config_cache: path.join(dir, 'cache'), npm_config_userconfig: path.join(dir, 'npmrc'), npm_config_globalconfig: path.join(dir, 'global'), npm_config_update_notifier: 'false', npm_config_offline: 'true', npm_config_loglevel: 'error' };
  const { filename, files } = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--json', '--ignore-scripts', '--pack-destination', dir], { cwd: root, env: own, encoding: 'utf8' }))[0], names = files.map(f => f.path);
  for (const must of ['bin/try.mjs', 'server.mjs', 'public/index.html', 'lib/engine.mjs', 'vendor/three/build/three.module.js', 'LICENSE', 'NOTICES.md', 'README.md']) assert(names.includes(must), 'not in the package: ' + must);
  assert.deepEqual(names.filter(n => /^(?:tools|data|dist|runtime|\.private|\.git)|settings\.json|vendor\/engine/.test(n)), []);
  const engine = await standin(ENGINE), app = spawn(process.execPath, [npm, 'exec', '--yes', '--package=' + path.join(dir, filename), '--', 'cats-on-the-clock'], { cwd: away, detached: process.platform !== 'win32', env: { ...own, OFFICE_PORT: String(PORT), OFFICE_DASHBOARD: 'http://127.0.0.1:' + ENGINE, OFFICE_OPEN: '0' } });
  let said = ''; for (const s of [app.stdout, app.stderr]) s.setEncoding('utf8').on('data', d => { said += d; });
  const ask = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((yes, no) => { const q = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers }, r => { let t = ''; r.setEncoding('utf8').on('data', d => { t += d; }).on('end', () => yes([r.statusCode, t])); }); q.on('error', no); q.end(body); });
  let b; try {
    for (let i = 0; i < 1200 && !said.includes('Ctrl+C ends it'); i++) await sleep(50); assert(said.includes(`the sample run: http://127.0.0.1:${PORT}/?sample`), 'it did not start: ' + said);
    assert.match((await ask('/'))[1], /<html lang="en" data-trial>/); assert.deepEqual(JSON.parse((await ask('/connect'))[1]), { office: true, trial: true, pages: 0 });
    const headers = { origin: `http://127.0.0.1:${PORT}`, 'content-type': 'application/json' }; assert.deepEqual([(await ask('/connect', { method: 'POST', headers, body: '{"tool":"claude","action":"install"}' }))[0], (await ask('/connect/preview?tool=claude&action=install'))[0], (await ask('/line'))[0], (await ask('/figures'))[0]], [403, 403, 404, 404]);
    if (installed()) {
      b = await browser(); await b.size(1600, 900); await b.go(`http://127.0.0.1:${PORT}/`); assert.deepEqual(await b.run(`[document.getElementById('source').textContent, document.getElementById('btnSample').hidden, __office.office.cats.size > 0]`), ['SAMPLE', true, true]);
      await b.run(`document.getElementById('btnConnect').click()`); await sleep(300); assert.match(await b.run(`document.getElementById('sheet').textContent`), /This is a try-out.*cannot be connected/s); assert.deepEqual(b.log, []);
    }
    const live = http.get({ host: '127.0.0.1', port: PORT, path: '/live', agent: false }, r => r.resume()); live.on('error', () => {}); await sleep(600); live.destroy();
    assert.deepEqual([engine.asked, engine.presses], [[], []], 'the try-out asks an engine'); assert.deepEqual(fs.readdirSync(away), [], 'it writes where it is started');
  } finally {
    await b?.close(); await engine.drop();
    // npm starts the office as a child of its own: end both
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); else try { process.kill(-app.pid); } catch { /* gone */ }
    for (let i = 0; i < 100 && await ask('/').then(() => true, () => false); i++) await sleep(50);
  }
  ok(`the one command to try it, packed and run by npm without a network: the sample run and nothing else, no engine asked, nothing written, and Connect refused (${names.length} files)`);
}
