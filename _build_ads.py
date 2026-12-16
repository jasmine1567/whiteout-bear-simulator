#!/usr/bin/env python3
"""広告（Google AdSense の手動ユニット）を公開HTMLに直接書き込む。自動広告は使わない。
設定は _ads_config.json。何度実行しても同じ結果になる（前回の書き込みを消してから入れ直す）。
使い方: python3 _build_ads.py            （順番: … → _build_static.py → これ → _build_links.py）
        python3 _build_ads.py --check    （書き込まず、どのページに何枠入るかだけ表示）

決まりごと（変えるときは運営者と相談）:
  - ツールの入力欄〜結果のまわり、ページの冒頭には置かない。ツールページは、ツールと結果がすべて終わった後（「詳しい解説」のいちばん上。操作部品から150px以上離す）と、ページの最後だけ。
  - 1ページの上限: 攻略ガイド 2（2,000字以上で見出しが5つ以上の記事だけ）、世代別 2、まとめ・英雄利用度 1、ツール 2（解説の中ほどと最後）。
  - トップ、規約・問い合わせなどには置かない。
  - 枠の高さは CSS で先に確保する（読み込みで画面がずれないように）。
"""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(ROOT, "_ads_config.json"), encoding="utf-8"))
CHECK = "--check" in sys.argv

GUIDES = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, "guides", "*.html")))
DATA = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, "stats", "gen-*", "index.html"))) + ["stats/index.html", "stats/hero-usage/index.html"]
TOOLS = ["tools/%s/index.html" % t for t in ("bear-hunt", "commander-type", "damage-doctor", "foundry-battle", "frost-dragon", "hero-list", "king-castle", "left-hero", "troop-ratio")]
GROUP = {}
for g, pages in (("guides", GUIDES), ("data", DATA), ("tools", TOOLS)):
    for p in pages: GROUP[p.replace(os.sep, "/")] = g

HEAD_RE = re.compile(r"\n<!--ads:head-->.*?<!--/ads:head-->\n", re.S)
SLOT_RE = re.compile(r"\n<!--ads:slot-->.*?<!--/ads:slot-->\n", re.S)
CSS = (".ad-slot{clear:both;margin:48px auto;padding:0;text-align:center;max-width:100%}"
       ".ad-slot .ad-label{display:block;margin:0 0 6px;font-size:11px;line-height:1.4;letter-spacing:.04em;color:#8a90a2}"
       ".ad-slot ins.adsbygoogle{display:block;width:100%;max-width:336px;height:280px;margin:0 auto}"
       ".ad-slot:has(ins[data-ad-status=unfilled]){display:none}"
       ".ad-slot.ad-top{margin-top:140px;margin-bottom:56px}"
       ".ad-row{clear:both}.ad-side{display:none}"
       # PC: 広告の右に自サイトの案内を並べ、記事の幅にそろえる（広告の数は増やさない）
       "@media(min-width:900px){.ad-row{display:grid;grid-template-columns:336px minmax(0,1fr);gap:28px;align-items:center;max-width:828px;margin:48px auto 80px;padding:0 16px;box-sizing:content-box}"
       ".ad-row .ad-slot{margin:0}"
       ".ad-side{display:block;background:#fff;border:1px solid #e8eaf0;border-radius:16px;padding:22px 24px;text-align:left}"
       ".ad-side .as-h{margin:0 0 6px;font-size:16px;font-weight:800;color:#1d2233;line-height:1.5}"
       ".ad-side .as-p{margin:0 0 14px;font-size:13px;line-height:1.8;color:#5b6276}"
       ".ad-side a{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;padding:11px 14px;border:1px solid #e8eaf0;border-radius:12px;font-size:14px;font-weight:700;color:#1d2233;text-decoration:none}"
       ".ad-side a:first-of-type{background:#e85d12;border-color:#e85d12;color:#fff}"
       ".ad-side a:hover{border-color:#ff8a3d}"
       "body>.relposts,body>.wos-srcbox,body>.ad-slot{max-width:828px;margin-left:auto!important;margin-right:auto!important}}"
       "@media print{.ad-slot,.ad-row{display:none}}")
# 枠が画面のすぐ手前（250px）まで来てから読み込む。早く読み込むと「見られていない表示」が増えて視認可能率が下がる
JS = ("(function(){function go(){var l=document.querySelectorAll('.ad-slot ins.adsbygoogle'),i;"
      "function fill(e){if(e.getAttribute('data-wos-ad'))return;e.setAttribute('data-wos-ad','1');"
      "try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch(_){}}"
      "if(!('IntersectionObserver' in window)){for(i=0;i<l.length;i++)fill(l[i]);return;}"
      "var o=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){o.unobserve(x.target);fill(x.target);}});},{rootMargin:'250px 0px'});"
      "for(i=0;i<l.length;i++)o.observe(l[i]);}"
      "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();")
