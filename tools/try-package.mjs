// Opens a finished download the way a user would: unpacks it into a new folder, starts its launcher with no other Node.js
// in reach, asks for the page, and stops it. It starts no engine and opens no browser.
//   node tools/try-package.mjs                 the one in dist/ for this system
//   node tools/try-package.mjs <file>
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOLDER, HOST, NODE, TAR } from './package.mjs';

const windows = process.platform === 'win32', PORT = 58475, sleep = ms => new Promise(r => setTimeout(r, ms));
// a PATH that holds what a launcher needs and no Node.js
export function bare(folder) {
  if (windows) return path.join(process.env.SystemRoot, 'System32');
  fs.mkdirSync(folder, { recursive: true });
  for (const tool of ['sh', 'dirname', 'readlink']) { const at = ['/usr/bin/', '/bin/'].map(d => d + tool).find(f => fs.existsSync(f)); if (at) fs.symlinkSync(at, path.join(folder, tool)); }
  return folder;
}
export const launcher = dir => windows ? ['cmd.exe', ['/d', '/c', path.join(dir, 'start-office.cmd')]] : ['/bin/sh', [path.join(dir, process.platform === 'darwin' ? 'start-office.command' : 'start-office.sh')]];
export async function launch(dir, env) {
  const [program, args] = launcher(dir), app = spawn(program, args, { env, cwd: os.tmpdir(), stdio: ['ignore', 'pipe', 'pipe'] }); let said = '', over = false;
  app.stdout.on('data', d => { said += d; }); app.stderr.on('data', d => { said += d; }); const end = new Promise(r => app.on('close', () => { over = true; r(); }));
  for (let i = 0; i < 1200 && !over && !/pid \d+/.test(said); i++) await sleep(50);
  const pid = Number(said.match(/pid (\d+)/)?.[1]) || null;
  return { said, pid, async stop() { if (pid) try { process.kill(pid); } catch { /* it has ended */ } await Promise.race([end, sleep(5000)]); app.kill(); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const file = path.resolve(process.argv[2] ?? path.join(dist, fs.readdirSync(dist).find(f => f.includes(`-${HOST}.`)) ?? `no download for ${HOST}`)), name = path.basename(file);
  const sums = path.join(path.dirname(file), 'SHA256SUMS.txt'), sum = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  assert(fs.readFileSync(sums, 'utf8').split('\n').includes(`${sum}  ${name}`), `${name} is not the file SHA256SUMS.txt lists`);
  const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cats package '))); let app;
  try {
    execFileSync(TAR, ['-xf', file, '-C', tmp]);
    assert.deepEqual(fs.readdirSync(tmp), [FOLDER]); const dir = path.join(tmp, FOLDER), node = path.join(dir, 'runtime', windows ? 'node.exe' : 'node');
    assert.equal(execFileSync(node, ['--version'], { encoding: 'utf8' }).trim(), 'v' + NODE);
    const env = { PATH: bare(path.join(tmp, 'bin')), HOME: tmp, USERPROFILE: tmp, TEMP: os.tmpdir(), TMP: os.tmpdir(), OFFICE_PORT: String(PORT), OFFICE_START_ENGINE: '0', OFFICE_DASHBOARD: 'http://127.0.0.1:58476', OFFICE_OPEN: '0' };
    if (windows) Object.assign(env, { SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec });
    app = await launch(dir, env); assert(app.pid, 'the launcher did not open the office:\n' + app.said);
    const page = await fetch(`http://127.0.0.1:${PORT}/?sample`); assert.equal(page.status, 200); assert((await page.text()).includes('<title>cats on the clock</title>'));
    for (const f of ['/main.js', '/sample.js', '/vendor/three/build/three.module.js']) assert.equal((await fetch(`http://127.0.0.1:${PORT}${f}`)).status, 200, f);
    console.log(`ok  ${name} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB): unpacked, its launcher opens the office on its own Node.js ${NODE}, with no other in reach`);
  } finally { await app?.stop(); for (let i = 0; i < 20; i++) { try { fs.rmSync(tmp, { recursive: true, force: true }); break; } catch { await sleep(300); } } }
}
