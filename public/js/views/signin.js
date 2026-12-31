import { api, h, logo, svg } from '../ui.js';
import { Board } from '../board.js';
import { state } from '../state.js';
import { calm } from '../motion.js';
import { Chess } from '../../vendor/chess.js';

const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';
const PROBLEMS = {
  'google-off': "Google sign-in isn't switched on for this server yet. Use your email.",
  'google-expired': 'That Google sign-in took too long. Try again.', 'google-cancelled': 'Google sign-in was cancelled.',
  'google-failed': "Google couldn't confirm that account. Try again.",
  'google-email-used': 'You already have an account with that email. Sign in with your password, then connect Google under You.',
};
const LEVELS = [['new', "I'm new", 'Still learning how the pieces move'], ['casual', 'I play a bit', 'Against friends or family'], ['club', "I'm decent", 'I know some openings and tactics'], ['strong', "I'm strong", 'I play in a club or tournaments']];

/** Morphy's Opera Game, playing itself on a small board. */
const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ');
function opera() {
  const board = new Board({ still: true }), c = new Chess();
  let i = 0, timer, dead = false;
  board.set(c.fen(), { animate: false });
  const later = (ms, fn) => { timer = setTimeout(() => dead || (document.hidden ? later(1000, fn) : fn()), ms); };
  const play = () => {
    const m = c.move(OPERA[i++]);
    board.set(c.fen(), { last: [m.from, m.to] });
    if (i < OPERA.length) return later(1050, play);
    board.mark({ [m.to]: 'good' }); board.fall('b'); board.cheer('w');
    later(4200, () => { i = 0; c.reset(); board.mark(null); board.fall(null); board.set(c.fen()); later(1500, play); });
  };
  if (calm()) { for (const m of OPERA) c.move(m); board.set(c.fen(), { last: ['d1', 'd8'], animate: false }); }
  return { el: board.el, start: () => { if (!calm()) { board.deal(); later(1500, play); } }, stop: () => { dead = true; clearTimeout(timer); } };
}

export default function signin(params) {
  const box = h('div.auth'), game = opera();
  const el = h('div.welcome', logo(), h('div.show', h('div', game.el, h('p', "Morphy's Opera Game, Paris 1858"))), h('div.side', box));
  let email = '';

  const problem = h('p.problem', { role: 'alert', hidden: true });
  const show = (text) => { problem.textContent = text || ''; problem.hidden = !text; };
  const field = (id, label, attrs, help) => h('label.field', { for: id }, h('span', label), h('input', { id, name: id, required: true, ...attrs, oninput: (e) => { const l = e.target.closest('.field'); l.classList.remove('bad'); l.querySelector('small').textContent = help || ''; } }), h('small', { id: `${id}-note` }, help || ''));
  const form = (fields, button, submit) => h('form', {
    novalidate: true,
    onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target, b = f.querySelector('.primary');
      show(''); f.querySelectorAll('.field').forEach((x) => x.classList.remove('bad'));
      b.disabled = true;
      try { await submit(Object.fromEntries(new FormData(f))); }
      catch (err) {
        const input = err.field && f.elements[err.field];
        if (input) { const l = input.closest('.field'); l.classList.add('bad'); l.querySelector('small').textContent = err.message; input.focus(); }
        else show(err.message);
      } finally { b.disabled = false; }
    },
  }, fields, h('button.primary.wide', button));
  const finish = ({ user }) => { state.user = user; dispatchEvent(new Event('signed-in')); };
  const levels = () => h('fieldset.levels', h('legend', 'How well do you play?'), LEVELS.map(([v, t, d], i) => h('label', h('input', { type: 'radio', name: 'level', value: v, checked: i === 1 }), h('span', h('b', t), h('small', d)))));
  const nameField = () => field('username', 'Player name', { autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false', maxlength: '20' }, 'Other players see this. Letters, numbers and _');
  const put = (...kids) => { el.classList.toggle('long', kids.some((k) => k?.querySelector?.('.levels'))); box.replaceChildren(...kids); box.querySelector('input:not([type=radio])')?.focus({ preventScroll: true }); };
  const backTo = (text) => h('p.who', text, ' ', h('button.link', { type: 'button', onclick: start }, 'Change'));

  function start() {
    const google = state.google
      ? h('a.google', { href: '/auth/google' }, svg(G), 'Continue with Google')
      : h('div', h('button.google', { type: 'button', disabled: true }, svg(G), 'Continue with Google'), h('p.note', "Google sign-in isn't switched on for this server yet."));
    put(h('h1', 'Welcome to Luft'), h('p.lead', 'Sign in, or make an account with your email.'), problem, google, h('div.or', h('span', 'or')),
      form([field('email', 'Email', { type: 'email', autocomplete: 'email', inputmode: 'email', value: email })], 'Continue with email', async (d) => {
        const r = await api('auth/check', { email: d.email });
        email = d.email.trim();
        show('');
        if (!r.exists) return join();
        if (r.password) return password();
        show('That account uses Google. Press "Continue with Google".');
      }));
  }
  function password() {
    put(h('h1', 'Welcome back'), backTo(email), problem, form([h('input', { type: 'hidden', name: 'email', value: email }), field('password', 'Password', { type: 'password', autocomplete: 'current-password' })], 'Sign in', async (d) => finish(await api('auth/signin', d))));
  }
  function join() {
    put(h('h1', 'Create your account'), backTo(email), problem,
      form([h('input', { type: 'hidden', name: 'email', value: email }), nameField(), field('password', 'Password', { type: 'password', autocomplete: 'new-password' }, 'At least 8 characters'), levels()], 'Create account', async (d) => finish(await api('auth/signup', d))));
  }
  function joinGoogle() {
    put(h('h1', 'Pick a player name'), h('p.who', `Signed in with Google as ${state.pending}`), problem, form([nameField(), levels()], 'Create account', async (d) => finish(await api('auth/google/finish', d))));
  }

  if (params.get('step') === 'google' && state.pending) joinGoogle(); else start();
  if (params.get('e')) show(PROBLEMS[params.get('e')]);
  game.start();
  return { el, destroy: game.stop };
}
