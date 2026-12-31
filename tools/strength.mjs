// Do higher rated bots really beat lower rated ones? Plays quick games in Chrome for about a minute.
// Then asks the coach to explain known blunders from the puzzle database, to read through.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { launch } from './chrome.mjs';
import { startServer } from './serve-test.mjs';

const SECONDS = Number(process.argv[2] || 50);
const s = await startServer(4196), chrome = await launch(), p = await chrome.page({ mobile: false, scale: 1 });
await p.goto(s.base); await p.wait("document.querySelector('#email')");
const table = await p.eval(`
  const [{ Engine }, { chooseMove }, { Chess }] = await Promise.all([import('/js/engine.js'), import('/js/brain.js'), import('/vendor/chess.js')]);
  const PAIRS = [[250, 600], [600, 1000], [1000, 1400], [1400, 1900], [1900, 2500]], tally = PAIRS.map(() => [0, 0]), end = Date.now() + ${SECONDS * 1000};
  let next = 0;
  const worker = async () => {
    const e = Engine.browser(), look = e.analyse.bind(e); let seen = [];
    e.analyse = async (fen, o) => { const r = await look(fen, o); if (r.lines[0]) seen.push(r.lines[0].score * (fen.split(' ')[1] === 'w' ? 1 : -1)); return r; };
    const decided = () => { const l = seen.slice(-6); return l.length === 6 && (l.every((v) => v > 1200) ? 1 : l.every((v) => v < -1200) ? 0 : false); }; // both sides agree for three moves each
    while (Date.now() < end) {
      const n = next++, k = n % PAIRS.length, flip = Math.floor(n / PAIRS.length) % 2, [lo, hi] = PAIRS[k], c = new Chess(); seen = [];
      while (decided() === false && !c.isGameOver() && c.history().length < 110) await chooseMove(c, { rating: (c.turn() === 'w') === !flip ? hi : lo, style: 'balanced' }, e).then((m) => c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }));
      let white = 0.5;
      if (decided() !== false) white = decided();
      else if (c.isCheckmate()) white = c.turn() === 'w' ? 0 : 1;
      else if (!c.isGameOver()) { const { lines } = await e.analyse(c.fen(), { depth: 10 }); const v = lines[0].score * (c.turn() === 'w' ? 1 : -1); white = v > 200 ? 1 : v < -200 ? 0 : 0.5; }
      tally[k][0] += flip ? 1 - white : white; tally[k][1]++;
    }
    e.close();
  };
  await Promise.all([worker(), worker(), worker()]);
  return PAIRS.map(([a, b], i) => ({ a, b, score: tally[i][0], games: tally[i][1] }));`);
for (const r of table) console.log(`${r.b} against ${r.a}: ${r.score} of ${r.games} (${Math.round((r.score / r.games) * 100)}%, ratings predict ${Math.round(100 / (1 + 10 ** ((r.a - r.b) / 400)))}%)`);

const db = new DatabaseSync(join(import.meta.dirname, '../data/puzzles.sqlite'), { readOnly: true });
const list = db.prepare('SELECT fen, moves, themes FROM puzzles WHERE rating BETWEEN 700 AND 1700 ORDER BY r LIMIT 40').all();
const said = await p.eval(`
  const [{ Engine }, { explain, grade }, { Chess }] = await Promise.all([import('/js/engine.js'), import('/js/explain.js'), import('/vendor/chess.js')]);
  const out = [], todo = ${JSON.stringify(list)};
  await Promise.all([1, 2, 3].map(async () => { const e = Engine.browser(); for (let x; (x = todo.pop());) {
    const m = x.moves.split(' '), c = new Chess(x.fen), before = await e.analyse(x.fen, { depth: 13, movetime: 1000, multipv: 3 });
    const mv = c.move({ from: m[0].slice(0, 2), to: m[0].slice(2, 4), promotion: m[0][4] }), after = await e.analyse(c.fen(), { depth: 13, movetime: 1000 });
    out.push(grade(before, after, m[0]).grade + ' | ' + mv.san + ' then ' + m.slice(1).join(' ') + ' | ' + explain(x.fen, m[0], before, after).text + ' | ' + x.fen);
  } }));
  return out;`);
console.log(`\n${said.join('\n')}`);
if (p.errors.length) console.log('errors', p.errors);
await chrome.close(); await s.stop();
