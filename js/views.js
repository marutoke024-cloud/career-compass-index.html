/* ============================================================
   POLARIS — 各ビューのレンダリング
   ============================================================ */
import { LADDER, DIAGNOSIS, ACTIONS, LOG_PROMPTS, CHANGE_ELEMENTS, METHODS, CH_NAMES } from './data.js';
import { load, mutate, uid, today, fmtDate, logStreak } from './store.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const toast = (msg) => {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.remove('show'), 2400);
};

const STATUS = { none: '未着手', trying: '実践中', habit: '習慣化' };
const NEXT_STATUS = { none: 'trying', trying: 'habit', habit: 'none' };

function latestDiagnosis() {
  const s = load();
  return s.diagnoses.length ? s.diagnoses[s.diagnoses.length - 1] : null;
}

function animateIn(root) {
  if (!window.gsap) return;
  const els = root.querySelectorAll('[data-anim]');
  if (!els.length) return;
  gsap.fromTo(els, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .06, ease: 'power3.out', clearProps: 'transform' });
}

/* ================= ダッシュボード ================= */
export function viewDashboard(el) {
  const s = load();
  const diag = latestDiagnosis();
  const level = diag ? diag.level : 0;
  const streak = logStreak(s.logs);
  const acts = ACTIONS.map(a => s.actions[a.id]?.status || 'none');
  const trying = acts.filter(x => x === 'trying').length;
  const habit = acts.filter(x => x === 'habit').length;
  const kept = s.promises.filter(p => p.kept === true).length;
  const grown = s.tags.filter(t => t.stage === 'grow').length;
  const todayLogged = s.logs.some(l => l.date === today());

  const ladderSteps = LADDER.map((L, i) => {
    const active = level === L.id;
    const passed = level > L.id;
    return `<a class="lstep ${active ? 'is-active' : ''} ${passed ? 'is-passed' : ''}" href="#/codex" style="--i:${i}" data-anim>
      <span class="lstep-no">${L.id}</span>
      <span class="lstep-body"><b>${L.name}</b><small>${L.en} · ${L.ch}</small></span>
      ${active ? '<span class="lstep-you">現在地</span>' : ''}
    </a>`;
  }).join('');

  el.innerHTML = `
  <section class="hero" data-anim>
    ${starfieldSVG()}
    <div class="hero-inner">
      <p class="hero-kicker">CAREER LADDER SYSTEM</p>
      <h1 class="hero-title">焦りを、<em>行動指針</em>に変える。</h1>
      <p class="hero-sub">ラダーのどの段に今の自分がいるかを把握するだけで、「焦り」は「行動指針」に変わります。</p>
      <div class="hero-cta">
        <a href="#/diagnose" class="btn btn-primary">現在地を診断する</a>
        <a href="#/log" class="btn btn-ghost">${todayLogged ? '今日のログを見る' : '今日の3行ログを書く'}</a>
      </div>
    </div>
  </section>

  <section class="grid-stats">
    <div class="stat" data-anim><b data-count="${level || '–'}">${level || '–'}</b><span>現在のレベル</span></div>
    <div class="stat" data-anim><b data-count="${streak}">${streak}</b><span>ログ連続日数</span></div>
    <div class="stat" data-anim><b data-count="${trying + habit}">${trying + habit}</b><span>実践中アクション</span></div>
    <div class="stat" data-anim><b data-count="${kept}">${kept}</b><span>守った約束</span></div>
  </section>

  <section class="panel" data-anim>
    <div class="panel-head">
      <h2>キャリアラダー <small>仕事を好きになる技術・全体図</small></h2>
      ${diag ? `<span class="muted">最終診断: ${fmtDate(diag.date)}</span>` : '<span class="muted">未診断</span>'}
    </div>
    <div class="ladder">${ladderSteps}</div>
    <div class="ladder-axis"><span>← 自己成長思考</span><span>BS思考 →</span></div>
  </section>

  <section class="grid-2">
    <div class="panel" data-anim>
      <div class="panel-head"><h2>今日のフォーカス</h2></div>
      ${renderFocus(s, level)}
    </div>
    <div class="panel" data-anim>
      <div class="panel-head"><h2>資産サマリー <small>BS思考</small></h2></div>
      <ul class="bs-list">
        <li><i>◆</i><div><b>タグ（独自の強み）</b><span>${s.tags.length}個 登録 / ${grown}個 育成中</span></div><a href="#/tags">→</a></li>
        <li><i>✦</i><div><b>信頼のスタンプ</b><span>${kept}個（言行一致 × 時間）</span></div><a href="#/trust">→</a></li>
        <li><i>◉</i><div><b>勝たせたい人</b><span>${s.allies.length}人</span></div><a href="#/trust">→</a></li>
        <li><i>✚</i><div><b>変化のコア</b><span>${s.change.core ? esc(s.change.core) : '未設定 —「絶対に守る1つ」を決めよう'}</span></div><a href="#/change">→</a></li>
      </ul>
    </div>
  </section>`;

  animateIn(el);
}

