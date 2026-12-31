/* The All apps page: every BCS app, how many cars have it and where they were installed from. One file, no libraries; the dashboard's token. */
import { STYLE } from './style.js';
export const APPS_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BCS apps installed</title>
<style>
${STYLE}
.apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(215px,calc(50% - 6px)),1fr));gap:12px}
.app{display:block;width:100%;text-align:left;background:var(--panel);border-radius:12px;padding:18px;font-weight:400}.app:hover{border-color:var(--dim)}.app[aria-pressed=true]{border-color:#e4002b;box-shadow:0 0 0 1px #e4002b}
.app b{display:flex;align-items:center;gap:10px;font-size:16px}.app i{width:22px;height:22px;border-radius:6px;flex:none}.app strong{display:block;font-size:40px;line-height:1.15;margin:10px 0 0;font-variant-numeric:tabular-nums}.app span{display:block;font-size:13.5px;color:var(--dim)}.app .lic{margin-top:10px;padding-top:10px;border-top:1px solid var(--edge);color:var(--text)}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.bar{height:6px;border-radius:3px;background:#1c69d4;min-width:3px;margin-top:5px}td.k{min-width:190px}
td button.link{background:none;border:0;padding:0;min-height:0;text-align:left;font-weight:600;text-decoration:underline;text-decoration-color:var(--edge);text-underline-offset:4px}
select{height:46px;padding:0 12px;border-radius:7px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;font-size:16px;max-width:100%}
.themes{list-style:none;margin:0;padding:6px 18px;background:var(--panel);border:1px solid var(--edge);border-radius:12px}.themes li{display:grid;grid-template-columns:28px minmax(120px,210px) 1fr auto;gap:4px 14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--edge)}.themes li:last-child{border:0}
.themes i{font-style:normal;color:var(--dim);font-variant-numeric:tabular-nums}.themes b{font-size:16px}.themes .bar{height:12px;border-radius:3px;margin:0;min-width:0}.themes strong{font-variant-numeric:tabular-nums;text-align:right;min-width:104px}.themes small{color:var(--dim);font-size:13.5px;font-weight:400}
@media (max-width:640px){.themes li{grid-template-columns:24px 1fr auto}.themes .track{grid-column:2/4;grid-row:2}}
.chips{display:flex;flex-wrap:wrap;gap:6px;min-width:230px}.chip small{color:var(--dim);font-weight:400;font-size:13px}.note{color:var(--dim);margin:10px 0 0}
</style></head><body>
<header><b>BCS Live</b><a href="/">BCS Store</a><a href="/cluster">BCS Cluster</a><a href="/apps" class="on" aria-current="page">All apps</a><span id="stamp" role="status"></span></header>
<form id="login" hidden><label for="tok">Dashboard token</label><input id="tok" type="password" autocomplete="off"><button class="red">Open</button><div id="err" class="over" role="alert"></div></form>
<main id="main" hidden>
<div><div class="apps" id="apps"></div><p class="note" id="cover"></p></div>
<div id="themesBox"><h2>BCS Cluster themes</h2><ol class="themes" id="themes"></ol><p class="note" id="themesNote"></p></div>
<div><h2>Installed from</h2><div class="wrap"><table id="lands"></table></div><p class="note">The country of the car's first check-in, by its internet connection. A foreign SIM or a VPN can show another country.</p></div>
<div><h2 id="carsT">Cars</h2><form id="find" class="row"><select id="app" aria-label="App"></select><select id="country" aria-label="Country"></select><input id="q" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Car code or chassis number" aria-label="Car code or chassis number"><button class="red">Find</button><button type="button" id="clear">Clear</button></form><p id="msg" role="status" class="note"></p>
<div class="wrap" style="margin-top:12px"><table><thead><tr><th scope="col">Car code</th><th scope="col">Chassis number</th><th scope="col">Installed from</th><th scope="col">BCS apps</th><th scope="col">BCS Store</th><th scope="col">Cluster license</th><th scope="col">Last seen</th></tr></thead><tbody id="rows"></tbody></table></div></div>
<div><h2>New Year picture</h2><p class="note" style="margin:0 0 12px">Each car gets the picture of the country it is online from. To try another country's picture, set it for one car here.</p>
<form id="season" class="row"><input id="sCar" maxlength="8" autocomplete="off" spellcheck="false" placeholder="Car code" aria-label="Car code"><select id="sLand" aria-label="Picture"></select><button class="red">Set picture</button></form><p id="sMsg" role="status" class="note"></p><div class="chips" id="sList" style="margin-top:10px"></div></div>
</main>
<script>
var tok=sessionStorage.getItem('bcs-token')||'',D=null;
var TINT={bcs_store:'#1c69d4',bcs_cluster_theme:'#d5452a',bcs_nav:'#1f9d6b',bcs_youtube:'#c4182c',bcs_engine:'#c2408f'};
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function day(s){return +s.slice(6,8)+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+s.slice(4,6)-1]+' '+s.slice(0,4)}
function ago(t,now){var s=Math.max(0,now-t);return s<5400?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago'}
var names;try{names=new Intl.DisplayNames(['en'],{type:'region'})}catch(e){}
function land(c){if(!c){return 'Not known'}try{return names.of(c)||c}catch(e){return c}}
function api(path,body){return fetch(path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},cache:'no-store',body:body?JSON.stringify(body):undefined}).then(function(r){if(r.status===401){sessionStorage.removeItem('bcs-token');$('err').textContent=tok?'Wrong token':'';tok='';$('main').hidden=true;$('login').hidden=false;throw new Error('Token needed')}return r.json().then(function(d){if(!r.ok){throw new Error(d.error||'Failed')}return d})})}
function fill(el,all,list){var v=el.value;el.innerHTML='<option value="">'+all+'</option>'+list.map(function(x){return '<option value="'+esc(x[0])+'">'+esc(x[1])+'</option>'}).join('');el.value=v;if(el.selectedIndex<0){el.value=''}}
function draw(d){D=d;var pick=$('app').value;
 $('apps').innerHTML=d.apps.map(function(a){var st=a.id==='bcs_store',top=a.versions[0];return '<button type="button" class="app" data-app="'+(st?'':esc(a.id))+'" aria-pressed="'+(!st&&pick===a.id)+'"><b><i style="background:'+(TINT[a.id]||'#6b7482')+'"></i>'+esc(a.title)+'</b><strong>'+a.cars+'</strong><span>'+(a.cars===1?'car':'cars')+', '+a.week+' seen in 7 days</span><span>'+(top?'Newest '+esc(top.v||'not known')+' on '+top.n:'No car yet')+'</span><span class="lic">'+(st?'Activated by BCS':a.license==='own'?'Own license, renewed yearly':'Follows BCS Store activation')+'</span></button>'}).join('');
 $('cover').textContent=d.reporting+' of '+d.cars+' cars report all their apps (BCS Store '+d.from+' or later). The others are only counted for BCS Store and BCS Cluster until they update.';
 var T=d.themes,cl=d.apps.filter(function(a){return a.id==='bcs_cluster_theme'})[0],top=T&&T.list.length?Math.max(1,T.list[0].cars):1;
 $('themes').hidden=!T;if(T){$('themes').innerHTML=T.list.map(function(t,i){return '<li><i>'+(i+1)+'</i><b>'+esc(t.title)+'</b><div class="track"><div class="bar" style="width:'+Math.round(100*t.cars/top)+'%"></div></div><strong>'+t.cars+(t.cars===1?' car':' cars')+' <small>'+(T.cars?Math.round(100*t.cars/T.cars):0)+'%</small></strong></li>'}).join('')}
 $('themesNote').textContent=T?T.cars+' of '+(cl?cl.cars:0)+' cars with BCS Cluster report their theme (BCS Store '+T.from+' or later). Counted: the theme the car was last started with.':'The database is not up to date: run schema.sql, then load this page again.';
 var most=Math.max.apply(null,d.countries.map(function(c){return c.n.bcs_store||0}).concat(1));
 $('lands').innerHTML='<thead><tr><th scope="col">Country</th>'+d.apps.map(function(a){return '<th scope="col" class="n">'+esc(a.title)+'</th>'}).join('')+'</tr></thead><tbody>'+(d.countries.map(function(c){return '<tr><td class="k"><button type="button" class="link" data-land="'+esc(c.k||'-')+'">'+esc(land(c.k))+'</button><div class="bar" style="width:'+Math.round(100*(c.n.bcs_store||0)/most)+'%"></div></td>'+d.apps.map(function(a){return '<td class="n">'+(c.n[a.id]||'<span class="dim">0</span>')+'</td>'}).join('')+'</tr>'}).join('')||'<tr><td class="dim">No car yet</td></tr>')+'</tbody>';
 fill($('app'),'All apps',d.apps.slice(1).map(function(a){return [a.id,a.title]}));fill($('country'),'All countries',d.countries.map(function(c){return [c.k||'-',land(c.k)]}));
 $('stamp').textContent='Updated '+new Date().toLocaleTimeString()}
