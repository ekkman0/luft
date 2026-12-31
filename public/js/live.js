/** Connection for online games. Reconnects by itself; the server sends the running game again on each connect. */
const handlers = new Map();
let ws = null, wanted = false, delay = 500, timer;

export const live = {
  game: null, online: 0,
  on(type, fn) { if (!handlers.has(type)) handlers.set(type, new Set()); handlers.get(type).add(fn); return () => handlers.get(type).delete(fn); },
  get up() { return ws?.readyState === 1; },
  send(msg) { if (this.up) { ws.send(JSON.stringify(msg)); return true; } return false; },
  connect() {
    wanted = true;
    if (ws && ws.readyState < 2) return;
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live`);
    ws.onopen = () => { delay = 500; emit('up'); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.online != null) live.online = m.online;
      if (m.t === 'game') live.game = m;
      emit(m.t, m);
    };
    ws.onclose = () => { emit('down'); if (wanted) { clearTimeout(timer); timer = setTimeout(() => live.connect(), delay); delay = Math.min(8000, delay * 1.7); } };
  },
  close() { wanted = false; clearTimeout(timer); live.game = null; ws?.close(); ws = null; },
};
const emit = (type, m) => handlers.get(type)?.forEach((fn) => fn(m));
document.addEventListener('visibilitychange', () => { if (!document.hidden && wanted && !live.up) { delay = 500; live.connect(); } });
