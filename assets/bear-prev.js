/* 熊狩シミュレーター: 前回の結果との差を結果欄に出す。
   値はこの端末のブラウザ内（localStorage "bh_prev"）にだけ保存し、どこにも送らない。
   「前回」＝30分以上前に最後に表示していた予測ダメージ。同じ訪問の中で数値を変えても基準は動かない。 */
(function(){
  var W=window, D=document, T=W.t||function(a){return a;}, KEY='bh_prev', GAP=30*60*1000;
  var el=D.getElementById('totalDmg'); if(!el) return;
  function load(){ try{ return JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(e){ return {}; } }
  function save(o){ try{ localStorage.setItem(KEY, JSON.stringify(o)); }catch(e){} }
  var st=load(), now=Date.now();
  if(st.cur && st.cur.v>0 && now-st.cur.t>GAP){ st.base=st.cur; }
  var base=(st.base && st.base.v>0) ? st.base : null;
  var box=D.createElement('div'); box.id='dmgPrev'; box.className='dmg-prev'; box.style.display='none';
  var unit=el.parentNode.querySelector('.dmg-unit'); (unit||el).parentNode.insertBefore(box,(unit||el).nextSibling);
  var css=D.createElement('style');
  css.textContent='.dmg-prev{margin-top:6px;font-size:12.5px;line-height:1.5;color:rgba(255,255,255,.88)}'
    +'.dmg-prev b{font-weight:800;font-size:14px;color:#fff;font-variant-numeric:tabular-nums}';
  D.head.appendChild(css);
  function fmt(n){ return Math.round(n).toLocaleString('ja-JP'); }
  function day(t){ var d=new Date(t); return (d.getMonth()+1)+'/'+d.getDate(); }
  function read(){ var s=(el.textContent||'').replace(/[^\d]/g,''); return s?parseInt(s,10):0; }
  var timer=null;
  function show(){
    var v=read();
    if(!(v>0)){ box.style.display='none'; return; }
    st.cur={v:v,t:Date.now()}; save(st);
    if(!base){ box.style.display='none'; return; }
    var diff=v-base.v, pct=base.v?diff/base.v*100:0;
    var mark=diff>0?'▲ +':(diff<0?'▼ −':'± ');
    box.innerHTML=T('前回（','Last time (')+day(base.t)+T('）','): ')+fmt(base.v)+T(' から ',' → ')
      +'<b>'+mark+Math.abs(pct).toFixed(1)+'%</b>'+(diff?'（'+(diff>0?'+':'−')+fmt(Math.abs(diff))+'）':'');
    box.style.display='block';
  }
  new MutationObserver(function(){ clearTimeout(timer); timer=setTimeout(show,700); }).observe(el,{childList:true,characterData:true,subtree:true});
  show();
})();
