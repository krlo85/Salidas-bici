/* BiciCleteam · Strava (módulo 11, sin habilitar: método manual con GPX)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Strava (módulo 11): conexión, exportar, importar y sincronizar ===== docs/STRAVA.md
   · Pasa por el Cloudflare Worker «strava-worker», que guarda el secreto: la app nunca lo ve.
   · Sin configurar (IDs vacíos) o en la app Android, «Subir a Strava» sigue con el método manual (GPX).
   · Relación local ↔ Strava: act.strava (id en Strava) en cada salida + registro SY.map (estado, intentos, error).
   · Importadas: id local estable «strava-<id>», act.src='strava' (procedencia), nunca se exportan de vuelta.
   · Límites: tope propio de 60 solicitudes por 15 min y 500 al día, y se respetan los contadores que envía Strava. */
const STRAVA_CLIENT_ID='',STRAVA_WORKER='';
const SVK='salidas-bici-strava',SYK='salidas-bici-strava-sync',stOk=()=>!!(STRAVA_CLIENT_ID&&STRAVA_WORKER&&!CAP);
const stGet=()=>{try{return JSON.parse(localStorage.getItem(SVK))}catch(e){return null}};
const stSet=v=>{try{v?localStorage.setItem(SVK,JSON.stringify(v)):localStorage.removeItem(SVK)}catch(e){}};
let SY={map:{},log:[],last:0,lastIn:0,lastOp:null,mods:{},rl:{w:0,n:0,d:'',dn:0,stop:0},cfg:{autoIn:true,autoOut:false}};
try{const v=JSON.parse(localStorage.getItem(SYK)||'null');if(v)SY={...SY,...v,cfg:{...SY.cfg,...(v.cfg||{})},rl:{...SY.rl,...(v.rl||{})}}}catch(e){}
const sySave=()=>{SY.log=SY.log.slice(0,150);try{localStorage.setItem(SYK,JSON.stringify(SY))}catch(e){}};
function syLog(op,r,ok,msg){SY.log.unshift({t:Date.now(),op,id:r&&r.id||'',name:r&&r.name||'',ok:!!ok,msg:msg||''});SY.lastOp={t:Date.now(),op,ok:!!ok,msg:msg||''};sySave()}
/* errores con mensajes comprensibles; nunca incluyen tokens */
const ST_MSG={net:'Sin conexión a internet: se reintenta más tarde',auth:'La conexión con Strava venció: toca «Actualizar conexión»',scope:'Falta un permiso de Strava: toca «Actualizar conexión» y acepta leer y subir actividades',rate:'Límite de solicitudes de Strava alcanzado: se sigue en 15 minutos',server:'Strava no responde: se reintenta más tarde',file:'Strava no aceptó el archivo de esta salida',dup:'Ya estaba en Strava',cfg:'Strava no está configurado'};
class StErr extends Error{constructor(kind,msg,status){super(msg||ST_MSG[kind]||'Error de Strava');this.kind=kind;this.status=status}}
const stBase=()=>STRAVA_WORKER.replace(/\/$/,'');
/* presupuesto de solicitudes: propio + contadores reales de Strava (X-RateLimit-Usage: "15min,día") */
function stBudget(){const n=Date.now(),R=SY.rl,w=Math.floor(n/9e5)*9e5,d=ymd(new Date());if(R.w!==w){R.w=w;R.n=0}if(R.d!==d){R.d=d;R.dn=0}return !(R.stop>n||R.n>=60||R.dn>=500)}
function stCount(r){const R=SY.rl;R.n++;R.dn++;try{const u=(r.headers.get('X-ReadRateLimit-Usage')||r.headers.get('X-RateLimit-Usage')||'').split(',').map(Number),l=(r.headers.get('X-ReadRateLimit-Limit')||r.headers.get('X-RateLimit-Limit')||'').split(',').map(Number);
  if(u.length===2&&l.length===2&&(u[0]>=l[0]*.9||u[1]>=l[1]*.95))R.stop=u[1]>=l[1]*.95?new Date().setHours(24,0,0,0):Math.floor(Date.now()/9e5)*9e5+9e5}catch(e){}if(r.status===429)R.stop=Math.floor(Date.now()/9e5)*9e5+9e5}
