import { Chess } from '../vendor/chess.js';
import { h, icon, svg } from './ui.js';
import { calm, move, POP } from './motion.js';

const FILES = 'abcdefgh';
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
/** key: colour and kind, like "wn". */
export const pieceUrl = (key) => `/pieces/${document.documentElement.dataset.pieces === 'classic' ? '' : 'luft/'}${key[0]}${key[1].toUpperCase()}.svg`;

export class Board {
  /** onMove(uci) is called for legal moves only. Set `movable` to 'w', 'b' or null. */
  constructor({ side = 'w', onMove = () => {}, still = false } = {}) {
    this.onMove = onMove;
    this.movable = null;
    this.selected = null;
    this.pieces = new Map(); // square -> { el, key }
    this.squares = h('div.squares');
    this.layer = h('div.pieces');
    this.overlay = svg('', 'arrows');
    this.badges = h('div.badges');
    this.el = h('div.board', { role: 'application', 'aria-label': 'Chess board. Use the arrow keys to move around and Enter to pick up and put down pieces.', tabindex: still ? null : '0' }, this.squares, this.layer, this.overlay, this.badges);
    if (still) { this.el.classList.add('still'); this.el.setAttribute('role', 'img'); this.el.setAttribute('aria-label', 'Chess position'); }
    this.live = h('span.sr', { 'aria-live': 'polite' });
    this.el.append(this.live);
    this.face(side);
    if (!still) this.#input();
  }

  face(side) {
    this.side = side;
    this.el.dataset.side = side;
    this.layer.classList.remove('jump');
    this.squares.replaceChildren(...Array.from({ length: 64 }, (_, i) => {
      const x = i % 8, y = i >> 3, sq = this.#name(x, y);
      const el = h('div', { class: `sq ${(x + y) % 2 ? 'dark' : 'light'}`, 'data-sq': sq });
      if (y === 7) el.append(h('i.file', sq[0]));
      if (x === 0) el.append(h('i.rank', sq[1]));
      return el;
    }));
    for (const [sq, p] of this.pieces) this.#place(p.el, sq);
    this.#paint();
    this.#badge();
    this.arrows(this.arrowList || []);
  }

