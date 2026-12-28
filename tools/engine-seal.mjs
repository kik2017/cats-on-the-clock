// Says whether vendor/engine is still the released engine, file for file. The seal was made from the tag.
//   node tools/engine-seal.mjs         prints the seal of what is there
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const vendor = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vendor');
export function seal(dir = path.join(vendor, 'engine')) {
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.relative(dir, path.join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
  const all = createHash('sha256');
  for (const f of files) all.update(`${createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}  ${f}\n`);
  return { files: files.length, sha256: all.digest('hex') };
}
export const wanted = () => JSON.parse(fs.readFileSync(path.join(vendor, 'engine.json'), 'utf8'));
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(seal()));
