import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { gzip as gzipCb } from 'node:zlib';
import { promisify } from 'node:util';

const root = join(import.meta.dirname, '..');
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));
const PORT = Number(process.env.PORT || 4173);
process.env.PUBLIC_URL ||= `http://localhost:${PORT}`;

const { Chess } = await import('chess.js');
const { q } = await import('./db.js');
const auth = await import('./auth.js');
const puzzles = await import('./puzzles.js');
const live = await import('./live.js');
const { HttpError } = auth;

const gzip = promisify(gzipCb);
const pub = join(root, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
};

const files = new Map();
async function serveFile(req, res, path) {
  const file = normalize(join(pub, path === '/' ? 'index.html' : decodeURIComponent(path)));
  if (!file.startsWith(pub + sep)) throw new HttpError(404, 'Not found');
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw new HttpError(404, 'Not found');
  const ext = extname(file), etag = `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`;
  const headers = { ...SECURITY, 'Content-Type': MIME[ext] || 'application/octet-stream', ETag: etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  let entry = files.get(file);
  if (entry?.etag !== etag) { entry = { etag, raw: await readFile(file) }; files.set(file, entry); }
  let body = entry.raw;
  if (!['.png', '.woff2'].includes(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    body = entry.gz ||= await gzip(entry.raw);
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(200, { ...headers, 'Content-Length': body.length });
  res.end(req.method === 'HEAD' ? undefined : body);
}

async function readBody(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Expected JSON.');
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > 32768) throw new HttpError(413, 'Too much data.'); chunks.push(c); }
  try { const b = JSON.parse(Buffer.concat(chunks).toString() || '{}'); if (b && typeof b === 'object') return b; } catch { /* handled below */ }
  throw new HttpError(400, 'Bad JSON.');
}

/* ---- games against bots and the coach are played in the browser, then replayed here before saving ---- */
function saveLocalGame(user, b) {
  if (!['bot', 'coach'].includes(b.kind) || !['w', 'b'].includes(b.color)) throw new HttpError(400, 'Bad game.');
  if (!Array.isArray(b.moves) || b.moves.length < 1 || b.moves.length > 600) throw new HttpError(400, 'Bad game.');
  const ch = new Chess();
  try { for (const m of b.moves) ch.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); }
  catch { throw new HttpError(400, 'That game has an illegal move.'); }
  let result, reason;
  if (ch.isCheckmate()) { result = ch.turn() === 'w' ? '0-1' : '1-0'; reason = 'checkmate'; }
  else if (ch.isGameOver()) { result = '1/2-1/2'; reason = ch.isStalemate() ? 'stalemate' : ch.isInsufficientMaterial() ? 'material' : ch.isThreefoldRepetition() ? 'repetition' : 'fifty moves'; }
  else { result = b.color === 'w' ? '0-1' : '1-0'; reason = 'resignation'; }
  const id = randomUUID(), me = b.color === 'w', opp = String(b.opponent || 'Bot').slice(0, 40), oppR = Math.max(0, Math.min(4000, b.rating | 0)) || null;
  q('INSERT INTO games VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, b.kind, me ? user.id : null, me ? null : user.id,
    me ? user.username : opp, me ? opp : user.username, me ? null : oppR, me ? oppR : null, null, null,
    b.kind === 'bot' ? String(b.botId || '').slice(0, 40) : null, null, b.moves.join(' '), result, reason, Date.now());
  return { id, result, reason };
}
const gameRow = (g, u) => ({
  id: g.id, kind: g.kind, you: g.white_id === u.id ? 'w' : 'b', white: g.white_name, black: g.black_name,
  whiteRating: g.white_rating, blackRating: g.black_rating, delta: g.white_id === u.id ? g.white_delta : g.black_delta,
  botId: g.bot_id, tc: g.tc, result: g.result, reason: g.reason, at: g.created_at, moves: g.moves.split(' '),
});