function renderFocus(s, level) {
  const chs = level ? DIAGNOSIS.find(d => d.level === (level <= 2 ? 1 : level <= 4 ? 2 : 3)).chapters : [1, 2];
  const cands = ACTIONS.filter(a => chs.includes(a.ch) && (s.actions[a.id]?.status || 'none') !== 'habit');
  const pick = cands.length ? cands[new Date().getDate() % cands.length] : ACTIONS[0];
  const st = s.actions[pick.id]?.status || 'none';
  return `
    <article class="focus-card">
      <p class="focus-ch">${CH_NAMES[pick.ch]}</p>
      <h3>${esc(pick.title)}</h3>
      <p class="muted">${esc(pick.desc)}</p>
      <div class="focus-foot">
        <span class="chip chip-${st}">${STATUS[st]}</span>
        <a class="btn btn-small" href="#/actions">アクション一覧へ</a>
      </div>
    </article>`;
}

/* スターフィールド（静的SVG — canvas はプレビュー環境と相性が悪いため不使用） */
function starfieldSVG() {
  let dots = '';
  for (let i = 0; i < 90; i++) {
    const x = (Math.random() * 100).toFixed(2);
    const y = (Math.random() * 100).toFixed(2);
    const r = (Math.random() * .28 + .08).toFixed(2);
    const o = (.15 + Math.random() * .7).toFixed(2);
    dots += `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`;
  }
  return `<svg class="stars" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
    <g fill="#cdd8ff">${dots}</g>
    <g stroke="#ffd166" stroke-width=".18" opacity=".5">
      <line x1="78" y1="22" x2="86" y2="22"/><line x1="82" y1="18" x2="82" y2="26"/>
    </g>
    <circle cx="82" cy="22" r=".7" fill="#ffd166" class="polaris-star"/>
  </svg>`;
}