  #name(x, y) { return this.side === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1); }
  #xy(sq) { const x = FILES.indexOf(sq[0]), y = 8 - sq[1]; return this.side === 'w' ? [x, y] : [7 - x, 7 - y]; }
  /* Position uses `translate`, which leaves `scale`, `rotate` and `transform` free for the animations. */
  #place(el, sq) { const [x, y] = this.#xy(sq); el.style.translate = `${x * 100}% ${y * 100}%`; }
  #at(e) {
    const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    return x >= 0 && x < 8 && y >= 0 && y < 8 ? this.#name(x, y) : null;
  }

  set(fen, { last = null, animate = true } = {}) {
    this.chess = new Chess(fen);
    this.fen = fen; this.last = last;
    const want = new Map(this.chess.board().flat().filter(Boolean).map((p) => [p.square, p.color + p.type]));
    const spare = [];
    for (const [sq, p] of this.pieces) if (want.get(sq) !== p.key) { spare.push([sq, p]); this.pieces.delete(sq); }
    this.layer.classList.toggle('jump', !animate);
    const far = (a, b) => (a.charCodeAt(0) - b.charCodeAt(0)) ** 2 + (a[1] - b[1]) ** 2;
    for (const [sq, key] of want) {
      if (this.pieces.has(sq)) continue;
      // Reuse a piece so it glides over: the one that just moved here, or else the closest of the same kind.
      let i = spare.findIndex(([from, p]) => p.key === key && last?.[1] === sq && last[0] === from);
      if (i < 0) spare.forEach(([from, p], n) => { if (p.key === key && (i < 0 || far(from, sq) < far(spare[i][0], sq))) i = n; });
      const old = i >= 0 ? spare.splice(i, 1)[0][1] : null;
      const p = old || { key, el: h('div.piece', { style: `background-image:url(${pieceUrl(key)})` }) };
      if (!old) { this.layer.append(p.el); if (animate) move(p.el, [{ scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 260, easing: POP, delay: 90, fill: 'backwards' }); }
      this.#place(p.el, sq);
      if (old && animate) this.#fly(p.el, key[1] === 'n' ? 1.24 : 1.12);
      this.pieces.set(sq, p);
    }
    const mover = last && want.get(last[1])?.[0];
    for (const [sq, p] of spare) {
      if (!animate) { p.el.remove(); continue; }
      p.el.classList.add('gone');
      setTimeout(() => p.el.remove(), 320);
      if (mover && spare.length < 3 && p.key[0] !== mover) this.#burst(sq, p.key[0]);
    }
    this.selected = null;
    this.arrows([]);
    this.#paint();
    if (animate && last && this.chess.inCheck() && !this.chess.isCheckmate()) {
      const k = [...this.pieces.values()].find((p) => p.key === `${this.chess.turn()}k`);
      move(k.el, [0, -9, 8, -6, 4, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 420, delay: 180, easing: 'ease-out' });
    }
  }
  #fly(el, height) {
    if (calm()) return;
    el.classList.add('fly');
    clearTimeout(el.landing); el.landing = setTimeout(() => el.classList.remove('fly'), 270);
    move(el, [{ scale: 1 }, { scale: height, offset: 0.4 }, { scale: 0.97, offset: 0.85 }, { scale: 1 }], { duration: 280, easing: 'ease-out' });
  }
  #burst(sq, colour) {
    if (calm()) return;
    const b = h('div.burst', { class: colour }, Array.from({ length: 8 }, (_, i) => h('i', { style: `--a:${i * 45 + 12}deg` })));
    this.#place(b, sq);
    this.layer.append(b);
    setTimeout(() => b.remove(), 620);
  }

  /** The pieces drop onto the board one after another. */
  deal() {
    for (const [sq, p] of this.pieces) {
      const [x, y] = this.#xy(sq);
      move(p.el, [{ transform: 'translateY(-70%) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 400, delay: x * 22 + Math.min(y, 7 - y) * 55, easing: POP, fill: 'backwards' });
    }
  }
  /** Tips over the king of this colour. null puts both back up. */
  fall(colour) { for (const p of this.pieces.values()) if (p.key[1] === 'k') p.el.classList.toggle('fallen', p.key[0] === colour); }
  cheer(colour) {
    let n = 0;
    for (const p of [...this.pieces.values()].filter((q) => q.key[0] === colour)) move(p.el, [{ transform: 'none' }, { transform: 'translateY(-26%)' }, { transform: 'none' }, { transform: 'translateY(-11%)' }, { transform: 'none' }], { duration: 640, delay: 520 + n++ * 34, easing: 'ease-in-out' });
  }

  /** marks: { square: 'good' | 'bad' | 'hint' }. sign: what the badge shows ('check', 'cross', '?', '??', '!'). */
  mark(marks, sign) { this.marks = marks; this.sign = sign; this.#paint(); this.#badge(true); }
  #badge(fresh) {
    this.badges.replaceChildren();
    const sq = Object.keys(this.marks || {}).find((k) => ['good', 'bad'].includes(this.marks[k]));
    if (!sq) return;
    const kind = this.marks[sq], sign = this.sign || (kind === 'good' ? 'check' : 'cross'), [x, y] = this.#xy(sq);
    this.badges.append(h('span.badge', { class: `${kind}${fresh ? ' stamp' : ''}`, style: `left:${Math.min(98.4, (x + 0.94) * 12.5)}%;top:${Math.max(1.6, (y + 0.06) * 12.5)}%` }, /^[a-z]/.test(sign) ? icon(sign) : sign));
  }

  #legal(from) { return this.chess.moves({ square: from, verbose: true }); }
  #mine(sq) { const p = sq && this.chess?.get(sq); return !!p && this.movable === p.color && this.chess.turn() === p.color; }

  #paint() {
    const targets = this.selected ? new Map(this.#legal(this.selected).map((m) => [m.to, !!m.captured])) : null;
    const check = this.chess?.inCheck() ? this.chess.board().flat().find((p) => p?.type === 'k' && p.color === this.chess.turn()).square : null;
    for (const el of this.squares.children) {
      const sq = el.dataset.sq, c = el.classList;
      c.toggle('last', !!this.last?.includes(sq)); c.toggle('sel', sq === this.selected); c.toggle('check', sq === check);
      c.toggle('to', !!targets?.has(sq) && !targets.get(sq)); c.toggle('take', !!targets?.get(sq)); c.toggle('cursor', sq === this.cursor);
      for (const k of ['good', 'bad', 'hint']) c.toggle(k, this.marks?.[sq] === k);
    }
    for (const [sq, p] of this.pieces) p.el.classList.toggle('up', sq === this.selected);
  }

  arrows(list) {
    this.arrowList = list;
    const at = (sq) => this.#xy(sq).map((v) => v * 10 + 5);
    this.overlay.innerHTML = `<svg viewBox="0 0 80 80" aria-hidden="true">${list.map(({ from, to, kind }) => {
      const [x1, y1] = at(from), [x2, y2] = at(to), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const bx = x2 - ux * 4.2, by = y2 - uy * 4.2;
      return `<g class="${kind}"><path class="shaft" pathLength="1" d="M${x1 + ux * 3} ${y1 + uy * 3}L${bx} ${by}" stroke-width="1.8" fill="none"/><path class="tip" stroke-width=".8" stroke-linejoin="round" d="M${x2 - ux * 0.9} ${y2 - uy * 0.9}L${bx - uy * 2.3} ${by + ux * 2.3}L${bx + uy * 2.3} ${by - ux * 2.3}Z"/></g>`;
    }).join('')}</svg>`;
  }

  async #try(from, to) {
    const options = this.#legal(from).filter((m) => m.to === to);
    if (!options.length) return false;
    let uci = from + to;
    if (options[0].promotion) {
      const q = await this.#promote(to);
      if (!q) { this.select(null); this.#place(this.pieces.get(from).el, from); return true; }
      uci += q;
    }
    this.mark(null);
    const m = options[0];
    this.live.textContent = `${NAMES[m.piece]} to ${to}`;
    this.onMove(uci);
    return true;
  }

  select(sq) { this.selected = sq; this.#paint(); }

  #input() {
    let drag = null;
    this.el.addEventListener('pointerdown', (e) => {
      if (e.button || this.picking) return;
      const sq = this.#at(e);
      if (!sq) return;
      this.cursor = null;
      if (this.selected && this.selected !== sq && !this.#mine(sq)) {
        const from = this.selected;
        this.#try(from, sq).then((ok) => ok || this.select(null));
        return;
      }
      if (!this.#mine(sq)) return this.select(null);
      const again = this.selected === sq;
      this.layer.classList.remove('jump');
      this.select(sq);
      this.el.setPointerCapture(e.pointerId);
      drag = { sq, again, x: e.clientX, y: e.clientY, el: this.pieces.get(sq).el, moved: false };
    });
    this.el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true;
      const r = this.el.getBoundingClientRect(), s = r.width / 8;
      drag.el.classList.add('drag');
      const lift = e.pointerType === 'touch' ? s * 0.7 : 0; // keep the piece visible above the finger
      drag.el.style.translate = `${e.clientX - r.left - s / 2}px ${e.clientY - r.top - s / 2 - lift}px`;
      const over = this.#at(e);
      for (const q of this.squares.children) q.classList.toggle('over', q.dataset.sq === over);
    });
    const end = async (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      d.el.classList.remove('drag');
      for (const q of this.squares.children) q.classList.remove('over');
      if (!d.moved) { if (d.again) this.select(null); return; }
      const to = e.type === 'pointerup' ? this.#at(e) : null;
      if (!to || to === d.sq || !(await this.#try(d.sq, to))) this.#place(d.el, d.sq);
    };
    this.el.addEventListener('pointerup', end);
    this.el.addEventListener('pointercancel', end);

    this.el.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (step) {
        e.preventDefault(); e.stopPropagation();
        const [x, y] = this.cursor ? this.#xy(this.cursor) : [4, 6];
        this.cursor = this.#name(Math.max(0, Math.min(7, x + step[0])), Math.max(0, Math.min(7, y + step[1])));
        const p = this.chess.get(this.cursor);
        this.live.textContent = `${this.cursor}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAMES[p.type]}` : ''}`;
        this.#paint();
      } else if ((e.key === 'Enter' || e.key === ' ') && this.cursor) {
        e.preventDefault();
        if (this.selected && this.selected !== this.cursor) { const c = this.cursor; this.#try(this.selected, c).then((ok) => ok || this.select(this.#mine(c) ? c : null)); }
        else this.select(this.#mine(this.cursor) && !this.selected ? this.cursor : null);
      } else if (e.key === 'Escape') this.select(null);
    });
  }

  #promote(to) {
    return new Promise((resolve) => {
      this.picking = true;
      const color = this.movable, [x, y] = this.#xy(to);
      const done = (v) => { box.remove(); this.picking = false; resolve(v); };
      const box = h('div.promote', { onpointerdown: (e) => { e.stopPropagation(); if (e.target === box) done(null); } },
        h('div', { style: `left:${x * 12.5}%;${y ? 'bottom' : 'top'}:0`, class: y ? 'up' : '' },
          ['q', 'n', 'r', 'b'].map((t) => h('button', { 'aria-label': NAMES[t], onclick: () => done(t), style: `background-image:url(${pieceUrl(color + t)})` }))));
      this.el.append(box);
      box.querySelector('button').focus();
    });
  }
}
