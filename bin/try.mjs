#!/usr/bin/env node
// One command to try it: the office with its sample run, in your browser. It asks no engine, cannot connect to anything,
// shows nothing of yours and writes no file. The office for your own sessions is the download: README.md, Install.
import net from 'node:net';

if (Number(process.versions.node.split('.')[0]) < 22) { console.error(`cats on the clock needs Node.js 22 or newer; this is ${process.versions.node}.`); process.exit(1); }
const free = port => new Promise(yes => { const s = net.createServer().once('error', () => yes(false)); s.listen(port, '127.0.0.1', () => s.close(() => yes(true))); });
if (!process.env.OFFICE_PORT) for (const port of [58486, 58487, 58488, 58489]) if (await free(port)) { process.env.OFFICE_PORT = String(port); break; }
Object.assign(process.env, { OFFICE_TRIAL: '1', OFFICE_START_ENGINE: '0' });
if (!process.argv.includes('--open')) process.argv.push('--open');
await import('../server.mjs');