async function stFetch(path,o={}){if(!stOk())throw new StErr('cfg');if(!stBudget())throw new StErr('rate');let r;
  try{r=await fetch(stBase()+path,{method:o.method||'GET',headers:o.auth?{Authorization:'Bearer '+o.auth}:o.body?{'Content-Type':'application/json'}:{},body:o.form||(o.body?JSON.stringify(o.body):undefined)})}catch(e){throw new StErr('net')}
  stCount(r);const j=await r.json().catch(()=>({}));if(r.ok)return j;
  const k=r.status===401?'auth':r.status===403?'scope':r.status===429?'rate':r.status>=500?'server':'bad';throw new StErr(k,k==='bad'?'Strava respondió: '+String(j.error||j.message||r.status).slice(0,120):'',r.status)}
async function stPost(path,body,auth){return stFetch(path,auth?{method:'POST',auth,form:body}:{method:'POST',body})}
async function stToken(force){const s=stGet();if(!s)throw new StErr('auth','Conecta Strava en Ajustes');
  if(!force&&Date.now()/1000<s.expires_at-120)return s.access_token;
  try{const j=await stPost('/refresh',{refresh_token:s.refresh_token});stSet({...s,...j,athlete:j.athlete||s.athlete,scope:s.scope});return j.access_token}
  catch(e){if(e.kind==='auth'||e.status===400){stSet({...s,dead:true});throw new StErr('auth')}throw e}}
/* llamada con token; si Strava lo rechaza, renueva una vez y reintenta */
async function stApi(path,o={}){let t=await stToken();try{return await stFetch(path,{...o,auth:t})}catch(e){if(e.kind!=='auth')throw e;t=await stToken(true);return stFetch(path,{...o,auth:t})}}
const stCan=w=>{const s=stGet();return !!(s&&!s.dead&&new RegExp(w==='read'?'activity:read':'activity:write').test(s.scope||'activity:write'))};
function stConnect(){const u=new URL('https://www.strava.com/oauth/authorize');
  u.search=new URLSearchParams({client_id:STRAVA_CLIENT_ID,redirect_uri:location.origin+location.pathname,response_type:'code',approval_prompt:'auto',scope:'activity:read_all,activity:write',state:'bct-strava'}).toString();location.href=u}
async function stReturn(){const q=new URLSearchParams(location.search);if(q.get('state')!=='bct-strava')return;
  try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}
  if(q.get('error')||!q.get('code')){syLog('conectar',null,false,'Se canceló el permiso en Strava');return toast('No se conectó Strava')}
  const sc=q.get('scope')||'';if(!/activity:(write|read)/.test(sc)){syLog('conectar',null,false,'Sin permisos de actividades');return toast('Acepta los permisos de leer y subir actividades para usar Strava')}
  try{const j=await stPost('/token',{code:q.get('code')});stSet({...j,scope:sc});syLog('conectar',null,true,(j.athlete&&j.athlete.firstname?j.athlete.firstname+' · ':'')+'permisos: '+sc);stRender();showTab('set');
    toast('Strava conectado'+(j.athlete&&j.athlete.firstname?': hola, '+j.athlete.firstname:'')+(/activity:read/.test(sc)?'':'. Sin permiso de lectura no se pueden importar actividades'));setTimeout(()=>stSync({auto:true}),1500)}
  catch(e){syLog('conectar',null,false,e.message);toast('No se pudo conectar Strava: '+e.message)}}
