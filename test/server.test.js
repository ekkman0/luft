import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { startServer } from '../tools/serve-test.mjs';

let s;
before(async () => { s = await startServer(4197, { GONE_MS: '700', TRUST_PROXY: '1' }); });
after(() => s.stop());

/** A visitor with their own cookies. */
let visitors = 0;
function visitor() {
  const jar = new Map(), ip = `10.0.0.${++visitors}`;
  const v = {
    jar, get cookie() { return [...jar].map(([k, x]) => `${k}=${x}`).join('; '); },
    async go(path, body, headers = {}) {
      const res = await fetch(s.base + path, { method: body ? 'POST' : 'GET', redirect: 'manual', headers: { cookie: v.cookie, 'x-forwarded-for': ip, ...(body && { 'Content-Type': 'application/json' }), ...headers }, body: body && JSON.stringify(body) });
      for (const c of res.headers.getSetCookie()) { const [k, x] = c.split(';')[0].split('='); x ? jar.set(k, x) : jar.delete(k); }
      const text = await res.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
      return { status: res.status, data, headers: res.headers };
    },
  };
  return v;
}
let n = 0;
async function player(level = 'casual', name = `player${++n}`) {
  const v = visitor(), r = await v.go('/api/auth/signup', { email: `${name}@example.test`, username: name, password: 'correct horse', level });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  v.user = r.data.user;
  v.open = async () => {
    v.msgs = [];
    v.ws = new WebSocket(`${s.base.replace('http', 'ws')}/live`, { headers: { cookie: v.cookie, origin: s.base } });
    v.ws.on('message', (d) => v.msgs.push(JSON.parse(d)));
    await new Promise((ok, no) => { v.ws.once('open', ok); v.ws.once('error', no); });
  };
  v.send = (m) => v.ws.send(JSON.stringify(m));
  v.until = async (f, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { const m = v.msgs.findLast(f); if (m) return m; await new Promise((r) => setTimeout(r, 15)); } throw new Error(`No such message. Got ${JSON.stringify(v.msgs.map((m) => m.t))}`); };
  return v;
}
async function pair(a, b, tc = '10+0') {
  await Promise.all([a.open(), b.open()]);
  a.send({ t: 'seek', tc }); b.send({ t: 'seek', tc });
  const g = await a.until((m) => m.t === 'game');
  await b.until((m) => m.id === g.id);
  return g.you === 'w' ? { g, w: a, b } : { g, w: b, b: a };
}
async function play({ g, w, b }, moves) {
  for (const [i, uci] of moves.entries()) {
    (i % 2 ? b : w).send({ t: 'move', g: g.id, uci });
    await (i % 2 ? w : b).until((m) => (m.t === 'move' && m.n === i + 1) || (m.t === 'game' && m.moves.length === i + 1));
  }
}

test('email sign-up, sign-out and sign-in', async () => {
  const v = await player('strong', 'Alice');
  assert.equal(v.user.ratings.blitz, 1600);
  assert.equal((await v.go('/api/me')).data.user.username, 'Alice');
  const old = v.cookie;
  await v.go('/api/auth/signout', {});
  assert.equal((await v.go('/api/me')).data.user, null);
  assert.equal((await fetch(`${s.base}/api/games`, { headers: { cookie: old } })).status, 401, 'the old session is dead');
  assert.equal((await v.go('/api/auth/signin', { email: 'alice@example.test', password: 'wrong horse' })).status, 401);
  assert.equal((await v.go('/api/auth/signin', { email: 'ALICE@example.test', password: 'correct horse' })).status, 200);
  assert.deepEqual((await v.go('/api/auth/check', { email: 'alice@example.test' })).data, { exists: true, password: true, google: false });
});
test('bad sign-ups are refused with the field that is wrong', async () => {
  await player('casual', 'Taken');
  const ok = { email: 'new@example.test', username: 'Fresh', password: 'long enough' };
  for (const [change, field, status] of [[{ email: 'nope' }, 'email', 400], [{ username: 'a b' }, 'username', 400], [{ username: 'taken' }, 'username', 409], [{ password: 'short' }, 'password', 400], [{ email: 'taken@example.test' }, 'email', 409]]) {
    const r = await visitor().go('/api/auth/signup', { ...ok, ...change });
    assert.deepEqual([r.status, r.data.field], [status, field]);
  }
});
test('guessing passwords gets blocked', async () => {
  await player('casual', 'Victim');
  const thief = visitor();
  let last; for (let i = 0; i < 11; i++) last = await thief.go('/api/auth/signin', { email: 'victim@example.test', password: `guess ${i}` });
  assert.equal(last.status, 429);
});
test('requests from other sites and odd paths are refused, and the server survives', async () => {
  const v = await player();
  assert.equal((await v.go('/api/prefs', { theme: 'dark' }, { origin: 'https://evil.example' })).status, 403);
  const raw = (path) => new Promise((ok, no) => request({ port: 4197, host: 'localhost', path }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no).end());
  for (const p of ['//', '/../server/auth.js', '/%2e%2e/server/auth.js', '/..%5cserver%5cauth.js', '/%zz', '/\\x:99999/']) assert.ok((await raw(p)) >= 400, p);
  assert.ok(s.alive());
  assert.equal(await raw('/'), 200);
});

