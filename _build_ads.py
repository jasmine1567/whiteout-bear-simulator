#!/usr/bin/env python3
"""広告（Google AdSense の手動ユニット）を公開HTMLに直接書き込む。自動広告は使わない。
設定は _ads_config.json。何度実行しても同じ結果になる（前回の書き込みを消してから入れ直す）。
使い方: python3 _build_ads.py            （順番: … → _build_static.py → これ → _build_links.py）
        python3 _build_ads.py --check    （書き込まず、どのページに何枠入るかだけ表示）

決まりごと（変えるときは運営者と相談）:
  - 置くのは本文の終わり側だけ。ツールの入力〜結果の間、ページの冒頭には置かない。
  - 1ページの上限: 攻略ガイド 2（2,000字以上で見出しが5つ以上の記事だけ）、世代別 2、まとめ・英雄利用度 1、ツール 1（いまは出していない）。
  - 王城戦・兵器工場（全画面で操作するツール）、トップ、規約・問い合わせなどには置かない。
  - 枠の高さは CSS で先に確保する（読み込みで画面がずれないように）。
"""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(ROOT, "_ads_config.json"), encoding="utf-8"))
CHECK = "--check" in sys.argv

GUIDES = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, "guides", "*.html")))
DATA = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, "stats", "gen-*", "index.html"))) + ["stats/index.html", "stats/hero-usage/index.html"]
TOOLS = ["tools/%s/index.html" % t for t in ("bear-hunt", "commander-type", "damage-doctor", "frost-dragon", "hero-list", "left-hero", "troop-ratio")]
GROUP = {}
for g, pages in (("guides", GUIDES), ("data", DATA), ("tools", TOOLS)):
    for p in pages: GROUP[p.replace(os.sep, "/")] = g

HEAD_RE = re.compile(r"\n<!--ads:head-->.*?<!--/ads:head-->\n", re.S)
SLOT_RE = re.compile(r"\n<!--ads:slot-->.*?<!--/ads:slot-->\n", re.S)
CSS = (".ad-slot{clear:both;margin:48px auto;padding:0;text-align:center;max-width:100%}"
       ".ad-slot .ad-label{display:block;margin:0 0 6px;font-size:11px;line-height:1.4;letter-spacing:.04em;color:#8a90a2}"
       ".ad-slot ins.adsbygoogle{display:block;width:100%;max-width:336px;height:280px;margin:0 auto}"
       ".ad-slot:has(ins[data-ad-status=unfilled]){display:none}"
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
# 枠が画面に近づいてから読み込む（ページを開いた直後の表示を重くしない）
JS = ("(function(){function go(){var l=document.querySelectorAll('.ad-slot ins.adsbygoogle'),i;"
      "function fill(e){if(e.getAttribute('data-wos-ad'))return;e.setAttribute('data-wos-ad','1');"
      "try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch(_){}}"
      "if(!('IntersectionObserver' in window)){for(i=0;i<l.length;i++)fill(l[i]);return;}"
      "var o=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){o.unobserve(x.target);fill(x.target);}});},{rootMargin:'600px 0px'});"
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
    return "\n<!--ads:slot-->" + ad + "<!--/ads:slot-->\n"

# ---- CSP: 広告の読み込みに要る接続先を足す（足すだけ。消さない） ----
ADS_HOSTS = ["https://pagead2.googlesyndication.com", "https://*.googlesyndication.com", "https://*.doubleclick.net", "https://*.google.com",
             "https://*.adtrafficquality.google", "https://*.googleadservices.com", "https://*.gstatic.com"]
CSP_RE = re.compile(r'(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")')
def patch_csp(html):
    m = CSP_RE.search(html)
    if not m: return html
    parts = [d.strip() for d in m.group(2).split(";") if d.strip()]
    names = [d.split()[0] for d in parts]
    for name in ("script-src", "connect-src", "frame-src"):
        if name not in names: parts.append(name + " 'self'"); names.append(name)
    out = []
    for d in parts:
        tok = d.split()
        if tok[0] in ("script-src", "connect-src", "frame-src"):
            tok += [h for h in ADS_HOSTS if h not in tok]
        out.append(" ".join(tok))
    return html[:m.start(2)] + "; ".join(out) + html[m.end(2):]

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
        side = {"article_end": "guides", "data_mid": "data", "data_bottom": "data2" if "data_mid" in used else "data"}.get(name)
        html = html[:pos] + slot_block(S.get(name) or S["data_bottom"], en, side) + html[pos:]; used.append(name)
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
        if not S.get("tool_bottom"): return html, used
        for anchor in ('<div id="foot">', '<footer id="footerArea">'):
            pos = html.rfind(anchor)
            if pos >= 0: ins(pos, "tool_bottom"); break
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
                html = patch_csp(html)
            html = patch_consent(html, bool(used))
            total += len(used); rows.append((("en/" if en else "") + rel, used))
            if html != src:
                changed += 1
                if not CHECK: open(path, "w", encoding="utf-8").write(html)
    for p, used in rows:
        if used: print("  %-44s %s" % (p, ", ".join(used)))
    print("広告枠 %d / 書き換え%s %d ファイル" % (total, "（確認のみ）" if CHECK else "", changed))
if __name__ == "__main__": run()
