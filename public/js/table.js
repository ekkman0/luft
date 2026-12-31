import { Chess } from '../vendor/chess.js';
import { Board, pieceUrl } from './board.js';
import { clockText, h, icon, svg } from './ui.js';
import { avatar, initial } from './avatar.js';
import { moveSound } from './sound.js';
import { calm, confetti } from './motion.js';

const START = { p: 8, n: 2, b: 2, r: 2, q: 1 }, VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const END_TEXT = { checkmate: 'by checkmate', resignation: 'by resignation', time: 'on time', left: 'because the other player left', stalemate: 'by stalemate', material: 'because nobody can mate', repetition: 'by repetition', 'fifty moves': 'by the fifty-move rule', agreement: 'by agreement' };

export const face = (p) => { const f = svg(p.face ? avatar(p.face) : initial(p.name || '?'), 'face'); f.style.setProperty('--k', (Math.random() * 5).toFixed(2)); return f; };

/** Board, players, speech bubble and move list. Every way of playing is built on this. */
export class Table {
  constructor({ title, back, side = 'w', me, foe, onMove, kind = '' }) {
    this.onMove = onMove;
    this.side = side;
    this.board = new Board({ side, onMove: (uci) => this.onMove?.(uci) });
    this.strips = { me: this.#strip(me), foe: this.#strip(foe) };
    this.bubble = h('div.say', { hidden: true });
    this.moves = h('ol.moves', { 'aria-label': 'Moves' });
    this.nav = h('div.nav', ...[['first', 'First move', () => this.go(0)], ['back', 'Previous move', () => this.go(this.view - 1)], ['next', 'Next move', () => this.go(this.view + 1)], ['last', 'Latest move', () => this.go(Infinity)]]
      .map(([i, label, fn]) => h('button.quiet', { 'aria-label': label, onclick: fn }, icon(i))));
    this.extra = h('div.extra');
    this.tools = h('div.tools');
    this.el = h('section.table', { class: kind },
      h('header.bar', h('a.quiet', { href: back, 'aria-label': 'Back' }, icon('back')), this.title = h('h1', title), this.corner = h('div.corner')),
      h('div.seat.top', this.strips.foe?.el), h('div.stage', this.board.el), h('div.seat.bottom', this.strips.me?.el),
      h('div.panel', this.bubble, this.extra, h('div.log', this.moves, this.nav), this.tools));
    this.keys = (e) => {
      if (e.target.closest?.('input,dialog,.board') || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft') this.go(this.view - 1);
      if (e.key === 'ArrowRight') this.go(this.view + 1);
      if (e.key === 'f') this.flip();
    };
    addEventListener('keydown', this.keys);
    this.start();
  }
  destroy() { removeEventListener('keydown', this.keys); clearInterval(this.ticker); }

  #strip(p) {
    if (!p) return null;
    const s = { name: h('b', p.name), rating: h('span.rating', p.rating ? String(p.rating) : ''), taken: h('span.taken'), clock: h('time.clock', { hidden: true }) };
    s.el = h('div.player', face(p), h('div', h('p', s.name, ' ', s.rating, h('span.dots', h('i'), h('i'), h('i'))), s.taken), s.clock);
    return s;
  }

  /** animate: pieces that are already on the board glide to the new position. */
  start(fen, moves = [], animate = false) {
    this.startFen = fen; this.ended = null; this.said = null;
    this.chess = new Chess(fen);
    this.fens = [this.chess.fen()];
    this.list = [];
    for (const m of moves) { this.list.push(this.chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })); this.fens.push(this.chess.fen()); }
    this.view = this.list.length;
    this.#show(animate);
  }
  get live() { return this.view === this.list.length; }
  get ucis() { return this.list.map((m) => m.lan); }

  /** Whose pieces the person may move right now, or null. */
  allow(color) { this.allowed = color; this.board.movable = this.live ? color : null; this.board.select(null); }

  push(uci) {
    const wasLive = this.live;
    const m = this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    this.list.push(m);
    this.fens.push(this.chess.fen());
    if (wasLive) this.view = this.list.length;
    moveSound(m, this.chess.inCheck());
    this.#show(true);
    if (wasLive) this.moves.querySelector('.on')?.classList.add('new');
    return m;
  }
  undo(n = 1) {
    for (let i = 0; i < n && this.list.length; i++) { this.chess.undo(); this.list.pop(); this.fens.pop(); }
    this.view = this.list.length;
    this.#show(true);
  }
  go(n) {
    const v = Math.max(0, Math.min(this.list.length, n));
    if (v === this.view) return;
    const forward = v === this.view + 1;
    this.view = v;
    if (forward) moveSound(this.list[v - 1], false);
    this.#show(true);
    this.onView?.(v);
  }
  flip() { this.board.face(this.board.side === 'w' ? 'b' : 'w'); this.el.classList.toggle('flipped'); }

  /** The game is over: the beaten king tips over, the winners hop, and confetti if that's you. */
  end(winner) {
    this.over = true;
    if (this.ended) return;
    this.ended = { loser: { w: 'b', b: 'w' }[winner] };
    this.#fallen();
    if (!this.ended.loser) return;
    this.board.cheer(winner);
    if (winner === this.side) setTimeout(() => this.el.isConnected && confetti(), 480);
  }
  #fallen() { this.board.fall(this.live ? this.ended?.loser : null); }
  deal() { this.board.deal(); }
  /** Both players for a moment, before an online game. */
  intro(me, foe) {
    if (calm()) return;
    const who = (p) => h('div', face(p), h('b', p.name), h('span.rating', String(p.rating || '')));
    const v = h('div.vs', { 'aria-hidden': 'true' }, who(foe), h('i', 'vs'), who(me));
    this.board.el.parentElement.append(v);
    setTimeout(() => v.remove(), 1700);
  }

  #show(animate) {
    const m = this.list[this.view - 1];
    this.board.set(this.fens[this.view], { last: m && [m.from, m.to], animate });
    this.board.movable = this.live ? this.allowed : null;
    this.#fallen();
    this.#log();
    this.#captured();
  }
  #log() {
    const first = this.fens[0].split(' '), black = first[1] === 'b', no = Number(first[5]);
    this.moves.replaceChildren(...this.list.map((m, i) => {
      const ply = i + (black ? 1 : 0), n = no + (ply >> 1);
      const b = h('button', { class: i + 1 === this.view ? 'on' : '', 'aria-current': i + 1 === this.view ? 'true' : null, onclick: () => this.go(i + 1) }, m.san);
      if (this.grades?.[i]) b.dataset.grade = this.grades[i];
      return h('li', { class: ply % 2 ? 'b' : 'w' }, ply % 2 === 0 || i === 0 ? h('span', `${n}${ply % 2 ? '…' : '.'}`) : null, b);
    }));
    const on = this.moves.querySelector('.on');
    if (on) { const r = on.parentElement, l = this.moves; l.scrollTo({ left: r.offsetLeft - l.clientWidth / 2, top: r.offsetTop - l.clientHeight / 2 }); }
    this.nav.hidden = !this.list.length;
  }
  #captured() {
    if (this.startFen) return;
    const left = { w: { ...START }, b: { ...START } }, sum = { w: 0, b: 0 };
    for (const p of new Chess(this.fens[this.view]).board().flat()) if (p && p.type !== 'k') { left[p.color][p.type]--; sum[p.color] += VALUE[p.type]; }
    for (const who of ['me', 'foe']) {
      const s = this.strips[who]; if (!s) continue;
      const mine = (this.side === 'w') === (who === 'me') ? 'w' : 'b', theirs = mine === 'w' ? 'b' : 'w', d = sum[mine] - sum[theirs];
      s.taken.replaceChildren(...['q', 'r', 'b', 'n', 'p'].map((t) => h('span', ...Array.from({ length: Math.max(0, left[theirs][t]) }, () => h('i', { style: `background-image:url(${pieceUrl(theirs + t)})` })))).filter((g) => g.childNodes.length), d > 0 ? h('em', `+${d}`) : '');
    }
  }

  say(who, text, actions = [], mood = '') {
    const fresh = text && text !== this.said; this.said = text;
    this.bubble.hidden = !text;
    this.bubble.className = `say ${mood}`;
    this.bubble.replaceChildren(...(text ? [face(who), h('div.words', { role: 'status', class: fresh ? 'new' : '' }, h('b', who.name), h('p', text), actions.length ? h('div.row', actions.map(([label, fn, cls]) => h('button', { class: cls || '', onclick: fn }, label))) : null)] : []));
  }
  setTools(list) { this.tools.replaceChildren(...list.filter(Boolean).map(([i, label, fn, cls]) => h('button', { class: `tool ${cls || ''}`, onclick: fn }, icon(i), h('span', label)))); }

  /** clocks: { w, b } in ms. Counts down locally between updates from the server. */
  setClocks(clocks, running) {
    clearInterval(this.ticker);
    const at = performance.now(), turn = this.chess.turn();
    const draw = () => {
      for (const who of ['me', 'foe']) {
        const s = this.strips[who], c = (this.side === 'w') === (who === 'me') ? 'w' : 'b';
        const ms = clocks[c] - (running && c === turn ? performance.now() - at : 0);
        s.clock.hidden = false; s.clock.textContent = clockText(ms);
        s.clock.classList.toggle('on', c === turn && !this.over); s.clock.classList.toggle('low', ms < 20000);
      }
    };
    draw();
    if (running) this.ticker = setInterval(draw, 100);
  }
}

/** Finished? Returns { winner: 'w' | 'b' | 'd', reason } or null. */
export function outcome(ch) {
  if (ch.isCheckmate()) return { winner: ch.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  if (ch.isStalemate()) return { winner: 'd', reason: 'stalemate' };
  if (ch.isInsufficientMaterial()) return { winner: 'd', reason: 'material' };
  if (ch.isThreefoldRepetition()) return { winner: 'd', reason: 'repetition' };
  if (ch.isDraw()) return { winner: 'd', reason: 'fifty moves' };
  return null;
}
export const endText = ({ winner, reason }, me) => {
  if (!winner) return ['Game called off', 'It ended before both sides had moved. Ratings stay the same.'];
  return [winner === 'd' ? 'Draw' : winner === me ? 'You won' : 'You lost', END_TEXT[reason] || reason];
};
