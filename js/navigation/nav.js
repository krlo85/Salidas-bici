/* BiciCleteam · navegación y grabación GPS (motor único), ClimbPro, ruta circular, pantallas de datos
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- navegación ---------- */
const bearing=(a,b)=>{const r=Math.PI/180,y=Math.sin((b[1]-a[1])*r)*Math.cos(b[0]*r),x=Math.cos(a[0]*r)*Math.sin(b[0]*r)-Math.sin(a[0]*r)*Math.cos(b[0]*r)*Math.cos((b[1]-a[1])*r);return (Math.atan2(y,x)/r+360)%360};
const kmV=m=>m<1000?`${Math.max(50,Math.round(m/50)*50)} metros`:`${(m/1000).toFixed(1).replace('.',',')} kilómetros`;
const pcV=g=>g.toFixed(1).replace('.',',');
let ttsQ=Promise.resolve();
function ttsStop(){try{if(CAP){ttsQ=Promise.resolve();NP.TextToSpeech.stop().catch(()=>{})}else if('speechSynthesis' in window)speechSynthesis.cancel()}catch(e){}}
/* voz en español de Chile o latinoamericano si el teléfono la tiene; España queda al final */
const VLANGS=['es-CL','es-419','es-US','es-MX','es-AR','es-CO','es-ES','es'];let ttsLang=null;
const vRank=l=>{l=String(l||'').replace('_','-').toLowerCase();const i=VLANGS.findIndex(x=>l===x.toLowerCase());return i<0?(l.startsWith('es')?VLANGS.length-1:99):i};
async function capLang(){if(ttsLang)return ttsLang;try{const r=await NP.TextToSpeech.getSupportedLanguages();const L=(r&&r.languages)||[];ttsLang=L.slice().sort((a,b)=>vRank(a)-vRank(b)).find(l=>vRank(l)<99)||'es-ES'}catch(e){ttsLang='es-ES'}return ttsLang}
/* voz: fila propia para que no se atrase. Un aviso que esperó más de 8 s se descarta (ya no corresponde a donde vas) y los urgentes (giros, curvas, fuera de ruta) pasan adelante. */
let sayQ=[],sayBusy=false;
const sayUrgent=t=>/^(Gira|En \d|Mantente|Atención|Curva|Fuera|Vuelve|Toma la)/i.test(t);
function say(t){if(!nav||!nav.voice||!t)return;const it={t,at:Date.now(),u:sayUrgent(t)};
  if(it.u){sayQ=sayQ.filter(x=>x.u);const i=sayQ.findIndex(x=>!x.u);sayQ.unshift(it)}else sayQ.push(it);
  if(sayQ.length>4)sayQ=sayQ.slice(-4);sayPump()}
function sayPump(){if(sayBusy)return;const now=Date.now();sayQ=sayQ.filter(x=>now-x.at<8000);const it=sayQ.shift();if(!it)return;sayBusy=true;
  const done=()=>{sayBusy=false;setTimeout(sayPump,120)};
  if(CAP){capLang().then(lang=>NP.TextToSpeech.speak({text:it.t,lang,rate:1.0})).then(done,done);return}
  if(!('speechSynthesis' in window)){sayBusy=false;return}
  try{const u=new SpeechSynthesisUtterance(it.t);const v=speechSynthesis.getVoices().filter(v=>vRank(v.lang)<99).sort((a,b)=>vRank(a.lang)-vRank(b.lang))[0];u.lang=v?v.lang:'es-CL';if(v)u.voice=v;u.rate=1.05;
    let fin=false;const end=()=>{if(fin)return;fin=true;done()};u.onend=end;u.onerror=end;setTimeout(end,Math.max(4000,it.t.length*110));speechSynthesis.speak(u)}catch(e){sayBusy=false}}
/* en Android nativo Haptics solo vibra una vez: el patrón se arma con varias vibraciones */
const vib=p=>{try{if(CAP){const a=Array.isArray(p)?p:[p];let t=0;a.forEach((d,i)=>{if(i%2===0)setTimeout(()=>NP.Haptics.vibrate({duration:d}).catch(()=>{}),t);t+=d})}else navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
/* cada tipo de aviso tiene su vibración y su tono, para entenderlo sin mirar la pantalla */
const ALERTS={
  climb:{v:[600,150,600,150,600],n:[[440,.15],[554,.15],[659,.3]]},
  top:{v:[100,80,100,80,500],n:[[523,.12],[659,.12],[784,.12],[1047,.35]]},
  off:{v:[1000,200,1000],n:[[220,.5],[0,.1],[220,.5]]},
  turn:{v:[120,80,120],n:[[880,.09],[0,.07],[880,.09]]},
  curve:{v:[400,100,100,100,400],n:[[784,.12],[587,.12],[440,.3]]},
  food:{v:[200,100,200,100,200,100,200],n:[[660,.08],[0,.06],[660,.08],[0,.06],[660,.08],[0,.06],[660,.08]]},
  arrive:{v:[300,100,300,100,800],n:[[523,.2],[659,.2],[784,.5]]},
  group:{v:[250,120,250],n:[[587,.12],[0,.08],[494,.2]]}};
let actx=null;
function audioOn(){try{if(!actx){const A=window.AudioContext||window.webkitAudioContext;if(A)actx=new A()}if(actx&&actx.state==='suspended')actx.resume()}catch(e){}}
const tonesOn=()=>{try{return localStorage.getItem('salidas-bici-tonos')!=='0'}catch(e){return true}};
function tones(seq){if(!actx||!tonesOn())return;try{let t=actx.currentTime+.02;seq.forEach(([f,d])=>{if(f){const o=actx.createOscillator(),g=actx.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+d+.02)}t+=d})}catch(e){}}
function cue(kind){const a=ALERTS[kind]||ALERTS.group;tones(a.n);vib(a.v)}
/* navBus: eventos de navegación para Smart Copilot y módulos futuros (docs/SMART_COPILOT_AUDITORIA.md).
   Solo informa lo que la navegación YA decidió (mismos umbrales, textos y vistas); quien escucha no recalcula pendiente, subidas ni curvas
   y, si habla, usa say() (una sola cola de voz). on(tipo|'*',fn(datos,tipo)) devuelve la función para dejar de escuchar. Un error de un oyente no afecta la navegación. */
const navBus={L:{},on(t,f){(this.L[t]=this.L[t]||[]).push(f);return()=>{this.L[t]=(this.L[t]||[]).filter(x=>x!==f)}},
  emit(t,x){const fs=(this.L[t]||[]).concat(this.L['*']||[]);if(!fs.length)return;const ev={...x,d:nav.d,t:Date.now()};fs.forEach(f=>{try{f(ev,t)}catch(e){console.warn('navBus',t,e)}})}};
function alertNav(t,kind,info){navBus.emit(info&&info.ev||kind||'group',{text:t,kind:kind||'group',...info});say(t);cue(kind||'group');const n=$('#navTop');n.classList.remove('flash');void n.offsetWidth;n.classList.add('flash')}
async function wake(){try{if(!nav)return;if(CAP){await NP.KeepAwake.keepAwake();return}if('wakeLock' in navigator)nav.wake=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(nav&&document.visibilityState==='visible')wake()});
function project(P,all){
  const n=track.length,cl=Math.cos(P[0]*Math.PI/180),M=111320;let best={off:1e9,k:0,d:0};
  const lo=all?0:Math.max(0,nav.k-30),hi=all?n-1:Math.min(n-1,nav.k+400);
  for(let k=lo;k<hi;k++){const a=track[k],b=track[k+1],ax=(a[1]-P[1])*M*cl,ay=(a[0]-P[0])*M,dx=(b[1]-a[1])*M*cl,dy=(b[0]-a[0])*M,L2=dx*dx+dy*dy||1e-9;
    const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L2)),o=Math.hypot(ax+t*dx,ay+t*dy);
    if(o<best.off)best={off:o,k,d:nav.cum[k]+t*(nav.cum[k+1]-nav.cum[k])}}
  return best;
}
function pointAt(d){const c=nav.cum;let k=0;while(k<c.length-2&&c[k+1]<d)k++;const f=Math.min(1,Math.max(0,(d-c[k])/((c[k+1]-c[k])||1)));return [track[k][0]+(track[k+1][0]-track[k][0])*f,track[k][1]+(track[k+1][1]-track[k][1])*f]}
function navReset(){nav.free=nav.forceFree||track.length<2;nav.doneD=null;if(nav.doneL)nav.doneL.setLatLngs([]);
  if(nav.free){nav.cum=[0];nav.k=0;nav.d=0;nav.off=0;nav.flags=[];nav.arrived=false;nav.tflags={};nav.nextTurn=null;nav.colList=[];nav.brev=null;nav.cflags={};nav.wflags={};nav.wpD=[];nav.ghost=null;return}
  nav.cum=cum(track);nav.k=0;nav.all=true;nav.d=0;nav.off=0;nav.flags=climbs.map(()=>({}));nav.arrived=false;findTurns();nav.tflags={};nav.nextTurn=null;findDescCurves();nav.cflags={};nav.wflags={};if(nav.rerouting)nav.ghost=null;nav.wpD=wps.map(w=>project([w.lat,w.lng],true).d)}
