import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
const mod = await import(new URL('../dist/worker.js', import.meta.url).href);
const worker = mod.default;

/* D1 / KV の最小モック */
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url),'utf8'));
const D1 = { prepare: sql => ({ bind: (...a) => ({
  first: async () => db.prepare(sql).get(...a) ?? null,
  all:   async () => ({ results: db.prepare(sql).all(...a) }),
  run:   async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: r.changes } }; } }) }) };
const kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } };
const env = { DB: D1, STATS: KV, ALLOWED_ORIGINS: 'https://whitesim-lab.com', WINDOW_DAYS: '90', MIN_PUBLISH: '10', MIN_TIER_SPLIT: '30', CLIENT_SALT: 'test' };
const req = (method, path, body, ip='1.2.3.4') => new Request('https://api.whitesim-lab.com'+path, { method,
  headers: { 'content-type':'application/json', 'Origin':'https://whitesim-lab.com', 'CF-Connecting-IP': ip }, body: body ? JSON.stringify(body) : undefined });
const call = async (...a) => { const r = await worker.fetch(req(...a), env); return { status: r.status, body: await r.json() }; };

let pass = 0, fail = 0;
const t = (name, cond, extra='') => { if (cond) pass++; else fail++; console.log((cond?'  ✅ ':'  ❌ ')+name+(extra?'  '+extra:'')); };

console.log('--- 妥当性チェック ---');
let r = await call('POST','/v1/submit',{ days:1200, tier:'whale', inf:'jeronimo', lan:'mia', mks:'aisling', ratio:[1,4,95], damage:5000000 });
t('正常投稿 → 200', r.status===200, JSON.stringify(r.body.diag));
const key1 = r.body.editKey, id1 = r.body.id;
r = await call('POST','/v1/submit',{ days:1200, tier:'f2p', inf:'aisling', lan:'mia', mks:'jeronimo' },'9.9.9.9');
t('弓枠に盾英雄 → 400', r.status===400 && r.body.fields.includes('inf:cls'), JSON.stringify(r.body.fields));
r = await call('POST','/v1/submit',{ days:100, tier:'mid', inf:'hector', lan:'mia', mks:'aisling' },'9.9.9.8');
t('未実装世代の英雄 → 400', r.status===400 && r.body.fields.includes('inf:gen'), JSON.stringify(r.body.fields));
r = await call('POST','/v1/submit',{ days:1200, tier:'whale', inf:'jeronimo', lan:'mia', mks:'aisling', ratio:[50,50,50] },'9.9.9.7');
t('比率が100にならない → 400', r.status===400 && r.body.fields.includes('ratio'));
r = await call('POST','/v1/submit',{ days:1200, tier:'ultra', inf:'jeronimo', lan:'mia', mks:'aisling' },'9.9.9.6');
t('不正な課金帯 → 400', r.status===400 && r.body.fields.includes('tier'));

r = await call('POST','/v1/submit',{ gen:16, tier:'f2p', inf:'hector', lan:'mia', mks:'aisling' },'9.9.9.5');
t('gen で投稿 → 200・第16世代として判定', r.status===200 && r.body.diag.gen===16, JSON.stringify(r.body.diag && r.body.diag.lag));
r = await call('POST','/v1/submit',{ gen:99, tier:'f2p', inf:'hector', lan:'mia', mks:'aisling' },'9.9.9.4');
t('範囲外の gen → 400', r.status===400 && r.body.fields.includes('gen'));
r = await call('POST','/v1/submit',{ gen:16, tier:'f2p', inf:'hector', lan:'mia', mks:'aisling' },'9.9.9.3');
t('比率なしでも投稿できる（任意項目）', r.status===200);
console.log('--- 上書き・削除 ---');
r = await call('POST','/v1/submit',{ days:1200, tier:'whale', inf:'natalia', lan:'mia', mks:'aisling', damage:6000000 });
t('同日同IPの再投稿は上書き（同じid）', r.body.id===id1, r.body.id+' vs '+id1);
t('キー無し再投稿では編集キーがローテーションする', r.body.editKey && r.body.editKey!==key1);
const key2 = r.body.editKey;
r = await call('POST','/v1/submit',{ days:1200, tier:'whale', inf:'jeronimo', lan:'mia', mks:'aisling', editKey:key1 },'5.5.5.5');
t('古いキーは無効（別IPなら新規行になる）', r.body.id!==id1);
const idStale = r.body.id;
r = await call('POST','/v1/submit',{ days:1200, tier:'whale', inf:'jeronimo', lan:'mia', mks:'aisling', editKey:key2 },'5.5.5.5');
t('現行キーでの更新は別IPでも同じid・キー維持', r.body.id===id1 && r.body.editKey===key2);
await call('DELETE','/v1/submit/'+idStale,{ editKey: (await call('POST','/v1/submit',{ days:1200, tier:'whale', inf:'jeronimo', lan:'mia', mks:'aisling' },'5.5.5.5')).body.editKey });
t('id1 系の有効行は1（gen経路の2件は別IP）', db.prepare("select count(*) c from submissions where status='ok'").get().c===3);
r = await call('DELETE','/v1/submit/'+id1,{ editKey:'wrongkey' });
t('間違った編集キーでは削除されない', r.body.removed===false);
r = await call('DELETE','/v1/submit/'+id1,{ editKey:key2 });
t('正しい編集キーで削除', r.body.removed===true && db.prepare("select status from submissions where id=?").get(id1).status==='removed');

