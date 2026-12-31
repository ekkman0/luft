import { api, busy, h, icon, pick, sheet, signed, toast } from '../ui.js';
import { count } from '../motion.js';
import { botById } from '../bots.js';
import { face } from '../table.js';
import { refreshUser, savePrefs, state } from '../state.js';
import { coachNamed } from '../coaches.js';

const ago = (t) => { const m = (Date.now() - t) / 60e3; return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

export const gameList = (games) => h('ul.games', games.map((g) => {
  const foe = g.you === 'w' ? g.black : g.white, r = g.you === 'w' ? g.blackRating : g.whiteRating;
  const res = g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === (g.you === 'w') ? 'won' : 'lost';
  return h('li', h('a', { href: `#/review/${g.id}` }, face(botById(g.botId) || (g.kind === 'coach' ? coachNamed(foe) : { name: foe })), h('span', h('b', foe, ' ', h('i', r ? String(r) : '')), h('small', `${g.kind === 'online' ? `Online ${g.tc}` : g.kind === 'coach' ? 'Coach game' : 'Bot'}, ${Math.ceil(g.moves.length / 2)} moves, ${ago(g.at)}`)), g.delta ? h('span', { class: `delta ${g.delta > 0 ? 'up' : 'down'}` }, signed(g.delta)) : null, h(`em.${res}`, res[0].toUpperCase() + res.slice(1))));
}));

export default async function you(params) {
  const [u, games] = await Promise.all([refreshUser(), api('games')]), p = u.prefs;
  if (params.get('e') === 'google-taken') toast('That Google account already belongs to another player.', 'bad');
  const roll = (n) => { const s = h('strong', String(n)); count(s, n, { from: n - 80 }); return s; };
  const stat = (k, name) => h('div', h('span', name), roll(u.ratings[k]), h('small', `${u.counts[k]} ${k === 'puzzle' ? 'puzzles' : u.counts[k] === 1 ? 'game' : 'games'}`));
  const remove = () => {
    const input = h('input', { id: 'confirm', autocomplete: 'off', autocapitalize: 'off' });
    const d = sheet(h('div.meet', h('h2', 'Delete your account?'), h('p', "Your ratings, puzzle history and sign-in are removed for good. This can't be undone."), h('label.field', { for: 'confirm' }, h('span', `Type ${u.username} to confirm`), input),
      h('button.danger.wide', { onclick: busy(async () => { await api('me/delete', { confirm: input.value }); d.close(); dispatchEvent(new Event('signed-out')); }) }, 'Delete account')), { label: 'Delete account' });
  };
  const el = h('div.page.you', h('header.top.me', face({ name: u.username }), h('div', h('h1', u.username), h('p', u.email))),
    h('div.stats', stat('bullet', 'Bullet'), stat('blitz', 'Blitz'), stat('rapid', 'Rapid'), stat('puzzle', 'Puzzles')),
    h('h2', 'Games'), games.length ? gameList(games) : h('p.empty', 'Your finished games show up here, ready to review.'),
    h('h2', 'Settings'),
    h('div.settings', pick('Board', 'board', [['slate', 'Slate'], ['sky', 'Sky'], ['wood', 'Wood']].map(([v, t]) => [v, t, `swatch ${v}`]), p.board || 'slate', (v) => savePrefs({ board: v })),
      pick('Pieces', 'pieces', [['luft', 'Luft', 'luft/'], ['classic', 'Classic', '']].map(([v, t, dir]) => [v, t, 'setn', h('img', { src: `/pieces/${dir}wN.svg`, alt: '' })]), p.pieces || 'luft', (v) => savePrefs({ pieces: v })),
      pick('Appearance', 'theme', [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Automatic']], p.theme || 'dark', (v) => savePrefs({ theme: v })),
      pick('Sound', 'sound', [[true, 'On'], [false, 'Off']], p.sound !== false, (v) => savePrefs({ sound: v }))),
    h('div.account', u.google ? h('p', icon('check'), 'Google is connected') : state.google ? h('a.button', { href: '/auth/google' }, 'Connect Google') : null,
      h('button', { onclick: busy(async () => { await api('auth/signout', {}); dispatchEvent(new Event('signed-out')); }) }, 'Sign out'), h('button.link.red', { onclick: remove }, 'Delete account')),
    h('p.note', 'Luft is free software. ', h('a', { href: 'https://github.com/ekkman0/luft', target: '_blank', rel: 'noopener' }, 'Get the source code')));
  return { el };
}
