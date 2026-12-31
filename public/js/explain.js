import { Chess } from '../vendor/chess.js';
import { winPct } from './engine.js';

/** Turns engine output into something a person would say. Every claim is checked on the board first. */
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const flip = (c) => (c === 'w' ? 'b' : 'w');
const play = (ch, uci) => ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

export function san(fen, uci) {
  try { return play(new Chess(fen), uci).san; } catch { return uci; }
}

function material(ch, color) {
  let sum = 0;
  for (const p of ch.board().flat()) if (p && p.type !== 'k') sum += p.color === color ? VALUE[p.type] : -VALUE[p.type];
  return sum;
}

/**
 * Material that the side to move ends up winning along a line, once the captures settle.
 * `now` counts only what the first move wins; without it, forks and skewers that pay off a move or two later count too.
 */
export function lineGain(fen, pv, now = false, plies = 6) {
  const ch = new Chess(fen), me = ch.turn(), start = material(ch, me);
  let quietGain = 0;
  for (let i = 0; i < Math.min(plies, pv.length); i++) {
    let m; try { m = play(ch, pv[i]); } catch { break; }
    const next = pv[i + 1];
    const more = next && ch.get(next.slice(2, 4)) && next.slice(2, 4) === m.to;
    if (!more) quietGain = material(ch, me) - start;
    if (!more && i % 2 === 1 && (now || quietGain)) break; // the other side had their answer and didn't recapture
  }
  return quietGain;
}

/** Enemy pieces that a piece on `sq` really threatens: worth more than it, or with no defender. */
function targets(ch, sq) {
  const p = ch.get(sq), out = [];
  for (const t of ch.board().flat()) {
    if (!t || t.color === p.color || !ch.attackers(t.square, p.color).includes(sq)) continue;
    if (t.type === 'k' || VALUE[t.type] > VALUE[p.type] || (t.type !== 'p' && !ch.attackers(t.square, t.color).length)) out.push(t);
  }
  return out.sort((a, b) => VALUE[b.type] - VALUE[a.type]);
}

export function grade(before, after, played) {
  const top = before.lines[0];
  if (!top) return { grade: 'good', loss: 0 };
  const loss = Math.max(0, winPct(top.score) - winPct(-(after?.lines[0]?.score ?? -top.score)));
  if (played === top.move) {
    const second = before.lines[1];
    const only = second && winPct(top.score) - winPct(second.score) >= 12;
    return { grade: only ? 'great' : 'best', loss: 0 };
  }
  return { loss, grade: loss >= 15 ? 'blunder' : loss >= 9 ? 'mistake' : loss >= 5 ? 'inaccuracy' : loss >= 2 ? 'good' : 'excellent' };
}

