/* BiciCleteam · grupo en vivo y Sígueme en vivo
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- grupo en vivo (posiciones cifradas vía MQTT público) ---- */
/* keepalive 120 s (antes 30): con la pantalla apagada Android atrasa los relojes de la app hasta ~1 min y el servidor cortaba la
   conexión por falta de señales; las posiciones siguen saliendo con cada lectura del GPS (2026-12-22) */
const GEXP=1800,GK='salidas-bici-grupo',BROKER='wss://broker.hivemq.com:8884/mqtt',GCOL=['#e8572a','#1a73e8','#8e44ad','#2f9e5b','#d9a400','#d7263d','#00897b'];
let grp=null;const grpLayer=L.layerGroup().addTo(map);
async function gEnc(o){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},grp.ck,new TextEncoder().encode(JSON.stringify(o)))),out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return b64u(out)}
async function gDec(s){const b=unb64u(s),pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},grp.ck,b.slice(12));return JSON.parse(new TextDecoder().decode(pt))}
const gTopic=id=>`bicicleteam/v1/${id}`;
function saveGrp(){try{grp?localStorage.setItem(GK,JSON.stringify({id:grp.id,k:grp.k,name:grp.name,pid:grp.pid,color:grp.color})):localStorage.removeItem(GK)}catch(e){}}
async function joinGroup(id,k,name,pid,color){
  if(grp&&grp.id===id){if(name&&name!==grp.name){grp.name=name;saveGrp();grpPublish(true)}return}
  if(grp)leaveGroup(true);
  if(!window.crypto||!crypto.subtle)return toast('Este navegador no permite el grupo en vivo');
  grp={id,k,name,pid:pid||rnd(6),color:color||GCOL[Math.floor(Math.random()*GCOL.length)],members:{},al:{},last:0,me:null,spd:0,status:'Conectando…'};
  grp.ck=await crypto.subtle.importKey('raw',unb64u(k),'AES-GCM',false,['encrypt','decrypt']);saveGrp();renderGrp();
  try{await loadScript('https://cdn.jsdelivr.net/npm/mqtt@5.17.0/dist/mqtt.min.js')}catch(e){grp.status='No se pudo cargar el servicio del grupo';renderGrp();return}
  const g=grp,c=mqtt.connect(BROKER,{protocolVersion:5,clientId:'bct_'+rnd(8),clean:true,keepalive:120,reconnectPeriod:4000,connectTimeout:15000});g.c=c;
  c.on('connect',()=>{if(grp!==g)return;c.subscribe(gTopic(id)+'/+');g.status='Conectado';renderGrp();grpPublish(true)});
  c.on('reconnect',()=>{if(grp===g){g.status='Reconectando…';renderGrp()}});
  c.on('offline',()=>{if(grp===g){g.status='Sin conexión';renderGrp()}});
  c.on('message',async(topic,payload,pk)=>{if(grp!==g)return;const p=topic.split('/').pop();if(p===g.pid)return;const s=payload.toString();
    if(!s){delete g.members[p];renderGrp();return}
    try{const o=await gDec(s),now=Date.now(),old=g.members[p];g.members[p]={...o,rx:now,lt:pk&&pk.retain?Math.min(now,o.t||now):now};grpMember(g,p,g.members[p],old);renderGrp();grpAlerts()}catch(e){}});
  grpWatchStart();
}
/* rumbo: se calcula aquí con las dos últimas posiciones (no se envía nada nuevo). Color: se elige al azar al entrar; si otro ya usa el tuyo,
   cambia solo uno de los dos (el de identificador mayor) a uno libre, para que no haya dos ciclistas iguales */
function grpMember(g,p,m,old){if(old&&old.la!=null&&m.la!=null&&hav([old.la,old.lo],[m.la,m.lo])>8)m.h=lvBrg([old.la,old.lo],[m.la,m.lo]);else m.h=old?old.h:null;
  if(m.c===g.color&&g.pid>p){const u=Object.values(g.members).map(x=>x.c),f=GCOL.find(c=>!u.includes(c));if(f){g.color=f;saveGrp();grpPublish(true)}}}
