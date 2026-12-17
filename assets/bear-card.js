/* 熊狩シミュレーター: リザルト画像（v163〜v165）
   「リザルト画像を作る」→ 大きなプレビューを開く → 内容を見てから「この画像を保存する」。
   画像は画面1枚に収まる固定サイズ（スマホ=縦長 1080×2340、パソコン=横長 1920×1080。プレビューで切り替えられる）。
   このファイルは直接編集する（_js/ からの生成物ではない）。ページ側の関数 P / snapState、英雄データ WOS_HEROES と各要素の表示内容を読むだけで、計算はしない。 */
(function () {
  var W = window, D = document;
  function L(a, b) { return W.t ? W.t(a, b) : a; }
  function EN() { return W.WOS_LANG === 'en'; }
  function el(id) { return D.getElementById(id); }
  function num(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(x) ? x : 0; }
  function fmt(n) { return isFinite(n) ? Math.round(n).toLocaleString(EN() ? 'en-US' : 'ja-JP') : '—'; }
  function fmtM(n) { return !isFinite(n) ? '—' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'K' : String(Math.round(n)); }

  /* ---------- 配色（暗い地に白文字。色は「兵種」「良い・注意」「期待値」の意味にだけ使う） ---------- */
  var C = {
    bg: '#0e1220', head: '#0a0d18', panel: '#171c2d', panel2: '#1f2539', line: '#2b3350',
    text: '#f4f6fb', sub: '#a3acc6', dim: '#6f7896',
    brand: '#ff8a3d', gold: '#ffd166', good: '#4fe0a8', warn: '#ffc857', lo: '#6cb6ff', hi: '#4fe0c0',
    inf: '#7fa2e6', lan: '#35c493', mks: '#ff9a4d'
  };
  var FF = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic UI","Meiryo",system-ui,sans-serif';
  var RANK_C = { D: '#8a94b0', C: '#aab3cc', B: '#6cb6ff', A: '#4fe0c0', S: '#ff9a4d', SS: '#ffd166' };

  /* ---------- 画面から分析結果を集める ---------- */
  function collect() {
    var e = W.P('ev'), st = W.snapState(), F = st.f || {};
    var hero = function (id) { var a = W.WOS_HEROES || []; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; };
    var hname = function (id) { var o = hero(id), nm = null; try { nm = o && W.WOS_heroName && W.WOS_heroName(o); } catch (_) {} return nm || (o && o.name) || id; };
    var optText = function (id) { var s = el(id); if (!s) return ''; if (s.options && s.selectedIndex >= 0) return s.options[s.selectedIndex].text; return s.value; };
    var d = {
      score: Math.ceil(e.score), per: e.perClassScore, tot: e.tot, mL: e.mL, mJ: e.mJ, mX: e.mExtra,
      gen: parseInt(F.curGen, 10) || null, f: F,
      tier: optText('tier'), fc: optText('fcLevel'),
      leaders: (st.leader || []).filter(Boolean).map(function (x) { var o = hero(x.heroId) || {}; return { id: x.heroId, name: hname(x.heroId), cls: o.cls, lv: x.lv, gear: x.gear || 0 }; }),
      joiners: (st.joiner || []).filter(Boolean).map(function (x) { var o = hero(x.heroId) || {}; return { id: x.heroId, name: hname(x.heroId), cls: o.cls, lv: x.lv }; }),
      dist: null, pos: W.__WOS_POS || null, advice: [], notes: [], extras: []
    };
    var ds = W.__WOS_DIST;
    if (ds && ds.dens && ds.p95 > ds.p5 && Math.abs(ds.g - e.score) < Math.max(2, e.score * 1e-6)) d.dist = ds;
    /* つぎに強化すると伸びるもの（画面の一覧をそのまま使う） */
    var ab = el('adviceBox');
    if (ab && ab.style.display !== 'none') [].forEach.call(D.querySelectorAll('#adviceList li'), function (li) {
      var a = li.firstElementChild, gEl = li.querySelector('.gain');
      if (a && gEl && d.advice.length < 5) d.advice.push({ t: a.textContent.replace(/\s+/g, ' ').trim(), g: gEl.textContent.trim() });
    });
    /* グレッグの総評（「実測を入れる」の案内だけは画像では不要なので除く） */
    [].forEach.call(D.querySelectorAll('#rpSummary ul li'), function (li) {
      var a = li.querySelector('a'), href = a ? a.getAttribute('href') : '';
      if (href === '#observed') return;
      var sp = li.lastElementChild ? li.lastElementChild.cloneNode(true) : null; if (!sp) return;
      [].forEach.call(sp.querySelectorAll('a'), function (x) { x.parentNode.removeChild(x); });
      var tx = sp.textContent.replace(/\s+/g, ' ').trim(); if (tx) d.notes.push({ t: tx, c: li.className || '', dup: href === '#adviceBox' || href === '#posBox' });
    });
    var ob = el('overlapBox');
    if (ob && ob.style.display !== 'none') [].forEach.call(D.querySelectorAll('#overlapList li'), function (li) {
      var tx = li.textContent.replace(/\s+/g, ' ').trim(), cut = tx.search(EN() ? /\.\s/ : /。/);
      if (cut > 0) tx = tx.slice(0, cut + 1);
      if (tx && d.notes.length < 12) d.notes.push({ t: tx, c: 'sub' });
    });
    /* 既定値から変えてある補正だけを載せる */
    var ex = function (id, ja, en, asText) {
      var s = el(id); if (!s) return; var v = num(s.value); if (!(v > 0)) return;
      d.extras.push([L(ja, en), asText ? optText(id) : (id === 'cyril' ? optText(id) : '+' + v + '%')]);
    };
    ex('cyril', 'シリル天賦', 'Cyrille talent', true);
    ex('trapBonus', '罠強化ボーナス', 'Trap bonus');
    ex('petAtk', 'ペット 攻撃力', 'Pet Attack'); ex('petLeth', 'ペット 殺傷力', 'Pet Lethality'); ex('petDefDown', '敵防御力ダウン', 'Enemy Defense down');
    ex('buffItem', 'バフ 攻撃力', 'Buff: Attack', true); ex('buffLeth', 'バフ 殺傷力', 'Buff: Lethality', true); ex('buffDef', 'バフ 敵防御ダウン', 'Buff: Defense down', true);
    return d;
  }

  /* ---------- 描画の道具 ---------- */
  function Pen(x, texts) {
    var p = {};
    p.font = function (px, wt) { x.font = (wt || 500) + ' ' + px + 'px ' + FF; };
    p.rr = function (X, Y, w, h, r, fill, stroke) {
      r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
      if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); }
    };
    /* 1行。幅に収まらないときは字を小さくし、それでも入らなければ末尾を「…」にする */
    p.text = function (s, X, Y, o) {
      o = o || {}; s = String(s == null ? '' : s); texts.push(s);
      var px = o.px || 30, min = o.min || Math.max(22, Math.round(px * .7));
      x.textAlign = o.align || 'left'; x.textBaseline = o.base || 'alphabetic'; x.fillStyle = o.c || C.text;
      p.font(px, o.w);
      if (o.max) {
        while (px > min && x.measureText(s).width > o.max) { px -= 1; p.font(px, o.w); }
        if (x.measureText(s).width > o.max) { while (s.length > 1 && x.measureText(s + '…').width > o.max) s = s.slice(0, -1); s += '…'; }
      }
      x.fillText(s, X, Y); return x.measureText(s).width;
    };
    p.width = function (s, px, wt) { p.font(px, wt); return x.measureText(String(s)).width; };
    /* 折り返し（日本語は1文字ずつ、英語は単語ごと）。行頭に句読点が来ないようにする */
    p.wrap = function (s, max, px, wt, maxLines) {
      p.font(px, wt); s = String(s);
      var toks = EN() ? s.split(/(\s+)/) : (s.match(/[A-Za-z0-9][A-Za-z0-9.,%+\-]*|[\s\S]/g) || []), lines = [], cur = '';
      for (var i = 0; i < toks.length; i++) {
        var tk = toks[i];
        if (x.measureText(cur + tk).width > max && cur) {
          if (!EN() && /^[、。）)」％%：:・〜]/.test(tk)) { cur += tk; continue; }
          lines.push(cur.replace(/\s+$/, '')); cur = tk.replace(/^\s+/, '');
        } else cur += tk;
      }
      if (cur) lines.push(cur);
      if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); var last = lines[maxLines - 1]; while (last.length > 1 && x.measureText(last + '…').width > max) last = last.slice(0, -1); lines[maxLines - 1] = last + '…'; }
      return lines;
    };
    p.lines = function (lines, X, Y, lh, o) { lines.forEach(function (ln, i) { p.text(ln, X, Y + i * lh, o); }); return lines.length * lh; };
    p.bar = function (X, Y, w, h, frac, col) { p.rr(X, Y, w, h, h / 2, C.panel2); if (frac > 0) p.rr(X, Y, Math.max(h, w * Math.min(1, frac)), h, h / 2, col); };
    return p;
  }
  function face(x, img, cx, cy, r, ring, label) {
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath(); x.fillStyle = C.panel2; x.fill(); x.clip();
    if (img) { var s = Math.min(img.naturalWidth, img.naturalHeight); try { x.drawImage(img, (img.naturalWidth - s) / 2, 0, s, s, cx - r, cy - r, r * 2, r * 2); } catch (_) {} }
    else { x.fillStyle = C.sub; x.font = '800 ' + Math.round(r * .9) + 'px ' + FF; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(label || '?').slice(0, 1), cx, cy + 2); }
    x.restore();
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.lineWidth = 5; x.strokeStyle = ring || C.line; x.stroke();
  }

  /* ---------- 1枚の画像を描く ----------
     画面1枚に収まる固定サイズ。スマホ用の縦長（1080×2340＝スクリーンショットと同じ縦横比）と、パソコン用の横長（1920×1080）の2種類。
     載せるものは優先度順: 予測ダメージ → 世代内の偏差値と分布図 → 要素別の位置 → 基本ステータス → つぎに強化すると伸びるもの → グレッグの総評。
     兵種別の割合とスキル・装備の倍率は、基本ステータスの欄に小さく入れる。集計が無い世代では、偏差値の代わりにダメージの出やすさの図と兵種別の内訳を出す。 */
  var SIZE = { tall: [1080, 2340], wide: [1920, 1080] };
  var RK_ALL = [['D', 20, 35], ['C', 35, 45], ['B', 45, 55], ['A', 55, 65], ['S', 65, 70], ['SS', 70, 80]];

  function draw(x, d, imgs, texts, mode) {
    var p = Pen(x, texts), CWd = SIZE[mode][0], CHt = SIZE[mode][1], wide = mode === 'wide';
    var CLS = { inf: [L('盾兵', 'Infantry'), C.inf, L('盾', 'Inf')], lan: [L('槍兵', 'Lancer'), C.lan, L('槍', 'Lan')], mks: [L('弓兵', 'Marksman'), C.mks, L('弓', 'Mks')] };
    var M = d.pos && d.pos.full ? d.pos.full : null, FS = M && M.F && M.F.rows && M.F.rows.length ? M.F : null;
    var IN = 32; /* パネル内の余白 */
    x.fillStyle = C.bg; x.fillRect(0, 0, CWd, CHt);
    function panel(X, Y, w, h) { p.rr(X, Y, w, h, 24, C.panel); }
    function ttl(s, X, Y, max) { return p.text(s, X, Y, { px: 29, w: 800, max: max }); }

    /* 見出し */
    function header(h) {
      var pad = wide ? 36 : 40, ic = h - 40;
      x.fillStyle = C.head; x.fillRect(0, 0, CWd, h); x.fillStyle = C.brand; x.fillRect(0, h, CWd, 4);
      if (imgs._logo) { x.save(); p.rr(pad, 20, ic, ic, 14); x.clip(); x.drawImage(imgs._logo, pad, 20, ic, ic); x.restore(); }
      var hx = pad + (imgs._logo ? ic + 18 : 0);
      p.text(L('ホワサバ ツールラボ', 'Whiteout Survival Tool Lab'), hx, h / 2 - 8, { px: 22, w: 700, c: C.sub });
      p.text(L('熊狩ダメージ 分析レポート', 'Bear Hunt Damage Report'), hx, h / 2 + 30, { px: 35, w: 800, max: CWd - hx - 330 });
      var now = new Date(), ds = now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate(), rx = CWd - pad;
      if (d.gen) { var gt = L('第' + d.gen + '世代', 'Gen ' + d.gen), gw = p.width(gt, 28, 800) + 40; p.rr(rx - gw, h / 2 - 25, gw, 50, 25, C.panel2, C.line); p.text(gt, rx - gw / 2, h / 2 + 10, { px: 28, w: 800, align: 'center' }); rx -= gw + 18; }
      p.text(ds, rx, h / 2 + 9, { px: 23, w: 500, c: C.sub, align: 'right' });
    }

    /* 予測ダメージ（下振れ・上振れは小さく添えるだけ） */
    function damage(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2;
      p.text(L('予測ダメージ（集結1回の期待値）', 'Estimated damage (expected, per rally)'), ix, Y + 52, { px: 25, w: 700, c: C.sub, max: iw });
      p.text(fmt(d.score), ix - 4, Y + h - (d.dist ? 66 : 40), { px: Math.min(124, h - 110), w: 800, max: iw, min: 60 });
      if (d.dist) {
        var cx = ix, seg = function (lb, v, col) { cx += p.text(lb, cx, Y + h - 26, { px: 21, w: 700, c: col }) + 8; cx += p.text(fmtM(v), cx, Y + h - 26, { px: 23, w: 800 }) + 26; };
        seg(L('下振れ', 'Unlucky'), d.dist.p5, C.lo); seg(L('中央値', 'Median'), d.dist.p50, C.sub); seg(L('上振れ', 'Lucky'), d.dist.p95, C.hi);
        if (cx < ix + iw - 250) p.text(L('（運によるぶれ・10回中9回の範囲）', '(luck range, 9 in 10 rallies)'), ix + iw, Y + h - 26, { px: 19, w: 500, c: C.dim, align: 'right', max: ix + iw - cx });
      }
    }

    /* 世代内ポジション: 偏差値・ランク・分布図と現在地（この画像の主役） */
    function position(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2, G = L('第' + M.gen + '世代', 'Gen ' + M.gen), rkc = M.rk.c;
      var tw = ttl(L('世代内ポジション分析', 'Position in your generation'), ix, Y + 52);
      p.text(G + L('・利用データ ' + M.n + '人', ' · ' + M.n + ' players') + (M.upd ? L('・' + M.upd + ' 更新', ' · updated ' + M.upd) : ''), ix + iw, Y + 50, { px: 20, w: 500, c: C.sub, align: 'right', max: iw - tw - 24, min: 14 });
      /* いまの位置 */
      var ay = Y + 76, E = 132;
      p.rr(ix, ay, E, E, 28, C.panel2, rkc);
      p.text(M.rk.k, ix + E / 2, ay + (M.rk.k.length > 1 ? 88 : 94), { px: M.rk.k.length > 1 ? 64 : 84, w: 800, c: rkc, align: 'center' });
      p.text(G + L('の利用者の中で', ' players'), ix + E + 26, ay + 30, { px: 23, w: 700, c: C.sub, max: iw - E - 26 });
      var lbw = p.text(L('偏差値', 'Score'), ix + E + 26, ay + 116, { px: 27, w: 700, c: C.sub });
      var scw = p.text(M.scoreTxt, ix + E + 38 + lbw, ay + 124, { px: 96, w: 800, c: rkc });
      /* 右側に余裕があれば、次のランクまでの残りをバーで */
      var rx = ix + E + 38 + lbw + scw + 36, rw = ix + iw - rx;
      if (rw >= 300) {
        p.text(L('ランク', 'Rank ') + M.rk.k, rx, ay + 62, { px: 27, w: 800 });
        p.text(M.nextTxt, rx + rw, ay + 60, { px: 21, w: 700, c: C.sub, align: 'right', max: rw - 130, min: 14 });
        p.bar(rx, ay + 78, rw, 14, M.prog, rkc);
        p.text(L('ダメージ約+' + Math.max(1, Math.round(M.step * 100)) + '%で偏差値+1', 'About +' + Math.max(1, Math.round(M.step * 100)) + '% damage = +1 score'), rx, ay + 122, { px: 20, w: 500, c: C.sub, max: rw, min: 14 });
      }
      var cy = ay + E + 18, chx = ix, chips = [[M.topTxt, C.gold, '#0e1220'], [M.posTxt, C.panel2, C.text]];
      if (rw < 300) chips.push([M.nextTxt, C.panel2, C.sub]);
      chips.forEach(function (c) {
        var cw = Math.min(p.width(c[0], 23, 800) + 34, ix + iw - chx); if (cw < 80) return;
        p.rr(chx, cy, cw, 46, 23, c[1]); p.text(c[0], chx + cw / 2, cy + 32, { px: 23, w: 800, c: c[2], align: 'center', max: cw - 22, min: 14 }); chx += cw + 10;
      });
      /* 3つのライン（高さに余裕があるときは枠、無いときは1行） */
      var kTile = h >= 860, kh = kTile ? 126 : 40, ky = Y + h - 24 - kh;
      var K = [[L('世代の中央値', 'Gen. median'), M.med], [L('上位25%ライン', 'Top 25% line'), M.p75], [L('上位10%ライン', 'Top 10% line'), M.p90]], kw = (iw - 24) / 3;
      K.forEach(function (k3, n) {
        var bx = ix + n * (kw + 12), sb = M.kpiSub(k3[1]);
        if (kTile) {
          p.rr(bx, ky, kw, kh, 16, C.panel2);
          p.text(k3[0], bx + 18, ky + 36, { px: 21, w: 700, c: C.sub, max: kw - 36, min: 14 });
          p.text(M.fmt.M(k3[1]), bx + 18, ky + 80, { px: 36, w: 800, max: kw - 36 });
          p.text(sb.t, bx + 18, ky + 110, { px: 20, w: 800, c: sb.ok ? C.good : C.gold, max: kw - 36, min: 13 });
        } else {
          var a = p.text([L('中央値', 'Median'), L('上位25%', 'Top 25%'), L('上位10%', 'Top 10%')][n], bx, ky + 28, { px: 20, w: 700, c: C.sub }) + 8;
          a += p.text(M.fmt.M(k3[1]), bx + a, ky + 28, { px: 24, w: 800 }) + 10;
          p.text(sb.t, bx + a, ky + 28, { px: 20, w: 800, c: sb.ok ? C.good : C.gold, max: kw - a, min: 15 });
        }
      });
      /* 分布図 */
      var by = cy + 46 + 22, bh = ky - 20 - by;
      x.fillStyle = C.line; x.fillRect(ix, by - 10, iw, 2);
      p.text(G + L('の分布とあなたの位置', ': distribution and you'), ix, by + 26, { px: 22, w: 800, max: iw - 330 });
      var lgx = ix + iw;
      lgx -= p.text(L('目安の線', 'Guide curve'), lgx, by + 25, { px: 19, w: 500, c: C.sub, align: 'right' }); x.fillStyle = '#9fb0d8'; x.fillRect(lgx - 40, by + 16, 30, 4); lgx -= 58;
      lgx -= p.text(L('実際の人数', 'Players'), lgx, by + 25, { px: 19, w: 500, c: C.sub, align: 'right' }); p.rr(lgx - 30, by + 7, 20, 20, 5, '#3d4a73');
      var pt = by + 150, pb = by + bh - 112, ph = pb - pt;
      var SX = function (sc) { return ix + (Math.min(80, Math.max(20, sc)) - 20) / 60 * iw; };
      var curve = function (sc) { var z = (sc - 50) / 10; return M.n * 0.5 * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI); };
      var maxY = curve(50); M.hist.forEach(function (b) { if (b.n > maxY) maxY = b.n; }); maxY *= 1.1;
      var myBin = Math.min(11, Math.max(0, Math.floor((M.score - 20) / 5)));
      M.hist.forEach(function (b, n) { if (!b.n) return; var hh = Math.max(3, b.n / maxY * ph); p.rr(SX(b.lo) + 3, pb - hh, iw * 5 / 60 - 6, hh, 6, n === myBin ? C.gold : '#3d4a73'); });
      x.beginPath(); for (var sc = 20; sc <= 80; sc++) { var cxp = SX(sc), cyp = pb - curve(sc) / maxY * ph; sc === 20 ? x.moveTo(cxp, cyp) : x.lineTo(cxp, cyp); }
      x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#9fb0d8'; x.stroke();
      x.fillStyle = C.line; x.fillRect(ix, pb, iw, 2);
      var mks = [[L('中央値', 'Median'), M.med], [L('上位25%', 'Top 25%'), M.p75], [L('上位10%', 'Top 10%'), M.p90]].map(function (a) { return { lb: a[0], x: SX(M.scoreOf(a[1])) }; }).sort(function (a, b) { return a.x - b.x; }), prevM = null;
      var ux = SX(M.score);
      mks.forEach(function (a) {
        a.low = !!(prevM && a.x - prevM.x < 120 && !prevM.low); prevM = a;
        x.save(); x.strokeStyle = C.sub; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(a.x, pt - (a.low ? 8 : 32)); x.lineTo(a.x, pb); x.stroke(); x.restore();
        var near = Math.abs(a.x - ux) < 62, al = near ? (a.x >= ux ? 'left' : 'right') : a.x < ix + 60 ? 'left' : a.x > ix + iw - 60 ? 'right' : 'center';
        p.text(a.lb, a.x + (near ? (a.x >= ux ? 8 : -8) : 0), pt - (a.low ? 15 : 39), { px: 20, w: 700, c: C.sub, align: al });
      });
      var uy = pb - curve(Math.min(80, Math.max(20, M.score))) / maxY * ph, ul = L('あなた ', 'You ') + M.fmt.M(M.dmg), uw = p.width(ul, 25, 800) + 34, ulx = Math.min(ix + iw - uw, Math.max(ix, ux - uw / 2));
      x.fillStyle = C.gold; x.fillRect(ux - 2, pt - 66, 4, pb - pt + 66);
      p.rr(ulx, pt - 110, uw, 46, 23, C.gold); p.text(ul, ulx + uw / 2, pt - 78, { px: 25, w: 800, c: '#0e1220', align: 'center' });
      x.beginPath(); x.arc(ux, uy, 10, 0, 7); x.fillStyle = C.gold; x.fill(); x.lineWidth = 4; x.strokeStyle = C.panel; x.stroke();
      [30, 40, 50, 60, 70].forEach(function (v) { p.text(String(v), SX(v), pb + 32, { px: 23, w: 800, align: 'center' }); p.text(M.fmt.M(M.dmgAt(v)), SX(v), pb + 58, { px: 19, w: 500, c: C.sub, align: 'center' }); });
      p.text(L('偏差値', 'Score'), ix, pb + 32, { px: 18, w: 500, c: C.sub });
      RK_ALL.forEach(function (r) {
        var on = r[0] === M.rk.k, rx2 = SX(r[1]) + 2, rw2 = SX(r[2]) - SX(r[1]) - 4, col = RANK_C[r[0]];
        x.globalAlpha = on ? 1 : .28; p.rr(rx2, pb + 74, rw2, 34, 8, col); x.globalAlpha = 1;
        p.text(r[0], rx2 + rw2 / 2, pb + 99, { px: 21, w: 800, c: on ? '#0e1220' : C.text, align: 'center' });
      });
    }

    /* 集計が無い世代: 偏差値の代わりに、ダメージの出やすさの図 */
    function distPanel(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2;
      ttl(L('集結1回のダメージの出やすさ', 'How damage per rally is distributed'), ix, Y + 52, iw);
      var note = d.gen ? L('第' + d.gen + '世代の偏差値は、利用データがそろい次第ここに表示されます。', 'The Gen ' + d.gen + ' score will appear here once enough usage data is collected.') : '';
      var nl = note ? p.wrap(note, iw, 20, 500, 2) : [];
      p.lines(nl, ix, Y + h - 24 - (nl.length - 1) * 28, 28, { px: 20, w: 500, c: C.dim });
      var ds = d.dist; if (!ds) { p.text(L('確率で発動するスキルが無いため、ダメージは毎回ほぼ同じです。', 'No chance-based skills: damage is nearly the same every rally.'), ix, Y + 110, { px: 23, w: 500, c: C.sub, max: iw }); return; }
      var cw3 = (iw - 24) / 3, ty = Y + 78;
      [[L('下振れライン', 'Unlucky line'), ds.p5, C.lo], [L('ふつう（中央値）', 'Typical (median)'), ds.p50, C.text], [L('上振れライン', 'Lucky line'), ds.p95, C.hi]].forEach(function (t3, n) {
        var bx = ix + n * (cw3 + 12); p.rr(bx, ty, cw3, 96, 16, C.panel2);
        p.text(t3[0], bx + 18, ty + 36, { px: 21, w: 700, c: t3[2], max: cw3 - 36, min: 14 }); p.text(fmt(t3[1]), bx + 18, ty + 78, { px: 31, w: 800, max: cw3 - 36 });
      });
      var gBot = Y + h - 24 - nl.length * 28 - 86, gTop = Math.max(ty + 96 + 70, gBot - 440), dens = ds.dens, nb = dens.length, bw = (ds.x1 - ds.x0) / nb;
      var sx = function (v) { return ix + (v - ds.x0) / (ds.x1 - ds.x0) * iw; }, sy = function (v) { return gBot - v / ds.max * (gBot - gTop); };
      var area = function (a, b, col, al) {
        x.beginPath(); var first = true, lastX = 0;
        for (var j = 0; j < nb; j++) { var v = ds.x0 + (j + .5) * bw; if (v < a || v > b) continue; var XX = sx(v); if (first) { x.moveTo(XX, gBot); first = false; } x.lineTo(XX, sy(dens[j])); lastX = XX; }
        if (first) return; x.lineTo(lastX, gBot); x.closePath(); x.globalAlpha = al; x.fillStyle = col; x.fill(); x.globalAlpha = 1;
      };
      area(ds.x0, ds.x1, C.sub, .22); area(ds.p5, ds.p95, C.brand, .6);
      x.beginPath(); for (var i = 0; i < nb; i++) { var XX = sx(ds.x0 + (i + .5) * bw), YY = sy(dens[i]); i ? x.lineTo(XX, YY) : x.moveTo(XX, YY); }
      x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#ffc08f'; x.stroke(); x.fillStyle = C.line; x.fillRect(ix, gBot, iw, 2);
      var mark = function (v, col, lab) {
        var XX = sx(Math.min(ds.x1, Math.max(ds.x0, v))), al = XX < ix + 70 ? 'left' : XX > ix + iw - 70 ? 'right' : 'center';
        x.fillStyle = col; x.fillRect(XX - 1.5, gTop - 8, 3, gBot - gTop + 18);
        p.text(fmtM(v), XX, gBot + 40, { px: 24, w: 800, c: col, align: al }); p.text(lab, XX, gBot + 66, { px: 19, w: 700, c: col, align: al });
      };
      mark(ds.p5, C.lo, L('下振れ', 'Unlucky')); mark(ds.p95, C.hi, L('上振れ', 'Lucky'));
      var ex2 = sx(Math.min(ds.x1, Math.max(ds.x0, d.score)));
      x.save(); x.strokeStyle = C.gold; x.lineWidth = 3; x.setLineDash([8, 7]); x.beginPath(); x.moveTo(ex2, gTop - 8); x.lineTo(ex2, gBot); x.stroke(); x.restore();
      p.text(L('期待値 ', 'Expected ') + fmtM(d.score), ex2, gTop - 20, { px: 24, w: 800, c: C.gold, align: 'center' });
    }

    /* 要素別の位置 */
    function factors(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2, tw = ttl(L('要素別の位置', 'Position by factor'), ix, Y + 52);
      p.text(L('同じ世代の中での位置', 'within your generation'), ix + iw, Y + 50, { px: 20, w: 500, c: C.sub, align: 'right', max: iw - tw - 20, min: 13 });
      var con = FS.weak ? L('いちばん差がついているのは「' + FS.weak.name.replace(/（.*$/, '') + '」です。', 'The biggest gap is in ' + FS.weak.name.replace(/\s*\(.*$/, '').toLowerCase() + '.') : L('比べられる要素は、どれも世代の真ん中以上です。', 'Every comparable factor is at or above the middle of your generation.');
      var rows = FS.rows.slice(0, 4), rh = Math.min(104, (h - 74 - 50) / rows.length), det = rh >= 84;
      rows.forEach(function (r, n) {
        var fy = Y + 74 + n * rh, col = r.weak ? C.warn : C.hi, nm = r.name.replace(/（.*$/, '').replace(/\s*\(.*$/, '');
        if (n) { x.fillStyle = C.line; x.fillRect(ix, fy, iw, 2); }
        if (r.p == null) { p.text(nm, ix, fy + 36, { px: 25, w: 800, max: iw * .4 }); p.text(L('比べるには実際の数を入力', 'enter your real numbers to compare'), ix + iw, fy + 35, { px: 19, w: 500, c: C.sub, align: 'right', max: iw * .56, min: 12 }); return; }
        var tw2 = p.text(M.fmt.top(100 - r.p), ix + iw, fy + 36, { px: 24, w: 800, c: col, align: 'right' });
        var nw = p.text(nm, ix, fy + 36, { px: 25, w: 800, max: iw - tw2 - (r.weak ? 112 : 16), min: 16 });
        if (r.weak) { var wl = L('伸びしろ', 'Grow'), ww = p.width(wl, 18, 800) + 20; p.rr(ix + nw + 10, fy + 12, ww, 30, 15, C.warn); p.text(wl, ix + nw + 10 + ww / 2, fy + 34, { px: 18, w: 800, c: '#0e1220', align: 'center' }); }
        p.bar(ix, fy + 48, iw, 11, r.p / 100, col);
        if (det) p.text(r.det, ix, fy + 84, { px: 19, w: 500, c: C.sub, max: iw, min: 12 });
      });
      p.text(con, ix, Y + h - 22, { px: 21, w: 700, c: FS.weak ? C.warn : C.good, max: iw, min: 13 });
    }

    /* 集計が無い世代: 要素別の代わりに、兵種別のダメージとスキル・装備の効果 */
    function breakdown(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2, tot = (d.per.inf + d.per.lan + d.per.mks) || 1;
      ttl(L('兵種別のダメージ', 'Damage by troop type'), ix, Y + 52, iw);
      var half = (h - 74) / 2, rh = Math.min(60, (half - 6) / 3);
      ['inf', 'lan', 'mks'].forEach(function (c, n) {
        var ry = Y + 70 + n * rh, cc = CLS[c], pc = d.per[c] / tot * 100;
        p.text(cc[0], ix, ry + 30, { px: 23, w: 800, c: cc[1], max: 120 });
        var vw = p.text((pc >= 10 || pc === 0 ? Math.round(pc) : pc.toFixed(1)) + '%', ix + iw, ry + 30, { px: 23, w: 800, c: cc[1], align: 'right' });
        var nw2 = p.text(fmt(d.per[c]), ix + iw - 86, ry + 30, { px: 23, w: 800, align: 'right' });
        p.bar(ix + 130, ry + 14, Math.max(40, iw - 130 - 86 - nw2 - 16), 14, d.per[c] / tot, cc[1]);
      });
      var my0 = Y + 74 + half; x.fillStyle = C.line; x.fillRect(ix, my0 - 4, iw, 2);
      p.text(L('スキル・装備の効果', 'Skill & gear effect'), ix, my0 + 36, { px: 24, w: 800, max: iw });
      var muls = [[L('集結主スキル', 'Leader skills'), d.mL], [L('参加者スキル', 'Joiner skills'), d.mJ], [L('罠・専用装備', 'Trap & gear'), d.mX]], mx = Math.max(2, d.mL || 0, d.mJ || 0, d.mX || 0), mh = Math.min(56, (half - 50) / 3);
      muls.forEach(function (m2, n) {
        var my = my0 + 46 + n * mh, v = m2[1] || 1;
        p.text(m2[0], ix, my + 30, { px: 22, w: 700, c: C.sub, max: 170 });
        p.text('×' + v.toFixed(2), ix + iw, my + 31, { px: 26, w: 800, align: 'right' });
        p.bar(ix + 184, my + 15, Math.max(40, iw - 184 - 110), 12, v > 1 ? Math.log(v) / Math.log(mx) : 0.02, C.gold);
      });
    }

    /* 基本ステータス（顔ぶれ・兵種別の割合・スキル倍率も小さく入れる） */
    function status(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2, tot = (d.per.inf + d.per.lan + d.per.mks) || 1;
      ttl(L('基本ステータス', 'Base stats'), ix, Y + 52, 260);
      /* 顔ぶれ（右上に小さく。集結主は大きめ、参加者は小さめ） */
      var narrow = iw < 700, fxr = narrow ? ix + 7 * 62 : ix + iw, fy = narrow ? Y + 104 : Y + 44;
      d.joiners.slice(0, 4).reverse().forEach(function (hh) { face(x, imgs[hh.id], fxr - 24, fy, 24, (CLS[hh.cls] || [0, C.line])[1], hh.name); fxr -= 54; });
      if (d.joiners.length) fxr -= 12;
      d.leaders.slice(0, 3).reverse().forEach(function (hh) { face(x, imgs[hh.id], fxr - 30, fy, 30, (CLS[hh.cls] || [0, C.line])[1], hh.name); fxr -= 66; });
      /* 値の一覧（2列） */
      var kv = [[L('兵種Tier・火晶', 'Tier · Fire Crystal'), d.tier + L('・', ' · ') + String(d.fc).replace(/\(.*$/, '').replace(/（.*$/, '')], [L('兵士の合計', 'Total troops'), fmt(num(d.f.totalTroops))],
        [L('比率（盾:槍:弓）', 'Ratio (Inf:Lan:Mks)'), [d.f.rI, d.f.rL, d.f.rM].map(function (v) { return v === '' || v == null ? '—' : v; }).join(' : ')],
        [L('部隊 攻撃・殺傷', 'Troop Atk · Leth'), '+' + fmt(num(d.f.teamAtk)) + '% / +' + fmt(num(d.f.teamLeth)) + '%'],
        [L('スキル・装備の効果', 'Skill & gear'), '×' + (d.mL || 1).toFixed(2) + ' ×' + (d.mJ || 1).toFixed(2) + ' ×' + (d.mX || 1).toFixed(2)]].concat(d.extras);
      var cols = narrow ? 1 : 2, top = narrow ? Y + 146 : Y + 84, barH = 58, RH = 41, rowsMax = Math.max(1, Math.floor((h - (top - Y) - barH - 8) / RH)), n = Math.min(kv.length, rowsMax * cols), cwk = (iw - (cols - 1) * 36) / cols;
      for (var i = 0; i < n; i++) {
        var cxk = ix + (i % cols) * (cwk + 36), ky = top + Math.floor(i / cols) * RH;
        x.fillStyle = C.line; x.fillRect(cxk, ky, cwk, 2);
        var vw = p.text(kv[i][1], cxk + cwk, ky + 29, { px: 23, w: 800, align: 'right', max: cwk * .6, min: 14 });
        p.text(kv[i][0], cxk, ky + 28, { px: 20, w: 700, c: C.sub, max: cwk - vw - 14, min: 13 });
      }
      /* 兵種別のダメージの割合 */
      var by = Y + h - barH + 2, acc = 0, lbw = p.text(L('兵種別ダメージ', 'Damage share'), ix, by + 27, { px: 20, w: 700, c: C.sub }) + 16, bw = iw - lbw;
      x.save(); p.rr(ix + lbw, by + 4, bw, 32, 10, C.panel2); x.clip();
      ['inf', 'lan', 'mks'].forEach(function (c) {
        var ww = bw * d.per[c] / tot, pc = d.per[c] / tot * 100; x.fillStyle = CLS[c][1]; x.fillRect(ix + lbw + acc, by + 4, Math.max(0, ww - 3), 32);
        if (ww > 84) p.text(CLS[c][2] + ' ' + (pc >= 10 ? Math.round(pc) : pc.toFixed(1)) + '%', ix + lbw + acc + ww / 2, by + 28, { px: 20, w: 800, c: '#0e1220', align: 'center' });
        acc += ww;
      });
      x.restore();
    }

    /* つぎに強化すると伸びるもの */
    function advice(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2;
      ttl(L('つぎに強化すると伸びるもの', 'What to upgrade next'), ix, Y + 52, iw);
      var two = iw < 620, rh = two ? 84 : 50, n = Math.min(d.advice.length, Math.floor((h - 70 - 4) / rh));
      for (var i = 0; i < n; i++) {
        var a = d.advice[i], ay = Y + 70 + i * rh;
        if (i) { x.fillStyle = C.line; x.fillRect(ix, ay, iw, 2); }
        p.rr(ix, ay + rh / 2 - 19, 38, 38, 19, i ? C.panel2 : C.good); p.text(String(i + 1), ix + 19, ay + rh / 2 + 8, { px: 22, w: 800, c: i ? C.text : '#0e1220', align: 'center' });
        var gw = p.text(a.g, ix + iw, ay + rh / 2 + 11, { px: 31, w: 800, c: C.good, align: 'right' });
        if (two) { var ls = p.wrap(a.t, iw - 54 - gw - 16, 22, 500, 2); p.lines(ls, ix + 54, ay + rh / 2 - (ls.length - 1) * 15 + 8, 30, { px: 22, w: 500 }); }
        else p.text(a.t, ix + 54, ay + rh / 2 + 8, { px: 23, w: 500, max: iw - 54 - gw - 16, min: 19 });
      }
      if (!d.advice.length) p.text(L('いまの設定で、大きく伸びる一手は見つかりませんでした。', 'No single change gives a large gain with the current setup.'), ix, Y + 104, { px: 22, w: 500, c: C.sub, max: iw, min: 14 });
    }

    /* グレッグの総評（入るだけ。順番は画面と同じ） */
    function greg(X, Y, w, h) {
      panel(X, Y, w, h);
      var ix = X + IN, iw = w - IN * 2, gi = imgs._greg, tx = ix;
      if (gi) { var gh = 78, gw = Math.round(gh * gi.naturalWidth / gi.naturalHeight); try { x.drawImage(gi, ix - 6, Y + 8, gw, gh); } catch (_) {} tx = ix + gw + 4; }
      ttl(L('グレッグの総評', 'Greg\u2019s summary'), tx, Y + 56, ix + iw - tx);
      var ny = Y + 86, bottom = Y + h - 12, main = d.notes.filter(function (nn) { return nn.c !== 'sub' && !nn.dup; }).concat(d.notes.filter(function (nn) { return nn.c !== 'sub' && nn.dup; }));
      for (var i = 0; i < main.length; i++) {
        var ls = p.wrap(main[i].t, iw - 34, 22, 500, iw < 620 ? 3 : 2), bh = ls.length * 31 + 8;
        if (ny + bh > bottom) break;
        x.fillStyle = main[i].c === 'good' ? C.good : main[i].c === 'warn' ? C.warn : C.lo; x.beginPath(); x.arc(ix + 9, ny + 15, 8, 0, 7); x.fill();
        p.lines(ls, ix + 34, ny + 23, 31, { px: 22, w: 500 }); ny += bh + 4;
      }
    }

    function footer(Y) {
      var pad = wide ? 36 : 40;
      p.text('whitesim-lab.com', pad, Y, { px: 28, w: 800 });
      p.text(L('計算による予測値です。偏差値・順位はこのツールの利用データから出した目安で、公式のランキングではありません。', 'Estimated by calculation. Score and position are estimates from this tool\u2019s usage data, not an official ranking.'), CWd - pad, Y - 2, { px: 18, w: 500, c: C.dim, align: 'right', max: CWd - pad * 2 - 290, min: 12 });
    }

    if (wide) {
      /* 横長（1920×1080）: 左=結果とステータスと総評 ／ 中央=偏差値と分布図 ／ 右=要素別と強化候補 */
      header(84);
      var y0 = 108, H = 912, g = 20, A = [36, 548], B = [604, 740], Cc = [1364, 520];
      damage(A[0], y0, A[1], 204);
      status(A[0], y0 + 204 + g, A[1], 382);
      greg(A[0], y0 + 204 + 382 + g * 2, A[1], H - 204 - 382 - g * 2);
      if (M) position(B[0], y0, B[1], H); else distPanel(B[0], y0, B[1], H);
      if (FS) factors(Cc[0], y0, Cc[1], 430); else breakdown(Cc[0], y0, Cc[1], 430);
      advice(Cc[0], y0 + 430 + g, Cc[1], H - 430 - g);
      footer(1056);
    } else {
      /* 縦長（1080×2340）: 上から 結果 → 偏差値と分布図 → 要素別 → ステータス → 強化候補 → 総評 */
      header(108);
      var px0 = 40, pw = 1000, yy = 132, gg = 18;
      damage(px0, yy, pw, 204); yy += 204 + gg;
      if (M) position(px0, yy, pw, 764); else distPanel(px0, yy, pw, 764); yy += 764 + gg;
      if (FS) factors(px0, yy, pw, 348); else breakdown(px0, yy, pw, 348); yy += 348 + gg;
      status(px0, yy, pw, 276); yy += 276 + gg;
      advice(px0, yy, pw, 228); yy += 228 + gg;
      greg(px0, yy, pw, 2340 - 62 - yy - 4);
      footer(2340 - 24);
    }
  }

  function loadImg(src) { return new Promise(function (res) { if (!src) return res(null); var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; }); }
  function timeout(pr, ms) { return Promise.race([pr, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }

  /* 画像を作る: ①文字を集める空描き → ②フォントと顔画像を待つ → ③本描き */
  function build(mode) {
    mode = SIZE[mode] ? mode : 'tall';
    var d = collect(), ids = d.leaders.concat(d.joiners).map(function (hh) { return hh.id; });
    var cv = D.createElement('canvas'); cv.width = SIZE[mode][0]; cv.height = SIZE[mode][1];
    var x = cv.getContext('2d'), texts = [];
    draw(x, d, {}, texts, mode);
    var all = texts.join(''), jobs = [];
    if (D.fonts && D.fonts.load) [500, 700, 800].forEach(function (wt) { try { jobs.push(D.fonts.load(wt + ' 30px "Noto Sans JP"', all)); } catch (_) {} });
    var imgs = {};
    ids.forEach(function (id) { var src = W.WOS_heroImg && W.WOS_heroImg(id); jobs.push(loadImg(src).then(function (im) { imgs[id] = im; })); });
    jobs.push(loadImg('/assets/icon-192.png').then(function (im) { imgs._logo = im; }));
    jobs.push(loadImg('/assets/img/greg-bust.webp?v=130').then(function (im) { imgs._greg = im; }));
    return timeout(Promise.all(jobs.map(function (j) { return Promise.resolve(j).catch(function () {}); })), 4000).then(function () {
      draw(x, d, imgs, [], mode);
      return new Promise(function (res) {
        /* 表示は data: で（広告を外したページの CSP は img-src に blob: を含まない）。保存は blob: の方が大きい画像でも確実 */
        var data = cv.toDataURL('image/png');
        if (cv.toBlob) cv.toBlob(function (b) { res({ canvas: cv, blob: b, src: data, url: b ? URL.createObjectURL(b) : data, mode: mode }); }, 'image/png');
        else res({ canvas: cv, blob: null, src: data, url: data, mode: mode });
      });
    });
  }

  /* ---------- プレビュー（内容を見てから保存する） ---------- */
  var ov, cur = null, opener = null, mode = 'tall';
  var CSS = 'html.rc-lock{overflow:hidden}'
    + '#rcOverlay{position:fixed;left:0;top:0;right:0;bottom:0;z-index:1300;display:none;background:rgba(8,10,18,.97);flex-direction:column}'
    + '#rcOverlay.show{display:flex}'
    + '#rcOverlay .rc-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;color:#fff}'
    + '#rcOverlay .rc-head b{font-size:16px;font-weight:800}'
    + '#rcOverlay .rc-head span{display:block;font-size:12px;color:#aab3cc;font-weight:500;margin-top:1px}'
    + '#rcOverlay .rc-x{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:6px 14px;white-space:nowrap;border:1px solid rgba(255,255,255,.35);border-radius:999px;color:#fff;font-size:13.5px;font-weight:700;text-decoration:none;cursor:pointer}'
    + '#rcOverlay .rc-body{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:0 10px 10px;display:flex;align-items:center;justify-content:center}'
    + '#rcOverlay .rc-body img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.5);cursor:zoom-in}'
    + '#rcOverlay .rc-body.zoom{display:block}#rcOverlay .rc-body.zoom img{max-width:none;max-height:none;cursor:zoom-out}'
    + '#rcOverlay .rc-acts{display:flex;gap:8px;flex:none}'
    + '#rcOverlay .rc-wait{color:#dfe4f2;font-size:14px;padding:80px 0;text-align:center}'
    + '#rcOverlay .rc-foot{flex:none;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));background:#141826;border-top:1px solid rgba(255,255,255,.1)}'
    + '#rcOverlay .rc-btns{display:flex;gap:10px;max-width:640px;margin:0 auto}'
    + '#rcOverlay .rc-save{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:50px;border-radius:12px;background:#ff8a3d;color:#1a1208;font-size:16px;font-weight:800;text-decoration:none;cursor:pointer}'
    + '#rcOverlay .rc-save[aria-disabled="true"]{opacity:.45;pointer-events:none}'
    + '#rcOverlay .rc-close{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 20px;border-radius:12px;border:1px solid rgba(255,255,255,.3);color:#fff;font-size:15px;font-weight:700;text-decoration:none;cursor:pointer}'
    + '#rcOverlay .rc-msg{max-width:760px;margin:8px auto 0;font-size:12.5px;line-height:1.6;color:#aab3cc;text-align:center;min-height:1.6em}'
    + '#rcOverlay .rc-msg.ok{color:#4fe0a8;font-weight:700}';
  function ensure() {
    if (ov) return;
    var st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
    ov = D.createElement('div'); ov.id = 'rcOverlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'rcTitle');
    ov.innerHTML = '<div class="rc-head"><div><b id="rcTitle"></b><span id="rcSub"></span></div><div class="rc-acts"><a role="button" tabindex="0" class="rc-x" id="rcMode"></a><a role="button" tabindex="0" class="rc-x" id="rcX"></a></div></div>'
      + '<div class="rc-body" id="rcBody"></div>'
      + '<div class="rc-foot"><div class="rc-btns"><a role="button" tabindex="0" class="rc-save" id="rcSave" aria-disabled="true"></a><a role="button" tabindex="0" class="rc-close" id="rcClose"></a></div><p class="rc-msg" id="rcMsg"></p></div>';
    D.body.appendChild(ov);
    var key = function (fn) { return function (e) { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); fn(); }; };
    ['rcX', 'rcClose'].forEach(function (id) { el(id).addEventListener('click', key(close)); el(id).addEventListener('keydown', key(close)); });
    el('rcSave').addEventListener('click', key(save)); el('rcSave').addEventListener('keydown', key(save));
    el('rcMode').addEventListener('click', key(flip)); el('rcMode').addEventListener('keydown', key(flip));
    el('rcBody').addEventListener('click', function (e) {
      if (e.target.tagName !== 'IMG') return;
      var b = el('rcBody'), r = e.target.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, on = !b.classList.contains('zoom');
      if (on && r.width >= e.target.naturalWidth - 4) return;
      b.classList.toggle('zoom', on);
      var r2 = e.target.getBoundingClientRect();
      if (on) { b.scrollLeft = Math.max(0, fx * r2.width - b.clientWidth / 2); b.scrollTop = Math.max(0, fy * r2.height - b.clientHeight / 2); }
      else b.scrollTop = Math.max(0, fy * r2.height - b.clientHeight / 2);
      hint();
    });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('show')) close(); });
  }
  function hint() {
    var z = el('rcBody').classList.contains('zoom'), m = el('rcMsg'); m.className = 'rc-msg';
    m.textContent = z ? L('画像を押すと全体表示に戻ります。', 'Tap the image to fit it to the screen again.') : L('画像を押すと拡大できます。内容を確認してから保存してください。', 'Tap the image to zoom in. Check it, then save.');
  }
  function labels() {
    el('rcTitle').textContent = L('リザルト画像', 'Result image');
    el('rcSub').textContent = L('この内容で保存できます', 'This is what will be saved');
    el('rcX').textContent = L('閉じる', 'Close'); el('rcClose').textContent = L('保存しない', 'Don\u2019t save');
    el('rcSave').textContent = L('この画像を保存する', 'Save this image');
    el('rcMode').textContent = mode === 'wide' ? L('縦長にする', 'Portrait') : L('横長にする', 'Landscape');
  }
  /* 画像を作ってプレビューに出す（開いたとき・縦横を切り替えたとき） */
  function render() {
    labels();
    var body = el('rcBody'); body.classList.remove('zoom');
    body.innerHTML = '<p class="rc-wait">' + L('画像を作成しています…', 'Creating the image…') + '</p>';
    el('rcSave').setAttribute('aria-disabled', 'true'); el('rcMsg').textContent = ''; el('rcMsg').className = 'rc-msg';
    if (cur && cur.blob) { try { URL.revokeObjectURL(cur.url); } catch (_) {} } cur = null;
    var want = mode;
    build(want).then(function (r) {
      if (!ov.classList.contains('show') || want !== mode) { if (r.blob) URL.revokeObjectURL(r.url); return; }
      cur = r; body.innerHTML = '';
      var im = new Image(); im.alt = L('リザルト画像', 'Result image'); im.width = r.canvas.width; im.height = r.canvas.height; im.src = r.src; body.appendChild(im); body.scrollTop = 0;
      el('rcSave').setAttribute('aria-disabled', 'false'); hint();
    }).catch(function () {
      body.innerHTML = '<p class="rc-wait">' + L('画像を作成できませんでした。ページを読み込み直してもう一度お試しください。', 'Could not create the image. Reload the page and try again.') + '</p>';
    });
  }
  function open() {
    ensure(); opener = D.activeElement;
    /* パソコンなど横に広い画面では横長、スマホでは縦長（スクリーンショットと同じ形）から始める */
    mode = (W.innerWidth >= 900 && W.innerWidth > W.innerHeight) ? 'wide' : 'tall';
    ov.classList.add('show'); D.documentElement.classList.add('rc-lock');
    render();
  }
  function flip() { mode = mode === 'wide' ? 'tall' : 'wide'; render(); }
  function close() {
    if (!ov) return; ov.classList.remove('show'); D.documentElement.classList.remove('rc-lock'); el('rcBody').innerHTML = '';
    if (cur && cur.blob) { try { URL.revokeObjectURL(cur.url); } catch (_) {} } cur = null;
    try { opener && opener.focus(); } catch (_) {}
  }
  function save() {
    if (!cur) return;
    try {
      var a = D.createElement('a'); a.href = cur.url; a.download = 'whitesim-bear-hunt-report' + (cur.mode === 'wide' ? '-wide' : '') + '.png'; a.style.display = 'none';
      D.body.appendChild(a); a.click(); D.body.removeChild(a);
      try { W.WOS_TRACK && W.WOS_TRACK('download_image'); } catch (_) {}
    } catch (_) {}
    var m = el('rcMsg'); m.className = 'rc-msg ok';
    m.textContent = L('保存しました。保存されていないときは、画像を長押し（パソコンは右クリック）して保存してください。', 'Saved. If it did not save, long-press (or right-click) the image to save it.');
  }

  function init() {
    var btn = el('shareImg'); if (!btn) return;
    btn.onclick = function () {
      var ok = false; try { ok = !!(W.P && el('totalDmg') && num(el('totalDmg').textContent) > 0 && isFinite(W.P('ev').score)); } catch (_) {}
      if (!ok) {
        var m = el('copyMsg'); if (m) { m.textContent = L('先に必須項目を入力してください。', 'Enter the required fields first.'); setTimeout(function () { m.textContent = ''; }, 2500); }
        return;
      }
      open();
    };
  }
  W.WOS_CARD = { build: build, open: open, close: close };
  if (D.readyState !== 'loading') init(); else D.addEventListener('DOMContentLoaded', init);
})();
