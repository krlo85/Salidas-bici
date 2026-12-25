/* BiciCleteam · iGPSPORT Ride: vinculación y sincronización de actividades (2026-12-20). Ver docs/IGPSPORT.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   · Dos vías, UN solo motor (importActs de integrations/act-import, el mismo de Cronología › Importar):
       1) Oficial: iGPSPORT Open Platform (OAuth 2.0, acceso que iGPSPORT aprueba por correo). Pasa por el servidor propio
          «igpsport-worker», que guarda el secreto de la app: el teléfono nunca lo ve. SIN CONFIGURAR mientras iGPSPORT no apruebe el
          acceso (IG_CFG vacío): no se muestra «Vincular cuenta» (igBasic) y no se hace ninguna solicitud a iGPSPORT.
       2) Alternativa (funciona hoy): importar los archivos FIT originales exportados desde la app iGPSPORT Ride (también GPX).
   · Nunca se pide ni se guarda la contraseña de iGPSPORT. Los tokens viven en 'salidas-bici-igpsport-token' (fuera del respaldo, BK_SKIP)
     y nunca se escriben en mensajes, historial ni consola.
   · Sin duplicados: id de iGPSPORT (act.igps), huella del archivo (act.fitHash), srcId del FIT, inicio ±2 min y distancia ±5 %.
   · Automática: al abrir la app y al volver a ella, cada IG_EVERY como mínimo; si falla, reintento con espera creciente (1 min … 6 h).
     Las actividades que fallaron quedan en «pendientes» y se reintentan en la siguiente sincronización. */
let IG_CFG={client:'',worker:''};/* se completa SOLO cuando iGPSPORT apruebe el acceso (docs/IGPSPORT.md); nunca un secreto */
const IGK='salidas-bici-igpsport',IGTK='salidas-bici-igpsport-token',IG_EVERY=3*36e5,IG_MAXW=6*36e5;
const igOk=()=>!!(IG_CFG.client&&IG_CFG.worker);
let IG={last:0,lastTry:0,next:0,fail:0,cursor:0,map:{},pend:{},log:[]},igBusy=false;
try{const v=JSON.parse(localStorage.getItem(IGK)||'null');if(v)IG={...IG,...v}}catch(e){}
const igSave=()=>{IG.log=IG.log.slice(0,100);try{localStorage.setItem(IGK,JSON.stringify(IG))}catch(e){}};
const igTok=()=>{try{return JSON.parse(localStorage.getItem(IGTK))}catch(e){return null}};
const igTokSet=v=>{try{v?localStorage.setItem(IGTK,JSON.stringify(v)):localStorage.removeItem(IGTK)}catch(e){}};
/* historial: qué pasó, sin datos sensibles */
function igLog(via,R,msg,ok){IG.log.unshift({t:Date.now(),via,ok:ok!==false,n:R?R.nuevas.length:0,dup:R?R.repetidas.length:0,err:R?R.errores.length:0,msg:String(msg||'').slice(0,160)});igSave()}
const igWait=n=>Math.min(IG_MAXW,6e4*Math.pow(2,Math.max(0,n-1)));/* 1, 2, 4, 8 … min, tope 6 h */
const IG_MSG={cfg:'La sincronización automática espera la aprobación de iGPSPORT',net:'Sin conexión a internet: se reintenta más tarde',
  auth:'La autorización de iGPSPORT venció o fue revocada: toca «Vincular cuenta»',scope:'iGPSPORT no dio permiso para leer tus actividades: vuelve a vincular y acepta el permiso',
  rate:'Límite de solicitudes de iGPSPORT alcanzado: se reintenta más tarde',server:'iGPSPORT no responde bien en este momento: se reintenta más tarde',
  pend:'iGPSPORT aún no habilita esta función para BiciCleteam'};