async function stDisconnect(){const s=stGet();if(s&&!s.dead){try{await stApi('/deauthorize',{method:'POST'})}catch(e){}}stSet(null);syLog('desconectar',null,true,'Acceso revocado; las salidas y sus enlaces a Strava se conservan');stRender();toast('Strava desconectado')}
/* ---- exportar ---- */
const stSport=sp=>({gravel:'GravelRide',mtb:'MountainBikeRide'}[sp]||'Ride');
const stCanOut=r=>!!(r&&r.done&&r.act&&r.act.pts&&r.act.pts.length>1&&!r.act.strava&&r.act.src!=='strava');
async function stUpload(r){
  const fd=new FormData();
  fd.append('file',new Blob([gpxText(r.name,r.act.pts)],{type:'application/gpx+xml'}),fileName(r.name)+'.gpx');
  fd.append('data_type','gpx');fd.append('name',r.name);fd.append('sport_type',stSport(r.sport));fd.append('external_id','bicicleteam-'+r.id);
  if(r.notes)fd.append('description',r.notes);
  let u=await stApi('/upload',{method:'POST',form:fd});
  for(let i=0;i<20&&!u.activity_id&&!u.error;i++){await new Promise(ok=>setTimeout(ok,1500));u=await stApi('/upload/'+u.id)}
  if(u.error){const dup=/duplicate/i.test(u.error),m=String(u.error).match(/activities\/(\d+)/);if(dup&&m)return {id:+m[1],dup:true};throw new StErr(dup?'dup':'file',dup?ST_MSG.dup:ST_MSG.file)}
  if(!u.activity_id)throw new StErr('server','Strava sigue procesando la salida; se revisa en la próxima sincronización');return {id:u.activity_id}}
function stMark(id,o){SY.map[id]={...(SY.map[id]||{}),...o,at:Date.now()};sySave()}
async function stExportOne(r){const m=SY.map[r.id]||{};
  try{const u=await stUpload(r);const all=load(),i=all.findIndex(x=>x.id===r.id);if(i>=0){all[i]={...all[i],act:{...all[i].act,strava:u.id}};await storeNow(all)}
    stMark(r.id,{sid:u.id,dir:u.dup?'link':'out',st:'ok',err:'',n:(m.n||0)+1});syLog(u.dup?'vincular':'exportar',r,true,u.dup?'Ya estaba en Strava: quedó enlazada':'Subida a Strava');return true}
  catch(e){const n=(m.n||0)+1;stMark(r.id,{dir:'out',st:'err',err:e.message,n,next:Date.now()+Math.min(36e5*6,6e4*2**n)});syLog('exportar',r,false,e.message);if(e.kind==='rate'||e.kind==='net'||e.kind==='auth'||e.kind==='scope')throw e;return false}}
async function stExport(ids,manual){let ok=0,bad=0;for(const id of ids){const r=load().find(x=>x.id===id);if(!stCanOut(r))continue;const m=SY.map[id];
    if(!manual&&m&&m.st==='err'&&(m.n>=5||(m.next||0)>Date.now()))continue;if(await stExportOne(r))ok++;else bad++}return {ok,bad}}
/* ---- importar ---- */
const ST_BIKE=/^(Ride|GravelRide|MountainBikeRide|EBikeRide|EMountainBikeRide|VirtualRide|Velomobile|Handcycle)$/;
const stLocalSport=t=>t==='GravelRide'?'gravel':/MountainBike/.test(t)?'mtb':'ruta';
/* mismo criterio que la importación de archivos (rideDup, integrations/act-import): inicio ±2 min y distancia ±5 % */
function stFindDup(all,a){return rideDup(all.filter(r=>!(r.act&&r.act.strava)),Date.parse(a.start_date),+a.distance||0)}
async function stImportOne(a){const S=await stApi(`/activities/${a.id}/streams?keys=latlng,altitude,time,heartrate,cadence,watts`).catch(e=>{if(e.status===404)return {};throw e});
  const g=k=>S&&S[k]&&Array.isArray(S[k].data)?S[k].data:null,ll=g('latlng')||[],tm=g('time')||[],al=g('altitude'),hr=g('heartrate'),cd=g('cadence'),pw=g('watts'),t0=Math.round(Date.parse(a.start_date)/1000);
  const pts=ll.map((p,i)=>[+(+p[0]).toFixed(6),+(+p[1]).toFixed(6),al&&al[i]!=null?Math.round(al[i]*10)/10:null,tm[i]!=null?t0+tm[i]:null,hr&&hr[i]!=null?hr[i]:null,cd&&cd[i]!=null?cd[i]:null,pw&&pw[i]!=null?pw[i]:null]);
  const P=pts.length>2500?thinIdx(pts.length,2500).map(i=>pts[i]):pts,sp=stLocalSport(a.sport_type||a.type),loc=String(a.start_date_local||a.start_date||'');
  const act={dist:+a.distance||0,moving:+a.moving_time||0,elapsed:+a.elapsed_time||0,up:Math.round(+a.total_elevation_gain||0),start:Date.parse(a.start_date),pts:P,strava:a.id,src:'strava',upv:2,
    stSnap:{name:a.name,type:a.sport_type||a.type,dist:+a.distance||0}};
  if(a.max_speed!=null)act.max=Math.round(a.max_speed*36)/10;if(a.average_heartrate)act.hrAvg=Math.round(a.average_heartrate);if(a.max_heartrate)act.hrMax=Math.round(a.max_heartrate);
  if(a.average_cadence)act.cadAvg=Math.round(a.average_cadence);if(a.average_watts)act.pwAvg=Math.round(a.average_watts);if(a.max_watts)act.pwMax=Math.round(a.max_watts);
  return {id:'strava-'+a.id,name:a.name||'Salida de Strava',date:loc.slice(0,10),time:loc.slice(11,16),sport:sp,spd:SPORTS[sp].v,notes:'',done:true,wps:[],imported:true,src:'strava',
    track:P.map(p=>[p[0],p[1],p[2]]),seg:[],samples:[],km:act.dist/1000,up:act.up,act}}
