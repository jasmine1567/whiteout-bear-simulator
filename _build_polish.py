#!/usr/bin/env python3
"""公開HTML（直下と /en/）の仕上げ。何度実行しても同じ結果になる。
  1) ツールページ: 見出しのすぐ下に入力欄が来るよう、説明の枠・見出し画像・検証日の札を「詳しい解説」の先頭へ移す
  2) 共有したときの画像（og:image / twitter:image）を、ページの見出し画像から作った大きい画像にする
  3) ホーム画面に追加するための設定（manifest.webmanifest へのリンクと色）を全ページの head に入れる
  4) 世代別ページの「次の世代が来たらどうする？」の節の終わりに、次の世代のページへの案内を入れる
使い方: python3 _build_polish.py   （順番: … → _build_static.py → これ → _build_ads.py → _build_links.py）
共有画像そのものは python3 _build_polish.py --images で assets/og/ に作り直す（Pillow が必要）。"""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://whitesim-lab.com"
OGV = "1"   # 共有画像を差し替えたら上げる

# ---- 共有画像の対応表（見出し画像の名前）。無いページは今の画像のまま ----
OG = {"guides/bear-hunt-guide.html": "bear", "guides/beginner-faq.html": "welcome", "guides/common-myths.html": "training", "guides/damage-not-growing.html": "doctor",
      "guides/f2p-damage.html": "supplies", "guides/how-to-use.html": "ship", "guides/leader-formation.html": "charge", "guides/left-hero.html": "shield",
      "guides/light-spender.html": "treasure", "guides/troop-ratio.html": "mixing", "guides/cyril-expert.html": "blackboard", "guides/cyril-talent.html": "blackboard",
      "tools/hero-list/index.html": "heroes", "tools/left-hero/index.html": "shield", "tools/troop-ratio/index.html": "mixing", "tools/damage-doctor/index.html": "doctor",
      "tools/foundry-battle/index.html": "foundry", "tools/commander-type/index.html": "raiders",
      "stats/index.html": "bear", "stats/methodology.html": "blackboard", "stats/hero-usage/index.html": "heroes", "submit/index.html": "board",
      "recruit.html": "board", "about.html": "welcome",
      # 見出し画像のないページはサイト共通の画像（assets/og-default.png）
      "tools/frost-dragon/index.html": "default", "changelog.html": "default", "contact.html": "default", "privacy.html": "default", "terms.html": "default"}
for p in glob.glob(os.path.join(ROOT, "stats", "gen-*", "index.html")):
    OG[os.path.relpath(p, ROOT).replace(os.sep, "/")] = "bear"
TOOLS = sorted(os.path.relpath(p, ROOT).replace(os.sep, "/") for p in glob.glob(os.path.join(ROOT, "tools", "*", "index.html")))

def make_images():
    from PIL import Image
    os.makedirs(os.path.join(ROOT, "assets", "og"), exist_ok=True)
    for name in sorted(set(OG.values()) - {"default"}):
        im = Image.open(os.path.join(ROOT, "assets", "kv", name + ".webp")).convert("RGB")
        w, h = im.size; s = max(1200 / w, 630 / h)
        im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
        x, y = (im.width - 1200) // 2, (im.height - 630) // 2
        im.crop((x, y, x + 1200, y + 630)).save(os.path.join(ROOT, "assets", "og", name + ".jpg"), quality=84, optimize=False, progressive=True)
        print("  assets/og/%s.jpg" % name)

# ---- 1) ツールページの組み替え ----
ART = re.compile(r'<(?:section|article)\b[^>]*\bid="tool-article"[^>]*>')
MOVE = [re.compile(r'[ \t]*<figure class="kv">.*?</figure>\n?', re.S),
        re.compile(r'[ \t]*<p class="(?:toolintro|hl-intro)"[^>]*>.*?</p>\n?', re.S),
        re.compile(r'[ \t]*<section class="tool-about" id="tool-about">.*?</section>\n?', re.S),
        re.compile(r'[ \t]*<div id="updbox"></div>\n?')]
