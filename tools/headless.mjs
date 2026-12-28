// Lets the checks run the room itself without a browser: three.js needs none for its arithmetic, and the few painted
// textures get a canvas that swallows everything.
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = p => pathToFileURL(path.join(root, 'vendor', 'three', p)).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (what, from, next) => next(what === 'three' ? ${JSON.stringify(at('build/three.module.js'))} : what.startsWith('three/addons/') ? ${JSON.stringify(at('addons/'))} + what.slice(13) : what, from);`));
const nothing = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), apply: () => nothing, set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => nothing, width: 0, height: 0, style: {} }) };
export const { Office } = await import('../public/office.js');
export const { WIDE, TALL, queueSpot } = await import('../public/room.js');