const VOICE = { // your, you, me: whose move it was and who answers it
  play: ['your', 'you', 'I'], you: ['your', 'you', 'your opponent'], them: ['their', 'they', 'you'],
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * Why a move was wrong. `before` is the analysis of fen, `after` of the position once `played` is on the board.
 * review: leave out while playing the coach; 'you' or 'them' says whose move it was in a finished game.
 */
export function explain(fen, played, before, after, { review = 'play' } = {}) {
  const ch = new Chess(fen), us = ch.turn(), [your, you, I] = VOICE[review];
  const top = before.lines[0], bestSan = top && san(fen, top.move);
  const m = play(ch, played);
  const reply = after.lines[0];
  const arrows = reply ? [{ from: reply.move.slice(0, 2), to: reply.move.slice(2, 4), kind: 'bad' }] : [];
  const out = (text) => ({ text: cap(text), arrows, best: top?.move, bestSan });
  if (!reply) return out(`${bestSan} was better.`);

  if (reply.mate > 0) {
    const s = san(ch.fen(), reply.move);
    return out(reply.mate === 1 ? `That allows ${s}, and it's checkmate.` : `${review === 'play' ? 'Careful. ' : ''}${s} now leads to mate in ${reply.mate}, and ${you} can't stop it.`);
  }

  const gain = lineGain(ch.fen(), reply.pv);
  const atOnce = lineGain(ch.fen(), reply.pv, true);
  const now = new Chess(ch.fen());
  const hit = now.get(reply.move.slice(2, 4));
  if (hit && atOnce >= 1) {
    const sq = reply.move.slice(2, 4), by = NAME[now.get(reply.move.slice(0, 2)).type];
    const guarded = now.attackers(sq, us).length > 0;
    if (sq === m.to) {
      return out(guarded
        ? `${your} ${NAME[hit.type]} on ${sq} can be taken by a ${by}. It's protected, but ${you} still lose material in the trade.`
        : `Nothing protects ${your} ${NAME[hit.type]} on ${sq}, so ${I} can just take it with the ${by}.`);
    }
    const old = new Chess(fen);
    if (!guarded && old.attackers(sq, us).includes(m.from)) return out(`${your} ${NAME[m.piece]} was the only thing guarding the ${NAME[hit.type]} on ${sq}. Now ${I} can take it.`);
    if (!guarded) return out(`${your} ${NAME[hit.type]} on ${sq} is unprotected, and ${I} can take it with the ${by}.`);
    return out(`That leaves ${your} ${NAME[hit.type]} on ${sq} in trouble. After ${san(now.fen(), reply.move)} ${you} lose material.`);
  }

  if (top?.mate > 0) return out(top.mate === 1 ? `${you} had checkmate with ${bestSan}!` : `${you} had a forced mate in ${top.mate}, starting with ${bestSan}.`);

  if (gain >= 1) {
    const s = san(now.fen(), reply.move);
    play(now, reply.move);
    const t = targets(now, reply.move.slice(2, 4));
    if (t.length >= 2) return out(`${s} hits ${your} ${NAME[t[0].type]} and ${your} ${NAME[t[1].type]} at the same time. ${cap(you)} can't save both.`);
    return out(`After ${s} ${you} can't hold on to everything, and ${you} lose material.`);
  }

  if (top && top.move !== played) {
    const won = lineGain(fen, top.pv), b = new Chess(fen), prey = lineGain(fen, top.pv, true) >= 2 && b.get(top.move.slice(2, 4));
    if (won >= 2) return out(prey ? `${you} could have won the ${NAME[prey.type]} on ${top.move.slice(2, 4)} with ${bestSan}.` : `${you} missed ${bestSan}, which wins material.`);
  }
  const mine = winPct(-reply.score);
  if (mine < 35) return out(`That makes ${your} position a lot worse. ${bestSan} was the way to stay in the game.`);
  if (winPct(top.score) > 65) return out(`${you} were doing well, but that lets most of it go. ${bestSan} was stronger.`);
  return out(`That isn't the best choice here. ${bestSan} was stronger.`);
}

/** A short word on a good move, in the coach's own words. Returns '' most of the time, so the coach doesn't chatter. */
export function praise(move, info, lines, rng = Math.random) {
  if (info.grade === 'great') return `${move.san} was the only good move there, and you found it.`;
  if (/[kq]/.test(move.flags)) return 'Castled. Your king is much safer now.';
  if (move.captured && VALUE[move.captured] >= 3 && info.grade !== 'inaccuracy') return `Good, that ${NAME[move.captured]} was yours to take.`;
  if (info.grade === 'best' && rng() < 0.3) return lines[Math.floor(rng() * lines.length)];
  return '';
}

/** Something the coach's own move threatens, if it's worth pointing out. */
export function warn(ch, coachMove) {
  if (ch.inCheck()) return 'Check. Move the king, block, or take the piece.';
  const t = targets(ch, coachMove.to).filter((x) => x.type !== 'p')[0];
  return t ? `Look at your ${NAME[t.type]} on ${t.square}. I'm attacking it.` : '';
}

/** Two steps of hint: first the idea, then the move. */
export function hint(fen, before, step) {
  const top = before.lines[0];
  if (!top) return null;
  const ch = new Chess(fen), p = ch.get(top.move.slice(0, 2)), prey = ch.get(top.move.slice(2, 4));
  if (step > 1) return { text: `Try ${san(fen, top.move)}.`, arrows: [{ from: top.move.slice(0, 2), to: top.move.slice(2, 4), kind: 'good' }] };
  const text = top.mate === 1 ? "There's a checkmate here. Look at your checks."
    : ch.inCheck() ? `You're in check. Your ${NAME[p.type]} has the best answer.`
    : prey && lineGain(fen, top.pv, true) >= 1 ? 'Something of mine can be won. Which piece is loose?'
    : `Think about your ${NAME[p.type]} on ${top.move.slice(0, 2)}. Where would it do more?`;
  return { text, arrows: [], square: prey ? null : top.move.slice(0, 2) };
}