console.log('--- 世代ごとに1件 ---');
r = await call('POST','/v1/submit',{ gen:3, tier:'mid', inf:'jeronimo', lan:'mia', mks:'alonso', comment:'G3の感想' },'40.0.0.1');
const g10id = r.body.id, g10key = r.body.editKey;
r = await call('POST','/v1/submit',{ gen:5, tier:'mid', inf:'jeronimo', lan:'mia', mks:'gwen', comment:'G5の感想' },'40.0.0.1');
t('同じ人・同じ日でも世代が違えば別の投稿になる', r.body.id!==g10id && db.prepare("select count(*) c from submissions where client_hash=(select client_hash from submissions where id=?) and status='ok'").get(g10id).c===2);
r = await call('POST','/v1/submit',{ gen:7, tier:'mid', inf:'jeronimo', lan:'mia', mks:'bradley', comment:'G7', editKey: g10key },'40.0.0.2');
t('別世代に古い編集キーを付けても上書きせず新規', r.body.id!==g10id && db.prepare('select comment from submissions where id=?').get(g10id).comment==='G3の感想');
r = await call('POST','/v1/submit',{ gen:3, tier:'mid', inf:'natalia', lan:'mia', mks:'alonso', comment:'G3を書き直し', editKey: g10key },'40.0.0.2');
t('同じ世代なら編集キーで上書き', r.body.id===g10id && db.prepare('select comment from submissions where id=?').get(g10id).comment==='G3を書き直し');

console.log('--- 集計 ---');
/* 第16世代環境に40件、第8世代に5件 投げる */
const H = JSON.parse(fs.readFileSync(new URL('../src/heroes-min.json', import.meta.url),'utf8'));
const pick = (cls, maxGen, i) => { const a = H.filter(h=>h.cls===cls && h.gen<=maxGen && h.rar==='SSR'); return a[i % a.length].id; };
for (let i=0;i<40;i++) await call('POST','/v1/submit',{ days:1200+i, tier:['f2p','mid','whale'][i%3],
  inf: i<25 ? 'jeronimo' : pick('inf',16,i), lan: i<30 ? 'mia' : pick('lan',16,i), mks: i<20 ? 'aisling' : pick('mks',16,i),
  ratio:[1,4,95], damage: 1000000 + i*250000 + (i===39 ? 90000000 : 0) }, '10.0.0.'+i);
for (let i=0;i<5;i++) await call('POST','/v1/submit',{ days:530+i, tier:'mid', inf:'gatot', lan:'mia', mks:'bradley' }, '10.0.1.'+i);
await worker.scheduled({}, env);
const s16 = JSON.parse(kv.get('stats:v4:gen:16')), s8 = JSON.parse(kv.get('stats:v4:gen:8')), sum = JSON.parse(kv.get('stats:v4:summary'));
t('summary に全世代分', Object.keys(sum.gens).length>=16, JSON.stringify({g16:sum.gens[16], g8:sum.gens[8]}));
t('第16世代 n=42 公開', s16.n===42 && s16.published===true, 'n='+s16.n);
r = await call('GET','/v1/stats/summary');
await call('POST','/v1/submit',{ gen:12, tier:'mid', inf:'jeronimo', lan:'mia', mks:'rufus' },'10.0.2.1');
const sum2 = (await call('GET','/v1/stats/summary')).body;
t('summary の件数は投稿直後に反映（第12世代 0→1、published は日次のまま）', r.body.gens[12].n===0 && sum2.gens[12].n===1 && sum2.gens[12].published===false && sum2.liveCounts===true, JSON.stringify(sum2.gens[12]));
t('第8世代 n=5 は非公開', s8.n===5 && s8.published===false);
t('盾枠1位はジェロニモ', s16.slot.inf[0].id==='jeronimo' && s16.slot.inf[0].pct>=60, JSON.stringify(s16.slot.inf[0]));
t('組み合わせTOPが出る', s16.comps[0].ids.length===3 && s16.comps[0].count>=15, JSON.stringify(s16.comps[0]));
t('口コミ投稿だけの世代はダメージ統計を出さない（条件がそろっていないため）', s16.damage===null && s16.dev===null);
t('平均世代ラグ', typeof s16.lag.inf==='number' && s16.lag.inf>10, JSON.stringify(s16.lag));
t('n≥30 なので課金帯別内訳あり', Object.keys(s16.byTier).length===3, JSON.stringify(Object.fromEntries(Object.entries(s16.byTier).map(([k,v])=>[k,v.n]))));
r = await call('GET','/v1/stats/16');
t('GET /v1/stats/16 が KV から返る', r.status===200 && r.body.n===42);
r = await call('GET','/v1/stats/99');
t('存在しない世代 → 404', r.status===404);

console.log('--- 投稿直後の診断 ---');
r = await call('POST','/v1/submit',{ days:1200, tier:'f2p', inf:'flint', lan:'mia', mks:'vulcanus', damage:3000000 },'7.7.7.7');
const d = r.body.diag;
t('世代ラグ（盾G2→14, 槍G3→13, 弓G13→3）', d.lag.inf===14 && d.lag.lan===13 && d.lag.mks===3, JSON.stringify(d.lag));
t('理論値との差分（無課金の最適との比較・swap枠が返る）', d.theory && d.theory.ids.length===3 && Array.isArray(d.theory.swap), JSON.stringify(d.theory));
t('同世代内の順位が返る', d.rank && d.rank.n>=5 && d.rank.pct>0, JSON.stringify(d.rank));