def head_block():
    return ('\n<!--ads:head--><style>%s</style>'
            '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=%s" crossorigin="anonymous"></script>'
            '<script>%s</script><!--/ads:head-->\n' % (CSS, CFG["client"], JS))
SIDE = {  # PC で広告の右に並べる自サイトの案内（スマホでは出さない）
    "guides": (("自分の数字で試す", "記事の内容を、あなたの編成と兵数でそのまま計算できます。", (("/tools/bear-hunt/", "熊狩ダメージ・シミュレーター"), ("/stats/", "世代別のおすすめ構成"))),
               ("Try it with your numbers", "Run what this article explains with your own line-up and troops.", (("/en/tools/bear-hunt/", "Bear Hunt Damage Simulator"), ("/en/stats/", "Best builds by generation")))),
    "data":   (("この構成で試算する", "おすすめ構成を、あなたのステータスと兵数で計算できます。", (("/tools/bear-hunt/", "熊狩ダメージ・シミュレーター"), ("/stats/hero-usage/", "英雄利用度ランキング"))),
               ("Test this build", "Calculate the recommended builds with your own stats and troops.", (("/en/tools/bear-hunt/", "Bear Hunt Damage Simulator"), ("/en/stats/hero-usage/", "Hero usage ranking")))),
    "tools":  (("ほかのページも見る", "世代ごとのおすすめ構成と、ダメージの仕組みの解説です。", (("/stats/", "世代別のおすすめ構成"), ("/guides/bear-hunt-guide.html", "熊狩行動のダメージの仕組み"))),
               ("Keep exploring", "Best builds for each generation, and how Bear Hunt damage works.", (("/en/stats/", "Best builds by generation"), ("/en/guides/bear-hunt-guide.html", "How Bear Hunt damage works")))),
    "data2":  (("ほかのページも見る", "よく使われている英雄と、ダメージの仕組みの解説です。", (("/stats/hero-usage/", "英雄利用度ランキング"), ("/guides/bear-hunt-guide.html", "熊狩行動のダメージの仕組み"))),
               ("Keep exploring", "See which heroes are used most, and how Bear Hunt damage works.", (("/en/stats/hero-usage/", "Hero usage ranking"), ("/en/guides/bear-hunt-guide.html", "How Bear Hunt damage works")))),
}
def slot_block(slot, en, side=None):
    label = "Advertisement" if en else "スポンサーリンク"
    ad = ('<aside class="ad-slot" aria-label="%s"><span class="ad-label">%s</span>'
          '<ins class="adsbygoogle" data-ad-client="%s" data-ad-slot="%s"></ins></aside>' % (label, label, CFG["client"], slot))
    if side in SIDE:
        h, p, links = SIDE[side][1 if en else 0]
        ad = ('<div class="ad-row">%s<aside class="ad-side"><p class="as-h">%s</p><p class="as-p">%s</p>%s</aside></div>'
              % (ad, h, p, "".join('<a href="%s">%s<span aria-hidden="true">→</span></a>' % l for l in links)))
    if side == "top": ad = ad.replace('class="ad-slot"', 'class="ad-slot ad-top"', 1)   # ツールのすぐ下: 操作部品から十分離す
    return "\n<!--ads:slot-->" + ad + "<!--/ads:slot-->\n"

