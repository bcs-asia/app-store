/* The BCS Cluster page: one file, no libraries; the token is the dashboard's (typed there or here once). */
import { STYLE } from './style.js';
export const CLUSTER_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BCS Cluster licenses</title>
<style>
${STYLE}.themes{list-style:none;margin:0;padding:6px 18px;background:var(--panel);border:1px solid var(--edge);border-radius:12px}.themes li{display:grid;grid-template-columns:28px minmax(120px,210px) 1fr auto;gap:4px 14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--edge)}.themes li:last-child{border:0}
.themes i{font-style:normal;color:var(--dim);font-variant-numeric:tabular-nums}.themes b{font-size:16px}.themes .bar{height:12px;background:#1c69d4;border-radius:3px;margin:0;min-width:0}.themes strong{font-variant-numeric:tabular-nums;text-align:right;min-width:104px}.themes small{color:var(--dim);font-size:13.5px;font-weight:400}
@media (max-width:640px){.themes li{grid-template-columns:24px 1fr auto}.themes .track{grid-column:2/4;grid-row:2}}
</style></head><body>
<header><b>BCS Live</b><a href="/">BCS Store</a><a href="/cluster" class="on" aria-current="page">BCS Cluster</a><a href="/apps">All apps</a><span id="stamp" role="status"></span></header>
<form id="login" hidden><label for="tok">Dashboard token</label><input id="tok" type="password" autocomplete="off"><button class="red">Open</button><div id="err" class="over" role="alert"></div></form>
<main id="main" hidden>
<div class="cards"><div class="card"><small>Cluster installed</small><strong id="installed">-</strong></div><div class="card"><small>Active license</small><strong id="active" class="ok">-</strong></div><div class="card"><small>Ends within 30 days</small><strong id="soon" class="soon">-</strong></div><div class="card"><small>Expired</small><strong id="expired" class="over">-</strong></div><div class="card"><small>Turned off by BCS</small><strong id="off">-</strong></div></div>
<div class="box"><h2><label for="q">Find a car by car code or chassis number</label></h2><form id="find" class="row"><input id="q" maxlength="24" autocomplete="off" spellcheck="false"><button class="red">Find</button><button type="button" id="clear" hidden>Clear</button></form><p id="msg" role="status" class="dim">A part is enough, such as the last 7 characters of the chassis number.</p><div id="cars"></div></div>
<div id="themesBox"><h2>Most popular themes</h2><ol class="themes" id="themes"></ol><p class="dim" id="themesNote"></p></div>
<div><h2>Cars with BCS Cluster</h2><div class="wrap"><table><thead><tr><th scope="col">Car code</th><th scope="col">Chassis number</th><th scope="col">Version</th><th scope="col">Installed from</th><th scope="col">License</th><th scope="col">License ends</th><th scope="col">State</th><th scope="col">Last seen</th><th scope="col">Action</th></tr></thead><tbody id="rows"></tbody></table></div>
<p class="dim">A car takes a change at its next check-in: when BCS Store opens, at "Check again" on the lock screen, or within six hours, with the car online. A theme on the cluster is only taken off while the car stands. Cars show here from BCS Store 3.6.1 on.</p></div>
</main>
<dialog id="ask" aria-labelledby="askT"><form method="dialog"><h2 id="askT"></h2><p id="askP"></p><dl id="askD"></dl><div id="askDay" hidden><label for="askV">New last day</label><input id="askV" type="date"></div><div class="row"><button type="button" id="askNo">Cancel</button><button type="button" id="askYes" class="go"></button></div></form></dialog>
<script>
var today='',tok=sessionStorage.getItem('bcs-token')||'',found='';
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function day(s){return +s.slice(6,8)+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+s.slice(4,6)-1]+' '+s.slice(0,4)}
function iso(s){return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8)}
function left(e,t){return Math.round((Date.parse(iso(e))-Date.parse(iso(t)))/864e5)}
function ago(t,now){var s=Math.max(0,now-t);return s<5400?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago'}
function state(r,t){var n=left(r.ends,t);return r.off?'<span class="off">Turned off by BCS</span>':n<0?'<span class="over">Expired</span>':n<=30?'<span class="soon">'+(n===0?'Last day':n===1?'1 day left':n+' days left')+'</span>':'<span class="ok">Active</span>'}
var names;try{names=new Intl.DisplayNames(['en'],{type:'region'})}catch(e){}
function land(c){if(!c){return ''}try{return names.of(c)||c}catch(e){return c}}
function from(r){return r.country?esc([r.city,land(r.country)].filter(Boolean).join(', ')):'<span class="dim">Not known</span>'}
function kind(r){return '<span class="chip">'+(r.trial?'6-month trial':'Renewed')+'</span>'}
var cars={};
function btn(r,what,label,cls){cars[r.id]=r;return '<button type="button" data-id="'+esc(r.id)+'" data-do="'+what+'"'+(cls?' class="'+cls+'"':'')+'>'+label+'</button>'}
function acts(r,t,all){var need=left(r.ends,t)<=30;return '<div class="row">'+(r.off?btn(r,'on','Activate','go'):'')+btn(r,'renew',all?'Renew 1 year':'Renew',need&&!r.off?'go':'')+(all?btn(r,'date','Set end date'):'')+(r.off?'':btn(r,'off','Deactivate'))+'</div>'}
function api(path,body){return fetch(path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},cache:'no-store',body:body?JSON.stringify(body):undefined}).then(function(r){if(r.status===401){sessionStorage.removeItem('bcs-token');$('err').textContent=tok?'Wrong token':'';tok='';$('main').hidden=true;$('login').hidden=false;throw new Error('Token needed')}return r.json().then(function(d){if(!r.ok){throw new Error(d.error||'Failed')}return d})})}
function load(){return api('/api/cluster').then(function(d){today=d.today;$('login').hidden=true;$('main').hidden=false;['installed','active','soon','expired','off'].forEach(function(k){$(k).textContent=d[k]});
 $('rows').innerHTML=d.cars.map(function(r){return '<tr><th scope="row">'+esc(r.id.toUpperCase())+'</th><td>'+(esc(r.vin)||'<span class="dim">Not received</span>')+'</td><td>'+esc(r.ver)+'</td><td>'+from(r)+'</td><td>'+kind(r)+'</td><td>'+day(r.ends)+'</td><td>'+state(r,d.today)+'</td><td>'+ago(r.lastSeen,d.now)+'</td><td>'+acts(r,d.today)+'</td></tr>'}).join('')||'<tr><td colspan="9" class="dim">No car yet</td></tr>';
 var T=d.themes,top=T&&T.list.length?Math.max(1,T.list[0].cars):1;
 $('themes').hidden=!T;if(T){$('themes').innerHTML=T.list.map(function(t,i){return '<li><i>'+(i+1)+'</i><b>'+esc(t.title)+'</b><div class="track"><div class="bar" style="width:'+Math.round(100*t.cars/top)+'%"></div></div><strong>'+t.cars+(t.cars===1?' car':' cars')+' <small>'+(T.cars?Math.round(100*t.cars/T.cars):0)+'%</small></strong></li>'}).join('')}
 $('themesNote').textContent=T?T.cars+' of '+d.installed+' cars with BCS Cluster report their theme (BCS Store '+T.from+' or later). Each car counts once, for the theme it uses now: a switch takes it off the old theme and adds it to the new one, a few minutes later with BCS Store 3.7.2, at the Store\\'s next start with an older one.':'The database is not up to date: run schema.sql, then load this page again.';
 $('stamp').textContent='Updated '+new Date().toLocaleTimeString()}).catch(function(e){$('stamp').textContent=e.message})}