function startNav(forceFree){
  /* hay una grabación interrumpida sin resolver: primero se decide qué hacer con ella (no se pisa) */
  if(recPend&&!recResume){recShow();return}
  const free=forceFree===true||track.length<2;
  nav={forceFree:free,voice:true,follow:true,sim:null,watch:null,wake:null,spd:null,last:null,hdg:0,page:1,rec:newRec(Date.now())};navReset();findGhost();if(grp)grpWatchStop();
  $('#nVoice').textContent='Voz: sí';$('#nSim').textContent='Simular';$('#nSim').hidden=free||!simOn();$('#nMoreBox').hidden=true;$('#nCop').hidden=true;$('#nMore').setAttribute('aria-expanded','false');
  document.body.classList.add('nav');document.body.classList.toggle('saver',saver);scrollTo(0,0);setTimeout(()=>map.invalidateSize(),60);
  locStop();if(locDot){locDot.remove();locAcc.remove();locDot=locAcc=null}try{photoG.clearLayers()}catch(e){}
  meM=L.marker(free?map.getCenter():[track[0][0],track[0][1]],{icon:L.divIcon({className:'meic',html:'<div class="me"><svg viewBox="0 0 30 30"><circle class="mec" cx="15" cy="15" r="12" fill="#1a73e8" stroke="#fff" stroke-width="3"/><circle class="med" cx="15" cy="15" r="4" fill="#fff"/><path class="mea" d="M15 6l6 13-6-3.5-6 3.5z" fill="#fff"/></svg></div>',iconSize:[30,30],iconAnchor:[15,15]}),interactive:false,zIndexOffset:1000}).addTo(map);
  nav.sigT=setInterval(meSig,3000);followUI();
  if(free)planLayers(false);
  nav.trail=L.polyline([],{color:'#1a73e8',weight:4,opacity:.85}).addTo(map);
  if(!free){map.setView([track[0][0],track[0][1]],16);setTimeout(()=>{if(nav&&!nav.last)followTo([track[0][0],track[0][1]],true)},120)}
  if(free){say('Grabando tu salida.');toast('Grabando: te sigo en el mapa y registro tu salida')}else say('Navegación iniciada.'+(climbs.length?` La ruta tiene ${climbs.length} ${climbs.length>1?'subidas':'subida'}.`:''));
  if(CAP){nav.bgwP=NP.BackgroundGeolocation.addWatcher({backgroundTitle:'BiciCleteam',backgroundMessage:'Navegando y grabando tu salida',requestPermissions:true,stale:false,distanceFilter:0},
    (loc,err)=>{if(err){if(err.code==='NOT_AUTHORIZED')toast('Sin permiso de ubicación: actívalo en Ajustes → Apps → BiciCleteam → Permisos');return}if(loc)onPos(loc.latitude,loc.longitude,loc.speed,loc.bearing,false,loc.altitude,loc.accuracy)}).catch(()=>toast('No se pudo iniciar el GPS'))}
  else if('geolocation' in navigator){try{nav.watch=navigator.geolocation.watchPosition(p=>onPos(p.coords.latitude,p.coords.longitude,p.coords.speed,p.coords.heading,false,p.coords.altitude,p.coords.accuracy),()=>{if(nav&&!nav.sim&&!nav.last)toast('Sin señal GPS: revisa que la ubicación esté activada')},{enableHighAccuracy:true,maximumAge:2000,timeout:20000})}catch(e){}}
  audioOn();dayMap(true);wake();updNav();batTip();mapProfUpd();drawClimbHL();if(ccCfg.auto)setTimeout(ccOpen,150);setTimeout(()=>{if(!nav)return;rotSetup(headUp());placeNorth();if(nav.last||!nav.free)followTo(nav.last?nav.last.p:[track[0][0],track[0][1]],true)},90);
}
/* de día, el mapa oscuro (invertido) se leía mal a pleno sol. Desde 2026-12-20 no hay mapa oscuro: esto queda solo por compatibilidad */
let mapBefore=null;
function dayMap(on){try{dayMap_(on)}catch(e){console.warn('dayMap',e)}}
function dayMap_(on){
  if(on){let day=false;try{if(localStorage.getItem('salidas-bici-dia')==='0')return}catch(e){}
    const c=track[0]||[map.getCenter().lat,map.getCenter().lng],s=sunTimes(new Date(),c[0],c[1]),n=new Date();day=!s||(n>=s.rise&&n<=s.set);
    if(day&&baseName==='Oscuro'){mapBefore=baseName;setBase('Calles',true)}}
  else if(mapBefore){setBase(mapBefore,true);mapBefore=null}}
function planLayers(on){[routeG,arrowG,climbHL,waterLayer,tripLayer].forEach(l=>on?l.addTo(map):l.remove());markers.forEach(m=>on?m.addTo(map):m.remove())}
/* aviso de batería: en Android, la primera vez que se graba (y desde Ajustes); abre los ajustes de la app con el plugin de GPS */
const BATK='salidas-bici-aviso-bateria';
function batTip(force){if(!CAP&&!force)return;try{if(!force&&localStorage.getItem(BATK)==='1')return;localStorage.setItem(BATK,'1')}catch(e){}$('#mBat').hidden=false}
$('#batOk').onclick=()=>{$('#mBat').hidden=true};$('#batTipB').onclick=()=>batTip(true);
$('#batOpen').onclick=()=>{$('#mBat').hidden=true;try{NP&&NP.BackgroundGeolocation&&NP.BackgroundGeolocation.openSettings()}catch(e){toast('Abre Ajustes → Apps → BiciCleteam')}};
function stopNav(){
  if(!nav)return;ccClose();if(nav.free)planLayers(true);if(nav.watch!=null)try{navigator.geolocation.clearWatch(nav.watch)}catch(e){}
  if(nav.sim)cancelAnimationFrame(nav.sim);if(nav.wkT)clearInterval(nav.wkT);if(nav.wk&&nav.rec)nav.rec.wk=nav.wk.name;try{nav.wake&&nav.wake.release()}catch(e){}if(CAP){NP.KeepAwake.allowSleep().catch(()=>{});if(nav.bgwP)nav.bgwP.then(id=>id&&NP.BackgroundGeolocation.removeWatcher({id})).catch(()=>{})}ttsStop();
  const rec=nav.rec,trail=nav.trail,wasFree=nav.free;if(live)liveStop(true);document.body.classList.remove('gcol','curvewarn');try{camClose()}catch(e){}
  if(rec){const tot=nav.cum&&nav.cum.length?nav.cum[nav.cum.length-1]:0;rec.planId=!wasFree&&editId&&!nav.sim&&(nav.arrived||(tot>0&&rec.dist>=0.8*tot&&nav.d>=0.9*tot))?editId:null}
  if(nav.sigT)clearInterval(nav.sigT);if(nav.accC)nav.accC.remove();if(nav.doneL)nav.doneL.remove();nav=null;dayMap(false);setTimeout(()=>{mapProfUpd();drawClimbHL()},100);if(meM){meM.remove();meM=null}if(trail)setTimeout(()=>{if(wasFree&&trail.getLatLngs().length>1)map.fitBounds(trail.getBounds(),{padding:[30,30]});trail.remove()},120);ghostM.remove();if(grp){grpWatchStart();renderGrp()}
  /* la grabación protegida se borra solo al guardar o descartar; un recorrido de menos de 200 m no se ofrece guardar (como antes) */
  if(rec&&rec.dist>=200){recFlush(rec);askSaveAct(rec)}else if(rec)recClear();
  if(rot.on)rotSetup(false);document.body.classList.remove('nav','saver','navopt');$('#lpick').hidden=true;needFit=curTab!=='plan';setTimeout(()=>{map.invalidateSize();if(track.length>1)map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]})},60);
}
/* ===== Módulo 4 · posición del ciclista y tramo completado (solo dibujo: no toca la grabación ni abre otro GPS) =====
   · precisión: círculo con el radio que informa el GPS (solo si es > 10 m, para no tapar el mapa);
   · rumbo: la flecha aparece con movimiento (> 1 m/s) o en la simulación; detenido se ve un punto;
   · señal (data-gps): ok, weak (última posición hace > 8 s o precisión > 50 m) o lost (> 20 s); se revisa cada 3 s;
   · el marcador se desliza entre posiciones reales (CSS), sin saltos, y nunca durante un zoom. */
function meUpd(P,acc,sim){if(!nav||!meM)return;nav.acc=acc!=null&&isFinite(acc)?+acc:null;
  if(!sim&&nav.acc!=null&&nav.acc>10){if(!nav.accC)nav.accC=L.circle(P,{radius:nav.acc,className:'meacc',interactive:false,weight:1}).addTo(map);else nav.accC.setLatLng(P).setRadius(nav.acc)}
  else if(nav.accC){nav.accC.remove();nav.accC=null}
  const el=meM.getElement();if(el){el.classList.toggle('mesm',!sim);el.classList.toggle('mehdg',!!sim||(nav.spd||0)>1)}meSig()}
function meSig(){const el=meM&&meM.getElement();if(!el||!nav)return;const age=nav.fixT?(Date.now()-nav.fixT)/1000:1e9;
  const st=nav.sim?'ok':!nav.fixT?'wait':age>20?'lost':age>8||(nav.acc!=null&&nav.acc>50)?'weak':'ok';if(el.dataset.gps!==st)el.dataset.gps=st}
/* tramo ya recorrido de la ruta planificada, en gris (lo pendiente sigue con el color de la ruta). Se redibuja cada 15 m, no en cada punto */
function navDoneUpd(){if(!nav||nav.free||!nav.cum||track.length<2)return;const d=Math.max(0,nav.d||0),C=nav.cum;if(nav.doneD!=null&&Math.abs(d-nav.doneD)<15)return;nav.doneD=d;
  let lo=0,hi=Math.min(C.length,track.length)-1;while(lo<hi){const m=(lo+hi+1)>>1;if(C[m]<=d)lo=m;else hi=m-1}
  const pts=track.slice(0,lo+1).map(p=>[p[0],p[1]]);if(lo+1<track.length&&C[lo+1]>C[lo]){const f=(d-C[lo])/(C[lo+1]-C[lo]),a=track[lo],b=track[lo+1];pts.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f])}
  if(!nav.doneL)nav.doneL=L.polyline([],{color:'#8b929c',weight:5,opacity:1,lineCap:'round',interactive:false,className:'navdone'}).addTo(map);
  nav.doneL.setLatLngs(pts.length>1?pts:[]);nav.doneL.bringToFront();if(nav.trail)nav.trail.bringToFront()}