# ---- CSP: 広告のあるページは、Google が AdSense 用に案内している形（ゆるい指定）にする ----
# https://support.google.com/adsense/answer/16283098 … これより厳しい指定は「予告なく動かなくなることがある」とされている。
# 以前は接続先を1つずつ許可していたが、広告の入札・表示に使われる接続先は固定ではないため取りこぼす。
# 元の指定は data-orig に残し、広告を外したページでは元に戻す。
ADS_CSP = "object-src 'none'; base-uri 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:"
CSP_RE = re.compile(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"(?: data-orig="([^"]*)")?>')
def patch_csp(html, on):
    m = CSP_RE.search(html)
    if not m: return html
    orig = m.group(2) if m.group(2) is not None else m.group(1)
    tag = ('<meta http-equiv="Content-Security-Policy" content="%s" data-orig="%s">' % (ADS_CSP, orig)) if on else ('<meta http-equiv="Content-Security-Policy" content="%s">' % orig)
    return html[:m.start()] + tag + html[m.end():]

# ---- 同意モード: 広告のあるページだけ、EEA・英国・スイス以外の既定を「許可」にする（欧州は同意画面が上書きする） ----
CONSENT_RE = re.compile(r"(gtag\('consent','default',\{ad_storage:')(denied|granted)(',ad_user_data:')(denied|granted)(',ad_personalization:')(denied|granted)(',analytics_storage:'granted'\}\);)")
def patch_consent(html, on):
    v = "granted" if on else "denied"
    return CONSENT_RE.sub(lambda m: m.group(1) + v + m.group(3) + v + m.group(5) + v + m.group(7), html, count=1)

def text_len(html):
    b = html[html.find("<body"):]
    b = re.sub(r"<(script|style)\b.*?</\1>", "", b, flags=re.S)
    return len(re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", b)))

def is_long(rel):
    """本文中の枠を入れるかどうかは日本語ページの長さで決める（日英で枠の数をそろえる）"""
    return text_len(open(os.path.join(ROOT, rel), encoding="utf-8").read()) >= CFG.get("article_in_min_chars", 3000)

def place(html, rel, en):
    """(新しいHTML, 入れた枠の名前の一覧)"""
    g, S, used = GROUP[rel], CFG["slots"], []
    def ins(pos, name):
        nonlocal html
        side = {"article_end": "guides", "data_mid": "data", "data_bottom": "data2" if "data_mid" in used else "data", "tool_bottom": "tools", "tool_top": "top"}.get(name)
        slot = S.get(name) or S.get({"data_mid": "data_bottom", "tool_mid": "tool_bottom", "tool_top": "tool_bottom"}.get(name, name))
        html = html[:pos] + slot_block(slot, en, side) + html[pos:]; used.append(name)
    if g == "guides":
        end = html.find('<nav class="relposts"')
        if end < 0: return html, used
        if S.get("article_end"): ins(end, "article_end")
        if S.get("article_in") and is_long(rel):
            body = html.find("<body"); end = html.find('<nav class="relposts"')
            hs = [m.start() for m in re.finditer(r"<h2\b", html[body:end])]
            if len(hs) >= 5: ins(body + hs[len(hs) // 2], "article_in")
    elif g == "data":
        if not S.get("data_bottom"): return html, used
        # 世代別ページは2枠: おすすめ構成の後（新英雄の評価の前）と、口コミの前。data_mid のIDが空なら data_bottom と同じユニットを使う
        mid = html.find('<h2 id="heroes"')
        if CFG.get("data_mid_on", True) and mid >= 0 and "/gen-" in rel: ins(mid, "data_mid")
        for anchor in ('<h2 id="reviews"', '<div class="relbar">', '<div id="foot">'):
            pos = html.rfind(anchor) if anchor != '<h2 id="reviews"' else html.find(anchor)
            if pos >= 0: ins(pos, "data_bottom"); break
    elif g == "tools":
        # ツールは入力欄・結果のまわりには置かない。下の「詳しい解説」（#tool-article）の中ほどと、ページの最後だけ。
        if not S.get("tool_bottom"): return html, used
        for anchor in ('<div id="foot">', '<footer id="footerArea">'):
            pos = html.rfind(anchor)
            if pos >= 0: ins(pos, "tool_bottom"); break
        a = re.search(r'<(section|article)\b[^>]*\bid="tool-article"[^>]*>', html)
        if a and CFG.get("tool_mid_on", True) and rel not in CFG.get("tool_mid_off", []):
            end = max(html.rfind('<div id="foot">'), html.rfind('<footer id="footerArea">'))   # 解説は末尾の枠・フッターの前まで
            end = html.rfind("<!--ads:slot-->", a.end(), end) if html.rfind("<!--ads:slot-->", a.end(), end) > 0 else end
            info = html.find('<div class="tool-info">', a.end()); start = a.end()
            if 0 <= info < end:   # 説明の枠（.tool-info）の中の見出しは数えない
                depth, k = 0, info
                for m in re.finditer(r"<(/?)div\b", html[info:end]):
                    depth += -1 if m.group(1) else 1
                    if depth == 0: k = info + m.end(); break
                start = k
            hs = [start + m.start() for m in re.finditer(r"<h2\b", html[start:end])]
            if CFG.get("tool_mid_pos") == "top": ins(a.end(), "tool_top")      # 解説のいちばん上（ツールのすぐ下）
            elif len(hs) >= 3: ins(hs[len(hs) // 2], "tool_mid")               # 解説の中ほどの見出しの前
    return html, used

def run():
    total, changed, rows = 0, 0, []
    for rel, g in sorted(GROUP.items()):
        for en in (False, True):
            path = os.path.join(ROOT, "en", rel) if en else os.path.join(ROOT, rel)
            if not os.path.exists(path): continue
            src = open(path, encoding="utf-8").read()
            html = SLOT_RE.sub("", HEAD_RE.sub("", src))
            used = []
            if CFG.get("enabled") and CFG["groups"].get(g):
                html, used = place(html, rel, en)
            if used:
                html = html.replace("</head>", head_block() + "</head>", 1)
            html = patch_csp(html, bool(used))
            html = patch_consent(html, bool(used))
            total += len(used); rows.append((("en/" if en else "") + rel, used))
            if html != src:
                changed += 1
                if not CHECK: open(path, "w", encoding="utf-8").write(html)
    for p, used in rows:
        if used: print("  %-44s %s" % (p, ", ".join(used)))
    print("広告枠 %d / 書き換え%s %d ファイル" % (total, "（確認のみ）" if CHECK else "", changed))
if __name__ == "__main__": run()