async function google(v, claims, cookies = true) {
  const start = await v.go('/auth/google'), url = new URL(start.headers.get('location'));
  assert.equal(url.host, 'accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), `${s.base}/auth/google/callback`);
  s.google.challenge = url.searchParams.get('code_challenge');
  s.google.claims = { iss: 'https://accounts.google.com', aud: 'test-client', exp: Date.now() / 1000 + 600, nonce: url.searchParams.get('nonce'), email_verified: true, ...claims };
  if (!cookies) v.jar.delete('luft_oauth');
  return (await v.go(`/auth/google/callback?code=abc&state=${url.searchParams.get('state')}`)).headers.get('location');
}
test('Google: new account, coming back, and connecting to a password account', async () => {
  const v = visitor(), me = { sub: 'g-1', email: 'gina@example.test' };
  assert.equal(await google(v, me), '/#/signin?step=google');
  assert.equal((await v.go('/api/me')).data.pending, 'gina@example.test');
  assert.equal((await v.go('/api/auth/google/finish', { username: 'Gina', level: 'club' })).status, 200);
  const again = visitor();
  assert.equal(await google(again, me), '/#/');
  assert.equal((await again.go('/api/me')).data.user.username, 'Gina');
  const p = await player('casual', 'Linker');
  assert.equal(await google(p, { sub: 'g-2', email: 'other@example.test' }), '/#/profile');
  assert.equal((await p.go('/api/me')).data.user.google, true);
  assert.equal(await google(p, me), '/#/profile?e=google-taken');
});
test('Google: forged or mismatched answers are refused', async () => {
  const me = { sub: 'g-9', email: 'x@example.test' };
  for (const bad of [{ aud: 'someone-else' }, { nonce: 'wrong' }, { exp: 1 }, { iss: 'https://evil.example' }, { email_verified: false }]) assert.equal(await google(visitor(), { ...me, ...bad }), '/#/signin?e=google-failed', JSON.stringify(bad));
  assert.equal(await google(visitor(), me, false), '/#/signin?e=google-expired', 'started in another browser');
  await player('casual', 'Holder');
  assert.equal(await google(visitor(), { sub: 'g-10', email: 'holder@example.test' }), '/#/signin?e=google-email-used');
});

test('games against bots are checked before they are saved', async () => {
  const v = await player();
  assert.equal((await v.go('/api/games', { kind: 'bot', color: 'w', moves: ['e2e5'] })).status, 400);
  const r = await v.go('/api/games', { kind: 'bot', botId: 'josh', opponent: 'Josh', rating: 250, color: 'b', moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] });
  assert.deepEqual([r.data.result, r.data.reason], ['0-1', 'checkmate']);
  assert.equal((await v.go('/api/bots')).data.josh.win, 1);
  assert.equal((await (await player()).go(`/api/game?id=${r.data.id}`)).status, 404, 'private to its player');
});
test('puzzles fit the rating, count once, and rush climbs', async () => {
  const v = await player('strong');
  const { data: p } = await v.go('/api/puzzles/next');
  assert.ok(Math.abs(p.rating - 1600) < 400, String(p.rating));
  const one = await v.go('/api/puzzles/attempt', { id: p.id, win: true });
  assert.ok(one.data.delta > 0);
  assert.equal((await v.go('/api/puzzles/attempt', { id: p.id, win: true })).data.delta, 0);
  for (const t of (await v.go('/api/puzzles')).data.themes) { const r = await v.go(`/api/puzzles/next?theme=${t.name}`); assert.ok(r.data.themes?.includes(t.name), t.name); }
  const { data: rush } = await v.go('/api/puzzles/rush');
  assert.ok(rush.length === 70 && rush[0].rating < 800 && rush[69].rating > 2300);
  assert.equal((await v.go('/api/puzzles/rush', { score: 9 })).data.record, true);
  assert.equal((await v.go('/api/puzzles/rush', { score: 4 })).data.best, 9);
});