class IgErr extends Error{constructor(kind,msg,status){super(msg||IG_MSG[kind]||'Error de iGPSPORT');this.kind=kind;this.status=status}}
const igBase=()=>IG_CFG.worker.replace(/\/$/,'');
/* solicitud al servidor propio; bin: devuelve los bytes (archivo FIT) */
async function igFetch(path,o={}){if(!igOk())throw new IgErr('cfg');let r;
  try{r=await fetch(igBase()+path,{method:o.method||'GET',headers:{...(o.auth?{Authorization:'Bearer '+o.auth}:{}),...(o.body?{'Content-Type':'application/json'}:{})},body:o.body?JSON.stringify(o.body):undefined})}catch(e){throw new IgErr('net')}
  if(r.ok)return o.bin?new Uint8Array(await r.arrayBuffer()):r.json().catch(()=>({}));
  const k=r.status===401?'auth':r.status===403?'scope':r.status===429?'rate':r.status===501?'pend':r.status>=500?'server':'bad';
  let m='';if(k==='bad'){const j=await r.json().catch(()=>({}));m='iGPSPORT respondió: '+String(j.error||r.status).replace(/[A-Za-z0-9._~+/-]{24,}/g,'…').slice(0,120)}
  throw new IgErr(k,m,r.status)}
/* token vigente; renueva con el refresh_token si vence en menos de 2 min (o si iGPSPORT lo rechazó) */
async function igToken(force){const s=igTok();if(!s||s.dead)throw new IgErr('auth');
  if(!force&&(!s.expires_at||Date.now()/1000<s.expires_at-120))return s.access_token;
  if(!s.refresh_token){igTokSet({...s,dead:true});throw new IgErr('auth')}
  try{const j=await igFetch('/refresh',{method:'POST',body:{refresh_token:s.refresh_token}});if(!j.access_token)throw new IgErr('auth');
    igTokSet({...s,access_token:j.access_token,refresh_token:j.refresh_token||s.refresh_token,expires_at:j.expires_at||(j.expires_in?Math.floor(Date.now()/1000)+j.expires_in:0),scope:j.scope||s.scope});return j.access_token}
  catch(e){if(e.kind==='auth'||e.status===400){igTokSet({...s,dead:true});throw new IgErr('auth')}throw e}}
async function igApi(path,o={}){let t=await igToken();try{return await igFetch(path,{...o,auth:t})}catch(e){if(e.kind!=='auth')throw e;t=await igToken(true);return igFetch(path,{...o,auth:t})}}
/* adaptador oficial: el servidor traduce a los endpoints documentados de iGPSPORT y devuelve un formato común
   list(since) → {items:[{id, start (ms), name}], next?}   fit(id) → bytes del archivo FIT original */
const IG_ADAPTER={list:since=>igApi('/activities?since='+encodeURIComponent(since||0)),fit:id=>igApi('/activities/'+encodeURIComponent(id)+'/fit',{bin:true})};
/* ---- vinculación (OAuth 2.0, código de autorización; el servidor agrega el secreto) ---- */
const igRedirect=()=>location.origin+location.pathname;
function igConnect(){if(!igOk())return toast(IG_MSG.cfg);if(CAP)return toast('Por ahora la vinculación se hace en la web (krlo85.github.io/Salidas-bici)');
  const st='ig'+b64u(crypto.getRandomValues(new Uint8Array(16)));try{sessionStorage.setItem('ig-state',st)}catch(e){}
  location.href=igBase()+'/authorize?'+new URLSearchParams({redirect_uri:igRedirect(),state:st}).toString()}
