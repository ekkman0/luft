// Builds data/puzzles.sqlite from the Lichess puzzle dump (CC0).
// Usage: node tools/build-puzzles.mjs path/to/lichess_db_puzzle.csv.zst [count]
import { createReadStream, renameSync, rmSync } from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

const [src, countArg] = process.argv.slice(2);
if (!src) { console.error('Give the path to lichess_db_puzzle.csv.zst'); process.exit(1); }
const TARGET = Number(countArg || 300000);
const BUCKET = 25, LOW = 400, HIGH = 2900;
const perBucket = Math.ceil(TARGET / ((HIGH - LOW) / BUCKET));
const THEMES = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'sacrifice', 'deflection',
  'backRankMate', 'trappedPiece', 'attraction', 'quietMove', 'promotion', 'pawnEndgame', 'rookEndgame', 'opening', 'middlegame', 'endgame'];

const out = join(import.meta.dirname, '..', 'data', 'puzzles.sqlite'), tmp = out + '.tmp';
rmSync(tmp, { force: true });
const started = Date.now();

// Reservoir sampling per rating bucket: an even, unbiased spread in one pass.
const buckets = new Map();
let seen = 0, kept = 0;
const lines = createInterface({ input: createReadStream(src, { highWaterMark: 1 << 20 }).pipe(createZstdDecompress()), crlfDelay: Infinity });
for await (const line of lines) {
  seen++;
  const c = line.split(',');
  // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
  const rating = +c[3];
  if (!(rating >= LOW && rating < HIGH) || +c[4] > 95 || +c[5] < 80 || +c[6] < 100) continue;
  const b = Math.floor(rating / BUCKET);
  let e = buckets.get(b);
  if (!e) buckets.set(b, e = { n: 0, rows: [] });
  e.n++;
  if (e.rows.length < perBucket) e.rows.push(line);
  else { const i = Math.floor(Math.random() * e.n); if (i < perBucket) e.rows[i] = line; }
}

const db = new DatabaseSync(tmp);
db.exec(`PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;
CREATE TABLE puzzles (rowid INTEGER PRIMARY KEY, id TEXT NOT NULL, fen TEXT NOT NULL, moves TEXT NOT NULL, rating INTEGER NOT NULL, themes TEXT NOT NULL, bucket INTEGER NOT NULL, r INTEGER NOT NULL);
CREATE TABLE themes (id INTEGER PRIMARY KEY, name TEXT NOT NULL, count INTEGER NOT NULL);
CREATE TABLE puzzle_themes (theme INTEGER, bucket INTEGER, r INTEGER, puzzle INTEGER, PRIMARY KEY (theme, bucket, r, puzzle)) WITHOUT ROWID;
BEGIN`);
const insP = db.prepare('INSERT INTO puzzles VALUES (?,?,?,?,?,?,?,?)');
const insT = db.prepare('INSERT INTO puzzle_themes VALUES (?,?,?,?)');
const counts = THEMES.map(() => 0);
for (const [b, e] of [...buckets].sort((x, y) => x[0] - y[0])) for (const line of e.rows) {
  const c = line.split(',');
  const r = Math.floor(Math.random() * 2 ** 31), tags = c[7].split(' ');
  insP.run(++kept, c[0], c[1], c[2], +c[3], c[7], b, r);
  THEMES.forEach((t, i) => { if (tags.includes(t)) { counts[i]++; insT.run(i + 1, b, r, kept); } });
}
THEMES.forEach((t, i) => db.prepare('INSERT INTO themes VALUES (?,?,?)').run(i + 1, t, counts[i]));
db.exec('COMMIT; CREATE INDEX puzzles_pick ON puzzles(bucket, r); CREATE UNIQUE INDEX puzzles_id ON puzzles(id); ANALYZE;');
db.close();
rmSync(out, { force: true });
renameSync(tmp, out);
console.log(`Read ${seen} puzzles, kept ${kept} across ${buckets.size} rating bands in ${Math.round((Date.now() - started) / 1000)} s`);