function lic(r,t){return !r.ends||!r.apps.some(function(a){return a.id==='bcs_cluster_theme'})?'<span class="dim">Not installed</span>':r.off?'<span class="off">Turned off by BCS</span>':r.ends<t?'<span class="over">Expired '+day(r.ends)+'</span>':'To '+day(r.ends)}
var turn=0;
function list(){var n=++turn;return api('/api/apps/cars',{app:$('app').value,country:$('country').value,q:$('q').value.trim()}).then(function(d){if(n!==turn){return}
 $('msg').textContent=d.more?'The latest 200 cars. Choose an app or a country, or type a car code, to see others.':d.cars.length+(d.cars.length===1?' car':' cars');
 $('rows').innerHTML=d.cars.map(function(r){return '<tr><th scope="row">'+esc(r.id.toUpperCase())+'</th><td>'+(esc(r.vin)||'<span class="dim">Not received</span>')+'</td><td>'+esc((r.city?r.city+', ':'')+land(r.country))+(r.nowIn&&r.nowIn!==r.country?'<br><span class="dim">Now in '+esc(land(r.nowIn))+'</span>':'')+'</td><td><div class="chips">'+(r.apps.map(function(a){return '<span class="chip">'+esc(a.title)+' <small>'+esc(a.v)+'</small></span>'}).join('')||(r.reports?'<span class="dim">None</span>':''))+(r.reports?'':'<span class="dim">Others not reported yet</span>')+'</div></td><td>'+esc(r.ver)+' '+(r.activated?'<span class="ok">Activated</span>':r.locked?'<span class="over">Locked</span>':'<span class="dim">Not activated</span>')+'</td><td>'+lic(r,d.today)+'</td><td>'+ago(r.lastSeen,d.now)+'</td></tr>'}).join('')||'<tr><td colspan="7" class="dim">No car fits</td></tr>'}).catch(function(e){$('msg').textContent=e.message})}