function leaveGroup(silent){
  if(!grp)return;const g=grp;grp=null;saveGrp();
  try{if(g.c){g.c.publish(gTopic(g.id)+'/'+g.pid,'',{retain:true,qos:0});setTimeout(()=>g.c.end(true),400)}}catch(e){}
  if(g.watch!=null)try{navigator.geolocation.clearWatch(g.watch)}catch(e){}
  grpLayer.clearLayers();renderGrp();if(!silent)toast('Saliste del grupo');
}
function grpWatchStart(){if(!grp||nav||grp.watch!=null||!('geolocation' in navigator))return;
  try{grp.watch=navigator.geolocation.watchPosition(p=>{if(grp&&!nav)grpSelf([p.coords.latitude,p.coords.longitude],p.coords.speed)},()=>{},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}catch(e){}}
function grpWatchStop(){if(grp&&grp.watch!=null){try{navigator.geolocation.clearWatch(grp.watch)}catch(e){}grp.watch=null}}
function myD(){if(nav&&nav.off<3)return nav.d;if(grp&&grp.me){const pr=projTrack(grp.me);if(pr&&pr.off<150)return pr.d}return null}
function grpSelf(P,spd){if(!grp)return;grp.me=P;grp.spd=spd||0;grpPublish(false)}
async function grpPublish(force){
  if(!grp||!grp.c||!grp.c.connected)return;const now=Date.now();if(!force&&now-grp.last<10000&&(grp.sent||!grp.me))return;
  grp.last=now;const o={n:grp.name,c:grp.color,t:now,s:Math.round((grp.spd||0)*10)/10};if(grp.me){o.la=+grp.me[0].toFixed(6);o.lo=+grp.me[1].toFixed(6);grp.sent=true}
  /* MQTT 5: la última posición queda en el servidor como máximo 30 min (antes, indefinidamente si cerrabas la app sin salir del grupo) */
  try{grp.c.publish(gTopic(grp.id)+'/'+grp.pid,await gEnc(o),{retain:true,qos:0,properties:{messageExpiryInterval:GEXP}})}catch(e){}
}
function relOf(m){
  if(m.la==null)return {txt:'sin ubicación aún'};
  if(track.length>1){const pr=projTrack([m.la,m.lo]);if(pr&&pr.off<150){const md=myD();
      const gr=samples.length>1&&samples.every(p=>p.e!=null)?gradeAvg(pr.d,60):null,up=gr!=null&&gr>=3?` · subiendo ${Math.round(gr)} %`:'';
      if(md==null)return {txt:`km ${nf(pr.d/1000,1)} de la ruta${up}`,d:pr.d};
      const df=pr.d-md;return {txt:(Math.abs(df)<60?'contigo':df<0?`${fmtKm(-df)} atrás`:`${fmtKm(df)} adelante`)+up,diff:df}}}
  if(grp&&grp.me)return {txt:`a ${fmtKm(hav(grp.me,[m.la,m.lo]))} de ti (fuera de la ruta)`};
  return {txt:'fuera de la ruta'};
}
const ago=t=>{const s=Math.round((Date.now()-t)/1000);return s<60?`hace ${s} s`:`hace ${Math.round(s/60)} min`};
/* ciclista visto desde arriba (elegido por el usuario, 2026-12-24). Dibujado apuntando al norte: se gira con el rumbo.
   En el grupo, cada uno con su color de polera y su nombre */
const LV_CY=(()=>{const bike='M32 7V24M32 66V89',legs='M25 62L22 74M39 62L42 70',p=(d,c,w)=>`<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  return `<svg viewBox="0 0 64 96" width="48" height="72" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${p(bike,'#fff',10)}${p('M15 23H49','#fff',9)}${p('M20 41L16 24M44 41L48 24','#fff',12)}${p(bike,'#1b2430',5)}${p('M15 23H49','#1b2430',4)}${p(legs,'#fff',12)}${p(legs,'#1b2430',7)}<path d="M20 40C20 34 25 32 32 32S44 34 44 40L41 64C40 70 24 70 23 64Z" fill="var(--cy,#fc5a1e)" stroke="#fff" stroke-width="3"/>${p('M32 46V64','#ffd0bd',3)}${p('M21 40L16 25M43 40L48 25','var(--cy,#fc5a1e)',7)}${p('M17 28L16 24M47 28L48 24','#f3c19d',6)}<ellipse cx="32" cy="32" rx="9.5" ry="12" fill="#1a6dff" stroke="#fff" stroke-width="3"/>${p('M28 25V38M32 23V40M36 25V38','#fff',1.8)}</svg>`})();
const lvCyc=(n,h,{c,off,tag}={})=>`<div class="lvcy${off?' off':''}"${/^#[0-9a-f]{6}$/i.test(c||'')?` style="--cy:${c}"`:''} role="img" aria-label="${esc(n)}"><i style="transform:rotate(${Math.round(+h||0)}deg)">${LV_CY}</i>${tag?`<u><b>${esc(n)}</b></u>`:''}</div>`;
function renderGrp(){
  const card=$('#grpCard'),ss=$('#ssGrp'),gn=$('#grpNone');if(gn)gn.hidden=!!grp;if(ss)if(ss){const n=grp?Object.keys(grp.members).length+1:0;ss.textContent=grp?(n>1?'En grupo · '+n+' ciclistas':'En grupo · solo tú por ahora')+' · eres '+grp.name:'No estás en un grupo'}
  if(!grp){card.hidden=true;grpLayer.clearLayers();return}
  card.hidden=false;const now=Date.now();
  Object.keys(grp.members).forEach(p=>{if(now-grp.members[p].rx>30*60000)delete grp.members[p]});
  const ms=Object.values(grp.members);
  $('#grpStat').textContent=`${grp.status} · tú eres ${grp.name}`;
  $('#grpList').innerHTML=ms.length?ms.map(m=>{const r=relOf(m);return `<li><span class="gdot" style="background:${esc(m.c||'#888')}">${esc((m.n||'?').slice(0,1).toUpperCase())}</span><span><b>${esc(m.n||'Ciclista')}</b> · ${esc(r.txt)}<small>${m.s!=null?Math.round(m.s*3.6)+' km/h · ':''}${ago(m.lt||m.rx)}</small></span></li>`}).join(''):'<li class="none">Esperando a que se unan… Comparte la ruta con “Compartir ruta”.</li>';
  grpLayer.clearLayers();
  ms.forEach(m=>{if(m.la==null)return;L.marker([m.la,m.lo],{icon:L.divIcon({className:'lvmk',html:lvCyc(m.n||'Ciclista',m.h,{c:m.c,off:now-(m.lt||m.rx)>5*60e3,tag:true}),iconSize:[72,72],iconAnchor:[36,36]}),zIndexOffset:900}).bindPopup(`<b>${esc(m.n||'Ciclista')}</b><br><small>${esc(relOf(m).txt)} · ${ago(m.lt||m.rx)}</small>`).addTo(grpLayer)});
  if(nav)grpNavChip();
}
function grpNavChip(){const el=$('#nGroup');if(!grp||!nav){el.hidden=true;return}const ms=Object.values(grp.members).filter(m=>m.la!=null);
  if(!ms.length){el.hidden=true;return}el.hidden=false;el.textContent=ms.map(m=>`${m.n}: ${relOf(m).txt}`).join(' · ')}
function grpAlerts(){
  if(!grp)return;const thr=+$('#grpGap').value||1000;
  Object.entries(grp.members).forEach(([p,m])=>{const r=relOf(m);if(r.diff==null)return;const a=grp.al[p]||(grp.al[p]={});
    if(r.diff<-thr&&!a.b){a.b=1;const t=`${m.n} quedó ${kmV(-r.diff)} atrás`;nav?alertNav(t):toast(t)}else if(r.diff>-thr*.5)a.b=0;
    if(r.diff>thr&&!a.f){a.f=1;const t=`${m.n} va ${kmV(r.diff)} adelante`;nav?say(t):toast(t)}else if(r.diff<thr*.5)a.f=0});
}
/* ---- 2 · Compartir mi ubicación (antes «Sígueme en vivo»): un link para que alguien vea dónde estás, sin instalar nada ----
   Diseño aprobado por el usuario el 2026-12-22 (3 pantallas: así te ve quien recibe el link, compartir, privacidad y batería).
   - Cada persona recibe su propio link (canal y clave propios): se puede quitar a una sin afectar a las demás.
   - Duración: mientras dure la salida, 2 horas o hasta detenerlo. Fuera de una salida la app usa su propio GPS (en Android con el
     aviso fijo «Compartiendo tu ubicación en vivo»); durante una salida usa el GPS de la navegación (no abre un segundo GPS).
   - Quien mira avisa, cifrado, que abrió el link («Abrió tu link hace 3 min»).
   - La ubicación va cifrada (AES-GCM, clave en el link) por el servidor MQTT público; queda ahí como máximo 4 horas. */
const LIVEK='salidas-bici-envivo',LIVECK='salidas-bici-envivo-cfg',LIVE_EXP=4*3600,
  LV_F={ahorro:[60e3,300e3],normal:[15e3,120e3],envivo:[5e3,30e3]},LV_DUR={salida:1,'2h':1,siempre:1};
let live=null,lview=null;
const lTopic=id=>`bicicleteam/v1/live/${id}`;
async function liveKey(k){return crypto.subtle.importKey('raw',unb64u(k),'AES-GCM',false,['encrypt','decrypt'])}
async function lEnc(ck,o){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},ck,new TextEncoder().encode(JSON.stringify(o)))),out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return b64u(out)}
async function lDec(ck,s){const b=unb64u(s),pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},ck,b.slice(12));return JSON.parse(new TextDecoder().decode(pt))}
async function mqttClient(){await loadScript('https://cdn.jsdelivr.net/npm/mqtt@5.17.0/dist/mqtt.min.js');return mqtt.connect(BROKER,{protocolVersion:5,clientId:'bct_'+rnd(8),clean:true,keepalive:120,reconnectPeriod:4000,connectTimeout:15000})}
const lvHm=t=>new Date(t).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'});
const lvName=()=>{try{return localStorage.getItem('salidas-bici-nombre')||'Ciclista'}catch(e){return 'Ciclista'}};
const lvBrg=(a,b)=>{const r=Math.PI/180,y=Math.sin((b[1]-a[1])*r)*Math.cos(b[0]*r),x=Math.cos(a[0]*r)*Math.sin(b[0]*r)-Math.sin(a[0]*r)*Math.cos(b[0]*r)*Math.cos((b[1]-a[1])*r);return (Math.atan2(y,x)/r+360)%360};
function lvCfg(){let c={};try{c=JSON.parse(localStorage.getItem(LIVECK)||'{}')}catch(e){}return {spd:c.spd!==false,bat:c.bat!==false,bike:!!c.bike,f:LV_F[c.f]?c.f:'normal'}}
function lvCfgSave(c){try{localStorage.setItem(LIVECK,JSON.stringify(c))}catch(e){}}
function lvState(){let s={};try{s=JSON.parse(localStorage.getItem(LIVEK)||'{}')}catch(e){}
  /* versión anterior: un solo link {id,k,at} → pasa a ser una persona, así el link que ya enviaste hoy sigue sirviendo */
  if(s.id&&!s.persons)s={persons:[{id:s.id,k:s.k,n:'Link anterior',at:s.at||0}]};
  s.persons=Array.isArray(s.persons)?s.persons.filter(p=>p&&p.id&&p.k):[];return s}
