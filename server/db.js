import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dataDir = process.env.DATA_DIR || join(root, 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(join(dataDir, 'luft.sqlite'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 3000;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT,
  google_sub TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  prefs TEXT NOT NULL DEFAULT '{}',
  r_bullet INTEGER NOT NULL, n_bullet INTEGER NOT NULL DEFAULT 0,
  r_blitz INTEGER NOT NULL, n_blitz INTEGER NOT NULL DEFAULT 0,
  r_rapid INTEGER NOT NULL, n_rapid INTEGER NOT NULL DEFAULT 0,
  r_puzzle INTEGER NOT NULL, n_puzzle INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  white_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  black_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  white_name TEXT NOT NULL, black_name TEXT NOT NULL,
  white_rating INTEGER, black_rating INTEGER,
  white_delta INTEGER, black_delta INTEGER,
  bot_id TEXT, tc TEXT,
  moves TEXT NOT NULL, result TEXT NOT NULL, reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS games_white ON games(white_id, created_at);
CREATE INDEX IF NOT EXISTS games_black ON games(black_id, created_at);
CREATE TABLE IF NOT EXISTS puzzle_attempts (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL,
  win INTEGER NOT NULL, delta INTEGER NOT NULL, rating INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (user_id, puzzle_id)
);
CREATE TABLE IF NOT EXISTS rush_scores (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL, at INTEGER NOT NULL
);
`);

const puzzlePath = process.env.PUZZLE_DB || join(root, 'data', 'puzzles.sqlite');
export const puzzleDb = existsSync(puzzlePath) ? new DatabaseSync(puzzlePath, { readOnly: true }) : null;

const cache = new Map();
/** Prepared statement cache, so call sites can write SQL inline. */
export function q(sql, target = db) {
  const key = (target === db ? 'm:' : 'p:') + sql;
  if (!cache.has(key)) cache.set(key, target.prepare(sql));
  return cache.get(key);
}

export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