async function stImport(manual){if(!stCan('read'))throw new StErr('scope');let n=0,lk=0,sk=0;const max=manual?30:15;
  const first=!SY.lastIn,list=await stApi(`/athlete/activities?per_page=30&page=1${first?'':'&after='+SY.lastIn}`);if(!Array.isArray(list))throw new StErr('server');
  const L=list.slice().sort((x,y)=>Date.parse(x.start_date)-Date.parse(y.start_date));
  for(const a of L){const ty=a.sport_type||a.type,all=load(),ex=all.find(r=>r.act&&String(r.act.strava)===String(a.id));
    if(ex){/* ya está: solo se detectan cambios hechos en Strava (no se sobrescribe sin que el usuario lo pida) */
      const sn=ex.act.stSnap;if(sn&&(sn.name!==a.name||sn.type!==ty)){SY.mods[ex.id]={name:a.name,type:ty,at:Date.now()};sySave()}continue}
    if(!ST_BIKE.test(ty||'')){sk++;continue}
    const d=stFindDup(all,a);
    if(d){const i=all.findIndex(x=>x.id===d.id);all[i]={...d,act:{...d.act,strava:a.id}};if(!await storeNow(all))throw new Error('No se pudo guardar en el teléfono');stMark(d.id,{sid:a.id,dir:'link',st:'ok',err:'',n:1});syLog('vincular',d,true,'Misma salida que en Strava (hora y distancia): quedó enlazada, sin duplicar');lk++}
    else{if(n>=max)break;try{const r=await stImportOne(a);const cur=load();if(!cur.some(x=>x.id===r.id)){cur.push(r);if(!await storeNow(cur))throw new Error('No se pudo guardar en el teléfono');stMark(r.id,{sid:a.id,dir:'in',st:'ok',err:'',n:1});syLog('importar',r,true,'Importada desde Strava');n++}}
      catch(e){syLog('importar',{id:'strava-'+a.id,name:a.name},false,e.message);throw e}}
    SY.lastIn=Math.max(SY.lastIn||0,Math.floor(Date.parse(a.start_date)/1000));sySave()}
  return {n,lk,sk}}
async function stApplyMod(id){const m=SY.mods[id],all=load(),i=all.findIndex(x=>x.id===id);if(!m||i<0)return;const r=all[i];
  all[i]={...r,name:m.name||r.name,sport:stLocalSport(m.type),act:{...r.act,stSnap:{...(r.act.stSnap||{}),name:m.name,type:m.type}}};if(!await store(all))return;delete SY.mods[id];syLog('actualizar',all[i],true,'Se aplicaron el nombre y el tipo de Strava');renderRides();stRender()}
