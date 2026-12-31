// Small driver for the Chrome already on this PC. Used for screenshots and browser tests, in a throwaway profile.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch(extra = []) {
  const profile = mkdtempSync(join(tmpdir(), 'luft-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', ...extra, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    proc.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\S+)/.exec(buf); if (m) resolve(m[1]); });
    proc.on('exit', () => reject(new Error('Chrome closed early: ' + buf.slice(-400))));
    setTimeout(() => reject(new Error('Chrome did not start')), 20000).unref();
  });
  const ws = new WebSocket(wsUrl, { maxPayload: 1 << 28 });
  await new Promise((r) => ws.once('open', r));
  let id = 0; const waiting = new Map(), listeners = [];
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(`${w.method}: ${m.error.message}`)) : w.resolve(m.result); }
    else listeners.forEach((f) => f(m));
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { waiting.set(++id, { resolve, reject, method }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

  /** A page in its own cookie jar, so several players can be signed in at once. */
  async function page({ width = 390, height = 844, mobile = true, dark = false, scale = 2 } = {}) {
    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId), errors = [];
    listeners.push((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url || ''}`);
    });
    await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Log.enable')]);
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    const p = {
      errors, send: s,
      goto: async (url) => { await s('Page.navigate', { url }); await sleep(300); },
      eval: async (code) => {
        const r = await s('Runtime.evaluate', { expression: `(async()=>{${code.includes('return') ? code : `return (${code})`}})()`, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.exception?.description || r.exceptionDetails.text}\nin: ${code.slice(0, 200)}`);
        return r.result.value;
      },
      wait: async (cond, ms = 10000) => {
        const end = Date.now() + ms;
        while (Date.now() < end) { if (await p.eval(cond).catch(() => false)) return true; await sleep(80); }
        throw new Error(`Timed out waiting for: ${cond}\nPage says: ${await p.eval('document.body.innerText.slice(0,400)').catch(() => '?')}`);
      },
      /** Waits until a change of screen has finished moving. */
      settle: async () => { for (let i = 0; i < 60 && await p.eval('!!document.documentElement.dataset.go').catch(() => false); i++) await sleep(50); },
      /** Real mouse click on the middle of an element, so covered or off-screen controls fail. */
      click: async (sel, text) => {
        await p.settle();
        const pt = await p.eval(`const all=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.getClientRects().length);
          const e=${text ? `all.find(e=>e.textContent.trim().includes(${JSON.stringify(text)}))` : 'all[0]'}; if(!e) return null;
          e.scrollIntoView({block:'center',behavior:'instant'}); const r=e.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2;
          const top=document.elementFromPoint(x,y); return {x,y,hit:!!top&&(e===top||e.contains(top)||top.contains(e)), top: top&&top.outerHTML.slice(0,120)};`);
        if (!pt) throw new Error(`Nothing to click: ${sel} ${text || ''}`);
        if (!pt.hit) throw new Error(`${sel} ${text || ''} is covered by ${pt.top}`);
        await p.tap(pt.x, pt.y);
      },
      tap: async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
      type: async (sel, text) => { await p.eval(`const e=document.querySelector(${JSON.stringify(sel)}); e.focus(); e.select?.(); return 1`); await s('Input.insertText', { text }); },
      /** Tap-to-move on the board. */
      move: async (uci) => {
        await p.settle();
        for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) {
          const pt = await p.eval(`const b=document.querySelector('.board'),r=b.getBoundingClientRect(),f=b.dataset.side==='b',x=${sq.charCodeAt(0) - 97},y=${8 - sq[1]}; return {x:r.x+((f?7-x:x)+.5)*r.width/8,y:r.y+((f?7-y:y)+.5)*r.height/8}`);
          await p.tap(pt.x, pt.y);
          await sleep(60);
        }
      },
      shot: async (file, full = false) => { const r = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full }); writeFileSync(file, Buffer.from(r.data, 'base64')); },
      resize: (w, h, m = false, sc = 2) => s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: sc, mobile: m }),
    };
    return p;
  }
  return {
    page,
    close: async () => { await send('Browser.close').catch(() => {}); await sleep(500); proc.kill(); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows may still hold a file */ } },
  };
}
