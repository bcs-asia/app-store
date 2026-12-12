/* The dashboard page: one file, no libraries; it asks for the token and reads /api/stats every 15 seconds. */
export const DASHBOARD = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BCS Store Live</title>
<style>
:root{--bg:#07080a;--panel:#12151a;--edge:#232830;--text:#f2f4f7;--dim:#8f98a6;--red:#e4002b;--ok:#2ecc71;--amber:#ffb020}
@media (prefers-color-scheme: light){:root{--bg:#f4f5f7;--panel:#fff;--edge:#dfe2e8;--text:#14171c;--dim:#5d6675;--amber:#b8720a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{display:flex;align-items:center;gap:12px;padding:18px 20px;border-bottom:1px solid var(--edge)}
header b{font-size:20px;letter-spacing:.02em}header i{display:inline-block;width:34px;height:12px;background:linear-gradient(100deg,#1c69d4 0 33%,#0a3d8f 33% 66%,var(--red) 66%);transform:skew(-20deg)}
header span{color:var(--dim);margin-left:auto;font-size:13px}
main{max-width:1100px;margin:0 auto;padding:20px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
.card{background:var(--panel);border:1px solid var(--edge);border-radius:6px;padding:16px;border-left:3px solid var(--red)}
.card small{color:var(--dim);display:block;text-transform:uppercase;font-size:12px;letter-spacing:.06em}
.card strong{font-size:38px;font-weight:650;display:block;line-height:1.15}
.live strong{color:var(--ok)}
.card.locked strong{color:var(--amber)}
h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--dim);margin:28px 0 8px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--edge);border-radius:6px;overflow:hidden}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid var(--edge);white-space:nowrap}th{color:var(--dim);font-weight:500;font-size:12px}
td.n{text-align:right;font-variant-numeric:tabular-nums}.wrap{overflow-x:auto}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--dim);margin-right:8px}.dot.on{background:var(--ok);box-shadow:0 0 6px var(--ok)}
.lock{display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;font-weight:600}.lock.yes{background:rgba(228,0,43,.15);color:var(--red)}.lock.no{background:rgba(143,152,166,.15);color:var(--dim)}
button.act{font-size:12px;padding:5px 10px;border-radius:5px;border:1px solid var(--edge);background:var(--panel);color:var(--text);cursor:pointer}
button.act:hover{border-color:var(--red)}button.act:disabled{opacity:.5;cursor:default}
.topbtn{font-size:13px;padding:6px 12px;border-radius:5px;border:1px solid var(--edge);background:var(--panel);color:var(--text);cursor:pointer;margin-left:8px}
.topbtn.danger{background:var(--red);border-color:var(--red);color:#fff}.topbtn:disabled{opacity:.5;cursor:default}
#login{max-width:360px;margin:15vh auto;text-align:center}#login input,#login button{width:100%;padding:11px;margin-top:10px;font-size:15px;border-radius:5px;border:1px solid var(--edge);background:var(--panel);color:var(--text)}
#login button{background:var(--red);border-color:var(--red);color:#fff;cursor:pointer}
.err{color:var(--red);min-height:1.4em;margin-top:8px}.empty{color:var(--dim);padding:14px}
</style></head><body>
<header><i></i><b>BCS Store Live</b><span id="stamp"></span></header>
<div id="login" hidden><h2>Dashboard token</h2><input id="tok" type="password" placeholder="Token" autocomplete="off"><button id="go">Open</button><div class="err" id="err"></div></div>
<main id="main" hidden>
<div class="cards">
<div class="card live"><small>Online now</small><strong id="online">-</strong></div>
<div class="card"><small>Installed</small><strong id="installed">-</strong></div>
<div class="card"><small>Active 24 hours</small><strong id="d1">-</strong></div>
<div class="card"><small>Active 7 days</small><strong id="d7">-</strong></div>
<div class="card locked"><small>Locked</small><strong id="lockedCount">-</strong></div>
</div>
<h2>Remote lock <button id="lockAll" class="topbtn danger">Lock all</button><button id="unlockAll" class="topbtn">Unlock all</button></h2>
<p class="empty">Locking an install shows "Contact BCS Automotive Solutions" on its Store and hides Apps, Tools and Sources. Tap the BCS logo 10 times on a locked Store to unlock it in person, once.</p>
<div class="grid">
<div><h2>Countries</h2><div class="wrap"><table id="tc"></table></div></div>
<div><h2>Store versions</h2><div class="wrap"><table id="tv"></table></div><h2>iDrive</h2><div class="wrap"><table id="th"></table></div></div>
</div>
<h2>Latest installs <button id="exp" style="float:right;font-size:13px">Export all (CSV)</button></h2><div class="wrap"><table id="tr"></table></div>
<p class="empty">Every Store 3.3.0 or later that reaches the internet is counted once. Online = heard from in the last 10 minutes. Addresses are shortened.</p>
</main>
<script>
var tok=sessionStorage.getItem('bcs-token')||'';
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ago(t,now){var s=Math.max(0,now-t);return s<90?s+' s ago':s<5400?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago'}
function flag(c){return c&&c.length===2?String.fromCodePoint.apply(null,c.toUpperCase().split('').map(function(x){return 127397+x.charCodeAt(0)}))+' ':''}
function rows(el,head,list,fn){el.innerHTML='<tr>'+head.map(function(h){return '<th'+(h[1]?' class="n"':'')+'>'+h[0]+'</th>'}).join('')+'</tr>'+(list.length?list.map(fn).join(''):'<tr><td colspan="'+head.length+'" class="empty">Nothing yet</td></tr>')}
function draw(d){
 $('online').textContent=d.online;$('installed').textContent=d.installed;$('d1').textContent=d.active24h;$('d7').textContent=d.active7d;$('lockedCount').textContent=d.locked||0;
 rows($('tc'),[['Country'],['Installs',1],['Online',1]],d.byCountry,function(r){return '<tr><td>'+flag(r.k)+esc(r.k||'Unknown')+'</td><td class="n">'+r.n+'</td><td class="n">'+(r.online||0)+'</td></tr>'});
 rows($('tv'),[['Version'],['Installs',1]],d.byVersion,function(r){return '<tr><td>'+esc(r.k||'Unknown')+'</td><td class="n">'+r.n+'</td></tr>'});
 rows($('th'),[['Head unit'],['Installs',1]],d.byHmi,function(r){return '<tr><td>'+esc(r.k||'Unknown')+'</td><td class="n">'+r.n+'</td></tr>'});
 rows($('tr'),[['Status'],['Install'],['Location'],['Address'],['Store'],['iDrive'],['Locked'],['Last seen'],['First seen'],['']],d.recent,function(r){
  var on=d.now-r.lastSeen<=d.onlineWindow;
  return '<tr><td><span class="dot'+(on?' on':'')+'"></span>'+(on?'Online':'Offline')+'</td><td>'+esc(r.id)+'</td><td>'+flag(r.country)+esc([r.city,r.region,r.country].filter(Boolean).join(', ')||'Unknown')+'</td><td>'+esc(r.ip)+'</td><td>'+esc(r.ver)+'</td><td>'+esc(r.hmi)+'</td><td><span class="lock '+(r.locked?'yes':'no')+'">'+(r.locked?'Locked':'Unlocked')+'</span></td><td>'+ago(r.lastSeen,d.now)+'</td><td>'+ago(r.firstSeen,d.now)+'</td><td><button class="act" data-id="'+esc(r.id)+'" data-locked="'+(r.locked?1:0)+'">'+(r.locked?'Unlock':'Lock')+'</button></td></tr>'});
 $('stamp').textContent='Updated '+new Date().toLocaleTimeString();
}
function load(){
 fetch('/api/stats',{headers:{authorization:'Bearer '+tok},cache:'no-store'}).then(function(r){
  if(r.status===401){sessionStorage.removeItem('bcs-token');$('main').hidden=true;$('login').hidden=false;$('err').textContent=tok?'Wrong token':'';tok='';return null}
  return r.json()}).then(function(d){if(d){$('login').hidden=true;$('main').hidden=false;draw(d)}}).catch(function(){$('stamp').textContent='Offline'})}
function post(path,body){return fetch(path,{method:'POST',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},cache:'no-store',body:body?JSON.stringify(body):undefined})}
$('exp').onclick=function(){
 $('exp').disabled=true;
 fetch('/api/export.csv',{headers:{authorization:'Bearer '+tok},cache:'no-store'}).then(function(r){if(!r.ok){throw 0}return r.blob()}).then(function(b){
  var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='bcs-store-installs.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},4000)
 }).catch(function(){$('stamp').textContent='Export failed'}).then(function(){$('exp').disabled=false})};
$('tr').addEventListener('click',function(e){
 var b=e.target.closest('button.act');if(!b){return}
 b.disabled=true;
 post(b.getAttribute('data-locked')==='1'?'/api/unlock':'/api/lock',{id:b.getAttribute('data-id')}).then(function(r){if(!r.ok){throw 0}return load()}).catch(function(){$('stamp').textContent='Action failed'}).then(function(){b.disabled=false})});
$('lockAll').onclick=function(){
 if(!confirm('Lock every BCS Store? Each one will show "Contact BCS Automotive Solutions" until unlocked, one by one or with Unlock all.')){return}
 $('lockAll').disabled=true;
 post('/api/lock-all').then(function(r){if(!r.ok){throw 0}return load()}).catch(function(){$('stamp').textContent='Action failed'}).then(function(){$('lockAll').disabled=false})};
$('unlockAll').onclick=function(){
 $('unlockAll').disabled=true;
 post('/api/unlock-all').then(function(r){if(!r.ok){throw 0}return load()}).catch(function(){$('stamp').textContent='Action failed'}).then(function(){$('unlockAll').disabled=false})};
$('go').onclick=function(){tok=$('tok').value.trim();sessionStorage.setItem('bcs-token',tok);load()};
$('tok').onkeydown=function(e){if(e.key==='Enter'){$('go').onclick()}};
if(tok){load()}else{$('login').hidden=false}
setInterval(function(){if(tok){load()}},15000);
</script></body></html>`;