console.log('--- 口コミ（ひとこと） ---');
r = await call('POST','/v1/submit',{ gen:10, tier:'f2p', inf:'hector', lan:'mia', mks:'blanchette', damage:12000000, comment:'ブランシュに替えて1割伸びた。\n無課金ならヘクトーで十分', nick:'たろう' },'20.0.0.1');
t('ひとこと付き投稿 → review:true', r.status===200 && r.body.review===true, JSON.stringify(r.body));
const rid = r.body.id, rkey = r.body.editKey;
r = await call('POST','/v1/submit',{ gen:10, tier:'whale', inf:'jeronimo', lan:'mia', mks:'blanchette', comment:'詳細はこちら https://example.com/xx' },'20.0.0.2');
t('URL入りは弾く', r.status===400 && r.body.fields.includes('comment:url'), JSON.stringify(r.body.fields));
r = await call('POST','/v1/submit',{ gen:10, tier:'whale', inf:'jeronimo', lan:'mia', mks:'blanchette', comment:'運営は死ね' },'20.0.0.2');
t('NGワードは弾く', r.status===400 && r.body.fields.includes('comment:ng'));
r = await call('POST','/v1/submit',{ gen:10, tier:'whale', inf:'jeronimo', lan:'mia', mks:'blanchette', comment:'x'.repeat(500), nick:'n'.repeat(40) },'20.0.0.2');
t('長すぎる本文・名前は切り詰めて受理', r.status===200 && r.body.review===true);
r = await call('GET','/v1/reviews/10');
t('GET /v1/reviews/10: 新しい順・2件・本文と構成', r.body.items.length===2 && r.body.items[0].comment.length===200 && r.body.items[1].nick==='たろう' && r.body.items[1].inf==='hector' && r.body.items[1].damage===12000000, JSON.stringify(r.body.items[1]));
t('ひとこと無しの投稿は口コミに出ない（第16世代は0件）', (await call('GET','/v1/reviews/16')).body.items.length===0);
r = await call('POST','/v1/submit',{ gen:10, tier:'mid', inf:'jeronimo', lan:'mia', mks:'blanchette', damage:99000000, comment:'ダメージは内緒', showDamage:false },'20.0.0.3');
t('showDamage:false → 口コミにダメージが出ない（統計用には保存）', r.status===200 && (await call('GET','/v1/reviews/10')).body.items.find(i=>i.comment==='ダメージは内緒').damage===null && db.prepare('select damage from submissions where id=?').get(r.body.id).damage===99000000);
r = await call('POST','/v1/submit',{ gen:10, tier:'f2p', inf:'hector', lan:'mia', mks:'blanchette', comment:'書き直しました', editKey: rkey },'20.0.0.1');
t('同じ編集キーで上書き → 本文が更新', r.body.id===rid && (await call('GET','/v1/reviews/10')).body.items.some(i=>i.id===rid && i.comment==='書き直しました'));
/* 通報 */
r = await call('POST','/v1/report/'+rid,{},'30.0.0.1'); t('通報 1件目', r.body.ok && r.body.reports===1, JSON.stringify(r.body));
r = await call('POST','/v1/report/'+rid,{},'30.0.0.1'); t('同じクライアントの再通報は数えない', r.body.reports===1);
await call('POST','/v1/report/'+rid,{},'30.0.0.2'); r = await call('POST','/v1/report/'+rid,{},'30.0.0.3');
t('3件で自動非表示', r.body.reports===3 && !(await call('GET','/v1/reviews/10')).body.items.some(i=>i.id===rid));
r = await call('POST','/v1/report/zzzz',{}); t('存在しないIDの通報 → 404', r.status===404);
/* 運営者 */
r = await call('GET','/v1/admin/reviews?key=nope'); t('ADMIN_KEY 未設定なら管理APIは403', r.status===403);
const envA = { ...env, ADMIN_KEY:'secret' };
const callA = async (method, path, body) => { const x = await worker.fetch(req(method, path, body), envA); return { status:x.status, body: await x.json() }; };
r = await callA('GET','/v1/admin/reviews?key=secret&status=reported');
t('管理一覧: 通報済みが見える', r.status===200 && r.body.items.length===1 && r.body.items[0].id===rid && r.body.items[0].reports===3, JSON.stringify(r.body.items.map(i=>[i.id,i.status,i.reports])));
r = await callA('POST','/v1/admin/reviews/'+rid,{ key:'secret', action:'show' });
t('運営者が表示に戻す → 通報数リセット・再表示', r.body.changed && (await call('GET','/v1/reviews/10')).body.items.some(i=>i.id===rid) && db.prepare('select reports from submissions where id=?').get(rid).reports===0);
r = await callA('POST','/v1/admin/reviews/'+rid,{ key:'secret', action:'hide' });
t('運営者が非表示', r.body.changed && !(await call('GET','/v1/reviews/10')).body.items.some(i=>i.id===rid));
r = await callA('POST','/v1/admin/reviews/'+rid,{ key:'wrong', action:'show' }); t('合言葉違いは403', r.status===403);
r = await call('DELETE','/v1/submit/'+rid,{ editKey: rkey }); t('投稿者が削除すると口コミも消える', r.body.removed===true);
t('cleanText/textProblem', mod.cleanText('  a\u0000b   c\r\n\r\n\r\nd ', 100)==='ab c\n\nd' && mod.textProblem('www.example.com')==='url' && mod.textProblem('ふつうの感想')===null && mod.textProblem('ゴミ構成', '')==='ng' && mod.textProblem('ぬるぽ', 'ぬるぽ')==='ng');

