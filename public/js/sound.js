/** Wooden knocks made on the spot, so there are no sound files to load. */
let ctx = null;
export const sound = { on: true };

function knock(freq, gain, when = 0, len = 0.07) {
  const t = ctx.currentTime + when;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 6;
  const n = new AudioBufferSourceNode(ctx, { buffer: buf });
  const f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: freq, Q: 2.2 });
  const g = new GainNode(ctx, { gain });
  n.connect(f).connect(g).connect(ctx.destination);
  n.start(t);
}
function tone(freq, when, len = 0.14, gain = 0.07) {
  const t = ctx.currentTime + when, o = new OscillatorNode(ctx, { type: 'triangle', frequency: freq }), g = new GainNode(ctx, { gain: 0 });
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const SOUNDS = {
  move: () => knock(420, 1.6), capture: () => { knock(300, 2.2); knock(700, 1.1, 0.025); }, check: () => { knock(420, 1.6); tone(660, 0.03, 0.12); },
  castle: () => { knock(420, 1.5); knock(380, 1.5, 0.09); }, good: () => { tone(523, 0); tone(784, 0.09, 0.2); }, bad: () => { tone(220, 0, 0.16); tone(185, 0.1, 0.22); },
  end: () => { tone(392, 0, 0.2); tone(523, 0.12, 0.2); tone(659, 0.24, 0.35); }, low: () => tone(880, 0, 0.08),
};
export function sfx(name) {
  if (!sound.on) return;
  try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); SOUNDS[name]?.(); } catch { /* no audio device */ }
}
export const moveSound = (m, inCheck) => sfx(inCheck ? 'check' : m.captured ? 'capture' : /[kq]/.test(m.flags) ? 'castle' : 'move');
