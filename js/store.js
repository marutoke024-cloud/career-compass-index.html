/* ============================================================
   POLARIS — ストア
   データ本体は IndexedDB に「Blob形式」で保存（localStorage 廃止）。
   対応ブラウザでは .json 同期ファイルと連携し、保存ごとに自動バックアップ。
   非対応端末（スマホ等）は手動エクスポート/インポートで安全運用。
   ============================================================ */

const DB_NAME = 'polaris-db';
const STORE = 'state';
const STATE_KEY = 'main';
const HANDLE_KEY = 'backupFileHandle';
const LS_LEGACY = 'polaris:v1'; // 旧 localStorage からの移行用

const DEFAULTS = {
  diagnoses: [],
  actions: {},
  logs: [],
  reviews: [],
  tags: [],
  promises: [],
  allies: [],
  change: { core: '', elements: {} },
  settings: { name: '', lastBackup: null },
};

let cache = null;
let db = null;
let fileHandle = null;     // FSA: 連携中の .json ファイル
let autoBackupOn = false;  // 連携＆権限ありで true

/* ---------- IndexedDB ヘルパ ---------- */
function openDB() {
  // まず現行バージョンで開き、'state' ストアが無ければバージョンを上げて自己修復する
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME);
    req.onsuccess = () => {
      const d = req.result;
      if (d.objectStoreNames.contains(STORE)) { resolve(d); return; }
      const nextV = d.version + 1;
      d.close();
      const up = indexedDB.open(DB_NAME, nextV);
      up.onupgradeneeded = () => {
        if (!up.result.objectStoreNames.contains(STORE)) up.result.createObjectStore(STORE);
      };
      up.onsuccess = () => resolve(up.result);
      up.onerror = () => reject(up.error);
    };
    req.onerror = () => reject(req.error);
  });
}
function idb(method, ...args) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, method === 'get' ? 'readonly' : 'readwrite');
    const req = tx.objectStore(STORE)[method](...args);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const idbGet = (key) => idb('get', key);
const idbPut = (val, key) => idb('put', val, key);

const jsonBlob = (data) => new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });

/* ---------- 初期化（最初の render 前に await する） ---------- */
export async function initStore() {
  try {
    db = await openDB();
  } catch {
    cache = structuredClone(DEFAULTS);
    return cache;
  }

  let data = null;
  try {
    let raw = await idbGet(STATE_KEY);
    if (raw instanceof Blob) raw = JSON.parse(await raw.text());
    else if (typeof raw === 'string') raw = JSON.parse(raw);
    data = raw || null;
  } catch { data = null; }

  // 旧 localStorage からの移行（IndexedDB が空のときだけ）
  if (!data) {
    try {
      const ls = localStorage.getItem(LS_LEGACY);
      if (ls) {
        data = JSON.parse(ls);
        await idbPut(jsonBlob(data), STATE_KEY);
        localStorage.removeItem(LS_LEGACY);
      }
    } catch { /* ignore */ }
  }

  cache = data ? Object.assign(structuredClone(DEFAULTS), data) : structuredClone(DEFAULTS);
  if (!cache.settings) cache.settings = { name: '', lastBackup: null };

  // 連携ファイルの復元（ハンドルは IndexedDB に保存できる）
  try {
    fileHandle = (await idbGet(HANDLE_KEY)) || null;
    if (fileHandle) autoBackupOn = await hasPermission(fileHandle);
  } catch { fileHandle = null; }

  return cache;
}

export function load() {
  return cache || (cache = structuredClone(DEFAULTS));
}

export function save() {
  if (db) idbPut(jsonBlob(cache), STATE_KEY).catch(() => {});
  if (autoBackupOn && fileHandle) writeToFile().catch(() => {});
}

export function mutate(fn) {
  const s = load();
  fn(s);
  save();
  return s;
}

/* ---------- File System Access（自動Blobバックアップ・擬似同期） ---------- */
export const fsaSupported = () =>
  typeof window !== 'undefined' && 'showSaveFilePicker' in window;

async function hasPermission(handle, request = false) {
  if (!handle || !handle.queryPermission) return false;
  const opts = { mode: 'readwrite' };
  if ((await handle.queryPermission(opts)) === 'granted') return true;
  if (request && (await handle.requestPermission(opts)) === 'granted') return true;
  return false;
}

async function writeToFile() {
  const w = await fileHandle.createWritable();
  await w.write(jsonBlob(cache));
  await w.close();
  cache.settings.lastBackup = new Date().toISOString();
  if (db) idbPut(jsonBlob(cache), STATE_KEY).catch(() => {});
}

// 同期ファイルを新規作成 or 既存を選んで連携（保存ごとに自動書き出し）
export async function linkBackupFile() {
  if (!fsaSupported()) return false;
  try {
    fileHandle = await window.showSaveFilePicker({
      suggestedName: 'polaris-data.json',
      types: [{ description: 'POLARIS データ', accept: { 'application/json': ['.json'] } }],
    });
    if (!(await hasPermission(fileHandle, true))) { fileHandle = null; return false; }
    await idbPut(fileHandle, HANDLE_KEY);
    autoBackupOn = true;
    await writeToFile();
    return true;
  } catch {
    return false; // ユーザーがキャンセル
  }
}

// 連携ファイルから読み込んで丸ごと復元（FSA）
export async function loadFromLinkedFile() {
  if (!fsaSupported()) return false;
  try {
    const [h] = await window.showOpenFilePicker({
      types: [{ description: 'POLARIS データ', accept: { 'application/json': ['.json'] } }],
    });
    const file = await h.getFile();
    const data = JSON.parse(await file.text());
    cache = Object.assign(structuredClone(DEFAULTS), data);
    fileHandle = h;
    autoBackupOn = await hasPermission(h, true);
    await idbPut(fileHandle, HANDLE_KEY);
    save();
    return true;
  } catch {
    return false;
  }
}

export async function unlinkBackupFile() {
  fileHandle = null;
  autoBackupOn = false;
  try { await idbPut(null, HANDLE_KEY); } catch { /* ignore */ }
}

export function backupInfo() {
  return {
    supported: fsaSupported(),
    linked: !!fileHandle,
    auto: autoBackupOn,
    name: fileHandle?.name || '',
    lastBackup: cache?.settings?.lastBackup || null,
  };
}

/* ---------- 手動 JSON（全端末・スマホのフォールバック） ---------- */
export function exportJSON() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(jsonBlob(load()));
  a.download = `polaris-backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  mutate(s => { s.settings.lastBackup = new Date().toISOString(); });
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

/* ---------- 共通ユーティリティ ---------- */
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
