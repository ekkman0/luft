import { api, h, icon, logo } from '../ui.js';
import { Board } from '../board.js';
import { BOTS } from '../bots.js';
import { COACHES, coachById } from '../coaches.js';
import { face } from '../table.js';
import { saved, state } from '../state.js';
import { Chess } from '../../vendor/chess.js';
import { botSheet } from './bots.js';
import { gameList } from './you.js';
import { tcPicker } from './online.js';

export default async function home() {
  const [record, puzzle, games] = await Promise.all([api('bots'), api('puzzles/next').catch(() => null), api('games')]);
  const u = state.user;
  const todo = BOTS.filter((b) => !record[b.id]?.win && b.rating >= u.ratings.rapid - 220).slice(0, 7);
  const running = [['bot', 'your bot game', (s) => `bots/${s.bot}`], ['coach', `your game with ${coachById(saved.get('coach')?.coach).name}`, () => 'coach/game']].map(([k, t, p]) => [saved.get(k), t, p]).filter(([s]) => s?.moves?.length);

  const parts = [h('header.top', logo(), h('h1', 'Play'), h('a', { href: '#/you', 'aria-label': 'Your profile' }, face({ name: u.username })))];
  for (const [s, text, path] of running) parts.push(h('a.resume', { href: `#/${path(s)}` }, h('span', `Go back to ${text}`, h('small', `${s.moves.length} moves played`)), icon('next')));

  parts.push(h('section.online.hero', h('img', { src: '/pieces/luft/wN.svg', alt: '' }), h('h2', 'Play online'), h('p', 'Against someone close to your rating.'), tcPicker(true), h('a.link', { href: '#/online' }, 'More times, or play a friend')));

  if (puzzle) {
    const ch = new Chess(puzzle.fen);
    const m = ch.move({ from: puzzle.moves[0].slice(0, 2), to: puzzle.moves[0].slice(2, 4), promotion: puzzle.moves[0][4] });
    const side = ch.turn(), b = new Board({ side, still: true });
    b.set(ch.fen(), { last: [m.from, m.to], animate: false });
    state.puzzle = puzzle;
    parts.push(h('section.today', h('a.mini', { href: '#/puzzles/train', 'aria-label': 'Solve this puzzle' }, b.el),
      h('div', h('h2', 'Puzzles'), h('p', `${side === 'w' ? 'White' : 'Black'} to move. Rated ${puzzle.rating}.`), h('a.button', { href: '#/puzzles/train' }, 'Solve it'), h('a.link', { href: '#/puzzles/rush' }, 'Puzzle Rush'))));
  }
  parts.push(h('section.next', h('div.head', h('h2', 'Next to beat'), h('a.link', { href: '#/bots' }, `All ${BOTS.length}`)),
    h('div.rail', todo.map((b) => h('button.tile', { onclick: () => botSheet(b, record[b.id]) }, face(b), h('b', b.name), h('span', String(b.rating)))))));
  parts.push(h('a.coachrow', { href: '#/coach' }, h('span.trio', COACHES.map((c) => face(c))), h('span', h('b', 'Play with a coach'), h('small', 'Anselm, Zara or Monty stop you when you slip, and you can take it back.')), icon('next')));
  if (games.length) parts.push(h('section.recent', h('div.head', h('h2', 'Recent games'), h('a.link', { href: '#/you' }, 'All')), gameList(games.slice(0, 4))));
  return { el: h('div.page.home', parts) };
}