/* vuelta desde iGPSPORT: ?code=…&state=… (o ?error=…). El state evita que otra página vincule una cuenta ajena */
async function igReturn(search){const q=new URLSearchParams(search!=null?search:location.search),st=q.get('state');if(!st||!st.startsWith('ig'))return false;
  let mine=null;try{mine=sessionStorage.getItem('ig-state');sessionStorage.removeItem('ig-state')}catch(e){}
  if(search==null)try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}
  if(!mine||st!==mine){igLog('vinculación',null,'Respuesta de autorización no válida (no se vinculó)',false);toast('No se vinculó: la respuesta no corresponde a esta app');igRender();return true}
  if(q.get('error')){igLog('vinculación',null,'Autorización cancelada en iGPSPORT',false);toast('Vinculación cancelada');igRender();return true}
  try{const j=await igFetch('/token',{method:'POST',body:{code:q.get('code'),redirect_uri:igRedirect()}});if(!j.access_token)throw new IgErr('auth');
    igTokSet({access_token:j.access_token,refresh_token:j.refresh_token||null,expires_at:j.expires_at||(j.expires_in?Math.floor(Date.now()/1000)+j.expires_in:0),scope:j.scope||'',user:j.user||null,since:Date.now()});
    IG.fail=0;IG.next=0;igSave();igLog('vinculación',null,'Cuenta vinculada');toast('iGPSPORT vinculado');igRender();igSync(true)}
  catch(e){igLog('vinculación',null,e.message,false);toast('No se pudo vincular: '+e.message);igRender()}
  return true}
async function igDisconnect(){const s=igTok();if(!s)return;if(!confirm('¿Desconectar iGPSPORT? Las salidas ya importadas se quedan en BiciCleteam.'))return;
  try{if(igOk()&&s.access_token&&!s.dead)await igFetch('/revoke',{method:'POST',auth:s.access_token,body:{token:s.refresh_token||s.access_token}})}catch(e){}/* sin red: se desconecta igual */
  igTokSet(null);IG.pend={};IG.next=0;IG.fail=0;igSave();igLog('desconexión',null,'Cuenta desconectada');toast('iGPSPORT desconectado');igRender()}
