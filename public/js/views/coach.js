import { api, h, icon, toast } from '../ui.js';
import { chooseMove, thinkTime } from '../brain.js';
import { explain, grade, hint, praise, san, warn } from '../explain.js';
import { endText, face, outcome, Table } from '../table.js';
import { getEngine, go, saved, savePrefs, state } from '../state.js';
import { sfx } from '../sound.js';
import { COACHES, coachById } from '../coaches.js';
import { Chess } from '../../vendor/chess.js';
import { chosenColor, colorPicker } from './bots.js';

const LEVELS = [['400', 'Gentle', 'Leaves you chances'], ['800', 'Easy', 'Makes some mistakes'], ['1200', 'Fair', 'Like a club beginner'], ['1600', 'Tough', 'Punishes loose pieces'], ['2000', 'Serious', 'Gives nothing away']];
const DEPTH = { depth: 13, movetime: 1600 };

export function coachSetup() {
  const u = state.user, chosen = coachById(u.prefs.coachId);
  const pre = u.prefs.coach || LEVELS.reduce((a, b) => (Math.abs(b[0] - u.ratings.rapid) < Math.abs(a - u.ratings.rapid) ? b[0] : a), '400');
  const s = saved.get('coach');
  const el = h('div.page.coachpage', h('header.top', h('h1', 'Coach'), h('p', 'Plays you, watches your moves, and lets you take a bad one back.')),
    s?.moves?.length ? h('a.resume', { href: '#/coach/game' }, face(coachById(s.coach)), h('span', `Continue with ${coachById(s.coach).name}`, h('small', `${s.moves.length} moves played`)), icon('next')) : null,
    h('fieldset.coaches', h('legend', 'Who do you want?'), COACHES.map((c) => h('label', h('input', { type: 'radio', name: 'coach', value: c.id, checked: c === chosen }), h('span', face(c), h('b', c.full), h('small', c.about))))),
    h('fieldset.levels', h('legend', 'How hard should they play?'), LEVELS.map(([v, t, d]) => h('label', h('input', { type: 'radio', name: 'level', value: v, checked: v === pre }), h('span', h('b', t, ' ', h('i', v)), h('small', d))))),
    colorPicker(),
    h('button.primary.wide', { onclick: () => {
      const level = el.querySelector('input[name=level]:checked').value, coach = el.querySelector('input[name=coach]:checked').value;
      savePrefs({ coach: level, coachId: coach });
      saved.set('coach', { coach, level, color: chosenColor(el), moves: [], caught: 0, back: 0 });
      go('coach/game');
    } }, 'Start a game'));
  return { el };
}

