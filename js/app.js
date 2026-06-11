/* ============================================================
   POLARIS — ルーター & シェル
   ============================================================ */
import { viewDashboard, viewDiagnose, viewActions, viewLog, viewTags, viewTrust, viewChange, viewCodex, toast } from './views.js';
import { exportJSON, importJSON, resetAll, initStore, fsaSupported, linkBackupFile, loadFromLinkedFile, unlinkBackupFile, backupInfo, fmtDate } from './store.js';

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
  const syncBtn = document.getElementById('syncBtn');
  const syncLoadBtn = document.getElementById('syncLoadBtn');
  const statusEl = document.getElementById('backupStatus');

  const refreshBackup = () => {
    const info = backupInfo();
    if (!info.supported) {
      statusEl.textContent = 'この端末は手動エクスポート/インポートでデータを管理します。書き出した .json をクラウド（OneDrive等）に置けば他端末へ移せます。';
    } else if (info.linked) {
      statusEl.innerHTML = `🔗 連携中: <b>${info.name}</b>（保存ごとに自動バックアップ${info.auto ? '' : '・要再連携'}）` +
        (info.lastBackup ? `<br>最終バックアップ: ${fmtDate(info.lastBackup.slice(0, 10))}` : '');
    } else {
      statusEl.textContent = '未連携。同期ファイルと連携すると、保存のたびに .json へ自動バックアップされます（クラウドフォルダに作れば擬似同期）。';
    }
  };

  document.getElementById('settingsBtn').addEventListener('click', () => { dlg.showModal(); refreshBackup(); });
  document.getElementById('settingsBtnM').addEventListener('click', () => refreshBackup());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  // FSA 連携（対応ブラウザのみ表示）
  if (fsaSupported()) {
    syncBtn.classList.remove('hidden');
    syncLoadBtn.classList.remove('hidden');
    syncBtn.addEventListener('click', async () => {
      const info = backupInfo();
      if (info.linked) {
        await unlinkBackupFile();
        toast('連携を解除しました');
      } else {
        const ok = await linkBackupFile();
        toast(ok ? '同期ファイルと連携しました ✦' : '連携をキャンセルしました');
      }
      refreshBackup();
    });
    syncLoadBtn.addEventListener('click', async () => {
      if (!confirm('同期ファイルから読み込み、現在のデータを置き換えます。よろしいですか？')) return;
      const ok = await loadFromLinkedFile();
      toast(ok ? '同期ファイルから復元しました' : '読み込みをキャンセルしました');
      if (ok) { dlg.close(); render(); }
    });
  }

  document.getElementById('expBtn').addEventListener('click', () => { exportJSON(); toast('JSONをエクスポートしました'); refreshBackup(); });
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

async function boot() {
  await initStore();
  buildNav();
  bindSettings();
  window.addEventListener('hashchange', render);
  render();
}
boot();
