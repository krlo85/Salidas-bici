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
    try{const o=await gDec(s),now=Date.now();g.members[p]={...o,rx:now,lt:pk&&pk.retain?Math.min(now,o.t||now):now};renderGrp();grpAlerts()}catch(e){}});
  grpWatchStart();
}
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
function renderGrp(){
  const card=$('#grpCard'),ss=$('#ssGrp'),gn=$('#grpNone');if(gn)gn.hidden=!!grp;if(ss)if(ss){const n=grp?Object.keys(grp.members).length+1:0;ss.textContent=grp?(n>1?'En grupo · '+n+' ciclistas':'En grupo · solo tú por ahora')+' · eres '+grp.name:'No estás en un grupo'}
  if(!grp){card.hidden=true;grpLayer.clearLayers();return}
  card.hidden=false;const now=Date.now();
  Object.keys(grp.members).forEach(p=>{if(now-grp.members[p].rx>30*60000)delete grp.members[p]});
  const ms=Object.values(grp.members);
  $('#grpStat').textContent=`${grp.status} · tú eres ${grp.name}`;
  $('#grpList').innerHTML=ms.length?ms.map(m=>{const r=relOf(m);return `<li><span class="gdot" style="background:${esc(m.c||'#888')}">${esc((m.n||'?').slice(0,1).toUpperCase())}</span><span><b>${esc(m.n||'Ciclista')}</b> · ${esc(r.txt)}<small>${m.s!=null?Math.round(m.s*3.6)+' km/h · ':''}${ago(m.lt||m.rx)}</small></span></li>`}).join(''):'<li class="none">Esperando a que se unan… Comparte la ruta con “Compartir ruta”.</li>';
  grpLayer.clearLayers();
  ms.forEach(m=>{if(m.la==null)return;L.marker([m.la,m.lo],{icon:L.divIcon({className:'',html:`<div class="gm" style="background:${esc(m.c||'#888')}">${esc((m.n||'?').slice(0,1).toUpperCase())}</div>`,iconSize:[30,30],iconAnchor:[15,15]}),zIndexOffset:900}).bindPopup(`<b>${esc(m.n||'Ciclista')}</b><br><small>${esc(relOf(m).txt)} · ${ago(m.lt||m.rx)}</small>`).addTo(grpLayer)});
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
/* ---- 2 · Sígueme en vivo (como Garmin LiveTrack o Strava Beacon): un link para que alguien vea dónde vas, sin instalar nada ---- */
const LIVEK='salidas-bici-envivo',LIVE_EXP=4*3600;let live=null,lview=null;
const lTopic=id=>`bicicleteam/v1/live/${id}`;
async function liveKey(k){return crypto.subtle.importKey('raw',unb64u(k),'AES-GCM',false,['encrypt','decrypt'])}
async function lEnc(ck,o){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},ck,new TextEncoder().encode(JSON.stringify(o)))),out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return b64u(out)}
async function lDec(ck,s){const b=unb64u(s),pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},ck,b.slice(12));return JSON.parse(new TextDecoder().decode(pt))}
async function mqttClient(){await loadScript('https://cdn.jsdelivr.net/npm/mqtt@5.17.0/dist/mqtt.min.js');return mqtt.connect(BROKER,{protocolVersion:5,clientId:'bct_'+rnd(8),clean:true,keepalive:120,reconnectPeriod:4000,connectTimeout:15000})}
const liveLink=()=>`${CAP?WEB_URL:location.origin+location.pathname}#live=${live.id}.${live.k}`;
async function liveStart(){
  if(live)return true;if(!window.crypto||!crypto.subtle){toast('Este navegador no permite compartir en vivo');return false}
  let s={};try{s=JSON.parse(localStorage.getItem(LIVEK)||'{}')}catch(e){}
  /* se reutiliza el mismo link de la salida anterior si es de hoy: así tu contacto no necesita uno nuevo */
  if(!s.id||Date.now()-(s.at||0)>12*3600e3)s={id:rnd(10),k:b64u(crypto.getRandomValues(new Uint8Array(16))),at:Date.now()};
  try{localStorage.setItem(LIVEK,JSON.stringify(s))}catch(e){}
  live={...s,ck:await liveKey(s.k),last:0,c:null};
  try{live.c=await mqttClient()}catch(e){live=null;toast('No se pudo conectar el servicio en vivo');return false}
  live.st='Conectando…';live.c.on('connect',()=>{if(!live)return;live.st='Conectado';liveRoute();liveSend(true);liveUi()});
  live.c.on('reconnect',()=>{if(live){live.st='Reconectando…';liveUi()}});live.c.on('offline',()=>{if(live){live.st='Sin conexión: reintentando';liveUi()}});liveUi();return true}
async function liveRoute(){if(!live||!live.c||!live.c.connected||track.length<2)return;
  const o={n:$('#fName').value.trim()||'Salida en bici',r:thinIdx(track.length,400).map(i=>[+track[i][0].toFixed(5),+track[i][1].toFixed(5)])};
  try{live.c.publish(lTopic(live.id)+'/route',await lEnc(live.ck,o),{retain:true,qos:0,properties:{messageExpiryInterval:LIVE_EXP}})}catch(e){}}
