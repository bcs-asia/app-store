/* The dashboard page: one file, no libraries; it asks for the token and reads /api/stats every 15 seconds. */
export const DASHBOARD = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BCS Store Live</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<style>
:root{--bg:#07080a;--panel:#12151a;--panel2:#171b22;--edge:#232830;--text:#f2f4f7;--dim:#8f98a6;--red:#e4002b;--ok:#2ecc71;--amber:#ffb020;--hover:#1a1e25;--shadow:0 1px 2px rgba(0,0,0,.4),0 10px 28px -14px rgba(0,0,0,.6)}
@media (prefers-color-scheme: light){:root{--bg:#f4f5f7;--panel:#fff;--panel2:#fafbfc;--edge:#e1e4ea;--text:#14171c;--dim:#5d6675;--amber:#b8720a;--hover:#f5f6f8;--shadow:0 1px 2px rgba(20,23,28,.06),0 10px 28px -14px rgba(20,23,28,.14)}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
header{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:12px;padding:16px 24px;border-bottom:1px solid var(--edge);background:var(--bg)}
header b{font-size:19px;font-weight:700;letter-spacing:-.01em}header i{display:inline-block;width:34px;height:13px;border-radius:2px;background:linear-gradient(100deg,#1c69d4 0 33%,#0a3d8f 33% 66%,var(--red) 66%);transform:skew(-20deg)}
header span{color:var(--dim);margin-left:auto;font-size:12.5px;font-variant-numeric:tabular-nums}
main{max-width:1180px;margin:0 auto;padding:28px 24px 60px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}
.card{position:relative;overflow:hidden;background:var(--panel);border:1px solid var(--edge);border-radius:10px;padding:18px 20px;box-shadow:var(--shadow)}
.card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--red)}
.card small{color:var(--dim);display:block;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:.06em;margin-bottom:6px}
.card strong{font-size:32px;font-weight:700;display:block;line-height:1.15;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.live strong{color:var(--ok)}
.card.locked strong{color:var(--amber)}.card.locked::before{background:var(--amber)}
h2{font-size:12px;text-transform:uppercase;letter-spacing:.07em;color:var(--dim);font-weight:700;margin:32px 0 10px;display:flex;align-items:center;gap:10px}
.lockbox{background:var(--panel);border:1px solid var(--edge);border-radius:10px;padding:18px 20px;box-shadow:var(--shadow)}
.lockbox h2{margin:0}
.lockbox p{margin:10px 0 0;color:var(--dim);font-size:13.5px;line-height:1.55;max-width:62ch}
.lockbox .btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.wrap{overflow-x:auto;border:1px solid var(--edge);border-radius:10px;box-shadow:var(--shadow)}
table{width:100%;border-collapse:separate;border-spacing:0;background:var(--panel)}
th,td{text-align:left;padding:10px 14px;border-bottom:1px solid var(--edge);white-space:nowrap;font-size:13.5px}
th{color:var(--dim);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.05em;background:var(--panel2)}
tbody tr:last-child td{border-bottom:none}tbody tr:hover td{background:var(--hover)}
td.n{text-align:right;font-variant-numeric:tabular-nums}
td.id{max-width:170px;overflow:hidden;text-overflow:ellipsis}
#tr td:last-child,#tr th:last-child{position:sticky;right:0}
#tr td:last-child{background:var(--panel);box-shadow:-10px 0 14px -10px rgba(0,0,0,.35)}
#tr th:last-child{background:var(--panel2)}
#tr tbody tr:hover td:last-child{background:var(--hover)}
.car{border-top:1px solid var(--edge);padding:14px 0 4px;margin-top:12px;overflow-wrap:anywhere}.car .btns{margin:10px 0 6px}.car .dim{color:var(--dim);font-size:13px}
.grid>div{min-width:0}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--dim);margin-right:8px}.dot.on{background:var(--ok);box-shadow:0 0 6px var(--ok)}
.lock{display:inline-block;padding:3px 9px;border-radius:10px;font-size:12px;font-weight:600}.lock.yes{background:rgba(228,0,43,.15);color:var(--red)}.lock.ok{background:rgba(46,204,113,.15);color:var(--ok)}.lock.no{background:rgba(143,152,166,.15);color:var(--dim)}
button.act{font-size:12.5px;padding:6px 12px;border-radius:6px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font-weight:600;cursor:pointer;transition:border-color .15s,background .15s}
button.act:hover{border-color:var(--red)}button.act:disabled{opacity:.5;cursor:default}
.topbtn{font-size:13px;padding:7px 14px;border-radius:6px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font-weight:600;cursor:pointer;transition:filter .15s}
.topbtn:hover{filter:brightness(1.07)}.topbtn.danger{background:var(--red);border-color:var(--red);color:#fff}.topbtn:disabled{opacity:.5;cursor:default}
#login{max-width:380px;margin:16vh auto;text-align:center;background:var(--panel);border:1px solid var(--edge);border-radius:12px;padding:32px 28px;box-shadow:var(--shadow)}
#login h2{margin:0 0 4px;justify-content:center}
#login input,#login button{width:100%;padding:12px;margin-top:10px;font-size:15px;border-radius:7px;border:1px solid var(--edge);background:var(--panel2);color:var(--text)}
#login button{background:var(--red);border-color:var(--red);color:#fff;cursor:pointer;font-weight:600}#login button:hover{filter:brightness(1.07)}
.err{color:var(--red);min-height:1.4em;margin-top:8px;font-size:13.5px}.empty{color:var(--dim);padding:14px;font-size:13.5px}
</style></head><body>
<header><i></i><b>BCS Store Live</b><a href="/cluster" style="color:var(--text);font-weight:600">BCS Cluster</a><a href="/apps" style="color:var(--text);font-weight:600">All apps</a><span id="stamp"></span></header>
<div id="login" hidden><h2>Dashboard token</h2><input id="tok" type="password" placeholder="Token" autocomplete="off"><button id="go">Open</button><div class="err" id="err"></div></div>
<main id="main" hidden>
<div class="cards">
<div class="card live"><small>Online now</small><strong id="online">-</strong></div>
<div class="card"><small>Installed</small><strong id="installed">-</strong></div>
<div class="card"><small>Active 24 hours</small><strong id="d1">-</strong></div>
<div class="card"><small>Active 7 days</small><strong id="d7">-</strong></div>
<div class="card"><small>Activated</small><strong id="activatedCount">-</strong></div>
<div class="card locked"><small>Locked</small><strong id="lockedCount">-</strong></div>
</div>
<h2>Find a car</h2>
<div class="lockbox">
<p>Type a car code or a chassis number. A part is enough, such as the last 7 characters of the chassis number.</p>
<div class="btns"><input id="q" maxlength="24" placeholder="Car code or chassis number" aria-label="Car code or chassis number" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:200px;padding:10px 12px;border-radius:6px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;font-size:16px;text-transform:uppercase"><button id="qGo" class="topbtn danger">Find</button><button id="qClear" class="topbtn" hidden>Clear</button></div>
<p id="qRes" role="status"></p><div id="qCars"></div>
</div>
<h2>Activate a car</h2>
<div class="lockbox" id="actBox">
<p>Type the car code (on the locked Store's popup, and in the Car code column below) and the chassis number. The car is then activated and cannot be locked. It opens at its next check-in: ask the customer to press "Check again" with the car online. If its popup says "Restart the head unit to finish setup", you can activate it here first; it opens after the restart.</p>
<div class="btns"><input id="actCode" maxlength="8" placeholder="Car code" autocomplete="off" style="width:130px;padding:10px 12px;border-radius:6px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;text-transform:uppercase"><input id="actVin" maxlength="17" placeholder="17-character VIN" autocomplete="off" style="flex:1;min-width:220px;padding:10px 12px;border-radius:6px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;text-transform:uppercase"><button id="actGo" class="topbtn danger">Activate and unlock</button></div>
<p id="actRes"></p>
</div>
<h2>Remote lock</h2>
<div class="lockbox">
<p>A locked Store shows "This Store is not activated, please contact your installer or BCS Team for the unlock" and nothing else works. Activated cars are never locked. Ten taps on the BCS logo (iDrive 8: on the lock picture) unlock a car in person, once for each Store version.</p>
<p id="protectState" style="margin:10px 0 0;font-weight:600"></p>
<div class="btns"><button id="protectBtn" class="topbtn">Protect current fleet</button><button id="lockAll" class="topbtn danger" disabled>Lock all not activated</button><button id="unlockAll" class="topbtn">Unlock all</button></div>
<p style="margin:8px 0 0;color:var(--dim);font-size:13px">Click <b>Protect current fleet</b> once before locking anything: it marks every car already installed as activated, so a Store update never locks an existing customer. New installs stay lockable.</p>
<p><label><input type="checkbox" id="autoLock"> Lock new installs from the GitHub source (not activated by BCS) - on by default</label></p>
<p><label><input type="checkbox" id="needVin"> <b>Lock every car without a registered chassis number</b> - existing customers too</label></p>
<p id="needState" style="margin:4px 0 0;color:var(--dim);font-size:13px"></p>
</div>
<div class="grid">
<div><h2>Countries</h2><div class="wrap"><table id="tc"></table></div></div>
<div><h2>Store versions</h2><div class="wrap"><table id="tv"></table></div><h2>iDrive</h2><div class="wrap"><table id="th"></table></div></div>
</div>
<h2>Latest installs<button id="exp" class="topbtn" style="margin-left:auto">Export all (CSV)</button></h2><div class="wrap"><table id="tr"></table></div>
<p class="empty">Every Store 3.3.0 or later that reaches the internet is counted once. Online = heard from in the last 10 minutes. Addresses are shortened.</p>
</main>
<script>
var last=null;
var tok=sessionStorage.getItem('bcs-token')||'';
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ago(t,now){var s=Math.max(0,now-t);return s<90?s+' s ago':s<5400?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago'}
function flag(c){return c&&c.length===2?String.fromCodePoint.apply(null,c.toUpperCase().split('').map(function(x){return 127397+x.charCodeAt(0)}))+' ':''}
function rows(el,head,list,fn){el.innerHTML='<tr>'+head.map(function(h){return '<th'+(h[1]?' class="n"':'')+'>'+h[0]+'</th>'}).join('')+'</tr>'+(list.length?list.map(fn).join(''):'<tr><td colspan="'+head.length+'" class="empty">Nothing yet</td></tr>')}
function act(r,what,label){return '<button class="act" data-id="'+esc(r.id)+'" data-do="'+what+'" data-vin="'+esc(r.vin||'')+'">'+label+'</button>'}
function draw(d){
 $('online').textContent=d.online;$('installed').textContent=d.installed;$('d1').textContent=d.active24h;$('d7').textContent=d.active7d;$('lockedCount').textContent=d.locked||0;$('activatedCount').textContent=d.activated||0;last=d;$('protectState').textContent=d.fleetProtected?'Fleet protected - existing cars will not be locked by updates.':'Fleet NOT protected yet - click Protect current fleet before locking.';$('protectState').style.color=d.fleetProtected?'var(--ok)':'var(--amber)';$('lockAll').disabled=!d.fleetProtected;$('protectBtn').disabled=!!d.fleetProtected;if(!$('autoLock').disabled){$('autoLock').checked=!!d.autoLock}if(!$('needVin').disabled){$('needVin').checked=!!d.needVin}$('needState').textContent=d.needVin?d.noVin+' of '+d.installed+' cars are locked by this. Activate a car with its car code and chassis number to open it.':'Turning this on locks '+d.noVin+' of '+d.installed+' cars at their next check-in.';$('unlockAll').disabled=!!d.needVin;if(d.needVin){$('lockAll').disabled=true;$('protectState').textContent='Only cars with a registered chassis number are open.';$('protectState').style.color='var(--amber)'}
 rows($('tc'),[['Country'],['Installs',1],['Online',1]],d.byCountry,function(r){return '<tr><td>'+flag(r.k)+esc(r.k||'Unknown')+'</td><td class="n">'+r.n+'</td><td class="n">'+(r.online||0)+'</td></tr>'});
 rows($('tv'),[['Version'],['Installs',1]],d.byVersion,function(r){return '<tr><td>'+esc(r.k||'Unknown')+'</td><td class="n">'+r.n+'</td></tr>'});
 rows($('th'),[['Head unit'],['Installs',1]],d.byHmi,function(r){return '<tr><td>'+esc(r.k||'Unknown')+'</td><td class="n">'+r.n+'</td></tr>'});
 rows($('tr'),[['Status'],['Car code'],['Chassis (VIN)'],['Location'],['Address'],['Store'],['iDrive'],['State'],['Last seen'],['First seen'],['']],d.recent,function(r){
  var on=d.now-r.lastSeen<=d.onlineWindow;
  return '<tr><td><span class="dot'+(on?' on':'')+'"></span>'+(on?'Online':'Offline')+'</td><td class="id">'+esc(r.id.toUpperCase())+'</td><td>'+(r.vin?esc(r.vin):'<span class="empty">not received</span>')+(r.vin&&r.carVin&&r.carVin!==r.vin?'<br><span class="empty">car says '+esc(r.carVin)+'</span>':'')+'</td><td>'+flag(r.country)+esc([r.city,r.region,r.country].filter(Boolean).join(', ')||'Unknown')+'</td><td>'+esc(r.ip)+'</td><td>'+esc(r.ver)+'</td><td>'+esc(r.hmi)+'</td><td><span class="lock '+(r.activated?'ok':r.locked?'yes':'no')+'">'+(r.activated?'Activated':r.locked?'Locked':'Not activated')+'</span></td><td>'+ago(r.lastSeen,d.now)+'</td><td>'+ago(r.firstSeen,d.now)+'</td><td>'+(r.activated?act(r,'deactivate','Deactivate'):act(r,'fill','Activate')+' '+(d.needVin?'':r.locked?act(r,'unlock','Unlock'):act(r,'lock','Lock')))+'</td></tr>'});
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
$('tr').addEventListener('click',pressed);
function pressed(e){
 var b=e.target.closest('button.act');if(!b){return}
 var what=b.getAttribute('data-do'),id=b.getAttribute('data-id');
 if(what==='fill'){$('actCode').value=id.toUpperCase();$('actVin').value=b.getAttribute('data-vin');$('actRes').textContent='';$('actBox').scrollIntoView({block:'center'});$('actVin').focus();return}
 if(what==='deactivate'&&!confirm('Take back the activation of '+id.toUpperCase()+'? Its Store is locked at the next check-in.')){return}
 b.disabled=true;
 post('/api/'+what,{id:id}).then(function(r){if(!r.ok){throw 0}load();if(found){return find(found)}}).catch(function(){$('stamp').textContent='Action failed'}).then(function(){b.disabled=false})}
$('protectBtn').onclick=function(){
 if(!confirm('Mark every car currently installed as activated, so updates never lock them? Do this once, before locking anything.')){return}
 $('protectBtn').disabled=true;
 post('/api/protect-existing').then(function(r){return r.json()}).then(function(d){$('stamp').textContent='Protected '+(d.protected||0)+' cars';return load()}).catch(function(){$('stamp').textContent='Action failed';$('protectBtn').disabled=false})};
$('lockAll').onclick=function(){
 if(!confirm('Lock '+(last?last.notActivated:'all')+' cars that are not activated? This includes customers whose chassis number BCS does not have yet. Each one stays locked until you activate or unlock it.')){return}
 $('lockAll').disabled=true;
 post('/api/lock-unregistered').then(function(r){if(!r.ok){throw 0}return load()}).catch(function(){$('stamp').textContent='Action failed'}).then(function(){$('lockAll').disabled=false})};
$('unlockAll').onclick=function(){
 $('unlockAll').disabled=true;
 post('/api/unlock-all').then(function(r){if(!r.ok){throw 0}return load()}).catch(function(){$('stamp').textContent='Action failed'}).then(function(){$('unlockAll').disabled=false})};
function activate(move){
 var code=$('actCode').value.trim(),v=$('actVin').value.trim().toUpperCase();
 $('actGo').disabled=true;$('actRes').textContent='Activating...';
 post('/api/activate',{id:code,vin:v,move:!!move}).then(function(r){return r.json().then(function(d){
  if(r.status===409){
   if(confirm('This VIN is already activated on car '+d.other.toUpperCase()+'. Move it to '+code.toUpperCase()+'? The other one is then no longer activated.')){return activate(true)}
   $('actRes').textContent='Nothing changed.';return}
  if(!r.ok){$('actRes').textContent=d.error||'Action failed';return}
  $('actRes').textContent=d.waiting?'Saved. '+code.toUpperCase()+' has not checked in yet: compare the code with the car, then restart the head unit with the car online. It is activated by itself.':code.toUpperCase()+' is activated with '+v+'. It opens at its next check-in.';$('actCode').value='';$('actVin').value='';if(found){find(found)}return load()})
 }).catch(function(){$('actRes').textContent='Action failed'}).then(function(){$('actGo').disabled=false})}
$('actGo').onclick=function(){activate(false)};
$('actVin').onkeydown=function(e){if(e.key==='Enter'){activate(false)}};
$('autoLock').onchange=function(){
 var box=$('autoLock'),on=box.checked;box.disabled=true;
 post('/api/auto-lock',{on:on}).then(function(r){if(!r.ok){throw 0}}).catch(function(){box.checked=!on;$('stamp').textContent='Action failed'}).then(function(){box.disabled=false})};
$('needVin').onchange=function(){
 var box=$('needVin'),on=box.checked;
 if(on&&!confirm('Lock '+(last?last.noVin+' of '+last.installed:'all')+' cars? Every car without a registered chassis number is locked at its next check-in, existing customers too, until you activate it.')){box.checked=false;return}
 box.disabled=true;
 post('/api/need-vin',{on:on}).then(function(r){if(!r.ok){throw 0}}).catch(function(){box.checked=!on;$('stamp').textContent='Action failed'}).then(function(){box.disabled=false;return load()})};
var found='';
function stateOf(r){return '<span class="lock '+(r.activated?'ok':r.locked?'yes':'no')+'">'+(r.activated?'Activated':r.locked?'Locked':'Not activated')+'</span>'}
function actsOf(r,needVin){return r.activated?act(r,'deactivate','Deactivate'):act(r,'fill','Activate')+' '+(needVin?'':r.locked?act(r,'unlock','Unlock'):act(r,'lock','Lock'))}
function find(q){
 return post('/api/search',{q:q}).then(function(r){return r.json().then(function(d){
  if(!r.ok){$('qRes').textContent=r.status===401?'Wrong token':d.error||'Search failed';$('qCars').innerHTML='';found='';return}
  found=q;$('qClear').hidden=false;
  var n=d.cars.length+d.waiting.length;
  $('qRes').textContent=n?(d.more?'More than 50 cars: type more of the code or chassis number.':n+(n===1?' car':' cars')+' found.'):'No car found. It may not have checked in yet: restart its head unit with the car online.';
  $('qCars').innerHTML=d.waiting.map(function(w){return '<div class="car"><b>'+esc(w.id.toUpperCase())+'</b> <span class="lock no">Waiting for its first check-in</span><div>'+esc(w.vin)+'</div><div class="btns"><button class="act" data-id="'+esc(w.id)+'" data-do="deactivate">Cancel</button></div></div>'}).join('')+
   d.cars.map(function(r){var on=d.now-r.lastSeen<=d.onlineWindow;
    return '<div class="car"><b>'+esc(r.id.toUpperCase())+'</b> '+stateOf(r)+'<div>'+(r.vin?esc(r.vin):'Chassis number not received')+(r.vin&&r.carVin&&r.carVin!==r.vin?' (car says '+esc(r.carVin)+')':'')+'</div><div class="dim"><span class="dot'+(on?' on':'')+'"></span>'+(on?'Online':'Last seen '+ago(r.lastSeen,d.now))+' &middot; Store '+esc(r.ver||'?')+' &middot; '+esc(r.hmi||'?')+' &middot; '+esc([r.city,r.country].filter(Boolean).join(', ')||'Unknown')+'</div><div class="btns">'+actsOf(r,d.needVin)+'</div></div>'}).join('')})
 }).catch(function(){$('qRes').textContent='Search failed'})}
function startFind(){
 var q=$('q').value.trim();
 $('qGo').disabled=true;$('qRes').textContent='Searching...';
 find(q).then(function(){$('qGo').disabled=false})}
$('qGo').onclick=startFind;
$('q').onkeydown=function(e){if(e.key==='Enter'){startFind()}};
$('qClear').onclick=function(){found='';$('q').value='';$('qRes').textContent='';$('qCars').innerHTML='';$('qClear').hidden=true;$('q').focus()};
$('qCars').addEventListener('click',pressed);
$('go').onclick=function(){tok=$('tok').value.trim();sessionStorage.setItem('bcs-token',tok);load()};
$('tok').onkeydown=function(e){if(e.key==='Enter'){$('go').onclick()}};
if(tok){load()}else{$('login').hidden=false}
setInterval(function(){if(tok){load()}},15000);
</script></body></html>`;
