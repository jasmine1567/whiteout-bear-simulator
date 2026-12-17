/* 熊狩シミュレーター: 結果の下に並ぶ4枚のカード（画像で保存／口コミ／成長の記録／編成の保存）の見た目と中身（v166）
   このファイルは直接編集する（_js/ からの生成物ではない）。ページ本体の関数（snapCapture / snapState / snapRender / applyState / presetLoad / presetStore / presetRender）に乗せて動く。
   - 画像で保存: 仕上がりの見本を先に見せ、その中に「リザルト画像を作る」を置く
   - 口コミ: まだ1件も無い世代では「見本」と明記した表示例を出す（押しても送信されない）
   - 成長の記録: 記録を1件で上書きせず、日付つきで積み重ねる（端末内に最大60件）。どれと比べるかを選べる
     将来、記録をサーバーに保存して推移を出力する機能に広げられるよう、1件ずつ id・日時・世代・結果・入力一式を持たせてある（WOS_LOG）
   - 編成の保存: 世代・集結主3人の顔・保存時の予測ダメージが一目で分かる行にする */
(function () {
  var W = window, D = document;
  function L(a, b) { return W.t ? W.t(a, b) : a; }
  function EN() { return W.WOS_LANG === 'en'; }
  function el(id) { return D.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtM(n) { return !isFinite(n) || !(n > 0) ? '—' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n)); }
  function fmtN(n) { return isFinite(n) ? Math.round(n).toLocaleString(EN() ? 'en-US' : 'ja-JP') : '—'; }
  function two(n) { return ('0' + n).slice(-2); }
  function fmtDate(t, withYear) { if (!t) return ''; var d = new Date(t); return (withYear ? d.getFullYear() + '/' : '') + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); }
  function hero(id) { var a = W.WOS_HEROES || []; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function hname(id) { var o = hero(id), nm = null; try { nm = o && W.WOS_heroName && W.WOS_heroName(o); } catch (_) {} return nm || (o && o.name) || id; }
  function dmgNow() { try { return typeof g === 'number' && isFinite(g) && g > 0 ? g : 0; } catch (_) { return 0; } }
  function genTxt(gen) { return gen ? L('第' + gen + '世代', 'Gen ' + gen) : L('世代未選択', 'No gen'); }
  /* 英雄の顔（兵種の色で縁取り） */
  function av(id, cls) { var o = hero(id), src = W.WOS_heroImg && W.WOS_heroImg(id); return '<span class="fx-av ' + (o ? o.cls : '') + ' ' + (cls || '') + '" title="' + esc(hname(id)) + '">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async">' : '') + '</span>'; }
  function faces(leader, joiner) {
    var l = (leader || []).filter(Boolean).slice(0, 3), j = (joiner || []).filter(Boolean).slice(0, 4);
    return '<span class="fx-avs">' + l.map(function (x) { return av(x.heroId); }).join('') + (j.length ? '<span class="fx-avj">' + j.map(function (x) { return av(x.heroId, 'sm'); }).join('') + '</span>' : '') + '</span>';
  }

  var CSS = ''
    /* 並び: 広い画面では 4列の細いカードをやめて 2列×2段にする */
    + '@media(min-width:900px){body.rp-on .rp-row3:has(#shareBox){grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:16px}}'
    + 'body.rp-on #report #shareBox .note,body.rp-on #report #statsBox .note,body.rp-on #report #snapBox .note,body.rp-on #report #presetBox .note{flex:none}'
    + 'body.rp-on #report #shareBox .sbtns,body.rp-on #report #statsBox .sbtns,body.rp-on #report #snapBox .sbtns,body.rp-on #report #presetBox .prow{margin-top:0}'
    + '.fx-tag{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.08em;padding:2px 8px;border-radius:999px;background:#1d2233;color:#fff;vertical-align:middle}'
    + '.fx-msg{font-size:12px;color:#6b7385;margin:8px 0 0;min-height:1.2em}'
    /* 小さいボタン（a 要素。ページ全体のボタン色の指定を受けないようにする） */
    + '.fx-btn{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:5px 13px;border-radius:999px;border:1px solid #d9dce6;background:#fff;color:#3b4258;font-size:12.5px;font-weight:700;text-decoration:none;cursor:pointer;white-space:nowrap;line-height:1.2}'
    + '.fx-btn:hover{border-color:#b9bfd0;background:#fafbfe}'
    + '.fx-btn.acc{border-color:#e85d12;color:#d24f08}.fx-btn.acc:hover{background:#fff6ef}'
    + '.fx-btn.on{background:#1d2233;border-color:#1d2233;color:#fff}'
    + '.fx-btn.quiet{border-color:transparent;background:none;color:#7a8196;padding:5px 9px}.fx-btn.quiet:hover{color:#23283a;background:#f1f2f7}'
    + '.fx-btn.arm{background:#d93025;border-color:#d93025;color:#fff}'
    /* 顔 */
    + '.fx-avs{display:inline-flex;align-items:center}'
    + '.fx-av{flex:none;width:34px;height:34px;border-radius:50%;background:#e3e5ed;border:2px solid #cfd3e0;overflow:hidden;box-sizing:border-box;margin-left:-7px;box-shadow:0 0 0 2px #fff}'
    + '.fx-avs>.fx-av:first-child{margin-left:0}'
    + '.fx-av img{display:block;width:100%;height:100%;object-fit:cover}'
    + '.fx-av.inf{border-color:#6f93dd}.fx-av.lan{border-color:#2bb585}.fx-av.mks{border-color:#f08a3c}'
    + '.fx-avj{display:inline-flex;align-items:center;margin-left:8px}.fx-av.sm{width:24px;height:24px;margin-left:-6px}.fx-avj>.fx-av:first-child{margin-left:0}'
    + '.fx-gen{display:inline-block;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:#eef0f7;color:#3b4258;white-space:nowrap}'
    /* 1) 画像で保存: 見本 */
    + '#shareBox .fx-sample{position:relative;display:block;margin:4px 0 0;border-radius:12px;overflow:hidden;background:#0e1220;cursor:pointer;border:1px solid #e3e5ee}'
    + '#shareBox .fx-sample img{display:block;width:100%;height:auto;aspect-ratio:16/9}'
    + '#shareBox .fx-sample .fx-tag{position:absolute;left:10px;top:10px;background:#fff;color:#1d2233}'
    + '#shareBox .fx-sample-bar{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;background:rgba(10,13,24,.88)}'
    + '#shareBox .fx-sample-bar span{color:#dfe4f2;font-size:12px;line-height:1.5;flex:1 1 150px}'
    + '#shareBox .fx-sample-bar .sbtns{margin:0 !important;flex:none}'
    + '#shareBox #copyMsg{margin:8px 0 0;min-height:0}'
    + '#shareBox .fx-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}#shareBox .fx-chips span{font-size:11.5px;font-weight:700;color:#3b4258;background:#f1f2f7;border-radius:999px;padding:4px 10px}'
    + '@media(max-width:520px){#shareBox .fx-sample-bar{position:static;background:#0e1220}}'
    /* 2) 口コミ: 表示の見本 */
    + '#statsBox .fx-rvdemo{border:1px dashed #cfd3e0;border-radius:14px;padding:10px 12px 12px;margin:0 0 12px;background:#fafbfe}'
    + '#statsBox .fx-rvdemo-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#5b6276;margin:0 0 8px}'
    + '#statsBox .fx-rvdemo .rv-item{background:#fff}'
    + '#statsBox .fx-rvdemo .rv-build{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#5b6276}'
    + '#statsBox .fx-rvdemo .rv-foot{align-items:center}'
    + '#statsBox .sim-reviews.rv-none .live-note{margin:0 0 8px}'
    /* 3) 成長の記録 */
    + '#snapBox .fx-log{margin:12px 0 0}'
    + '#snapBox .fx-log-sum{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;color:#5b6276;margin:0 0 6px}'
    + '#snapBox .fx-log-sum b{color:#1d2233;font-size:14px}'
    + '#snapBox .fx-log-sum .up{color:#15a35b;font-weight:800}#snapBox .fx-log-sum .down{color:#d93025;font-weight:800}'
    + '#snapBox .fx-spark{display:block;width:100%;height:76px;margin:0 0 8px;background:#f6f7fb;border-radius:10px}'
    + '#snapBox .fx-rows{display:flex;flex-direction:column;gap:6px}'
    + '#snapBox .fx-row{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px 10px;padding:8px 10px;border:1px solid #e8eaf0;border-radius:12px;background:#fff}'
    + '#snapBox .fx-row.sel{border-color:#1d2233;box-shadow:inset 0 0 0 1px #1d2233}'
    + '#snapBox .fx-row-l{display:flex;align-items:center;gap:8px;min-width:0}'
    + '#snapBox .fx-row-m{min-width:0}'
    + '#snapBox .fx-row-m b{display:block;font-size:15px;color:#1d2233;font-variant-numeric:tabular-nums;line-height:1.3}'
    + '#snapBox .fx-row-m span{display:block;font-size:11.5px;color:#6b7385;line-height:1.4}#snapBox .fx-row-m span span{display:inline;white-space:nowrap}'
    + '#snapBox .fx-row-m .up{color:#15a35b;font-weight:800}#snapBox .fx-row-m .down{color:#d93025;font-weight:800}'
    + '#snapBox .fx-row-a{display:flex;align-items:center;gap:4px}'
    + '#snapBox .fx-more{display:inline-block;margin:8px 0 0;font-size:12.5px;font-weight:700;color:#d24f08;cursor:pointer;text-decoration:underline}'
    + '#snapBox .fx-empty{border:1px dashed #cfd3e0;border-radius:14px;padding:12px;background:#fafbfe;font-size:12.5px;line-height:1.7;color:#5b6276}'
    + '#snapBox .fx-empty svg{display:block;width:100%;height:64px;margin:6px 0 4px}'
    + '#snapBox .snap-result{margin-top:12px}'
    + '#snapBox .snap-dhead{display:flex;align-items:baseline;justify-content:space-between;gap:6px 12px;flex-wrap:wrap}#snapBox .snap-dhead b,#snapBox .snap-dhead span{white-space:nowrap}'
    + '@media(max-width:520px){#snapBox .fx-row{grid-template-columns:1fr auto}#snapBox .fx-row-l{grid-column:1/-1}}'
    /* 4) 編成の保存 */
    + '#presetBox .prow{display:flex;gap:8px;align-items:stretch}#presetBox .prow input{flex:1;min-width:0}'
    + '#presetBox .preset-list{display:flex;flex-direction:column;gap:8px;margin-top:12px}'
    + '#presetBox .fx-ps{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px 12px;padding:10px 12px;border:1px solid #e8eaf0;border-radius:14px;background:#fff}'
    + '#presetBox .fx-ps-vis{display:flex;align-items:center;gap:8px}'
    + '#presetBox .fx-ps-main{min-width:0}'
    + '#presetBox .fx-ps-name{display:block;font-size:14.5px;font-weight:800;color:#1d2233;line-height:1.4;overflow-wrap:anywhere}'
    + '#presetBox .fx-ps-meta{display:block;font-size:11.5px;color:#6b7385;line-height:1.5}'
    + '#presetBox .fx-ps-meta b{color:#1d2233;font-variant-numeric:tabular-nums}'
    + '#presetBox .fx-ps-acts{display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:flex-end}'
    + '#presetBox .fx-ps.demo{border-style:dashed;background:#fafbfe}#presetBox .fx-ps.demo .fx-ps-name{color:#5b6276}'
    + '@media(max-width:520px){#presetBox .fx-ps{grid-template-columns:1fr}#presetBox .fx-ps-acts{justify-content:flex-start}}';

  /* ---------- 1) 画像で保存: 見本を見せる ---------- */
  function shareInit() {
    var box = el('shareBox'), btn = el('shareImg'); if (!box || !btn || box.querySelector('.fx-sample')) return;
    var btns = btn.parentNode, msg = el('copyMsg');
    var fig = D.createElement('div'); fig.className = 'fx-sample';
    fig.innerHTML = '<img src="/assets/img/card-sample' + (EN() ? '-en' : '') + '.webp?v=166" alt="' + esc(L('リザルト画像の見本', 'Sample result image')) + '" width="1200" height="675" loading="lazy" decoding="async">'
      + '<span class="fx-tag">' + L('見本', 'SAMPLE') + '</span><div class="fx-sample-bar"><span>' + L('あなたの結果で、このような画像を作れます。', 'Create an image like this from your own result.') + '</span></div>';
    box.insertBefore(fig, btns);
    fig.querySelector('.fx-sample-bar').appendChild(btns);
    fig.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) return; btn.click(); });
    var chips = D.createElement('div'); chips.className = 'fx-chips';
    chips.innerHTML = [L('偏差値と世代の分布', 'Score & distribution'), L('要素別の位置', 'Position by factor'), L('基本ステータス', 'Base stats'), L('強化の候補', 'Upgrade picks'), L('グレッグの総評', 'Greg\u2019s summary'), L('スマホ用・パソコン用', 'Phone & desktop sizes')].map(function (c) { return '<span>' + c + '</span>'; }).join('');
    box.appendChild(chips);
    if (msg) box.appendChild(msg);
  }

  /* ---------- 2) 口コミ: まだ無い世代では表示の見本を出す ---------- */
  var LK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>';
  function demoHtml() {
    var st = null; try { st = W.snapState(); } catch (_) {}
    var lead = st && st.leader ? st.leader.filter(Boolean).slice(0, 3) : [], d = dmgNow();
    return '<div class="fx-rvdemo"><div class="fx-rvdemo-h"><span class="fx-tag">' + L('見本', 'SAMPLE') + '</span>' + L('投稿すると、このように表示されます（下は表示例で、実際の投稿ではありません）。', 'Your review will look like this (the card below is only an example, not a real post).') + '</div>'
      + '<div class="rv-item"><div class="rv-head"><span class="rv-tier">' + L('課金帯', 'Spend tier') + '</span><b>' + L('ニックネーム（任意）', 'Nickname (optional)') + '</b><time>' + L('投稿日', 'date') + '</time></div>'
      + '<div class="rv-build">' + (lead.length ? '<span class="fx-avs">' + lead.map(function (x) { return av(x.heroId); }).join('') + '</span>' : '') + '<span>' + L('集結主の3人', 'Your 3 leaders') + (d ? L('・予測 ', ' · est. ') + fmtM(d) : '') + '</span></div>'
      + '<div class="rv-text">' + L('ここに、ひとことが入ります。例：「専用装備を上げたら1割ほど伸びた」「この世代ならこの編成で十分」など。', 'Your comment goes here — e.g. “Raising exclusive gear gave about +10%” or “This lineup is enough for this generation.”') + '</div>'
      + '<div class="rv-foot"><button type="button" class="rv-like fx-like" aria-pressed="false" data-n="3">' + LK + '<span class="rv-like-t">' + L('いいね！', 'Like') + '</span><b class="rv-like-n">3</b></button><span>' + L('← 押して試せます（送信されません）', '← try it (nothing is sent)') + '</span></div></div></div>';
  }
  function reviewsInit() {
    var list = el('simReviews'); if (!list) return;
    var busy = false;
    function sync() {
      if (busy) return; busy = true;
      try {
        var none = list.classList.contains('rv-none'), has = list.querySelector('.fx-rvdemo'), loading = !none;
        if (none && !has && list.getAttribute('data-reviews')) list.insertAdjacentHTML('beforeend', demoHtml());
        else if (loading && has) has.parentNode.removeChild(has);
      } catch (_) {}
      busy = false;
    }
    list.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.fx-like'); if (!b) return;
      var on = !b.classList.contains('on'), n = 3 + (on ? 1 : 0);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('data-n', n); b.querySelector('.rv-like-n').textContent = n;
      if (on) { var fx = D.createElement('span'); fx.className = 'rv-good'; fx.textContent = 'GOOD!'; b.appendChild(fx); var rm = function () { if (fx.parentNode) fx.parentNode.removeChild(fx); }; fx.addEventListener('animationend', rm); setTimeout(rm, 1600); }
    });
    try { new MutationObserver(sync).observe(list, { childList: true, attributes: true, attributeFilter: ['class', 'data-reviews'] }); } catch (_) {}
    sync();
  }

  /* ---------- 3) 成長の記録（ビフォーアフター比較の土台） ----------
     端末内（localStorage）に積み重ねる。1件 = { id, t, gen, score, per, mL, mJ, mX, f, leader, joiner }。
     いまは端末の中だけ。将来サーバーに保存して推移を出す機能に広げるときは、WOS_LOG.list() の中身をそのまま送れる形にしてある。 */
  var LOG_KEY = 'wsl_bear_log_v1', LOG_MAX = 60, logSel = null, logAll = false, logHtml = null;
  function logLoad() {
    var a = [];
    try { var o = JSON.parse(localStorage.getItem(LOG_KEY) || 'null'); if (o && o.items && o.items.length) a = o.items.filter(function (x) { return x && x.score > 0 && x.t; }); } catch (_) {}
    return a;
  }
  function logSave(a) { try { localStorage.setItem(LOG_KEY, JSON.stringify({ v: 1, items: a.slice(-LOG_MAX) })); } catch (_) {} }
  function logId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function logMigrate() {
    /* v161〜v165 の「1件だけの記録」を、最初の1件として引き継ぐ */
    try {
      if (localStorage.getItem(LOG_KEY)) return;
      var o = JSON.parse(localStorage.getItem('wsl_bear_snap_v1') || 'null');
      if (o && o.score > 0) { o.id = logId(); o.t = o.t || Date.now(); if (o.f && o.f.curGen) o.gen = parseInt(o.f.curGen, 10) || null; logSave([o]); }
    } catch (_) {}
  }
  function sameInput(a, b) { try { return JSON.stringify([a.f, a.leader, a.joiner]) === JSON.stringify([b.f, b.leader, b.joiner]); } catch (_) { return false; } }
  function logMsg(s) { var m = el('fxLogMsg'); if (!m) return; m.textContent = s; clearTimeout(logMsg._t); if (s) logMsg._t = setTimeout(function () { m.textContent = ''; }, 4000); }
  function spark(items, now) {
    var pts = items.map(function (x) { return x.score; }), hasNow = now > 0 && (!pts.length || Math.abs(now - pts[pts.length - 1]) > 0.5);
    if (hasNow) pts.push(now);
    if (pts.length < 2) return '';
    var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), sp = mx - mn || mx * 0.1 || 1, Wd = 600, H = 76, px = 16, py = 14;
    var X = function (i) { return px + i * (Wd - px * 2) / (pts.length - 1); }, Y = function (v) { return H - py - (v - mn) / sp * (H - py * 2); };
    var d = pts.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join('');
    var dots = pts.map(function (v, i) { var last = i === pts.length - 1; return '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (last ? 5 : 3.5) + '" fill="' + (last && hasNow ? '#fff' : '#e85d12') + '" stroke="#e85d12" stroke-width="2"/>'; }).join('');
    return '<svg class="fx-spark" viewBox="0 0 ' + Wd + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(L('記録したダメージの推移', 'Recorded damage over time')) + '"><path d="' + d + '" fill="none" stroke="#e85d12" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' + dots + '</svg>';
  }
  function pctTxt(a, b) { if (!(a > 0)) return ''; var p = (b / a - 1) * 100; return (p > 0 ? '+' : '') + (Math.abs(p) >= 100 ? p.toFixed(0) : p.toFixed(1)) + '%'; }
  function logRender(force) {
    var host = el('fxLog'); if (!host) return;
    var items = logLoad(), now = dmgNow(), html;
    if (logSel && !items.some(function (x) { return x.id === logSel; })) logSel = null;
    if (!logSel && items.length) logSel = items[items.length - 1].id;
    if (!items.length) {
      html = '<div class="fx-empty"><span class="fx-tag">' + L('見本', 'SAMPLE') + '</span> ' + L('記録を重ねると、日付ごとの伸びがここに並びます。', 'As you add records, your progress by date appears here.')
        + '<svg viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true"><path d="M16 50L158 44L300 30L442 26L584 12" fill="none" stroke="#c3c8d8" stroke-width="2.5" stroke-dasharray="6 6" vector-effect="non-scaling-stroke"/><circle cx="16" cy="50" r="4" fill="#c3c8d8"/><circle cx="158" cy="44" r="4" fill="#c3c8d8"/><circle cx="300" cy="30" r="4" fill="#c3c8d8"/><circle cx="442" cy="26" r="4" fill="#c3c8d8"/><circle cx="584" cy="12" r="4" fill="#c3c8d8"/></svg>'
        + L('強化の前に1回、強化のあとにもう1回記録すると、どこがどれだけ伸びたかを項目ごとに比べられます。', 'Record once before upgrading and once after to compare what changed, item by item.') + '</div>';
    } else {
      var first = items[0], last = items[items.length - 1], gp = pctTxt(first.score, last.score), up = last.score >= first.score;
      html = '<div class="fx-log-sum"><span><b>' + L('記録 ' + items.length + '件', items.length + ' record' + (items.length > 1 ? 's' : '')) + '</b>'
        + (items.length > 1 ? L('　最初の記録から ', ' · since the first record ') + '<span class="' + (up ? 'up' : 'down') + '">' + gp + '</span>' : '') + '</span><span>' + L('この端末に保存', 'Saved on this device') + '</span></div>' + spark(items, now) + '<div class="fx-rows">';
      var order = items.slice().reverse(), show = logAll ? order : order.slice(0, 4);
      show.forEach(function (it) {
        var idx = items.indexOf(it), prev = idx > 0 ? items[idx - 1] : null, dl = prev ? pctTxt(prev.score, it.score) : '', sel = it.id === logSel;
        html += '<div class="fx-row' + (sel ? ' sel' : '') + '" data-id="' + esc(it.id) + '"><div class="fx-row-l"><span class="fx-gen">' + genTxt(it.gen) + '</span>' + faces(it.leader) + '</div>'
          + '<div class="fx-row-m"><b>' + fmtN(Math.ceil(it.score)) + '</b><span>' + fmtDate(it.t, true) + (dl ? L('・前回から ', ' · vs previous ') + '<span class="' + (it.score >= prev.score ? 'up' : 'down') + '">' + dl + '</span>' : L('・最初の記録', ' · first record')) + '</span></div>'
          + '<div class="fx-row-a"><a role="button" tabindex="0" class="fx-btn ' + (sel ? 'on' : 'acc') + '" data-act="cmp">' + (sel ? L('比較中', 'Comparing') : L('これと比べる', 'Compare')) + '</a><a role="button" tabindex="0" class="fx-btn quiet" data-act="del" aria-label="' + esc(L('この記録を消す', 'Delete this record')) + '">' + L('消す', 'Delete') + '</a></div></div>';
      });
      html += '</div>' + (order.length > 4 ? '<a role="button" tabindex="0" class="fx-more" data-act="more">' + (logAll ? L('新しい4件だけ表示', 'Show the latest 4 only') : L('すべての記録を表示（' + order.length + '件）', 'Show all ' + order.length + ' records')) + '</a>' : '');
    }
    if (force || html !== logHtml) { logHtml = html; host.innerHTML = html; }
  }
  function logApply() {
    /* 選んだ記録を「比較の基準」にして、ページ本体の比較表を描かせる */
    var items = logLoad(), it = null;
    items.forEach(function (x) { if (x.id === logSel) it = x; });
    if (!it && items.length) { it = items[items.length - 1]; logSel = it.id; }
    try { SNAP = it || null; } catch (_) { W.SNAP = it || null; }
  }
  function logInit() {
    var box = el('snapBox'), take = el('snapTake'), clr = el('snapClear'), res = el('snapResult'); if (!box || !take || !res || typeof W.snapRender !== 'function') return;
    logMigrate();
    var host = D.createElement('div'); host.id = 'fxLog'; host.className = 'fx-log';
    var msg = D.createElement('p'); msg.id = 'fxLogMsg'; msg.className = 'fx-msg'; msg.setAttribute('aria-live', 'polite');
    box.insertBefore(host, res); box.insertBefore(msg, host);
    var h3 = box.querySelector('h3'); if (h3 && h3.lastChild && h3.lastChild.nodeType === 3) h3.lastChild.nodeValue = L('成長の記録・ビフォーアフター比較', 'Progress log & before/after');
    var note = box.querySelector('.note'); if (note) note.textContent = L('いまの結果を日付つきで記録していけます。強化の前後を項目ごとに比べたり、伸びの推移を見返したりできます。', 'Record your result with its date. Compare before and after item by item, and look back at your progress.');
    var orig = W.snapRender, inRender = false;
    W.snapRender = function () {
      if (inRender) return; inRender = true;
      try { logApply(); orig(); take.textContent = L('いまの結果を記録する', 'Record the current result'); if (clr) clr.style.display = 'none'; logRender(); } finally { inRender = false; }
    };
    take.onclick = function () {
      var now = dmgNow();
      if (!now) { logMsg(L('先に必須項目を入力して、結果を出してください。', 'Enter the required fields to get a result first.')); return; }
      var rec; try { rec = W.snapCapture(); } catch (_) { return; }
      var items = logLoad(), last = items[items.length - 1];
      if (last && Math.abs(last.score - rec.score) < 0.5 && sameInput(last, rec)) { logSel = last.id; W.snapRender(); logMsg(L('同じ内容がすでに記録されています。', 'This exact result is already recorded.')); return; }
      rec.id = logId(); rec.gen = rec.f && rec.f.curGen ? parseInt(rec.f.curGen, 10) || null : null;
      items.push(rec); logSave(items); logSel = rec.id; W.snapRender();
      logMsg(L('記録しました（' + fmtDate(rec.t) + '）。', 'Recorded (' + fmtDate(rec.t) + ').'));
    };
    var act = function (e) {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      var a = e.target.closest && e.target.closest('[data-act]'); if (!a) return; e.preventDefault();
      var kind = a.getAttribute('data-act'), row = a.closest('.fx-row'), id = row ? row.getAttribute('data-id') : null;
      if (kind === 'more') { logAll = !logAll; logRender(true); return; }
      if (kind === 'cmp') { logSel = id; W.snapRender(); logRender(true); return; }
      if (kind === 'del') {
        if (!a.classList.contains('arm')) { a.classList.add('arm'); a.classList.remove('quiet'); a.textContent = L('消す → はい', 'Delete → Yes'); setTimeout(function () { if (a.isConnected) logRender(true); }, 4000); return; }
        logSave(logLoad().filter(function (x) { return x.id !== id; })); if (logSel === id) logSel = null; W.snapRender(); logRender(true);
      }
    };
    host.addEventListener('click', act); host.addEventListener('keydown', act);
    W.snapRender();
  }
  W.WOS_LOG = { list: logLoad, key: LOG_KEY };

  /* ---------- 4) 編成の保存・呼び出し ---------- */
  function presetInitFx() {
    var box = el('presetList'), save = el('presetSave'); if (!box || !save || typeof W.presetLoad !== 'function' || typeof W.presetRender !== 'function') return;
    var note = el('presetBox') && el('presetBox').querySelector('.note');
    if (note) note.textContent = L('いまの入力一式に名前を付けて保存できます（この端末に保存）。ページ上部の「保存した編成を呼び出す」からも呼び出せます。', 'Save the current inputs under a name (stored on this device). You can also load them from “Load a saved setup” at the top of the page.');
    function render() {
      var list = W.presetLoad();
      try { if (typeof W.presetQuickRender === 'function') W.presetQuickRender(list, L); } catch (_) {}
      if (!list.length) {
        var st = null; try { st = W.snapState(); } catch (_) {}
        var gen0 = st && st.f && st.f.curGen ? parseInt(st.f.curGen, 10) : null;
        box.innerHTML = '<div class="fx-ps demo"><div class="fx-ps-vis"><span class="fx-gen">' + genTxt(gen0) + '</span>' + faces(st ? st.leader : []) + '</div>'
          + '<div class="fx-ps-main"><span class="fx-ps-name"><span class="fx-tag">' + L('見本', 'SAMPLE') + '</span> ' + L('メイン編成', 'Main setup') + '</span><span class="fx-ps-meta">' + L('保存すると、世代・集結主・保存した日がこのように並びます。', 'Saved setups are listed like this, with generation, leaders and date.') + '</span></div><div class="fx-ps-acts"></div></div>';
        return;
      }
      box.innerHTML = list.map(function (p, i) {
        var s = p.state || {}, gen = s.f && s.f.curGen ? parseInt(s.f.curGen, 10) : null;
        return '<div class="fx-ps" data-i="' + i + '"><div class="fx-ps-vis"><span class="fx-gen">' + genTxt(gen) + '</span>' + faces(s.leader) + '</div>'
          + '<div class="fx-ps-main"><span class="fx-ps-name">' + esc(p.name) + '</span><span class="fx-ps-meta">' + (p.t ? L('保存 ', 'Saved ') + fmtDate(p.t, true) : L('保存日の記録なし', 'no date recorded')) + (p.score > 0 ? L('・予測 ', ' · est. ') + '<b>' + fmtM(p.score) + '</b>' : '') + '</span></div>'
          + '<div class="fx-ps-acts"><a role="button" tabindex="0" class="fx-btn acc" data-act="load">' + L('呼び出す', 'Load') + '</a><a role="button" tabindex="0" class="fx-btn quiet" data-act="over">' + L('上書き', 'Overwrite') + '</a><a role="button" tabindex="0" class="fx-btn quiet" data-act="del">' + L('削除', 'Delete') + '</a></div></div>';
      }).join('');
    }
    W.presetRender = render;
    var act = function (e) {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      var a = e.target.closest && e.target.closest('[data-act]'); if (!a) return; e.preventDefault();
      var row = a.closest('.fx-ps'), i = parseInt(row.getAttribute('data-i'), 10), list = W.presetLoad(), p = list[i], kind = a.getAttribute('data-act'); if (!p) return;
      if (kind === 'load') { W.applyState(p.state); try { if (W.gtag) gtag('event', 'load_setup', { tool: 'bear_hunt' }); } catch (_) {} a.textContent = L('呼び出しました', 'Loaded'); setTimeout(function () { if (a.isConnected) a.textContent = L('呼び出す', 'Load'); }, 1800); return; }
      /* 上書き・削除は押し間違いを防ぐため、2回押して確定 */
      if (!a.classList.contains('arm')) { a.classList.add('arm'); a.classList.remove('quiet'); a.textContent = kind === 'over' ? L('いまの入力で上書き → はい', 'Overwrite with current inputs → Yes') : L('削除 → はい', 'Delete → Yes'); setTimeout(function () { if (a.isConnected) render(); }, 5000); return; }
      if (kind === 'over') { list[i] = { name: p.name, state: W.snapState(), t: Date.now(), score: dmgNow() ? Math.ceil(dmgNow()) : 0 }; try { if (W.gtag) gtag('event', 'overwrite_setup', { tool: 'bear_hunt' }); } catch (_) {} }
      else list.splice(i, 1);
      W.presetStore(list); render();
    };
    box.addEventListener('click', act); box.addEventListener('keydown', act);
    /* 保存したときの予測ダメージも一緒に残す（一覧で「どの時点の編成か」が分かるように） */
    var origSave = save.onclick;
    save.onclick = function (e) {
      if (origSave) origSave.call(this, e);
      var a = W.presetLoad(), d = dmgNow();
      if (a[0] && d && !(a[0].score > 0)) { a[0].score = Math.ceil(d); W.presetStore(a); }
      render();
    };
    render();
  }

  function init() {
    var st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
    [shareInit, reviewsInit, logInit, presetInitFx].forEach(function (f) { try { f(); } catch (_) {} });
  }
  if (D.readyState !== 'loading') init(); else D.addEventListener('DOMContentLoaded', init);
})();
