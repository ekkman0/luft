import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { q, tx } from './db.js';

const scryptAsync = promisify(scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const SESSION_MS = 60 * 24 * 3600e3;
const LEVELS = { new: 400, casual: 800, club: 1200, strong: 1600 };

export class HttpError extends Error {
  constructor(status, message, field) { super(message); this.status = status; this.field = field; }
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
const token = (n = 32) => randomBytes(n).toString('base64url');

async function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw.normalize('NFKC'), salt, 32, SCRYPT);
  return `${salt.toString('base64')}:${key.toString('base64')}`;
}
// Checked against when the account doesn't exist, so both cases take equally long.
const dummyHash = await hashPassword(token());
async function checkPassword(pw, stored) {
  const [salt, key] = (stored || dummyHash).split(':').map((s) => Buffer.from(s, 'base64'));
  const got = await scryptAsync(pw.normalize('NFKC'), salt, 32, SCRYPT);
  return timingSafeEqual(got, key) && !!stored;
}

const hits = new Map();
export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + windowMs }); return; }
  if (++h.n > max) throw new HttpError(429, 'Too many tries. Wait a few minutes and try again.');
}
setInterval(() => {
  const now = Date.now();
  for (const [k, h] of hits) if (h.reset < now) hits.delete(k);
  for (const m of [oauthStates, pendingGoogle]) for (const [k, v] of m) if (v.expires < now) m.delete(k);
  q('DELETE FROM sessions WHERE expires_at < ?').run(now);
}, 60e3).unref();

function cleanEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "That doesn't look like an email address.", 'email');
  return email;
}
function cleanUsername(raw) {
  const name = String(raw || '').trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) throw new HttpError(400, 'Use 3 to 20 letters, numbers or underscores.', 'username');
  if (q('SELECT 1 FROM users WHERE username = ?').get(name)) throw new HttpError(409, 'Someone already has that name.', 'username');
  return name;
}
function cleanPassword(raw) {
  const pw = String(raw || '');
  if (pw.length < 8) throw new HttpError(400, 'Use at least 8 characters.', 'password');
  if (pw.length > 200) throw new HttpError(400, 'That password is too long.', 'password');
  return pw;
}

function createUser({ email, username, passHash = null, googleSub = null, level }) {
  const id = randomUUID();
  const r = LEVELS[level] ?? LEVELS.casual;
  try {
    q(`INSERT INTO users (id,email,username,pass_hash,google_sub,created_at,r_bullet,r_blitz,r_rapid,r_puzzle)
       VALUES (?,?,?,?,?,?,?,?,?,?)`).run(id, email, username, passHash, googleSub, Date.now(), r, r, r, r);
  } catch (e) {
    if (/UNIQUE/.test(e.message)) throw new HttpError(409, 'That email or name was just taken.');
    throw e;
  }
  return id;
}

