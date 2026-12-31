// Runs Luft and its Cloudflare Tunnel together. Closing this stops both.
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const here = import.meta.dirname, site = 'https://luft.ekkman.xyz', port = '4180';
const env = { ...process.env, PORT: port, HOST: '127.0.0.1', PUBLIC_URL: site, TRUST_PROXY: '1' };
const kids = new Set();
let stopping = false;
function stop(code = 0) { stopping = true; for (const k of kids) k.kill(); setTimeout(() => process.exit(code), 500); }
/** Starts a program and starts it again if it ever falls over, waiting longer each time. */
function keep(name, cmd, args, opts, tries = 0) {
  const began = Date.now(), k = spawn(cmd, args, { stdio: 'inherit', ...opts });
  kids.add(k);
  k.on('error', (e) => console.error(`${name}: ${e.message}`));
  k.on('close', (code) => {
    kids.delete(k);
    if (stopping) return;
    const n = Date.now() - began > 60e3 ? 0 : tries + 1;
    if (n > 5) { console.error(`${name} keeps stopping (code ${code}). Is Luft already running in another window?`); return stop(1); }
    setTimeout(() => stopping || keep(name, cmd, args, opts, n), 1000 * 2 ** n);
  });
}
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
keep('Luft', process.execPath, [join(here, '..', 'server', 'index.js')], { env });
keep('The tunnel', join(here, 'cloudflared.exe'), ['tunnel', '--no-autoupdate', '--loglevel', 'warn', '--url', `http://127.0.0.1:${port}`, 'run', 'luft']);
console.log(`Luft is going online at ${site}. Keep this window open.`);