function load(){return api('/api/apps').then(function(d){$('login').hidden=true;$('main').hidden=false;draw(d)}).catch(function(e){$('stamp').textContent=e.message;if(tok&&$('main').hidden){$('login').hidden=false;$('err').textContent=e.message}})}
function season(body){return api('/api/season',body).then(function(d){fill($('sLand'),"The car's own country",d.countries.map(function(c){return [c,land(c)]}).sort(function(a,b){return a[1]<b[1]?-1:1}));$('sList').innerHTML=d.tests.map(function(t){return '<button type="button" data-undo="'+esc(t.id)+'">'+esc(t.id.toUpperCase())+' shows '+esc(land(t.country))+': undo</button>'}).join('');return d})}
function setPic(id,cc){season({id:id,country:cc}).then(function(){$('sMsg').textContent=id.toUpperCase()+(cc?' gets the picture of '+land(cc):' gets the picture of its own country again')+' at its next check for updates.'}).catch(function(e){$('sMsg').textContent=e.message})}
$('season').onsubmit=function(e){e.preventDefault();setPic($('sCar').value.trim(),$('sLand').value)};
$('sList').onclick=function(e){var u=e.target.closest('[data-undo]');if(u){setPic(u.getAttribute('data-undo'),'')}};
function show(){if(D){draw(D)}return list()}
document.addEventListener('click',function(e){var a=e.target.closest('[data-app]'),c=e.target.closest('[data-land]');if(!a&&!c){return}if(a){$('app').value=$('app').value===a.getAttribute('data-app')?'':a.getAttribute('data-app')}else{$('country').value=c.getAttribute('data-land')}show();if(c){$('carsT').scrollIntoView({behavior:'smooth'})}});
$('app').onchange=$('country').onchange=show;
$('find').onsubmit=function(e){e.preventDefault();list()};
$('clear').onclick=function(){$('app').value=$('country').value=$('q').value='';show()};
$('login').onsubmit=function(e){e.preventDefault();tok=$('tok').value.trim();sessionStorage.setItem('bcs-token',tok);load().then(function(){if(D){list();season()}})};
if(tok){load().then(function(){if(D){list();season()}})}else{$('login').hidden=false}
setInterval(function(){if(tok&&D&&!document.hidden){load()}},30000);
</script></body></html>`;
