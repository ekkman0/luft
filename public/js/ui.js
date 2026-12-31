/** h('button.primary', { onclick }, 'Text', child) builds an element. Text is always inserted as text, never HTML. */
export function h(tag, attrs, ...kids) {
  if (attrs instanceof Node || typeof attrs === 'string' || Array.isArray(attrs)) { kids.unshift(attrs); attrs = null; }
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((k) => k != null && k !== false && k !== ''));
  return el;
}
/** For markup made by our own code only (portraits, icons). */
export function svg(markup, cls = '') {
  const s = document.createElement('span');
  s.className = `svg ${cls}`; s.innerHTML = markup;
  return s;
}

const I = {
  play: '<circle cx="12" cy="6.500" r="3.500"/><path d="M8.500 11.500h7M10.300 11.500c0 3.500-1 5.500-3.300 7.500h10c-2.300-2-3.300-4-3.300-7.500M5.500 21h13"/>',
  bots: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5.300a3.500 3.500 0 0 1 0 6.400M18 14.600c2.200.9 3.500 2.700 3.500 5.400"/>',
  coach: '<circle cx="8.500" cy="14" r="5.500"/><path d="M8.500 8.500H21v4h-7M8.500 5V2.500M12.500 5.500l1.500-2"/><circle cx="8.500" cy="14" r="1.500" fill="currentColor"/>',
  puzzles: '<path d="M4 8h4.500a2.300 2.300 0 1 1 4 0H17v4.500a2.300 2.300 0 1 1 0 4V21H4z"/>',
  you: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>',
  go: '<path d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
  back: '<path d="M15 4l-8 8 8 8"/>', next: '<path d="M9 4l8 8-8 8"/>', first: '<path d="M18 4l-8 8 8 8M6 4v16"/>', last: '<path d="M6 4l8 8-8 8M18 4v16"/>',
  undo: '<path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>', flag: '<path d="M5 22V3h13l-3 4.500L18 12H5"/>', flip: '<path d="M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4"/>',
  hint: '<path d="M9 18h6M10 21.500h4M8.500 15C6 13 5 11.200 5 9a7 7 0 0 1 14 0c0 2.200-1 4-3.500 6v3h-7z"/>', check: '<path d="M4 12.500l5.500 5.500L20 6.500"/>', cross: '<path d="M5 5l14 14M19 5L5 19"/>',
  half: '<path d="M6 9h12M6 15h12"/>', eye: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', copy: '<path d="M9 9h11v12H9zM15 9V3H4v12h5"/>', bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
};
export const icon = (name) => svg(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name]}</svg>`, 'icon');

const PAWN = '<path d="M20 23C20 30 17.5 34 14.5 38.5H33.500C30.500 34 28 30 28 23Z"/><rect x="17" y="21" width="14" height="3.800" rx="1.900"/><circle cx="24" cy="14.500" r="7"/><rect x="12.500" y="37.500" width="23" height="6" rx="3"/>';
export const LOGO = `<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="140" fill="#2f66f0"/><g fill="#fff"><g transform="translate(47 180) scale(4.100)">${PAWN}</g><g transform="translate(157.700 180) scale(4.100)">${PAWN}</g></g><g fill="#ffd23f" transform="translate(268.400 122) scale(4.100)">${PAWN}</g></svg>`;
export const logo = () => h('span.logo', svg(LOGO), h('b', 'Luft'));

export function toast(text, kind = '') {
  const t = h(`div.toast`, { class: kind }, text);
  document.getElementById('toasts').append(t);
  setTimeout(() => t.classList.add('out'), 4000);
  setTimeout(() => t.remove(), 4300);
}

/** A row of choices with a thumb that slides to the chosen one. options: [value, label, class, extra] */
export const pick = (legend, name, options, value, set) => h('fieldset.pick', h('legend', legend), h('div.opts', { style: `--n:${options.length}` },
  options.map(([v, text, cls, extra]) => h('label', h('input', { type: 'radio', name, value: String(v), checked: v === value, onchange: set && (() => set(v)) }), h('span', { class: cls || '' }, extra, text)))));

/** Bottom sheet on phones, where it can be dragged down to close, and a dialog on larger screens. */
export function sheet(content, { label = 'Dialog' } = {}) {
  const d = h('dialog.sheet', { 'aria-label': label });
  const grab = h('div.grab');
  d.append(grab, h('button.quiet.x', { 'aria-label': 'Close', onclick: () => d.close() }, icon('cross')), content);
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => setTimeout(() => d.remove(), 320)); // after it has slid away
  let from = null, at = 0;
  grab.addEventListener('pointerdown', (e) => { from = e.clientY; at = performance.now(); grab.setPointerCapture(e.pointerId); d.classList.add('held'); });
  grab.addEventListener('pointermove', (e) => { if (from !== null) d.style.translate = `0 ${Math.max(0, e.clientY - from)}px`; });
  const drop = (e) => {
    if (from === null) return;
    const far = e.clientY - from, quick = far / Math.max(1, performance.now() - at) > 0.5; from = null;
    d.getBoundingClientRect(); d.classList.remove('held'); d.style.translate = '';
    if (e.type === 'pointerup' && (far > 110 || (quick && far > 20))) d.close();
  };
  grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
  document.body.append(d);
  d.showModal();
  return d;
}

export class ApiError extends Error { constructor(m, status, field) { super(m); this.status = status; this.field = field; } }
export async function api(path, body) {
  let res;
  try {
    res = await fetch(`/api/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  } catch { throw new ApiError("Can't reach the server. Check your connection.", 0); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('auth/')) dispatchEvent(new Event('signed-out'));
    throw new ApiError(data.error || 'Something went wrong.', res.status, data.field);
  }
  return data;
}
/** Runs an async handler with its button disabled, and shows errors as a toast. */
export const busy = (fn) => async (e) => {
  const b = e.currentTarget; b.disabled = true;
  try { await fn(e); } catch (err) { toast(err.message, 'bad'); console.warn(err); } finally { b.disabled = false; }
};

export const num = (n) => n.toLocaleString('en-US').replaceAll(',', '\u202f');
export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0');
export const clockText = (ms) => {
  const s = Math.max(0, ms) / 1000;
  if (s < 10) return `0:0${(Math.floor(s * 10) / 10).toFixed(1)}`;
  const t = Math.floor(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
