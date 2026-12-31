// Starts the real server on another port with an empty throwaway database, plus a stand-in for Google.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function startServer(port, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'luft-test-')), root = join(import.meta.dirname, '..');
  const google = { claims: {}, challenge: null, lastError: null };
  const fake = createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const p = new URLSearchParams(body);
    const pkce = createHash('sha256').update(p.get('code_verifier') || '').digest('base64url');
    if (p.get('client_secret') !== 'test-secret' || pkce !== google.challenge) { google.lastError = 'bad secret or verifier'; res.writeHead(400); return res.end('{}'); }
    const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    res.end(JSON.stringify({ id_token: `${part({ alg: 'none' })}.${part(google.claims)}.x` }));
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${port}`;
  const proc = spawn(process.execPath, ['server/index.js'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: port, PUBLIC_URL: base, DATA_DIR: dir, GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret', GOOGLE_TOKEN_URL: `http://127.0.0.1:${fake.address().port}/token`, ...env } });
  const log = [];
  proc.stderr.on('data', (d) => log.push(String(d)));
  await new Promise((resolve, reject) => { proc.stdout.on('data', (d) => /running/.test(d) && resolve()); proc.on('exit', () => reject(new Error(`Server stopped: ${log.join('')}`))); });
  return {
    base, google, log, pause: async () => { if (proc.exitCode !== null) return; proc.removeAllListeners('exit'); const gone = new Promise((r) => proc.once('exit', r)); proc.kill(); await gone; }, alive: () => proc.exitCode === null,
    stop: async () => { if (proc.exitCode === null && proc.signalCode === null) { proc.removeAllListeners('exit'); const gone = new Promise((r) => proc.once('exit', r)); proc.kill(); await gone; } fake.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); },
  };
}