/* ---- sincronizar: una sola a la vez; automática como máximo cada 30 min ---- */
let stBusy=null;
function stSync(o={}){if(stBusy)return stBusy;if(!stOk()||!stGet())return Promise.resolve();if(o.auto&&Date.now()-(SY.last||0)<18e5)return Promise.resolve();if(o.auto&&!navigator.onLine)return Promise.resolve();
  stBusy=(async()=>{stRender(true);let tx=[];
    try{if(o.manual||SY.cfg.autoIn){if(stCan('read')){const r=await stImport(o.manual);if(r.n)tx.push(`${r.n} importada${r.n>1?'s':''}`);if(r.lk)tx.push(`${r.lk} enlazada${r.lk>1?'s':''}`)}}
      const ids=load().filter(stCanOut).filter(r=>o.manual?SY.map[r.id]:SY.cfg.autoOut?(r.act.start||0)>=(SY.cfg.outFrom||0):SY.map[r.id]).map(r=>r.id);
      if(ids.length&&stCan('write')){const e=await stExport(ids,o.manual);if(e.ok)tx.push(`${e.ok} subida${e.ok>1?'s':''}`);if(e.bad)tx.push(`${e.bad} con error`)}
      SY.last=Date.now();syLog('sincronizar',null,true,tx.join(' · ')||'Todo al día');if(o.manual)toast('Strava: '+(tx.join(' · ')||'todo al día'))}
    catch(e){syLog('sincronizar',null,false,e.message);if(e.kind==='rate'||e.kind==='server'||e.kind==='net')SY.last=Date.now();sySave();if(o.manual)toast('Strava: '+e.message)}
    finally{stBusy=null;renderRides();stRender()}})();return stBusy}
