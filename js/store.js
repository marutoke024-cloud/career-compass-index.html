/* ============================================================
   POLARIS — localStorage ストア
   ============================================================ */

const KEY = 'polaris:v1';

const DEFAULTS = {
  diagnoses: [],     // { date, checks: {1:[bool×4],2:[...],3:[...]}, level }
  actions: {},       // { a1: { status:'none'|'trying'|'habit', count:0, notes:[{date,text}] } }
  logs: [],          // { id, date, fact, emotion, theory, star:false }
  reviews: [],       // { date, text }  …ログの振り返り（類型化メモ）
  tags: [],          // { id, name, stage:'discover'|'select'|'grow', memo, created }
  promises: [],      // { id, text, to, due, kept:null|true|false, date }
  allies: [],        // { id, name, why }  …勝たせたい人
  change: { core: '', elements: {} }, // elements: { time:{now,note}, ... }
  settings: { name: '' },
};

let cache = null;

export function load() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? Object.assign(structuredClone(DEFAULTS), JSON.parse(raw)) : structuredClone(DEFAULTS);
  } catch {
    cache = structuredClone(DEFAULTS);
  }
  return cache;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* quota */ }
}

export function mutate(fn) {
  const s = load();
  fn(s);
  save();
  return s;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

/* 連続記録（streak）: 今日または昨日を起点に連続している日数 */
export function logStreak(logs) {
  const days = [...new Set(logs.map(l => l.date))].sort().reverse();
  if (!days.length) return 0;
  const oneDay = 864e5;
  const t = new Date(today());
  let cursor = t.getTime();
  if (days[0] !== today()) {
    if (new Date(days[0]).getTime() === cursor - oneDay) cursor -= oneDay;
    else return 0;
  }
  let streak = 0;
  for (const d of days) {
    if (new Date(d).getTime() === cursor) { streak++; cursor -= oneDay; }
    else break;
  }
  return streak;
}

export function exportJSON() {
  const blob = new Blob([JSON.stringify(load(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `polaris-backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function importJSON(file, done) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      cache = Object.assign(structuredClone(DEFAULTS), data);
      save();
      done(true);
    } catch { done(false); }
  };
  r.readAsText(file);
}

export function resetAll() {
  cache = structuredClone(DEFAULTS);
  save();
}