function onPos(lat,lng,spd,hdg,sim,alt,acc){
  if(!nav||(nav.sim&&!sim))return;
  /* posición inválida del GPS (NaN, vacía o fuera de rango): se ignora para no guardar puntos nulos ni cortar la grabación */
  if(typeof lat!=='number'||typeof lng!=='number'||!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return;
  nav.alt=alt!=null&&isFinite(alt)?alt:null;
  const P=[lat,lng],now=sim&&nav.simT?nav.simT:Date.now();
  if(spd==null||isNaN(spd))spd=nav.last?hav(nav.last.p,P)/Math.max(.5,(now-nav.last.t)/1000):0;
  nav.spd=spd;nav.vb=(nav.vb||[]).concat(spd<30?[spd]:[]).slice(-3);nav.fixT=Date.now();
  if(hdg!=null&&!isNaN(hdg)&&spd>1)nav.hdg=hdg;else if(nav.last&&hav(nav.last.p,P)>3)nav.hdg=bearing(nav.last.p,P);
  nav.last={p:P,t:now};
  if(grp)grpSelf(P,spd);if(live)liveSelf();
  meM.setLatLng(P);const el=meM.getElement();if(el&&el.firstChild)el.firstChild.style.transform=`rotate(${nav.hdg}deg)`;rotTo(nav.hdg);meUpd(P,acc,sim);
  if(nav.follow&&!saver)followTo(P,sim);
  if(!sim)record(P,spd,now);
  if(nav.rerouting){updData();return}
  if(nav.free){nav.d=nav.rec.dist;nav.off=0;updNav();return}
  let pr=project(P,nav.all);if(!nav.all&&pr.off>80)pr=project(P,true);
  nav.k=pr.k;nav.dist=pr.off;nav.all=false;
  if(pr.off<=60){nav.off=0;nav.d=pr.d;navDoneUpd()}else{nav.off++;if(nav.off===3)alertNav('Estás fuera de la ruta','off',{ev:'offRoute',dist:nav.dist})}
  checkAlerts();checkTurns();updNav();
}
function checkAlerts(){
  const d=nav.d,D=nav.cum[nav.cum.length-1];
  /* comer ~25 min antes de una subida larga: los carbohidratos tardan 20–30 min en hacer efecto */
  if($('#preEat')&&$('#preEat').checked&&nav.rec)climbs.forEach((c,i)=>{const f=nav.flags[i];if(!f||f.pre||d>=c.s)return;const dur=secAt(c.e)-secAt(c.s);if(c.gain<150&&dur<600)return;
    const tl=secAt(c.s)-secAt(d);if(tl<=25*60&&tl>=5*60){f.pre=1;const r=nav.rec,eat=(+$('#fEat').value||0)*60,drk=(+$('#fDrink').value||0)*60;if(eat)r.eatNext=r.moving+eat;if(drk)r.drinkNext=r.moving+drk;
      alertNav(`En unos ${Math.round(tl/60)} minutos empieza ${vName(c)}: ${kmV(c.len)} al ${pcV(c.avg)} por ciento. Come algo ahora y toma agua para llegar con energía`,'food',{ev:'climbFuel',c,i,tl})}});
  climbs.forEach((c,i)=>{const f=nav.flags[i],to=c.s-d;
    if(d<c.s){
      if(!f.a&&to<=1000&&to>350){f.a=1;alertNav(`En 1 kilómetro empieza ${vName(c)}: ${kmV(c.len)} al ${pcV(c.avg)} por ciento`,'climb',{ev:'climbSoon',c,i,to})}
      else if(!f.b&&to<=300){f.a=f.b=1;alertNav(`En ${kmV(to)} empieza ${vName(c)}: ${kmV(c.len)} al ${pcV(c.avg)} por ciento, ${Math.round(c.gain)} metros de desnivel`,'climb',{ev:'climbSoon',c,i,to})}
    }else if(d<c.e){
      const left=c.e-d,lk=Math.ceil(left/1000);
      if(!f.st){f.st=f.a=f.b=1;f.lk=lk;f.t0=Date.now();const rc=climbRec(c);alertNav(`Comienza ${c.col?c.col.name:'la subida'}. ${kmV(left)} al ${pcV(c.avg)} por ciento hasta la cima${rc.best?'. Tu récord aquí: '+durV(rc.best):''}`,'climb',{ev:'climbStart',c,i,left,best:rc.best||null})}
      else if(cproOn()&&(()=>{const sg=c.segs||(c.segs=climbSegs(c)),k=Math.floor((d-c.s)/SEG);if(f.sk==null)f.sk=0;if(k>f.sk&&sg[k]&&left>300){f.sk=k;const g0=sg[k-1].g,g1=sg[k].g;if(Math.abs(g1-g0)>=2||g1>=8){navBus.emit('climbSeg',{c,i,g0,g1,left});say(`Próximos 500 metros al ${Math.round(g1)} por ciento`);return true}}return false})()){}
      else if(lk<f.lk&&left>400){f.lk=lk;navBus.emit('climbKm',{c,i,left,km:lk,g:gradeAvg(d,80)});say(`${lk===1?'Falta 1 kilómetro':'Faltan '+lk+' kilómetros'} para la cima. Pendiente ${Math.round(gradeAvg(d,80))} por ciento`)}
      else if(!f.h&&left<=400){f.h=1;f.lk=0;navBus.emit('climbLast',{c,i,left});say('Últimos 400 metros de subida')}
    }else if(f.st&&!f.top){f.top=1;const dur=f.t0?(Date.now()-f.t0)/1000:null,rc=climbRec(c);let rt='';
      if(dur&&!nav.sim){rt=rc.best==null?` Tiempo: ${durV(dur)}. Queda como tu primera marca.`:dur<rc.best?` ¡Nuevo récord! ${durV(dur)}, ${durV(rc.best-dur)} menos que antes.`:` Tiempo: ${durV(dur)}, a ${durV(dur-rc.best)} de tu récord.`}
      alertNav((c.col?`Coronaste ${c.col.name}. ¡Bien hecho!`:'Cima alcanzada. ¡Bien hecho!')+rt,'top',{ev:'climbTop',c,i,dur:dur&&!nav.sim?dur:null,best:rc.best??null})}
  });
  checkExtras();
  if(!nav.arrived&&d>=D-40){nav.arrived=true;alertNav('Llegaste a tu destino','arrive',{ev:'arrive'})}
}
/* ---- vista de subida (como ClimbPro de Garmin): la subida en tramos de 500 m coloreados por pendiente ---- */
const SEG=500;
const cproOn=()=>{try{return localStorage.getItem('salidas-bici-cpro')!=='0'}catch(e){return true}};
/* pendiente de cada tramo redondeada, para que el color calce con la cifra que se muestra */
function climbSegs(c,seg=SEG){const o=[];for(let a=c.s;a<c.e-1;a+=seg){const b=Math.min(c.e,a+seg);o.push({a,b,g:Math.round((eAtD(b)-eAtD(a))/Math.max(1,b-a)*100)})}return o}
function updClimbPro(d,cur,nx){
  const el=$('#cPro'),c=cur||(nx&&nx.s-d<=500?nx:null),show=!!c&&cproOn()&&nav.cproHide!==(c&&c.s)&&nav.off<3;
  el.hidden=!show;document.body.classList.toggle('cpro-on',show);if(!show)return;
  const segs=c.segs||(c.segs=climbSegs(c)),inC=d>=c.s,k=inC?Math.min(segs.length-1,Math.floor((d-c.s)/SEG)):-1,sg=segs[Math.max(0,k)],nxs=segs[k+1];
  $('#cpN').textContent=cName(c);$('#cpS').textContent=inC?`${fmtKm(c.len)} al ${nf(c.avg,1)} % · máx. ${Math.round(c.max)} %`:`Empieza en ${fmtKm(c.s-d)}`;
  const gE=$('#cpG');gE.textContent=Math.round(sg.g)+' %';gE.style.color=GC(sg.g);
  $('#cpNx').innerHTML=inC?(nxs?`Siguientes 500 m: <b style="color:${GC(nxs.g)}">${Math.round(nxs.g)} %</b>`:'Último tramo: ¡ya llegas a la cima!'):`Primer tramo: <b style="color:${GC(segs[0].g)}">${Math.round(segs[0].g)} %</b>`;
  const key=c.s+'|'+Math.round(d/10);if(key===nav.cproK)return;nav.cproK=key;
  const s=$('#cpSvg'),W=s.clientWidth||340,H=s.clientHeight||84,lo=eAtD(c.s)-5,hi=c.top+12,x=v=>(v-c.s)/(c.e-c.s)*W,y=v=>14+(H-30)*(1-(v-lo)/Math.max(1,hi-lo));
  let o='';segs.forEach(q=>{const n=8,pts=[];for(let i=0;i<=n;i++){const dd=q.a+(q.b-q.a)*i/n;pts.push(x(dd).toFixed(1)+','+y(eAtD(dd)).toFixed(1))}
    o+=`<path d="M${pts.join('L')}L${x(q.b).toFixed(1)},${H-14}L${x(q.a).toFixed(1)},${H-14}Z" fill="${GC(q.g)}" stroke="#0b0d10" stroke-width="1" shape-rendering="crispEdges"/>`;
    if(x(q.b)-x(q.a)>22)o+=`<text paint-order="stroke" stroke="#0b0d10" stroke-width="3" x="${((x(q.a)+x(q.b))/2).toFixed(1)}" y="${(y(eAtD((q.a+q.b)/2))-6).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">${Math.round(q.g)}</text>`});
  for(let km=1;km*1000<c.len;km++)o+=`<text x="${x(c.s+km*1000).toFixed(1)}" y="${H-2}" text-anchor="middle" font-size="11" fill="#dfe3e8">${km}</text>`;
  if(inC){const px=x(d);o+=`<line x1="${px}" x2="${px}" y1="0" y2="${H-14}" stroke="#fff" stroke-width="2"/><circle cx="${px}" cy="${y(eAtD(d))}" r="6" fill="#fff" stroke="#1a73e8" stroke-width="3"/>`}
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=o}
$('#cPro').onclick=()=>{if(!nav)return;const c=climbs.find(c=>nav.d>=c.s&&nav.d<c.e)||climbs.find(c=>c.s>nav.d);if(c){nav.cproHide=c.s;nav.cproK='';updNav()}};
$('#navTop').addEventListener('click',()=>{if(nav&&nav.cproHide!=null){nav.cproHide=null;nav.cproK='';updNav()}});
/* ---- ruta circular por distancia (como Komoot, Ride with GPS o Bikemap): elige km y hacia dónde, y arma la vuelta ---- */
const destPt=(p,brg,m)=>{const R=6371000,r=Math.PI/180,a=p[0]*r,b=p[1]*r,t=brg*r,d=m/R,la=Math.asin(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(t)),lo=b+Math.atan2(Math.sin(t)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(la));return [la/r,lo/r]};
function trimSpurs(){
  const n=track.length,c=tcum();if(n<3)return false;let moved=false;
  for(let k=1;k<wps.length-1;k++){
    let m=0,bd=1e18;for(let i=0;i<n;i++){const d=hav([wps[k].lat,wps[k].lng],track[i]);if(d<bd){bd=d;m=i}}
    let best=null;const a0=Math.max(0,m-400),b1=Math.min(n-1,m+400);
    for(let a=m;a>=a0;a--){if(c[m]-c[a]>4000)break;for(let b=b1;b>=m;b--){if(c[b]-c[a]<200)break;if(hav(track[a],track[b])<25){if(!best||c[b]-c[a]>best.L)best={a,L:c[b]-c[a]};break}}}
    if(best){wps[k]={lat:track[best.a][0],lng:track[best.a][1],name:''};moved=true}}
  return moved}
/* vuelta por distancia o por tiempo (como el planificador Fogline): circuito o ida y vuelta; el tiempo se mide con el mismo cálculo de la ruta (planHours) */
let loopBusy=false,lgBy='km',lgShape='loop';
const lgSeg=(id,k,set)=>document.querySelectorAll('#'+id+' button').forEach(b=>b.onclick=()=>{set(b.dataset[k]);document.querySelectorAll('#'+id+' button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));lgUi()});
function lgUi(){$('#lgKmBox').hidden=lgBy!=='km';$('#lgTBox').hidden=lgBy==='km';
  $('#lgNote').textContent=(lgBy==='km'?'':'El tiempo es en movimiento, según la pendiente y tu velocidad en plano (o tu ritmo aprendido). ')+(lgShape==='ob'?'Va hacia el lado elegido y vuelve por el mismo camino. ':'')+'Parte desde el inicio que marcaste, o desde tu ubicación si no hay ninguno. Con “Cualquier lado”, cada toque propone otra vuelta.'}
lgSeg('lgBy','by',v=>lgBy=v);lgSeg('lgShape','sh',v=>lgShape=v);
async function makeLoop(){
  if(loopBusy)return;const byT=lgBy==='t',ob=lgShape==='ob',km=+$('#lgKm').value,mins=+$('#lgT').value;
  if(!byT&&!(km>=5&&km<=300))return toast('Elige entre 5 y 300 km');if(byT&&!(mins>=20&&mins<=720))return toast('Elige un tiempo entre 30 min y 8 h');
  loopBusy=true;const b=$('#lgGo');b.disabled=true;b.textContent='Armando la vuelta…';
  try{
    let st=wps[0]?[wps[0].lat,wps[0].lng]:null,stName=wps[0]?wps[0].name:'';
    if(!st){st=await new Promise(ok=>{try{navigator.geolocation.getCurrentPosition(p=>ok([p.coords.latitude,p.coords.longitude]),()=>ok(null),{timeout:8000,enableHighAccuracy:true,maximumAge:60000})}catch(e){ok(null)}});stName=st?'Mi ubicación':''}
    if(!st){const c=map.getCenter();st=[c.lat,c.lng];stName='Centro del mapa'}
    /* meta en metros o en segundos; por tiempo, la primera distancia sale de la velocidad en plano (las subidas la corrigen en la vuelta siguiente) */
    const dv=$('#lgDir').value,th=dv==='r'?Math.random()*360:+dv,target=byT?mins*60:km*1000,flat=Math.max(5,+$('#fSpd').value||SPORTS[sport].v)/3.6,D0=byT?target*flat*.9:target;
    let rad=ob?D0/2/1.25:D0/1.25/(2*Math.PI),best=null;
    detachEdit();
    for(let it=0;it<5;it++){
      let pts;
      if(ob)pts=[destPt(st,th,rad)];/* ida y vuelta: un punto de retorno hacia el lado elegido */
      else{/* 4 puntos en un círculo que pasa por el inicio; se ajusta el radio hasta acercarse a lo pedido */
        const C=destPt(st,th,rad),back=(th+180)%360,jit=dv==='r'?0:8;pts=[90,180,270].map((a,i)=>destPt(C,(back+a+(i-1)*jit)%360,rad))}
      hist.push(wps.slice());if(hist.length>60)hist.shift();
      wps=[{lat:st[0],lng:st[1],name:stName},...pts.map(p=>({lat:p[0],lng:p[1],name:''})),{lat:st[0],lng:st[1],name:stName}];imported=false;drawMarkers();
      /* si un punto cae en un cerro o callejón, la ruta entra y sale por el mismo camino: se mueve a la base de ese desvío (no en ida y vuelta) */
      await recompute();if(!ob&&trimSpurs()){drawMarkers();await recompute()}const S=stats();if(!S.D)break;const got=byT?planHours(S)*3600:S.D;
      if(!best||Math.abs(got-target)<Math.abs(best.got-target))best={got,w:wps.slice(),it};best.last=it;
      if(Math.abs(got-target)/target<=(byT?.08:.1))break;rad*=Math.min(1.8,Math.max(.55,target/got))}
    if(best&&best.it!==best.last){wps=best.w;drawMarkers();await recompute()}

    wps.slice(1,-1).forEach(nameWp);
    const S=stats();if(S.D){map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]});toast(`${ob?'Ida y vuelta':'Vuelta'} de ${fmtKm(S.D)} · ${fmtH(planHours(S))} · ${Math.round(S.up)} m de subida. ¿Otra opción? Toca de nuevo “Crear vuelta”`)}
  }catch(e){toast('No se pudo armar la vuelta')}
  finally{loopBusy=false;b.disabled=false;b.textContent='⟳ Crear vuelta'}}
$('#lgGo').onclick=makeLoop;
function etaTxt(d,D){const t=new Date(Date.now()+(secAt(D)-secAt(d))*1000);return pad(t.getHours())+':'+pad(t.getMinutes())}
function drawMini(c,d){
  const s=$('#nMini');if(!c){s.style.display='none';return}s.style.display='';
  const W=s.clientWidth||300,H=64,a=Math.max(0,c.s-150),b=c.e+100,pts=samples.filter(p=>p.d>=a&&p.d<=b);if(pts.length<2){s.style.display='none';return}
  let lo=Math.min(...pts.map(p=>p.e)),hi=Math.max(...pts.map(p=>p.e));if(hi-lo<20)hi=lo+20;
  const x=v=>(v-a)/(b-a)*W,y=v=>6+(H-10)*(1-(v-lo)/(hi-lo));
  let o='',run=null;const flush=()=>{if(run&&run.p.length>1){const p=run.p;o+=`<path d="M${p.map(q=>x(q.d).toFixed(1)+','+y(q.e).toFixed(1)).join('L')}L${x(p[p.length-1].d).toFixed(1)},${H}L${x(p[0].d).toFixed(1)},${H}Z" fill="${run.c}"/>`}};
  for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i],c=GC(gradeAt((p.d+q.d)/2));if(!run||run.c!==c){flush();run={c,p:[p]}}run.p.push(q)}flush();
  if(d>=a&&d<=b)o+=`<line x1="${x(d)}" x2="${x(d)}" y1="0" y2="${H}" stroke="#fff" stroke-width="2"/><circle cx="${x(d)}" cy="${y(eAtD(d))}" r="5" fill="#fff" stroke="#1a73e8" stroke-width="2"/>`;
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=o;
}
function freeGrade(){const P=nav.rec.pts;if(P.length<3||P[P.length-1][2]==null)return null;let d=0;
  for(let i=P.length-1;i>0;i--){d+=hav(P[i-1],P[i]);if(d>=150){return P[i-1][2]==null?null:(P[P.length-1][2]-P[i-1][2])/d*100}}return null}
