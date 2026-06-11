/* ============================================================
   POLARIS — ルーター & シェル
   ============================================================ */
import { viewDashboard, viewDiagnose, viewActions, viewLog, viewTags, viewTrust, viewChange, viewCodex, toast } from './views.js';
import { exportJSON, importJSON, resetAll } from './store.js';

const ROUTES = {
  '/':         { fn: viewDashboard, name: 'ホーム',     icon: '✦' },
  '/diagnose': { fn: viewDiagnose,  name: '診断',       icon: '◎' },
  '/actions':  { fn: viewActions,   name: 'アクション', icon: '▶' },
  '/log':      { fn: viewLog,       name: '3行ログ',    icon: '✎' },
  '/tags':     { fn: viewTags,      name: 'タグ',       icon: '◆' },
  '/trust':    { fn: viewTrust,     name: '信頼',       icon: '♥' },
  '/change':   { fn: viewChange,    name: '変化',       icon: '⟳' },
  '/codex':    { fn: viewCodex,     name: '図鑑',       icon: '❖' },
};

function currentPath() {
  const h = location.hash.replace(/^#/, '') || '/';
  return ROUTES[h] ? h : '/';
}

function render() {
  const path = currentPath();
  document.querySelectorAll('[data-route]').forEach(a =>
    a.classList.toggle('is-active', a.dataset.route === path));
  // ビューごと差し替えて古いイベントリスナーを破棄
  const old = document.getElementById('view');
  const fresh = old.cloneNode(false);
  old.parentNode.replaceChild(fresh, old);
  ROUTES[path].fn(fresh);
  window.scrollTo({ top: 0 });
  document.getElementById('app').dataset.page = path.slice(1) || 'home';
}

/* ナビ生成（サイドバー & モバイル下部タブ） */
function buildNav() {
  const items = Object.entries(ROUTES).map(([path, r]) =>
    `<a href="#${path}" data-route="${path}"><i>${r.icon}</i><span>${r.name}</span></a>`).join('');
  document.getElementById('sideNav').innerHTML = items;
  document.getElementById('tabBar').innerHTML = items;
}

/* 設定ダイアログ */
function bindSettings() {
  const dlg = document.getElementById('settingsDlg');
  document.getElementById('settingsBtn').addEventListener('click', () => dlg.showModal());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  document.getElementById('expBtn').addEventListener('click', () => { exportJSON(); toast('JSONをエクスポートしました'); });
  document.getElementById('impInput').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    importJSON(f, ok => {
      toast(ok ? 'インポートしました' : '読み込みに失敗しました');
      if (ok) { dlg.close(); render(); }
    });
    e.target.value = '';
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (!confirm('すべてのデータを削除します。よろしいですか？（エクスポートしてからの実行をおすすめします）')) return;
    resetAll();
    dlg.close();
    render();
    toast('初期化しました');
  });
}

window.addEventListener('hashchange', render);
buildNav();
bindSettings();
render();
