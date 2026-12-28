// Prints one line about the office for a terminal's status line: 2 working · 1 at door 4m
// It asks the office that runs on this computer and prints what it says. Is there no office, or no answer at once, it prints
// nothing: no error, no waiting. It reads nothing else, writes nothing, and changes no settings. README.md shows where to put it.
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSettings } from './lib/settings.mjs';
import { isLine } from './lib/facts.mjs';

const over = () => process.exit(0);
setTimeout(over, 400);
process.on('uncaughtException', over);
process.stdout.on('error', over);
const { port } = readSettings(path.join(path.dirname(fileURLToPath(import.meta.url)), 'settings.json'));
http.get({ host: '127.0.0.1', port, path: '/line', agent: false }, res => {
  let text = ''; res.setEncoding('utf8');
  res.on('data', d => { text += d; if (text.length > 100) over(); });
  res.on('end', () => { if (res.statusCode === 200 && isLine(text)) process.stdout.write(text + '\n', over); else over(); });
}).on('error', over);
