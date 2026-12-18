#!/usr/bin/env python3
"""英語版（/en/）に日本語が残っていないかを、実際にブラウザで開いて調べる。

使い方:  python3 _check_en.py            … 全ページを開いて検査（結果は標準出力と /tmp/en_check.json）
         python3 _check_en.py tools/     … パスが一致するページだけ

- 画面に見えている文字と、placeholder / title / aria-label / alt / option の文字を調べる
- 熊狩シミュレーターは、入力して結果を出し、英雄選択・口コミ投稿・リザルト画像の画面も開いて調べる
- 残してよい日本語は ALLOW に書く（言語切り替えの「日本語」、英雄のゲーム内表記の併記など）
- 公開前に必ず実行し、0件であることを確かめる（_BUILD_README.md「英語版の決まり」）
"""
import asyncio, glob, json, os, re, subprocess, sys, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = 8797
# 残してよい日本語（文字そのもの）: 言語切り替え、運営者名・サイト名・英雄名の日本語表記の併記
ALLOW = [r'^日本語$', r'^日本語版$', r'^JA$', r'^Jasmine \(じゃすみん\)$', r'^Whiteout Tools Lab（ホワサバ ツールラボ）', r'^Cyrille \(シリル\)$']
# 残してよい場所: 言語切り替え、日本語の公式投稿の引用（X の埋め込み）、引用した動画の題名、利用者が自分で入力した名前
ALLOW_SEL = ('#langtgl, .nav-mfoot, [data-ja-ok], .i18n-ja, script, style, noscript, template, '
             '.twitter-tweet, .tw-embed, .tw-wrap, .wos-media .cap, .wos-media iframe, .fx-ps-name, #presetPick, .rv-text, .rv-head b')

SCAN = r'''(arg) => {
  const JA = /[\u3041-\u3096\u30a1-\u30fa\u4e00-\u9faf]/, allow = arg.allow.map(s => new RegExp(s)), out = [], seen = new Set();
  const ok = s => allow.some(r => r.test(s.trim()));
  const vis = el => { if (!el || !el.getClientRects().length) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const where = el => { let p = [], e = el; for (let i = 0; e && e.nodeType === 1 && i < 4; i++, e = e.parentElement) p.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''))); return p.join(' > '); };
  const add = (kind, el, s) => { s = s.replace(/\s+/g, ' ').trim(); if (!s || !JA.test(s) || ok(s)) return; const k = kind + '|' + s; if (seen.has(k)) return; seen.add(k); out.push({ kind, text: s.slice(0, 140), at: where(el) }); };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null); let n;
  while ((n = tw.nextNode())) { const el = n.parentElement; if (!el || el.closest(arg.sel) || !JA.test(n.nodeValue)) continue; if (el.tagName === 'OPTION') { if (vis(el.parentElement)) add('option', el, n.nodeValue); continue; } if (vis(el)) add('text', el, n.nodeValue); }
  document.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(el => { if (el.closest(arg.sel) || !vis(el)) return; ['placeholder', 'title', 'aria-label', 'alt'].forEach(a => { const v = el.getAttribute(a); if (v) add(a, el, v); }); });
  if (JA.test(document.title)) add('title', document.documentElement, document.title);
  return out;
}'''

FILL = '''() => { const set = (id, v) => { const e = document.getElementById(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  set('tier', '10'); set('teamAtk', '300'); set('teamLeth', '250'); ['atkInf', 'lethInf', 'atkLan', 'lethLan', 'atkMks', 'lethMks'].forEach((i, n) => set(i, String(200 + n * 7))); set('totalTroops', '150000'); set('cyril', '5'); set('petAtk', '10'); }'''


async def scan(p, label, found):
    for it in await p.evaluate(SCAN, {'allow': ALLOW, 'sel': ALLOW_SEL}):
        it['state'] = label
        key = (it['kind'], it['text'])
        if key not in found:
            found[key] = it