function updNav(){
  if(!nav)return;
  if(nav.free){const r=nav.rec,g=freeGrade();
    nav.g=g;
    $('#navTop').classList.remove('climb','off');$('#nBack').hidden=true;
    $('#nL1').textContent='Grabando · sin ruta';$('#nL2').textContent=`${fmtKm(r.dist)} · ${clockDur(r.moving)}`;
    $('#nL3').textContent=`${nav.alt!=null?'Altura '+Math.round(nav.alt)+' m · ':''}subida ${Math.round(r.up)} m · 🏠 te lleva de vuelta`;
    if(nav.miniK!=='free'){nav.miniK='free';drawMini(null,0)}
    $('#cPro').hidden=true;document.body.classList.remove('cpro-on');
    updData();
    
    return}
  const D=nav.cum[nav.cum.length-1],d=nav.d,hasE=samples.length>1&&samples.every(p=>p.e!=null),g=hasE?gradeAvg(d,60):null;
  nav.g=g;
  const top=$('#navTop'),cur=climbs.find(c=>d>=c.s&&d<c.e),nx=climbs.find(c=>c.s>d);
  let l1,l2,l3,mc=null;top.classList.remove('climb','off');
  $('#nBack').hidden=!(nav.off>=3&&!imported);
  if(nav.off>=3){top.classList.add('off');l1='Fuera de la ruta';l2=`A ${fmtKm(nav.dist)} de la ruta`;l3=imported?'Vuelve a la línea de la ruta.':'Vuelve a la línea de la ruta o toca “Volver a la ruta”.'}
  else if(cur){top.classList.add('climb');mc=cur;l1=`${cName(cur)} · en curso`;l2=`Faltan ${fmtKm(cur.e-d)} · ${Math.max(0,Math.round(cur.top-eAtD(d)))} m ↑`;l3=`Ahora ${g==null?'–':Math.round(g)} % · promedio ${nf(cur.avg,1)} % · máx. ${Math.round(cur.max)} %`}
  else if(nx){mc=nx;l1=nx.s-d<=1000?`¡${cName(nx)} cerca!`:`Próxima: ${cName(nx)}`;l2=`Empieza en ${fmtKm(nx.s-d)}`;l3=`${fmtKm(nx.len)} al ${nf(nx.avg,1)} % · +${Math.round(nx.gain)} m · máx. ${Math.round(nx.max)} %`}
  else{l1=!hasE?'Navegando':climbs.length?'No quedan subidas':'Ruta sin subidas importantes';l2=nav.arrived?'¡Llegaste!':`Faltan ${fmtKm(Math.max(0,D-d))}`;l3=`Llegada aprox. ${etaTxt(d,D)}`}
  updData();
  $('#nL1').textContent=l1;$('#nL2').textContent=l2;$('#nL3').textContent=l3;
  /* el mini perfil solo aparece en la subida o 3 km antes; lejos de ella ocupa espacio sin aportar */
  const mm=mc&&(mc===cur||mc.s-d<=3000)?mc:null;
  const mk=(mm?mm.s:'-')+'|'+Math.round(d/15);if(mk!==nav.miniK){nav.miniK=mk;drawMini(mm,d)}
  updClimbPro(d,cur,nx);placeNorth();
  navBus.emit('tick',{g,cur,nx,off:nav.off,left:Math.max(0,D-d),spd:nav.spd});
  
}
function toggleSim(){
  if(!nav)return;
  if(nav.free)return toast('La simulación necesita una ruta planificada');
  if(nav.sim){cancelAnimationFrame(nav.sim);nav.sim=null;$('#nSim').textContent='Simular';return}
  let d=nav.last&&nav.off<60&&nav.d<nav.cum[nav.cum.length-1]-200?nav.d:0,last=performance.now(),acc=1;nav.d=d;nav.arrived=false;const v=SPORTS[sport].v/3.6,mult=10;nav.all=true;nav.simT=Date.now();
  $('#nSim').textContent='Parar simulación';toast('Simulación a 10× la velocidad');
  const step=ts=>{
    if(!nav||!nav.sim)return;ts=performance.now();
    const dt=Math.min(.1,Math.max(0,(ts-last)/1000));last=ts;
    const D=nav.cum[nav.cum.length-1];nav.simT+=dt*1000*mult;d=Math.min(D,d+v*mult*dt);
    const p=pointAt(d);acc+=dt;
    if(acc>=.25){acc=0;try{onPos(p[0],p[1],v,null,true)}catch(e){console.warn('sim',e)}}
    else if(meM){meM.setLatLng(p);const el=meM.getElement(),h=bearing(pointAt(Math.max(0,d-8)),p);if(el&&el.firstChild&&d>8)el.firstChild.style.transform=`rotate(${h}deg)`;if(nav.follow&&!saver)followTo(p,true)}
    if(!nav)return;
    if(d>=D){nav.sim=null;$('#nSim').textContent='Simular';toast('Fin de la simulación');return}
    nav.sim=requestAnimationFrame(step);
  };
  nav.sim=requestAnimationFrame(step);
}
function backToRoute(){
  if(!nav||imported||!nav.last)return;
  const rest=wps.filter((w,i)=>nav.wpD[i]>nav.d+50);if(!rest.length&&wps.length)rest.push(wps[wps.length-1]);
  nav.rerouting=true;setWps([{lat:nav.last.p[0],lng:nav.last.p[1],name:'Mi posición'},...rest]);toast('Recalculando la ruta…');
}
map.on('dragstart',()=>{if(nav){nav.follow=false;followUI()}});
/* Módulo 4: el botón Centrar se destaca cuando el seguimiento está apagado (exploras el mapa); tocarlo lo vuelve a activar */
function followUI(){const b=$('#nCenter');if(!b)return;const off=!!(nav&&!nav.follow);b.classList.toggle('pri',off);b.setAttribute('aria-pressed',String(!off));b.setAttribute('aria-label',off?'Seguimiento apagado: toca para volver a seguir tu posición':'Siguiendo tu posición')}
/* zoom con botones (además de los gestos) y sin deslizamientos del marcador durante un zoom sin animación */
$('#zIn').onclick=()=>map.zoomIn();$('#zOut').onclick=()=>map.zoomOut();
map.on('zoomstart',()=>map.getContainer().classList.add('mzoom'));map.on('zoomanim',()=>map.getContainer().classList.remove('mzoom'));map.on('zoomend',()=>setTimeout(()=>map.getContainer().classList.remove('mzoom'),0));
$('#bNav').onclick=()=>track.length<2?openGo():startNav(false);$('#bFree').onclick=()=>startNav(true);
/* botón que actúa solo si lo mantienes presionado (evita terminar la navegación por un toque accidental) */
function holdBtn(b,fn,msg,ms=1200){let t=null;b.classList.add('hold');
  const end=()=>{clearTimeout(t);t=null;b.classList.remove('holding')};
  b.addEventListener('pointerdown',e=>{if(e.button>0)return;b.classList.add('holding');t=setTimeout(()=>{end();vib(60);fn()},ms)});
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>{if(t){end();toast(msg)}}));
  b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('click',e=>{if(e.detail===0)fn()})}
