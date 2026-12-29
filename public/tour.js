// The tour: ten short steps through the sample run, held at the second that shows every state. The paper with the
// words stays in one place, so Next never moves; rings in the room show what is meant.
import { appTag } from './theme.js';
import { frame, giveBack } from './marks.js';

const by = (app, name) => [...app.office.cats].find(([, a]) => a.node.name === name)?.[0];
const cat = name => app => ({ cat: by(app, name) }), desk = name => app => ({ desk: by(app, name) });

// in a tall picture the buttons are behind Menu
const there = el => (el.getClientRects().length ? el : document.getElementById('btnMenu'));

export const STEPS = [
  { look: ['team', 'Bakery website'], at: [desk('Bakery website')], title: 'One rug is one session',
    says: 'In cats on the clock every session has a team. Say you asked Claude Code for a bakery website. That session is the ginger cat at the big desk: the lead. The same project always has the same rug.' },
  { look: ['team', 'Bakery website'], at: [app => ({ desks: [by(app, 'Checkout form'), by(app, 'Card test')] })], title: 'Helpers sit in front',
    says: 'A session can start helpers of its own. The pale lines show who reports to whom: here “Card test” reports to “Checkout form”, and that one to the lead.' },
  { look: ['team', 'Bakery website'], at: [desk('Checkout form'), desk('Price list')], title: 'Claude or Codex',
    says: `The plate on a desk says which tool runs there. Round is ${appTag('claude')}, square is ${appTag('codex')}. This team has both.` },
  { look: ['cat', 'Checkout form'], at: [cat('Checkout form')], title: 'At work',
    says: 'A typing cat and a small green light mean the session is working. The word over it is the tool it is using, such as Edit or Bash.' },
  { look: ['door'], at: [cat('Opening hours'), cat('Trip planner'), cat('Packing list')], title: 'This is your door',
    says: 'A cat that needs your answer leaves its desk and queues here. Whoever has waited longest is first, and the yellow ticket counts how long.' },
  { look: ['team', 'Bakery website'], at: [desk('Card test'), desk('Menu photos')], title: 'Failed, and done',
    says: 'Smoke and a red cross: that one failed. A cat asleep on its laptop is done. Its desk is cleared after a while.' },
  { look: ['pantry'], at: [app => ({ cats: ['Photo album', 'Reading list', 'Receipts'].map(n => by(app, n)) })], title: 'Idle cats are in the pantry',
    says: 'A cat in the pantry is idle: its turn is over, and it is ready for your next prompt. When it has work again it walks back to its desk. Just for fun: press a vending machine, then click a cat to give it what falls out.' },
  { look: ['door'], at: [cat('Packing list'), () => ({ el: 'btnStaff' })], title: 'Click a cat, or open the staff list',
    says: 'A cat’s card says what it is doing and where to answer it. Try “Packing list”. Staff, at the top, lists everyone, also those the room has no desk for.' },
  { look: ['door'], at: [() => ({ el: 'btnWindow' }), () => ({ el: 'btnShare' })], title: 'Keep your door in sight',
    says: 'Cat CCTV shows this door in a small window beside your work, on top of other programs where the browser can. Take a photo makes a picture of your office to share.' },
  { look: ['home'], at: [() => ({ el: 'source' }), () => ({ el: 'key' })], title: 'Your own sessions, or the sample?',
    says: 'SAMPLE means made up, like all of this. LIVE means your own sessions, right now. The Key explains every mark. To look around, use the arrow keys or the four arrows in the corner of the room.', last: true },
];

export class Tour {
  // app: { office, labels, names(on), look(kind, id), spot(kind, id), begin(), end(connect), card }
  constructor(app) {
    this.app = app; this.i = -1; this.el = document.getElementById('tour'); this.rings = document.getElementById('rings');
    this.el.addEventListener('click', e => {
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (what === 'next') this.go(this.i + 1); else if (what === 'back') this.go(this.i - 1); else if (what === 'skip') this.stop(); else if (what === 'connect') this.stop(true);
    });
    addEventListener('keydown', e => { if (this.on && e.key === 'Escape' && !e.defaultPrevented) this.stop(); });
  }
  get on() { return this.i >= 0; }
  start() { this.names = this.app.labels.names; this.from = document.activeElement; this.app.names(true); this.app.begin(); this.el.hidden = false; this.go(0); }
  stop(connect = false) {
    if (!this.on) return;
    this.i = -1; this.el.hidden = true; this.rings.replaceChildren(); this.app.names(this.names); this.app.card.close(); this.app.staff.close();
    this.app.end(connect);
    if (!connect) giveBack(this.from, 'btnTour');
  }
  go(i) {
    const s = STEPS[i], first = this.i < 0;
    this.i = i; this.app.card.close(); this.app.staff.close();
    this.el.innerHTML = `<p class="count" aria-label="Step ${i + 1} of ${STEPS.length}">${i + 1} / ${STEPS.length}</p><h2 tabindex="-1">${s.title}</h2><p>${s.says}</p>` +
      `<p class="ends"><button class="skip" data-do="skip">${s.last ? 'Finish' : 'Skip the tour'}</button>${i ? '<button data-do="back">Back</button>' : ''}${s.last ? '<button class="main" data-do="connect">Connect my tools</button>' : '<button class="main" data-do="next">Next</button>'}</p>`;
    const [kind, name] = s.look;
    this.app.look(kind, name && by(this.app, name), first);
    this.rings.replaceChildren(...s.at.map(() => document.createElement('i')));
    this.el.querySelector('h2').focus({ preventScroll: true });
  }
  draw() {
    if (!this.on) return;
    STEPS[this.i].at.forEach((f, k) => {
      const what = f(this.app), ring = this.rings.children[k], r = what.el ? there(document.getElementById(what.el)).getBoundingClientRect() : this.app.spot(what);
      ring.style.display = r && !(what.cat && what.cat === this.app.card.id) ? '' : 'none';
      if (!r) return;
      ring.className = what.el ? 'small' : '';
      const pad = what.el ? 6 : 4, x0 = Math.max(3, r.left - pad), y0 = Math.max(3, r.top - pad), x1 = Math.min(frame.w - 3, r.right + pad), y1 = Math.min(frame.h - 3, r.bottom + pad);
      Object.assign(ring.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
    });
  }
}