async def bear(p, found, mock):
    await p.evaluate(FILL); await p.wait_for_timeout(8000); await scan(p, '結果を出した後', found)
    try:  # 最適な兵種比率・参加者の英雄選択
        await p.evaluate("() => { const b = document.getElementById('optRatio'); if (b) b.click(); }"); await p.wait_for_timeout(2500); await scan(p, '最適比率を計算した後', found)
        await p.evaluate("() => { const e = document.querySelector('#joinerSlots > *'); if (e) e.click(); }"); await p.wait_for_timeout(900); await scan(p, '参加者の英雄選択', found)
        await p.keyboard.press('Escape'); await p.evaluate("() => { const c = document.getElementById('pickerClose'); if (c) c.click(); }"); await p.wait_for_timeout(300)
    except Exception as e:
        found[('error', 'opt')] = {'kind': 'error', 'text': str(e)[:140], 'at': '', 'state': 'opt'}
    for sel, label, close in [('#leaderSlots .slot, #leaderSlots [data-slot], #leaderSlots button', '英雄選択', '#pickerClose'), ('#statsOpen', '口コミ投稿フォーム', '#rvModalClose'), ('#shareImg', 'リザルト画像', '#rcClose')]:
        try:
            loc = p.locator(sel).first
            await loc.scroll_into_view_if_needed(timeout=3000); await loc.click(timeout=3000); await p.wait_for_timeout(1800 if 'share' in sel else 900)
            await scan(p, label, found)
            await p.keyboard.press('Escape'); await p.wait_for_timeout(200)
            try: await p.locator(close).first.click(timeout=800)
            except Exception: pass
            await p.wait_for_timeout(300)
        except Exception as e:
            found[('error', label)] = {'kind': 'error', 'text': label + ': ' + str(e)[:120], 'at': '', 'state': label}
    # 入力を変えて、別の文面（強化の候補・注意書き・総評）も出させる
    for n, js in enumerate(["set('trapBonus','0');set('cyril','0');set('tier','12');set('fcLevel','10');set('rI','34');set('rL','33');set('rM','33');set('petAtk','0')",
                            "set('tier','6');set('fcLevel','0');set('totalTroops','20000');set('teamAtk','40');set('teamLeth','30');set('rI','0');set('rL','0');set('rM','100');set('observed','5000000')"]):
        try:
            await p.evaluate("() => { const set = (id, v) => { const e = document.getElementById(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }; " + js + " }")
            await p.wait_for_timeout(6000); await scan(p, '入力を変えた後 %d' % (n + 1), found)
        except Exception as e:
            found[('error', 'vary%d' % n)] = {'kind': 'error', 'text': str(e)[:140], 'at': '', 'state': 'vary'}
    try:  # 記録・編成の保存・詳細の開閉
        await p.click('#snapTake'); await p.fill('#presetName', 'test'); await p.click('#presetSave')
        await p.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
        await p.evaluate("() => { const a = document.getElementById('snapToggle'); if (a) a.click(); }")
        await p.wait_for_timeout(2500); await scan(p, '記録・保存・詳細を開いた後', found)
    except Exception as e:
        found[('error', 'feats')] = {'kind': 'error', 'text': str(e)[:140], 'at': '', 'state': 'feats'}


async def generic(p, found):
    """ほかのツール: 開閉できるものを開き、最初の選択肢を選び、主ボタンを押してから調べる"""
    try:
        await p.evaluate("""() => { document.querySelectorAll('details').forEach(d => d.open = true);
          document.querySelectorAll('select').forEach(s => { if (s.options.length > 1 && !s.value) { s.selectedIndex = 1; s.dispatchEvent(new Event('change', { bubbles: true })); } });
          document.querySelectorAll('input[type=number]').forEach(i => { if (!i.value) { i.value = i.placeholder && /^\\d/.test(i.placeholder) ? i.placeholder.replace(/[^\\d.]/g, '') : '100'; i.dispatchEvent(new Event('input', { bubbles: true })); } }); }""")
        await p.wait_for_timeout(500)
        for b in await p.locator('main button:visible, .wrap button:visible').all():
            try:
                if await b.get_attribute('id') in ('langtgl',) or await b.evaluate("e => !!e.closest('nav,footer,#nav,.rc-foot')"): continue
                await b.click(timeout=800, no_wait_after=True)
            except Exception: pass
        await p.wait_for_timeout(1200); await scan(p, '操作した後', found)
    except Exception as e:
        found[('error', 'generic')] = {'kind': 'error', 'text': str(e)[:140], 'at': '', 'state': 'generic'}