/* ================= 自己診断 ================= */
export function viewDiagnose(el) {
  const s = load();
  const history = [...s.diagnoses].reverse();

  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">SELF DIAGNOSIS</p>
    <h1>キャリアラダー自己診断</h1>
    <p class="muted">各段階のチェックに正直に答えて、現在地を把握しましょう。現在地が分かれば、最適な地図（読むべき章とアクション）が手に入ります。</p>
  </header>
  <form id="diagForm">
    ${DIAGNOSIS.map(d => `
      <section class="panel diag-block" data-anim>
        <div class="panel-head"><h2><span class="lv-badge">LV${d.level}</span> ${esc(d.title)}</h2></div>
        ${d.items.map((it, i) => `
          <label class="check">
            <input type="checkbox" name="d${d.level}" data-level="${d.level}" data-i="${i}">
            <span class="check-box" aria-hidden="true"></span>
            <span>${esc(it)}</span>
          </label>`).join('')}
      </section>`).join('')}
    <div class="diag-submit" data-anim>
      <button type="submit" class="btn btn-primary btn-lg">診断結果を見る</button>
    </div>
  </form>
  <div id="diagResult"></div>
  ${history.length ? `
  <section class="panel" data-anim>
    <div class="panel-head"><h2>診断履歴</h2></div>
    <ul class="hist">
      ${history.map(h => `<li><span class="lv-badge">LV${h.level}</span> <b>${LADDER[h.level - 1]?.name || ''}</b><time>${fmtDate(h.date)}</time></li>`).join('')}
    </ul>
  </section>` : ''}`;

  el.querySelector('#diagForm').addEventListener('submit', e => {
    e.preventDefault();
    const checks = { 1: [], 2: [], 3: [] };
    el.querySelectorAll('input[type=checkbox]').forEach(c => { checks[c.dataset.level][c.dataset.i] = c.checked; });
    const counts = [1, 2, 3].map(l => checks[l].filter(Boolean).length);
    if (counts.every(c => c === 0)) { toast('1つもチェックがありません。正直に答えてみてください'); return; }
    // 最も多くチェックされた段階（同数なら下位）を現在地に
    let zone = counts.indexOf(Math.max(...counts)) + 1;
    const level = zone === 1 ? (counts[0] >= 3 ? 1 : 2) : zone === 2 ? 3 : 5;
    mutate(st => st.diagnoses.push({ date: today(), checks, level, counts }));
    const d = DIAGNOSIS[zone - 1];
    const res = el.querySelector('#diagResult');
    res.innerHTML = `
      <section class="panel result-panel">
        <p class="page-kicker">RESULT</p>
        <h2>あなたの現在地：<em>レベル${level}「${LADDER[level - 1].name}」</em> 付近</h2>
        <div class="result-bars">
          ${counts.map((c, i) => `<div class="rbar"><span>LV${i + 1}帯</span><div class="rbar-track"><i style="width:${c / 4 * 100}%"></i></div><b>${c}/4</b></div>`).join('')}
        </div>
        <p class="verdict">${esc(d.verdict)}</p>
        <div class="hero-cta">
          <a class="btn btn-primary" href="#/actions">推奨アクションへ進む</a>
          <a class="btn btn-ghost" href="#/">ダッシュボードへ</a>
        </div>
      </section>`;
    res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (window.gsap) gsap.fromTo(res.firstElementChild, { scale: .96, opacity: 0 }, { scale: 1, opacity: 1, duration: .6, ease: 'power3.out' });
    toast('診断結果を保存しました');
  });
  animateIn(el);
}

/* ================= アクション ================= */
export function viewActions(el) {
  const s = load();
  const diag = latestDiagnosis();
  const recommended = diag ? DIAGNOSIS.find(d => d.level === (diag.level <= 2 ? 1 : diag.level <= 4 ? 2 : 3)).chapters : [];

  const groups = [1, 2, 3, 4, 5, 6].map(ch => {
    const list = ACTIONS.filter(a => a.ch === ch).map(a => {
      const st = s.actions[a.id] || { status: 'none', count: 0, notes: [] };
      return `
      <article class="action ${st.status !== 'none' ? 'is-' + st.status : ''}" data-anim data-id="${a.id}">
        <header class="action-head">
          <button class="chip chip-${st.status} js-status" title="タップで状態を切替">${STATUS[st.status]}</button>
          <h3>${esc(a.title)}</h3>
        </header>
        <p class="action-desc">${esc(a.desc)}</p>
        <p class="action-hint">✦ ${esc(a.hint)}</p>
        <footer class="action-foot">
          <button class="btn btn-small js-done">実践した <b class="cnt">${st.count || 0}</b></button>
          <button class="btn btn-small btn-ghost js-note">メモ ${st.notes?.length ? `(${st.notes.length})` : ''}</button>
        </footer>
        <div class="action-notes ${st.notes?.length ? '' : 'hidden'}">
          ${(st.notes || []).map(n => `<p><time>${fmtDate(n.date)}</time> ${esc(n.text)}</p>`).join('')}
        </div>
      </article>`;
    }).join('');
    return `
    <section class="panel ch-group ${recommended.includes(ch) ? 'is-reco' : ''}" id="ch${ch}">
      <div class="panel-head">
        <h2>${CH_NAMES[ch]} ${recommended.includes(ch) ? '<span class="reco-badge">おすすめ</span>' : ''}</h2>
        <span class="muted">${LADDER[ch - 1].desc}</span>
      </div>
      <div class="action-grid">${list}</div>
    </section>`;
  }).join('');

  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">18 ACTIONS</p>
    <h1>明日からできるアクション</h1>
    <p class="muted">各章の「明日からできる3つのアクション」全18個。状態チップをタップして 未着手 → 実践中 → 習慣化 を切り替え、実践するたびにカウントを刻みましょう。</p>
  </header>
  ${groups}`;

  el.onclick = e => {
    const card = e.target.closest('.action');
    if (!card) return;
    const id = card.dataset.id;
    if (e.target.closest('.js-status')) {
      mutate(st => {
        const a = st.actions[id] || (st.actions[id] = { status: 'none', count: 0, notes: [] });
        a.status = NEXT_STATUS[a.status || 'none'];
      });
      viewActions(el);
    } else if (e.target.closest('.js-done')) {
      mutate(st => {
        const a = st.actions[id] || (st.actions[id] = { status: 'none', count: 0, notes: [] });
        a.count = (a.count || 0) + 1;
        if (a.status === 'none') a.status = 'trying';
      });
      const cnt = card.querySelector('.cnt');
      cnt.textContent = +cnt.textContent + 1;
      const chipEl = card.querySelector('.js-status');
      if (chipEl.classList.contains('chip-none')) { chipEl.className = 'chip chip-trying js-status'; chipEl.textContent = STATUS.trying; card.classList.add('is-trying'); }
      if (window.gsap) gsap.fromTo(cnt, { scale: 1.8 }, { scale: 1, duration: .5, ease: 'back.out(3)' });
      toast('ナイス実践！ +1');
    } else if (e.target.closest('.js-note')) {
      const text = prompt('実践メモ（気づき・結果など）');
      if (!text) return;
      mutate(st => {
        const a = st.actions[id] || (st.actions[id] = { status: 'none', count: 0, notes: [] });
        (a.notes || (a.notes = [])).push({ date: today(), text });
      });
      viewActions(el);
      toast('メモを保存しました');
    }
  };
  animateIn(el);
}

