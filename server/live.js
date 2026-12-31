import { randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Chess } from 'chess.js';
import { q, tx } from './db.js';
import { userFrom } from './auth.js';
import { clampRating, delta, pool } from './elo.js';

export const TIME_CONTROLS = ['1+0', '2+1', '3+0', '3+2', '5+0', '10+0', '15+10', '30+0'];
const FIRST_MOVE_MS = 30e3;
const GONE_MS = Number(process.env.GONE_MS || 60e3);

const sockets = new Map(); // user id -> Set of sockets
const queue = new Map();   // user id -> { id, name, rating, tc, since }
const invites = new Map(); // code -> { host, tc, color, expires }
const games = new Map();   // game id -> Game
const playing = new Map(); // user id -> game id

const sendTo = (userId, msg) => {
  const data = JSON.stringify(msg);
  for (const s of sockets.get(userId) || []) if (s.readyState === 1) s.send(data);
};
const other = (c) => (c === 'w' ? 'b' : 'w');

class Game {
  constructor(a, b, tc, rated) {
    this.id = randomUUID();
    this.tc = tc;
    this.pool = pool(tc);
    this.rated = rated;
    this.chess = new Chess();
    this.moves = [];
    const [m, inc] = tc.split('+').map(Number);
    this.inc = inc * 1000;
    this.clock = { w: m * 60e3, b: m * 60e3 };
    this.players = {};
    for (const [c, id] of [['w', a], ['b', b]]) {
      const u = q(`SELECT id, username, r_${this.pool} r, n_${this.pool} n FROM users WHERE id = ?`).get(id);
      this.players[c] = { id: u.id, name: u.username, rating: u.r, n: u.n };
      playing.set(u.id, this.id);
      queue.delete(u.id);
    }
    this.turnAt = Date.now();
    this.drawOffer = null;
    this.result = null;
    this.gone = {};
    games.set(this.id, this);
    this.arm();
    this.broadcast();
  }
  get turn() { return this.chess.turn(); }
  get started() { return this.moves.length >= 2; }
  colorOf(id) { return this.players.w.id === id ? 'w' : this.players.b.id === id ? 'b' : null; }
  clocks() {
    const c = { ...this.clock };
    if (this.started && !this.result) c[this.turn] = Math.max(0, c[this.turn] - (Date.now() - this.turnAt));
    return c;
  }
  state(forId) {
    return {
      t: 'game', id: this.id, tc: this.tc, pool: this.pool, rated: this.rated, you: this.colorOf(forId),
      white: this.players.w, black: this.players.b, moves: this.moves, clock: this.clocks(),
      running: this.started, drawOffer: this.drawOffer, result: this.result,
      away: Object.keys(this.gone),
    };
  }
  broadcast() { for (const c of 'wb') sendTo(this.players[c].id, this.state(this.players[c].id)); }

  arm() {
    clearTimeout(this.timer);
    if (this.result) return;
    const wait = this.started ? this.clock[this.turn] : FIRST_MOVE_MS;
    this.timer = setTimeout(() => {
      if (!this.started) return this.end(null, 'aborted');
      const winner = other(this.turn);
      const bare = this.chess.board().flat().filter((p) => p && p.color === winner).length === 1;
      this.end(bare ? 'd' : winner, 'time');
    }, wait + 50);
  }

