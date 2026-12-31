import { api, h, pick, sheet, toast } from '../ui.js';
import { BOTS, botById, GROUPS, STYLE_TEXT } from '../bots.js';
import { chooseMove, thinkTime } from '../brain.js';
import { endText, face, outcome, Table } from '../table.js';
import { getEngine, go, saved, state } from '../state.js';
import { sfx } from '../sound.js';
import { Chess } from '../../vendor/chess.js';

export function colorPicker(name = 'color', value = 'random') {
  return pick('You play', name, [['w', 'White'], ['random', 'Either'], ['b', 'Black']].map(([v, t]) => [v, t, '', h(`i.${v}`)]), value);
}
export const chosenColor = (root) => { const v = root.querySelector('input[name=color]:checked').value; return v === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : v; };
const recordText = (r) => (r ? [[r.win, 'won'], [r.draw, 'drawn'], [r.loss, 'lost']].filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(', ') : '');

export function botSheet(bot, record) {
  const body = h('div.meet', face(bot), h('h2', bot.name, ' ', h('span.rating', String(bot.rating))), h('p.about', bot.about), h('p.style', STYLE_TEXT[bot.style], record ? h('span', ` You: ${recordText(record)}.`) : ''),
    colorPicker(), h('button.primary.wide', { onclick: () => { saved.set('bot', { bot: bot.id, color: chosenColor(body), moves: [] }); go(`bots/${bot.id}`); } }, `Play ${bot.name}`)); // the sheet goes away with the screen
  sheet(body, { label: bot.name });
}

export async function botList() {
  const record = await api('bots'), beaten = BOTS.filter((b) => record[b.id]?.win).length;
  const input = h('input', { type: 'search', placeholder: 'Find by name or rating', 'aria-label': 'Find a bot by name or rating', oninput: () => fill() });
  const list = h('div');
  const fill = () => {
    const t = input.value.trim().toLowerCase(), n = Number(t);
    const match = (b) => !t || (n ? Math.abs(b.rating - n) <= 100 : b.name.toLowerCase().includes(t));
    const groups = GROUPS.map((g) => ({ ...g, bots: g.bots.filter(match) })).filter((g) => g.bots.length);
    list.replaceChildren(...(groups.length ? groups.map((g) => h('section.group', h('div.head', h('h2', g.title), h('span', `${g.bots[0].rating}${g.bots.length > 1 ? ` to ${g.bots.at(-1).rating}` : ''}`)),
      h('div.faces', g.bots.map((b) => h('button.tile', { class: record[b.id]?.win ? 'beaten' : '', onclick: () => botSheet(b, record[b.id]) }, face(b), h('b', b.name), h('span', String(b.rating), record[b.id]?.win ? h('em', 'Beaten') : ''))))))
      : [h('p.empty', `Nobody here matches "${input.value}".`)]));
  };
  fill();
  return { el: h('div.page', h('header.top', h('h1', 'Bots'), h('p', beaten ? `You've beaten ${beaten} of ${BOTS.length}` : `${BOTS.length} people to play, from beginner to unbeatable`)), h('div.search', input), list) };
}

export function botGame(params, id) {
  const bot = botById(id);
  if (!bot) return go('bots');
  let save = saved.get('bot');
  if (save?.bot !== id) save = { bot: id, color: 'w', moves: [] };
  const color = save.color;
  let over = false, dead = false, job = 0;

  const t = new Table({ title: bot.name, back: '#/bots', side: color, me: { name: state.user.username, rating: state.user.ratings.rapid }, foe: bot, onMove: play });
  if (save.moves.length) t.start(undefined, save.moves);
  const keep = () => { save.moves = t.ucis; saved.set('bot', save); };
  const tools = () => t.setTools([['undo', 'Take back', takeBack], ['flip', 'Flip board', () => t.flip()], ['flag', 'Resign', resign]]);

  function play(uci) { t.push(uci); keep(); if (!ended()) reply(); }
  async function reply() {
    const mine = ++job;
    t.allow(null);
    t.strips.foe.el.classList.add('thinking');
    try {
      const [move] = await Promise.all([chooseMove(copyOf(t), bot, getEngine()), new Promise((r) => setTimeout(r, thinkTime(t.chess)))]);
      if (dead || over || mine !== job) return;
      t.push(move); keep();
      if (t.list.length > 2) t.say(bot, '');
      if (!ended()) t.allow(color);
    } catch (e) {
      console.error(e);
      if (!dead) t.say(bot, 'I lost my train of thought.', [['Try again', () => { t.say(bot, ''); reply(); }]]);
    } finally { if (mine === job) t.strips.foe.el.classList.remove('thinking'); }
  }
  function takeBack() {
    if (over) return;
    const n = t.chess.turn() === color ? 2 : 1;
    if (t.list.length < n) return toast('Nothing to take back yet.');
    job++; getEngine().hurry(); t.strips.foe.el.classList.remove('thinking');
    t.undo(n); keep();
    if (t.chess.turn() === color) t.allow(color); else reply();
  }
  function resign() {
    if (over) return;
    if (!t.list.length) { saved.set('bot', null); return go('bots'); }
    t.say(bot, 'Giving up already?', [['Yes, resign', () => finish({ winner: color === 'w' ? 'b' : 'w', reason: 'resignation' }), 'danger'], ['Keep playing', () => t.say(bot, '')]]);
  }
  function ended() { const o = outcome(t.chess); if (o) finish(o); return !!o; }
  async function finish(o) {
    over = true; job++; t.end(o.winner); t.allow(null); saved.set('bot', null);
    t.strips.foe.el.classList.remove('thinking');
    sfx('end');
    const [head, how] = endText(o, color), won = o.winner === color;
    t.say(bot, won ? bot.lose : o.winner === 'd' ? 'A draw. I can live with that.' : bot.win, [], won ? 'won' : '');
    const next = BOTS[BOTS.indexOf(bot) + 1];
    const reviewBtn = h('button', { disabled: true }, 'Review the game');
    t.extra.replaceChildren(h('div.result', h('h2', head), h('p', how), h('div.row',
      won && next ? h('button.primary', { onclick: () => { saved.set('bot', { bot: next.id, color, moves: [] }); go(`bots/${next.id}`); } }, `Play ${next.name} (${next.rating})`) : null,
      h('button', { class: won && next ? '' : 'primary', onclick: () => { saved.set('bot', { bot: id, color: color === 'w' ? 'b' : 'w', moves: [] }); dispatchEvent(new Event('hashchange')); } }, 'Rematch'), reviewBtn)));
    t.setTools([['flip', 'Flip board', () => t.flip()]]);
    try {
      const g = await api('games', { kind: 'bot', botId: bot.id, opponent: bot.name, rating: bot.rating, color, moves: t.ucis });
      reviewBtn.disabled = false; reviewBtn.onclick = () => go(`review/${g.id}`);
    } catch (e) { toast(`Game not saved. ${e.message}`, 'bad'); }
  }

  tools();
  if (!save.moves.length) t.say(bot, bot.hi);
  if (!ended()) { if (t.chess.turn() === color) t.allow(color); else reply(); }
  return { el: t.el, mounted: () => t.deal(), destroy: () => { dead = true; job++; getEngine().hurry(); t.destroy(); } };
}

/** The engine works on a copy, so taking a move back can't disturb a search. */
function copyOf(t) { const c = new Chess(); for (const m of t.list) c.move(m.san); return c; }