/* ================= 3行ログ ================= */
export function viewLog(el) {
  const s = load();
  const streak = logStreak(s.logs);
  const logs = [...s.logs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const count = s.logs.length;
  const goal = 90;
  const pct = Math.min(100, Math.round(count / goal * 100));
  const todayDone = s.logs.some(l => l.date === today());

  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">3-LINE LOG</p>
    <h1>3行ログ <small>1日3分の北極星発見装置</small></h1>
    <p class="muted">記憶は美化される。だから記録する。3カ月後に貯まったログが、あなたの北極星（何にエネルギーが湧き、何で消耗するか）を教えてくれます。</p>
  </header>

  <section class="grid-2">
    <section class="panel" data-anim>
      <div class="panel-head"><h2>${todayDone ? '今日の追記' : '今日のログ'} <small>${fmtDate(today())}</small></h2></div>
      <form id="logForm" class="log-form">
        ${LOG_PROMPTS.map((p, i) => `
          <label class="field">
            <span class="field-label"><i>${i + 1}</i> ${p.label}<small>${esc(p.q)}</small></span>
            <textarea name="${p.key}" rows="2" placeholder="${esc(p.ph)}"></textarea>
          </label>`).join('')}
        <button class="btn btn-primary" type="submit">記録する</button>
      </form>
    </section>

    <section class="panel" data-anim>
      <div class="panel-head"><h2>北極星メーター</h2></div>
      <div class="meter-wrap">
        <div class="meter-num"><b>${count}</b><span>/ ${goal}日分</span></div>
        <div class="meter"><i style="width:${pct}%"></i></div>
        <p class="muted">${count >= goal
          ? '3カ月分のデータが揃いました。振り返って「型」を見つけましょう。'
          : `連続 ${streak} 日。3カ月（90日）分貯まると、自分の取扱説明書が見えてきます。`}</p>
        <button class="btn btn-ghost btn-small" id="addReview">振り返りメモ（類型化）を書く</button>
        ${s.reviews.length ? `<div class="reviews">${[...s.reviews].reverse().map(r => `<p><time>${fmtDate(r.date)}</time> ${esc(r.text)}</p>`).join('')}</div>` : ''}
      </div>
    </section>
  </section>

  <section class="panel" data-anim>
    <div class="panel-head"><h2>ログ一覧 <small>${count}件</small></h2></div>
    ${logs.length ? `<div class="log-list">
      ${logs.map(l => `
        <article class="log-item" data-id="${l.id}">
          <header><time>${fmtDate(l.date)}</time>
            <span>
              <button class="icon-btn js-star ${l.star ? 'is-on' : ''}" title="北極星マーク">★</button>
              <button class="icon-btn js-del" title="削除">✕</button>
            </span>
          </header>
          <p><b>事実</b>${esc(l.fact)}</p>
          <p><b>感情</b>${esc(l.emotion)}</p>
          <p><b>仮説</b>${esc(l.theory)}</p>
        </article>`).join('')}
    </div>` : '<p class="empty">まだログがありません。今日の1件目を書いてみましょう。最初は「1行目だけ」でもOK。</p>'}
  </section>`;

  el.querySelector('#logForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const fact = f.get('fact').trim(), emotion = f.get('emotion').trim(), theory = f.get('theory').trim();
    if (!fact && !emotion && !theory) { toast('どれか1行だけでも書いてみましょう'); return; }
    mutate(st => st.logs.push({ id: uid(), date: today(), fact, emotion, theory, star: false }));
    toast('ログを記録しました ✦');
    viewLog(el);
  });
  el.querySelector('#addReview').addEventListener('click', () => {
    const text = prompt('振り返りメモ：ログを見返して気づいた「自分の型」は？');
    if (!text) return;
    mutate(st => st.reviews.push({ date: today(), text }));
    viewLog(el);
    toast('振り返りを保存しました');
  });
  el.onclick = e => {
    const item = e.target.closest('.log-item');
    if (!item) return;
    const id = item.dataset.id;
    if (e.target.closest('.js-del')) {
      if (!confirm('このログを削除しますか？')) return;
      mutate(st => { st.logs = st.logs.filter(l => l.id !== id); });
      viewLog(el);
    } else if (e.target.closest('.js-star')) {
      mutate(st => { const l = st.logs.find(l => l.id === id); if (l) l.star = !l.star; });
      e.target.classList.toggle('is-on');
    }
  };
  animateIn(el);
}

/* ================= タグ管理 ================= */
const TAG_STAGES = { discover: '発見', select: '選定', grow: '育成' };
export function viewTags(el) {
  const s = load();
  const combo = s.tags.filter(t => t.stage !== 'discover').length;
  const rarity = combo > 0 ? Math.pow(10, Math.min(combo, 4)) : 0;

  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">TAG STRATEGY</p>
    <h1>タグ管理 <small>独自の強みを 発見 → 選定 → 育成</small></h1>
    <p class="muted">部署内で「10人に1人ができること」を見つけて掛け合わせる。10人に1人 × 10人に1人 ＝ 100人に1人の特注品。</p>
  </header>

  <section class="grid-2">
    <section class="panel" data-anim>
      <div class="panel-head"><h2>タグを追加</h2></div>
      <form id="tagForm" class="log-form">
        <label class="field"><span class="field-label">タグ名<small>例）部内の誰よりもExcelマクロが書ける／障害対応の手順を全部知っている</small></span>
          <input name="name" required placeholder="例）夜間オペの全手順に詳しい"></label>
        <label class="field"><span class="field-label">ステージ</span>
          <select name="stage">
            <option value="discover">発見（部署の弱点マップから見つけた）</option>
            <option value="select">選定（10時間の集中投資で先行者優位を取る）</option>
            <option value="grow">育成（「相談の引力」で相談が集まる状態へ）</option>
          </select></label>
        <label class="field"><span class="field-label">メモ（任意）</span>
          <input name="memo" placeholder="例）まず手順書を自分用に整備して詳しくなる"></label>
        <button class="btn btn-primary" type="submit">追加する</button>
      </form>
    </section>

    <section class="panel rarity-panel" data-anim>
      <div class="panel-head"><h2>希少性メーター</h2></div>
      <div class="rarity">
        <b class="rarity-num">${rarity ? rarity.toLocaleString() : '—'}</b>
        <span class="rarity-cap">${rarity ? `人に1人の人材` : '選定以上のタグを増やすと計算されます'}</span>
        <p class="muted">選定・育成ステージのタグ ${combo} 個の掛け合わせ。タグが1つ増えるごとに希少性は10倍になります。</p>
      </div>
    </section>
  </section>

  <section class="panel" data-anim>
    <div class="panel-head"><h2>マイタグ <small>${s.tags.length}個</small></h2></div>
    ${s.tags.length ? `<div class="tag-board">
      ${['discover', 'select', 'grow'].map(stage => `
        <div class="tag-col">
          <h3 class="tag-col-head st-${stage}">${TAG_STAGES[stage]}<small>${s.tags.filter(t => t.stage === stage).length}</small></h3>
          ${s.tags.filter(t => t.stage === stage).map(t => `
            <article class="tag-card" data-id="${t.id}">
              <b>${esc(t.name)}</b>
              ${t.memo ? `<p>${esc(t.memo)}</p>` : ''}
              <footer>
                ${stage !== 'grow' ? `<button class="btn btn-small js-up">▲ ${stage === 'discover' ? '選定へ' : '育成へ'}</button>` : '<span class="chip chip-habit">相談の引力 発動中</span>'}
                <button class="icon-btn js-del">✕</button>
              </footer>
            </article>`).join('') || '<p class="empty small">なし</p>'}
        </div>`).join('')}
    </div>` : '<p class="empty">まずは「部署の弱点マップ」——みんなが困っているのに誰も拾わない領域——からタグの種を1つ見つけてみましょう。</p>'}
  </section>`;

  el.querySelector('#tagForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    mutate(st => st.tags.push({ id: uid(), name: f.get('name').trim(), stage: f.get('stage'), memo: f.get('memo').trim(), created: today() }));
    toast('タグを追加しました');
    viewTags(el);
  });
  el.onclick = e => {
    const card = e.target.closest('.tag-card');
    if (!card) return;
    const id = card.dataset.id;
    if (e.target.closest('.js-up')) {
      mutate(st => { const t = st.tags.find(t => t.id === id); if (t) t.stage = t.stage === 'discover' ? 'select' : 'grow'; });
      viewTags(el);
      toast('ステージを進めました ✦');
    } else if (e.target.closest('.js-del')) {
      if (!confirm('このタグを削除しますか？\n（次の段階へ進むために独占したタグを意図的に手放すのも勇気です）')) return;
      mutate(st => { st.tags = st.tags.filter(t => t.id !== id); });
      viewTags(el);
    }
  };
  animateIn(el);
}

