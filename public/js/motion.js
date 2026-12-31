/** Small motion helpers. Everything ends in the right state by itself, also in a hidden tab or with motion turned off. */
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => quiet.matches;
export const POP = 'cubic-bezier(.34,1.56,.64,1)', GLIDE = 'cubic-bezier(.22,.9,.3,1)';

/** Plays once on top of the normal styles, so nothing has to be put back afterwards. */
export const move = (el, frames, opts = {}) => (calm() ? null : el.animate(frames, { duration: 240, easing: GLIDE, ...opts }));

/** Rolls a number to its new value. */
export function count(el, to, { from = Number(el.dataset.n ?? NaN), ms = 800, unit = '' } = {}) {
  const id = el.counting = {}, start = performance.now(), end = () => { if (el.counting === id) { el.counting = null; el.textContent = to + unit; } };
  el.dataset.n = to;
  if (calm() || document.hidden || !Number.isFinite(from) || from === to) return end();
  (function step() {
    if (el.counting !== id) return;
    const k = Math.min(1, (performance.now() - start) / ms);
    el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)) + unit;
    if (k < 1) requestAnimationFrame(step);
  })();
  setTimeout(end, ms + 60);
}

export function confetti() {
  if (calm() || document.hidden) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.min(2, devicePixelRatio), W = innerWidth, H = innerHeight;
  c.className = 'confetti'; c.width = W * k; c.height = H * k;
  document.body.append(c);
  x.scale(k, k);
  const colours = ['#2f66f0', '#ffd23f', '#2fae6d', '#f25c54', '#8fb0ff'];
  const bits = Array.from({ length: 130 }, (_, i) => {
    const left = i % 2, a = (left ? -1 : -2.14) + (Math.random() - 0.5) * 0.75, v = (0.55 + Math.random() * 0.75) * Math.min(1150, H * 1.25);
    return { x: left ? -10 : W + 10, y: H * 0.82, vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, r: Math.random() * 6, s: (Math.random() - 0.5) * 14, w: 6 + Math.random() * 6, c: colours[i % 5] };
  });
  const start = performance.now(); let last = start;
  (function draw(now) {
    if (!c.isConnected) return;
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000)), age = now - start; last = now;
    x.clearRect(0, 0, W, H);
    x.globalAlpha = Math.min(1, Math.max(0, (2600 - age) / 700));
    for (const b of bits) {
      b.vy += 1050 * dt; b.vx *= 1 - 0.9 * dt; b.vy *= 1 - 0.55 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.s * dt;
      x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c; x.fillRect(-b.w / 2, -b.w * 0.3, b.w, b.w * 0.6 * Math.abs(Math.cos(b.r * 1.3)) + 1); x.restore();
    }
    requestAnimationFrame(draw);
  })(start);
  setTimeout(() => c.remove(), 2700);
}
