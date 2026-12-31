import { puzzleDb, q, tx } from './db.js';
import { HttpError } from './auth.js';
import { clampRating, delta } from './elo.js';

const BUCKET = 25;
const need = () => { if (!puzzleDb) throw new HttpError(503, 'The puzzle database is missing. Run "node tools/build-puzzles.mjs" first.'); };
const themes = puzzleDb ? q('SELECT id, name, count FROM themes ORDER BY id', puzzleDb).all() : [];
const total = puzzleDb ? q('SELECT COUNT(*) n FROM puzzles', puzzleDb).get().n : 0;
const [minB, maxB] = puzzleDb ? Object.values(q('SELECT MIN(bucket) a, MAX(bucket) b FROM puzzles', puzzleDb).get()) : [0, 0];

export const themeList = () => ({ total, themes });

const shape = (p) => ({ id: p.id, fen: p.fen, moves: p.moves.split(' '), rating: p.rating, themes: p.themes.split(' ') });

/** A random puzzle near a rating. Buckets plus a stored random number keep this an index lookup. */
function pick(rating, spread, themeId, skip) {
  need();
  for (let tries = 0; tries < 24; tries++) {
    const width = spread + tries * 40;
    const want = rating + (Math.random() * 2 - 1) * width;
    const b = Math.max(minB, Math.min(maxB, Math.floor(want / BUCKET)));
    const r = Math.floor(Math.random() * 2 ** 31);
    const p = themeId
      ? q(`SELECT p.* FROM puzzle_themes t JOIN puzzles p ON p.rowid = t.puzzle
           WHERE t.theme = ? AND t.bucket = ? AND t.r >= ? ORDER BY t.r LIMIT 1`, puzzleDb).get(themeId, b, r)
      : q('SELECT * FROM puzzles WHERE bucket = ? AND r >= ? ORDER BY r LIMIT 1', puzzleDb).get(b, r);
    if (p && !skip?.(p.id)) return shape(p);
  }
  throw new HttpError(404, 'No puzzle found for that theme at your level.');
}

export function next(user, themeName) {
  const theme = themeName ? themes.find((t) => t.name === themeName) : null;
  if (themeName && !theme) throw new HttpError(400, 'Unknown puzzle theme.');
  const done = (id) => q('SELECT 1 FROM puzzle_attempts WHERE user_id = ? AND puzzle_id = ?').get(user.id, id);
  return pick(user.r_puzzle, 60, theme?.id, done);
}

export function attempt(user, { id, win }) {
  need();
  const p = q('SELECT rating FROM puzzles WHERE id = ?', puzzleDb).get(String(id));
  if (!p) throw new HttpError(404, 'Unknown puzzle.');
  return tx(() => {
    const u = q('SELECT r_puzzle, n_puzzle, streak, best_streak FROM users WHERE id = ?').get(user.id);
    if (q('SELECT 1 FROM puzzle_attempts WHERE user_id = ? AND puzzle_id = ?').get(user.id, id)) {
      return { rating: u.r_puzzle, delta: 0, streak: u.streak };
    }
    const d = delta(u.r_puzzle, p.rating, win ? 1 : 0, u.n_puzzle);
    const rating = clampRating(u.r_puzzle + d);
    const streak = win ? u.streak + 1 : 0;
    q('INSERT INTO puzzle_attempts VALUES (?,?,?,?,?,?)').run(user.id, id, win ? 1 : 0, d, rating, Date.now());
    q('UPDATE users SET r_puzzle = ?, n_puzzle = n_puzzle + 1, streak = ?, best_streak = MAX(best_streak, ?) WHERE id = ?')
      .run(rating, streak, streak, user.id);
    return { rating, delta: d, streak };
  });
}

/** Puzzle Rush: a ladder that starts easy and climbs. */
export function rush() {
  const seen = new Set();
  return Array.from({ length: 70 }, (_, i) => {
    const p = pick(500 + i * 32, 30, null, (id) => seen.has(id));
    seen.add(p.id);
    return p;
  });
}
export function saveRush(user, score) {
  const s = Math.max(0, Math.min(70, score | 0));
  const best = q('SELECT MAX(score) b FROM rush_scores WHERE user_id = ?').get(user.id).b ?? 0;
  q('INSERT INTO rush_scores VALUES (?,?,?)').run(user.id, s, Date.now());
  return { score: s, best: Math.max(best, s), record: s > best };
}
export const rushBest = (user) => q('SELECT MAX(score) b FROM rush_scores WHERE user_id = ?').get(user.id).b ?? 0;