/* ================= 信頼のスタンプカード ================= */
export function viewTrust(el) {
  const s = load();
  const kept = s.promises.filter(p => p.kept === true);
  const open = s.promises.filter(p => p.kept === null);
  const broken = s.promises.filter(p => p.kept === false);

  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">TRUST = INTEGRITY × TIME</p>
    <h1>信頼のスタンプカード</h1>
    <p class="muted">「やります」と言った小さな約束を必ず守り抜く。派手な成果の前に、凡事の徹底。信頼は「言行一致 × 時間」でしか作れません。</p>
  </header>

  <section class="grid-2">
    <section class="panel" data-anim>
      <div class="panel-head"><h2>約束を登録</h2></div>
      <form id="pForm" class="log-form">
        <label class="field"><span class="field-label">約束の内容<small>小さな約束ほど価値がある</small></span>
          <input name="text" required placeholder="例）明日の朝までに議事録を共有する"></label>
        <div class="field-row">
          <label class="field"><span class="field-label">誰に</span><input name="to" placeholder="例）佐藤さん"></label>
          <label class="field"><span class="field-label">期限</span><input name="due" type="date" value="${today()}"></label>
        </div>
        <button class="btn btn-primary" type="submit">約束する</button>
      </form>
      ${open.length ? `<div class="promise-list">
        <h3 class="sub-head">進行中の約束 <small>${open.length}</small></h3>
        ${open.map(p => `
          <article class="promise" data-id="${p.id}">
            <div><b>${esc(p.text)}</b><small>${p.to ? esc(p.to) + ' / ' : ''}期限 ${fmtDate(p.due)}</small></div>
            <span>
              <button class="btn btn-small js-keep">守った ✦</button>
              <button class="icon-btn js-break" title="守れなかった">✕</button>
            </span>
          </article>`).join('')}
      </div>` : ''}
    </section>

    <section class="panel" data-anim>
      <div class="panel-head"><h2>スタンプカード <small>${kept.length}個</small></h2></div>
      <div class="stamps">
        ${Array.from({ length: Math.max(20, Math.ceil((kept.length + 1) / 10) * 10) }, (_, i) =>
          `<span class="stamp ${i < kept.length ? 'is-on' : ''}">${i < kept.length ? '✦' : ''}</span>`).join('')}
      </div>
      <p class="muted">${kept.length ? `言行一致 ${kept.length}回。信頼曲線は時間とともに加速度的に伸びます。` : 'まだスタンプがありません。小さな約束を1つ守るところから。'}
      ${broken.length ? `（守れなかった約束 ${broken.length}件も、正直に記録できているのが誠実さです）` : ''}</p>
    </section>
  </section>

  <section class="panel" data-anim>
    <div class="panel-head"><h2>勝たせたい人 <small>北極星の仲間</small></h2></div>
    <p class="muted">「この人のために一肌脱ぎたい」「この人と一緒に仕事がしたい」と心から思える人を、社内外で見つけましょう。</p>
    <form id="aForm" class="inline-form">
      <input name="name" required placeholder="名前">
      <input name="why" placeholder="なぜ勝たせたい？">
      <button class="btn btn-small" type="submit">追加</button>
    </form>
    ${s.allies.length ? `<ul class="ally-list">
      ${s.allies.map(a => `<li data-id="${a.id}"><i>◉</i><div><b>${esc(a.name)}</b>${a.why ? `<span>${esc(a.why)}</span>` : ''}</div><button class="icon-btn js-del">✕</button></li>`).join('')}
    </ul>` : ''}
  </section>`;

  el.querySelector('#pForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    mutate(st => st.promises.push({ id: uid(), text: f.get('text').trim(), to: f.get('to').trim(), due: f.get('due') || today(), kept: null, date: today() }));
    toast('約束を登録しました。必ず守り抜きましょう');
    viewTrust(el);
  });
  el.querySelector('#aForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    mutate(st => st.allies.push({ id: uid(), name: f.get('name').trim(), why: f.get('why').trim() }));
    viewTrust(el);
  });
  el.onclick = e => {
    const pr = e.target.closest('.promise');
    if (pr) {
      const id = pr.dataset.id;
      if (e.target.closest('.js-keep')) {
        mutate(st => { const p = st.promises.find(p => p.id === id); if (p) { p.kept = true; p.keptDate = today(); } });
        toast('スタンプ +1 ✦ 言行一致！');
        viewTrust(el);
      } else if (e.target.closest('.js-break')) {
        if (!confirm('「守れなかった」として記録しますか？')) return;
        mutate(st => { const p = st.promises.find(p => p.id === id); if (p) p.kept = false; });
        viewTrust(el);
      }
      return;
    }
    const li = e.target.closest('.ally-list li');
    if (li && e.target.closest('.js-del')) {
      mutate(st => { st.allies = st.allies.filter(a => a.id !== li.dataset.id); });
      viewTrust(el);
    }
  };
  animateIn(el);
}

/* ================= 変化の5要素 ================= */
export function viewChange(el) {
  const s = load();
  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">5 ELEMENTS OF CHANGE</p>
    <h1>変化の5要素 <small>変わらないために、変わり続ける</small></h1>
    <p class="muted">どんな大きな変化も、5要素で分解すれば「1つの問題」になる。フルモデルチェンジの罠を避け、絶対に保存したい「1つのコア」を決めて、残りを戦略的に変え続けましょう。</p>
  </header>

  <section class="panel core-panel" data-anim>
    <div class="panel-head"><h2>あなたの「1つのコア」</h2></div>
    <form id="coreForm" class="inline-form core-form">
      <input name="core" value="${esc(s.change.core)}" placeholder="例）ものづくりへの好奇心を絶やさないこと">
      <button class="btn btn-primary btn-small" type="submit">保存</button>
    </form>
    <p class="muted">変化が起きても、これだけは絶対に手放さないもの。周囲の4要素を変え続けることで、この中心が維持されます。</p>
  </section>

  <div class="elem-grid">
    ${CHANGE_ELEMENTS.map(c => {
      const v = s.change.elements[c.key] || { now: '', note: '' };
      return `
      <section class="panel elem" data-key="${c.key}" data-anim>
        <h3><i>${c.icon}</i>${c.name}</h3>
        <label class="field"><span class="field-label">現在の状態</span>
          <input class="js-now" value="${esc(v.now)}" placeholder="${esc(c.ph)}"></label>
        <label class="field"><span class="field-label">最近の変化・実験メモ</span>
          <textarea class="js-note" rows="2" placeholder="変化＝データ取得のチャンス。気づきをメモ">${esc(v.note)}</textarea></label>
        <button class="btn btn-small js-save">保存</button>
      </section>`;
    }).join('')}
  </div>`;

  el.querySelector('#coreForm').addEventListener('submit', e => {
    e.preventDefault();
    mutate(st => { st.change.core = new FormData(e.target).get('core').trim(); });
    toast('コアを保存しました ✦');
  });
  el.onclick = e => {
    if (!e.target.closest('.js-save')) return;
    const sec = e.target.closest('.elem');
    mutate(st => {
      st.change.elements[sec.dataset.key] = {
        now: sec.querySelector('.js-now').value.trim(),
        note: sec.querySelector('.js-note').value.trim(),
      };
    });
    toast(`「${CHANGE_ELEMENTS.find(c => c.key === sec.dataset.key).name}」を保存しました`);
  };
  animateIn(el);
}