console.log('--- 利用データの自動記録 ---');
{
  const cid = i => (i.toString(16).padStart(4,'0')).repeat(8);
  const base = (i, o={}) => ({ cid: cid(i), gen: 9, leader: { inf:{id:'jeronimo',gear:3}, lan:{id:'mia',gear:0}, mks:{id:'bradley',gear:5} },
    joiners: ['jessie','jasser','seoyoon','jessie'], tier: 10, fc: 3,
    stats: { teamAtk:300+i, teamLeth:250, atkInf:180, lethInf:150, atkLan:190, lethLan:160, atkMks:220, lethMks:170 },
    troops: [10000, 40000, 150000], damage: 2000000 + i*100000, calib: 0.63, ...o });
  const cnt = w => db.prepare('select count(*) c from usage where '+w).get().c;
  let u = await call('POST','/v1/usage', base(1), '50.0.0.1');
  t('利用データを記録 → counted', u.status===200 && u.body.counted===true && cnt("status='ok' and gen=9")===1, JSON.stringify(u.body));
  u = await call('POST','/v1/usage', base(1, { damage: 2500000 }), '50.0.0.1');
  t('同じブラウザ×同じ世代は上書き（1件のまま・hits=2）', cnt('gen=9')===1 && db.prepare('select hits,damage,joiners,ratio_mks from usage where gen=9').get().hits===2);
  t('乗せ英雄は並べ替えて保存・比率は兵数から計算', (x => x.joiners==='jasser,jessie,jessie,seoyoon' && x.ratio_mks===75)(db.prepare('select joiners,ratio_mks from usage where gen=9').get()));
  u = await call('POST','/v1/usage', base(2, { stats: { teamAtk:99999, teamLeth:250, atkInf:180, lethInf:150, atkLan:190, lethLan:160, atkMks:220, lethMks:170 } }), '50.0.0.2');
  t('攻撃% が非現実的 → flagged（保存はするが集計外）', u.body.counted===false && u.body.flag==='stat_range' && cnt("status='flagged'")===1, JSON.stringify(u.body));
  const fl = async (i, o) => (await call('POST','/v1/usage', base(i, o), '50.0.1.'+i)).body.flag;
  t('全部同じ数字 → stat_uniform', await fl(3, { stats: Object.fromEntries(['teamAtk','teamLeth','atkInf','lethInf','atkLan','lethLan','atkMks','lethMks'].map(k=>[k,999])) })==='stat_uniform');
  t('ほぼ全部0 → stat_zero', await fl(4, { stats: Object.fromEntries(['teamAtk','teamLeth','atkInf','lethInf','atkLan','lethLan','atkMks','lethMks'].map((k,j)=>[k,j?0:10])) })==='stat_zero');
  t('兵数が非現実的 → troops', await fl(5, { troops: [0, 0, 90000000] })==='troops');
  t('補正係数Cが違っても除外しない（ダメージは共通の係数で計算済み）', await fl(6, { calib: 25 })===undefined && await fl(7, { calib: 0.01 })===undefined);
  u = await call('POST','/v1/usage', base(8, { leader: { inf:{id:'mia'}, lan:{id:'mia'}, mks:{id:'bradley'} } }), '50.0.0.8');
  t('兵種違いの英雄 → 400（保存しない）', u.status===400 && u.body.fields.includes('inf:cls') && cnt("cid_hash!=''")===7, JSON.stringify(u.body));
  u = await call('POST','/v1/usage', base(9, { joiners: ['aisling'] }), '50.0.0.9');
  t('未実装世代の乗せ英雄 → 400', u.status===400 && u.body.fields.includes('joiners'));
  u = await worker.fetch(new Request('https://api.whitesim-lab.com/v1/usage', { method:'POST', headers:{ 'Origin':'https://evil.example' }, body: JSON.stringify(base(10)) }), env);
  t('許可していないサイトからは 403', u.status===403);
  u = await worker.fetch(Object.assign(new Request('https://api.whitesim-lab.com/v1/usage', { method:'POST', headers:{ 'Origin':'https://whitesim-lab.com', 'content-type':'text/plain' }, body: JSON.stringify(base(11)) }), { cf: { country: 'DE' } }), env);
  t('EEA からは記録しない', (await u.json()).reason==='region' && cnt('gen=9')===7);
  /* 第9世代に 30 件（うち1件は桁違いのダメージ）→ 集計 */
  for (let i=20;i<50;i++) await call('POST','/v1/usage', base(i, { joiners: i%3 ? ['jessie','jasser','seoyoon','jessie'] : ['jessie','jessie','jessie','jessie'],
    leader: { inf:{id: i%4 ? 'jeronimo':'flint'}, lan:{id:'mia'}, mks:{id:'bradley'} }, damage: i===49 ? 9e9 : 1000000 + (i-20)*200000 }), '60.0.0.'+i);
  /* 口コミ投稿と紐づけ（二重に数えない） */
  const sb = await call('POST','/v1/submit',{ gen:9, tier:'mid', inf:'jeronimo', lan:'mia', mks:'bradley', cid: cid(20), comment:'G9の感想' },'60.0.0.20');
  t('口コミ投稿に cid → 利用データに課金帯と投稿IDが付く', (x => x.spend_tier==='mid' && x.sub_id===sb.body.id)(db.prepare('select spend_tier, sub_id from usage where spend_tier is not null').get()));
  await worker.scheduled({}, env);
  const s9 = JSON.parse(kv.get('stats:v4:gen:9'));
  t('第9世代 n=33（ok の利用データのみ・投稿は二重に数えない）', s9.n===33 && s9.published, 'n='+s9.n);
  t('集結主の人気ランキング', s9.slot.inf[0].id==='jeronimo' && s9.comps[0].ids.join()==='jeronimo,mia,bradley', JSON.stringify(s9.comps[0]));
  t('乗せ英雄の人気ランキング（英雄別・組み合わせ）', s9.joiners && s9.joiners.heroes[0].id==='jessie' && s9.joiners.heroes[0].pct===100 && s9.joiners.sets[0].ids.join()==='jasser,jessie,jessie,seoyoon', JSON.stringify(s9.joiners.sets[0]));
  t('ダメージ分位は利用データから', s9.damage && s9.damage.n>=30 && s9.damage.median>1e6, JSON.stringify(s9.damage));
  t('偏差値の母集団（桁違いの1件は除外）', s9.dev && s9.dev.n===32 && s9.dev.marks[2].score===50 && s9.dev.marks[2].damage>1e6 && s9.dev.marks[2].damage<1e7 && s9.dev.hist.reduce((a,b)=>a+b.n,0)===32, JSON.stringify(s9.dev.marks));
  u = await call('POST','/v1/usage', base(1, { damage: s9.dev.marks[3].damage }), '50.0.0.1');
  t('記録の応答に偏差値の母集団が付く', u.body.dev && u.body.dev.n===32 && Math.abs(50+10*(Math.log10(s9.dev.marks[3].damage)-u.body.dev.mu)/u.body.dev.sd-60)<0.1, JSON.stringify(u.body));
  const sm = (await call('GET','/v1/stats/summary')).body;
  t('summary の件数に利用データが入る', sm.gens[9].n===33, JSON.stringify(sm.gens[9]));
  /* 第5世代: 定時集計の時点では0件 → その後10件たまったら、次の閲覧で即公開される */
  for (let i=200;i<210;i++) await call('POST','/v1/usage', base(i, { gen: 5, leader:{ inf:{id:'jeronimo'}, lan:{id:'mia'}, mks:{id:'gwen'} }, joiners:['jessie','jasser'] }), '80.0.0.'+i);
  t('集計前は KV 上は未公開', JSON.parse(kv.get('stats:v4:gen:5')).published===false);
  const g5 = (await call('GET','/v1/stats/5')).body;
  t('10件に届いた世代は定時集計を待たず公開', g5.published===true && g5.n>=10 && g5.slot.mks[0].id==='gwen' && JSON.parse(kv.get('stats:v4:gen:5')).published===true, JSON.stringify({n:g5.n,p:g5.published}));
  /* モデルの版数と実測値 */
  {
    const one = (w) => db.prepare('select damage, mv, observed from usage where cid_hash=(select cid_hash from usage where gen=3 order by created_at desc limit 1) and gen=3').get();
    const b3 = (o) => base(300, { gen: 3, leader:{ inf:{id:'jeronimo'}, lan:{id:'mia'}, mks:{id:'alonso'} }, joiners:['jessie'], troops:[2000,8000,190000], damage: 100000000, ...o });
    await call('POST','/v1/usage', b3({}), '90.0.0.1');
    let r3 = one();
    const f = mod.v1toV2Factor({ troops: 200000 });
    t('旧版から届いた値は新しい基準に直して保存（合計20万なら約0.70倍）', r3.mv===2 && Math.abs(r3.damage/100000000 - f) < 0.01 && f > 0.69 && f < 0.71, JSON.stringify(r3)+' f='+f.toFixed(3));
    await call('POST','/v1/usage', b3({ mv: 2, damage: 70000000, observed: 65000000 }), '90.0.0.1');
    r3 = one();
    t('新版の値はそのまま保存・実測値も保存', r3.mv===2 && r3.damage===70000000 && r3.observed===65000000, JSON.stringify(r3));
    await call('POST','/v1/usage', b3({ mv: 2, damage: 71000000 }), '90.0.0.1');
    t('実測値を送らない更新では、前の実測値を消さない', one().observed===65000000);
    db.prepare("update usage set mv=1, damage=100000000 where gen=3").run();
    await worker.scheduled({}, env);
    r3 = one();
    t('保存済みの旧版の行は集計時に自動で直る', r3.mv===2 && Math.abs(r3.damage/100000000 - f) < 0.01, JSON.stringify(r3));
    const pub = JSON.stringify([(await call('GET','/v1/stats/3')).body, (await call('GET','/v1/stats/summary')).body, (await call('GET','/v1/reviews/3')).body]);
    t('実測値はどの公開応答にも出ない', !/observed|65000000/.test(pub));
  }
  const envR = { ...env, USAGE_PER_IP_DAILY: '2' };
  const cr = async i => (await worker.fetch(req('POST','/v1/usage', base(100+i, { gen: 4, leader:{ inf:{id:'jeronimo'}, lan:{id:'mia'}, mks:{id:'alonso'} }, joiners:[] }), '70.0.0.1'), envR)).status;
  t('同じIPからの大量作成は 429', await cr(1)===200 && await cr(2)===200 && await cr(3)===429);
  u = await call('DELETE','/v1/usage', { cid: cid(1) });
  t('利用データの削除（統計に使わない）', u.body.removed===1 && cnt('gen=9')===36, JSON.stringify(u.body)+' '+cnt('gen=9'));
  t('usageLimits は vars で上書きできる', mod.usageLimits({ USAGE_STAT_MAX: '500' }).statMax===500 && mod.usageLimits({}).statMax===3000);
}