async function liveSend(force){
  if(!live||!live.c||!live.c.connected||!nav||!nav.last)return;const now=Date.now();if(!force&&now-live.last<15000)return;live.last=now;
  const P=nav.last.p,D=nav.cum&&nav.cum.length?nav.cum[nav.cum.length-1]:0,o={n:localStorage.getItem('salidas-bici-nombre')||'Ciclista',t:now,la:+P[0].toFixed(6),lo:+P[1].toFixed(6),s:Math.round((nav.spd||0)*10)/10,rd:Math.round(nav.rec?nav.rec.dist:0)};
  if(!nav.free&&D){o.d=Math.round(nav.d);o.D=Math.round(D);o.eta=etaTxt(nav.d,D);o.off=nav.off>=3?1:0}
  try{const b=navigator.getBattery&&await navigator.getBattery();if(b)o.b=Math.round(b.level*100)}catch(e){}
  try{live.c.publish(lTopic(live.id)+'/me',await lEnc(live.ck,o),{retain:true,qos:0,properties:{messageExpiryInterval:LIVE_EXP}});live.sentT=now;liveUi()}catch(e){}}
function liveSelf(){liveSend(false)}
function liveStop(silent){if(!live)return;const L_=live;live=null;
  try{L_.c.publish(lTopic(L_.id)+'/me','fin',{retain:true,qos:0,properties:{messageExpiryInterval:3600}});L_.c.publish(lTopic(L_.id)+'/route','',{retain:true,qos:0});setTimeout(()=>L_.c.end(true),600)}catch(e){}
  liveUi();if(!silent)toast('Dejaste de compartir tu ubicación')}
function liveUi(){const b=$('#nLive');if(b)b.innerHTML=live?'<svg class="ic" aria-hidden="true"><use href="#i-live"/></svg> En vivo: sí':'<svg class="ic" aria-hidden="true"><use href="#i-live"/></svg> Sígueme en vivo';const s=$('#lvStat');if(s)s.textContent=live?`${live.st||'Conectando…'}${live.sentT?' · última ubicación enviada '+ago(live.sentT):nav&&nav.last?'':' · esperando señal GPS'}. Compartes tu ubicación cada 15 s mientras navegas; el link sirve 4 horas después de tu último movimiento.`:'Crea un link para que alguien vea en un mapa dónde vas, a qué velocidad y a qué hora llegas. No necesita instalar nada.';
  $('#lvOn').hidden=!!live;$('#lvShare').hidden=$('#lvCopy').hidden=$('#lvOff').hidden=!live;$('#lvSos').hidden=!live||!telDigits()}
$('#nLive').onclick=()=>{$('#nMoreBox').hidden=true;liveUi();$('#mLive').hidden=false};
$('#lvOn').onclick=async()=>{if(await liveStart()){liveUi();toast('Listo: comparte el link con quien quieras')}};
$('#lvOff').onclick=()=>{liveStop(false);$('#mLive').hidden=true};
$('#lvClose').onclick=()=>$('#mLive').hidden=true;
$('#lvCopy').onclick=async()=>{try{await navigator.clipboard.writeText(liveLink());toast('Link copiado')}catch(e){toast('No se pudo copiar')}};
/* Enviar el link: abre el menú de compartir del teléfono para elegir a quién (antes iba siempre al contacto de emergencia, pedido del
   usuario 2026-12-22) y el texto ya no lleva código de ícono. «A mi contacto de emergencia» queda como botón aparte. */
const liveTx=()=>`Sígueme en vivo en mi salida en bici: ${liveLink()}`;
$('#lvShare').onclick=async()=>{const tx=liveTx();try{if(CAP&&NP.Share){await NP.Share.share({title:'Sígueme en vivo',text:tx});return}if(navigator.share){await navigator.share({title:'Sígueme en vivo',text:tx});return}}catch(e){if(e&&/cancel|abort/i.test(e.name+' '+e.message))return}
  window.open('https://wa.me/?text='+encodeURIComponent(tx),'_blank')};
$('#lvSos').onclick=()=>{const d=telDigits();if(!d)return toast('Configura tu contacto de emergencia en Ajustes → Seguridad');location.href=`https://wa.me/${d}?text=${encodeURIComponent(liveTx())}`};

