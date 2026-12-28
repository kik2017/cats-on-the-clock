// The Connect panel, and the first screen a new user sees (the same panel with a welcome above it). It shows what the
// office's server says about the engine and the two tools, and sends one thing only: the press on Connect or Disconnect.
import { text, ago, memory, giveBack } from './marks.js';

const NAME = { claude: 'Claude Code', codex: 'Codex' };
const FILE = { claude: 'Claude Code’s settings file', codex: 'Codex’s hooks file' };
const base = file => String(file).split(/[\\/]/).at(-1);

export class Connect {
  // app: { trial, mode(), lost(), lostAt(), live(), sample(), tour(), changed() }
  constructor(app) {
    this.app = app; this.el = document.getElementById('sheet'); this.info = null; this.first = false; this.step = {}; this.saw = {}; this.why = null;
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.act(b.dataset.do, b.dataset.tool, b.dataset.action); });
    setInterval(() => { if (this.open && !document.hidden) this.load(); }, 5000);
  }
  get open() { return !this.el.hidden; }

  async load() {
    if (this.app.trial) return this.draw();      // there is nothing to ask
    let info;
    try {
      const r = await fetch('/connect', { cache: 'no-store' });
      info = r.ok ? await r.json() : { state: 'restart' };       // the page is newer than the server that runs
    } catch { info = { state: 'gone' }; }
    if (info.token) { this.token = info.token; delete info.token; }
    // a sign of life that came after the press is worth saying
    for (const t of ['claude', 'codex']) if (this.step[t]?.at === 'done' && info.tools?.[t].heardAt > this.step[t].when) this.saw[t] = true;
    this.info = info; this.draw();
    return info;
  }
  get nothing() { const t = this.info?.tools; return !!t && t.claude.connected === 'no' && t.codex.connected === 'no'; }

  show({ first = false, why = null } = {}) {
    this.first = first; this.why = why; this.step = {};
    this.from = document.activeElement;
    this.el.hidden = false; this.html = null; this.draw(); this.load();
    if (!why) this.el.focus({ preventScroll: true });       // one that opens by itself takes nobody's place
    this.app.changed();
  }
  close() {
    if (!this.open) return;
    const inside = this.el.contains(document.activeElement);
    this.el.hidden = true;
    if (this.first) memory.set('welcomed', '1');
    this.first = false;
    if (inside) giveBack(this.from, 'btnConnect');
    this.app.changed(true);
  }

  async act(what, tool, action) {
    const { app } = this;
    if (what === 'close') return this.close();
    if (what === 'live') { this.close(); return app.live(); }
    if (what === 'sample') { this.close(); return app.sample(); }
    if (what === 'tour') { this.close(); return app.tour(); }
    if (what === 'check') { this.info = null; this.draw(); return this.load(); }
    if (what === 'cancel') { this.step[tool] = null; return this.draw(); }
    if (what === 'look') {      // show first, change nothing
      const step = this.step[tool] = { at: 'asking', action };
      this.draw();
      let p; try { p = await (await fetch(`/connect/preview?tool=${tool}&action=${action}`, { cache: 'no-store' })).json(); } catch { p = { ok: false, error: 'The office did not answer. Nothing was changed.' }; }
      if (this.step[tool] !== step) return;
      if (p.ok && p.action !== action) p = { ok: false, error: 'The office was updated while it was running. Close it and start it again. Nothing was changed.' };
      this.step[tool] = p.ok ? { ...p, at: 'shown', action } : { at: 'failed', error: p.error };
      this.draw(); return this.el.querySelector(`[data-key="${p.ok ? 'press' : action}-${tool}"]`)?.focus();
    }
    if (what === 'press') {
      const { action } = this.step[tool];
      this.step[tool] = { ...this.step[tool], at: 'working' }; this.draw();
      let r; try {
        r = await (await fetch('/connect', { method: 'POST', headers: { 'content-type': 'application/json', 'x-office-token': this.token ?? '' }, body: JSON.stringify({ tool, action }) })).json();
      } catch { r = { ok: false, error: 'The office did not answer. Press Check again to see whether it worked.' }; }
      this.saw[tool] = false;
      if (r.ok && action === 'install') memory.set('welcomed', '1');      // whoever has connected a tool finds their own sessions at the next visit, not the sample
      this.step[tool] = r.ok ? { ...r, at: 'done', action, when: Date.now() } : { at: 'failed', error: r.error === 'refused' ? 'The office refused the press. Reload this page and try again.' : r.error };
      await this.load(); this.el.focus({ preventScroll: true });
    }
  }

  // ---- words ----
  engine() {
    const i = this.info, at = text(i?.address?.replace('http://', '') ?? '');
    if (!i) return ['', 'Looking…'];
    // why it starts none of its own; and the lines that give it another address
    const none = i.mistake ? 'There is a mistake in <code>settings.json</code>, so the office starts no engine of its own. The window that opened when you started the office says what is wrong. Correct it and start the office again.' : 'This office is set not to start its own engine (<code>startEngine</code> in <code>settings.json</code>).';
    const move = `put another address in ${i.mistake ? '' : 'a text file '}<code>settings.json</code> beside <code>server.mjs</code>, for example <code>{ "engine": "${text(i.address?.replace(/:\d+$/, at.endsWith(':58490') ? ':58495' : ':58490') ?? '')}" }</code>`;
    return {
      up: ['running', `version ${text(i.version)}${i.own ? ', came with the office' : ''}`],
      starting: ['starting', 'A few seconds.'],
      missing: ['not running', i.mayStart ? 'Close the office and start it again: it brings its engine with it.' : `Nothing answers at ${at}. ${none}`],
      old: ['too old', `${i.version ? `An engine of version ${text(i.version)}` : 'An older engine'} answers at ${at}, and the office needs ${text(i.needs)} or newer. ${i.mayStart ? `P${move.slice(1)}, and start the office again: it then starts its own.` : none}`],
      other: ['not running', `Another program is using ${at}. Close it, or ${move}. Then start the office again.`],
      silent: ['no answer', `Something at ${at} is there but slow to answer. Wait a moment, then press Check again.`],
      restart: ['not known', 'The office was updated while it was running. Close it and start it again.'],
      gone: ['not known', 'It cannot be asked while the office is stopped.'],
    }[i.state] ?? ['not known', ''];
  }
  tool(t) {
    const s = this.info?.tools?.[t], step = this.step[t], name = NAME[t], off = step?.action === 'remove';
    const b = (what, label, { main = false, action = '', key = what, says = '' } = {}) => `<button data-do="${what}" data-tool="${t}"${action ? ` data-action="${action}"` : ''} data-key="${key}-${t}"${main ? ' class="main"' : ''}${says ? ` aria-label="${says}"` : ''}${step?.at === 'asking' ? ' disabled' : ''}>${label}</button>`;
    if (!s) return ['', '', ''];
    let say = '', more = '';
    const heard = s.heardAt ? `Last activity ${ago(Date.now() - s.heardAt)}.` : `Nothing heard yet. Start a session in ${name}, or send a message in one.`;
    if (!s.found) say = `${name} is not on this computer, as far as the engine can see.`;
    else if (s.connected === 'yes') say = `<b>${this.saw[t] ? 'It works.' : 'Connected.'}</b> ${heard}`;
    else if (s.connected === 'no') say = 'Found on this computer.';
    else say = '<b>Partly connected.</b> ' + (t === 'codex' && s.reading ? `${heard} The office cannot see yet when Codex wants your permission.` : t === 'codex' ? 'Its sessions are not being read yet.' : 'Some of its signals are missing, so parts of its sessions may not show.');
    if (s.connected === 'partly') more += '<p class="moved">If this folder was moved or replaced since you connected, lines from the old place are still in the file. The README says how to take them out. Do that first: neither Finish connecting nor Disconnect does it.</p>';
    if (t === 'codex' && s.alerts && !s.alertsHeard) more += '<p class="do"><b>Its approval alerts have not been heard yet.</b> Codex asks once whether you trust them. Choose Trust: <code>/hooks</code> in the terminal, or Settings, Hooks in the app. Without it, its cats do not come to your door.</p>';
    if (step?.at === 'done' && !step.already) {
      const note = off ? step.note : /Note:/.test(step.note) ? step.note.slice(step.note.indexOf('Note:')) : '';
      more = `<p class="saved">${off ? '<b>Disconnected.</b> Its cats leave as their desks are cleared. ' : ''}${step.backup ? `Backup saved beside the original:<code class="name">${text(base(step.backup))}</code>` : step.file && !off ? 'The file did not exist before, so there was nothing to back up.' : 'No file of yours was changed.'}${note ? ' ' + text(note) : ''}</p>` + more;
    }
    if (step?.at === 'failed') more = `<p class="bad" role="alert">${text(step.error)}</p>` + more;
    if (step?.at === 'shown' || step?.at === 'working') {
      const busy = step.at === 'working', others = this.info.own ? '' : ` This engine was already running when the office started, so whatever else uses it stops hearing from ${name} as well.`;
      const why = !off ? `${t === 'codex' ? 'The engine will read Codex’s own session files, which changes nothing. For approval alerts it adds' : 'The engine adds'} these lines to ${FILE[t]}, so that ${name} can say what it is doing. Your other settings in it keep their values.`
        : `${t === 'codex' && s.reading ? 'The engine stops reading Codex’s own session files. ' : ''}${step.file ? `The engine takes its own lines out of ${FILE[t]}, and ${name} no longer tells the office what it is doing.` : 'No file of yours changes.'}${others}`;
      const file = step.file ? `<p class="file"><code>${text(step.file)}</code></p><pre tabindex="0" data-key="pre-${t}" aria-label="Exactly what is ${off ? 'taken out' : 'added'}">${text(step.text.replace(/^File: [^\n]*\n+/, ''))}</pre>
        <p class="note">${step.exists ? 'A backup of the file is made first.' : 'The file does not exist yet, so it is made new.'}</p>` : '';
      const go = `${step.file && step.exists ? 'Back up and ' : ''}${off ? 'disconnect' : 'connect'}`;
      return ['', '', `<div class="plan"><p>${why}</p>${file}<p class="acts"><button data-do="press" data-tool="${t}" data-key="press-${t}" class="main"${busy ? ' disabled' : ''}>${busy ? (off ? 'Disconnecting…' : 'Connecting…') : go[0].toUpperCase() + go.slice(1)}</button>${busy ? '' : b('cancel', 'Cancel')}</p></div>`];
    }
    // what can be done stands on the right: connect, finish it, or take it out again
    const out = this.info.actions?.includes('remove') ? b('look', 'Disconnect', { action: 'remove', key: 'remove', says: `Disconnect ${name}` }) : '';
    if (!s.found) return ['<b class="word">not found</b>', say, more];
    if (s.connected === 'yes') return [out, say, more];
    if (s.connected === 'partly' && out) more += `<p class="acts">${out}</p>`;
    return [b('look', s.connected === 'no' ? 'Connect' : 'Finish connecting', { main: true, action: 'install', key: 'install', says: s.connected === 'no' ? `Connect ${name}` : '' }), say, more];
  }

  draw() {
    if (!this.open) return;
    if (this.app.trial) {
      this.el.innerHTML = '<button class="shut" data-do="close" aria-label="Close">×</button><h2>This is a try-out</h2><p class="lead">It shows the sample run and nothing of yours, and it cannot be connected. The office for your own sessions is a download. You find it at <code>github.com/kik2017/cats-on-the-clock</code>, under Releases.</p><p class="ends"><button data-do="tour">Take the tour</button><button data-do="close">Look around the sample</button></p>';
      return;
    }
    const { info, app } = this, [engine, about] = this.engine(), lost = app.lost(), any = info?.tools && !this.nothing, sample = app.mode() === 'sample';
    const row = (key, mark, name, stamp, say, more) => `<section class="row" aria-label="${name}"><h3>${mark}${name}</h3>${stamp}${say ? `<p>${say}</p>` : ''}${more}</section>`;
    const plate = t => `<i class="plate ${t}"></i>`;
    const head = this.first ? `<h2>cats on the clock</h2><p class="tag">i thought i was timing them.</p><p class="lead">Your AI sessions, as cats in an office. Each Claude Code or Codex session on this computer gets a cat and a desk. When one needs your answer, its cat walks to your door. The room you see now is a sample. Nothing leaves this computer.</p>`
      : info?.state === 'gone' ? `<h2>The office has stopped</h2><p class="lead">${lost ? `The room shows the last picture that came${app.lostAt() ? `, at ${app.lostAt()}` : ''}. ` : ''}Start the office again, and this page goes on by itself.</p>`
      : lost ? `<h2>The engine is not answering</h2><p class="lead">The room shows the last picture that came${app.lostAt() ? `, at ${app.lostAt()}` : ''}. It comes back by itself when the engine does.</p>`
      : this.nothing ? '<h2>Nothing is connected</h2><p class="lead">Choose a tool to see what will change.</p>' : '<h2>Connections</h2>';
    const live = any && (sample || this.first) ? `<button data-do="live" data-key="live" class="main">Show my sessions</button>` : '';
    const ends = this.first ? `${live}<button data-do="tour" data-key="tour">Take the tour</button><button data-do="close" data-key="look">Look around the sample</button>`
      : `${live}${sample ? '' : '<button data-do="sample" data-key="sample">Show the sample run</button>'}<button data-do="check" data-key="check">Check again</button>`;
    // an engine that runs needs one quiet line, a missing one its own row
    const engineRow = engine === 'running' ? `<p class="engine">Engine running, ${about}</p>` : row('engine', '', 'Engine', engine ? `<b class="word">${engine}</b>` : '', about, '');
    const tools = info?.tools ? ['claude', 'codex'].map(t => row(t, plate(t), NAME[t], ...this.tool(t))).join('') : '';
    const html = `<button class="shut" data-do="close" data-key="close" aria-label="Close">×</button>${head}<div class="rows">${tools}${engineRow}</div>${this.first ? '<p class="note">Published by @waitingonthecat</p>' : ''}<p class="ends">${ends}</p>`;
    if (html === this.html) return;
    const key = this.el.contains(document.activeElement) ? document.activeElement.dataset?.key : null, top = this.el.scrollTop, pre = [...this.el.querySelectorAll('pre')].map(p => p.scrollTop);
    this.el.innerHTML = this.html = html; this.el.scrollTop = top; this.el.querySelectorAll('pre').forEach((p, i) => { p.scrollTop = pre[i] ?? 0; });
    this.el.classList.toggle('first', this.first);
    if (key) this.el.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }
}
