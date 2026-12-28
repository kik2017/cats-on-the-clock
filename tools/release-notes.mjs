// Writes the text of a release from that version's entry in CHANGELOG.md. No entry, no text: it stops with an error.
//   node tools/release-notes.mjs v1.0.0 > notes.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export function notes(log, version) {
  const parts = log.replaceAll('\r', '').split(/^## /m).slice(1), mine = parts.find(p => p.split(/\s/)[0] === version), said = mine?.slice(mine.indexOf('\n')).trim();
  if (!said) throw new Error(`CHANGELOG.md says nothing about ${version}`);
  return `${said}

**Which file:** Windows \`win-x64\` (Intel or AMD) or \`win-arm64\`, Mac \`darwin-arm64\` (Apple silicon) or \`darwin-x64\` (Intel), Linux \`linux-x64\` or \`linux-arm64\`. Unpack it and start the launcher inside. The README has the steps, also for the warning your system may show: the files are not signed. \`SHA256SUMS.txt\` has their checksums.

This is an unofficial project, not affiliated with or endorsed by Anthropic or OpenAI.
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = (process.argv[2] ?? '').replace(/^v/, ''), { version: here } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (version !== here) { console.error(`Asked for "${version}", but package.json says ${here}.`); process.exit(1); }
  process.stdout.write(notes(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), version));
}
