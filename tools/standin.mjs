// A stand-in for the engine, for the checks and the pictures: it answers like it, with made-up content, and
// writes no file at all. Every request it gets is kept in `asked`.
import http from 'node:http';

export async function standin(port, { nodes = () => [], version = '0.3.0', claude = {}, codex = {}, refuse = null, stats = null } = {}) {
  const own = `http://127.0.0.1:${port}`, token = 'made-up-token', streams = new Set(), asked = [], presses = [];
  const at = {
    version, refuse, folder: null, text: null,      // folder: where an engine from elsewhere lies; text: a preview of one's own
    claude: { found: true, folder: 'C:\\Users\\you\\.claude', hooks: 'missing', heard: { hook: null }, ...claude },
    codex: { found: true, folder: 'C:\\Users\\you\\.codex', hooks: 'missing', reading: false, heard: { hook: null, files: null, ask: null }, ...codex },
  };
  const files = { claude: 'C:\\Users\\you\\.claude\\settings.json', codex: 'C:\\Users\\you\\.codex\\hooks.json' };
  const texts = {
    claude: 'File: C:\\Users\\you\\.claude\\settings.json\n\nAdded to "hooks.SessionStart" (one extra entry):\n{\n  "hooks": [\n    {\n      "type": "command",\n      "command": "C:/office/runtime/node.exe",\n      "args": [\n        "C:/office/vendor/engine/hook-forward.mjs"\n      ],\n      "async": true,\n      "timeout": 5\n    }\n  ]\n}\n\nAdded to each of these 15 events (one extra entry each):\n  UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, PermissionRequest, PermissionDenied, Notification, SubagentStart, SubagentStop, Stop, StopFailure, SessionEnd, TaskCreated, TaskCompleted, TeammateIdle\n{\n  "hooks": [\n    {\n      "type": "http",\n      "url": "http://127.0.0.1:58431/hook",\n      "timeout": 2\n    }\n  ]\n}\n\nNothing else in the file changes.\n\nThe Interrupt hook, which lets the dashboard see a turn stopped with Esc, will be left out.',
    codex: 'File: C:\\Users\\you\\.codex\\hooks.json (does not exist yet; install creates it)\n\nAdded to each of these 3 events (one extra entry each):\n  PermissionRequest, SessionStart, Stop\n\nNothing else in the file changes.',
  };
  const state = () => ({ now: Date.now(), runs: [], nodes: nodes() });
  const server = http.createServer((q, r) => {
    const json = (code, v) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(JSON.stringify(v)); };
    asked.push(`${q.method} ${q.url}`);
    if (q.headers.host !== `127.0.0.1:${port}`) return json(403, { error: 'forbidden' });
    const [path, query] = q.url.split('?');
    if (path === '/api/stream') {
      r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write(`event: state\ndata: ${JSON.stringify(state())}\n\n`);
      streams.add(r); r.on('close', () => streams.delete(r)); return;
    }
    if (path === '/api/state') return json(200, state());
    if (path === '/api/stats' && stats) return json(200, stats());      // without it: an engine that measures nothing
    if (path === '/api/setup' && q.method === 'GET' && at.version) return json(200, { version: at.version, firstRun: true, token, onboarded: false, sample: true, claude: at.claude, codex: at.codex });
    if (path === '/api/setup/preview') { const t = new URLSearchParams(query).get('tool'); return json(200, { file: files[t], exists: t === 'claude' || at.codex.hooks !== 'missing', backup: null, text: at.text ? at.text(texts[t]) : at.folder ? texts[t].replace('C:/office/vendor/engine', at.folder) : texts[t] }); }
    if (q.method === 'POST' && ['/api/setup/hooks', '/api/setup/config'].includes(path)) {
      let text = ''; q.on('data', d => { text += d; });
      return q.on('end', () => {
        // the same guard as the real one
        if (q.headers.origin !== own || q.headers['x-ccdash-token'] !== token || q.headers['content-type'] !== 'application/json') return json(403, { error: 'forbidden' });
        const body = JSON.parse(text); presses.push([path, body]);
        if (path === '/api/setup/config') { at.codex.reading = body.codex; return json(200, { ok: true, config: body }); }
        if (at.refuse) return json(409, { ok: false, error: at.refuse });
        const had = body.tool === 'claude' || at.codex.hooks !== 'missing';
        at[body.tool].hooks = body.action === 'remove' ? 'missing' : 'installed';
        json(200, { ok: true, file: files[body.tool], backup: body.tool === 'codex' && had ? files.codex + '.bak-ccdash-20260412T0920' : had ? files.claude + '.bak-ccdash-20260412T0915' : null, added: [], note: body.action === 'remove' ? 'The file is exactly as it was before the hooks were added.' : '' });
      });
    }
    json(404, {});
  });
  setInterval(() => { for (const r of streams) r.write('event: ping\ndata: {}\n\n'); }, 15000).unref();      // the sign of life of the real one; without it the office takes the engine for lost after 32 seconds
  const listen = () => new Promise((yes, no) => { server.once('error', no); server.listen(port, '127.0.0.1', yes); });
  await listen();
  const push = () => { for (const r of streams) r.write(`event: state\ndata: ${JSON.stringify(state())}\n\n`); };      // something changed
  return { at, asked, presses, streams, listen, push, drop: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