/* vista de quien sigue: solo mira, no comparte su ubicación */
const liveLayer=L.layerGroup().addTo(map);
async function openLiveView(id,k){
  document.body.classList.add('viewer');lview={id,k,ck:await liveKey(k),me:null,route:null,fit:false};
  $('#lvCard').hidden=false;$('#lvInfo').innerHTML='<b>Conectando…</b>';setTimeout(()=>map.invalidateSize(),50);
  let c;try{c=await mqttClient()}catch(e){$('#lvInfo').innerHTML='<b>No se pudo conectar</b><small>Revisa tu conexión y vuelve a abrir el link.</small>';return}
  lview.c=c;c.on('connect',()=>{lview.ok=true;c.subscribe(lTopic(id)+'/+')});
  c.on('offline',()=>{if(!lview.me)$('#lvInfo').innerHTML='<b>Sin conexión con el servicio en vivo</b><small>Sigo intentando. Revisa tu Internet.</small>'});
  setTimeout(()=>{if(lview&&!lview.ok)$('#lvInfo').innerHTML='<b>No se pudo conectar con el servicio en vivo</b><small>Sigo intentando. Revisa tu Internet o vuelve a abrir el link en unos minutos.</small>'},15000);
  c.on('message',async(topic,payload,pk)=>{const part=topic.split('/').pop(),s=payload.toString();
    if(part==='me'&&s==='fin'){lview.end=true;lvRender();return}if(!s)return;
    /* hora local de la ubicación: la del teléfono que mira (si llegó en vivo) o la del ciclista sin pasar de «ahora»; así no aparece
       «hace -14 s» ni «sin señal» cuando los relojes de los dos teléfonos no coinciden (2026-12-22) */
    try{const o=await lDec(lview.ck,s);if(part==='route')lview.route=o;else{o.lt=pk&&pk.retain?Math.min(Date.now(),o.t||Date.now()):Date.now();lview.me=o;lview.end=false}lvRender()}catch(e){}});
  setInterval(lvRender,10000);
  setTimeout(()=>{if(lview&&!lview.me&&!lview.end)$('#lvInfo').innerHTML='<b>Todavía no hay ubicación</b><small>Aparecerá cuando el ciclista empiece a navegar.</small>'},12000)}
function lvRender(){
  const v=lview;if(!v)return;liveLayer.clearLayers();
  if(v.route){L.polyline(v.route.r,{color:'#0b0d10',weight:6,opacity:.5,className:'lvpath',interactive:false}).addTo(liveLayer);L.polyline(v.route.r,{color:'#ff6a00',weight:3,className:'lvpath',interactive:false}).addTo(liveLayer)}
  const m=v.me;
  if(m){L.marker([m.la,m.lo],{zIndexOffset:1000,icon:L.divIcon({className:'lvmk',iconSize:[34,34],iconAnchor:[17,17],html:'<div class="lvme"></div>'})}).addTo(liveLayer);
    if(!v.fit){v.fit=true;v.route?map.fitBounds(L.latLngBounds(v.route.r).extend([m.la,m.lo]),{padding:[40,40]}):map.setView([m.la,m.lo],14)}}
  else if(v.route&&!v.fit){v.fit=true;map.fitBounds(L.latLngBounds(v.route.r),{padding:[40,40]})}
  const old=m&&Date.now()-m.lt>5*60e3;
  $('#lvInfo').innerHTML=!m?(v.end?'<b>La salida terminó</b>':$('#lvInfo').innerHTML):
    `<b>${esc(m.n)}${v.end?' · terminó la salida':old?' · sin señal':' · en vivo'}</b><small>${v.route?esc(v.route.n)+' · ':''}actualizado ${ago(m.lt)}</small>
    <div class="lvg"><span><i>Velocidad</i>${Math.round((m.s||0)*3.6)} km/h</span><span><i>Recorrido</i>${fmtKm(m.rd||0)}</span>${m.D?`<span><i>Faltan</i>${fmtKm(Math.max(0,m.D-m.d))}</span><span><i>Llega aprox.</i>${esc(m.eta||'–')}</span>`:''}${m.b!=null?`<span><i>Batería</i>${m.b} %</span>`:''}</div>${m.off?'<small class="lvw">Va fuera de la ruta planificada</small>':''}`;
  $('#lvCenter').hidden=!m}
$('#lvCenter').onclick=()=>{if(lview&&lview.me)map.setView([lview.me.la,lview.me.lo],15)};
$('#lvApp').onclick=()=>{location.hash='';location.reload()};
$('#grpLeave').onclick=()=>leaveGroup(false);
$('#grpMore').onclick=()=>$('#grpInvite').click();
$('#grpInvite').onclick=()=>{if(track.length<2){toast('Primero arma la ruta en Planificar: el link del grupo la incluye');return}$('#bShare').click();setTimeout(()=>{const g=$('#shGroup');if(g&&!g.checked){g.checked=true;g.dispatchEvent(new Event('change'))}},50)};
renderGrp();
$('#grpGap').onchange=()=>{try{localStorage.setItem('salidas-bici-grupo-dist',$('#grpGap').value)}catch(e){}};
try{const v=localStorage.getItem('salidas-bici-grupo-dist');if(v)$('#grpGap').value=v}catch(e){}
setInterval(()=>{if(grp)renderGrp()},15000);

function extrasAfterPaint(){findDescCurves();renderCurvNote();planFood();routeWater();routeCols();routePOI()}

