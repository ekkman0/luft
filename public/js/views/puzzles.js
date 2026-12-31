import { api, clockText, h, icon, num, signed, toast } from '../ui.js';
import { nearest } from '../bots.js';
import { Table } from '../table.js';
import { go, state } from '../state.js';
import { sfx } from '../sound.js';
import { confetti, count, move, POP } from '../motion.js';
import { Chess } from '../../vendor/chess.js';

const THEMES = {
  mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', fork: 'Forks', pin: 'Pins', skewer: 'Skewers', discoveredAttack: 'Discovered attacks', hangingPiece: 'Hanging pieces', sacrifice: 'Sacrifices', deflection: 'Deflection',
  backRankMate: 'Back-rank mates', trappedPiece: 'Trapped pieces', attraction: 'Attraction', quietMove: 'Quiet moves', promotion: 'Promotion', pawnEndgame: 'Pawn endgames', rookEndgame: 'Rook endgames', opening: 'Openings', middlegame: 'Middlegames', endgame: 'Endgames',
};
const LINES = { // said by the character across the board
  mateIn1: ['My king has one move left to live. Which one ends it?'], mateIn2: ['Two moves and I\'m done for. Can you see both?', 'My king looks fine. It isn\'t.'], mateIn3: ['You can force this all the way to mate.'],
  backRankMate: ['I forgot to give my king some luft.'], hangingPiece: ['I left something behind. Can you find it?'], trappedPiece: ['One of my pieces has nowhere to go.'], fork: ['You can hit two things at once here.'],
  pin: ['Something of mine is stuck. Use it.'], skewer: ['Two of my pieces are standing in a line. That was careless.'], discoveredAttack: ['Move one piece, attack with another.'], sacrifice: ['You may have to give something up first.'],
  deflection: ['One of my defenders has too much to do.'], attraction: ['Can you lure my king somewhere worse?'], quietMove: ['The best move here is a quiet one.'], promotion: ['That pawn of yours is making me nervous.'],
};
const minutes = (ms) => `${Math.floor(ms / 60e3)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const promptFor = (p) => { const t = Object.keys(LINES).find((k) => p.themes.includes(k)); const l = LINES[t] || ['I just made a mistake. Do you see it?']; return l[p.rating % l.length]; };

const rolling = (n) => { const s = h('strong', String(n)); count(s, n, { from: n - 60 }); return s; };
const bump = (el) => move(el, [{ scale: 1.45 }, { scale: 1 }], { duration: 380, easing: POP });

export async function puzzleHome() {
  const { total, themes, rushBest } = await api('puzzles'), u = state.user;
  return { el: h('div.page', h('header.top', h('h1', 'Puzzles'), h('p', `${num(total)} positions from real games`)),
    h('div.duo', h('a.big', { href: '#/puzzles/train', onclick: () => { state.puzzle = null; } }, h('span', 'Your puzzle rating'), rolling(u.ratings.puzzle), h('span', u.streak > 1 ? `${u.streak} solved in a row` : `${u.counts.puzzle} tried so far`), h('em', 'Solve puzzles', icon('go'))),
      h('a.big.rush', { href: '#/puzzles/rush' }, h('span', 'Puzzle Rush'), h('strong', rushBest ? String(rushBest) : '3:00'), h('span', rushBest ? 'Your best score' : 'Three minutes, three mistakes'), h('em', 'Start the clock', icon('go')))),
    h('h2', 'Practise one thing'), h('div.themes', themes.filter((t) => t.count).map((t) => h('a', { href: `#/puzzles/train?theme=${t.name}`, onclick: () => { state.puzzle = null; } }, h('b', THEMES[t.name]), h('span', num(t.count)))))) };
}

/** Runs one puzzle on a table. Calls done(won) at the first mistake or at the end. */
function run(t, p, { wrong, solved, allowRetry }) {
  let i = 0, dead = false;
  const side = new Chess(p.fen).turn() === 'w' ? 'b' : 'w';
  t.board.face(side); t.board.mark(null); t.allow(null);
  t.start(p.fen, [], t.board.pieces.size > 0);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  t.onMove = async (uci) => {
    const probe = new Chess(t.chess.fen());
    probe.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const right = uci === p.moves[i] || probe.isCheckmate(); // any mate is a correct answer
    t.push(uci);
    const to = uci.slice(2, 4);
    t.allow(null);
    if (!right) {
      t.board.mark({ [to]: 'bad' });
      sfx('bad'); wrong(uci);
      if (!allowRetry) return;
      await wait(700); if (dead) return;
      t.board.mark(null); t.undo(1); t.allow(side);
      return;
    }
    i++;
    t.board.mark({ [to]: 'good' });
    if (i >= p.moves.length || probe.isCheckmate()) { sfx('good'); return solved(); }
    await wait(450); if (dead) return;
    t.board.mark(null); t.push(p.moves[i++]); t.allow(side);
  };
  const ready = wait(500).then(() => { if (dead) return; t.push(p.moves[i++]); t.allow(side); });
  return {
    side, ready, stop: () => { dead = true; }, next: () => p.moves[i],
    async reveal() { dead = true; t.allow(null); t.board.mark(null); while (i < p.moves.length && t.el.isConnected) { t.push(p.moves[i++]); await wait(650); } },
  };
}