$('#rsGo').onclick=()=>$('#tab-plan .subnav button[data-go=secRes]').click();$('#rsSave').onclick=()=>$('#bSave').click();
function openGo(){
  const has=track.length>1,S=stats(),R=load().filter(r=>r.track&&r.track.length>1&&!r.done).sort((a,b)=>((a.date||'9')+a.time).localeCompare((b.date||'9')+b.time))
    .concat(load().filter(r=>r.track&&r.track.length>1&&r.done).sort((a,b)=>(b.date||'').localeCompare(a.date||'')));
  if(!has&&!R.length){startNav(true);return}
  $('#goRoute').hidden=!has;if(has)$('#goRouteTx').textContent=`${$('#fName').value.trim()||'Ruta actual'} · ${fmtKm(S.D)} · ↑${Math.round(S.up)} m`;
  $('#goSavedBox').hidden=!R.length;
  $('#goSaved').innerHTML=R.slice(0,30).map(r=>`<li><button data-id="${esc(r.id)}"><span class="cn" style="background:${r.done?'#5b6372':'var(--pri-bg)'}">${r.done?ic('check'):ic('play')}</span><span><b>${esc(r.name)}</b><small>${r.date?esc(r.date.split('-').reverse().join('/'))+' · ':''}${nf(r.act?r.act.dist/1000:+r.km||0,1)} km · ↑${Math.round(r.act?r.act.up:+r.up||0)} m${r.done?' · hecha':''}</small></span></button></li>`).join('');
  $('#mGo').hidden=false;
}
$('#goSaved').addEventListener('click',e=>{const b=e.target.closest('button[data-id]');if(!b)return;$('#mGo').hidden=true;openRide(b.dataset.id);setTimeout(()=>startNav(false),150)});
$('#goRoute').onclick=()=>{$('#mGo').hidden=true;startNav(false)};$('#goFree').onclick=()=>{$('#mGo').hidden=true;startNav(true)};$('#goClose').onclick=()=>$('#mGo').hidden=true;holdBtn($('#nStop'),stopNav,'Mantén presionado Terminar para cerrar la navegación');$('#nSim').onclick=toggleSim;$('#nBack').onclick=backToRoute;
/* «Simular» en Navegar → Más: activado de fábrica desde 2026-12-20 (pedido del usuario: tocar Navegar y poder simular); solo con ruta planificada */
const simOn=()=>{try{return localStorage.getItem('salidas-bici-simular')!=='0'}catch(e){return true}};
$('#simOn').checked=simOn();$('#cproOn').checked=cproOn();$('#cproOn').onchange=e=>{try{localStorage.setItem('salidas-bici-cpro',e.target.checked?'1':'0')}catch(x){}};$('#toneOn').checked=tonesOn();$('#toneOn').onchange=e=>{try{localStorage.setItem('salidas-bici-tonos',e.target.checked?'1':'0')}catch(x){}};
$('#toneTest').onclick=()=>{audioOn();const k=['climb','turn','off','food'],L={climb:'Subida',turn:'Giro',off:'Fuera de ruta',food:'Comer'};k.forEach((x,i)=>setTimeout(()=>{cue(x);toast(L[x])},i*2200))};try{$('#dayOn').checked=localStorage.getItem('salidas-bici-dia')!=='0'}catch(e){}$('#dayOn').onchange=e=>{try{localStorage.setItem('salidas-bici-dia',e.target.checked?'1':'0')}catch(x){}};$('#simOn').onchange=e=>{try{localStorage.setItem('salidas-bici-simular',e.target.checked?'1':'0')}catch(x){}};
$('#nMore').onclick=()=>{const b=$('#nMoreBox'),o=b.hidden;b.hidden=!o;$('#nMore').setAttribute('aria-expanded',String(o))};
$('#nMoreBox').addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(()=>{$('#nMoreBox').hidden=true;$('#nMore').setAttribute('aria-expanded','false')},400)});
$('#nCenter').onclick=()=>{if(!nav)return;nav.follow=true;followUI();if(nav.last){map.setZoom(16,{animate:false});followTo(nav.last.p,true)}};
$('#nVoice').onclick=e=>{if(!nav)return;nav.voice=!nav.voice;e.currentTarget.textContent=nav.voice?'Voz: sí':'Voz: no';if(!nav.voice)ttsStop()};

