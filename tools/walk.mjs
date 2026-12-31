// Uses the app like a person would, in Chrome, and saves a picture of every screen: node tools/walk.mjs <folder>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Chess } from 'chess.js';
import { launch, sleep } from './chrome.mjs';
import { startServer } from './serve-test.mjs';

const out = process.argv[2]; mkdirSync(out, { recursive: true });
const s = await startServer(4198), chrome = await launch(), problems = [];
const root = join(import.meta.dirname, '..');

{ // app icons
  const p = await chrome.page({ width: 512, height: 512, mobile: false, scale: 1 });
  for (const size of [180, 192, 512]) { await p.resize(size, size, false, 1); await p.goto(pathToFileURL(join(root, 'public/icon.svg')).href); await p.shot(join(root, `public/icon-${size}.png`)); }
}

async function snap(p, name, full) {
  await p.settle(); await sleep(620);
  const wide = await p.eval('document.documentElement.scrollWidth - innerWidth');
  if (wide > 0) problems.push(`${name}: ${wide}px too wide`);
  await p.shot(join(out, `${name}.png`), full);
}
const hash = (p, h) => p.eval(`(location.hash=${JSON.stringify(h)}, 1)`);
const sans = (p) => p.eval("[...document.querySelectorAll('.moves button')].map(b=>b.textContent)");
const chessOf = async (p) => { const c = new Chess(); for (const m of await sans(p)) c.move(m); return c; };
const step = async (name, fn) => { const t = Date.now(); try { await fn(); console.log(`ok   ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { problems.push(`${name}: ${e.message}`); console.log(`FAIL ${name}: ${e.message}`); } };

async function join_(p, k, name, level) {
  const light = ['phone', 'desktop-light'].includes(k);
  await p.goto(s.base); await p.wait("document.querySelector('#email')");
  if (await p.eval("getComputedStyle(document.documentElement).backgroundColor") !== 'rgb(14, 17, 22)') throw new Error('not dark at first');
  if (light) { await p.eval("(localStorage.setItem('luft:theme','light'),location.reload(),1)"); await sleep(400); await p.wait("document.documentElement.dataset.theme==='light' && document.querySelector('#email')"); }
  await snap(p, `${k}-01-sign-in`);
  await p.type('#email', `${name}@example.test`.toLowerCase()); await p.click('.auth .primary');
  await p.wait("document.querySelector('#username')");
  await p.type('#username', name); await p.type('#password', 'short'); await p.click('.levels label', level); await p.click('.auth .primary');
  await p.wait("document.querySelector('.field.bad')");
  await p.type('#password', 'made-up-for-test'); await snap(p, `${k}-02-create-account`); await p.click('.auth .primary');
  await p.wait("document.querySelector('.home')");
  if (await p.eval('document.documentElement.dataset.theme') !== 'dark') throw new Error('a new account should start dark');
  if (light) { await hash(p, '#/you'); await p.wait("document.querySelector('.stats')"); await p.click('.pick label', 'Light'); await p.wait("document.documentElement.dataset.theme==='light'"); await hash(p, '#/'); await p.wait("document.querySelector('.home')"); }
  await snap(p, `${k}-03-home`);
  if (k.startsWith('phone')) { await p.eval("document.querySelector('.coachrow').scrollIntoView({ block: 'center' })"); await snap(p, `${k}-03-home-lower`); await p.eval('scrollTo(0, 0)'); }
}
async function bots(p, k) {
  await hash(p, '#/bots'); await p.wait("document.querySelectorAll('.faces .tile').length===70"); await snap(p, `${k}-04-bots`, k.startsWith('desktop'));
  await p.click('.tile', 'Josh'); await p.wait("document.querySelector('dialog .meet')"); await snap(p, `${k}-05-meet-a-bot`);
  await p.click('dialog .pick label', 'White'); await p.click('dialog .primary'); await p.wait("document.querySelector('.table')");
  for (const [i, uci] of ['e2e4', 'd2d4', 'b1c3'].entries()) {
    const c = await chessOf(p); const legal = c.moves({ verbose: true }).some((m) => m.lan === uci);
    await p.move(legal ? uci : c.moves({ verbose: true })[0].lan);
    await p.wait(`document.querySelectorAll('.moves button').length>=${(i + 1) * 2}`, 15000);
  }
  await snap(p, `${k}-06-bot-game`);
  await p.click('.tool', 'Take back'); await p.wait("document.querySelectorAll('.moves button').length===4");
  await hash(p, '#/'); await p.wait("document.querySelector('.resume')"); // the unfinished game is offered again
  await p.click('.resume'); await p.wait("document.querySelectorAll('.moves button').length===4");
  await p.click('.tool', 'Resign'); await p.click('.say button', 'Yes'); await p.wait("document.querySelector('.result')"); await snap(p, `${k}-07-bot-game-over`);
}
/** A queen move that simply loses the queen. */
const gift = (c) => c.moves({ verbose: true }).filter((m) => m.piece === 'q' && (!m.captured || m.captured === 'p') && !m.san.includes('#')).map((m) => { const t = new Chess(c.fen()); t.move(m.san); return [m.lan, t.moves({ verbose: true }).some((r) => r.to === m.to)]; }).find(([, hit]) => hit)?.[0];
async function coach(p, k, who) {
  await hash(p, '#/coach'); await p.wait("document.querySelector('.coaches')"); await p.click('.coaches label', who); await p.click('.levels label', 'Fair'); await p.click('.pick label', 'White'); await snap(p, `${k}-08-coach-choice`);
  await p.click('.primary', 'Start'); await p.wait("document.querySelector('.say')");
  for (const [i, uci] of ['e2e4', 'd1h5'].entries()) {
    const c = await chessOf(p);
    await p.move(uci); await p.wait(`document.querySelectorAll('.moves button').length>=${i * 2 + 1}`);
    await p.wait(`document.querySelectorAll('.moves button').length===${i * 2 + 2} || document.querySelector('.say.warn')`, 20000);
    if (await p.eval("!!document.querySelector('.say.warn')")) { await p.click('.say button', 'Keep it'); await p.wait(`document.querySelectorAll('.moves button').length===${i * 2 + 2}`, 20000); }
    void c;
  }
  await sleep(1800);
  const c = await chessOf(p), bad = gift(c); if (!bad) throw new Error(`no bad queen move in ${c.fen()}`);
  await p.move(bad); await p.wait("document.querySelector('.say.warn')", 20000);
  console.log(`     ${who} on ${bad}: ${await p.eval("document.querySelector('.say p').textContent")}`);
  await snap(p, `${k}-09-coach-stops-you`);
  await p.click('.say button', 'Show better'); await p.wait("document.querySelector('.arrows .good')"); await snap(p, `${k}-10-coach-better-move`);
  await p.click('.say button', 'Take it back'); await p.wait("document.querySelectorAll('.moves button').length===4 && !document.querySelector('.say.warn')");
  await p.click('.tool', 'Hint'); await p.wait("document.querySelector('.say button')", 15000); await snap(p, `${k}-11-coach-hint`);
}
async function solve(p, mv) {
  await p.move(mv);
  if (mv[4]) await p.click(`.promote button[aria-label=${{ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[mv[4]]}]`);
}
async function puzzles(p, k) {
  await p.eval("(()=>{const f=window.fetch; window.fetch=async(...a)=>{const r=await f(...a); const c=r.clone(); if(/puzzles.next/.test(a[0])) window.__p=await c.json(); if(/puzzles.rush/.test(a[0])&&!a[1]) window.__rush=await c.json(); return r};})()");
  await hash(p, '#/puzzles'); await p.wait("document.querySelectorAll('.themes a').length>5"); await snap(p, `${k}-12-puzzles`, k.startsWith('desktop'));
  await p.click('.big', 'Solve'); await p.wait('window.__p'); await p.wait("document.querySelector('.say') && document.querySelectorAll('.moves button').length===1"); await snap(p, `${k}-13-puzzle`);
  let z = await p.eval('window.__p');
  const before = await p.eval("document.querySelector('.score strong').textContent");
  for (let i = 1; i < z.moves.length; i += 2) { await solve(p, z.moves[i]); await sleep(900); }
  await p.wait("document.querySelector('.say.won')"); await snap(p, `${k}-14-puzzle-solved`);
  if (!(await p.eval("document.querySelector('.delta').textContent.startsWith('+')"))) throw new Error('rating did not go up');
  await p.wait(`Number(document.querySelector('.score strong').textContent)===${before}+Number(document.querySelector('.delta').textContent)`);
  await p.eval('window.__p=null'); await p.click('.tool', 'Next'); await p.wait('window.__p'); await p.wait("document.querySelectorAll('.moves button').length===1"); await p.click('.tool', 'Hint'); await p.wait("document.querySelector('.sq.hint')");
  await p.click('.tool', 'Show answer'); await p.wait("[...document.querySelectorAll('.tool')].some(b=>b.textContent.includes('Next'))", 15000);
  await hash(p, '#/puzzles/rush'); await p.wait('window.__rush'); await p.wait("document.querySelector('.rushing')");
  const list = await p.eval('window.__rush');
  for (let j = 0; j < 3; j++) { await sleep(850); for (let i = 1; i < list[j].moves.length; i += 2) { await solve(p, list[j].moves[i]); await sleep(750); } }
  await p.wait("document.querySelector('.score strong').textContent==='3'"); await snap(p, `${k}-15-puzzle-rush`);
}

// Two pairs at the same time: the first plays bots and puzzles, the second meets online and plays the coach. Between them every device is seen light and dark.
const page = (phone, dark) => chrome.page(phone ? { width: 390, height: 844, scale: 2, dark } : { width: 1440, height: 900, mobile: false, scale: 1, dark });
const [phone, desk, phone2, desk2] = await Promise.all([page(true, false), page(false, true), page(true, true), page(false, false)]);
const alone = [['phone', phone, 'Viktor'], ['desktop', desk, 'Marta']].map(async ([k, p, name]) => {
  await step(`${k}: sign up`, () => join_(p, k, name, 'I play a bit'));
  await step(`${k}: bots`, () => bots(p, k));
  await step(`${k}: puzzles`, () => puzzles(p, k));
  await step(`${k}: profile`, async () => { await hash(p, '#/you'); await p.wait("document.querySelector('.stats')"); await snap(p, `${k}-21-you`, k === 'desktop'); });
});
async function together() {
  const both = [['phone-dark', phone2, 'Nina', 'Monty'], ['desktop-light', desk2, 'Oskar', 'Anselm']];
  await Promise.all(both.map(([k, p, name]) => step(`${k}: sign up`, () => join_(p, k, name, 'I play a bit'))));
  await step('online: find each other and play to checkmate', async () => {
    await Promise.all(both.map(async ([k, p]) => { await hash(p, '#/online'); await p.wait("document.querySelector('.friend')"); await snap(p, `${k}-16-online`); await p.click('.tcs label', '10 min'); }));
    await phone2.click('.finder .primary'); await phone2.wait("document.querySelector('dialog .scale b')"); await sleep(1300); await snap(phone2, 'phone-dark-17-searching');
    await desk2.click('.finder .primary');
    await Promise.all(both.map(async ([k, p]) => { await p.wait("document.querySelector('.live .table .vs')"); await sleep(750); await p.shot(join(out, `${k}-17-versus.png`)); }));
    const white = await phone2.eval("document.querySelector('.board').dataset.side==='w'"), [w, b] = white ? [phone2, desk2] : [desk2, phone2];
    const game = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
    for (const [i, uci] of game.entries()) {
      const p = i % 2 ? b : w; await sleep(220); await p.move(uci);
      await Promise.all([w, b].map((x) => x.wait(`document.querySelectorAll('.moves button').length===${i + 1}`)));
      if (i === 5) await Promise.all(both.map(([k, p]) => snap(p, `${k}-18-online-game`)));
    }
    await Promise.all([w, b].map((x) => x.wait("document.querySelector('.result')")));
    await Promise.all(both.map(([k, p]) => snap(p, `${k}-19-online-result`)));
  });
  await Promise.all(both.map(([k, p]) => step(`${k}: review and profile`, async () => {
    await p.click('.result button', 'Review'); await p.wait("document.querySelector('.sums strong')", 30000);
    for (let i = 0; i < 6; i++) await p.eval("(dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'})),1)").catch(() => {});
    await p.eval("(document.querySelectorAll('.moves button')[5].click(),1)"); await sleep(300);
    console.log(`     review of Nf6: ${await p.eval("document.querySelector('.say p').textContent")}`);
    await snap(p, `${k}-20-review`);
    await hash(p, '#/you'); await p.wait("document.querySelector('.stats')"); await snap(p, `${k}-21-you`, k.startsWith('desktop'));
  })));
  await Promise.all(both.map(([k, p, , who]) => step(`${k}: coach`, () => coach(p, k, who))));
}
await Promise.all([...alone, together()]);
await step('phone: dark look, wood board, classic pieces, offline', async () => {
  await phone.click('.pick label', 'Dark'); await phone.click('.pick label', 'Wood'); await phone.click('.pick label', 'Classic'); await phone.wait("document.documentElement.dataset.pieces==='classic'");
  await phone.eval("document.querySelector('.settings').scrollIntoView({ block: 'center' })"); await snap(phone, 'phone-22-settings-dark');
  await phone.click('.pick label', 'Luft'); await hash(phone, '#/'); await phone.wait("document.querySelector('.home')"); await snap(phone, 'phone-23-home-dark');
  await phone.wait("navigator.serviceWorker.controller"); await phone.goto(s.base); await phone.wait("document.querySelector('.home')");
  const v = await phone.eval("fetch('/manifest.webmanifest').then(r=>r.json()).then(m=>Promise.all(m.icons.map(i=>fetch(i.src).then(r=>r.ok?0:1))).then(b=>b.reduce((x,y)=>x+y)+m.display))"); if (v !== '0standalone') throw new Error(v);
  await phone.resize(375, 620, true, 2); await hash(phone, '#/bots/josh'); await phone.wait("document.querySelector('.table')"); await snap(phone, 'small-phone-game');
  await s.pause(); await phone.goto(s.base); await phone.wait("document.body.innerText.includes(\"Can't reach Luft\")"); await snap(phone, 'offline');
});
const expected = /auth\/signup|ERR_CONNECTION_REFUSED|Can't reach the server|WebSocket connection/; // the short password on purpose, and the offline check
for (const [p, k] of [[phone, 'phone'], [desk, 'desktop'], [phone2, 'phone-dark'], [desk2, 'desktop-light']]) for (const e of p.errors.filter((x) => !expected.test(x))) problems.push(`${k} console: ${e}`);
if (s.log.length) problems.push(`server log: ${s.log.join('')}`);
console.log(problems.length ? `\n${problems.length} problems\n- ${problems.join('\n- ')}` : '\nNo problems');
await chrome.close(); await s.stop();
process.exit(problems.length ? 1 : 0);