function lvSave(){if(!live)return;try{localStorage.setItem(LIVEK,JSON.stringify({persons:live.persons.map(({id,k,n,at,seen})=>({id,k,n,at,seen})),dur:live.dur,until:live.until||0,on:true,paused:!!live.paused}))}catch(e){}}
async function lvKeyOf(p){if(!p.ck)p.ck=await liveKey(p.k);return p}
async function liveStart(dur){
  if(live)return true;if(!window.crypto||!crypto.subtle){toast('Este navegador no permite compartir en vivo');return false}
  const s=lvState(),now=Date.now();if(!LV_DUR[dur])dur=s.on&&LV_DUR[s.dur]?s.dur:(nav?'salida':'2h');
  /* los links de una salida anterior se reutilizan durante 12 h: tu contacto no necesita uno nuevo */
  const persons=s.on?s.persons:s.persons.filter(p=>now-(p.at||0)<12*3600e3);
  live={persons,dur,until:dur==='2h'?(s.on&&s.dur==='2h'&&s.until>now?s.until:now+2*3600e3):0,paused:!!(s.on&&s.paused),
    last:0,lastP:null,hd:null,c:null,trail:[],rd:0,pos:null,watch:null,st:'Conectando…'};
  for(const p of live.persons)await lvKeyOf(p);
  const me=live;try{me.c=await mqttClient()}catch(e){if(live===me)live=null;toast('No se pudo conectar el servicio en vivo');return false}
  me.c.on('connect',()=>{if(live!==me)return;me.st='Conectado';me.persons.forEach(lvSub);liveRoute(true);liveSend(true);liveUi()});
  me.c.on('reconnect',()=>{if(live===me){me.st='Reconectando…';liveUi()}});me.c.on('offline',()=>{if(live===me){me.st='Sin conexión: reintentando';liveUi()}});
  me.c.on('message',async(topic,payload)=>{if(live!==me)return;const t=topic.split('/'),p=me.persons.find(x=>x.id===t[t.length-2]),s=payload.toString();if(!p||!s||t[t.length-1]!=='v')return;
    try{const o=await lDec(p.ck,s);if(o.seen){p.seen=Math.min(Date.now(),o.seen);lvSave();liveUi()}}catch(e){}});
  lvSave();lvWatch();liveUi();return true}
