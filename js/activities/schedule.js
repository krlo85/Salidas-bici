/* BiciCleteam · programar salidas desde Planificadas
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- programar desde Planificadas ---------- */
function wxWhenTx(){const el=$('#wxWhen');if(!el)return;const d=$('#fDate').value?parseYmd($('#fDate').value):null,dia=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const r=editId&&load().find(x=>x.id===editId),prog=r&&r.date;
  el.innerHTML=d?`Para el <b>${dia[d.getDay()]} ${d.getDate()}/${d.getMonth()+1} a las ${esc($('#fTime').value||'08:00')}</b> · ${prog?'fecha programada':'mañana, mientras no la programes'}.`:''}
let progId=null;
let progFromSave=false;
function openProg(id,fromSave){const r=load().find(x=>x.id===id);if(!r)return;progId=id;progFromSave=!!fromSave;
  $('#pgT').textContent=fromSave?'Guardar ruta':r.date?'Cambiar fecha':'Programar salida';$('#pgCancel').textContent='Cancelar';$('#pgClear').textContent=fromSave?'Guardar sin fecha':'Quitar fecha';$('#pgS').textContent=r.name+' · '+nf(+r.km||0,1)+' km · ↑'+Math.round(r.up||0)+' m';
  $('#pgD').value=r.date||ymd(new Date(Date.now()+864e5));$('#pgH').value=r.time||'08:00';$('#pgN').value=r.notes||'';$('#pgName').value=r.name==='Salida sin nombre'?'':r.name||'';$('#pgV').value=r.spd||SPORTS[SPORTS[r.sport]?r.sport:'ruta'].v;$('#pgClear').hidden=!r.date&&!fromSave;$('#mProg').hidden=false;$('#pgWx').innerHTML='';progWx()}
async function progSave(clear){const all=load(),r=all.find(x=>x.id===progId);if(!r)return;
  if(clear){r.date='';r.time=''}else{if(!$('#pgD').value)return toast('Elige un día');r.date=$('#pgD').value;r.time=$('#pgH').value||'08:00'}
  r.notes=$('#pgN').value.trim();r.name=$('#pgName').value.trim()||r.name;const v=+$('#pgV').value;if(v>=5&&v<=50)r.spd=v;
  if(await store(all)){$('#mProg').hidden=true;if(progFromSave&&editId===r.id){progFromSave=false;resetPlan();showTab('mine');renderRides()}if(editId===r.id){$('#fDate').value=r.date||ymd(new Date(Date.now()+864e5));$('#fTime').value=r.time||'08:00';wxWhenTx();$('#fNotes').value=r.notes;$('#fName').value=r.name;$('#planT').textContent='Editando: '+r.name;if(r.spd){$('#fSpd').value=r.spd;paint()}weather();sunInfo()}
    renderRides();if(clear)toast('Fecha quitada');else{const d=parseYmd(r.date),dia=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];toast(`Programada: ${dia[d.getDay()]} ${d.getDate()} a las ${r.time}`)}}}
