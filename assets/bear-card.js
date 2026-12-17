/* 熊狩シミュレーター: リザルト画像（v163・v164）
   「リザルト画像を作る」→ 大きなプレビューを開く → 内容を見てから「この画像を保存する」。
   画像は結果欄に出ている分析（期待値・ぶれ・世代内ポジション・次の目標・要素別の位置・編成と採用率・兵種別・倍率・ステータス・伸びる一手・グレッグの総評）を1枚にまとめる。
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
  var CW = 1080, PAD = 44, IW = CW - PAD * 2, PP = 36; /* 画像の幅・外側の余白・パネル内の余白 */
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
      var tx = sp.textContent.replace(/\s+/g, ' ').trim(); if (tx) d.notes.push({ t: tx, c: li.className || '' });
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
    p.panel = function (Y, h, X, w) { p.rr(X == null ? PAD : X, Y, w || IW, h, 26, C.panel); };
    p.title = function (s, X, Y) { p.text(s, X, Y, { px: 32, w: 800 }); };
    return p;
  }
  function face(x, img, cx, cy, r, ring, label) {
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath(); x.fillStyle = C.panel2; x.fill(); x.clip();
    if (img) { var s = Math.min(img.naturalWidth, img.naturalHeight); try { x.drawImage(img, (img.naturalWidth - s) / 2, 0, s, s, cx - r, cy - r, r * 2, r * 2); } catch (_) {} }
    else { x.fillStyle = C.sub; x.font = '800 ' + Math.round(r * .9) + 'px ' + FF; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(label || '?').slice(0, 1), cx, cy + 2); }
    x.restore();
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.lineWidth = 5; x.strokeStyle = ring || C.line; x.stroke();
  }

  /* ---------- 1枚の画像を描く（戻り値: 使った高さ） ---------- */
  function draw(x, d, imgs, texts) {
    var p = Pen(x, texts), y = 0, i;
    var CLS = { inf: [L('盾兵', 'Infantry'), C.inf], lan: [L('槍兵', 'Lancer'), C.lan], mks: [L('弓兵', 'Marksman'), C.mks] };
    x.fillStyle = C.bg; x.fillRect(0, 0, CW, 9000);

    /* 見出し */
    x.fillStyle = C.head; x.fillRect(0, 0, CW, 148);
    x.fillStyle = C.brand; x.fillRect(0, 148, CW, 4);
    if (imgs._logo) { x.save(); p.rr(PAD, 38, 72, 72, 18); x.clip(); x.drawImage(imgs._logo, PAD, 38, 72, 72); x.restore(); }
    var hx = PAD + (imgs._logo ? 94 : 0);
    p.text(L('ホワサバ ツールラボ', 'Whiteout Survival Tool Lab'), hx, 64, { px: 27, w: 700, c: C.sub });
    p.text(L('熊狩ダメージ 分析レポート', 'Bear Hunt Damage Report'), hx, 112, { px: 42, w: 800, max: 600 });
    var now = new Date(), ds = now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate();
    if (d.gen) {
      var gt = L('第' + d.gen + '世代', 'Gen ' + d.gen), gw = p.width(gt, 32, 800) + 44;
      p.rr(CW - PAD - gw, 30, gw, 56, 28, C.panel2, C.line); p.text(gt, CW - PAD - gw / 2, 69, { px: 32, w: 800, align: 'center' });
    }
    p.text(ds, CW - PAD, 122, { px: 27, w: 500, c: C.sub, align: 'right' });
    y = 152 + 28;

    /* ① 予測ダメージ＋ぶれ */
    var hasPos = !!(d.pos && d.pos.score), hasDist = !!d.dist;
    var h1 = 250 + (hasDist ? 150 + 358 : 0);
    p.panel(y, h1);
    var X0 = PAD + PP, numW = IW - PP * 2 - (hasPos ? 290 : 0);
    p.text(L('予測ダメージ（集結1回の期待値）', 'Estimated damage (expected, per rally)'), X0, y + 62, { px: 29, w: 700, c: C.sub, max: numW });
    p.text(fmt(d.score), X0 - 4, y + 190, { px: 132, w: 800, max: numW, min: 70 });
    if (hasPos) {
      var bx = CW - PAD - PP - 262, rc = RANK_C[d.pos.rank] || C.gold;
      p.rr(bx, y + 34, 262, 184, 22, C.panel2, C.line);
      p.text(L('第' + d.pos.gen + '世代の中で', 'Within Gen ' + d.pos.gen), bx + 131, y + 76, { px: 25, w: 700, c: C.sub, align: 'center', max: 238 });
      var sw = p.width(d.pos.score, 68, 800), lw = p.width(L('偏差値', 'Score'), 25, 700);
      p.text(L('偏差値', 'Score'), bx + 131 - (sw + lw + 10) / 2, y + 148, { px: 25, w: 700, c: C.sub });
      p.text(d.pos.score, bx + 131 - (sw + lw + 10) / 2 + lw + 10, y + 152, { px: 68, w: 800, c: rc });
      p.text(L('ランク', 'Rank ') + d.pos.rank + '・' + (d.pos.top || ''), bx + 131, y + 196, { px: 26, w: 700, align: 'center', max: 238 });
    }
    var yy = y + 250;
    if (hasDist) {
      var ds2 = d.dist, cw3 = (IW - PP * 2 - 28) / 3;
      [[L('下振れライン', 'Unlucky line'), ds2.p5, L('20回に1回はこれ以下', '1 in 20 falls below'), C.lo],
       [L('ふつう（中央値）', 'Typical (median)'), ds2.p50, L('2回に1回はこれ以上', 'Half land above'), C.text],
       [L('上振れライン', 'Lucky line'), ds2.p95, L('20回に1回はこれ以上', '1 in 20 goes above'), C.hi]].forEach(function (t3, n) {
        var bx3 = X0 + n * (cw3 + 14);
        p.rr(bx3, yy - 14, cw3, 136, 18, C.panel2);
        x.fillStyle = t3[3]; x.beginPath(); x.arc(bx3 + 30, yy + 18, 8, 0, 7); x.fill();
        p.text(t3[0], bx3 + 48, yy + 28, { px: 26, w: 700, c: t3[3], max: cw3 - 62 });
        p.text(fmt(t3[1]), bx3 + 22, yy + 76, { px: 38, w: 800, max: cw3 - 40 });
        p.text(t3[2], bx3 + 22, yy + 108, { px: 22, w: 500, c: C.sub, max: cw3 - 40, min: 18 });
      });
      yy += 150;
      /* 分布の山 */
      var gx = X0, gw2 = IW - PP * 2, gTop = yy + 92, gBot = yy + 278, dens = ds2.dens, nb = dens.length, bw = (ds2.x1 - ds2.x0) / nb;
      var sx = function (v) { return gx + (v - ds2.x0) / (ds2.x1 - ds2.x0) * gw2; }, sy = function (v) { return gBot - v / ds2.max * (gBot - gTop); };
      var area = function (a, b, col, al) {
        x.beginPath(); var first = true, lastX = 0;
        for (var j = 0; j < nb; j++) { var v = ds2.x0 + (j + .5) * bw; if (v < a || v > b) continue; var X = sx(v); if (first) { x.moveTo(X, gBot); first = false; } x.lineTo(X, sy(dens[j])); lastX = X; }
        if (first) return; x.lineTo(lastX, gBot); x.closePath(); x.globalAlpha = al; x.fillStyle = col; x.fill(); x.globalAlpha = 1;
      };
      area(ds2.x0, ds2.x1, C.sub, .22); area(ds2.p5, ds2.p95, C.brand, .6);
      x.beginPath(); for (i = 0; i < nb; i++) { var X = sx(ds2.x0 + (i + .5) * bw), Y = sy(dens[i]); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#ffc08f'; x.stroke();
      x.fillStyle = C.line; x.fillRect(gx, gBot, gw2, 2);
      var mark = function (v, col, dash, lab) {
        var X = sx(Math.min(ds2.x1, Math.max(ds2.x0, v)));
        x.save(); x.strokeStyle = col; x.lineWidth = 3; if (dash) x.setLineDash([8, 7]); x.beginPath(); x.moveTo(X, gTop - 8); x.lineTo(X, gBot + 10); x.stroke(); x.restore();
        var al = X < gx + 70 ? 'left' : X > gx + gw2 - 70 ? 'right' : 'center';
        p.text(fmtM(v), X, gBot + 42, { px: 26, w: 800, c: col, align: al });
        if (lab) p.text(lab, X, gBot + 70, { px: 21, w: 700, c: col, align: al });
      };
      mark(ds2.p5, C.lo, false, L('下振れ', 'Unlucky')); mark(ds2.p95, C.hi, false, L('上振れ', 'Lucky'));
      var ex2 = sx(Math.min(ds2.x1, Math.max(ds2.x0, d.score)));
      x.save(); x.strokeStyle = C.gold; x.lineWidth = 3; x.setLineDash([8, 7]); x.beginPath(); x.moveTo(ex2, gTop - 8); x.lineTo(ex2, gBot); x.stroke(); x.restore();
      p.text(L('期待値 ', 'Expected ') + fmtM(d.score), ex2, gTop - 20, { px: 26, w: 800, c: C.gold, align: ex2 < gx + 130 ? 'left' : ex2 > gx + gw2 - 130 ? 'right' : 'center' });
      p.text(L('ダメージの出やすさ', 'How likely each result is'), gx, yy + 22, { px: 24, w: 700, c: C.sub });
      p.text(L('色の濃い範囲に10回中9回', '9 in 10 rallies land in the shaded range'), gx + gw2, yy + 22, { px: 22, w: 500, c: C.sub, align: 'right', max: gw2 - 330 });
    }
    y += h1 + 24;

    /* ② 世代内ポジション分析（集計が出ている世代だけ） */
    var M = d.pos && d.pos.full ? d.pos.full : null;
    if (M) {
      var G = L('第' + M.gen + '世代', 'Gen ' + M.gen), rkc = M.rk.c, PW = IW - PP * 2, hA = 214, hB = 496, hC = 150, hP = 96 + hA + hB + hC + 86;
      p.panel(y, hP); var ptl = L('世代内ポジション分析', 'Position in your generation'); p.title(ptl, X0, y + 62);
      p.text(G + L('・利用データ ' + M.n + '人', ' · ' + M.n + ' players') + (M.upd ? L('・' + M.upd + ' 更新', ' · updated ' + M.upd) : ''), CW - PAD - PP, y + 60, { px: 22, w: 500, c: C.sub, align: 'right', max: PW - p.width(ptl, 32, 800) - 30, min: 15 });
      /* いまの位置 */
      var ay = y + 96;
      p.rr(X0, ay, 156, 156, 32, C.panel2, rkc);
      p.text(M.rk.k, X0 + 78, ay + (M.rk.k.length > 1 ? 104 : 110), { px: M.rk.k.length > 1 ? 76 : 96, w: 800, c: rkc, align: 'center' });
      p.text(G + L('の利用者の中で', ' players'), X0 + 184, ay + 30, { px: 24, w: 700, c: C.sub, max: 300 });
      var lbw = p.text(L('偏差値', 'Score'), X0 + 184, ay + 128, { px: 28, w: 700, c: C.sub });
      p.text(M.scoreTxt, X0 + 196 + lbw, ay + 134, { px: 90, w: 800, c: rkc });
      var RX2 = X0 + 548, RW = PW - 548;
      p.text(L('ランク', 'Rank ') + M.rk.k, RX2, ay + 34, { px: 30, w: 800 });
      p.text(M.nextTxt, RX2 + RW, ay + 32, { px: 23, w: 700, c: C.sub, align: 'right', max: RW - 150, min: 16 });
      p.bar(RX2, ay + 50, RW, 16, M.prog, rkc);
      var chx = RX2;
      [[M.topTxt, C.gold, '#0e1220'], [M.posTxt, C.panel2, C.text]].forEach(function (c) {
        var w = Math.min(p.width(c[0], 22, 800) + 32, RW - (chx - RX2));
        p.rr(chx, ay + 86, w, 46, 23, c[1]); p.text(c[0], chx + w / 2, ay + 117, { px: 22, w: 800, c: c[2], align: 'center', max: w - 22, min: 15 }); chx += w + 10;
      });
      p.lines(p.wrap(L('この世代では、ダメージが約' + Math.max(1, Math.round(M.step * 100)) + '%伸びるごとに偏差値が1上がります。', 'In this generation, about +' + Math.max(1, Math.round(M.step * 100)) + '% damage raises the score by 1.'), RW, 21, 500, 2), RX2, ay + 166, 30, { px: 21, w: 500, c: C.sub });
      /* 分布とあなたの位置 */
      var by2 = ay + hA, pt = by2 + 178, pb = by2 + 368, ph = pb - pt;
      x.fillStyle = C.line; x.fillRect(X0, by2 - 6, PW, 2);
      p.text(G + L('の分布とあなたの位置', ': distribution and you'), X0, by2 + 40, { px: 25, w: 800, max: PW - 380 });
      var lgx = X0 + PW;
      lgx -= p.text(L('目安の線', 'Guide curve'), lgx, by2 + 38, { px: 21, w: 500, c: C.sub, align: 'right' }); x.fillStyle = '#9fb0d8'; x.fillRect(lgx - 44, by2 + 28, 34, 4); lgx -= 64;
      lgx -= p.text(L('実際の人数', 'Players'), lgx, by2 + 38, { px: 21, w: 500, c: C.sub, align: 'right' }); p.rr(lgx - 32, by2 + 18, 22, 22, 5, '#3d4a73');
      var SX = function (sc) { return X0 + (Math.min(80, Math.max(20, sc)) - 20) / 60 * PW; };
      var curve = function (sc) { var z = (sc - 50) / 10; return M.n * 0.5 * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI); };
      var maxY = curve(50); M.hist.forEach(function (b) { if (b.n > maxY) maxY = b.n; }); maxY *= 1.12;
      var myBin = Math.min(11, Math.max(0, Math.floor((M.score - 20) / 5)));
      M.hist.forEach(function (b, n) { if (!b.n) return; var bh = Math.max(3, b.n / maxY * ph); p.rr(SX(b.lo) + 3, pb - bh, PW * 5 / 60 - 6, bh, 6, n === myBin ? C.gold : '#3d4a73'); });
      x.beginPath(); for (var sc = 20; sc <= 80; sc++) { var cxp = SX(sc), cyp = pb - curve(sc) / maxY * ph; sc === 20 ? x.moveTo(cxp, cyp) : x.lineTo(cxp, cyp); }
      x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#9fb0d8'; x.stroke();
      x.fillStyle = C.line; x.fillRect(X0, pb, PW, 2);
      var mks = [[L('中央値', 'Median'), M.med], [L('上位25%', 'Top 25%'), M.p75], [L('上位10%', 'Top 10%'), M.p90]].map(function (a) { return { lb: a[0], x: SX(M.scoreOf(a[1])) }; }).sort(function (a, b) { return a.x - b.x; }), prevM = null;
      mks.forEach(function (a) {
        a.low = !!(prevM && a.x - prevM.x < 130 && !prevM.low); prevM = a;
        x.save(); x.strokeStyle = C.sub; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(a.x, pt - (a.low ? 8 : 34)); x.lineTo(a.x, pb); x.stroke(); x.restore();
        p.text(a.lb, a.x, pt - (a.low ? 16 : 42), { px: 21, w: 700, c: C.sub, align: a.x < X0 + 60 ? 'left' : a.x > X0 + PW - 60 ? 'right' : 'center' });
      });
      var ux = SX(M.score), uy = pb - curve(Math.min(80, Math.max(20, M.score))) / maxY * ph, ul = L('あなた ', 'You ') + M.fmt.M(M.dmg), uw = p.width(ul, 24, 800) + 32, ulx = Math.min(X0 + PW - uw, Math.max(X0, ux - uw / 2));
      x.fillStyle = C.gold; x.fillRect(ux - 2, pt - 70, 4, pb - pt + 70);
      p.rr(ulx, pt - 112, uw, 44, 22, C.gold); p.text(ul, ulx + uw / 2, pt - 81, { px: 24, w: 800, c: '#0e1220', align: 'center' });
      x.beginPath(); x.arc(ux, uy, 10, 0, 7); x.fillStyle = C.gold; x.fill(); x.lineWidth = 4; x.strokeStyle = C.panel; x.stroke();
      [30, 40, 50, 60, 70].forEach(function (v) { p.text(String(v), SX(v), pb + 34, { px: 24, w: 800, align: 'center' }); p.text(M.fmt.M(M.dmgAt(v)), SX(v), pb + 62, { px: 20, w: 500, c: C.sub, align: 'center' }); });
      p.text(L('偏差値', 'Score'), X0, pb + 34, { px: 20, w: 500, c: C.sub });
      var RK = [['D', 20, 35, RANK_C.D], ['C', 35, 45, RANK_C.C], ['B', 45, 55, RANK_C.B], ['A', 55, 65, RANK_C.A], ['S', 65, 70, RANK_C.S], ['SS', 70, 80, RANK_C.SS]], sy2 = pb + 82;
      RK.forEach(function (r) {
        var on = r[0] === M.rk.k, rx = SX(r[1]) + 2, rw = SX(r[2]) - SX(r[1]) - 4;
        x.globalAlpha = on ? 1 : .28; p.rr(rx, sy2, rw, 36, 8, r[3]); x.globalAlpha = 1;
        p.text(r[0], rx + rw / 2, sy2 + 27, { px: 22, w: 800, c: on ? '#0e1220' : C.text, align: 'center' });
      });
      /* 3つのライン */
      var ky = by2 + hB, kw = (PW - 28) / 3;
      [[L('世代の中央値', 'Generation median'), M.med], [L('上位25%ライン', 'Top 25% line'), M.p75], [L('上位10%ライン', 'Top 10% line'), M.p90]].forEach(function (k3, n) {
        var bx = X0 + n * (kw + 14), sb = M.kpiSub(k3[1]);
        p.rr(bx, ky, kw, 132, 18, C.panel2);
        p.text(k3[0], bx + 22, ky + 38, { px: 23, w: 700, c: C.sub, max: kw - 44 });
        p.text(M.fmt.M(k3[1]), bx + 22, ky + 86, { px: 40, w: 800 });
        p.text(sb.t, bx + 22, ky + 118, { px: 22, w: 800, c: sb.ok ? C.good : C.gold, max: kw - 44, min: 16 });
      });
      p.lines(p.wrap(L('偏差値・ランク・順位は、このツールの利用データ（全員同じ条件にそろえた予測ダメージ）から出した目安です。ゲーム内の公式ランキングではありません。', 'Score, rank and position are estimates from this tool\u2019s usage data (same conditions for everyone) \u2014 not an official in-game ranking.'), PW, 20, 500, 2), X0, ky + hC + 22, 28, { px: 20, w: 500, c: C.dim });
      y += hP + 24;

      /* 次の目標まで ／ 要素別の位置（左右に並べる。要素別が無いときは目標だけを全幅で） */
      var FF2 = M.F && M.F.rows && M.F.rows.length ? M.F : null, gw3 = FF2 ? (IW - 24) / 2 : IW, giw = gw3 - PP * 2, FX = PAD + gw3 + 24;
      var advL = M.adv ? p.wrap(L('いちばん伸びる一手（+' + M.adv.gain.toFixed(1) + '%）で、偏差値は ' + M.scoreTxt + ' → ' + M.adv.scoreTxt + (M.adv.pos < M.pos ? '、順位は ' + M.pos + '位 → ' + M.adv.pos + '位相当' : '') + ' に上がる見込みです。',
        'The best next step (+' + M.adv.gain.toFixed(1) + '%) would lift your score ' + M.scoreTxt + ' \u2192 ' + M.adv.scoreTxt + (M.adv.pos < M.pos ? ' and your position #' + M.pos + ' \u2192 about #' + M.adv.pos : '') + '.'), giw - 32, 22, 700, 4) : [];
      var facL = FF2 ? p.wrap(FF2.weak ? L('いちばん差がついているのは「' + FF2.weak.name.replace(/（.*$/, '') + '」です。', 'The biggest gap is in ' + FF2.weak.name.replace(/\s*\(.*$/, '').toLowerCase() + '.') : L('比べられる要素は、どれも世代の真ん中以上です。', 'Every comparable factor is at or above the middle of your generation.'), giw - 32, 22, 700, 3) : [];
      var hG = 96 + M.goals.length * 104 + (advL.length ? advL.length * 32 + 44 : 0) + 14, hF = FF2 ? 96 + FF2.rows.length * 104 + facL.length * 32 + 44 + 14 : 0, hGF = Math.max(hG, hF);
      p.panel(y, hGF, PAD, gw3); p.title(L('次の目標まで', 'Next goals'), X0, y + 62);
      M.goals.forEach(function (gl, n) {
        var gy = y + 96 + n * 104, nd = M.need(gl.d);
        if (n) { x.fillStyle = C.line; x.fillRect(X0, gy, giw, 2); }
        var ndw = p.text(nd || L('達成', 'Reached'), X0 + giw, gy + 40, { px: 24, w: 800, c: nd ? C.gold : C.good, align: 'right' });
        p.text(gl.name, X0, gy + 40, { px: 27, w: 800, max: giw - ndw - 16, min: 18 });
        p.bar(X0, gy + 54, giw, 12, Math.min(1, M.dmg / gl.d), nd ? C.gold : C.good);
        p.text(M.fmt.M(gl.d) + (gl.sub ? L('（', ' (') + gl.sub + L('）', ')') : ''), X0, gy + 92, { px: 21, w: 500, c: C.sub, max: giw });
      });
      if (advL.length) { var gy2 = y + 96 + M.goals.length * 104 + 8; p.rr(X0 - 6, gy2, giw + 12, advL.length * 32 + 26, 14, C.panel2); p.lines(advL, X0 + 12, gy2 + 34, 32, { px: 22, w: 700, c: C.good }); }
      if (FF2) {
        p.panel(y, hGF, FX, gw3); p.title(L('要素別の位置', 'Position by factor'), FX + PP, y + 62);
        FF2.rows.forEach(function (r, n) {
          var fy = y + 96 + n * 104, fx = FX + PP, col = r.weak ? C.warn : C.hi;
          if (n) { x.fillStyle = C.line; x.fillRect(fx, fy, giw, 2); }
          if (r.p == null) { p.text(r.name, fx, fy + 40, { px: 27, w: 800, max: giw }); p.lines(p.wrap(r.det, giw, 20, 500, 2), fx, fy + 70, 26, { px: 20, w: 500, c: C.sub }); return; }
          var tw2 = p.text(M.fmt.top(100 - r.p), fx + giw, fy + 40, { px: 24, w: 800, c: col, align: 'right' });
          var nw = p.text(r.name.replace(/（.*$/, '').replace(/\s*\(.*$/, ''), fx, fy + 40, { px: 27, w: 800, max: giw - tw2 - (r.weak ? 110 : 16), min: 17 });
          if (r.weak) { var wl = L('伸びしろ', 'Grow'), ww = p.width(wl, 19, 800) + 20; p.rr(fx + nw + 10, fy + 14, ww, 32, 16, C.warn); p.text(wl, fx + nw + 10 + ww / 2, fy + 37, { px: 19, w: 800, c: '#0e1220', align: 'center' }); }
          p.bar(fx, fy + 54, giw, 12, r.p / 100, col);
          p.text(r.det, fx, fy + 92, { px: 21, w: 500, c: C.sub, max: giw, min: 14 });
        });
        var fy2 = y + 96 + FF2.rows.length * 104 + 8; p.rr(FX + PP - 6, fy2, giw + 12, facL.length * 32 + 26, 14, C.panel2); p.lines(facL, FX + PP + 12, fy2 + 34, 32, { px: 22, w: 700, c: FF2.weak ? C.warn : C.good });
      }
      y += hGF + 24;
    }

    /* ③ 編成（集計があれば、同じ世代での採用率も添える） */
    var AD = M && M.A && (M.A.lead.length || M.A.join.length) ? M.A : null, adOf = function (list, id) { if (!AD) return null; for (var q = 0; q < list.length; q++) if (list[q].id === id) return list[q]; return null; };
    var adTxt = function (o) { return o && o.pct != null ? L('採用率 ', 'Used by ') + M.fmt.pct(o.pct) + (o.rank ? L('・', ' · ') + M.fmt.ord(o.rank) : '') : ''; };
    var combos = [];
    if (AD) {
      var cb = function (lb, c) { combos.push([lb, c.pct == null ? '—' : M.fmt.pct(c.pct), c.rank ? M.fmt.ord(c.rank) : (c.lim ? L('上位' + c.lim + '位以外', 'outside top ' + c.lim) : '')]); };
      if (AD.comp) cb(L('集結主3人の組み合わせ', 'This leader trio'), AD.comp);
      if (AD.set) cb(L('参加者' + AD.set.k + '人の組み合わせ', 'This joiner set'), AD.set);
      if (AD.ratio) { if (AD.ratio.rank) cb(L('兵士の比率 ', 'Troop ratio ') + AD.ratio.key, AD.ratio); else combos.push([L('兵士の比率 ', 'Troop ratio ') + AD.ratio.key, '—', L('最多は ', 'most common: ') + AD.ratio.best.key + L('（', ' (') + M.fmt.pct(AD.ratio.best.pct) + L('）', ')')]); }
    }
    var basisL = AD && M.basis ? p.wrap(M.basis, IW - PP * 2, 21, 500, 2) : [];
    var nJ = d.joiners.length, LY = 132, LH = AD ? 190 : 158, JH = nJ ? 64 + (AD ? 124 : 104) : 0, CH = combos.length ? 136 : 0, BH = basisL.length ? basisL.length * 30 + 14 : 0;
    var h2 = LY + LH + JH + CH + BH + 18;
    p.panel(y, h2); p.title(AD ? L('編成と採用率', 'Lineup & how common it is') : L('編成', 'Lineup'), X0, y + 62);
    p.text(L('集結主', 'Rally leaders'), X0, y + 112, { px: 25, w: 700, c: C.sub });
    var lw3 = (IW - PP * 2) / 3;
    d.leaders.slice(0, 3).forEach(function (hh, n) {
      var cx = X0 + n * lw3 + 58, cy = y + LY + 66, cc = CLS[hh.cls] || ['', C.line], tx = cx + 74, tw = lw3 - 58 - 74 - 14;
      face(x, imgs[hh.id], cx, cy, 56, cc[1], hh.name);
      p.text(hh.name, tx, cy - 30, { px: 31, w: 800, max: tw, min: 21 });
      p.text(cc[0], tx, cy + 1, { px: 23, w: 700, c: cc[1], max: tw });
      p.text(L('スキル Lv', 'Skill Lv') + hh.lv, tx, cy + 30, { px: 23, w: 500, c: C.sub, max: tw });
      p.text(L('専用装備 Lv', 'Gear Lv') + hh.gear, tx, cy + 59, { px: 23, w: 500, c: C.sub, max: tw });
      var at = adTxt(adOf(AD ? AD.lead : [], hh.id));
      if (at) { p.rr(cx - 58, cy + 76, lw3 - 14, 40, 20, C.panel2); p.text(at, cx - 58 + (lw3 - 14) / 2, cy + 105, { px: 23, w: 800, c: C.gold, align: 'center', max: lw3 - 40 }); }
    });
    var ly2 = y + LY + LH;
    if (nJ) {
      var jy = ly2;
      x.fillStyle = C.line; x.fillRect(X0, jy, IW - PP * 2, 2);
      p.text(L('参加者（乗せ英雄）', 'Joiners'), X0, jy + 44, { px: 25, w: 700, c: C.sub });
      var jw = (IW - PP * 2) / 4;
      d.joiners.slice(0, 4).forEach(function (hh, n) {
        var cx = X0 + n * jw + 42, cy = jy + 64 + 44, cc = CLS[hh.cls] || ['', C.line], tx = cx + 54, tw = jw - 42 - 54 - 8;
        face(x, imgs[hh.id], cx, cy, 40, cc[1], hh.name);
        p.text(hh.name, tx, cy - 4, { px: 25, w: 800, max: tw, min: 17 });
        p.text('Lv' + hh.lv, tx, cy + 28, { px: 22, w: 500, c: C.sub });
        var at = adTxt(adOf(AD ? AD.join : [], hh.id));
        if (at) p.text(at, cx - 42, cy + 72, { px: 21, w: 800, c: C.gold, max: jw - 10, min: 16 });
      });
      ly2 += JH;
    }
    if (combos.length) {
      var cwd = (IW - PP * 2 - (combos.length - 1) * 14) / combos.length;
      combos.forEach(function (c, n) {
        var bx = X0 + n * (cwd + 14);
        p.rr(bx, ly2 + 6, cwd, 116, 18, C.panel2);
        p.text(c[0], bx + 20, ly2 + 44, { px: 22, w: 700, c: C.sub, max: cwd - 40, min: 16 });
        var vw = p.text(c[1], bx + 20, ly2 + 96, { px: 38, w: 800, max: cwd - 40 });
        if (c[2]) p.text(c[2], bx + 34 + vw, ly2 + 94, { px: 23, w: 800, c: C.gold, max: cwd - 54 - vw, min: 15 });
      });
      ly2 += CH;
    }
    if (basisL.length) p.lines(basisL, X0, ly2 + 36, 30, { px: 21, w: 500, c: C.sub });
    y += h2 + 24;

    /* ④ 兵種別 */
    var tot = (d.per.inf + d.per.lan + d.per.mks) || 1, h3 = 96 + 44 + 30 + 48 + 3 * 76 + 14;
    p.panel(y, h3); p.title(L('兵種別のダメージ', 'Damage by troop type'), X0, y + 62);
    var bx0 = X0, bwAll = IW - PP * 2, by = y + 92, acc = 0;
    p.rr(bx0, by, bwAll, 40, 12, C.panel2);
    x.save(); p.rr(bx0, by, bwAll, 40, 12); x.clip();
    ['inf', 'lan', 'mks'].forEach(function (c) { var w = bwAll * d.per[c] / tot; x.fillStyle = CLS[c][1]; x.fillRect(bx0 + acc, by, Math.max(0, w - 3), 40); acc += w; });
    x.restore();
    var col = [X0 + 34, X0 + 310, X0 + 450, X0 + 590, X0 + 806, X0 + bwAll], ty = by + 40 + 30 + 30;
    [[L('兵数', 'Troops'), 1], [L('攻撃力', 'Attack'), 2], [L('殺傷力', 'Lethality'), 3], [L('ダメージ', 'Damage'), 4], [L('割合', 'Share'), 5]].forEach(function (hd) { p.text(hd[0], col[hd[1]], ty, { px: 23, w: 700, c: C.sub, align: 'right' }); });
    ['inf', 'lan', 'mks'].forEach(function (c, n) {
      var ry = ty + 18 + n * 76, cc = CLS[c], tt = d.tot[c] || {}, cnt = num(d.f[{ inf: 'nInf', lan: 'nLan', mks: 'nMks' }[c]]);
      x.fillStyle = C.line; x.fillRect(X0, ry, bwAll, 2);
      x.fillStyle = cc[1]; p.rr(X0, ry + 26, 20, 28, 6, cc[1]);
      p.text(cc[0], col[0], ry + 51, { px: 31, w: 800, c: cc[1], max: 170 });
      p.text(fmt(cnt), col[1], ry + 51, { px: 28, w: 500, align: 'right', max: 140 });
      p.text(fmt(tt.a) + '%', col[2], ry + 51, { px: 28, w: 500, align: 'right' });
      p.text(fmt(tt.l) + '%', col[3], ry + 51, { px: 28, w: 500, align: 'right' });
      p.text(fmt(d.per[c]), col[4], ry + 52, { px: 34, w: 800, align: 'right', max: 204 });
      var pc = d.per[c] / tot * 100;
      p.text((pc >= 10 || pc === 0 ? Math.round(pc) : pc.toFixed(1)) + '%', col[5], ry + 51, { px: 30, w: 800, c: cc[1], align: 'right' });
    });
    y += h3 + 24;

    /* ⑤ 倍率 と ステータス（左右に並べる） */
    var hw = (IW - 24) / 2, RX = PAD + hw + 24, kv = [[L('兵種Tier', 'Troop tier'), d.tier], [L('火晶レベル', 'Fire Crystal'), d.fc], [L('兵士の合計', 'Total troops'), fmt(num(d.f.totalTroops))],
      [L('比率（盾:槍:弓）', 'Ratio (Inf:Lan:Mks)'), [d.f.rI, d.f.rL, d.f.rM].map(function (v) { return v === '' || v == null ? '—' : v; }).join(' : ')]].concat(d.extras);
    var h4 = Math.max(96 + 3 * 98 + 6, 96 + kv.length * 56 + 14);
    p.panel(y, h4, PAD, hw); p.panel(y, h4, RX, hw);
    p.title(L('スキル・装備の効果', 'Skill & gear effect'), X0, y + 62);
    var muls = [[L('集結主スキル', 'Leader skills'), d.mL], [L('参加者スキル', 'Joiner skills'), d.mJ], [L('罠・専用装備', 'Trap & gear'), d.mX]], mx = Math.max(2, d.mL || 0, d.mJ || 0, d.mX || 0);
    muls.forEach(function (m, n) {
      var my = y + 96 + n * 98, v = m[1] || 1;
      p.text(m[0], X0, my + 34, { px: 27, w: 700, c: C.sub, max: hw - PP * 2 - 150 });
      p.text('×' + v.toFixed(2), PAD + hw - PP, my + 38, { px: 40, w: 800, align: 'right' });
      p.bar(X0, my + 56, hw - PP * 2, 14, v > 1 ? Math.log(v) / Math.log(mx) : 0.02, C.gold);
    });
    p.title(L('基本ステータス', 'Base stats'), RX + PP, y + 62);
    kv.forEach(function (r, n) {
      var ky = y + 96 + n * 56;
      if (n) { x.fillStyle = C.line; x.fillRect(RX + PP, ky, hw - PP * 2, 2); }
      var vw = Math.min(p.width(r[1], 28, 800), hw - PP * 2 - 120);
      p.text(r[1], RX + hw - PP, ky + 38, { px: 28, w: 800, align: 'right', max: hw - PP * 2 - 120, min: 18 });
      p.text(r[0], RX + PP, ky + 37, { px: 24, w: 700, c: C.sub, max: hw - PP * 2 - vw - 16, min: 17 });
    });
    y += h4 + 24;

    /* ⑥ つぎに強化すると伸びるもの */
    if (d.advice.length) {
      var rows = d.advice.map(function (a) { return { l: p.wrap(a.t, IW - PP * 2 - 74 - 210, 28, 500, 2), g: a.g }; });
      var h5 = 96 + rows.reduce(function (s, r) { return s + Math.max(74, r.l.length * 40 + 30); }, 0) + 10;
      p.panel(y, h5); p.title(L('つぎに強化すると伸びるもの', 'What to upgrade next'), X0, y + 62);
      var ay = y + 96;
      rows.forEach(function (r, n) {
        var rh = Math.max(74, r.l.length * 40 + 30);
        if (n) { x.fillStyle = C.line; x.fillRect(X0, ay, IW - PP * 2, 2); }
        p.rr(X0, ay + rh / 2 - 24, 48, 48, 24, n ? C.panel2 : C.good);
        p.text(String(n + 1), X0 + 24, ay + rh / 2 + 10, { px: 27, w: 800, c: n ? C.text : '#0e1220', align: 'center' });
        p.lines(r.l, X0 + 74, ay + rh / 2 - (r.l.length - 1) * 20 + 10, 40, { px: 28, w: 500 });
        p.text(r.g, CW - PAD - PP, ay + rh / 2 + 14, { px: 40, w: 800, c: C.good, align: 'right' });
        ay += rh;
      });
      y += h5 + 24;
    }

    /* ⑦ グレッグの総評 */
    if (d.notes.length) {
      var gImg = imgs._greg, GH = gImg ? 168 : 96, NW = IW - PP * 2;
      var nrows = d.notes.map(function (nn) { var sub = nn.c === 'sub'; return { l: p.wrap(nn.t, NW - (sub ? 96 : 66), sub ? 24 : 27, 500, 4), c: nn.c, sub: sub }; });
      var h6 = GH + nrows.reduce(function (s2, r) { return s2 + r.l.length * (r.sub ? 34 : 40) + (r.sub ? 12 : 34); }, 0) + 16;
      p.panel(y, h6);
      if (gImg) {
        var gw4 = 200, gh4 = Math.round(gw4 * gImg.naturalHeight / gImg.naturalWidth);
        try { x.drawImage(gImg, X0 - 8, y + 22, gw4, gh4); } catch (_) {}
        p.title(L('グレッグの総評', 'Greg\u2019s summary'), X0 + gw4 + 14, y + 80);
        p.lines(p.wrap(L('分析担当のグレッグが、今回の結果から読み取れることをまとめました。', 'Greg, our analyst, sums up what this result tells you.'), NW - gw4 - 14, 23, 500, 2), X0 + gw4 + 14, y + 118, 32, { px: 23, w: 500, c: C.sub });
      } else p.title(L('総評', 'Summary'), X0, y + 62);
      var ny = y + GH;
      nrows.forEach(function (r) {
        var lh = r.sub ? 34 : 40, dc = r.c === 'good' ? C.good : r.c === 'warn' ? C.warn : C.lo, bh = r.l.length * lh + 22;
        if (r.sub) { x.fillStyle = C.dim; x.fillRect(X0 + 66, ny + 12, 12, 3); p.lines(r.l, X0 + 96, ny + 24, lh, { px: 24, w: 500, c: C.sub }); ny += r.l.length * lh + 12; return; }
        p.rr(X0, ny, NW, bh, 16, C.panel2);
        x.fillStyle = dc; x.beginPath(); x.arc(X0 + 30, ny + 31, 10, 0, 7); x.fill();
        p.lines(r.l, X0 + 56, ny + 40, lh, { px: 27, w: 500 });
        ny += bh + 12;
      });
      y += h6 + 24;
    }

    /* 末尾 */
    y += 8;
    p.text('whitesim-lab.com', PAD, y + 34, { px: 34, w: 800 });
    p.text(L('計算による予測値です。実際のダメージは前後します。', 'Estimated by calculation; actual damage varies.'), CW - PAD, y + 32, { px: 22, w: 500, c: C.sub, align: 'right', max: IW - 360, min: 16 });
    return y + 34 + 40;
  }

  function loadImg(src) { return new Promise(function (res) { if (!src) return res(null); var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; }); }
  function timeout(pr, ms) { return Promise.race([pr, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }

  /* 画像を作る: ①文字を集める空描き → ②フォントと顔画像を待つ → ③本描き → ④高さを合わせて切り出す */
  function build() {
    var d = collect(), ids = d.leaders.concat(d.joiners).map(function (hh) { return hh.id; });
    var big = D.createElement('canvas'); big.width = CW; big.height = 9000;
    var x = big.getContext('2d'), texts = [];
    draw(x, d, {}, texts);
    var all = texts.join(''), jobs = [];
    if (D.fonts && D.fonts.load) [500, 700, 800].forEach(function (wt) { try { jobs.push(D.fonts.load(wt + ' 30px "Noto Sans JP"', all)); } catch (_) {} });
    var imgs = {};
    ids.forEach(function (id) { var src = W.WOS_heroImg && W.WOS_heroImg(id); jobs.push(loadImg(src).then(function (im) { imgs[id] = im; })); });
    jobs.push(loadImg('/assets/icon-192.png').then(function (im) { imgs._logo = im; }));
    jobs.push(loadImg('/assets/img/greg-bust.webp?v=130').then(function (im) { imgs._greg = im; }));
    return timeout(Promise.all(jobs.map(function (j) { return Promise.resolve(j).catch(function () {}); })), 4000).then(function () {
      var hgt = Math.ceil(draw(x, d, imgs, []));
      var cv = D.createElement('canvas'); cv.width = CW; cv.height = hgt;
      cv.getContext('2d').drawImage(big, 0, 0);
      return new Promise(function (res) {
        /* 表示は data: で（広告を外したページの CSP は img-src に blob: を含まない）。保存は blob: の方が大きい画像でも確実 */
        var data = cv.toDataURL('image/png');
        if (cv.toBlob) cv.toBlob(function (b) { res({ canvas: cv, blob: b, src: data, url: b ? URL.createObjectURL(b) : data }); }, 'image/png');
        else res({ canvas: cv, blob: null, src: data, url: data });
      });
    });
  }

  /* ---------- プレビュー（内容を見てから保存する） ---------- */
  var ov, cur = null, opener = null;
  var CSS = 'html.rc-lock{overflow:hidden}'
    + '#rcOverlay{position:fixed;left:0;top:0;right:0;bottom:0;z-index:1300;display:none;background:rgba(8,10,18,.97);flex-direction:column}'
    + '#rcOverlay.show{display:flex}'
    + '#rcOverlay .rc-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;color:#fff}'
    + '#rcOverlay .rc-head b{font-size:16px;font-weight:800}'
    + '#rcOverlay .rc-head span{display:block;font-size:12px;color:#aab3cc;font-weight:500;margin-top:1px}'
    + '#rcOverlay .rc-x{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:6px 18px;border:1px solid rgba(255,255,255,.35);border-radius:999px;color:#fff;font-size:13.5px;font-weight:700;text-decoration:none;cursor:pointer}'
    + '#rcOverlay .rc-body{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:0 10px 14px;text-align:center}'
    + '#rcOverlay .rc-body img{display:block;width:100%;max-width:760px;height:auto;margin:0 auto;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.5);cursor:zoom-in}'
    + '#rcOverlay .rc-body.zoom{text-align:left}#rcOverlay .rc-body.zoom img{width:1080px;max-width:none;cursor:zoom-out}'
    + '#rcOverlay .rc-wait{color:#dfe4f2;font-size:14px;padding:80px 0}'
    + '#rcOverlay .rc-foot{flex:none;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));background:#141826;border-top:1px solid rgba(255,255,255,.1)}'
    + '#rcOverlay .rc-btns{display:flex;gap:10px;max-width:760px;margin:0 auto}'
    + '#rcOverlay .rc-save{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:50px;border-radius:12px;background:#ff8a3d;color:#1a1208;font-size:16px;font-weight:800;text-decoration:none;cursor:pointer}'
    + '#rcOverlay .rc-save[aria-disabled="true"]{opacity:.45;pointer-events:none}'
    + '#rcOverlay .rc-close{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 20px;border-radius:12px;border:1px solid rgba(255,255,255,.3);color:#fff;font-size:15px;font-weight:700;text-decoration:none;cursor:pointer}'
    + '#rcOverlay .rc-msg{max-width:760px;margin:8px auto 0;font-size:12.5px;line-height:1.6;color:#aab3cc;text-align:center;min-height:1.6em}'
    + '#rcOverlay .rc-msg.ok{color:#4fe0a8;font-weight:700}';
  function ensure() {
    if (ov) return;
    var st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
    ov = D.createElement('div'); ov.id = 'rcOverlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'rcTitle');
    ov.innerHTML = '<div class="rc-head"><div><b id="rcTitle"></b><span id="rcSub"></span></div><a role="button" tabindex="0" class="rc-x" id="rcX"></a></div>'
      + '<div class="rc-body" id="rcBody"></div>'
      + '<div class="rc-foot"><div class="rc-btns"><a role="button" tabindex="0" class="rc-save" id="rcSave" aria-disabled="true"></a><a role="button" tabindex="0" class="rc-close" id="rcClose"></a></div><p class="rc-msg" id="rcMsg"></p></div>';
    D.body.appendChild(ov);
    var key = function (fn) { return function (e) { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); fn(); }; };
    ['rcX', 'rcClose'].forEach(function (id) { el(id).addEventListener('click', key(close)); el(id).addEventListener('keydown', key(close)); });
    el('rcSave').addEventListener('click', key(save)); el('rcSave').addEventListener('keydown', key(save));
    el('rcBody').addEventListener('click', function (e) {
      if (e.target.tagName !== 'IMG') return;
      var b = el('rcBody'), r = e.target.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, on = !b.classList.contains('zoom');
      if (on && r.width >= 1000) return;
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
  }
  function open() {
    ensure(); labels(); opener = D.activeElement;
    var body = el('rcBody'); body.classList.remove('zoom');
    body.innerHTML = '<p class="rc-wait">' + L('画像を作成しています…', 'Creating the image…') + '</p>';
    el('rcSave').setAttribute('aria-disabled', 'true'); el('rcMsg').textContent = ''; el('rcMsg').className = 'rc-msg';
    ov.classList.add('show'); D.documentElement.classList.add('rc-lock');
    build().then(function (r) {
      if (!ov.classList.contains('show')) { if (r.blob) URL.revokeObjectURL(r.url); return; }
      cur = r; body.innerHTML = '';
      var im = new Image(); im.alt = L('リザルト画像', 'Result image'); im.width = r.canvas.width; im.height = r.canvas.height; im.src = r.src; body.appendChild(im); body.scrollTop = 0;
      el('rcSave').setAttribute('aria-disabled', 'false'); hint();
    }).catch(function () {
      body.innerHTML = '<p class="rc-wait">' + L('画像を作成できませんでした。ページを読み込み直してもう一度お試しください。', 'Could not create the image. Reload the page and try again.') + '</p>';
    });
  }
  function close() {
    if (!ov) return; ov.classList.remove('show'); D.documentElement.classList.remove('rc-lock'); el('rcBody').innerHTML = '';
    if (cur && cur.blob) { try { URL.revokeObjectURL(cur.url); } catch (_) {} } cur = null;
    try { opener && opener.focus(); } catch (_) {}
  }
  function save() {
    if (!cur) return;
    try {
      var a = D.createElement('a'); a.href = cur.url; a.download = 'whitesim-bear-hunt-report.png'; a.style.display = 'none';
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