test('matchmaking pairs similar ratings, plays a rated game and moves the ratings', async () => {
  const [a, b] = await Promise.all([player(), player()]);
  const m = await pair(a, b), { w, b: k, g } = m;
  k.send({ t: 'move', g: g.id, uci: 'e7e5' }); // not their turn
  w.send({ t: 'move', g: g.id, uci: 'e2e5' }); // not legal
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(!k.msgs.some((x) => x.t === 'move'));
  await play(m, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  const end = await w.until((x) => x.result);
  assert.deepEqual([end.result.winner, end.result.reason], ['b', 'checkmate']);
  assert.ok(end.result.delta.w < 0 && end.result.delta.b > 0);
  assert.equal((await k.go('/api/me')).data.user.ratings.rapid, 800 + end.result.delta.b);
  assert.equal((await w.go('/api/games')).data[0].id, g.id);
  w.send({ t: 'rematch', g: g.id }); k.send({ t: 'rematch', g: g.id });
  const second = await w.until((x) => x.t === 'game' && x.id !== g.id);
  assert.equal(second.you, 'b', 'colours swap');
  w.ws.close(); k.ws.close();
});
test('draw by agreement, leaving, and coming back', async () => {
  const [a, b] = await Promise.all([player(), player()]);
  const m = await pair(a, b, '3+2');
  await play(m, ['e2e4', 'e7e5']);
  m.w.send({ t: 'draw', g: m.g.id }); await m.b.until((x) => x.drawOffer === 'w'); m.b.send({ t: 'draw', g: m.g.id });
  assert.equal((await m.w.until((x) => x.result)).result.reason, 'agreement');
  a.ws.close(); b.ws.close();
  const [c, d] = await Promise.all([player(), player()]), x = await pair(c, d);
  await play(x, ['e2e4', 'e7e5']);
  x.b.ws.close(); await x.w.until((q) => q.t === 'away' && q.away);
  await x.b.open(); await x.w.until((q) => q.t === 'away' && !q.away);
  assert.equal((await x.b.until((q) => q.t === 'game')).moves.length, 2, 'the board comes back');
  x.b.ws.close();
  assert.deepEqual((({ winner, reason }) => ({ winner, reason }))((await x.w.until((q) => q.result)).result), { winner: 'w', reason: 'left' });
  x.w.ws.close();
});
test('friend codes make an unrated game, and strangers cannot touch it', async () => {
  const [a, b, c] = await Promise.all([player('new'), player('strong'), player()]);
  await Promise.all([a.open(), b.open(), c.open()]);
  a.send({ t: 'invite', tc: '5+0' }); const { code } = await a.until((m) => m.t === 'invite');
  b.send({ t: 'join', code: code.toLowerCase() });
  const g = await b.until((m) => m.t === 'game');
  assert.equal(g.rated, false);
  c.send({ t: 'resign', g: g.id }); c.send({ t: 'move', g: g.id, uci: 'e2e4' });
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(!b.msgs.some((m) => m.result || m.t === 'move'));
  for (const v of [a, b, c]) v.ws.close();
});
test('far-apart ratings wait, the closest pair goes first', async () => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'luft-unit-'));
  const { pairUp, windowFor } = await import('../server/live.js');
  const e = (id, rating, since = 0, tc = '3+0') => ({ id, rating, since, tc });
  assert.deepEqual(pairUp([e('a', 800), e('b', 1200)], 0), []);
  assert.equal(pairUp([e('a', 800), e('b', 1200)], 30000).length, 1);
  assert.deepEqual(pairUp([e('a', 800), e('b', 850), e('c', 810)], 0).map((p) => p.map((x) => x.id)), [['a', 'c']]);
  assert.deepEqual(pairUp([e('a', 800), e('b', 800, 0, '5+0')], 0), []);
  assert.equal(windowFor(1e9), 600);
});
test('deleting an account removes it and signs it out', async () => {
  const v = await player('casual', 'Leaver');
  assert.equal((await v.go('/api/me/delete', { confirm: 'nope' })).status, 400);
  assert.equal((await v.go('/api/me/delete', { confirm: 'leaver' })).status, 200);
  assert.equal((await v.go('/api/me')).data.user, null);
  assert.equal((await v.go('/api/auth/check', { email: 'leaver@example.test' })).data.exists, false);
});