/* ---------- funciones tipo Garmin ---------- */
let turns=[];
const fmtDur=s=>{s=Math.max(0,Math.round(s));return s<3600?Math.floor(s/60)+' min':Math.floor(s/3600)+' h '+pad(Math.floor(s%3600/60))+' min'};
const clockDur=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/3600)+':'+pad(Math.floor(s%3600/60))};
function turnTxt(a){const r=a>0,s=Math.abs(a),side=r?'derecha':'izquierda';
  if(s>=150)return {txt:'Vuelta en U',ar:'⤾'};if(s>=110)return {txt:`Gira cerrado a la ${side}`,ar:r?'↪':'↩'};if(s>=60)return {txt:`Gira a la ${side}`,ar:r?'↱':'↰'};return {txt:`Mantente a la ${side}`,ar:r?'↗':'↖'}}
function findTurns(){
  turns=[];const n=track.length;if(n<3)return;const c=cum(track),D=c[n-1];
  const pA=d=>{d=Math.max(0,Math.min(D,d));let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(c[m]<=d)lo=m;else hi=m}const f=(d-c[lo])/((c[hi]-c[lo])||1);return [track[lo][0]+(track[hi][0]-track[lo][0])*f,track[lo][1]+(track[hi][1]-track[lo][1])*f]};
  const dB=(a,b)=>((b-a+540)%360)-180,raw=segRaw.length===n-1,cand=[];
  for(let k=1;k<n-1;k++){const d=c[k];if(d<30||d>D-30||c[k]-c[k-1]<0.5)continue;
    const del=dB(bearing(pA(d-25),track[k]),bearing(track[k],pA(d+25)));if(Math.abs(del)<35)continue;
    cand.push({d,chg:raw&&segRaw[k-1]!==segRaw[k]})}
  let i=0;while(i<cand.length){let j=i;while(j+1<cand.length&&cand[j+1].d-cand[j].d<=30)j++;
    const s=cand[i].d,e=cand[j].d,net=dB(bearing(pA(s-30),pA(s)),bearing(pA(e),pA(e+30))),chg=cand.slice(i,j+1).some(x=>x.chg);
    if(Math.abs(net)>=35&&(raw?(chg||Math.abs(net)>=100):Math.abs(net)>=60))turns.push({d:(s+e)/2,...turnTxt(net)});
    i=j+1}
}
function checkTurns(){
  if(nav.off>=3){nav.nextTurn=null;return}
  const t=turns.find(t=>t.d>nav.d-5);nav.nextTurn=t;if(!t)return;
  const to=t.d-nav.d,f=nav.tflags[t.d]||(nav.tflags[t.d]={});
  if(!f.a&&to<=160&&to>50){f.a=1;say(`En ${Math.round(to/10)*10} metros, ${t.txt.toLowerCase()}`)}
  else if(!f.b&&to<=35){f.a=f.b=1;say(t.txt);cue('turn')}
}
function newRec(now){return {pts:[],dist:0,moving:0,up:0,max:0,eRef:null,startT:now,endT:now,lastT:now,lastP:null,lap:0,lapT:0,eatNext:(+$('#fEat').value||0)*60,drinkNext:(+$('#fDrink').value||0)*60,paused:false}}
function record(P,spd,now){
  const r=nav.rec,dt=(now-r.lastT)/1000;r.lastT=now;r.endT=now;
  /* pausa manual (ciclocomputador): no suma movimiento, distancia, desnivel ni puntos; al reanudar no se une el tramo recorrido en pausa */
  if(r.hold){r.paused=true;r.lastP=null;r.eRef=null;return}
  const moving=spd>=0.8;r.paused=!moving;
  if(moving&&dt>0&&dt<=15)r.moving+=dt;
  if(spd<30&&spd>r.max)r.max=spd;
  {const hr=sv('hr'),cd=sv('cad'),pw=sv('pw');if(hr){r.hrS=(r.hrS||0)+hr;r.hrN=(r.hrN||0)+1;r.hrM=Math.max(r.hrM||0,hr)}if(moving&&cd){r.cdS=(r.cdS||0)+cd;r.cdN=(r.cdN||0)+1;r.cdM=Math.max(r.cdM||0,cd)}if(moving&&pw!=null){r.pwS=(r.pwS||0)+pw;r.pwN=(r.pwN||0)+1;r.pwM=Math.max(r.pwM||0,pw)}}
  /* tramo sin puntos (> 15 s: pantalla apagada, app en segundo plano, sin señal): cuenta distancia Y tiempo en movimiento si su velocidad
     media es de ciclismo (3,6–108 km/h) y duró hasta 15 min, como en las importaciones; si no, no cuenta ninguno de los dos.
     Antes se sumaba la distancia pero no el tiempo, y la velocidad media salía imposible (3,3 km en 1 min 35 s = 126,7 km/h) */
  if(r.lastP){const step=hav(r.lastP,P);if(step<5)return;
    if(dt>15){const v=step/dt;if(v>=1&&v<=30&&dt<=900){r.dist+=step;r.moving+=dt;r.gaps=(r.gaps||0)+1}else r.gapsOut=(r.gapsOut||0)+1}
    else if(moving&&step<Math.max(250,dt*30))r.dist+=step}
  r.lastP=P;
  const hasE=samples.length>1&&samples.every(p=>p.e!=null),e=nav.free?nav.alt:(hasE&&nav.off===0&&!nav.rerouting?eAtD(nav.d):null),th=nav.free?6:GAIN_TH;
  if(e!=null){if(r.eRef==null)r.eRef=e;else if(e-r.eRef>=th){r.up+=e-r.eRef;r.eRef=e}else if(r.eRef-e>=th){r.dn=(r.dn||0)+r.eRef-e;r.eRef=e}}
  if(nav.trail)nav.trail.addLatLng(P);
  r.pts.push([+P[0].toFixed(6),+P[1].toFixed(6),e==null?null:Math.round(e*10)/10,Math.round(now/1000),sv('hr'),sv('cad'),sv('pw')]);
  recTick();
  const lap=Math.floor(r.dist/5000);
  if(lap>r.lap){r.lap=lap;const lt=r.moving-r.lapT;r.lapT=r.moving;if(lt>0)say(`Kilómetro ${lap*5}. Últimos 5 kilómetros en ${Math.round(lt/60)} minutos, promedio ${Math.round(5000/lt*3.6)} kilómetros por hora`+ghostTxt())}
  const eat=(+$('#fEat').value||0)*60;
  const drk=(+$('#fDrink').value||0)*60,eatNow=eat&&r.moving>=r.eatNext,drinkNow=drk&&r.moving>=(r.drinkNext||drk);
  if(eatNow){r.eatNext=r.moving+eat;if(drk)r.drinkNext=r.moving+drk;alertNav('Hora de comer algo y tomar agua','food')}
  else if(drinkNow){r.drinkNext=r.moving+drk;alertNav('Toma unos sorbos de agua','food')}
}
let pendingAct=null;
function askSaveAct(r){
  pendingAct=r;
  $('#mActTxt').textContent=`${nf(r.dist/1000,2)} km · ${fmtDur(r.moving)} en movimiento · ${r.moving>0?nf(r.dist/r.moving*3.6,1):'0'} km/h promedio · ↑${Math.round(r.up)} m`;
  $('#mAct').hidden=false;
}
$('#mDiscard').onclick=()=>{pendingAct=null;$('#mAct').hidden=true;recClear();toast('Actividad descartada')};
$('#mGpx').onclick=()=>{const a=pendingAct;if(a)shareGpx(($('#fName').value.trim()||'Salida')+' '+ymd(new Date(a.startT)),a.pts,true)};
$('#mSave').onclick=async()=>{
  const a=pendingAct;if(!a)return;
  const all=load(),pts=a.pts.length>2500?thinIdx(a.pts.length,2500).map(i=>a.pts[i]):a.pts;
  const act={dist:Math.round(a.dist),moving:Math.round(a.moving),elapsed:Math.round((a.endT-a.startT)/1000),up:Math.round(a.up),max:Math.round(a.max*36)/10,start:a.startT,wk:a.wk||null,hrAvg:a.hrN?Math.round(a.hrS/a.hrN):null,hrMax:a.hrM||null,cadAvg:a.cdN?Math.round(a.cdS/a.cdN):null,pwAvg:a.pwN?Math.round(a.pwS/a.pwN):null,pwMax:a.pwM||null,pts,upv:2,...(a.recId?{recId:a.recId}:{}),...(a.recovered?{recovered:true}:{})};{const g=gpsGain(pts);if(g)act.up=Math.round(g.up)}
  const d=new Date(a.startT);let r=a.planId&&all.find(x=>x.id===a.planId&&!x.done);
  if(r){r={...r};all[all.findIndex(x=>x.id===r.id)]=r;act.plan={km:+r.km||0,up:+r.up||0,h:hours((+r.km||0)*1000,+r.up||0,SPORTS[r.sport]?r.sport:'ruta',r.spd)};r.done=true;r.act=act;r.date=ymd(d);r.time=pad(d.getHours())+':'+pad(d.getMinutes())}
  else{r={id:Date.now().toString(36),name:($('#fName').value.trim()||(a.ctx&&a.ctx.name)||'Salida')+' '+d.getDate()+'/'+(d.getMonth()+1),date:ymd(d),time:pad(d.getHours())+':'+pad(d.getMinutes()),
    spd:+$('#fSpd').value||SPORTS[sport].v,notes:'',sport,done:true,wps:[],imported:true,track:pts.map(p=>[p[0],p[1],p[2]]),seg:[],samples:[],km:a.dist/1000,up:act.up,act};all.push(r)}
  if(!await storeNow(all)){$('#mGpx').hidden=false;$('#mActTxt').textContent='No se pudo guardar en el teléfono. Descarga el GPX para no perder la salida y libera espacio.';return}
  $('#mAct').hidden=true;$('#mGpx').hidden=true;pendingAct=null;
  /* IndexedDB confirmó la salida: recién ahora se borra la copia de la grabación */
  recClear();
  /* respaldo automático (teléfono + ofrecer Drive) con la salida ya incluida */
  bkAfterRide();
  {renderRides();buildPace();renderPace();checkGoals();lastSavedRide=r.id;$('#mDone').querySelectorAll('[data-mdr]').forEach(x=>x.setAttribute('aria-pressed','false'));$('#mdRl').textContent='';if(stOk()&&stGet()&&SY.cfg.autoOut&&stCan('write'))setTimeout(()=>{stMark(r.id,{dir:'out',st:'pend',n:0});stSync({manual:false,force:true})},2500);$('#mDoneT').textContent=a.planId?'¡Ruta completada!':'Salida guardada';$('#mDone').hidden=false}
};
function backHome(){
  if(!nav||!nav.last)return toast('Esperando señal GPS…');
  const P0=nav.rec&&nav.rec.pts[0],st=nav.free?(P0?{lat:P0[0],lng:P0[1],name:'Inicio de la salida'}:null):wps.length?{...wps[0]}:(track.length?{lat:track[0][0],lng:track[0][1],name:'Inicio'}:null);if(!st)return toast('Aún no hay recorrido grabado');
  if(nav.free){nav.forceFree=false;planLayers(true)}
  nav.rerouting=true;setWps([{lat:nav.last.p[0],lng:nav.last.p[1],name:'Mi posición'},st]);toast('Calculando el camino de vuelta a la partida…');
}
function togglePage(){if(!nav)return;const P=navPages();nav.page=nav.page%P.length+1;renderFields()}
$('#nFields').onclick=togglePage;
/* datos plegados: solo los 2 primeros campos, más chicos, para ver más mapa (se recuerda) */
const dminOn=()=>{try{return localStorage.getItem('salidas-bici-datos-min')==='1'}catch(e){return false}};
function applyDmin(){const on=dminOn();document.body.classList.toggle('dmin',on);$('#nFold').textContent=on?'▴':'▾';$('#nFold').setAttribute('aria-expanded',String(!on))}
$('#nFold').onclick=()=>{try{localStorage.setItem('salidas-bici-datos-min',dminOn()?'0':'1')}catch(e){}applyDmin();if(nav&&nav.last&&nav.follow)setTimeout(()=>followTo(nav.last.p,true),50)};
applyDmin();
window.addEventListener('resize',()=>{if(nav&&rot.on){rotSetup(true);$('#map').style.transform=rotTf(rot.ang)}if(nav)placeNorth();if(nav&&nav.follow&&nav.last)setTimeout(()=>followTo(nav.last.p,true),150)});
/* ---- pantallas de datos configurables (como Garmin/Wahoo): hasta 3 pantallas de 2, 4 o 6 campos ---- */
/* unidades del ciclocomputador y de las pantallas de datos (km/h y m, o mph y pies) */
const UNK='salidas-bici-unidades';let units='km';try{if(localStorage.getItem(UNK)==='mi')units='mi'}catch(e){}
const uSpd=ms=>units==='mi'?ms*2.23694:ms*3.6,uSU=()=>units==='mi'?'mph':'km/h',uDst=m=>units==='mi'?(m<1609.344?Math.round(m*3.28084)+'<small>ft</small>':nf(m/1609.344,m<16093?2:1)+'<small>mi</small>'):(m<1000?Math.round(m)+'<small>m</small>':nf(m/1000,m<10000?2:1)+'<small>km</small>'),uAlt=m=>units==='mi'?Math.round(m*3.28084)+'<small>ft</small>':Math.round(m)+'<small>m</small>';
/* sensor sin conectar → «sin sensor»; conectado pero sin datos recientes → «sin señal» (nunca se inventa un valor) */
const NA=t=>`<i class="na">${t}</i>`,snA=k=>sens.dev&&sens.dev[k]?NA('sin señal'):NA('sin sensor');
const spdNow=()=>{const b=nav.vb||[];if(!b.length||!nav.fixT||Date.now()-nav.fixT>8000)return null;const a=[...b].sort((x,y)=>x-y);return a[a.length>>1]};
const elapsed=()=>nav&&nav.rec?Math.max(0,(Date.now()-nav.rec.startT)/1000):0;
const FIELDS={
  v:{n:'Velocidad',f:()=>{const v=spdNow();return v==null?'–':`${Math.round(uSpd(v))}<small>${uSU()}</small>`}},
  done:{n:'Recorrido',f:()=>uDst(nav.free?nav.rec.dist:nav.d)},
  left:{n:'Faltan',f:()=>nav.free?'–':fmtKm(Math.max(0,nav.cum[nav.cum.length-1]-nav.d))},
  g:{n:'Pendiente',f:()=>nav.g==null?'–':Math.round(nav.g)+' %',c:()=>nav.g!=null&&nav.g>=3?GC(nav.g):''},
  t:{n:'Tiempo',f:()=>clockDur(nav.rec.moving)+(nav.rec.paused&&nav.rec.pts.length?'<small>pausa</small>':'')},
  avg:{n:'Promedio',f:()=>nav.rec.moving>20?`${nf(uSpd(nav.rec.dist/nav.rec.moving),1)}<small>${uSU()}</small>`:'–'},
  up:{n:'Subida hecha',f:()=>uAlt(nav.rec.up)},
  upl:{n:'Subida restante',f:()=>{const u=upCum();if(!u)return '–';const n=samples.length,i=Math.max(0,Math.min(n-1,Math.round(nav.d/samples[n-1].d*(n-1))));return Math.round(u[n-1]-u[i])+' m'}},
  alt:{n:'Altura',f:()=>{const a=nav.free?nav.alt:(samples.length>1&&samples.every(p=>p.e!=null)?eAtD(nav.d):nav.alt);return a==null?'–':uAlt(a)}},
  clock:{n:'Hora',f:()=>{const t=new Date();return pad(t.getHours())+':'+pad(t.getMinutes())}},
  eta:{n:'Llegada',f:()=>nav.free?'–':etaTxt(nav.d,nav.cum[nav.cum.length-1])},
  next:{n:'Próx. subida',f:()=>{if(nav.free)return '–';const c=climbs.find(c=>c.s>nav.d);return c?fmtKm(c.s-nav.d):'–'}},
  hr:{n:'Pulso',f:()=>{const v=sv('hr');if(v==null)return snA('hr');const z=hrZone(v);return v+(z!=null?`<small style="color:${ZC[z]}">Z${z+1}</small>`:'<small>ppm</small>')}},
  cad:{n:'Cadencia',f:()=>{const v=sv('cad');return v==null?snA('cad'):v+'<small>rpm</small>'}},
  pw:{n:'Potencia',f:()=>{const v=sv('pw');return v==null?snA('pw'):v+'<small>W</small>'}},
  pw3:{n:'Pot. 3 s',f:()=>{const v=pw3();return v==null?snA('pw'):v+'<small>W</small>'}},
  vmax:{n:'Vel. máxima',f:()=>nav.rec.max>0?`${nf(uSpd(nav.rec.max),1)}<small>${uSU()}</small>`:'–'},
  tt:{n:'Tiempo total',f:()=>clockDur(elapsed())},
  stop:{n:'Detenido',f:()=>clockDur(Math.max(0,elapsed()-nav.rec.moving))},
  dn:{n:'Bajada hecha',f:()=>uAlt(nav.rec.dn||0)},
  hra:{n:'Pulso prom.',f:()=>nav.rec.hrN?Math.round(nav.rec.hrS/nav.rec.hrN)+'<small>ppm</small>':sens.dev.hr?'–':NA('sin sensor')},
  hrm:{n:'Pulso máx.',f:()=>nav.rec.hrM?nav.rec.hrM+'<small>ppm</small>':sens.dev.hr?'–':NA('sin sensor')},
  hrz:{n:'Zona de pulso',f:()=>{const v=sv('hr');if(v==null)return snA('hr');const z=hrZone(v);return z==null?NA('sin FC máx.'):`Z${z+1}<small>${['recup.','resist.','tempo','umbral','máximo'][z]}</small>`},c:()=>{const z=hrZone(sv('hr'));return z!=null?ZC[z]:''}},
  cada:{n:'Cadencia prom.',f:()=>nav.rec.cdN?Math.round(nav.rec.cdS/nav.rec.cdN)+'<small>rpm</small>':sens.dev.cad?'–':NA('sin sensor')},
  cadm:{n:'Cadencia máx.',f:()=>nav.rec.cdM?nav.rec.cdM+'<small>rpm</small>':sens.dev.cad?'–':NA('sin sensor')},
  pwa:{n:'Potencia prom.',f:()=>nav.rec.pwN?Math.round(nav.rec.pwS/nav.rec.pwN)+'<small>W</small>':sens.dev.pw?'–':NA('sin sensor')},
  pwm:{n:'Potencia máx.',f:()=>nav.rec.pwM?nav.rec.pwM+'<small>W</small>':sens.dev.pw?'–':NA('sin sensor')},
  hzd:{n:'Tiempo por zona',f:()=>{const t=hrTimes(nav.rec.pts);if(!t.tot)return sens.dev.hr?'–':NA('sin sensor');return `<span class="hzmini">${t.z.map((v,i)=>`<i style="flex:${v||0};background:${ZC[i]}"></i>`).join('')}</span><small>${t.z.map((v,i)=>Math.round(v/t.tot*100)).join('·')} %</small>`}},
  bat:{n:'Batería',f:()=>batLv==null?NA('no disponible'):batLv+'<small>%</small>'}};