const routes = {
  'GET /api/me': (c) => ({ user: c.user && auth.publicUser(c.user), google: auth.googleReady(), pending: c.user ? null : auth.googlePending(c.req)?.email ?? null }),
  'POST /api/auth/check': (c) => auth.check(c.body, c.ip),
  'POST /api/auth/signup': (c) => c.login(auth.signUp(c.body, c.ip)),
  'POST /api/auth/signin': (c) => auth.rateLimit(`signin-any:${c.ip}`, 60, 15 * 60e3) || c.login(auth.signIn(c.body, c.ip)),
  'POST /api/auth/google/finish': (c) => c.login(auth.googleFinish(c.req, c.body)),
  'POST /api/auth/signout': (c) => { c.setCookie(auth.signOut(c.req)); return {}; },
};
const authed = {
  'POST /api/me/delete': (c) => { c.setCookie(auth.deleteAccount(c.user, c.body.confirm)); live.kick(c.user.id); return {}; },
  'POST /api/prefs': (c) => {
    const p = JSON.parse(c.user.prefs);
    for (const [k, ok] of Object.entries({ board: ['sky', 'wood', 'slate'], pieces: ['luft', 'classic'], theme: ['auto', 'light', 'dark'], sound: [true, false], coach: ['400', '800', '1200', '1600', '2000'], coachId: ['anselm', 'zara', 'monty'] })) {
      if (ok.includes(c.body[k])) p[k] = c.body[k];
    }
    q('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(p), c.user.id);
    return p;
  },
  'GET /api/puzzles': (c) => ({ ...puzzles.themeList(), rushBest: puzzles.rushBest(c.user) }),
  'GET /api/puzzles/next': (c) => puzzles.next(c.user, c.query.get('theme')),
  'POST /api/puzzles/attempt': (c) => puzzles.attempt(c.user, { id: c.body.id, win: c.body.win === true }),
  'GET /api/puzzles/rush': () => puzzles.rush(),
  'POST /api/puzzles/rush': (c) => puzzles.saveRush(c.user, c.body.score),
  'POST /api/games': (c) => saveLocalGame(c.user, c.body),
  'GET /api/games': (c) => q('SELECT * FROM games WHERE white_id = ?1 OR black_id = ?1 ORDER BY created_at DESC LIMIT 40').all(c.user.id).map((g) => gameRow(g, c.user)),
  'GET /api/game': (c) => {
    const g = q('SELECT * FROM games WHERE id = ?1 AND (white_id = ?2 OR black_id = ?2)').get(c.query.get('id') || '', c.user.id);
    if (!g) throw new HttpError(404, 'That game is not in your history.');
    return gameRow(g, c.user);
  },
  'GET /api/bots': (c) => {
    const out = {};
    for (const g of q("SELECT bot_id, white_id, result FROM games WHERE kind = 'bot' AND (white_id = ?1 OR black_id = ?1)").all(c.user.id)) {
      const o = out[g.bot_id] ||= { win: 0, loss: 0, draw: 0 };
      o[g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === (g.white_id === c.user.id) ? 'win' : 'loss']++;
    }
    return out;
  },
  'GET /api/online': () => ({ online: live.onlineCount() }),
};

const server = createServer(async (req, res) => {
  const url = URL.parse(`http://x${req.url}`); // plain new URL() throws on odd paths and would stop the server
  if (!url) { res.writeHead(400); return res.end(); }
  const key = `${req.method} ${url.pathname}`;
  const cookies = [];
  const json = (status, data) => {
    res.writeHead(status, { ...SECURITY, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(cookies.length && { 'Set-Cookie': cookies }) });
    res.end(JSON.stringify(data));
  };
  try {
    if (key === 'GET /auth/google' || key === 'GET /auth/google/callback') {
      const r = url.pathname.endsWith('callback') ? await auth.googleCallback(req, url.searchParams) : auth.googleStart(req);
      res.writeHead(302, { Location: r.location, 'Cache-Control': 'no-store', ...(r.cookie && { 'Set-Cookie': r.cookie }) });
      return res.end();
    }
    if (!url.pathname.startsWith('/api/')) {
      if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Not allowed');
      return await serveFile(req, res, url.pathname);
    }
    const route = routes[key] || authed[key];
    if (!route) throw new HttpError(404, 'Not found');
    if (req.method === 'POST' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new HttpError(403, 'Wrong origin.');
    const user = auth.userFrom(req);
    if (authed[key] && !user) throw new HttpError(401, 'Sign in first.');
    if (user && req.method === 'POST') auth.rateLimit(`post:${user.id}`, 600, 5 * 60e3); // far more than anyone plays, but stops a script filling the disk
    const c = {
      req, user, query: url.searchParams, setCookie: (v) => cookies.push(v),
      ip: (process.env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress,
      body: req.method === 'POST' ? await readBody(req) : null,
      login: async (p) => { const r = await p; cookies.push(r.cookie); return { user: auth.publicUser(q('SELECT * FROM users WHERE id = ?').get(r.id)) }; },
    };
    json(200, await route(c));
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(key, e);
    if (res.headersSent) return res.destroy();
    json(e.status || 500, { error: e instanceof HttpError ? e.message : 'Something broke on the server. Try again.', field: e.field });
  }
});
live.attach(server);
server.listen(PORT, process.env.HOST || undefined, () => console.log(`Luft is running at ${process.env.PUBLIC_URL} (Google sign-in ${auth.googleReady() ? 'on' : 'off: no keys in .env'})`));