console.log('--- v150: 第17世代の初期値データの自動除外 ---');
{
  const cid = i => 'a' + i.toString(16).padStart(31,'0');
  const g17 = (i, o={}) => ({ cid: cid(i), gen: 17, leader: { inf:{id:'jeronimo',gear:0}, lan:{id:'mia',gear:0}, mks:{id:'alonso',gear:0} },
    joiners: ['jessie','jasser','seoyoon','wayne'], tier: 9, fc: 0,
    stats: { teamAtk:100+i, teamLeth:90, atkInf:120, lethInf:110, atkLan:130, lethLan:115, atkMks:150, lethMks:125 },
    troops: [20000, 60000, 120000], damage: 3000000 + i*50000, calib: 0.63, mv: 2, ...o });
  const st = i => db.prepare("select status, flag, gen_chosen from usage where gen=17 and team_atk=?").get(100+i);
  /* 「世代の選択が必須になる前に届いた行」にする（最後の更新を境目より前へ） */
  const until = mod.genDefaultUntil(env);
  const makeOld = i => db.prepare("update usage set updated_at=?, created_at=? where gen=17 and team_atk=?").run(until - 86400, until - 86400, 100+i);
  t('境目は既定で 2026-10-10T15:00:00Z（設定で変えられる）', until === Date.UTC(2026, 9, 10, 15) / 1000
    && mod.genDefaultUntil({ GEN_DEFAULT_UNTIL: '2026-10-09T00:00:00Z' }) === Date.UTC(2026, 9, 9) / 1000 && mod.genDefaultUntil({ GEN_DEFAULT_UNTIL: 'x' }) === 0);
  let u = await call('POST','/v1/usage', g17(1), '17.0.0.1');
  t('いま届いた第17世代の行は、gc が無くても数える（v148 以降の画面は世代を選ばないと送らない）', u.status===200 && u.body.counted===true && st(1).status==='ok', JSON.stringify(u.body));
  u = await call('POST','/v1/usage', g17(2, { gc: 1 }), '17.0.0.2');
  t('gc=1 は記録として保存される', u.body.counted===true && st(2).status==='ok' && st(2).gen_chosen===1, JSON.stringify(st(2)));
  u = await call('POST','/v1/usage', g17(3, { leader: { inf:{id:'hector'}, lan:{id:'mia'}, mks:{id:'eleanor'} } }), '17.0.0.3');
  u = await call('POST','/v1/usage', g17(4, { joiners: ['jessie','aiden'] }), '17.0.0.4');
  u = await call('POST','/v1/usage', g17(5, { gen: 16, leader: { inf:{id:'jeronimo'}, lan:{id:'mia'}, mks:{id:'alonso'} } }), '17.0.0.5');
  for (let i=10;i<22;i++) await call('POST','/v1/usage', g17(i), '17.0.1.'+i);
  /* 1 と 2 は境目より後（そのまま）。3・4（第17世代の英雄入り）と 10〜21（初期編成のまま）を、境目より前に届いた行にする */
  [3, 4].forEach(makeOld); for (let i=10;i<22;i++) makeOld(i);
  db.prepare("update usage set updated_at=?, created_at=? where gen=16 and team_atk=105").run(until - 86400, until - 86400);
  t('（準備）第17世代は ok が16件', db.prepare("select count(*) c from usage where gen=17 and status='ok'").get().c===16);
  await worker.scheduled({}, env);
  t('集計のとき、境目より前の初期値データ（12件）だけが外れる', db.prepare("select count(*) c from usage where gen=17 and status='flagged' and flag='gen_default'").get().c===12
    && db.prepare("select count(*) c from usage where gen=17 and status='ok'").get().c===4, JSON.stringify(db.prepare("select status, count(*) c from usage where gen=17 group by status").all()));
  t('境目より前でも、第17世代の英雄がいる行は残る（集結主・乗せ）', st(3).status==='ok' && st(4).status==='ok');
  t('境目より後に届いた行は残る', st(1).status==='ok' && st(2).status==='ok');
  t('第17世代以外は対象外（境目より前の第16世代の行も残る）', db.prepare("select status from usage where gen=16 and team_atk=105").get().status==='ok');
  const s17 = JSON.parse(kv.get('stats:v4:gen:17'));
  t('第17世代の集計は残った4件だけ（10件未満なので非公開）', s17.n===4 && s17.published===false, JSON.stringify({n:s17.n,p:s17.published}));
  await worker.scheduled({}, env);
  t('何度集計しても結果は同じ', db.prepare("select count(*) c from usage where gen=17 and status='flagged' and flag='gen_default'").get().c===12);
  u = await call('POST','/v1/usage', g17(10, { damage: 9999999 }), '17.0.1.10');
  t('外れた人が計算し直すと、集計に戻る', u.body.counted===true && st(10).status==='ok' && st(10).flag===null);
  await worker.scheduled({}, env);
  t('戻った行は、次の集計でも外れない', st(10).status==='ok' && db.prepare("select count(*) c from usage where gen=17 and status='ok'").get().c===5);
  const sm17 = (await call('GET','/v1/stats/summary')).body;
  t('summary の件数にも除外が反映される', sm17.gens[17].n===5, JSON.stringify(sm17.gens[17]));
}

