// Builds the downloads: cats on the clock, the engine it carries, a launcher and Node.js, one archive for each system.
//
//   node tools/package.mjs                      all six, into dist/
//   node tools/package.mjs win-x64 linux-x64    some of them
//   node tools/package.mjs host                 the one for this computer
//
// It downloads Node.js from nodejs.org, and nothing else, and compares each file with the checksum kept here. What goes in is
// what git keeps, so a file that only lies in the folder cannot slip into a download: it needs a git checkout, and stops when one of
// those files has a change that is not committed. Unpacking uses the system's own tar program, which on Linux cannot open the zip for
// Windows: build on Windows or macOS.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync, gzipSync } from 'node:zlib';

export const NODE = '24.24.0';      // the Node.js release every package carries
// sha256 of its six files, from https://nodejs.org/dist/v24.24.0/SHASUMS256.txt. A new release needs its own six
export const SUMS = {
  'win-x64': '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc',
  'win-arm64': 'e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f',
  'darwin-x64': '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272',
  'darwin-arm64': 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14',
  'linux-x64': 'dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937',
  'linux-arm64': 'b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8',
};
export const FOLDER = 'cats-on-the-clock';      // inside every download. No version in it: a newer one unpacked over it keeps the path that Connect wrote down
export const HOST = `${{ win32: 'win' }[process.platform] ?? process.platform}-${process.arch}`;
export const TARGETS = Object.keys(SUMS);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Only what runs, the licences, and the two pictures the README shows. settings.json and data/ belong to one computer and never go in; neither do tools and the other pictures.
const PARTS = ['server.mjs', 'line.mjs', 'bin', 'package.json', 'README.md', 'CHANGELOG.md', 'LICENSE', 'NOTICES.md', 'docs', 'lib', 'public', 'vendor', 'shots/office-whole.png', 'shots/office-tall.png'];
const START = { win: ['start-office.cmd'], darwin: ['start-office.command', 'start-office.sh'], linux: ['start-office.sh'] };

const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// The files git keeps under these names. Throws where git does not keep this folder
function kept(names) {
  let top; try { top = git('rev-parse', '--show-cdup').trim(); } catch (e) { top = String(e.stderr || e.message).trim() || 'no'; }
  if (top) throw new Error('The downloads are made from the files git keeps, and git does not keep this folder. Make them in a clone of the repository.' + (/^[./]+$/.test(top) ? '' : `\ngit says: ${top}`));
  const files = git('ls-files', '-z', '--', ...names).split('\0').filter(Boolean), missing = names.filter(n => !files.some(f => f === n || f.startsWith(n + '/')));
  if (missing.length) throw new Error('Not kept by git: ' + missing.join(', '));
  return files;
}
// What would go into a download but is not committed as it lies here
export const changed = () => git('status', '--porcelain', '--untracked-files=no', '--', ...new Set(Object.values(START).flat()), ...PARTS).split('\n').filter(Boolean);
export const inGit = () => { try { return kept(['package.json']).length === 1; } catch { return false; } };

// [{ name, mode, data }] for one system, without Node.js
export const contents = target => kept([...START[target.split('-')[0]], ...PARTS]).map(name => ({ name, mode: /\.(sh|command)$/.test(name) ? 0o755 : 0o644, data: fs.readFileSync(path.join(root, name)) }));

// the archive for one system: { name, data }
export function pack(target, files, version) {
  const windows = target.startsWith('win'), inside = files.map(f => ({ ...f, name: `${FOLDER}/${f.name}` }));
  return { name: `${FOLDER}-${version}-${target}${windows ? '.zip' : '.tar.gz'}`, data: (windows ? zip : tarGz)(inside) };
}