/* ---------- agregar al calendario (Google Calendar con el evento ya lleno; no pide permisos) ---------- */
const CAL_MAX=7000;/* un link más largo puede fallar: se quita el de la ruta */
function calUrl(o,link){const p2=n=>String(n).padStart(2,'0'),f=d=>`${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
  const a=new Date(o.date+'T'+(o.time||'08:00')),b=new Date(a.getTime()+Math.max(30,Math.ceil(o.h*60/5)*5)*6e4),ll=o.ini?o.ini.map(x=>(+x).toFixed(5)).join(','):'';
  const mk=l=>{const q=new URLSearchParams({action:'TEMPLATE',text:'🚴 '+o.name,dates:f(a)+'/'+f(b),details:[`${nf(o.km,1)} km · ↑${Math.round(o.up)} m · ${fmtH(o.h)} aprox.`,o.notes,ll&&'Punto de partida: https://maps.google.com/?q='+ll,l&&'Ver la ruta: '+l].filter(Boolean).join('\n\n')});
    if(ll)q.set('location',ll);try{q.set('ctz',Intl.DateTimeFormat().resolvedOptions().timeZone)}catch(e){}return 'https://calendar.google.com/calendar/render?'+q};
  const u=mk(link);return u.length<=CAL_MAX?{u,full:true}:{u:mk(''),full:false}}
function calOpen(o,link){const c=calUrl(o,link);if(!c.full)toast('La ruta es muy larga para el calendario: el evento va sin el link');window.open(c.u,'_blank')}
async function calRide(id){const r=load().find(x=>x.id===id);if(!r)return;if(!r.date){toast('Primero elige el día');openProg(id);return}
  const W=(r.wps||[]).map(normW)[0],T=(r.track||[])[0],km=+r.km||0,up=+r.up||0;
  calOpen({name:r.name||'Salida en bici',date:r.date,time:r.time,km,up,h:hours(km*1000,up,SPORTS[r.sport]?r.sport:'ruta',r.spd),notes:r.notes,ini:W?[W.lat,W.lng]:T?[T[0],T[1]]:null},await rideLink(r))}
$('#pgOk').onclick=()=>progSave(false);$('#pgClear').onclick=()=>progSave(true);$('#pgCancel').onclick=()=>{$('#mProg').hidden=true;if(progFromSave){/* cancelar al guardar una ruta nueva: no queda guardada y sigues editándola */progFromSave=false;gdDel(progId);store(load().filter(x=>x.id!==progId));if(editId===progId){editId=null;updEditUI()}renderRides();toast('No se guardó: la ruta sigue en Planificar')}};
$('#ebCancel').onclick=()=>{const was=!!editId;resetPlan();if(was){showTab('mine');toast('Edición cancelada: la ruta guardada no cambió')}};
$('#mProg').addEventListener('click',e=>{if(e.target.id==='mProg')$('#mProg').hidden=true});
/* clima para la fecha que estás programando */
let pgFc=null,pgFcKey='',pgWxT=0;
const scLab=sc=>sc>=85?['Excelente','#2fbf6a']:sc>=70?['Buena','#9bd35a']:sc>=50?['Regular','#ffc35a']:['Mala','#ff6b6b'];
async function pgForecast(r){
  const st=r.track&&r.track[0];if(!st)return null;const key=st[0].toFixed(2)+','+st[1].toFixed(2)+','+ymd(new Date());
  if(pgFc&&pgFcKey===key)return pgFc;
  const la=st[0].toFixed(3),lo=st[1].toFixed(3);
  const [j,aq]=await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=temperature_2m,precipitation_probability,wind_speed_10m,wind_direction_10m,uv_index&timezone=auto&forecast_days=16`).then(x=>x.json()),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&hourly=pm2_5&timezone=auto&forecast_days=5`).then(x=>x.ok?x.json():null).catch(()=>null)]);
  if(!j||!j.hourly)return null;const pm={};if(aq&&aq.hourly)aq.hourly.time.forEach((t,i)=>pm[t]=aq.hourly.pm2_5[i]);
  pgFc={H:j.hourly,pm,st};pgFcKey=key;return pgFc}
/* viento según el rumbo de la ruta y la hora en que pasas por cada tramo. head/back: km/h en contra (+) o a favor (−) en toda la ruta y en la segunda mitad; pct: % del recorrido en contra */
function pgWind(T,F,i,n){if(!T||T.length<2)return null;const P=thinIdx(T.length,80).map(k=>T[k]),H=F.H,L=[];let D=0;for(let k=1;k<P.length;k++){const l=hav(P[k-1],P[k]);L.push(l);D+=l}
  if(!D)return null;let d=0,a=0,b=0,bd=0,c=0;L.forEach((l,k)=>{const f=(d+l/2)/D,j=Math.min(H.time.length-1,i+Math.min(n-1,Math.floor(f*n))),W=H.wind_speed_10m[j]||0,h=W*Math.cos((H.wind_direction_10m[j]-bearing(P[k],P[k+1]))*Math.PI/180);
    a+=h*l;if(f>.5){b+=h*l;bd+=l}if(W>=8&&h>W/2)c+=l;d+=l});
  return {head:a/D,back:bd?b/bd:0,pct:Math.round(c/D*100)}}
const pgWindTx=x=>x.W<8?'viento suave':!x.w?`viento ${Math.round(x.W)} km/h`:`viento ${Math.round(x.W)} km/h, ${x.w.back>=4?'en contra a la vuelta':x.w.back<=-4?'a favor a la vuelta':'en contra en '+x.w.pct+' %'}`;
/* mejores horarios de los próximos 14 días (uno por día), con luz para toda la salida. day: solo ese día */
function pgTop(r,F,dur,day0){const n=Math.max(1,Math.ceil(dur)),now=Date.now(),best={},H=F.H;
  for(let i=0;i<H.time.length;i++){const day=H.time[i].slice(0,10),hh=+H.time[i].slice(11,13);if(hh<5||hh>20||(day0&&day!==day0)||H.temperature_2m[i]==null)continue;
    const st=parseYmd(day);st.setHours(hh,0,0,0);if(st.getTime()<now+20*60000||st.getTime()>now+14*864e5)continue;
    const sun=sunTimes(parseYmd(day),F.st[0],F.st[1]);if(!sun||st<new Date(sun.rise.getTime()-15*60000)||new Date(st.getTime()+dur*36e5)>sun.set)continue;
    const x=pgScore(F,i,n,r.track);x.day=day;x.hh=hh;if(!best[day]||x.sc>best[day].sc)best[day]=x}
  return Object.values(best).sort((a,b)=>b.sc-a.sc)}
const pgDia=x=>{const d=parseYmd(x.day);return `${['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]} ${d.getDate()}/${d.getMonth()+1} · ${pad(x.hh)}:00`};
const pgRows=top=>top.length?top.map(x=>{const [lab,col]=scLab(x.sc);return `<li><button data-d="${x.day}" data-h="${pad(x.hh)}:00"><span class="cn" style="background:${col}">${Math.max(0,Math.round(x.sc))}</span><span><b>${pgDia(x)}</b> · ${lab}<small>${Math.round(x.Tn)===Math.round(x.Tx)?Math.round(x.Tx):Math.round(x.Tn)+"–"+Math.round(x.Tx)}° · lluvia ${Math.round(x.R)} % · ${pgWindTx(x)}</small></span></button></li>`}).join('')+'<li class="none" style="font-size:13px">Toca una para usarla.</li>'
  :'<li class="none">No encontré horarios con luz suficiente en las próximas 2 semanas.</li>';
function pgScore(F,i,n,T_){const H=F.H,ix=[...Array(n).keys()].map(k=>Math.min(H.time.length-1,i+k));
  const T=ix.reduce((a,k)=>a+H.temperature_2m[k],0)/n,Tx=Math.max(...ix.map(k=>H.temperature_2m[k])),Tn=Math.min(...ix.map(k=>H.temperature_2m[k])),R=Math.max(...ix.map(k=>H.precipitation_probability[k]??0)),W=ix.reduce((a,k)=>a+H.wind_speed_10m[k],0)/n;
  const uv=Math.max(...ix.map(k=>(H.uv_index||[])[k]??0)),pms=ix.map(k=>F.pm[H.time[k]]).filter(v=>v!=null),pm=pms.length?pms.reduce((a,b)=>a+b,0)/pms.length:null;
  const w=pgWind(T_,F,i,n);
  const sc=100-(w?Math.max(0,w.head)*1.2+Math.max(0,w.back)*.8:0)-Math.max(0,Math.abs(T-19)-4)*2.5-R*0.6-Math.max(0,W-10)*1.5-Math.max(0,uv-7)*3-(pm!=null?Math.max(0,pm-25)*0.6:0);
  return {sc,w,T,Tx,Tn,R,W,uv,pm,dir:H.wind_direction_10m[ix[0]]}}
function pgDur(r){const v=+$('#pgV').value||r.spd;return Math.max(.5,hours((+r.km||0)*1000,+r.up||0,SPORTS[r.sport]?r.sport:'ruta',v))}
function progWx(){clearTimeout(pgWxT);pgWxT=setTimeout(progWxRun,250)}
/* resumen del clima de una ruta para una fecha y hora (lo usan «Programar salida» y la vista de la ruta planificada) */
function wxPlanHtml(F,date,time,dur,T_){
  const n=Math.max(1,Math.ceil(dur)),[H,M]=time.split(':').map(Number),i=F.H.time.indexOf(`${date}T${pad(H)}:00`);
  if(i<0)return null;
    const x=pgScore(F,i,n,T_),[lab,col]=scLab(x.sc),dep=parseYmd(date);dep.setHours(H,M,0,0);const end=new Date(dep.getTime()+dur*36e5);
    const sun=sunTimes(parseYmd(date),F.st[0],F.st[1]),dark=sun&&(dep<new Date(sun.rise.getTime()-15*60000)||end>sun.set);
    const dir=['N','NE','E','SE','S','SO','O','NO'][Math.round(x.dir/45)%8],[pl,pc]=pmCat(x.pm);
    const why=[];if(x.R>=40)why.push(`lluvia ${Math.round(x.R)} %`);if(x.W>=20)why.push(`viento fuerte (${Math.round(x.W)} km/h)`);if(x.w&&x.w.back>=8)why.push('viento en contra a la vuelta');if(x.Tx>=30)why.push(`calor (${Math.round(x.Tx)}°)`);if(x.Tn<=5)why.push(`frío (${Math.round(x.Tn)}°)`);if(x.uv>=8)why.push(`UV ${Math.round(x.uv)}`);if(x.pm!=null&&x.pm>=50)why.push('mala calidad del aire');if(dark)why.push('terminarías sin luz de día');
  const h=`<div class="pwh"><span class="cn" style="background:${col}">${Math.max(0,Math.round(x.sc))}</span><div><b style="color:${col}">${dark&&x.sc>=50?'Ojo con la luz':lab+' fecha para salir'}</b><small>${hmT(dep)} a ${hmT(end)} aprox. · ${why.length?why.join(' · '):'sin problemas de clima'}</small></div></div>
      <div class="wx"><div><small>Temp.</small><span class="num">${Math.round(x.Tn)===Math.round(x.Tx)?Math.round(x.Tx):Math.round(x.Tn)+"–"+Math.round(x.Tx)}°</span></div><div><small>Lluvia</small><span class="num">${Math.round(x.R)}%</span></div><div><small>Viento ${dir}</small><span class="num">${Math.round(x.W)}<small> km/h</small></span></div></div>
      <p class="note" style="margin:6px 0 0">${x.pm!=null?`Aire <b style="color:${pc}">${pl.toLowerCase()}</b> · `:''}UV ${Math.round(x.uv)}${sun?` · luz de ${hmT(sun.rise)} a ${hmT(sun.set)}`:''} · Open-Meteo</p>`;
  return {h,sc:x.sc,dark}}
async function progWxRun(){
  const box=$('#pgWx'),r=load().find(x=>x.id===progId);if(!r||$('#mProg').hidden)return;
  const date=$('#pgD').value,time=$('#pgH').value||'08:00';
  if(!r.track||!r.track.length){box.innerHTML='';return}
  if(!date){box.innerHTML='<p class="note">Elige un día para ver el clima.</p>';return}
  const days=Math.round((parseYmd(date)-parseYmd(ymd(new Date())))/864e5);
  if(days>15){box.innerHTML=`<p class="note">El pronóstico llega hasta 16 días. Vuelve a revisar el clima desde el ${(()=>{const d=new Date(parseYmd(date).getTime()-15*864e5);return d.getDate()+'/'+(d.getMonth()+1)})()}.</p><button id="pgBest" style="width:100%">Ver mejores días próximos</button>`;return}
  if(days<0){box.innerHTML='<p class="note">Esa fecha ya pasó.</p>';return}
  box.innerHTML='<p class="note">Consultando el clima…</p>';
  try{const F=await pgForecast(r);if(!F)throw 0;if(r.id!==progId)return;
    const dur=pgDur(r),W=wxPlanHtml(F,date,time,dur,r.track);
    if(!W){box.innerHTML='<p class="note">No hay pronóstico para esa hora.</p>';return}
    const x={sc:W.sc},dark=W.dark;
    box.innerHTML=W.h+`
      ${x.sc<70||dark?'<button id="pgBest" class="alt" style="width:100%;margin-top:8px">Proponer una fecha mejor</button>':'<button id="pgBest" style="width:100%;margin-top:8px">Ver otras buenas fechas</button>'}<ul class="climbs" id="pgBestL"></ul>`;
  }catch(e){box.innerHTML='<p class="note">No se pudo consultar el clima (¿sin conexión?).</p>'}
}
async function pgBest(){
  const r=load().find(x=>x.id===progId),ul=$('#pgBestL')||($('#pgWx').insertAdjacentHTML('beforeend','<ul class="climbs" id="pgBestL"></ul>'),$('#pgBestL'));
  ul.innerHTML='<li class="none">Buscando…</li>';
  try{const F=await pgForecast(r);if(!F)throw 0;ul.innerHTML=pgRows(pgTop(r,F,pgDur(r)).slice(0,4));
  }catch(e){ul.innerHTML='<li class="none">No se pudo consultar el pronóstico.</li>'}
}
$('#pgWx').addEventListener('click',e=>{if(e.target.closest('#pgBest')){e.target.closest('#pgBest').remove();pgBest();return}
  const b=e.target.closest('button[data-d]');if(b){$('#pgD').value=b.dataset.d;$('#pgH').value=b.dataset.h;progWx()}});
['#pgD','#pgH','#pgV'].forEach(i=>$(i).addEventListener('change',progWx));

/* mejor día y hora desde Planificar, sin guardar la ruta */
$('#wxBest').onclick=async()=>{const ul=$('#wxBestL');if(track.length<2)return toast('Primero marca la ruta');ul.innerHTML='<li class="none">Buscando…</li>';
  try{const s=stats(),r={track},F=await pgForecast(r);if(!F)throw 0;ul.innerHTML=pgRows(pgTop(r,F,Math.max(.5,planHours(s))).slice(0,4))}catch(e){ul.innerHTML='<li class="none">No se pudo consultar el pronóstico.</li>'}};
$('#wxBestL').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(!b)return;$('#fDate').value=b.dataset.d;$('#fTime').value=b.dataset.h;['#fDate','#fTime'].forEach(i=>$(i).dispatchEvent(new Event('change',{bubbles:true})));$('#wxBestL').innerHTML='';toast('Fecha elegida: '+b.dataset.d.split('-').reverse().slice(0,2).join('/')+' a las '+b.dataset.h)});
/* Inicio: clima de la próxima salida o, si no hay fecha, cuándo conviene hacer tu última ruta planificada */
async function hwxFill(el){const r=load().find(x=>x.id===el.dataset.wx);if(!r||!r.track||r.track.length<2)return;
  try{const F=await pgForecast(r);if(!F||!el.isConnected)return;const dur=Math.max(.5,hours((+r.km||0)*1000,+r.up||0,SPORTS[r.sport]?r.sport:'ruta',r.spd)),dot=x=>`<b style="color:${scLab(x.sc)[1]}">${scLab(x.sc)[0]}</b>`;
    const B=pgTop(r,F,dur,r.date||'')[0];if(!r.date){if(B)el.innerHTML=`Mejor momento: <b>${pgDia(B)}</b> · ${dot(B)} · ${pgWindTx(B)}`;return}
    const i=F.H.time.indexOf(r.date+'T'+(r.time||'08:00').slice(0,2)+':00');if(i<0||F.H.temperature_2m[i]==null)return;const x=pgScore(F,i,Math.max(1,Math.ceil(dur)),r.track);
    el.innerHTML=`${dot(x)} · ${Math.round(x.Tn)}–${Math.round(x.Tx)}° · lluvia ${Math.round(x.R)} % · ${pgWindTx(x)}${B&&B.sc-x.sc>=10?`<br>Ese día conviene más a las <b>${pad(B.hh)}:00</b>`:''}`}catch(e){}}

/* si editas una ruta guardada, el día y la hora de Planificar también la reprograman */
['#fDate','#fTime'].forEach(i=>$(i).addEventListener('change',()=>{if(!editId)return;const all=load(),r=all.find(x=>x.id===editId);if(!r||r.done)return;r.date=$('#fDate').value;r.time=$('#fTime').value;if(store(all))renderRides()}));

