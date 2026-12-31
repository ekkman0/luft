import { api, h } from '../ui.js';
import { count } from '../motion.js';
import { winPct } from '../engine.js';
import { explain, grade } from '../explain.js';
import { botById } from '../bots.js';
import { Table } from '../table.js';
import { getEngine, state } from '../state.js';
import { coachById, coachNamed } from '../coaches.js';

const WORDS = { great: 'Only good move', best: 'Best move', excellent: 'Excellent', good: 'Good', inaccuracy: 'Inaccurate', mistake: 'Mistake', blunder: 'Blunder' };
/** Accuracy for one move from the winning chances it gave up (Lichess formula). */
const accuracy = (loss) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

export default async function review(params, id) {
  const g = await api(`game?id=${encodeURIComponent(id)}`), signal = {};
  const bot = botById(g.botId), foeName = g.you === 'w' ? g.black : g.white;
  const coach = g.kind === 'coach' ? coachNamed(foeName) : coachById(state.user.prefs.coachId);
  const player = (c) => { const name = c === 'w' ? g.white : g.black, rating = c === 'w' ? g.whiteRating : g.blackRating; return c === g.you ? { name, rating } : { name, rating, face: bot?.face || (g.kind === 'coach' ? coach.face : null) }; };
  const t = new Table({ title: 'Review', back: '#/you', side: g.you, me: player(g.you), foe: player(g.you === 'w' ? 'b' : 'w'), kind: 'reviewing' });
  t.start(undefined, g.moves);
  t.grades = [];
  const an = [], info = [];
  const bar = h('div.progress', h('i')), graph = h('div.graph'), sums = h('div.sums');
  t.extra.append(bar, graph, sums);
  t.setTools([['flip', 'Flip board', () => t.flip()]]);
  // The result decides the score once the game is over; the engine has nothing to say there.
  const terminal = (i) => { const last = t.list[i - 1]; return last?.san.includes('#') ? { lines: [{ score: -10000, mate: 0, pv: [] }] } : null; };
  const white = (i) => { const l = an[i]?.lines[0]; if (!l) return 50; const v = winPct(l.score); return (i % 2 === 0) ? v : 100 - v; };

  function draw() {
    const n = g.moves.length, x = (i) => (i / Math.max(1, n)) * 300;
    const pts = an.map((_, i) => `${x(i).toFixed(1)},${(100 - white(i)).toFixed(1)}`);
    graph.innerHTML = `<svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="White's winning chances through the game"><path class="w" d="M0,100L${pts.join('L')}L${x(an.length - 1)},100Z"/><path class="mid" d="M0,50H300"/>${info.map((m, i) => (m && ['mistake', 'blunder'].includes(m.grade) ? `<path class="dot ${m.grade}" d="M${x(i + 1)},${100 - white(i + 1)}h.01"/>` : '')).join('')}<path class="now" d="M${x(t.view)},0V100"/></svg>`;
  }
  graph.addEventListener('click', (e) => { const r = graph.getBoundingClientRect(); t.go(Math.round(((e.clientX - r.left) / r.width) * g.moves.length)); });

  function comment() {
    draw();
    const i = t.view - 1, m = info[i];
    if (i < 0) return t.say(coach, 'Step through the game with the arrows and I\'ll tell you what I think.');
    if (!m) return t.say(coach, an.length > i ? '' : 'I haven\'t looked at this move yet.');
    const mv = t.list[i], best = m.best && m.best !== mv.lan;
    const bad = ['inaccuracy', 'mistake', 'blunder'].includes(m.grade);
    t.say(coach, bad ? m.text : m.grade === 'great' ? `${mv.san} was the only move that worked.` : m.grade === 'best' ? `${mv.san} is what I would play.` : `${mv.san} is fine.${best ? ` I slightly prefer ${m.bestSan}.` : ''}`, [], bad ? 'warn' : '');
    t.bubble.querySelector('b').textContent = `${WORDS[m.grade]}: ${mv.san}`;
    t.board.mark({ [mv.to]: bad ? 'bad' : ['great', 'best'].includes(m.grade) ? 'good' : undefined }, { inaccuracy: '?!', mistake: '?', blunder: '??', great: '!' }[m.grade]);
    t.board.arrows(bad && m.best ? [{ from: m.best.slice(0, 2), to: m.best.slice(2, 4), kind: 'good' }] : []);
  }
  t.onView = comment;

  function summary() {
    const side = (c) => {
      const mine = info.filter((_, i) => (i % 2 === 0) === (c === 'w')), acc = mine.length ? mine.reduce((s, m) => s + accuracy(m.loss), 0) / mine.length : 100;
      const n = (k) => mine.filter((m) => m.grade === k).length;
      const pct = h('strong'); count(pct, Math.round(acc), { from: 0, unit: '%', ms: 1100 });
      return h('div', h('span', c === 'w' ? g.white : g.black), pct, h('small', 'accuracy'), h('p', [['mistake', 'mistakes', 'mistake'], ['blunder', 'blunders', 'blunder']].map(([k, many, one]) => `${n(k)} ${n(k) === 1 ? one : many}`).join(', ')));
    };
    sums.replaceChildren(side(g.you), side(g.you === 'w' ? 'b' : 'w'));
  }

  (async () => {
    const eng = getEngine();
    for (let i = 0; i <= g.moves.length; i++) {
      an[i] = terminal(i) || await eng.analyse(t.fens[i], { depth: 12, movetime: 700, multipv: i < g.moves.length ? 2 : 1, signal });
      if (signal.aborted) return;
      if (!an[i].lines.length) an[i].lines = [{ score: 0, mate: null, pv: [] }]; // drawn positions
      if (i) {
        const gr = grade(an[i - 1], an[i], g.moves[i - 1]);
        const why = ['inaccuracy', 'mistake', 'blunder'].includes(gr.grade) ? explain(t.fens[i - 1], g.moves[i - 1], an[i - 1], an[i].lines[0].move ? an[i] : { lines: [] }, { review: (i % 2 === 1) === (g.you === 'w') ? 'you' : 'them' }) : {};
        info[i - 1] = { ...gr, ...why, best: an[i - 1].lines[0].move, bestSan: why.bestSan || explainBest(i - 1) };
        t.grades[i - 1] = gr.grade;
        if (i === t.view) comment();
      }
      bar.firstChild.style.width = `${(i / g.moves.length) * 100}%`;
      draw();
      if (i % 6 === 0) grades();
    }
    bar.remove(); grades(); summary();
    t.say(coach, 'All done. Step through the game with the arrows, or tap a red dot on the graph.');
  })().catch((e) => { console.error(e); if (!signal.aborted) t.say(coach, "I couldn't finish looking at this game. Open it again to retry."); });
  const explainBest = (i) => { const m = an[i].lines[0].move; const c = new t.chess.constructor(t.fens[i]); try { return c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san; } catch { return ''; } };
  const grades = () => [...t.moves.querySelectorAll('button')].forEach((b, i) => { if (t.grades[i]) b.dataset.grade = t.grades[i]; });
  t.say(coach, "Give me a moment, I'm looking through your game.");
  return { el: t.el, mounted: () => t.deal(), destroy: () => { signal.aborted = true; getEngine().hurry(); t.destroy(); } };
}