console.log('--- v150: ダメージ分位・要素別の分布・英雄の利用度 ---');
{
  const cid = i => 'b' + i.toString(16).padStart(31,'0');
  /* 第11世代に 60 件。ダメージは対数で等間隔（1千万〜10億）＋ 桁違いに小さい1件 */
  const g11 = (i, o={}) => ({ cid: cid(i), gen: 11, gc: 1, leader: { inf:{id: i%3 ? 'hector':'jeronimo', gear: i%11}, lan:{id:'mia', gear: 0}, mks:{id: i%2 ? 'rufus':'blanchette', gear: i%5} },
    joiners: i%4===0 ? ['jessie','jasser','seoyoon','wayne'] : ['jessie','jasser','reina','seoyoon'], tier: 9 + (i%3), fc: i%6,
    stats: { teamAtk:200+i, teamLeth:150+i, atkInf:300, lethInf:250, atkLan:320, lethLan:260, atkMks:400+i, lethMks:300+i },
    troops: i%5===0 ? [20000, 60000, 120000] : [2000+i*10, 8000, 150000+i*1000], damage: Math.round(1e7 * Math.pow(100, i/59)), calib: 0.63, mv: 2,
    lt: i%3===0 && i%2===0 ? 0 : 1, jt: i%4===0 ? 0 : 1, ...o });
  for (let i=0;i<60;i++) await call('POST','/v1/usage', g11(i), '11.0.'+(i>>4)+'.'+(i&15));
  await call('POST','/v1/usage', g11(60, { damage: 5 }), '11.0.9.9');
  await worker.scheduled({}, env);
  const s = JSON.parse(kv.get('stats:v4:gen:11'));
  t('（準備）第11世代 61件', s.n===61 && s.published, 'n='+s.n);
  t('ダメージ分位は偏差値と同じ母集団（対数で外れ値を除く）: 上位が落ちない', s.damage.n===s.dev.n && s.damage.n===60, JSON.stringify(s.damage)+' dev.n='+s.dev.n);
  t('中央値≈1億・上位10%≈6.3億（対数で等間隔なので）', Math.abs(Math.log10(s.damage.median)-8)<0.05 && Math.abs(Math.log10(s.damage.p90)-8.8)<0.06, JSON.stringify(s.damage));
  t('dev.q: 21点の分位表（昇順・50%が中央値付近）', s.dev.q && s.dev.q.p.length===21 && s.dev.q.d.length===21 && s.dev.q.p[10]===50 && s.dev.q.d.every((d,i,a)=>!i||d>=a[i-1]) && Math.abs(Math.log10(s.dev.q.d[10])-8)<0.05 && Math.abs(Math.log10(s.dev.q.d[18])-8.8)<0.05, JSON.stringify(s.dev.q.d.slice(8,13)));
  t('logTrim は対数で判定（1千万〜10億は残り、4e13 だけ落ちる）', mod.logTrim(Array.from({length:60},(_,i)=>1e7*Math.pow(100,i/59)).concat([4e13])).length===60);
  const f = s.factors;
  t('factors: 攻撃・殺傷の分位表（0〜100% の21点・昇順）', f && f.n===61 && f.stat.q.length===21 && f.stat.q.every((d,i,a)=>!i||d>=a[i-1]), JSON.stringify(f && f.stat && f.stat.q.slice(0,3)));
  const r0 = { ratio_inf:1, ratio_lan:5, ratio_mks:94, team_atk:200, team_leth:150, atk_inf:300, leth_inf:250, atk_lan:320, leth_lan:260, atk_mks:400, leth_mks:300 };
  const expect0 = (1*(1+5)*(1+4) + 5*(1+5.2)*(1+4.1) + 94*(1+6)*(1+4.5))/100;
  t('statIndex = 構成比で重みをつけた (1+攻撃%)×(1+殺傷%)', Math.abs(mod.statIndex(r0)-expect0)<1e-9 && mod.statIndex({ ...r0, ratio_inf:null })===null, mod.statIndex(r0)+' vs '+expect0);
  t('factors: 兵士数は初期値（2万/6万/12万）の行を除く', f.troops.n===61-13 && f.troops.q[0]>200000-50000 && !f.troops.q.includes(200000), JSON.stringify({n:f.troops.n,min:f.troops.q[0]}));
  t('factors: Tier×火晶ごとの人数・専用装備の合計ごとの人数', f.tier.n===61 && Object.values(f.tier.d).reduce((a,b)=>a+b,0)===61 && f.tier.d['9:0']>0 && f.gear.d.length===31 && f.gear.d.reduce((a,b)=>a+b,0)===61, JSON.stringify(f.tier.d));
  const us = s.usage;
  t('usage.all: 全員での人数（集結主・乗せ・どちらか）', us && us.all.nL===61 && us.all.nJ===61 && us.all.nA===61 && us.all.h.mia[0]===61 && us.all.h.jessie[1]===61 && us.all.h.jessie[2]===61 && us.all.h.hector[0]===40 && us.all.h.wayne[1]===16, JSON.stringify({mia:us.all.h.mia,wayne:us.all.h.wayne,hector:us.all.h.hector}));
  const nL = Array.from({length:61},(_,i)=>i).filter(i=>!(i%3===0&&i%2===0)).length, nJ = Array.from({length:61},(_,i)=>i).filter(i=>i%4!==0).length;
  t('usage.picked: 英雄を選び直した人だけ（lt=1 / jt=1 の行）', us.picked.nL===nL && us.picked.nJ===nJ && us.picked.h.wayne===undefined && us.picked.h.reina[1]===nJ, JSON.stringify({nL:us.picked.nL,nJ:us.picked.nJ,nA:us.picked.nA}));
  t('usage.use: 選び直した人が30人以上の役割は picked に切り替わる', us.min===30 && us.use.l==='picked' && us.use.j==='picked' && (us.picked.nA>=30 ? us.use.a==='picked' : us.use.a==='all'), JSON.stringify(us.use));
  t('usage.defaults: 初期編成と同じ編成の割合（乗せ 16/61）', Math.abs(us.defaults.j-16/61)<0.001 && us.defaults.l===0, JSON.stringify(us.defaults));
  /* 口コミ投稿の集結主は「自分で選んだ」として数える。乗せは無いので乗せの人数には入らない */
  await call('POST','/v1/submit',{ gen:11, tier:'mid', inf:'hector', lan:'mia', mks:'rufus' },'11.1.0.1');
  await worker.scheduled({}, env);
  const s2 = JSON.parse(kv.get('stats:v4:gen:11'));
  t('口コミ投稿: 集結主だけ数える（picked.nL +1・乗せは増えない）', s2.usage.picked.nL===nL+1 && s2.usage.picked.nJ===nJ && s2.usage.all.nL===62 && s2.usage.all.nJ===61, JSON.stringify({nL:s2.usage.picked.nL,nJ:s2.usage.picked.nJ}));
  const envP = { ...env, USAGE_PICKED_MIN: '1000' };
  await worker.scheduled({}, envP);
  t('USAGE_PICKED_MIN に届かない間は全員の数字を使う', JSON.parse(kv.get('stats:v4:gen:11')).usage.use.l==='all');
  await worker.scheduled({}, env);
  const v = mod.validateUsage(g11(1, { gc: 1, lt: true, jt: 0 }));
  const v0 = mod.validateUsage((o => { delete o.gc; delete o.lt; delete o.jt; return o; })(g11(1)));
  t('validateUsage: gc / lt / jt（無ければ null）', v.gc===1 && v.lt===1 && v.jt===0 && v0.gc===null && v0.lt===null && v0.jt===null);
}

