import { h, icon, sheet, signed, toast } from '../ui.js';
import { live } from '../live.js';
import { nearest } from '../bots.js';
import { endText, face, Table } from '../table.js';
import { go, refreshUser, state } from '../state.js';
import { sfx } from '../sound.js';
import { count } from '../motion.js';
import { botSheet } from './bots.js';

const TCS = [['1+0', 'Bullet'], ['2+1', 'Bullet'], ['3+0', 'Blitz'], ['3+2', 'Blitz'], ['5+0', 'Blitz'], ['10+0', 'Rapid'], ['15+10', 'Rapid'], ['30+0', 'Rapid']];
const label = (tc) => { const [m, i] = tc.split('+'); return i === '0' ? `${m} min` : `${m} | ${i}`; };
const lastTc = () => { try { return localStorage.getItem('luft:tc') || '10+0'; } catch { return '10+0'; } };

/** Pick a time and search. The short version on the home screen shows four choices. */
export function tcPicker(short) {
  const list = short ? TCS.filter(([t]) => ['3+0', '5+0', '10+0', '15+10'].includes(t)) : TCS;
  const pre = list.some(([t]) => t === lastTc()) ? lastTc() : '10+0';
  const el = h('div.finder', h('div.tcs', { role: 'radiogroup', 'aria-label': 'Time control' }, list.map(([tc, kind]) => h('label', h('input', { type: 'radio', name: 'tc', value: tc, checked: tc === pre }), h('span', h('b', label(tc)), h('small', `${kind} ${state.user.ratings[kind.toLowerCase()]}`))))),
    h('button.primary.wide', { onclick: () => { const tc = el.querySelector('input:checked').value; try { localStorage.setItem('luft:tc', tc); } catch { /* fine */ } search(tc); } }, 'Find a game'));
  return el;
}

function search(tc) {
  if (!live.send({ t: 'seek', tc })) return toast('Still connecting. Try again in a second.', 'bad');
  const kind = TCS.find(([t]) => t === tc)[1].toLowerCase(), rating = state.user.ratings[kind];
  const range = h('p.range', `${rating - 60} to ${rating + 60}`), time = h('p', 'Starting the search'), idle = h('div.idle', { hidden: true });
  const d = sheet(h('div.searching', h('h2', `Looking for a ${label(tc)} game`), h('div.scale', h('i'), h('i'), h('i'), face({ name: state.user.username }), h('b', String(rating))), range, time, idle, h('button.wide', { onclick: () => d.close() }, 'Stop searching')), { label: 'Searching for a game' });
  const bot = nearest(rating);
  const off = [
    live.on('seeking', (m) => {
      const lo = m.rating - m.range, hi = m.rating + m.range, s = Math.floor(m.wait / 1000);
      range.textContent = `${lo} to ${hi}`;
      d.querySelector('.scale').style.setProperty('--w', Math.min(1.5, 0.75 + m.range / 700).toFixed(2)); // the rings reach further as the range grows
      time.textContent = `${s} s. ${m.online === 1 ? "You're the only one online right now." : `${m.online} players online.`}`;
      if (s >= 15 && idle.hidden) { idle.hidden = false; idle.append(h('p', 'Nobody close to your rating yet.'), h('button.link', { onclick: () => { d.close(); botSheet(bot); } }, `Play ${bot.name} (${bot.rating}) instead`)); }
    }),
    live.on('game', () => { off.found = true; sfx('good'); d.close(); }),
    live.on('down', () => { d.close(); toast('Connection lost. The search was stopped.', 'bad'); }),
  ];
  d.addEventListener('close', () => { off.forEach((f) => f()); if (!off.found) live.send({ t: 'cancel' }); });
}