export async function puzzleTrain(params) {
  const theme = params.get('theme'), u = state.user, q = theme ? `?theme=${theme}` : '';
  let p, r, counted, usedHint, started, clock, gone = false;
  const first = (!theme && state.puzzle) || await api(`puzzles/next${q}`);
  state.puzzle = null;
  const t = new Table({ title: theme ? THEMES[theme] : 'Puzzle', back: '#/puzzles', kind: 'puzzling' });
  const score = h('div.score', h('div', h('strong', String(u.ratings.puzzle)), h('span.delta')), h('p.streak'), h('time', { class: 'timer' }, '0:00'));
  t.extra.append(score);
  const [strong, change, streak, time] = [score.querySelector('strong'), score.querySelector('.delta'), score.querySelector('.streak'), score.querySelector('time')];

  async function tally(win) {
    if (counted) return; counted = true;
    try {
      const a = await api('puzzles/attempt', { id: p.id, win });
      u.ratings.puzzle = a.rating; u.streak = a.streak; u.counts.puzzle++;
      count(strong, a.rating, { from: a.rating - a.delta }); change.textContent = signed(a.delta); change.className = `delta ${win ? 'up' : 'down'}`;
      streak.textContent = a.streak > 1 ? `${a.streak} in a row` : '';
    } catch (e) { toast(e.message, 'bad'); }
  }
  function load(puzzle) {
    p = puzzle; counted = usedHint = false; started = Date.now(); change.textContent = '';
    r?.stop();
    const who = nearest(p.rating, p.rating);
    let missed = false;
    const finished = () => { clearInterval(clock); t.setTools([['next', 'Next puzzle', next, 'primary'], ['flip', 'Flip board', () => t.flip()]]); };
    r = run(t, p, {
      allowRetry: true,
      wrong: () => { missed = true; tally(false); t.say(who, "That's not it. Try again.", [], 'warn'); },
      solved: () => { if (!missed && !usedHint) tally(true); finished(); t.say(who, missed ? 'There it is. That was the move.' : usedHint ? 'Solved with a hint, so your rating stays the same.' : ['You found it.', 'Yes. Well spotted.', 'Exactly right.'][p.rating % 3], [], 'won'); },
    });
    t.say(who, promptFor(p));
    t.bubble.querySelector('b').replaceChildren(h('i', { class: `turn ${r.side}` }), `${r.side === 'w' ? 'White' : 'Black'} to move`);
    t.setTools([['hint', 'Hint', () => {
      const m = r.next(); if (!m || !t.allowed) return;
      t.board.mark({ [m.slice(0, 2)]: 'hint' });
      if (!counted) { usedHint = true; t.say(who, "Start with this piece. With a hint, this one won't change your rating."); }
    }], ['eye', 'Show answer', async () => { if (!t.allowed) return; await tally(false); t.say(who, 'Watch this.'); await r.reveal(); if (!gone) finished(); }], ['flip', 'Flip board', () => t.flip()]]);
    clearInterval(clock);
    clock = setInterval(() => { time.textContent = minutes(Date.now() - started); }, 500);
  }
  async function next(e) { if (e) e.currentTarget.disabled = true; try { const n = await api(`puzzles/next${q}`); if (!gone) load(n); } catch (err) { toast(err.message, 'bad'); if (e) e.target.disabled = false; } }
  load(first);
  return { el: t.el, mounted: () => { if (document.documentElement.dataset.share !== 'board') t.deal(); }, destroy: () => { gone = true; clearInterval(clock); r.stop(); t.destroy(); } };
}

export async function puzzleRush() {
  const list = await api('puzzles/rush');
  let i = 0, lives = 3, score = 0, end = 0, r, timer, over = false;
  const t = new Table({ title: 'Puzzle Rush', back: '#/puzzles', kind: 'puzzling rushing' });
  const clock = h('time.clock.on', '3:00'), points = h('strong', '0'), marks = h('div.marks');
  t.extra.append(h('div.score', h('div', points, h('span.delta', 'solved')), marks, clock));
  const dot = (ok, rating) => marks.append(h('i', { class: ok ? 'ok' : 'no', title: String(rating) }, icon(ok ? 'check' : 'cross')));
  const load = () => {
    if (over || i >= list.length) return finish();
    const p = list[i++];
    r = run(t, p, { allowRetry: false,
      wrong: () => { lives--; dot(false, p.rating); setTimeout(() => (lives ? load() : finish()), 700); },
      solved: () => { score++; points.textContent = score; bump(points); dot(true, p.rating); setTimeout(load, 300); } });
    t.title.textContent = `${r.side === 'w' ? 'White' : 'Black'} to move`;
  };
  async function finish() {
    if (over) return; over = true; clearInterval(timer); r?.stop(); t.allow(null); sfx('end');
    t.title.textContent = 'Puzzle Rush';
    const box = h('div.result', h('h2', `${score} solved`), h('p', lives ? 'Time is up.' : 'Three mistakes, that was it.'), h('div.row', h('button.primary', { onclick: () => dispatchEvent(new Event('hashchange')) }, 'Go again'), h('button', { onclick: () => go('puzzles') }, 'Back to puzzles')));
    t.extra.append(box);
    try { const s = await api('puzzles/rush', { score }); if (s.record && score) { box.querySelector('p').textContent += ' New personal best!'; confetti(); } else if (s.best) box.querySelector('p').textContent += ` Your best is ${s.best}.`; } catch (e) { toast(e.message, 'bad'); }
  }
  load();
  r.ready.then(() => { if (over) return; end = Date.now() + 180e3; timer = setInterval(() => { const ms = end - Date.now(); clock.textContent = clockText(ms); clock.classList.toggle('low', ms < 20000); if (ms <= 0) finish(); }, 100); });
  return { el: t.el, mounted: () => t.deal(), destroy: () => { over = true; clearInterval(timer); r?.stop(); t.destroy(); } };
}