function find(){return api('/api/cluster/search',{q:found}).then(function(d){$('clear').hidden=false;$('msg').textContent=d.cars.length?d.cars.length+(d.cars.length===1?' car':' cars')+' found.':'No car with BCS Cluster found. It may not have checked in yet.';
 $('cars').innerHTML=d.cars.map(function(r){return '<div class="car"><div><b>'+esc(r.id.toUpperCase())+'</b> '+state(r,d.today)+' '+kind(r)+'<div class="dim">'+(esc(r.vin)||'Chassis number not received')+' &middot; Cluster '+esc(r.ver)+' &middot; '+day(r.starts)+' to '+day(r.ends)+' &middot; seen '+ago(r.lastSeen,d.now)+' &middot; installed from '+from(r)+'</div></div>'+acts(r,d.today,true)+'</div>'}).join('')}).catch(function(e){$('msg').textContent=e.message;$('cars').innerHTML=''})}
/* Nothing changes a license without a yes in this window; Enter and Esc leave it as it is */
function ask(what,r){var W={renew:['Renew this license for 1 year?','Renew 1 year','go'],date:['Set the last day of this license','Save this date','go'],off:['Deactivate BCS Cluster on this car?','Deactivate','red'],on:['Activate BCS Cluster on this car?','Activate','go']}[what];
 $('askT').textContent=W[0];$('askP').textContent=what==='off'?'All its themes and HUD gauges go off at its next check-in, once the car stands. The last day of the license stays.':what==='on'&&left(r.ends,today)<0?'Its license is over: it stays locked until you renew it.':'The car takes it at its next check-in.';
 var L=[['Car code',r.id.toUpperCase()],['Chassis number',r.vin||'Not received'],[left(r.ends,today)<0?'Ended':'Ends now',day(r.ends)]];if(what==='renew'){L.push(['New last day',day(r.next)])}
 $('askD').innerHTML=L.map(function(x,i){return '<dt>'+x[0]+'</dt><dd'+(i===3?' class="big ok"':'')+'>'+esc(x[1])+'</dd>'}).join('');
 $('askDay').hidden=what!=='date';$('askV').value=what==='date'?iso(r.ends):'';$('askYes').textContent=W[1];$('askYes').className=W[2];
 return new Promise(function(done){var b=$('ask');b.returnValue='';$('askNo').onclick=function(){b.close('')};$('askYes').onclick=function(){b.close('yes')};b.onclose=function(){done(b.returnValue==='yes')};b.showModal();(what==='date'?$('askV'):$('askNo')).focus()})}
