/* The BCS Cluster page: one file, no libraries; the token is the dashboard's (typed there or here once). */
export const CLUSTER_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BCS Cluster licenses</title>
<style>
:root{--bg:#07080a;--panel:#12151a;--panel2:#171b22;--edge:#232830;--text:#f2f4f7;--dim:#9aa3b1;--red:#c90026;--bad:#ff6b7f;--ok:#2ecc71;--amber:#ffb020;--go:#1f8f45}
@media (prefers-color-scheme: light){:root{--bg:#f4f5f7;--panel:#fff;--panel2:#fafbfc;--edge:#d9dde4;--text:#14171c;--dim:#5d6675;--bad:#c90026;--ok:#157a3c;--amber:#8f5a00}}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding:14px 24px;border-bottom:1px solid var(--edge)}header b{font-size:19px}
header a{color:var(--dim);text-decoration:none;padding:8px 0;border-bottom:3px solid transparent}header a.on{color:var(--text);font-weight:700;border-color:#e4002b}#stamp{margin-left:auto;color:var(--dim);font-size:13px}
main{max-width:1180px;margin:0 auto;padding:24px;display:grid;gap:22px;grid-template-columns:minmax(0,1fr)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.card,.box{background:var(--panel);border:1px solid var(--edge);border-radius:10px;padding:16px 18px}.card small{color:var(--dim);font-size:13px;display:block}.card strong{font-size:32px;line-height:1.2;font-variant-numeric:tabular-nums}
h2{font-size:18px;margin:0 0 12px}.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
input{height:46px;padding:0 14px;border-radius:7px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;font-size:16px}#q{flex:1 1 240px;min-width:0;text-transform:uppercase}
button{min-height:44px;padding:0 16px;border-radius:7px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;font-weight:600;cursor:pointer}button.go{background:var(--go);border-color:var(--go);color:#fff}button.red{background:var(--red);border-color:var(--red);color:#fff}button:disabled{opacity:.5;cursor:default}
.car{border-top:1px solid var(--edge);padding:14px 0;margin-top:14px;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center}.car>div:first-child{flex:1 1 280px;min-width:0;overflow-wrap:anywhere}.car b{font-size:18px}.dim{color:var(--dim)}
.wrap{overflow-x:auto;border:1px solid var(--edge);border-radius:10px}table{width:100%;border-collapse:collapse;background:var(--panel)}th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--edge);white-space:nowrap}thead th{color:var(--dim);font-size:13px;background:var(--panel2)}tbody tr:last-child>*{border-bottom:0}td .row{flex-wrap:nowrap;gap:6px}
.ok{color:var(--ok);font-weight:600}.soon{color:var(--amber);font-weight:600}.over{color:var(--bad);font-weight:600}.off{font-weight:700}
#login{max-width:380px;margin:14vh auto;padding:0 20px;display:grid;gap:12px}#msg{min-height:1.5em;margin:10px 0 0}
</style></head><body>
<header><b>BCS Live</b><a href="/">BCS Store</a><a href="/cluster" class="on" aria-current="page">BCS Cluster</a><span id="stamp" role="status"></span></header>
<form id="login" hidden><label for="tok">Dashboard token</label><input id="tok" type="password" autocomplete="off"><button class="red">Open</button><div id="err" class="over" role="alert"></div></form>
<main id="main" hidden>
<div class="cards"><div class="card"><small>Cluster installed</small><strong id="installed">-</strong></div><div class="card"><small>Active license</small><strong id="active" class="ok">-</strong></div><div class="card"><small>Ends within 30 days</small><strong id="soon" class="soon">-</strong></div><div class="card"><small>Expired</small><strong id="expired" class="over">-</strong></div><div class="card"><small>Turned off by BCS</small><strong id="off">-</strong></div></div>
<div class="box"><h2><label for="q">Find a car by car code or chassis number</label></h2><form id="find" class="row"><input id="q" maxlength="24" autocomplete="off" spellcheck="false"><button class="red">Find</button><button type="button" id="clear" hidden>Clear</button></form><p id="msg" role="status" class="dim">A part is enough, such as the last 7 characters of the chassis number.</p><div id="cars"></div></div>
<div><h2>Cars with BCS Cluster</h2><div class="wrap"><table><thead><tr><th scope="col">Car code</th><th scope="col">Chassis number</th><th scope="col">Version</th><th scope="col">License ends</th><th scope="col">State</th><th scope="col">Last seen</th><th scope="col">Action</th></tr></thead><tbody id="rows"></tbody></table></div>
<p class="dim">A car takes a change at its next check-in: when BCS Store opens, at "Check again" on the lock screen, or within six hours, with the car online. A theme on the cluster is only taken off while the car stands. Cars show here from BCS Store 3.6.1 on.</p></div>
</main>
<script>
var tok=sessionStorage.getItem('bcs-token')||'',found='';
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function day(s){return +s.slice(6,8)+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+s.slice(4,6)-1]+' '+s.slice(0,4)}
function iso(s){return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8)}
function left(e,t){return Math.round((Date.parse(iso(e))-Date.parse(iso(t)))/864e5)}
function ago(t,now){var s=Math.max(0,now-t);return s<5400?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago'}
function state(r,t){var n=left(r.ends,t);return r.off?'<span class="off">Turned off by BCS</span>':n<0?'<span class="over">Expired</span>':n<=30?'<span class="soon">'+(n===0?'Last day':n===1?'1 day left':n+' days left')+'</span>':'<span class="ok">Active</span>'}
function btn(r,what,label,cls){return '<button type="button" data-id="'+esc(r.id)+'" data-ends="'+esc(r.ends)+'" data-do="'+what+'"'+(cls?' class="'+cls+'"':'')+'>'+label+'</button>'}
function acts(r,t,all){var need=left(r.ends,t)<=30;return '<div class="row">'+(r.off?btn(r,'on','Activate','go'):'')+btn(r,'renew',all?'Renew 6 months':'Renew',need&&!r.off?'go':'')+(all?btn(r,'date','Set end date'):'')+(r.off?'':btn(r,'off','Deactivate'))+'</div>'}
function api(path,body){return fetch(path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},cache:'no-store',body:body?JSON.stringify(body):undefined}).then(function(r){if(r.status===401){sessionStorage.removeItem('bcs-token');$('err').textContent=tok?'Wrong token':'';tok='';$('main').hidden=true;$('login').hidden=false;throw new Error('Token needed')}return r.json().then(function(d){if(!r.ok){throw new Error(d.error||'Failed')}return d})})}
function load(){return api('/api/cluster').then(function(d){$('login').hidden=true;$('main').hidden=false;['installed','active','soon','expired','off'].forEach(function(k){$(k).textContent=d[k]});
 $('rows').innerHTML=d.cars.map(function(r){return '<tr><th scope="row">'+esc(r.id.toUpperCase())+'</th><td>'+(esc(r.vin)||'<span class="dim">Not received</span>')+'</td><td>'+esc(r.ver)+'</td><td>'+day(r.ends)+'</td><td>'+state(r,d.today)+'</td><td>'+ago(r.lastSeen,d.now)+'</td><td>'+acts(r,d.today)+'</td></tr>'}).join('')||'<tr><td colspan="7" class="dim">No car yet</td></tr>';
 $('stamp').textContent='Updated '+new Date().toLocaleTimeString()}).catch(function(e){$('stamp').textContent=e.message})}
function find(){return api('/api/cluster/search',{q:found}).then(function(d){$('clear').hidden=false;$('msg').textContent=d.cars.length?d.cars.length+(d.cars.length===1?' car':' cars')+' found.':'No car with BCS Cluster found. It may not have checked in yet.';
 $('cars').innerHTML=d.cars.map(function(r){return '<div class="car"><div><b>'+esc(r.id.toUpperCase())+'</b> '+state(r,d.today)+'<div class="dim">'+(esc(r.vin)||'Chassis number not received')+' &middot; Cluster '+esc(r.ver)+' &middot; '+day(r.starts)+' to '+day(r.ends)+' &middot; seen '+ago(r.lastSeen,d.now)+(r.country?' &middot; '+esc([r.city,r.country].filter(Boolean).join(', ')):'')+'</div></div>'+acts(r,d.today,true)+'</div>'}).join('')}).catch(function(e){$('msg').textContent=e.message;$('cars').innerHTML=''})}
document.addEventListener('click',function(e){var b=e.target.closest('button[data-do]');if(!b){return}
 var what=b.getAttribute('data-do'),id=b.getAttribute('data-id'),body={id:id};
 if(what==='date'){var v=prompt('Last day of the license for '+id.toUpperCase()+' (YYYY-MM-DD)',iso(b.getAttribute('data-ends')));if(!v){return}body.ends=v.trim();what='renew'}
 if(what==='off'&&!confirm('Deactivate BCS Cluster on '+id.toUpperCase()+'? All its themes go off at the next check-in, once the car stands.')){return}
 b.disabled=true;api('/api/cluster/'+what,body).then(function(d){$('stamp').textContent=id.toUpperCase()+(d.off?': deactivated':': active to '+day(d.ends));return Promise.all([load(),found?find():0])}).catch(function(x){$('stamp').textContent=x.message;alert(x.message)}).then(function(){b.disabled=false})});
$('find').onsubmit=function(e){e.preventDefault();found=$('q').value.trim();if(found){find()}};
$('clear').onclick=function(){found='';$('q').value='';$('cars').innerHTML='';$('msg').textContent='';$('clear').hidden=true;$('q').focus()};
$('login').onsubmit=function(e){e.preventDefault();tok=$('tok').value.trim();sessionStorage.setItem('bcs-token',tok);load()};
if(tok){load()}else{$('login').hidden=false}
setInterval(function(){if(tok){load()}},30000);
</script></body></html>`;