/* batería del teléfono, si el sistema la informa (en la app Android, el WebView suele no hacerlo) */
let batLv=null;try{navigator.getBattery&&navigator.getBattery().then(b=>{const u=()=>batLv=Math.round(b.level*100);u();b.addEventListener('levelchange',u)}).catch(()=>{})}catch(e){}
/* subida acumulada por muestra, con el mismo suavizado y umbral que el plan (stats), para que "Subida restante" calce con la subida total */
let upCumK='',upCumA=null;
function upCum(){if(nav&&nav.free||samples.length<2||samples.some(p=>p.e==null))return null;const k=samples.length+':'+samples[samples.length-1].d;if(k===upCumK)return upCumA;upCumK=k;
  const e=samples.map((p,i)=>{const a=samples.slice(Math.max(0,i-2),i+3);return a.reduce((x,y)=>x+y.e,0)/a.length}),out=[0];let ref=e[0],up=0;
  for(let i=1;i<e.length;i++){const d=e[i]-ref;if(d>=GAIN_TH){up+=d;ref=e[i]}else if(-d>=GAIN_TH)ref=e[i];out.push(up)}return upCumA=out}
const PGK='salidas-bici-pantallas',PG_DEF=[['v','done','left','g'],['t','avg','up','clock'],['hr','cad','pw','pw3']];
let pgCfg=PG_DEF;try{const v=JSON.parse(localStorage.getItem(PGK));if(Array.isArray(v)&&v.length===3)pgCfg=v.map(p=>Array.isArray(p)?p.filter(k=>FIELDS[k]):[])}catch(e){}
const navPages=()=>{const P=pgCfg.filter(p=>p.length);return P.length?P:[PG_DEF[0]]};
function renderFields(){
  if(!nav)return;const P=navPages();if(nav.page>P.length)nav.page=1;const keys=P[nav.page-1],box=$('#nFields');
  box.className='g g'+keys.length;
  box.innerHTML=keys.map(k=>{const F=FIELDS[k];let v='–';try{v=F.f()}catch(e){}const c=F.c?F.c():'';return `<div><small>${F.n}</small><span class="num"${c?` style="color:${c}"`:''}>${v}</span></div>`}).join('');
  box.querySelectorAll('.num').forEach(n=>{n.style.fontSize='';const w=n.parentElement.clientWidth-8;let fs=parseFloat(getComputedStyle(n).fontSize),i=0;while(n.getBoundingClientRect().width>w&&fs>16&&i++<24){fs-=2;n.style.fontSize=fs+'px'}});
  $('#nDots').innerHTML=P.length>1?P.map((_,i)=>`<i${i+1===nav.page?' class="on"':''}></i>`).join(''):''}