console.log('--- v150: 列がまだ無い DB でも動く（Worker が自分で列を足す） ---');
{
  const old = new DatabaseSync(':memory:');
  old.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url),'utf8').replace(/^\s*(gen_chosen|lead_touched|join_touched)\s+INTEGER,.*$/gm, ''));
  const has = () => old.prepare("select name from pragma_table_info('usage')").all().map(r => r.name).filter(n => /gen_chosen|lead_touched|join_touched/.test(n)).length;
  const D1o = { prepare: sql => ({ bind: (...a) => ({
    first: async () => old.prepare(sql).get(...a) ?? null,
    all:   async () => ({ results: old.prepare(sql).all(...a) }),
    run:   async () => { const r = old.prepare(sql).run(...a); return { meta: { changes: r.changes } }; } }),
    run: async () => { const r = old.prepare(sql).run(); return { meta: { changes: r.changes } }; } }) };
  const kvo = new Map();
  const envO = { ...env, DB: D1o, STATS: { get: async k => kvo.get(k) ?? null, put: async (k, v) => { kvo.set(k, v); } } };
  t('（準備）古い表には新しい列が無い', has()===0);
  const body = { cid: 'c'.repeat(32), gen: 17, gc: 1, lt: 1, jt: 0, leader: { inf:{id:'hector'}, lan:{id:'mia'}, mks:{id:'rufus'} }, joiners: ['jessie'], tier: 10, fc: 2,
    stats: { teamAtk:300, teamLeth:250, atkInf:180, lethInf:150, atkLan:190, lethLan:160, atkMks:220, lethMks:170 }, troops: [10000, 40000, 150000], damage: 5000000, mv: 2 };
  const ro = await worker.fetch(req('POST','/v1/usage', body, '99.0.0.1'), envO);
  const jo = await ro.json();
  const rowO = old.prepare('select status, gen_chosen, lead_touched, join_touched from usage').get();
  t('保存のときに列が足され、印も保存される', ro.status===200 && jo.counted===true && has()===3 && rowO.gen_chosen===1 && rowO.lead_touched===1 && rowO.join_touched===0, JSON.stringify(rowO));
  const old2 = new DatabaseSync(':memory:');
  old2.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url),'utf8').replace(/^\s*(gen_chosen|lead_touched|join_touched)\s+INTEGER,.*$/gm, ''));
  const D12 = { prepare: sql => ({ bind: (...a) => ({
    first: async () => old2.prepare(sql).get(...a) ?? null,
    all:   async () => ({ results: old2.prepare(sql).all(...a) }),
    run:   async () => { const r = old2.prepare(sql).run(...a); return { meta: { changes: r.changes } }; } }),
    run: async () => { const r = old2.prepare(sql).run(); return { meta: { changes: r.changes } }; } }) };
  const kv2 = new Map();
  const env2 = { ...env, DB: D12, STATS: { get: async k => kv2.get(k) ?? null, put: async (k, v) => { kv2.set(k, v); } } };
  let ok2 = true; try { await worker.scheduled({}, env2); } catch (e) { ok2 = false; console.log(String(e)); }
  t('集計のときにも列が足される（保存より先に定時集計が走っても落ちない）', ok2 && old2.prepare("select name from pragma_table_info('usage')").all().filter(r => /gen_chosen|lead_touched|join_touched/.test(r.name)).length===3 && kv2.has('stats:v4:summary'));
}