setTimeout(()=>stSync({auto:true}),8000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')stSync({auto:true})});addEventListener('online',()=>stSync({auto:true}));
/* ---- panel ---- */
let stLogF='all',stSel=null;
function stStats(){const all=load();return {sync:all.filter(r=>r.done&&r.act&&r.act.strava).length,pend:all.filter(r=>stCanOut(r)&&SY.map[r.id]&&SY.map[r.id].st!=='err').length+(SY.cfg.autoOut?all.filter(r=>stCanOut(r)&&!SY.map[r.id]&&(r.act.start||0)>=(SY.cfg.outFrom||0)).length:0),
  err:Object.entries(SY.map).filter(([id,m])=>m.st==='err'&&all.some(r=>r.id===id&&stCanOut(r))).length,free:all.filter(r=>stCanOut(r)&&!SY.map[r.id]).length}}
const stWhen=t=>{if(!t)return 'nunca';const d=new Date(t),s=(Date.now()-t)/1000;return s<90?'hace un momento':s<3600?'hace '+Math.round(s/60)+' min':ymd(d)===ymd(new Date())?'hoy '+pad(d.getHours())+':'+pad(d.getMinutes()):d.getDate()+'/'+(d.getMonth()+1)+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
function stRender(busy){const box=$('#stBox');if(!box)return;const ss=$('#ssSt');
  if(CAP){box.innerHTML='<p class="note" style="margin-top:0">En la app Android se usa “Subir a Strava” con el GPX descargado. La conexión directa (importar, exportar y sincronizar) funciona en la web: krlo85.github.io/Salidas-bici.</p>';if(ss)ss.textContent='Manual (GPX)';return}
  if(!stOk()){box.innerHTML='<p class="note" style="margin-top:0">Falta configurar la conexión directa (pasos en docs/STRAVA.md). Mientras tanto, “Subir a Strava” descarga el GPX y abre Strava.</p>';if(ss)ss.textContent='Sin configurar · manual (GPX)';return}
  const s=stGet(),T=stStats(),lo=SY.lastOp;if(ss)ss.textContent=s?(s.dead?'Hay que volver a conectar':'Conectado'+(s.athlete&&s.athlete.firstname?' · '+s.athlete.firstname:'')+' · '+stWhen(SY.last)):'Sin conectar';
  if(!s){box.innerHTML='<p class="note" style="margin-top:0">Conecta tu cuenta para subir tus salidas con un toque e importar las que grabes con otros equipos.</p><button class="strava" id="stCon" style="width:100%">Conectar con Strava</button>'+stLogHtml();return}
  const mods=Object.entries(SY.mods).map(([id,m])=>{const r=load().find(x=>x.id===id);return r?`<li><span><b>${esc(r.name)}</b><small>En Strava ahora: «${esc(m.name)}» · ${esc(m.type)}</small></span><button data-stmod="${esc(id)}">Aplicar</button></li>`:''}).join('');
  box.innerHTML=`<div class="stst"><span class="dot ${s.dead?'x':busy?'w':''}"></span><span><b>${s.dead?'Conexión vencida':'Conectado'}${s.athlete&&s.athlete.firstname?' como '+esc(s.athlete.firstname+(s.athlete.lastname?' '+s.athlete.lastname:'')):''}</b>
      <small>${busy?'Sincronizando…':'Última sincronización: '+stWhen(SY.last)}${lo?` · última operación: ${esc(lo.op)} ${lo.ok?'✓':'✕ '+esc(lo.msg)}`:''}</small><small>Permisos: ${stCan('read')?'leer':''}${stCan('read')&&stCan('write')?' y ':''}${stCan('write')?'subir':''} actividades</small></span></div>
    <div class="kpis stk"><div><small>Sincronizadas</small><b>${T.sync}</b></div><div><small>Pendientes</small><b>${T.pend}</b></div><div><small>Con error</small><b>${T.err}</b></div></div>
    <div class="row"><button class="pri" id="stSyn"${busy?' disabled':''}>Sincronizar ahora</button></div>
    <div class="row"><button id="stImp"${busy||!stCan('read')?' disabled':''}>Importar actividades</button><button id="stExp"${busy?' disabled':''}>Exportar actividades${T.free?' ('+T.free+')':''}</button></div>
    ${T.err?`<button id="stRetry" style="width:100%;margin-top:6px">Reintentar las ${T.err} con error</button>`:''}
    <div id="stPick"></div>
    <label class="lsw"><span>Importar automáticamente<small>Trae tus salidas nuevas de Strava (bicicleta), como máximo cada 30 min</small></span><input type="checkbox" id="stAI"${SY.cfg.autoIn?' checked':''}></label>
    <label class="lsw"><span>Subir automáticamente las salidas nuevas<small>Las que grabes desde ahora; las anteriores, con «Exportar actividades»</small></span><input type="checkbox" id="stAO"${SY.cfg.autoOut?' checked':''}></label>
    ${mods?`<h4 class="sub">Cambiaron en Strava</h4><p class="note" style="margin-top:0">No se cambian solas: toca «Aplicar» para traer el nombre y el tipo.</p><ul class="stml">${mods}</ul>`:''}
    <div class="row" style="margin-top:8px"><button id="stCon">Actualizar conexión</button><button id="stOff">Desconectar Strava</button></div>`+stLogHtml()}
function stLogHtml(){const L=SY.log.filter(x=>stLogF==='all'||(stLogF==='ok'?x.ok:!x.ok)).slice(0,40);
  return `<details class="stlog"><summary>Historial de sincronización (${SY.log.length})</summary><div class="seg stlf">${[['all','Todas'],['ok','Correctas'],['err','Con error']].map(([k,n])=>`<button data-stlf="${k}" aria-pressed="${stLogF===k}">${n}</button>`).join('')}</div>
    <ul class="stll">${L.map(x=>{const d=new Date(x.t);return `<li class="${x.ok?'ok':'er'}"><span>${x.ok?'✓':'✕'}</span><span><b>${esc(x.op[0].toUpperCase()+x.op.slice(1))}${x.name?' · '+esc(x.name):''}</b><small>${d.getDate()}/${d.getMonth()+1} ${pad(d.getHours())}:${pad(d.getMinutes())} · ${x.ok?'correcta':'con error'}${x.msg?' · '+esc(x.msg):''}</small></span></li>`}).join('')||'<li class="none">Sin operaciones todavía.</li>'}</ul></details>`}
function stPickRender(){const L=load().filter(stCanOut).sort((a,b)=>(b.date||'').localeCompare(a.date||''));stSel=stSel||new Set();
  $('#stPick').innerHTML=`<div class="stpick"><h4 class="sub" style="margin-top:6px">Elige qué salidas subir</h4>${L.length?`<ul>${L.slice(0,60).map(r=>{const m=SY.map[r.id];return `<li><label><input type="checkbox" data-stp="${esc(r.id)}"${stSel.has(r.id)?' checked':''}><span><b>${esc(r.name)}</b><small>${(r.date||'').split('-').reverse().join('/')} · ${nf(r.act.dist/1000,1)} km${m&&m.st==='err'?' · error: '+esc(m.err):''}</small></span></label></li>`}).join('')}</ul>
    <div class="row"><button class="pri" id="stPickGo"${stSel.size?'':' disabled'}>Subir ${stSel.size||''}</button><button id="stPickNo">Cancelar</button></div>`:'<p class="note">Todas tus salidas grabadas ya están en Strava.</p><button id="stPickNo" style="width:100%">Cerrar</button>'}</div>`}
$('#stBox').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='stCon')stConnect();else if(b.id==='stOff'){if(confirm('¿Desconectar Strava? Se revoca el acceso de la app. Tus salidas y sus enlaces a Strava se conservan.'))stDisconnect()}
  else if(b.id==='stSyn')stSync({manual:true});else if(b.id==='stImp'){if(stBusy)return;stBusy=(async()=>{stRender(true);try{const r=await stImport(true);SY.last=Date.now();syLog('importar',null,true,`${r.n} importadas · ${r.lk} enlazadas${r.sk?' · '+r.sk+' no eran de bicicleta':''}`);toast(`Strava: ${r.n} importada${r.n===1?'':'s'}`+(r.lk?`, ${r.lk} enlazada${r.lk===1?'':'s'}`:''))}catch(x){syLog('importar',null,false,x.message);toast('Strava: '+x.message)}finally{stBusy=null;renderRides();stRender()}})()}
  else if(b.id==='stExp'){stSel=new Set();stPickRender()}else if(b.id==='stPickNo'){$('#stPick').innerHTML=''}
  else if(b.id==='stPickGo'){const ids=[...stSel];$('#stPick').innerHTML='';ids.forEach(id=>{if(!SY.map[id])stMark(id,{dir:'out',st:'pend',n:0})});if(stBusy)return;stBusy=(async()=>{stRender(true);try{const r=await stExport(ids,true);SY.last=Date.now();toast(`Strava: ${r.ok} subida${r.ok===1?'':'s'}${r.bad?`, ${r.bad} con error`:''}`)}catch(x){toast('Strava: '+x.message)}finally{stBusy=null;renderRides();stRender()}})()}
  else if(b.id==='stRetry'){Object.values(SY.map).forEach(m=>{if(m.st==='err'){m.n=0;m.next=0}});sySave();stSync({manual:true})}
  else if(b.dataset.stmod)stApplyMod(b.dataset.stmod);else if(b.dataset.stlf){stLogF=b.dataset.stlf;stRender()}});