document.addEventListener('click',function(e){var b=e.target.closest('button[data-do]');if(!b){return}
 var what=b.getAttribute('data-do'),id=b.getAttribute('data-id'),r=cars[id];
 ask(what,r).then(function(yes){if(!yes){$('stamp').textContent='Nothing changed';return}
 var body={id:id};if(what==='renew'||what==='date'){body.from=r.ends}if(what==='date'){body.ends=$('askV').value}
 b.disabled=true;return api('/api/cluster/'+(what==='date'?'renew':what),body).then(function(d){return Promise.all([load(),found?find():0]).then(function(){$('stamp').textContent=id.toUpperCase()+(d.off?': deactivated':': license to '+day(d.ends))})}).catch(function(x){load().then(function(){$('stamp').textContent=x.message;$('msg').textContent=x.message})}).then(function(){b.disabled=false})})});
$('find').onsubmit=function(e){e.preventDefault();found=$('q').value.trim();if(found){find()}};
$('clear').onclick=function(){found='';$('q').value='';$('cars').innerHTML='';$('msg').textContent='';$('clear').hidden=true;$('q').focus()};
$('login').onsubmit=function(e){e.preventDefault();tok=$('tok').value.trim();sessionStorage.setItem('bcs-token',tok);load()};
if(tok){load()}else{$('login').hidden=false}
setInterval(function(){if(tok){load()}},30000);
</script></body></html>`;