/* ================= メソッド図鑑 ================= */
export function viewCodex(el) {
  el.innerHTML = `
  <header class="page-head" data-anim>
    <p class="page-kicker">METHOD CODEX</p>
    <h1>メソッド図鑑 <small>仕事を好きになる技術 全${METHODS.length}メソッド</small></h1>
    <p class="muted">書籍で解説された技術のリファレンス。迷ったらここに戻って、いま効くメソッドを選び直しましょう。</p>
  </header>
  <div class="codex-filter" data-anim>
    <button class="chip is-on" data-ch="0">すべて</button>
    ${[1, 2, 3, 4, 5, 6].map(c => `<button class="chip" data-ch="${c}">${CH_NAMES[c].split(' ')[1]}</button>`).join('')}
  </div>
  <div class="codex-grid">
    ${METHODS.map(m => `
      <article class="method" data-ch="${m.ch}" data-anim>
        <header><span class="m-ch">${CH_NAMES[m.ch].split(' ')[0]}</span><span class="m-tag">${esc(m.tag)}</span></header>
        <h3>${esc(m.name)}</h3>
        <p>${esc(m.desc)}</p>
      </article>`).join('')}
  </div>`;

  el.querySelector('.codex-filter').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    el.querySelectorAll('.codex-filter .chip').forEach(b => b.classList.toggle('is-on', b === btn));
    const ch = +btn.dataset.ch;
    el.querySelectorAll('.method').forEach(m => m.classList.toggle('hidden', ch !== 0 && +m.dataset.ch !== ch));
  });
  animateIn(el);
}
