// The office's own settings: settings.json in its folder, with environment variables on top.
//   port         the office's own port
//   engine       where the session dashboard is
//   startEngine  whether the office may start the engine it carries when none answers there
//   sign         the lettering on the office's wall: plain letters, one short line
// No file: the defaults below. A file that cannot be understood never gives permission to start anything; `mistake` then says so to the page.
import fs from 'node:fs';

export const DEFAULTS = { port: 58471, engine: 'http://127.0.0.1:58431', startEngine: true, sign: null };      // no sign: the page has one of its own
export const SIGN_MAX = 32;
const plain = v => typeof v === 'string' && [...v.trim()].length <= SIGN_MAX && /^[\p{L}\p{M}\p{N} .,:&'’+!?-]+$/u.test(v.trim());

const goodPort = v => Number.isInteger(v) && v >= 10000 && v <= 65535;

// The engine answers only on this computer, so no other address is taken.
function local(text) {
  try {
    const u = new URL(text);
    if (u.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(u.hostname) && u.port) return u.origin;
  } catch { /* not an address */ }
  return null;
}

export function readSettings(file, env = process.env) {
  const out = { ...DEFAULTS, mistake: false }, notes = [];
  let kept = {};
  try {
    kept = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    if (!kept || typeof kept !== 'object' || Array.isArray(kept)) throw new Error('not a JSON object');
  } catch (e) {
    if (e.code !== 'ENOENT') { out.startEngine = false; out.mistake = true; notes.push(`settings.json could not be read (${e.message}). The office will not start an engine of its own.`); }
    kept = {};
  }
  if (kept.port !== undefined) goodPort(kept.port) ? out.port = kept.port : notes.push(`"port" must be a five-digit number up to 65535: using ${out.port}.`);
  if (kept.engine !== undefined) {
    const at = local(kept.engine);
    if (at) out.engine = at; else { out.startEngine = false; out.mistake = true; notes.push(`"engine" must look like ${DEFAULTS.engine}: using that, and not starting an engine.`); }
  }
  if (kept.startEngine !== undefined) {
    if (typeof kept.startEngine !== 'boolean') { out.mistake = true; notes.push('"startEngine" must be true or false: taken as false.'); }
    if (kept.startEngine !== true) out.startEngine = false;
  }
  for (const [name, sign] of [['"sign"', kept.sign], ['OFFICE_SIGN', env.OFFICE_SIGN || undefined]]) if (sign !== undefined && sign !== null) plain(sign) ? out.sign = sign.trim().replace(/ +/g, ' ') : notes.push(`${name} must be one line of at most ${SIGN_MAX} plain letters: not used.`);
  if (env.OFFICE_PORT) goodPort(Number(env.OFFICE_PORT)) ? out.port = Number(env.OFFICE_PORT) : notes.push(`OFFICE_PORT must be a five-digit number up to 65535: using ${out.port}.`);
  if (env.OFFICE_DASHBOARD) {
    const at = local(env.OFFICE_DASHBOARD);
    if (at) out.engine = at; else notes.push(`OFFICE_DASHBOARD must look like ${DEFAULTS.engine}: using ${out.engine}.`);
  }
  if (env.OFFICE_START_ENGINE) {
    if (['0', '1'].includes(env.OFFICE_START_ENGINE)) out.startEngine = env.OFFICE_START_ENGINE === '1';
    else { out.startEngine = false; notes.push('OFFICE_START_ENGINE must be 0 or 1: taken as 0.'); }
  }
  if (out.startEngine) out.mistake = false;      // the mistake keeps nothing from starting
  return { ...out, notes };
}
