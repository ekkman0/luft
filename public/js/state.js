import { Engine } from './engine.js';
import { sound } from './sound.js';
import { api, toast } from './ui.js';

export const state = { user: null, google: false, pending: null, puzzle: null };

export async function refreshUser() {
  const r = await api('me');
  Object.assign(state, r);
  applyPrefs();
  return state.user;
}
/* Dark unless you choose otherwise. The choice is also kept on the device, so the app opens in the right colours. */
const KEEP = 'luft:theme';
const kept = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
function setTheme(theme) {
  const d = document.documentElement.dataset;
  if (theme === 'auto') delete d.theme; else d.theme = theme;
  const light = theme === 'light' || (theme === 'auto' && !matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').content = light ? '#ffffff' : '#0e1116';
}
setTheme(kept() || 'dark');
export function applyPrefs() {
  const p = state.user?.prefs || {}, d = document.documentElement.dataset;
  d.board = p.board || 'slate';
  d.pieces = p.pieces || 'luft';
  const theme = p.theme || (!state.user && kept()) || 'dark';
  setTheme(theme);
  if (state.user) try { localStorage.setItem(KEEP, theme); } catch { /* private mode */ }
  sound.on = p.sound !== false;
}
export async function savePrefs(change) {
  Object.assign(state.user.prefs, change);
  applyPrefs();
  try { await api('prefs', change); } catch (e) { toast(e.message, 'bad'); }
}

/* One engine is shared by bots, coach and review. It loads the first time it's needed. */
let engine = null;
export const getEngine = () => (engine ||= Engine.browser());

/* Unfinished bot and coach games survive closing the app. */
const key = (kind) => `luft:${state.user?.id}:${kind}`;
export const saved = {
  get: (kind) => { try { return JSON.parse(localStorage.getItem(key(kind))); } catch { return null; } },
  set: (kind, v) => { try { v ? localStorage.setItem(key(kind), JSON.stringify(v)) : localStorage.removeItem(key(kind)); } catch { /* private mode */ } },
};
export const go = (path) => { location.hash = `#/${path}`; };