/* ---- cookies and sessions ---- */
const secure = () => (process.env.PUBLIC_URL || '').startsWith('https:');
export function cookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure() ? '; Secure' : ''}`;
}
export function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
function startSession(userId) {
  const t = token();
  q('INSERT INTO sessions VALUES (?,?,?)').run(sha(t), userId, Date.now() + SESSION_MS);
  return cookie('luft_sid', t, SESSION_MS / 1000);
}
export function userFrom(req) {
  const t = readCookie(req, 'luft_sid');
  if (!t) return null;
  return q(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha(t), Date.now()) || null;
}
export function publicUser(u) {
  return {
    id: u.id, email: u.email, username: u.username, createdAt: u.created_at,
    google: !!u.google_sub, hasPassword: !!u.pass_hash, prefs: JSON.parse(u.prefs),
    ratings: { bullet: u.r_bullet, blitz: u.r_blitz, rapid: u.r_rapid, puzzle: u.r_puzzle },
    counts: { bullet: u.n_bullet, blitz: u.n_blitz, rapid: u.n_rapid, puzzle: u.n_puzzle },
    streak: u.streak, bestStreak: u.best_streak,
  };
}

/* ---- email and password ---- */
export async function check({ email }, ip) {
  rateLimit(`check:${ip}`, 40, 15 * 60e3);
  const u = q('SELECT pass_hash, google_sub FROM users WHERE email = ?').get(cleanEmail(email));
  return { exists: !!u, password: !!u?.pass_hash, google: !!u?.google_sub };
}
export async function signUp(body, ip) {
  rateLimit(`signup:${ip}`, 20, 3600e3);
  const email = cleanEmail(body.email);
  const password = cleanPassword(body.password);
  const username = cleanUsername(body.username);
  if (q('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'There is already an account with that email. Sign in instead.', 'email');
  const id = createUser({ email, username, passHash: await hashPassword(password), level: body.level });
  return { cookie: startSession(id), id };
}
export async function signIn(body, ip) {
  const email = cleanEmail(body.email);
  rateLimit(`signin:${ip}:${email}`, 10, 15 * 60e3);
  rateLimit(`signin:${email}`, 50, 15 * 60e3);
  const u = q('SELECT id, pass_hash FROM users WHERE email = ?').get(email);
  if (!(await checkPassword(String(body.password || '').slice(0, 200), u?.pass_hash))) throw new HttpError(401, 'Wrong password for that email.', 'password');
  return { cookie: startSession(u.id), id: u.id };
}
export function signOut(req) {
  const t = readCookie(req, 'luft_sid');
  if (t) q('DELETE FROM sessions WHERE token_hash = ?').run(sha(t));
  return cookie('luft_sid', '', 0);
}
export function deleteAccount(user, confirm) {
  if (String(confirm || '').toLowerCase() !== user.username.toLowerCase()) throw new HttpError(400, 'Type your username exactly to delete the account.', 'confirm');
  tx(() => {
    q("UPDATE games SET white_name = 'Deleted player' WHERE white_id = ?").run(user.id);
    q("UPDATE games SET black_name = 'Deleted player' WHERE black_id = ?").run(user.id);
    q('DELETE FROM users WHERE id = ?').run(user.id);
  });
  return cookie('luft_sid', '', 0);
}

/* ---- Google (OAuth 2.0 authorization code flow with PKCE) ---- */
const G = {
  auth: process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth',
  token: process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
};
const oauthStates = new Map();
const pendingGoogle = new Map();
export const googleReady = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const redirectUri = () => `${process.env.PUBLIC_URL.replace(/\/$/, '')}/auth/google/callback`;

export function googleStart(req) {
  if (!googleReady()) return { location: '/#/signin?e=google-off' };
  const state = token(), verifier = token(48), nonce = token(16);
  oauthStates.set(state, { verifier, nonce, linkTo: userFrom(req)?.id || null, expires: Date.now() + 10 * 60e3 });
  const url = new URL(G.auth);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code',
    scope: 'openid email', state, nonce, prompt: 'select_account',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  });
  return { location: url.href, cookie: cookie('luft_oauth', state, 600) };
}

export async function googleCallback(req, params) {
  const state = params.get('state');
  const saved = state && oauthStates.get(state);
  oauthStates.delete(state);
  // The cookie ties the login to the browser that started it.
  if (!saved || saved.expires < Date.now() || readCookie(req, 'luft_oauth') !== state) return { location: '/#/signin?e=google-expired' };
  if (!params.get('code')) return { location: '/#/signin?e=google-cancelled' };

  const res = await fetch(G.token, {
    method: 'POST',
    body: new URLSearchParams({
      code: params.get('code'), client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(), grant_type: 'authorization_code', code_verifier: saved.verifier,
    }),
  });
  if (!res.ok) { console.error('Google token exchange failed:', res.status, (await res.text()).slice(0, 300)); return { location: '/#/signin?e=google-failed' }; }
  // The token comes straight from Google over TLS, so its claims are what need checking.
  const claims = JSON.parse(Buffer.from((await res.json()).id_token.split('.')[1], 'base64url'));
  const valid = ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
    && claims.aud === process.env.GOOGLE_CLIENT_ID && claims.exp * 1000 > Date.now()
    && claims.nonce === saved.nonce && claims.email && claims.email_verified;
  if (!valid) return { location: '/#/signin?e=google-failed' };

  const known = q('SELECT id FROM users WHERE google_sub = ?').get(claims.sub);
  if (saved.linkTo) {
    if (known && known.id !== saved.linkTo) return { location: '/#/profile?e=google-taken' };
    q('UPDATE users SET google_sub = ? WHERE id = ?').run(claims.sub, saved.linkTo);
    return { location: '/#/profile' };
  }
  if (known) return { location: '/#/', cookie: startSession(known.id) };
  // Emails on password accounts aren't verified, so never merge into one automatically:
  // whoever typed the address first may not own it.
  if (q('SELECT 1 FROM users WHERE email = ?').get(claims.email)) return { location: '/#/signin?e=google-email-used' };
  const t = token();
  pendingGoogle.set(t, { sub: claims.sub, email: claims.email.toLowerCase(), expires: Date.now() + 30 * 60e3 });
  return { location: '/#/signin?step=google', cookie: cookie('luft_new', t, 1800) };
}
export function googlePending(req) {
  const p = pendingGoogle.get(readCookie(req, 'luft_new'));
  return p && p.expires > Date.now() ? p : null;
}
export function googleFinish(req, body) {
  const p = googlePending(req);
  if (!p) throw new HttpError(400, 'That Google sign-in ran out of time. Start again.');
  const id = createUser({ email: p.email, username: cleanUsername(body.username), googleSub: p.sub, level: body.level });
  pendingGoogle.delete(readCookie(req, 'luft_new'));
  return { cookie: startSession(id), id };
}