export function zip(files, when = new Date()) {
  const head = [], body = [];
  const stamp = ((when.getFullYear() - 1980) << 25 | (when.getMonth() + 1) << 21 | when.getDate() << 16 | when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1) >>> 0;
  let at = 0;
  for (const f of files) {
    const name = Buffer.from(f.name), packed = deflateRawSync(f.data, { level: 9 }), common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); common.writeUInt16LE(0x800, 2); common.writeUInt16LE(8, 4); common.writeUInt32LE(stamp, 6);
    common.writeUInt32LE(crc32(f.data), 10); common.writeUInt32LE(packed.length, 14); common.writeUInt32LE(f.data.length, 18); common.writeUInt16LE(name.length, 22);
    const made = Buffer.alloc(14);      // comment length, disk, attributes, permissions, place
    made.writeUInt32LE((0o100000 | f.mode) * 65536, 6); made.writeUInt32LE(at, 10);
    body.push(Buffer.from('PK\x03\x04', 'latin1'), common, name, packed);
    head.push(Buffer.from('PK\x01\x02\x14\x03', 'latin1'), common, made, name);
    at += 30 + name.length + packed.length;
  }
  const list = Buffer.concat(head), end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, list, end]);
}

export function tarGz(files, when = new Date()) {
  const out = [];
  for (const f of files) {
    const h = Buffer.alloc(512), octal = (n, at, size) => h.write(n.toString(8).padStart(size - 1, '0'), at);
    let name = f.name, prefix = '';
    if (name.length > 100) { const cut = name.lastIndexOf('/', 154); prefix = name.slice(0, cut); name = name.slice(cut + 1); }
    if (name.length > 100) throw new Error('name too long: ' + f.name);
    h.write(name, 0); octal(f.mode, 100, 8); octal(0, 108, 8); octal(0, 116, 8); octal(f.data.length, 124, 12); octal(Math.floor(when / 1000), 136, 12);
    h.write('0', 156); h.write('ustar\x0000', 257, 'latin1'); h.write(prefix, 345);
    h.fill(' ', 148, 156); h.write(h.reduce((s, b) => s + b, 0).toString(8).padStart(6, '0') + '\0 ', 148, 'latin1');
    out.push(h, f.data, Buffer.alloc((512 - f.data.length % 512) % 512));
  }
  return gzipSync(Buffer.concat([...out, Buffer.alloc(1024)]), { level: 9 });
}

// Windows has a tar of its own that opens a zip. Another one that comes first in the PATH, such as Git's, does not.
export const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
const sha256 = data => createHash('sha256').update(data).digest('hex');
async function fetched(name) {
  const r = await fetch(`https://nodejs.org/dist/v${NODE}/${name}`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
async function runtime(target, work) {
  const windows = target.startsWith('win'), folder = `node-v${NODE}-${target}`, name = folder + (windows ? '.zip' : '.tar.gz'), data = await fetched(name);
  if (sha256(data) !== SUMS[target]) throw new Error(`${name} is not the file whose checksum is kept in tools/package.mjs`);
  fs.writeFileSync(path.join(work, name), data);
  const program = windows ? 'node.exe' : 'bin/node';
  execFileSync(TAR, ['-xf', name, `${folder}/${program}`, `${folder}/LICENSE`], { cwd: work });
  return [{ name: 'runtime/' + path.basename(program), mode: 0o755, data: fs.readFileSync(path.join(work, folder, program)) }, { name: 'runtime/LICENSE', mode: 0o644, data: fs.readFileSync(path.join(work, folder, 'LICENSE')) }];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const asked = process.argv.slice(2).map(t => (t === 'host' ? HOST : t)), targets = asked.length ? asked : TARGETS, unknown = targets.filter(t => !TARGETS.includes(t));
  if (unknown.length) { console.error(`Unknown: ${unknown.join(', ')}. Choose from ${TARGETS.join(', ')}.`); process.exit(1); }
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')), dist = path.join(root, 'dist'), lines = [];
  try {
    contents(HOST in SUMS ? HOST : 'linux-x64');
    const open = changed(); if (open.length) throw new Error(`The downloads are made from what is committed. These files have changes that are not:\n${open.join('\n')}\nCommit them or take them back, then start again.`);
  } catch (e) { console.error(e.message); process.exit(1); }
  fs.mkdirSync(dist, { recursive: true });
  const work = fs.mkdtempSync(path.join(dist, 'work-'));
  try {
    for (const target of targets) {
      const { name, data } = pack(target, [...contents(target), ...await runtime(target, work)], version);
      fs.writeFileSync(path.join(dist, name), data); lines.push(`${sha256(data)}  ${name}`);
      console.log(`dist/${name}  ${(data.length / 1e6).toFixed(1)} MB`);
    }
    fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), lines.join('\n') + '\n');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}