/* ---- sincronización ---- */
const igHas=id=>IG.map[id]&&load().some(r=>r.id===IG.map[id])||load().some(r=>r.act&&r.act.igps===id);
/* una actividad: descarga el FIT original y lo pasa por el motor común */
async function igOne(a){const buf=await IG_ADAPTER.fit(a.id),f=new File([buf],(a.name||'igpsport-'+a.id).replace(/[\\/:*?"<>|]/g,'_')+'.fit');
  const R=await importActs([f],{auto:true,meta:()=>({igps:String(a.id),via:'igpsport'})});
  const r=R.nuevas[0]||R.actualizadas[0]||(R.repetidas[0]&&R.repetidas[0].r);if(r)IG.map[a.id]=r.id;
  if(R.errores.length&&!r)throw new IgErr('bad','«'+(a.name||a.id)+'»: '+R.errores[0].m);return R}
async function igSync(manual){if(igBusy)return null;const s=igTok();
  if(!igOk()||!s||s.dead){if(manual)toast(!igOk()?IG_MSG.cfg:IG_MSG.auth);return null}
  if(!manual&&Date.now()<IG.next)return null;
  if(!navigator.onLine&&!manual)return null;
  igBusy=true;IG.lastTry=Date.now();igRender();const tot={nuevas:[],repetidas:[],errores:[],actualizadas:[],rutas:[],omitidas:[]};
  try{let since=IG.cursor||0,page=0,items=[];
    for(;;){const L=await IG_ADAPTER.list(since);const it=(L&&L.items)||[];items=items.concat(it);if(!L||!L.next||++page>=20||!it.length)break;since=L.next}
    /* también las que fallaron antes (aunque ya no vengan en la lista) */
    Object.values(IG.pend).forEach(p=>{if(!items.some(x=>String(x.id)===String(p.a.id)))items.push(p.a)});
    items.sort((a,b)=>(a.start||0)-(b.start||0));
    for(const a of items){const id=String(a.id);if(igHas(id)){delete IG.pend[id];continue}
      try{const R=await igOne({...a,id});['nuevas','repetidas','actualizadas','omitidas'].forEach(k=>tot[k].push(...R[k]));delete IG.pend[id]}
      catch(e){const n=(IG.pend[id]&&IG.pend[id].n||0)+1;IG.pend[id]={a:{id,start:a.start||0,name:a.name||''},n,err:e.message,t:Date.now()};tot.errores.push({f:a.name||id,m:e.message});
        if(e.kind==='auth'||e.kind==='rate'||e.kind==='net')throw e}
      if(a.start&&!IG.pend[id])IG.cursor=Math.max(IG.cursor||0,a.start)}
    IG.last=Date.now();IG.fail=0;IG.next=Date.now()+(tot.errores.length?igWait(1):IG_EVERY);
    const m=importMsg(tot);igLog(manual?'manual':'automática',tot,tot.nuevas.length||tot.errores.length||tot.repetidas.length?m:'Sin actividades nuevas',!tot.errores.length);
    if(manual||tot.nuevas.length)toast('iGPSPORT: '+(tot.nuevas.length||tot.errores.length?m:'sin actividades nuevas'));return tot}
  catch(e){IG.fail++;IG.next=Date.now()+igWait(IG.fail);igLog(manual?'manual':'automática',tot,e.message,false);if(manual)toast(e.message);return null}
  finally{igBusy=false;igSave();igRender()}}
/* automática: al abrir y al volver a la app (WorkManager nativo: pendiente, docs/IGPSPORT.md) */
function igAuto(){if(igOk()&&igTok()&&!igTok().dead&&Date.now()>=IG.next)igSync(false)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')igAuto()});
addEventListener('online',()=>igAuto());
/* ---- alternativa: archivos FIT originales de iGPSPORT Ride (o GPX) ---- */
async function igFiles(fs){if(!fs.length)return;toast('Importando…');igBusy=true;igRender();
  try{const R=await importActs(fs,{meta:()=>({via:'igpsport-archivo'})});const m=importMsg(R);igLog('archivo',R,m,!R.errores.length);toast(m);
    const one=R.nuevas.length===1&&!R.errores.length?R.nuevas[0]:null;if(one)viewRide(one.id);return R}
  finally{igBusy=false;igRender()}}
/* ---- tarjeta en Ajustes › iGPSPORT y archivos FIT ---- */
/* todas las que vienen de un equipo iGPSPORT, por cualquier vía (la misma marca de origen de Cronología, tlFrom) */
const igRides=()=>load().filter(r=>r.act&&/^(BSC200|iGPSPORT)$/.test(tlFrom(r)));
const igCount=()=>igRides().length;
/* sin acceso aprobado por iGPSPORT no se muestran «Vincular» ni «Sincronizar»: solo las vías que funcionan hoy */
function igBasic(err){const L=igRides().sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||''))),r=L[0],d=r&&rideDate(r);
  return `<div class="igc">${r?`<button class="iglast" id="igLast" data-id="${esc(r.id)}"><small>Última salida de tu iGPSPORT</small><b>${esc(r.name)}</b><small>${d?d.getDate()+' de '+MESL[d.getMonth()].toLowerCase()+' · ':''}${nf(actOf(r).km,1)} km · ${L.length} ${L.length===1?'importada':'importadas'} en total</small></button>`:'<p class="note" style="margin-top:0">Todavía no hay salidas de tu iGPSPORT en BiciCleteam.</p>'}
    ${err?`<p class="note igerr" role="alert">⚠ ${esc(err)}</p>`:''}
    <div class="igopt"><button id="igImp"${igBusy?' disabled':''}><b>${igBusy?'Importando…':'Importar archivos FIT'}</b><small>Los que exportas desde iGPSPORT Ride</small></button></div>
    <p class="note">Una misma actividad nunca se importa dos veces, y se guarda el archivo original.</p>
    ${IG.log.length?igLogHtml('Historial de importaciones'):''}</div>`}
const igLogHtml=t=>`<details class="iglog"><summary>${t} (${IG.log.length})</summary>${IG.log.length?'<ul>'+IG.log.slice(0,30).map(l=>`<li class="${l.ok?'':'x'}"><b>${esc(igWhen(l.t))} · ${esc(l.via)}</b><small>${esc(l.msg)}</small></li>`).join('')+'</ul>':'<p class="note">Todavía no hay sincronizaciones.</p>'}</details>`;
function igWhen(t){if(!t)return 'nunca';const m=Math.round((Date.now()-t)/6e4);if(m<1)return 'recién';if(m<60)return 'hace '+m+' min';if(m<1440)return 'hace '+Math.round(m/60)+' h';
  const d=new Date(t);return d.getDate()+'/'+(d.getMonth()+1)+' '+pad(d.getHours())+':'+pad(d.getMinutes())}
function igRender(){const box=$('#igBox');if(!box)return;const s=igTok(),on=!!(s&&!s.dead),cfg=igOk(),pend=Object.keys(IG.pend).length;
  const lo=IG.log[0],err=lo&&!lo.ok?lo.msg:'';
  if(!cfg&&!s){box.innerHTML=igBasic(err);return}
  box.innerHTML=`<div class="igc"><div class="ighd"><span class="iglogo" aria-hidden="true">iGPS</span><span><b>iGPSPORT Ride</b>
      <small class="igst ${on?'on':s&&s.dead?'x':''}">${on?'Conectado':s&&s.dead?'Autorización vencida':'Desconectado'}${igBusy?' · <span class="igspin" aria-hidden="true"></span> Sincronizando…':''}</small></span></div>
    <div class="kpis igk"><div><small>Última sincronización</small><b>${esc(igWhen(IG.last))}</b></div><div><small>Actividades importadas</small><b>${igCount()}</b></div><div><small>Pendientes</small><b>${pend}</b></div></div>
    ${!cfg?`<p class="note igwarn" style="margin-top:0"><b>Sincronización automática: pendiente de aprobación de iGPSPORT.</b> iGPSPORT entrega el acceso a su plataforma (OAuth 2.0) solo a desarrolladores que aprueba por correo; mientras tanto BiciCleteam no se conecta a tu cuenta ni pide tu contraseña. Usa «Importar archivos FIT»: en iGPSPORT Ride abre la actividad › Compartir/Exportar › FIT y elige el archivo aquí.</p>`
      :CAP&&!on?'<p class="note" style="margin-top:0">La vinculación se hace por ahora en la web; en la app usa «Importar archivos FIT».</p>':''}
    ${err?`<p class="note igerr" role="alert">⚠ ${esc(err)}</p>`:''}
    <div class="row"><button class="pri" id="igCon"${!cfg||igBusy?' disabled':''}>${s&&s.dead?'Volver a vincular':'Vincular cuenta'}</button><button id="igSyn"${!on||igBusy?' disabled':''}>Sincronizar ahora</button></div>
    ${s?'<div class="row"><button id="igOff"'+(igBusy?' disabled':'')+'>Desconectar</button></div>':''}
    <div class="row"><button id="igImp"${igBusy?' disabled':''}>Importar archivos FIT</button></div>
    <p class="note">Se conserva el archivo original (todas las series, vueltas y sensores) y la salida pasa por los mismos análisis que una grabada con BiciCleteam. Una misma actividad nunca se importa dos veces.</p>
    ${igLogHtml('Historial de sincronizaciones')}</div>`}
$('#igBox').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='igCon')igConnect();else if(b.id==='igSyn')igSync(true);else if(b.id==='igOff')igDisconnect();else if(b.id==='igImp')$('#igFile').click();else if(b.id==='igLast')viewRide(b.dataset.id)});
$('#igFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';await igFiles(fs)};
$('#rowDev').addEventListener('toggle',()=>{if($('#rowDev').open)igRender()});
igRender();setTimeout(async()=>{try{if(!await igReturn())igAuto()}catch(e){}},1500);