  move(color, uci) {
    if (this.result || color !== this.turn || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return false;
    const now = Date.now();
    if (this.started && this.clock[color] - (now - this.turnAt) <= 0) return false; // flag timer is about to fire
    try { this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return false; }
    if (this.started) this.clock[color] += this.inc - (now - this.turnAt);
    this.moves.push(uci);
    this.turnAt = now;
    if (this.drawOffer === other(color)) this.drawOffer = null;
    const ch = this.chess;
    if (ch.isCheckmate()) return this.end(color, 'checkmate'), true;
    if (ch.isStalemate()) return this.end('d', 'stalemate'), true;
    if (ch.isInsufficientMaterial()) return this.end('d', 'material'), true;
    if (ch.isThreefoldRepetition()) return this.end('d', 'repetition'), true;
    if (ch.isDraw()) return this.end('d', 'fifty moves'), true;
    this.arm();
    const msg = { t: 'move', id: this.id, uci, n: this.moves.length, clock: this.clocks(), running: this.started, drawOffer: this.drawOffer };
    for (const c of 'wb') sendTo(this.players[c].id, msg);
    return true;
  }

  /** winner: 'w', 'b', 'd' for a draw, or null when the game never really started. */
  end(winner, reason) {
    if (this.result) return;
    this.clock = this.clocks();
    clearTimeout(this.timer);
    Object.values(this.gone).forEach(clearTimeout);
    this.gone = {};
    this.result = { winner, reason, delta: { w: 0, b: 0 } };
    this.drawOffer = null;
    const { w, b } = this.players;
    if (winner) {
      const score = winner === 'd' ? 0.5 : winner === 'w' ? 1 : 0;
      tx(() => {
        if (this.rated) {
          const dw = delta(w.rating, b.rating, score, w.n), db = delta(b.rating, w.rating, 1 - score, b.n);
          for (const [p, d] of [[w, dw], [b, db]]) {
            q(`UPDATE users SET r_${this.pool} = ?, n_${this.pool} = n_${this.pool} + 1 WHERE id = ?`).run(clampRating(p.rating + d), p.id);
          }
          this.result.delta = { w: dw, b: db };
        }
        const id = (p) => q('SELECT id FROM users WHERE id = ?').get(p.id)?.id ?? null;
        q(`INSERT INTO games VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          this.id, 'online', id(w), id(b), w.name, b.name, w.rating, b.rating, this.result.delta.w, this.result.delta.b,
          null, this.tc, this.moves.join(' '), winner === 'd' ? '1/2-1/2' : winner === 'w' ? '1-0' : '0-1', reason, Date.now());
      });
    }
    for (const c of 'wb') if (playing.get(this.players[c].id) === this.id) playing.delete(this.players[c].id);
    this.broadcast();
    setTimeout(() => games.delete(this.id), 5 * 60e3).unref();
  }

  left(id) {
    const c = this.colorOf(id);
    if (this.result || this.gone[c]) return;
    this.gone[c] = setTimeout(() => this.end(this.started ? other(c) : null, this.started ? 'left' : 'aborted'), GONE_MS);
    sendTo(this.players[other(c)].id, { t: 'away', id: this.id, away: true, ms: GONE_MS });
  }
  back(id) {
    const c = this.colorOf(id);
    if (!this.gone[c]) return;
    clearTimeout(this.gone[c]);
    delete this.gone[c];
    sendTo(this.players[other(c)].id, { t: 'away', id: this.id, away: false });
  }
}

/** How far apart two ratings may be. Starts tight and widens the longer you wait. */
export const windowFor = (waitMs) => Math.min(600, 60 + 15 * (waitMs / 1000));

/** Closest pair first, and only when both players' windows allow it. */
export function pairUp(entries, now) {
  const options = [];
  for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
    const a = entries[i], b = entries[j];
    if (a.tc !== b.tc) continue;
    const gap = Math.abs(a.rating - b.rating);
    if (gap <= Math.min(windowFor(now - a.since), windowFor(now - b.since))) options.push([gap, a, b]);
  }
  options.sort((x, y) => x[0] - y[0]);
  const used = new Set(), pairs = [];
  for (const [, a, b] of options) {
    if (used.has(a.id) || used.has(b.id)) continue;
    used.add(a.id); used.add(b.id);
    pairs.push([a, b]);
  }
  return pairs;
}

function tick() {
  const now = Date.now();
  for (const [a, b] of pairUp([...queue.values()], now)) {
    const [w, k] = randomInt(2) ? [a, b] : [b, a];
    new Game(w.id, k.id, a.tc, true);
  }
  for (const e of queue.values()) sendTo(e.id, { t: 'seeking', tc: e.tc, wait: now - e.since, range: Math.round(windowFor(now - e.since)), rating: e.rating, online: sockets.size });
  for (const [code, inv] of invites) if (inv.expires < now) invites.delete(code);
}

function handle(user, msg) {
  const game = games.get(msg.g);
  const color = game?.colorOf(user.id);
  switch (msg.t) {
    case 'seek': {
      if (!TIME_CONTROLS.includes(msg.tc) || playing.has(user.id)) return;
      const p = pool(msg.tc);
      const { r } = q(`SELECT r_${p} r FROM users WHERE id = ?`).get(user.id) || {};
      if (r) queue.set(user.id, { id: user.id, rating: r, tc: msg.tc, since: Date.now() });
      return tick();
    }
    case 'cancel':
      queue.delete(user.id);
      for (const [c, inv] of invites) if (inv.host === user.id) invites.delete(c);
      return sendTo(user.id, { t: 'cancelled' });
    case 'invite': {
      if (!TIME_CONTROLS.includes(msg.tc) || playing.has(user.id)) return;
      for (const [c, inv] of invites) if (inv.host === user.id) invites.delete(c);
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = Array.from({ length: 6 }, () => abc[randomInt(abc.length)]).join('');
      invites.set(code, { host: user.id, tc: msg.tc, expires: Date.now() + 30 * 60e3 });
      return sendTo(user.id, { t: 'invite', code, tc: msg.tc });
    }
    case 'join': {
      const code = String(msg.code || '').toUpperCase().trim();
      const inv = invites.get(code);
      if (!inv || !sockets.has(inv.host)) return sendTo(user.id, { t: 'error', message: 'That code has expired or was typed wrong.' });
      if (inv.host === user.id) return sendTo(user.id, { t: 'error', message: "That's your own code. Send it to a friend." });
      if (playing.has(user.id) || playing.has(inv.host)) return sendTo(user.id, { t: 'error', message: 'One of you is already in a game.' });
      invites.delete(code);
      const [w, b] = randomInt(2) ? [inv.host, user.id] : [user.id, inv.host];
      return void new Game(w, b, inv.tc, false);
    }
    case 'move':
      if (color && !game.move(color, String(msg.uci))) sendTo(user.id, game.state(user.id));
      return;
    case 'resign':
      if (color) game.end(game.started ? other(color) : null, game.started ? 'resignation' : 'aborted');
      return;
    case 'draw':
      if (!color || game.result || !game.started) return;
      if (game.drawOffer === other(color)) return game.end('d', 'agreement');
      game.drawOffer = color;
      return game.broadcast();
    case 'decline':
      if (color && game.drawOffer === other(color)) { game.drawOffer = null; game.broadcast(); }
      return;
    case 'rematch': {
      if (!color || !game.result) return;
      game.rematch ||= new Set();
      game.rematch.add(color);
      const foe = game.players[other(color)].id;
      if (playing.has(user.id) || playing.has(foe)) return;
      if (game.rematch.size === 2) { game.rematch.clear(); return void new Game(game.players.b.id, game.players.w.id, game.tc, game.rated); }
      return sendTo(foe, { t: 'rematch', id: game.id });
    }
  }
}

export function attach(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', (req, socket, head) => {
    const sameOrigin = (() => { try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } })();
    const user = req.url === '/live' && sameOrigin && userFrom(req);
    if (!user) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return socket.destroy(); }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.alive = true;
      ws.user = user;
      if (!sockets.has(user.id)) sockets.set(user.id, new Set());
      sockets.get(user.id).add(ws);
      const g = games.get(playing.get(user.id));
      ws.send(JSON.stringify({ t: 'hello', online: sockets.size }));
      if (g) { g.back(user.id); ws.send(JSON.stringify(g.state(user.id))); }

      let budget = 40;
      const refill = setInterval(() => { budget = 40; }, 5000);
      ws.on('pong', () => { ws.alive = true; });
      ws.on('error', () => {});
      ws.on('message', (raw) => {
        if (--budget < 0) return ws.close(1008, 'Too many messages');
        try { const m = JSON.parse(raw); if (m && typeof m === 'object') handle(user, m); } catch (e) { console.error('live:', e.message); }
      });
      ws.on('close', () => {
        clearInterval(refill);
        const set = sockets.get(user.id);
        set?.delete(ws);
        if (set?.size) return;
        sockets.delete(user.id);
        queue.delete(user.id);
        games.get(playing.get(user.id))?.left(user.id);
      });
    });
  });
  setInterval(tick, 1000).unref();
  setInterval(() => {
    for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  }, 20e3).unref();
}

export function kick(userId) { for (const s of sockets.get(userId) || []) s.close(4001, 'Signed out'); }
export const onlineCount = () => sockets.size;