console.log('--- 口コミの「いいね」 ---');
{
  let r = await call('POST','/v1/submit',{ gen:4, tier:'mid', inf:'jeronimo', lan:'mia', mks:'alonso', comment:'いいねのテスト用' },'61.0.0.1');
  const lid = r.body.id;
  t('（準備）口コミを投稿', r.status===200 && /^[a-f0-9]{24}$/.test(lid||''), JSON.stringify(r.body).slice(0,120));
  r = await call('POST','/v1/like/'+lid,{ cid:'aaaaaaaa1111', on:true },'61.0.0.2');
  t('いいね → 1', r.status===200 && r.body.likes===1 && r.body.liked===true, JSON.stringify(r.body));
  r = await call('POST','/v1/like/'+lid,{ cid:'aaaaaaaa1111', on:true },'61.0.0.2');
  t('同じ人がもう一度押しても増えない', r.body.likes===1);
  r = await call('POST','/v1/like/'+lid,{ cid:'bbbbbbbb2222', on:true },'61.0.0.2');
  t('同じ回線でも別のブラウザなら数える → 2', r.body.likes===2);
  r = await call('POST','/v1/like/'+lid,{ on:true },'61.0.0.3');
  t('cid が無いときは回線で1回 → 3', r.body.likes===3);
  r = await call('POST','/v1/like/'+lid,{ on:true },'61.0.0.3');
  t('cid なしの連打は増えない', r.body.likes===3);
  r = await call('POST','/v1/like/'+lid,{ cid:'aaaaaaaa1111', on:false },'61.0.0.2');
  t('取り消し → 2', r.status===200 && r.body.likes===2 && r.body.liked===false, JSON.stringify(r.body));
  r = await call('POST','/v1/like/'+lid,{ cid:'aaaaaaaa1111', on:false },'61.0.0.2');
  t('取り消しを重ねても減りすぎない', r.body.likes===2);
  r = await call('GET','/v1/reviews/4');
  const it = (r.body.items||[]).find(x => x.id===lid);
  t('口コミ一覧に likes が入る', it && it.likes===2 && r.body.items.every(x => typeof x.likes==='number'), JSON.stringify(it));
  r = await call('POST','/v1/like/'+'0'.repeat(24),{ cid:'aaaaaaaa1111' },'61.0.0.2');
  t('存在しない口コミ → 404', r.status===404);
  db.prepare("update submissions set review_status='hidden' where id=?").run(lid);
  r = await call('POST','/v1/like/'+lid,{ cid:'cccccccc3333' },'61.0.0.4');
  t('非表示の口コミには付けられない → 404', r.status===404);
  db.prepare("update submissions set review_status='ok' where id=?").run(lid);
  const envLim = { ...env, LIKE_DAILY_MAX: '1' };
  const rr = await worker.fetch(req('POST','/v1/like/'+lid,{ cid:'dddddddd4444' },'61.0.0.2'), envLim);
  t('同じ回線の1日の上限を超えると 429', rr.status===429);
  /* 古い DB（likes の表が無い）でも、Worker が自分で作る */
  const old3 = new DatabaseSync(':memory:');
  old3.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url),'utf8')); old3.exec('DROP TABLE likes');
  const D13 = { prepare: sql => ({ bind: (...a) => ({
    first: async () => old3.prepare(sql).get(...a) ?? null,
    all:   async () => ({ results: old3.prepare(sql).all(...a) }),
    run:   async () => { const x = old3.prepare(sql).run(...a); return { meta: { changes: x.changes } }; } }) }) };
  const env3 = { ...env, DB: D13, STATS: { get: async () => null, put: async () => {} } };
  const c3 = async (...a) => { const x = await worker.fetch(req(...a), env3); return { status: x.status, body: await x.json() }; };
  r = await c3('POST','/v1/submit',{ gen:4, tier:'mid', inf:'jeronimo', lan:'mia', mks:'alonso', comment:'古いDB' },'62.0.0.1');
  const oid = r.body.id;
  r = await c3('GET','/v1/reviews/4');
  t('表が無くても口コミ一覧が返る（likes は 0）', r.status===200 && r.body.items.length===1 && r.body.items[0].likes===0, JSON.stringify(r.body).slice(0,160));
  old3.exec('DROP TABLE likes');
  r = await c3('POST','/v1/like/'+oid,{ cid:'eeeeeeee5555' },'62.0.0.2');
  t('表が無くても、いいねで表が作られる', r.status===200 && r.body.likes===1 && old3.prepare("select count(*) c from likes").get().c===1, JSON.stringify(r.body));
}

console.log(`\n結果: ${pass} 件OK / ${fail} 件NG`);
process.exit(fail?1:0);
