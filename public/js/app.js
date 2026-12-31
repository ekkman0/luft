import { h, icon, logo } from './ui.js';
import { applyPrefs, go, refreshUser, state } from './state.js';
import { live } from './live.js';
import { face } from './table.js';
import { pieceUrl } from './board.js';
import { calm } from './motion.js';
import signin from './views/signin.js';
import home from './views/home.js';
import { botGame, botList } from './views/bots.js';
import { coachGame, coachSetup } from './views/coach.js';
import { puzzleHome, puzzleRush, puzzleTrain } from './views/puzzles.js';
import { lobby, onlineGame } from './views/online.js';
import you from './views/you.js';
import review from './views/review.js';

const ROUTES = [
  [/^$/, home, 'play'], [/^online$/, lobby, 'play'], [/^live$/, onlineGame, 'play', true],
  [/^bots$/, botList, 'bots'], [/^bots\/([\w-]+)$/, botGame, 'bots', true],
  [/^coach$/, coachSetup, 'coach'], [/^coach\/game$/, coachGame, 'coach', true],
  [/^puzzles$/, puzzleHome, 'puzzles'], [/^puzzles\/train$/, puzzleTrain, 'puzzles', true], [/^puzzles\/rush$/, puzzleRush, 'puzzles', true],
  [/^you$/, you, 'you'], [/^profile$/, you, 'you'], [/^review\/([\w-]+)$/, review, 'you', true],
];
const TABS = [['play', '', 'Play'], ['bots', 'bots', 'Bots'], ['coach', 'coach', 'Coach'], ['puzzles', 'puzzles', 'Puzzles'], ['you', 'you', 'You']];

const app = document.getElementById('app');
let current = null, turn = 0, frame = null, was = null, running = null;

/* The menu stays in place between screens, so its marker can slide. */
function show(tab, inGame, view) {
  if (!frame) {
    const nav = h('nav.tabs', { 'aria-label': 'Main' }, h('i.mark'), h('a.brand', { href: '#/', 'aria-label': 'Luft, home' }, logo()),
      TABS.map(([id, path, label]) => h('a', { href: `#/${path}`, 'data-tab': id }, icon(id), h('span', label))),
      h('a.whoami', { href: '#/you' }, face({ name: state.user.username }), h('span', state.user.username)));
    const main = h('main');
    frame = { nav, main, el: h('div.shell', nav, main) };
  }
  frame.el.classList.toggle('ingame', !!inGame);
  frame.nav.style.setProperty('--i', TABS.findIndex(([id]) => id === tab));
  for (const a of frame.nav.querySelectorAll('[data-tab]')) if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  frame.main.replaceChildren(view);
  if (!frame.el.isConnected) app.replaceChildren(frame.el);
}

/** Runs `update` as an animated change of screen where the browser can do that, and right away where it can't. */
function change(way, share, update) {
  if (!way || !document.startViewTransition || calm() || document.hidden) return update();
  const d = document.documentElement.dataset;
  d.go = way; if (share) d.share = share; else delete d.share;
  const vt = running = document.startViewTransition(update);
  vt.ready.catch(() => {}); vt.updateCallbackDone.catch((e) => console.error(e));
  const done = () => { if (running === vt) { running = null; delete d.go; delete d.share; } };
  vt.finished.then(done, done);
}
function wayTo(now) {
  if (!was) return 'fade';
  if (!!was.inGame !== !!now.inGame) return now.inGame ? 'in' : 'out';
  const [a, b] = [was, now].map((x) => TABS.findIndex(([id]) => id === x.tab));
  return a === b ? (now.path.length === was.path.length ? 'fade' : now.path.length > was.path.length ? 'in' : 'out') : b > a ? 'next' : 'prev';
}

const closeSheets = () => document.querySelectorAll('dialog').forEach((d) => { if (d.open) d.close(); d.remove(); });

async function render() {
  const mine = ++turn;
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const params = new URLSearchParams(query);
  current?.destroy?.();
  current = null;
  if (!state.user) {
    if (path !== 'signin') { history.replaceState(null, '', '#/signin'); }
    const v = current = signin(params), first = !app.firstChild;
    frame = was = null;
    return change(first ? null : 'out', null, () => { closeSheets(); app.replaceChildren(v.el); scrollTo(0, 0); });
  }
  if (path === 'signin') return go('');
  const hit = ROUTES.map((r) => [r, r[0].exec(path)]).find(([, m]) => m);
  if (!hit) return go('');
  const [[, view, tab, inGame], m] = hit;
  let v;
  try { v = await view(params, m[1]); }
  catch (e) { console.error(e); v = { el: h('div.page.empty', h('h1', "That didn't load"), h('p', e.message), h('button.primary', { onclick: render }, 'Try again')) }; }
  if (mine !== turn) return v?.destroy?.();
  if (!v) return;
  current = v;
  const now = { path, tab, inGame }, way = app.firstChild ? wayTo(now) : null;
  // A few things travel from one screen to the next instead of fading: the small puzzle board and the face of whoever you play.
  const share = path === 'puzzles/train' && !query && was?.path === '' ? 'board' : inGame && (path.startsWith('bots/') || path === 'coach/game') && document.querySelector('.meet > .face, .coaches, .seat.top .face') ? 'foe' : null;
  was = now;
  change(way, share, () => {
    if (current !== v) return;
    closeSheets();
    show(tab, inGame, v.el);
    scrollTo(0, 0);
    v.mounted?.();
  });
}

addEventListener('hashchange', render);
addEventListener('signed-in', () => { applyPrefs(); live.connect(); if (location.hash === '#/') render(); else go(''); });
addEventListener('signed-out', () => { live.close(); state.user = null; applyPrefs(); history.replaceState(null, '', '#/signin'); render(); });
// An online game that starts, or was still running when the app opened, takes you to its board.
live.on('game', (g) => { if (!g.result && !location.hash.startsWith('#/live')) go('live'); });

try { await refreshUser(); }
catch (e) { app.replaceChildren(h('div.page.empty', logo(), h('h1', "Can't reach Luft"), h('p', e.message), h('button.primary', { onclick: () => location.reload() }, 'Try again'))); throw e; }
if (state.user) live.connect();
render();
for (const c of 'wb') for (const p of 'pnbrqk') new Image().src = pieceUrl(c + p); // ready before the first game
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