$('#stBox').addEventListener('change',e=>{const t=e.target;if(t.dataset.stp){t.checked?stSel.add(t.dataset.stp):stSel.delete(t.dataset.stp);const g=$('#stPickGo');if(g){g.disabled=!stSel.size;g.textContent='Subir '+(stSel.size||'')}}
  else if(t.id==='stAI'){SY.cfg.autoIn=t.checked;sySave()}else if(t.id==='stAO'){SY.cfg.autoOut=t.checked;if(t.checked)SY.cfg.outFrom=Date.now();sySave();stRender()}});
function toStrava(id){
  const r=load().find(x=>x.id===id);if(!r||!r.act)return;
  if(r.act.strava)return window.open('https://www.strava.com/activities/'+r.act.strava,'_blank','noopener');
  if(stOk()&&stGet()&&stCan('write')){toast('Subiendo a Strava…');stExportOne(r).then(ok=>{renderRides();stRender();toast(ok?'¡Subida a Strava! Toca “Ver en Strava” para abrirla':'No se pudo subir a Strava: '+((SY.map[r.id]||{}).err||''))}).catch(e=>toast('No se pudo subir a Strava: '+e.message));return}
  Promise.resolve(shareGpx(r.name,r.act.pts,true)).then(()=>{const a=document.createElement('a');a.href='https://www.strava.com/upload/select';a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove()});
  toast('GPX descargado. En Strava toca “Elegir archivos” y selecciona '+fileName(r.name)+'.gpx'+(stOk()?'. Para subir con un toque, conecta Strava en Ajustes':''));
}
stRender();stReturn();
renderSensors();