function lvSub(p){try{if(live&&live.c)live.c.subscribe(lTopic(p.id)+'/v')}catch(e){}}
/* GPS propio solo fuera de una salida (durante la salida manda la navegación) */
function lvWatch(){if(!live)return;const need=!nav&&live.dur!=='salida'&&!live.paused&&!lvCfg().bike;
  if(need&&live.watch==null){
    if(CAP&&NP.BackgroundGeolocation){live.watch=NP.BackgroundGeolocation.addWatcher({backgroundTitle:'BiciCleteam',backgroundMessage:'Compartiendo tu ubicación en vivo',requestPermissions:true,stale:false,distanceFilter:10},
      (loc,err)=>{if(err){if(err.code==='NOT_AUTHORIZED')toast('Sin permiso de ubicación: actívalo en Ajustes → Apps → BiciCleteam → Permisos');return}if(loc)lvFix(loc.latitude,loc.longitude,loc.speed,loc.bearing,loc.accuracy)}).catch(()=>{toast('No se pudo iniciar el GPS');return null})}
    else if('geolocation' in navigator){try{live.watch=navigator.geolocation.watchPosition(p=>lvFix(p.coords.latitude,p.coords.longitude,p.coords.speed,p.coords.heading,p.coords.accuracy),()=>{},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}catch(e){}}}
  else if(!need&&live.watch!=null)lvUnwatch(live)}
function lvUnwatch(o){const w=o.watch;o.watch=null;if(w==null)return;if(typeof w==='object'&&w.then)w.then(id=>id&&NP.BackgroundGeolocation.removeWatcher({id})).catch(()=>{});else try{navigator.geolocation.clearWatch(w)}catch(e){}}
/* posición del GPS propio: se descartan lecturas imprecisas (> 60 m) y saltos imposibles (> 90 km/h) */
function lvFix(la,lo,spd,hd,acc){if(!live||nav)return;if(acc!=null&&acc>60)return;const P=[la,lo],now=Date.now(),q=live.pos;
  if(q){const dt=(now-q.t)/1000,d=hav(q.p,P);if(dt>0&&d/dt>25)return;if(d>Math.max(8,acc||0))live.rd+=d;if(spd==null||isNaN(spd))spd=dt>0?d/dt:0}
  live.pos={p:P,spd:spd||0,hd:hd,t:now};liveSend(false)}
function lvEnd(){return live.dur==='2h'?{u:live.until}:live.dur==='salida'?{ds:1}:{}}
async function lvPub(part,o,only){const L_=live;if(!L_||!L_.c||!L_.c.connected)return;
  for(const p of only?[only]:L_.persons){try{L_.c.publish(lTopic(p.id)+'/'+part,await lEnc(p.ck,o),{retain:true,qos:0,properties:{messageExpiryInterval:LIVE_EXP}})}catch(e){}}}
async function liveRoute(force,only){if(!live)return;const now=Date.now();if(!force&&now-(live.rtT||0)<120e3)return;live.rtT=now;
  const o={n:nav?($('#fName').value.trim()||'Salida en bici'):'',tr:live.trail.slice(-300)};
  if(nav&&!nav.free&&track.length>1)o.r=thinIdx(track.length,400).map(i=>[+track[i][0].toFixed(5),+track[i][1].toFixed(5)]);
  await lvPub('route',o,only)}
async function liveSend(force,only){
  if(!live||!live.c||!live.c.connected)return;const cfg=lvCfg(),now=Date.now();
  if(live.paused){if(force||!live.pzSent){live.pzSent=true;await lvPub('me',{n:lvName(),t:now,pz:1,...lvEnd()},only)}return}
  live.pzSent=false;let P,spd,hd,rd,fa=0;
  if(nav&&nav.last){P=nav.last.p;spd=nav.spd||0;rd=nav.rec?nav.rec.dist:0}
  else if(!nav&&!cfg.bike&&live.dur!=='salida'&&live.pos){P=live.pos.p;spd=now-live.pos.t<60e3?live.pos.spd:0;hd=live.pos.hd;rd=live.rd;fa=Math.round((now-live.pos.t)/1000)}
  else return;
  const mv=spd>1,F=LV_F[cfg.f];if(!force&&now-live.last<(mv?F[0]:F[1]))return;live.last=now;
  if(live.lastP&&hav(live.lastP,P)>8){live.hd=lvBrg(live.lastP,P);live.lastP=P}else if(!live.lastP)live.lastP=P;
  if(mv&&hd!=null&&!isNaN(hd))live.hd=hd;
  const o={n:lvName(),t:now,la:+P[0].toFixed(6),lo:+P[1].toFixed(6),mv:mv?1:0,fa,...lvEnd()};if(live.hd!=null)o.h=Math.round(live.hd);
  if(cfg.spd){o.s=Math.round(spd*10)/10;o.rd=Math.round(rd||0);const D=nav&&nav.cum&&nav.cum.length?nav.cum[nav.cum.length-1]:0;
    if(nav&&!nav.free&&D){o.d=Math.round(nav.d);o.D=Math.round(D);o.eta=etaTxt(nav.d,D);o.off=nav.off>=3?1:0}}
  if(cfg.bat)try{const b=navigator.getBattery&&await navigator.getBattery();if(b)o.b=Math.round(b.level*100)}catch(e){}
  const tl=live.trail[live.trail.length-1];if(cfg.spd&&(!tl||hav(tl,P)>10)){live.trail.push([o.la,o.lo]);if(live.trail.length>600)live.trail=live.trail.filter((_,i)=>i%2===0)}
  await lvPub('me',o,only);if(!live)return;live.sentT=now;liveUi();liveRoute(false)}
function liveSelf(){if(live&&live.watch!=null)lvUnwatch(live);liveSend(false)}
/* al terminar la salida: si compartías «mientras dure la salida» se detiene (los links sirven para la próxima salida de hoy);
   si no, sigue con el GPS propio */
function liveNavEnd(){if(!live)return;if(live.dur==='salida')liveStop(true,true);else setTimeout(()=>{lvWatch();liveRoute(true)},0)}
function liveStop(silent,keep){if(!live)return;const L_=live;live=null;lvUnwatch(L_);
  L_.persons.forEach(p=>{try{L_.c.publish(lTopic(p.id)+'/me','fin',{retain:true,qos:0,properties:{messageExpiryInterval:3600}});L_.c.publish(lTopic(p.id)+'/route','',{retain:true,qos:0});if(!keep)L_.c.publish(lTopic(p.id)+'/v','',{retain:true,qos:0})}catch(e){}});
  setTimeout(()=>{try{L_.c.end(true)}catch(e){}},600);
  try{localStorage.setItem(LIVEK,JSON.stringify({persons:keep?L_.persons.map(({id,k,n,at,seen})=>({id,k,n,at,seen})):[],on:false}))}catch(e){}
  liveUi();if(!silent)toast('Dejaste de compartir tu ubicación')}
async function lvAdd(n){if(!live)return null;const p={id:rnd(10),k:b64u(crypto.getRandomValues(new Uint8Array(16))),n:(n||'').trim().slice(0,40)||`Persona ${live.persons.length+1}`,at:Date.now()};
  await lvKeyOf(p);live.persons.push(p);lvSave();lvSub(p);liveRoute(true,p);liveSend(true,p);liveUi();return p}
function lvDel(id){if(!live)return;const i=live.persons.findIndex(p=>p.id===id);if(i<0)return;const p=live.persons.splice(i,1)[0];
  try{live.c.publish(lTopic(p.id)+'/me','fin',{retain:true,qos:0,properties:{messageExpiryInterval:3600}});live.c.publish(lTopic(p.id)+'/route','',{retain:true,qos:0});live.c.publish(lTopic(p.id)+'/v','',{retain:true,qos:0});live.c.unsubscribe(lTopic(p.id)+'/v')}catch(e){}
  lvSave();liveUi();toast(`${p.n} ya no ve tu ubicación`)}
const liveLink=p=>{p=p||(live&&live.persons[live.persons.length-1]);return p?`${CAP?WEB_URL:location.origin+location.pathname}#live=${p.id}.${p.k}`:''};
const liveTx=p=>`Te comparto mi ubicación en vivo: ${liveLink(p)}`;
async function lvSend(p){const tx=liveTx(p);try{if(CAP&&NP.Share){await NP.Share.share({title:'Mi ubicación en vivo',text:tx});return}if(navigator.share){await navigator.share({title:'Mi ubicación en vivo',text:tx});return}}catch(e){if(e&&/cancel|abort/i.test(e.name+' '+e.message))return}
  window.open('https://wa.me/?text='+encodeURIComponent(tx),'_blank')}
let lvDurSel=null;
function liveUi(){
  const b=$('#nLive');if(b)b.innerHTML=live?'<svg class="ic" aria-hidden="true"><use href="#i-live"/></svg> En vivo: sí':'<svg class="ic" aria-hidden="true"><use href="#i-live"/></svg> Compartir ubicación';
  const st=$('#lvSt');if(!st)return;const on=!!live,cfg=lvCfg();
  st.className='lvst '+(on?live.paused?'pz':'on':'off');$('#lvStT').textContent=on?live.paused?'En pausa':'Compartiendo ahora':'No estás compartiendo';
  $('#lvStat').textContent=on?`${live.st||'Conectando…'}${live.paused?' · nadie recibe tu posición nueva':live.sentT?' · última ubicación enviada '+ago(live.sentT):!nav&&(live.dur==='salida'||cfg.bike)?' · se enviará cuando empieces a grabar':' · esperando señal GPS'}${live.until?' · hasta las '+lvHm(live.until):''}`
    :'Elige por cuánto tiempo; después envía el link a quien quieras.';
  $('#lvPause').hidden=!on;$('#lvPause').textContent=on&&live.paused?'Reanudar':'Pausar';
  const dur=on?live.dur:(lvDurSel||(nav?'salida':'2h'));
  document.querySelectorAll('#lvDurs button').forEach(x=>{x.setAttribute('aria-pressed',String(x.dataset.d===dur));if(x.dataset.d==='2h')x.querySelector('small').textContent=on&&live.until?'Hasta las '+lvHm(live.until):'Se detiene sola después'});
  $('#lvOn').hidden=on;$('#lvOff').hidden=$('#lvWhoBox').hidden=!on;$('#lvSos').hidden=!on||!telDigits();
  $('#lvWho').innerHTML=on&&live.persons.length?live.persons.map((p,i)=>`<li><span class="gdot" style="background:${GCOL[i%GCOL.length]}">${esc(p.n.slice(0,1).toUpperCase())}</span><span><b>${esc(p.n)}</b><small>${p.seen?'Abrió tu link '+ago(p.seen):'Aún no abre el link'}</small></span><button data-lvc="${p.id}">Copiar link</button><button class="lvq" data-lvq="${p.id}">Quitar</button></li>`).join('')
    :'<li class="note">Nadie te ve todavía: envía el link.</li>'}
function lvOpen(){$('#nMoreBox')&&($('#nMoreBox').hidden=true);$('#lvMe').value=(()=>{try{return localStorage.getItem('salidas-bici-nombre')||''}catch(e){return ''}})();liveUi();$('#mLive').hidden=false}
$('#nLive').onclick=lvOpen;
$('#lvMe').onchange=()=>{const v=$('#lvMe').value.trim().slice(0,30);try{v?localStorage.setItem('salidas-bici-nombre',v):localStorage.removeItem('salidas-bici-nombre')}catch(e){}if(live)liveSend(true)};
$('#lvDurs').onclick=e=>{const x=e.target.closest('button[data-d]');if(!x)return;const d=x.dataset.d;
  if(!live){lvDurSel=d;liveUi();return}
  live.dur=d;live.until=d==='2h'?Date.now()+2*3600e3:0;lvSave();lvWatch();liveSend(true);liveUi()};
$('#lvOn').onclick=async()=>{if(await liveStart(lvDurSel||(nav?'salida':'2h'))){liveUi();toast('Listo: ahora envía el link a quien quieras')}};
$('#lvPause').onclick=()=>{if(!live)return;live.paused=!live.paused;lvSave();lvWatch();liveSend(true);liveUi();toast(live.paused?'Pausaste tu ubicación: ven la última posición como «en pausa»':'Volviste a compartir tu ubicación')};
$('#lvOff').onclick=()=>{liveStop(false);$('#mLive').hidden=true};
$('#lvClose').onclick=()=>$('#mLive').hidden=true;
$('#lvShare').onclick=async()=>{if(!live)return;const p=await lvAdd($('#lvName').value);$('#lvName').value='';if(p)lvSend(p)};
$('#lvWho').onclick=async e=>{const c=e.target.closest('[data-lvc]'),q=e.target.closest('[data-lvq]');
  if(c){const p=live&&live.persons.find(x=>x.id===c.dataset.lvc);if(!p)return;try{await navigator.clipboard.writeText(liveLink(p));toast('Link de '+p.n+' copiado')}catch(x){toast('No se pudo copiar')}}
  if(q&&confirm('¿Dejar de compartir tu ubicación con esta persona? Su link deja de funcionar.'))lvDel(q.dataset.lvq)};
$('#lvSos').onclick=async()=>{const d=telDigits();if(!d)return toast('Configura tu contacto de emergencia en Ajustes → Seguridad');if(!live)return;
  const nm=$('#sosName').value.trim()||'Contacto de emergencia';const p=live.persons.find(x=>x.n===nm)||await lvAdd(nm);location.href=`https://wa.me/${d}?text=${encodeURIComponent(liveTx(p))}`};
/* privacidad y batería */
function lvCfgUi(){const c=lvCfg();$('#lvOff2').hidden=!live;$('#lvCSpd').checked=c.spd;$('#lvCBat').checked=c.bat;$('#lvCBike').checked=c.bike;
  document.querySelectorAll('#lvFreq button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.f===c.f)));
  $('#lvFreqT').textContent={ahorro:'Cada 1 min en movimiento y cada 5 min detenido. Gasta menos batería.',normal:'Cada 15 s en movimiento y cada 2 min detenido.',envivo:'Cada 5 s en movimiento y cada 30 s detenido. Gasta más batería y datos.'}[c.f]+' El gasto real se ve en Ajustes → Energía y batería.'}
$('#lvCfgB').onclick=()=>{lvCfgUi();$('#mLiveCfg').hidden=false};
$('#lvCfgClose').onclick=()=>{$('#mLiveCfg').hidden=true;liveUi()};
['lvCSpd','lvCBat','lvCBike'].forEach(id=>$('#'+id).onchange=()=>{const c=lvCfg();c.spd=$('#lvCSpd').checked;c.bat=$('#lvCBat').checked;c.bike=$('#lvCBike').checked;lvCfgSave(c);lvCfgUi();if(live){lvWatch();liveSend(true)}});
$('#lvFreq').onclick=e=>{const x=e.target.closest('button[data-f]');if(!x)return;const c=lvCfg();c.f=x.dataset.f;lvCfgSave(c);lvCfgUi()};
$('#lvOff2').onclick=()=>{liveStop(false);$('#mLiveCfg').hidden=true;$('#mLive').hidden=true};
/* revisión periódica: fin de las 2 horas y envío estando detenido (el GPS no avisa si no te mueves) */
setInterval(()=>{if(!live)return;if(live.until&&Date.now()>live.until){liveStop(true);toast('Terminó el tiempo: ya no compartes tu ubicación');return}liveSend(false)},20000);
/* si compartías por 2 horas o sin límite y la app se cerró, sigue al abrirla (con el aviso fijo en Android) */
{const s=lvState();if(s.on&&(s.dur==='siempre'||(s.dur==='2h'&&s.until>Date.now()))&&!/^#live=/.test(location.hash))setTimeout(()=>liveStart(s.dur),1500)}

/* ---- vista de quien recibe el link: solo mira, no comparte su ubicación salvo que toque «Verme también» (no se envía) ---- */
const liveLayer=L.layerGroup().addTo(map);
async function openLiveView(id,k){
  document.body.classList.add('viewer');lview={id,k,ck:await liveKey(k),me:null,route:null,fit:false,tr:[],you:null,rx:0};
  /* mapa claro de calles (pedido del usuario), sin cambiar la capa que eligió en la app */
  if(MB)try{Object.values(layers).forEach(l=>map.removeLayer(l));tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/512/{z}/{x}/{y}{r}?access_token='+MAPBOX_PK,{tileSize:512,zoomOffset:-1,maxZoom:20,keepBuffer:1,fb:OSM_URL,attribution:'© Mapbox © OpenStreetMap'}).addTo(map)}catch(e){}
  $('#lvCard').hidden=false;$('#lvInfo').innerHTML='<b>Conectando…</b>';setTimeout(()=>map.invalidateSize(),50);
  let c;try{c=await mqttClient()}catch(e){$('#lvInfo').innerHTML='<b>No se pudo conectar</b><small>Revisa tu conexión y vuelve a abrir el link.</small>';return}
  lview.c=c;c.on('connect',()=>{lview.ok=true;c.subscribe(lTopic(id)+'/+');lvSeen()});
  c.on('offline',()=>{if(!lview.me)$('#lvInfo').innerHTML='<b>Sin conexión con el servicio en vivo</b><small>Sigo intentando. Revisa tu Internet.</small>'});
  setTimeout(()=>{if(lview&&!lview.ok)$('#lvInfo').innerHTML='<b>No se pudo conectar con el servicio en vivo</b><small>Sigo intentando. Revisa tu Internet o vuelve a abrir el link en unos minutos.</small>'},15000);
  c.on('message',async(topic,payload,pk)=>{const part=topic.split('/').pop(),s=payload.toString(),v=lview;if(part==='v')return;
    if(part==='me'&&s==='fin'){v.end=true;lvRender();return}if(!s)return;
    /* hora local de la ubicación: la del teléfono que mira (si llegó en vivo) o la del ciclista sin pasar de «ahora», menos la edad
       de la lectura del GPS; así no aparece «hace -14 s» cuando los relojes de los dos teléfonos no coinciden (2026-12-22) */
    try{const o=await lDec(v.ck,s),now=Date.now();
      if(part==='route'){v.route=o;if(o.tr&&o.tr.length>v.tr.length)v.tr=o.tr.slice()}
      else if(o.pz){v.pz=true;v.pzN=o.n;v.u=o.u;v.ds=o.ds;v.end=false;v.rx=now}
      else{o.lt=(pk&&pk.retain?Math.min(now,o.t||now):now)-(o.fa||0)*1000;const q=v.tr[v.tr.length-1];if(o.rd!=null&&(!q||hav(q,[o.la,o.lo])>10))v.tr.push([o.la,o.lo]);
        v.me=o;v.u=o.u;v.ds=o.ds;v.pz=false;v.end=false;v.rx=now}
      lvRender()}catch(e){}});
  setInterval(lvRender,10000);setInterval(lvSeen,5*60e3);
  setTimeout(()=>{if(lview&&!lview.me&&!lview.end&&!lview.pz)$('#lvInfo').innerHTML='<b>Todavía no hay ubicación</b><small>Aparecerá cuando la persona tenga señal GPS.</small>'},12000)}
function lvSeen(){const v=lview;if(v&&v.c&&v.c.connected)lEnc(v.ck,{seen:Date.now()}).then(s=>v.c.publish(lTopic(v.id)+'/v',s,{retain:true,qos:0,properties:{messageExpiryInterval:LIVE_EXP}})).catch(()=>{})}
function lvRender(){
  const v=lview;if(!v)return;liveLayer.clearLayers();
  if(v.route&&v.route.r&&v.route.r.length>1)L.polyline(v.route.r,{color:'#2585E8',weight:4,opacity:.6,dashArray:'2 9',className:'lvpath',interactive:false}).addTo(liveLayer);
  if(v.tr.length>1){L.polyline(v.tr,{color:'#ffffff',weight:9,opacity:.9,className:'lvpath',interactive:false}).addTo(liveLayer);L.polyline(v.tr,{color:'#FF5A1F',weight:5,className:'lvpath',interactive:false}).addTo(liveLayer)}
  if(v.you)L.circleMarker(v.you,{radius:8,color:'#fff',weight:3,fillColor:'#2585E8',fillOpacity:1,className:'lvpath',interactive:false}).addTo(liveLayer);
  const m=v.me,now=Date.now();
  if(m){/* detenido conserva el último rumbo; sin rumbo conocido apunta al norte */
    L.marker([m.la,m.lo],{zIndexOffset:1000,interactive:false,keyboard:false,icon:L.divIcon({className:'lvmk',iconSize:[72,72],iconAnchor:[36,36],html:lvCyc(m.n||'Ciclista',m.h,{off:v.pz||v.end})})}).addTo(liveLayer);
    if(!v.fit){v.fit=true;v.route&&v.route.r?map.fitBounds(L.latLngBounds(v.route.r).extend([m.la,m.lo]),{padding:[40,40]}):map.setView([m.la,m.lo],15)}}
  else if(v.route&&v.route.r&&!v.fit){v.fit=true;map.fitBounds(L.latLngBounds(v.route.r),{padding:[40,40]})}
  const nm=(m&&m.n)||v.pzN||'',top=$('#lvTop');top.hidden=!nm;
  if(nm){top.className='lvtop'+(v.end||v.pz?' off':'');top.innerHTML=`<i></i><span>${esc(nm)} ${v.end?'dejó de compartir su ubicación':v.pz?'pausó su ubicación':'te comparte su ubicación'}</span>${!v.end&&v.u?`<small>hasta ${lvHm(v.u)}</small>`:!v.end&&v.ds?'<small>mientras dure su salida</small>':''}`}
  if(!m){if(v.end)$('#lvInfo').innerHTML='<b>Dejó de compartir: la salida terminó</b>';else if(v.pz)$('#lvInfo').innerHTML=`<b>${esc(v.pzN||'')} pausó su ubicación</b><small>Aparecerá aquí cuando la vuelva a compartir.</small>`;$('#lvCenter').hidden=$('#lvDir').hidden=$('#lvTrail').hidden=true;return}
  const old=now-m.lt>5*60e3,alive=now-v.rx<5*60e3,dist=v.you?hav(v.you,[m.la,m.lo]):null;
  const head=v.end?' · dejó de compartir (terminó)':v.pz?' · en pausa':old?(alive?' · sin moverse':' · sin señal'):' · en vivo';
  const sub=v.end?`Última posición ${ago(m.lt)}`:v.pz?`Pausó su ubicación · última posición ${ago(m.lt)}`:old?(alive?`Sin moverse · posición GPS ${ago(m.lt)}`:`Sin señal · última posición ${ago(m.lt)}`):`${m.mv?'En movimiento':'Detenido'} · actualizado ${ago(m.lt)}`;
  /* progreso de la ruta: solo si navega una ruta y comparte su recorrido (m.D); no llega al 100 % antes de terminarla */
  const pct=m.D>0?Math.max(0,Math.min(100,Math.floor(m.d/m.D*100))):null;
  $('#lvInfo').innerHTML=`<b>${esc(m.n)}${head}</b><small>${sub}${dist!=null?` · a ${fmtKm(dist)} de ti`:''}</small>
    ${pct!=null?`<div class="lvpr" role="progressbar" aria-label="Progreso de la ruta" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span><i style="width:${pct}%"></i></span><b>${pct} % de la ruta</b></div>`:''}
    <div class="lvg">${m.s!=null?`<span><i>Velocidad</i>${Math.round(m.s*3.6)} km/h</span>`:''}${m.rd!=null?`<span><i>Recorrido</i>${fmtKm(m.rd)}</span>`:''}${m.D?`<span><i>Faltan</i>${fmtKm(Math.max(0,m.D-m.d))}</span><span><i>Llega aprox.</i>${esc(m.eta||'–')}</span>`:''}${m.b!=null?`<span><i>Batería</i>${m.b} %</span>`:''}</div>${m.off?'<small class="lvw">Va fuera de la ruta planificada</small>':''}`;
  $('#lvCenter').hidden=$('#lvDir').hidden=false;$('#lvTrail').hidden=v.tr.length<2}
$('#lvCenter').onclick=()=>{if(lview&&lview.me)map.setView([lview.me.la,lview.me.lo],16)};
$('#lvDir').onclick=()=>{const m=lview&&lview.me;if(m)window.open(`https://www.google.com/maps/dir/?api=1&destination=${m.la},${m.lo}&travelmode=bicycling`,'_blank')};
$('#lvTrail').onclick=()=>{const v=lview;if(!v||v.tr.length<2)return;const b=L.latLngBounds(v.tr);if(v.me)b.extend([v.me.la,v.me.lo]);map.fitBounds(b,{padding:[50,50]})};
$('#lvBoth').onclick=()=>{const v=lview;if(!v)return;if(!('geolocation' in navigator))return toast('Este navegador no da tu ubicación');
  const go=p=>{v.you=[p.coords.latitude,p.coords.longitude];lvRender();if(!v.youFit&&v.me){v.youFit=true;map.fitBounds(L.latLngBounds([v.you,[v.me.la,v.me.lo]]),{padding:[60,60]})}};
  if(v.youW==null)try{v.youW=navigator.geolocation.watchPosition(go,()=>toast('No se pudo obtener tu ubicación: revisa el permiso'),{enableHighAccuracy:false,maximumAge:30000,timeout:20000})}catch(e){}
  else if(v.you&&v.me)map.fitBounds(L.latLngBounds([v.you,[v.me.la,v.me.lo]]),{padding:[60,60]})};
$('#lvApp').onclick=()=>{location.hash='';location.reload()};
$('#grpLeave').onclick=()=>leaveGroup(false);
$('#grpMore').onclick=()=>$('#grpInvite').click();
$('#grpInvite').onclick=()=>{if(track.length<2){toast('Primero arma la ruta en Planificar: el link del grupo la incluye');return}$('#bShare').click();setTimeout(()=>{const g=$('#shGroup');if(g&&!g.checked){g.checked=true;g.dispatchEvent(new Event('change'))}},50)};
renderGrp();
$('#grpGap').onchange=()=>{try{localStorage.setItem('salidas-bici-grupo-dist',$('#grpGap').value)}catch(e){}};
try{const v=localStorage.getItem('salidas-bici-grupo-dist');if(v)$('#grpGap').value=v}catch(e){}
setInterval(()=>{if(grp)renderGrp()},15000);

function extrasAfterPaint(){findDescCurves();renderCurvNote();planFood();routeWater();routeCols();routePOI()}