export function lobby() {
  const code = h('input', { id: 'code', maxlength: '6', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABC234' });
  const out = h('div');
  const finder = tcPicker(false);
  const el = h('div.page', h('header.top', h('a.quiet', { href: '#/', 'aria-label': 'Back' }, icon('back')), h('h1', 'Online')), h('section', finder),
    h('section.friend', h('h2', 'Play a friend'), h('p', "Make a code for the time you picked above and send it to them. These games don't change your rating."),
      h('button', { onclick: () => live.send({ t: 'invite', tc: finder.querySelector('input:checked').value }) || toast('Still connecting. Try again in a second.', 'bad') }, 'Make a code'), out,
      h('form.join', { onsubmit: (e) => { e.preventDefault(); live.send({ t: 'join', code: code.value }); } }, h('label', { for: 'code' }, 'Got a code?'), h('div', code, h('button', 'Join')))));
  const off = [
    live.on('invite', (m) => out.replaceChildren(h('div.code', h('strong', m.code), h('button.quiet', { 'aria-label': 'Copy code', onclick: () => navigator.clipboard?.writeText(m.code).then(() => toast('Copied.'), () => toast('Press and hold the code to copy it.')) }, icon('copy')), h('p', `${label(m.tc)}. Keep this screen open until your friend joins.`)))),
    live.on('error', (m) => toast(m.message, 'bad')),
  ];
  return { el, destroy: () => { off.forEach((f) => f()); if (!live.game || live.game.result) live.send({ t: 'cancel' }); } };
}

export function onlineGame() {
  let g = live.game;
  if (!g) return go('online');
  let t, notice = null;
  const wrap = h('div.live');
  const foeOf = (s) => (s.you === 'w' ? s.black : s.white);
  const send = (msg) => live.send({ ...msg, g: g.id }) || toast('Reconnecting…', 'bad');

  function build() {
    t?.destroy();
    const me = g.you === 'w' ? g.white : g.black, foe = foeOf(g);
    t = new Table({ title: `${label(g.tc)} ${g.rated ? '' : 'friendly '}`.trim(), back: '#/online', side: g.you, me, foe, onMove: (uci) => { t.push(uci); t.allow(null); send({ t: 'move', uci }); } });
    t.start(undefined, g.moves);
    wrap.replaceChildren(t.el);
    if (!g.moves.length && !g.result) t.intro(me, foe);
    sync();
  }
  function sync() {
    if (t.ucis.join() !== g.moves.join()) t.start(undefined, g.moves);
    if (g.result) t.end(g.result.winner); else t.over = false;
    t.setClocks(g.clock, g.running && !g.result);
    t.allow(!g.result && t.chess.turn() === g.you ? g.you : null);
    if (g.result) return finished();
    t.setTools([g.moves.length < 2 ? ['cross', 'Call off', () => send({ t: 'resign' })] : ['flag', 'Resign', () => t.say({ ...foeOf(g) }, 'Resign this game?', [['Yes, resign', () => send({ t: 'resign' }), 'danger'], ['Keep playing', () => t.say({}, '')]])],
      g.moves.length >= 2 ? ['half', g.drawOffer === g.you ? 'Draw offered' : 'Offer draw', () => { if (g.drawOffer !== g.you) send({ t: 'draw' }); }] : null, ['flip', 'Flip board', () => t.flip()]]);
    if (g.drawOffer && g.drawOffer !== g.you) t.say(foeOf(g), 'I offer a draw.', [['Accept', () => send({ t: 'draw' }), 'primary'], ['Decline', () => { send({ t: 'decline' }); t.say({}, ''); }]]);
    else if (g.moves.length < 2) t.extra.replaceChildren(h('p.note', t.chess.turn() === g.you ? 'Your move. You have 30 seconds to start.' : 'Waiting for their first move.'));
    else { t.extra.replaceChildren(); if (!notice) t.say({}, ''); }
  }
  function finished() {
    const [head, how] = endText(g.result, g.you), d = g.result.delta[g.you], old = (g.you === 'w' ? g.white : g.black).rating, total = h('b', String(old));
    t.say({}, '');
    const again = h('button.primary', { onclick: () => { send({ t: 'rematch' }); again.disabled = true; again.textContent = 'Waiting for them'; } }, 'Rematch');
    t.extra.replaceChildren(h('div.result', h('h2', head), h('p', how), g.rated && g.result.winner ? h('p.change', `${g.pool[0].toUpperCase()}${g.pool.slice(1)} rating `, total, h('span', { class: d >= 0 ? 'delta up' : 'delta down' }, signed(d))) : null,
      h('div.row', g.result.winner ? again : null, h('button', { onclick: () => go('online') }, 'New game'), g.result.winner ? h('button', { onclick: () => go(`review/${g.id}`) }, 'Review the game') : null)));
    count(total, old + d, { from: old, ms: 1100 });
    t.setTools([['flip', 'Flip board', () => t.flip()]]);
    refreshUser().catch(() => {});
  }
  const off = [
    live.on('game', (m) => { const fresh = m.id !== g.id, wasOver = g.result; g = m; if (fresh) build(); else { sync(); if (g.result && !wasOver) sfx('end'); } }),
    live.on('move', (m) => {
      if (m.id !== g.id) return;
      Object.assign(g, { clock: m.clock, running: m.running, drawOffer: m.drawOffer });
      if (g.moves.length < m.n) g.moves = [...g.moves, m.uci];
      if (t.list.length < m.n) t.push(m.uci);
      sync();
    }),
    live.on('away', (m) => { if (m.id !== g.id || g.result) return; notice = m.away; t.say(m.away ? foeOf(g) : {}, m.away ? `Lost the connection. If they're not back in ${Math.round(m.ms / 1000)} seconds, you win.` : ''); }),
    live.on('rematch', (m) => { if (m.id === g.id) t.say(foeOf(g), 'Again?', [['Play again', () => send({ t: 'rematch' }), 'primary']]); }),
    live.on('down', () => { t.allow(null); toast('Connection lost. Reconnecting…', 'bad'); }),
  ];
  build();
  return { el: wrap, mounted: () => t.deal(), destroy: () => { off.forEach((f) => f()); t.destroy(); if (g.result) live.game = null; } };
}