export function coachGame() {
  const save = saved.get('coach');
  if (!save) return go('coach');
  const { color } = save, coach = coachById(save.coach);
  const bot = { rating: Number(save.level), style: coach.style, white: coach.white, black: coach.black };
  let before = null, over = false, dead = false, job = 0, hints = 0, remarked = false;
  const t = new Table({ title: `Playing with ${coach.name}`, back: '#/coach', side: color, me: { name: state.user.username }, foe: { ...coach, rating: save.level }, onMove: judge, kind: 'coaching' });
  if (save.moves.length) t.start(undefined, save.moves);
  const say = (text, actions, mood) => t.say(coach, text, actions, mood);
  const keep = () => { save.moves = t.ucis; saved.set('coach', save); };
  const thinking = (on) => t.strips.foe.el.classList.toggle('thinking', on);

  function yourTurn(line) {
    hints = 0;
    t.allow(color);
    // Start on the position while the person is still thinking, so the verdict comes quickly.
    const fen = t.chess.fen();
    before = { fen, result: getEngine().analyse(fen, { ...DEPTH, multipv: 3 }) };
    if (line != null) say(line);
  }

  async function judge(uci) {
    const mine = ++job, b = before;
    t.allow(null);
    t.board.mark(null);
    const move = t.push(uci);
    if (ended()) return keep();
    thinking(true);
    getEngine().hurry();
    const was = await b.result;
    const now = await getEngine().analyse(t.chess.fen(), DEPTH);
    if (dead || mine !== job) return;
    thinking(false);
    const g = grade(was, now, uci);
    if (g.grade === 'mistake' || g.grade === 'blunder') {
      const why = explain(b.fen, uci, was, now);
      save.caught++;
      sfx('bad');
      t.board.arrows(why.arrows);
      t.board.mark({ [move.to]: 'bad' }, g.grade === 'blunder' ? '??' : '?');
      let shown = false;
      const options = () => [
        ['Take it back', () => { save.back++; t.board.mark(null); t.undo(1); keep(); before = b; hints = 0; t.allow(color); say(shown ? 'Go on, then.' : coach.again); }, 'primary'],
        ['Keep it', () => { t.board.mark(null); t.board.arrows([]); say(coach.onward); remarked = true; reply(); }],
        shown || !why.best ? null : ['Show better', () => { shown = true; t.board.mark(null); t.go(t.list.length - 1); t.board.arrows([{ from: why.best.slice(0, 2), to: why.best.slice(2, 4), kind: 'good' }]); say(`${why.bestSan} was the move.`, options(), 'warn'); }],
      ].filter(Boolean);
      return say(why.text, options(), 'warn');
    }
    keep();
    const nice = praise(move, g, coach.praise);
    if (nice) t.board.mark({ [move.to]: 'good' });
    remarked = !!nice || g.grade === 'inaccuracy';
    say(nice || (remarked ? `Playable, but ${san(b.fen, was.lines[0].move)} was a bit stronger.` : ''));
    reply();
  }

  async function reply() {
    const mine = ++job;
    t.go(Infinity);
    t.allow(null); thinking(true);
    const praised = t.board.marks;
    const copy = new Chess(); for (const m of t.list) copy.move(m.san);
    const [uci] = await Promise.all([chooseMove(copy, bot, getEngine()), new Promise((r) => setTimeout(r, thinkTime(t.chess)))]);
    if (dead || over || mine !== job) return;
    thinking(false);
    if (praised && t.board.marks === praised) t.board.mark(null);
    const m = t.push(uci); keep();
    if (ended()) return;
    yourTurn(warn(t.chess, m) || (remarked ? null : ''));
    remarked = false;
  }

  async function giveHint() {
    if (over || t.chess.turn() !== color || !t.allowed) return;
    const mine = job, b = before;
    getEngine().hurry();
    const r = await b.result;
    if (mine !== job || dead) return;
    const x = hint(b.fen, r, ++hints);
    if (!x) return;
    t.go(Infinity);
    t.board.arrows(x.arrows);
    t.board.mark(x.square ? { [x.square]: 'hint' } : null);
    say(x.text, hints < 2 ? [['Show me the move', giveHint]] : []);
  }
  function takeBack() {
    if (over) return;
    const n = t.chess.turn() === color ? 2 : 1;
    if (t.list.length < n) return toast('Nothing to take back yet.');
    job++; thinking(false); t.board.mark(null); t.undo(n); keep();
    if (t.chess.turn() === color) yourTurn(coach.undo); else reply();
  }
  function ended() { const o = outcome(t.chess); if (o) finish(o); return !!o; }
  async function finish(o) {
    over = true; job++; t.end(o.winner); t.allow(null); thinking(false); saved.set('coach', null); sfx('end');
    const [head, how] = endText(o, color), won = o.winner === color;
    const sum = save.caught === 0 ? "You didn't make a single serious mistake." : `I stopped you ${save.caught === 1 ? 'once' : `${save.caught} times`}, and you took ${save.back === 0 ? 'nothing' : save.back === save.caught ? (save.back === 1 ? 'it' : 'all of them') : save.back} back.`;
    say(`${won ? coach.won : o.winner === 'd' ? coach.drawn : coach.lost} ${sum}`, [], won ? 'won' : '');
    const btn = h('button', { disabled: true }, 'Review the game');
    t.extra.replaceChildren(h('div.result', h('h2', head), h('p', how), h('div.row', h('button.primary', { onclick: () => go('coach') }, 'Play again'), btn)));
    t.setTools([['flip', 'Flip board', () => t.flip()]]);
    try { const g = await api('games', { kind: 'coach', opponent: coach.full, rating: Number(save.level), color, moves: t.ucis }); btn.disabled = false; btn.onclick = () => go(`review/${g.id}`); }
    catch (e) { toast(`Game not saved. ${e.message}`, 'bad'); }
  }

  t.setTools([['hint', 'Hint', giveHint], ['undo', 'Take back', takeBack], ['flip', 'Flip board', () => t.flip()], ['flag', 'Resign', () => {
    if (over) return;
    if (!t.list.length) { saved.set('coach', null); return go('coach'); }
    say('Do you want to stop here?', [['Yes, resign', () => finish({ winner: color === 'w' ? 'b' : 'w', reason: 'resignation' }), 'danger'], ['Keep playing', () => say('')]]);
  }]]);
  if (t.chess.turn() === color) yourTurn(save.moves.length ? coach.resume : coach.start);
  else { say(save.moves.length ? '' : coach.first); remarked = !save.moves.length; reply(); }
  return { el: t.el, mounted: () => t.deal(), destroy: () => { dead = true; job++; getEngine().hurry(); t.destroy(); } };
}
