/**
 * How a bot picks a move. Stockfish scores the candidate moves, then the bot misjudges each one
 * by an amount that depends on its rating, and leans towards the moves its character likes.
 */
const POINTS = [ // rating, misjudgement in centipawns, search depth, candidate moves
  [250, 330, 4, 60], [500, 235, 5, 60], [800, 160, 6, 40], [1100, 112, 7, 30], [1400, 80, 8, 24],
  [1700, 56, 9, 16], [2000, 37, 10, 12], [2300, 22, 12, 8], [2600, 11, 13, 5], [2900, 4, 15, 3], [3200, 0, 0, 1],
];

export function skill(rating) {
  const i = Math.max(1, POINTS.findIndex((p) => p[0] >= rating));
  const [a, b] = rating >= 3200 ? [POINTS.at(-1), POINTS.at(-1)] : [POINTS[i - 1], POINTS[i]];
  const t = a === b ? 0 : Math.max(0, (rating - a[0]) / (b[0] - a[0]));
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  if (rating >= 3200) return { noise: 0, movetime: 900, multipv: 1 };
  return { noise: mix(1), depth: rating > 2900 ? 15 : Math.round(mix(2)), multipv: Math.max(2, Math.round(mix(3))) };
}

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const rank = (sq, color) => (color === 'w' ? +sq[1] : 9 - sq[1]);
const kingSquare = (chess, color) => chess.board().flat().find((p) => p?.type === 'k' && p.color === color).square;
const dist = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a[1] - b[1]));

/** Each style returns a taste score, roughly -1 to 1.5, for a chess.js move. */
export const STYLES = {
  balanced: () => 0,
  attacker: (m, c) => (m.san.includes('+') ? 1 : 0) + (dist(m.to, c.foeKing) < dist(m.from, c.foeKing) ? 0.5 : 0),
  trader: (m) => (m.captured && VALUE[m.captured] === VALUE[m.piece] ? 1.4 : m.captured ? 0.6 : 0),
  turtle: (m) => (rank(m.to, m.color) <= 4 ? 0.6 : -0.5) + (m.flags.match(/[kq]/) ? 1 : 0),
  pawns: (m) => (m.piece === 'p' ? 1 : -0.2),
  queen: (m) => (m.piece === 'q' ? 1.1 : 0),
  knights: (m) => (m.piece === 'n' ? 0.9 : 0) - (m.captured === 'b' ? 0.4 : 0),
  bishops: (m) => (m.piece === 'b' ? 0.9 : 0) + (m.san[1] === 'g' && m.piece === 'p' ? 0.4 : 0),
  edges: (m) => (m.piece === 'p' && /[ah]/.test(m.to) ? 1.3 : 0),
  grabber: (m) => (m.captured ? 1.2 : 0),
  castler: (m) => (m.flags.match(/[kq]/) ? 1.5 : m.piece === 'k' ? -1 : 0),
};

export function gauss(rng = Math.random) {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

/** Pick from scored candidates: [{ move, score, mate, taste, obvious }]. Exported for calibration. */
export function pick(cands, noise, rng = Math.random) {
  let best = null, bestV = -Infinity;
  for (const c of cands) {
    // Beyond "winning" and "lost", people stop telling scores apart. Long mates look like ordinary good moves.
    let s = Math.max(-900, Math.min(900, c.score));
    if (c.mate > 0) s = c.mate === 1 ? 1150 : 900 + 100 / c.mate;
    const v = s + gauss(rng) * noise * (c.obvious ? 0.45 : 1) + (c.taste || 0) * Math.min(45, noise * 0.4 + 6);
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}

export async function chooseMove(chess, bot, engine, rng = Math.random) {
  const legal = chess.moves({ verbose: true });
  if (legal.length === 1) return legal[0].lan;

  // A favourite first move or reply, when the character has one.
  const hist = chess.history();
  if (hist.length < 2) {
    const wish = hist.length === 0 ? bot.white : bot.black?.[hist[0]];
    const m = legal.find((x) => x.san === wish);
    if (m && rng() < 0.85) return m.lan;
  }

  const s = skill(bot.rating);
  const { lines, best } = await engine.analyse(chess.fen(), { depth: s.depth, movetime: s.movetime, multipv: Math.min(s.multipv, legal.length) });
  if (!s.noise || !lines.length) return best;

  const byLan = new Map(legal.map((m) => [m.lan, m]));
  const ctx = { foeKing: kingSquare(chess, chess.turn() === 'w' ? 'b' : 'w') };
  const last = chess.history({ verbose: true }).at(-1);
  const taste = STYLES[bot.style] || STYLES.balanced;
  const cands = lines.filter((l) => byLan.has(l.move)).map((l) => {
    const m = byLan.get(l.move);
    // Taking back and moving the piece that was just attacked are things everyone notices.
    const obvious = !!(m.captured && last && (last.to === m.to || VALUE[m.captured] >= 5));
    return { ...l, taste: taste(m, ctx), obvious };
  });
  return pick(cands, s.noise, rng).move;
}

/** Seconds a bot "thinks", so replies don't feel instant. */
export const thinkTime = (chess, rng = Math.random) =>
  (chess.history().length < 8 ? 500 : 800) + rng() * (chess.moves().length > 25 ? 1500 : 800);