def tool_first(html):
    a = ART.search(html)
    if not a: return html
    moved = []
    for pat in MOVE:
        m = pat.search(html, html.find("<body"))
        if m and m.start() < a.start():
            moved.append(m.group(0).strip()); html = html[:m.start()] + html[m.end():]
            a = ART.search(html)
    if not moved: return html
    block = '\n<div class="tool-info">\n' + "\n".join(moved) + "\n</div>\n"
    return html[:a.end()] + block + html[a.end():]

# ---- 2) 共有画像 ----
def og_tags(html, rel):
    name = OG.get(rel)
    if not name: return html
    url = "%s/assets/og-default.png" % SITE if name == "default" else "%s/assets/og/%s.jpg?v=%s" % (SITE, name, OGV)
    html, n = re.subn(r'<meta property="og:image" content="[^"]*">', '<meta property="og:image" content="%s">' % url, html, count=1)
    if not n: return html
    html = re.sub(r'\n?<meta property="og:image:(?:width|height)" content="[^"]*">', "", html)
    html = re.sub(r'\n?<meta name="twitter:image" content="[^"]*">', "", html)
    html = html.replace('<meta property="og:image" content="%s">' % url,
                        '<meta property="og:image" content="%s">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:image" content="%s">' % (url, url), 1)
    return re.sub(r'<meta name="twitter:card" content="[^"]*">', '<meta name="twitter:card" content="summary_large_image">', html, count=1)

# ---- 3) ホーム画面に追加するための設定（全ページ） ----
MANI = '<link rel="manifest" href="/manifest.webmanifest">\n<meta name="theme-color" content="#14161f">\n'
def head_links(html):
    if 'rel="manifest"' in html or "</head>" not in html: return html
    i = html.find('<link rel="icon"')
    if i < 0: i = html.find("</head>")
    return html[:i] + MANI + html[i:]

# ---- 4) 世代別ページ: 「次の世代が来たらどうする？」の節の終わりに、次の世代のページへの案内を入れる ----
NEXT_RE = re.compile(r'<p class="gen-nextcta">.*?</p>', re.S)
def gen_next(html, rel, en):
    m = re.match(r"stats/gen-(\d+)/index\.html$", rel)
    if not m: return html
    html = NEXT_RE.sub("", html)
    n = int(m.group(1)) + 1
    if not os.path.exists(os.path.join(ROOT, "stats", "gen-%02d" % n, "index.html")): return html
    i = html.find('<div id="next"></div>')
    if i < 0: return html
    h2 = html.find("<h2", i)
    if h2 < 0 or html[i + len('<div id="next"></div>'):h2].strip(): return html   # 節が無い世代
    j = html.find("<h2", h2 + 3)
    if j < 0: return html
    label = ("See the best Gen %d builds" % n) if en else ("第%d世代のおすすめ構成を見る" % n)
    href = ("/en" if en else "") + "/stats/gen-%02d/" % n
    return html[:j] + '<p class="gen-nextcta"><a href="%s"><span>%s</span><span aria-hidden="true">→</span></a></p>' % (href, label) + html[j:]

def all_pages():
    out = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not d.startswith(("_", ".")) and d not in ("en", "cloudflare", "node_modules", "assets")]
        out += [os.path.relpath(os.path.join(base, f), ROOT).replace(os.sep, "/") for f in files if f.endswith(".html")]
    return sorted(out)

def run():
    changed = 0
    pages = all_pages()
    for rel in pages:
        for pre in ("", "en/"):
            path = os.path.join(ROOT, pre + rel)
            if not os.path.exists(path): continue
            src = open(path, encoding="utf-8").read(); html = src
            if rel in TOOLS: html = tool_first(html)
            html = og_tags(html, rel)
            html = head_links(html)
            html = gen_next(html, rel, bool(pre))
            if html != src:
                open(path, "w", encoding="utf-8").write(html); changed += 1
    print("仕上げ: 書き換え %d ファイル" % changed)
if __name__ == "__main__":
    if "--images" in sys.argv: make_images()
    run()
