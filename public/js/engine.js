/** Talks UCI to Stockfish. `link` is { send(text), listen(fn), close() } so tests can use Node instead of a Worker. */
export class Engine {
  constructor(link) {
    this.link = link;
    this.chain = Promise.resolve();
    this.onLine = null;
    link.listen((text) => { for (const l of String(text).split('\n')) this.onLine?.(l.trim()); });
    this.ready = this.#run((line, done) => line === 'uciok' && done(), 'uci');
  }

  static browser() {
    const w = new Worker('/engine/stockfish-19-lite-single.js');
    return new Engine({ send: (t) => w.postMessage(t), listen: (f) => { w.onmessage = (e) => f(e.data); }, close: () => w.terminate() });
  }

  #run(onLine, ...cmds) {
    const job = this.chain.then(() => new Promise((resolve) => {
      this.onLine = (l) => onLine(l, resolve);
      cmds.forEach((c) => this.link.send(c));
    }));
    this.chain = job;
    return job;
  }

  /**
   * Resolves to { lines: [{ move, pv, cp, mate, score }], best }, best line first, seen from the side to move.
   * Pass a `signal` object and set signal.aborted to skip a search that is still waiting.
   */
  analyse(fen, { depth, movetime, multipv = 1, signal } = {}) {
    const lines = [];
    const job = this.chain.then(() => {
      if (signal?.aborted) return { lines: [], best: null };
      this.busy = true;
      return new Promise((resolve) => {
        this.onLine = (l) => {
          if (l.startsWith('info') && l.includes(' pv ') && !/ (lower|upper)bound /.test(l)) {
            const n = Number(/ multipv (\d+)/.exec(l)?.[1] || 1);
            const [, kind, val] = / score (cp|mate) (-?\d+)/.exec(l);
            const v = Number(val), pv = l.split(' pv ')[1].split(' ');
            const mate = kind === 'mate' ? v : null;
            lines[n - 1] = { move: pv[0], pv, mate, cp: mate === null ? v : null, score: mate === null ? Math.max(-9000, Math.min(9000, v)) : Math.sign(v || -1) * (10000 - Math.abs(v)) };
          } else if (l.startsWith('bestmove')) {
            this.busy = false;
            const best = l.split(' ')[1];
            resolve({ lines: lines.filter(Boolean).sort((a, b) => b.score - a.score), best: best === '(none)' ? null : best });
          }
        };
        this.link.send(`setoption name MultiPV value ${multipv}`);
        this.link.send(`position fen ${fen}`);
        this.link.send(`go${depth ? ` depth ${depth}` : ''}${movetime ? ` movetime ${movetime}` : ''}`);
      });
    });
    this.chain = job.catch(() => {});
    return job;
  }

  /** Finish the running search now with whatever it has found. */
  hurry() { if (this.busy) this.link.send('stop'); }
  close() { this.link.close(); }
}

/** Chance of winning in percent for a score, fitted by Lichess on real games. */
export const winPct = (score) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, score)))) - 1);