function renderPgCfg(){
  const opt=sel=>Object.entries(FIELDS).map(([k,F])=>`<option value="${k}"${k===sel?' selected':''}>${F.n}</option>`).join('');
  $('#pgCfg').innerHTML=pgCfg.map((p,i)=>`<div class="pgc"><div class="row" style="align-items:center"><b style="flex:1 1 auto">Pantalla ${i+1}</b><select class="sel" data-n="${i}" aria-label="Campos de la pantalla ${i+1}" style="flex:0 0 140px"><option value="0"${p.length===0?' selected':''}>Sin usar</option><option value="2"${p.length===2?' selected':''}>2 campos</option><option value="4"${p.length===4?' selected':''}>4 campos</option><option value="6"${p.length===6?' selected':''}>6 campos</option></select></div>
    <div class="pgs">${p.map((k,j)=>`<select class="sel" data-p="${i}" data-j="${j}" aria-label="Pantalla ${i+1}, campo ${j+1}">${opt(k)}</select>`).join('')}</div></div>`).join('')}
function savePgCfg(){try{localStorage.setItem(PGK,JSON.stringify(pgCfg))}catch(e){}renderPgCfg();if(nav)renderFields()}
$('#pgCfg').addEventListener('change',e=>{const s=e.target;
  if(s.dataset.n!=null){const i=+s.dataset.n,n=+s.value,cur=pgCfg[i],pool=[...cur,...PG_DEF[i],...Object.keys(FIELDS)].filter((k,x,a)=>a.indexOf(k)===x);pgCfg[i]=pool.slice(0,n)}
  else if(s.dataset.p!=null){pgCfg[+s.dataset.p][+s.dataset.j]=s.value}
  savePgCfg()});
$('#pgReset').onclick=()=>{pgCfg=PG_DEF.map(p=>p.slice());savePgCfg();toast('Pantallas restablecidas')};
renderPgCfg();
function updData(){
  updExtras();try{hzLive()}catch(e){}
  renderFields();
  const tu=nav.nextTurn,el=$('#nTurn');
  if(tu&&tu.d-nav.d<=400&&tu.d-nav.d>-5){el.hidden=false;$('#nTA').textContent=tu.ar;$('#nTD').textContent=fmtKm(Math.max(0,tu.d-nav.d));$('#nTT').textContent=tu.txt}else el.hidden=true;
}
/* viento y luz */
function windSplit(from){
  if(track.length<2)return null;let h=0,t=0,c=0;const r=Math.PI/180;
  for(let k=0;k<track.length-1;k++){const L=hav(track[k],track[k+1]);if(L<1)continue;const rel=Math.cos((from-bearing(track[k],track[k+1]))*r);if(rel>0.5)h+=L;else if(rel<-0.5)t+=L;else c+=L}
  const T=h+t+c||1;return {h:Math.round(h/T*100),t:Math.round(t/T*100),c:Math.round(c/T*100)};
}
function sunTimes(date,lat,lng){
  const r=Math.PI/180,y=date.getFullYear(),m=date.getMonth(),dd=date.getDate(),day=Math.round((Date.UTC(y,m,dd)-Date.UTC(y,0,0))/864e5),g=2*Math.PI/365*(day-1);
  const eqt=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
  const dec=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  const x=Math.cos(90.833*r)/(Math.cos(lat*r)*Math.cos(dec))-Math.tan(lat*r)*Math.tan(dec);if(x<-1||x>1)return null;
  const ha=Math.acos(x)/r,base=Date.UTC(y,m,dd);
  return {rise:new Date(base+(720-4*(lng+ha)-eqt)*6e4),set:new Date(base+(720-4*(lng-ha)-eqt)*6e4)};
}
function sunInfo(){
  const el=$('#sun'),date=$('#fDate').value,st=track[0]||(wps[0]&&[wps[0].lat,wps[0].lng]);
  if(!date||!st){el.textContent='';return}
  const s=sunTimes(parseYmd(date),st[0],st[1]);if(!s){el.textContent='';return}
  const hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
  const [H,M]=($('#fTime').value||'08:00').split(':').map(Number),dep=parseYmd(date);dep.setHours(H,M,0,0);
  {const w=$('#wxSun');if(w)w.textContent=hm(s.set)}
  const S=stats();let txt=`Amanecer ${hm(s.rise)} · puesta de sol ${hm(s.set)}`;
  if(S.D){const arr=new Date(dep.getTime()+planHours(S)*36e5);txt+=` · llegada aprox. ${hm(arr)}`;
    if(arr>s.set)txt+='. '+ic('warn')+' Llegarías después de la puesta de sol: lleva luces.';else if(dep<s.rise)txt+='. '+ic('warn')+' Sales antes del amanecer: lleva luces.'}
  el.textContent=txt;
}
['#fDate','#fTime'].forEach(s=>$(s).addEventListener('change',sunInfo));
try{const v=localStorage.getItem('salidas-bici-comer');if(v!=null)$('#fEat').value=v;if($('#fEat').selectedIndex<0)$('#fEat').value='45'}catch(e){}
$('#fEat').addEventListener('change',()=>{try{localStorage.setItem('salidas-bici-comer',$('#fEat').value)}catch(e){}});
try{const v=localStorage.getItem('salidas-bici-beber');if(v!=null)$('#fDrink').value=v;const p=localStorage.getItem('salidas-bici-precomer');if(p!=null)$('#preEat').checked=p==='1'}catch(e){}
$('#fDrink').addEventListener('change',()=>{try{localStorage.setItem('salidas-bici-beber',$('#fDrink').value)}catch(e){}});$('#preEat').addEventListener('change',()=>{try{localStorage.setItem('salidas-bici-precomer',$('#preEat').checked?'1':'0')}catch(e){}});
function shareGpx(name,pts,onlyFile,wpts){
  const xml=gpxText(name,pts,wpts),fn=fileName(name)+'.gpx';
  return shareText(fn,xml,'application/gpx+xml',name,onlyFile);
}
function gpxText(name,pts,wpts){
  const wp=(wpts||[]).map(w=>`<wpt lat="${(+w.lat).toFixed(6)}" lon="${(+w.lng).toFixed(6)}"><name>${esc(w.nm)}</name><desc>${esc(w.txt)}</desc><sym>${esc(w.sym)}</sym></wpt>`).join('\n');
  const tp=pts.map(p=>`<trkpt lat="${(+p[0]).toFixed(6)}" lon="${(+p[1]).toFixed(6)}">${p[2]!=null?`<ele>${(+p[2]).toFixed(1)}</ele>`:''}${p[3]?`<time>${new Date(p[3]*1000).toISOString()}</time>`:''}${p[4]!=null||p[5]!=null||p[6]!=null?`<extensions>${p[6]!=null?`<power>${p[6]}</power>`:''}${p[4]!=null||p[5]!=null?`<gpxtpx:TrackPointExtension>${p[4]!=null?`<gpxtpx:hr>${p[4]}</gpxtpx:hr>`:''}${p[5]!=null?`<gpxtpx:cad>${p[5]}</gpxtpx:cad>`:''}</gpxtpx:TrackPointExtension>`:''}</extensions>`:''}</trkpt>`).join('\n');
  const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="BiciCleteam" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">\n${wp?wp+'\n':''}<trk><name>${esc(name)}</name><type>cycling</type><trkseg>\n${tp}\n</trkseg></trk></gpx>`;
  return xml;
}
async function shareText(fn,text,mime,title,onlyFile){
  if(CAP){try{const w=await NP.Filesystem.writeFile({path:fn,data:text,directory:'CACHE',encoding:'utf8'});
      await NP.Share.share({title,files:[w.uri],dialogTitle:onlyFile?'Guarda el archivo (Archivos, Drive…)':'Enviar '+fn})}
    catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('No se pudo compartir el archivo')}return}
  const dl=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=fn;document.body.append(a);a.click();a.remove()};
  if(onlyFile)return dl();
  try{const f=new File([text],fn,{type:mime});
    if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title}).catch(err=>{if(err&&err.name!=='AbortError')dl()});return}}catch(e){}
  dl();
}