async def main():
    flt = sys.argv[1] if len(sys.argv) > 1 else ''
    pages = sorted(os.path.relpath(f, ROOT) for f in glob.glob(os.path.join(ROOT, 'en', '**', '*.html'), recursive=True))
    pages = [x for x in pages if flt in x and not x.endswith('admin.html')]
    mock = None
    for cand in ('/tmp/mock/gen12.json',):
        if os.path.exists(cand): mock = open(cand).read()
    REV = json.dumps({'gen': 12, 'items': [{'id': 'a' * 24, 'at': 1797000000, 'gen': 12, 'tier': 'f2p', 'inf': 'jeronimo', 'lan': 'mia', 'mks': 'alonso', 'damage': 38500000, 'comment': 'sample', 'nick': 'a', 'likes': 2}]})
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    report, total = {}, 0
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch()
            for rel in pages:
                for vp, mob in (((1366, 800), False), ((390, 780), True)):
                    if mob and 'tools/' not in rel and rel != 'en/index.html': continue   # スマホ幅はツールとトップだけ（ほかは同じ文面）
                    c = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=mob, is_mobile=mob)
                    async def route(r):
                        _m = mock
                        u = r.request.url
                        if u.startswith('http://127.0.0.1'): return await r.continue_()
                        H = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type'}
                        if r.request.method == 'OPTIONS': return await r.fulfill(status=204, headers=H)
                        if _m and re.search(r'/v1/stats/\d+', u): return await r.fulfill(status=200, content_type='application/json', body=_m, headers=H)
                        if '/v1/reviews/' in u: return await r.fulfill(status=200, content_type='application/json', body=REV, headers=H)
                        if '/v1/' in u: return await r.fulfill(status=200, content_type='application/json', body='{}', headers=H)
                        await r.abort()
                    await c.route('**/*', route)
                    p = await c.new_page(); found = {}
                    url = 'http://127.0.0.1:%d/%s' % (PORT, rel) + ('?gen=12&inf=jeronimo&lan=mia&mks=alonso&gear=5' if 'tools/bear-hunt' in rel else '')
                    try:
                        await p.goto(url, wait_until='load', timeout=30000); await p.wait_for_timeout(2500)
                        await scan(p, '開いた直後', found)
                        if mob:
                            try: await p.tap('.nav-burger', timeout=2000); await p.evaluate("() => document.querySelectorAll('.nav-cbtn').forEach(b => b.click())"); await p.wait_for_timeout(300); await scan(p, 'メニュー', found); await p.tap('.nav-burger', timeout=2000)
                            except Exception: pass
                        else:
                            try: await p.evaluate("() => document.querySelectorAll('.nav-cat').forEach(li => li.classList.add('open'))"); await p.wait_for_timeout(200); await scan(p, 'メニュー', found); await p.evaluate("() => document.querySelectorAll('.nav-cat').forEach(li => li.classList.remove('open'))")
                            except Exception: pass
                        if 'tools/bear-hunt' in rel:
                            # 世代を選ぶ前の画面（URL に何も付けずに開いた状態）も調べる
                            p2 = await c.new_page(); await p2.goto('http://127.0.0.1:%d/%s' % (PORT, rel), wait_until='load', timeout=30000); await p2.wait_for_timeout(2500)
                            await scan(p2, '世代を選ぶ前', found)
                            await p2.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)"); await p2.wait_for_timeout(500); await scan(p2, '世代を選ぶ前（詳細を開く）', found); await p2.close()
                            await bear(p, found, mock)
                        elif 'tools/' in rel: await generic(p, found)
                        await p.evaluate('() => window.scrollTo(0, document.body.scrollHeight)'); await p.wait_for_timeout(600); await scan(p, '最後までスクロール', found)
                    except Exception as e:
                        found[('error', 'load')] = {'kind': 'error', 'text': str(e)[:160], 'at': '', 'state': 'load'}
                    await c.close()
                    if found:
                        key = rel + (' [スマホ幅]' if mob else '')
                        report[key] = list(found.values()); total += len(found)
            await b.close()
    finally:
        srv.kill()
    json.dump(report, open('/tmp/en_check.json', 'w'), ensure_ascii=False, indent=1)
    for k, v in report.items():
        print('\n== %s  (%d件)' % (k, len(v)))
        for it in v[:400]: print('  [%s｜%s] %s    <%s>' % (it['kind'], it['state'], it['text'], it['at']))
    print('\n検査したページ: %d ／ 日本語が残っていたページ: %d ／ 合計 %d 件' % (len(pages), len(report), total))
    sys.exit(1 if total else 0)

asyncio.run(main())
