/* BiciCleteam · panel de rendimiento (módulo 3)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Rendimiento: panel de evolución con las salidas hechas =====
   Datos: las mismas salidas de IndexedDB (load()); solo las hechas (done), nunca las planificadas.
   Cálculos (ver docs/RENDIMIENTO.md):
   · km = act.dist; horas de pedaleo = act.moving; tiempo total = act.elapsed (si falta: tiempo entre el primer y último punto; si tampoco, el de movimiento).
   · velocidad media = Σ distancia / Σ tiempo en movimiento, solo con salidas con datos suficientes (≥100 m y ≥1 min en movimiento).
   · velocidad máxima = act.max (si falta, se calcula de los puntos con la misma ventana de 30 s del análisis).
   · duplicados (misma salida importada o restaurada dos veces): mismo día, inicio a ±2 min (o misma hora) y distancia a ±5 % → se cuenta una vez.
   · fechas: la fecha local con que se guardó la salida; semanas de lunes a domingo. */
const PERF_K='salidas-bici-rendimiento',PERF_C='var(--pri-bg)',PERF_V='var(--perf-c,#2585E8)',PERF_V2='var(--perf-c2,#2585E8)';let perfF={p:'month',a:'',b:''};try{Object.assign(perfF,JSON.parse(localStorage.getItem(PERF_K)||'{}'))}catch(e){}
const vmaxC={},MESC=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
/* métricas derivadas de una salida, desde sus puntos originales (que no se tocan), con caché por salida:
   desnivel negativo (mismo cálculo que la subida: altura suavizada + umbral de 3 m), pulso (módulo 2: hrTimes),
   cadencia y potencia ponderadas por tiempo. Sin puntos, se usan los resúmenes guardados (p. ej. importadas de Strava). */
const perfDC=new Map();
function perfDer(r){const A=r.act||{},P=A.pts||[],k=r.id+':'+P.length+':'+(A.dist|0)+':'+(A.up??'')+':'+(A.dn??'')+':'+MET_V;if(perfDC.has(k))return perfDC.get(k);
  /* desnivel − del motor único (BUG-003); antes gpsGain aquí y otra fórmula en cada pantalla */
  let dn=null;try{const M=rideMetrics(r);if(M)dn=M.dn}catch(e){}
  const h=hrTimes(P);let cs=0,cn=0,cm=0,ps=0,pn=0,pm=0;
  for(let i=1;i<P.length;i++){const dt=(P[i][3]||0)-(P[i-1][3]||0);if(dt<=0||dt>15)continue;const c=P[i][5],w=P[i][6];if(typeof c==='number'&&c>0&&c<=220){cs+=c*dt;cn+=dt;if(c>cm)cm=c}if(typeof w==='number'&&w>=0&&w<=2500){ps+=w*dt;pn+=dt;if(w>pm)pm=w}}
  /* puntos muy espaciados (> 15 s, p. ej. un GPX): sin ponderar por tiempo, promedio simple de las lecturas válidas */
  const sm=(k,ok)=>{const v=P.map(p=>p[k]).filter(ok);return v.length?{a:Math.round(v.reduce((x,y)=>x+y,0)/v.length),m:Math.max(...v)}:null};
  const hS=!h.any?sm(4,hrValid):null,cS=!cn?sm(5,c=>typeof c==='number'&&c>0&&c<=220):null,pS=!pn?sm(6,w=>typeof w==='number'&&w>=0&&w<=2500):null;
  const o={dn,hrAvg:h.avg||(hS&&hS.a)||A.hrAvg||null,hrMax:h.max||(hS&&hS.m)||A.hrMax||null,hrN:h.tot,cadAvg:cn?Math.round(cs/cn):(cS&&cS.a)||A.cadAvg||null,cadMax:cm||(cS&&cS.m)||null,pwAvg:pn?Math.round(ps/pn):(pS&&pS.a)||A.pwAvg||null,pwMax:pm||(pS&&pS.m)||A.pwMax||null};
  perfDC.set(k,o);return o}
function perfActs(){const out=[],bad=[];
  load().filter(r=>r.done).forEach(r=>{const A=r.act,date=r.date||(A&&A.start?ymd(new Date(A.start)):null);
    if(!A||!date){bad.push({r,why:!date?'sin fecha':'sin datos grabados'});return}
    const P=A.pts||[],M=r.done?rideMetrics(r):null,dist=M?M.dist:+A.dist||0,mov=M?M.moving:+A.moving||0;let el=+A.elapsed||0;if(!el&&P.length>1&&P[0][3]&&P[P.length-1][3])el=P[P.length-1][3]-P[0][3];
    const ok=dist>=100&&mov>=60;let vmax=+A.max||0;if(ok&&!vmax&&P.length>2){if(vmaxC[r.id]==null){try{vmaxC[r.id]=Math.max(0,...rideS(P).map(p=>p.v||0))}catch(e){vmaxC[r.id]=0}}vmax=vmaxC[r.id]}
    const a={id:r.id,name:r.name,date,time:r.time||'',t0:A.start||(P[0]&&P[0][3]?P[0][3]*1000:0),n:P.length,dist,mov,el:Math.max(el,mov),hasEl:el>0,up:M?M.up:+A.up||0,vmax:ok?vmax:0,ok,sp:SPORTS[r.sport]?r.sport:'ruta',src:A.src||'',...perfDer(r)};
    if(!ok)bad.push({r,why:dist<100?'sin distancia':'sin tiempo en movimiento'});out.push(a)});
  const byD={},keep=[],dup=[];out.forEach(a=>(byD[a.date]=byD[a.date]||[]).push(a));
  Object.values(byD).forEach(L=>{L.sort((x,y)=>y.n-x.n);const K=[];L.forEach(a=>{const d=K.find(k=>(a.t0&&k.t0?Math.abs(a.t0-k.t0)<=120000:a.time===k.time)&&Math.abs(a.dist-k.dist)<=Math.max(a.dist,k.dist)*.05);if(d)dup.push({a,of:d});else K.push(a)});keep.push(...K)});
  keep.sort((x,y)=>x.date.localeCompare(y.date)||x.t0-y.t0);return {acts:keep,bad,dup}}
function perfRange(f,first){const T=parseYmd(ymd(new Date())),D=864e5;let a,b,pa,pb;
  if(f.p==='week'){a=addD(T,-((T.getDay()+6)%7));b=addD(a,7);pa=addD(a,-7);pb=a}
  else if(f.p==='month'){a=new Date(T.getFullYear(),T.getMonth(),1);b=new Date(T.getFullYear(),T.getMonth()+1,1);pa=new Date(T.getFullYear(),T.getMonth()-1,1);pb=a}
  else if(f.p==='90'||f.p==='7'||f.p==='30'){const n=+f.p;b=addD(T,1);a=addD(b,-n);pb=a;pa=addD(a,-n)}
  else if(f.p==='6m'||f.p==='12m'){const n=f.p==='6m'?6:12;b=addD(T,1);a=new Date(T.getFullYear(),T.getMonth()-n,T.getDate()+1);pb=a;pa=new Date(a.getFullYear(),a.getMonth()-n,a.getDate())}
  else if(f.p==='year'){a=new Date(T.getFullYear(),0,1);b=new Date(T.getFullYear()+1,0,1);pa=new Date(T.getFullYear()-1,0,1);pb=a}
  else if(f.p==='custom'&&f.a&&f.b&&f.a<=f.b){a=parseYmd(f.a);b=addD(parseYmd(f.b),1);pb=a;pa=addD(a,-Math.round((b-a)/D))}
  else{a=first?parseYmd(first):T;b=addD(T,1);pa=pb=null}
  /* si el período actual incluye hoy, se compara con el anterior hasta el mismo día (no con el período anterior completo) */
  let pc=pb;if(pa&&b>addD(T,1)&&a<=T){const c=addD(pa,Math.round((addD(T,1)-a)/D));if(c<pb)pc=c}
  return {a:ymd(a),b:ymd(b),pa:pa&&ymd(pa),pb:pb&&ymd(pb),pc:pc&&ymd(pc),part:pc!==pb}}
function perfSum(L){const s={n:L.filter(a=>a.ok).length,km:0,mov:0,el:0,up:0,vmax:0,dOk:0,mOk:0};L.forEach(a=>{s.km+=a.dist/1000;s.up+=a.up;s.mov+=a.mov;s.el+=a.el;if(a.ok){s.dOk+=a.dist;s.mOk+=a.mov;if(a.vmax>s.vmax)s.vmax=a.vmax}});
  s.v=s.mOk>0?s.dOk/s.mOk*3.6:null;s.avgKm=s.n?s.dOk/1000/s.n:null;return s}
const fmtHrs=sec=>sec<60?'0 min':fmtDur(sec);
function perfRangeTxt(R){const a=parseYmd(R.a),b=addD(parseYmd(R.b),-1),f=d=>d.getDate()+' '+MESC[d.getMonth()]+(d.getFullYear()!==b.getFullYear()||a.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'');return R.a===ymd(b)?f(a):f(a)+' – '+f(b)}
const PNAME={week:'la semana anterior',month:'el mes anterior','7':'los 7 días anteriores','30':'los 30 días anteriores','6m':'los 6 meses anteriores','12m':'los 12 meses anteriores','90':'los 90 días anteriores',year:'el año anterior',custom:'el período anterior'};
/* semanas (lunes) y meses entre dos fechas */
function weeksIn(a,b){const L=[];let d=addD(parseYmd(a),-((parseYmd(a).getDay()+6)%7));const e=parseYmd(b);while(d<e){L.push(ymd(d));d=addD(d,7)}return L}
function monthsIn(a,b){const L=[];const s=parseYmd(a),e=parseYmd(b);let d=new Date(s.getFullYear(),s.getMonth(),1);while(d<e){L.push(ymd(d));d=new Date(d.getFullYear(),d.getMonth()+1,1)}return L}
/* filtros: tipo, distancia, duración, desnivel, con pulso, con potencia (no tocan el período) */
const PF_D={dist:[['','Toda distancia'],['a','< 30 km',0,30],['b','30–60 km',30,60],['c','60–100 km',60,100],['d','> 100 km',100,1e9]],dur:[['','Toda duración'],['a','< 1 h',0,1],['b','1–2 h',1,2],['c','2–4 h',2,4],['d','> 4 h',4,1e9]],up:[['','Todo desnivel'],['a','< 300 m',0,300],['b','300–800 m',300,800],['c','800–1.500 m',800,1500],['d','> 1.500 m',1500,1e9]]};
function perfFilt(L){const f=perfF.f||{};const rg=(k,v)=>{const o=PF_D[k].find(x=>x[0]===f[k]);return !o||!o[0]||(v>=o[2]&&v<o[3])};
  return L.filter(a=>(!f.sp||a.sp===f.sp)&&rg('dist',a.dist/1000)&&rg('dur',a.mov/3600)&&rg('up',a.up)&&(!f.hr||a.hrAvg)&&(!f.pw||a.pwAvg))}
const perfFN=()=>{const f=perfF.f||{};return ['sp','dist','dur','up'].filter(k=>f[k]).length+(f.hr?1:0)+(f.pw?1:0)};
/* límite de errores: si algo falla al armar el panel se avisa y el resto de la app sigue (las salidas no se tocan) */
/* paneles de Performance: «Rendimiento» (este) y los que agreguen otros módulos con perfPane({id, n, render(host)}), p. ej. el Entrenador.
   Arriba va un selector; cada panel dibuja en su propio contenedor (#pPane) y el panel de rendimiento no cambia. */
const PERF_PANES=[];let perfPan='rend';
function perfPane(x){if(!x||!x.id||typeof x.render!=='function')return false;const i=PERF_PANES.findIndex(p=>p.id===x.id);if(i>=0)PERF_PANES.splice(i,1);PERF_PANES.push(x);return true}
const perfPanH=()=>PERF_PANES.length?`<div class="seg ppan" role="group" aria-label="Panel de Performance"><button data-ppan="rend" aria-pressed="${perfPan==='rend'}">Rendimiento</button>${PERF_PANES.map(p=>`<button data-ppan="${esc(p.id)}" aria-pressed="${perfPan===p.id}">${esc(p.n)}</button>`).join('')}</div>`:'';
function renderPerf(){const box=$('#formBox');if(!box)return;box.classList.add('perfx');const pn=PERF_PANES.find(p=>p.id===perfPan);
  if(pn){try{box.innerHTML=perfPanH()+'<div id="pPane"></div>';pn.render($('#pPane'))}catch(e){console.error('Performance: panel '+pn.id,e);box.innerHTML=perfPanH()+`<div class="card"><p class="note" style="margin:0">No se pudo mostrar este panel (${esc(e&&e.message||'error')}). Tus salidas no se modificaron.</p></div>`}return}
  try{perfRender(box);box.insertAdjacentHTML('afterbegin',perfPanH())}catch(e){console.error('Rendimiento',e);box.innerHTML=`<h2 class="ptitle">Panel de rendimiento</h2><div class="card"><p class="note" style="margin:0 0 8px">No se pudo mostrar el panel (${esc(e&&e.message||'error')}). Tus salidas no se modificaron.</p><button id="pRetry" style="width:100%">Reintentar</button></div>`}}
function perfRender(box){const {acts:ALL,bad,dup}=perfActs(),acts=perfFilt(ALL),first=ALL.length?ALL[0].date:null,R=perfRange(perfF,first);
  const inR=(a,x,y)=>a.date>=x&&a.date<y,cur=acts.filter(a=>inR(a,R.a,R.b)),S=perfSum(cur),P=R.pa?perfSum(acts.filter(a=>inR(a,R.pa,R.pc))):null;
  const chips=[['week','Semana'],['month','Mes'],['year','Año'],['7','7 días'],['30','30 días'],['90','90 días'],['6m','6 meses'],['12m','12 meses'],['all','Todo'],['custom','Rango']].map(([k,n])=>`<button data-pf="${k}" aria-pressed="${perfF.p===k}">${n}</button>`).join('');
  const dl=(c,p,f)=>{if(!P||p==null||c==null)return '';if(!p)return c>0?'<small class="pd up">▲ nuevo</small>':'';const x=(c-p)/p*100;if(Math.abs(x)<.5)return '<small class="pd">= igual</small>';return `<small class="pd ${x>0?'up':'dn'}">${x>0?'▲':'▼'} ${Math.abs(x)<10?nf(Math.abs(x),1):Math.round(Math.abs(x))} %</small>`};
  const kp=(l,v,d,t,m)=>`<div class="pk"${t?` title="${esc(t)}"`:''}${m?` data-pk="${m}" role="button" tabindex="0"`:''}><small>${l}</small><b>${v}</b>${d||''}</div>`;
  /* diferencia absoluta y %; si el anterior es 0 no se divide: se muestra «nuevo» */
  const da=(c,p,f)=>{if(!P||p==null||c==null)return '';const x=c-p;if(!p)return c>0?`<small class="pd up">+${f(c)} · nuevo</small>`:'<small class="pd">= igual</small>';const q=x/p*100;if(Math.abs(q)<.5)return '<small class="pd">= igual</small>';return `<small class="pd ${x>0?'up':'dn'}">${x>0?'+':'−'}${f(Math.abs(x))} · ${x>0?'▲':'▼'} ${Math.abs(q)<10?nf(Math.abs(q),1):Math.round(Math.abs(q))} %</small>`};
  const OK=cur.filter(a=>a.ok),nD=Math.max(1,Math.round((parseYmd(R.b<ymd(addD(parseYmd(ymd(new Date())),1))?R.b:ymd(addD(parseYmd(ymd(new Date())),1)))-parseYmd(R.a))/864e5)),days=new Set(OK.map(a=>a.date)).size;
  const mx=f=>OK.reduce((m,a)=>Math.max(m,f(a)||0),0),avgOf=f=>{const v=OK.map(f).filter(x=>x!=null);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null};
  const dnS=OK.reduce((t,a)=>t+(a.dn||0),0),dnN=OK.filter(a=>a.dn!=null).length,stopS=OK.filter(a=>a.hasEl).reduce((t,a)=>t+Math.max(0,a.el-a.mov),0),elN=OK.filter(a=>a.hasEl).length;
  const T0=parseYmd(ymd(new Date())),w0=ymd(addD(T0,-((T0.getDay()+6)%7))),m0=ymd(new Date(T0.getFullYear(),T0.getMonth(),1)),y0=T0.getFullYear()+'-01-01',kmSince=d=>acts.filter(a=>a.ok&&a.date>=d).reduce((t,a)=>t+a.dist/1000,0);
  const KM=v=>nf(v,v<100?1:0)+' km',MM=v=>Math.round(v).toLocaleString('es-CL')+' m';
  const grp=(t,inner)=>`<div class="pgrp" aria-label="${t}"><div class="pkpis">${inner}</div></div>`;
  const kpiG=[grp('Distancia',kp('Kilómetros',KM(S.km),da(S.km,P&&P.km,v=>nf(v,1)+' km'),'',"km")+kp('Promedio por salida',S.avgKm!=null?KM(S.avgKm):'–','','','km')+kp('Mayor distancia',OK.length?KM(mx(a=>a.dist/1000)):'–','','','km')+kp('Esta semana',KM(kmSince(w0)))+kp('Este mes',KM(kmSince(m0)))+kp('Este año',KM(kmSince(y0))))
    ,grp('Tiempo',kp('En movimiento',fmtHrs(S.mov),da(S.mov,P&&P.mov,v=>fmtHrs(v)),'Tiempo en movimiento','mov')+kp('Tiempo total',fmtHrs(S.el),'','Con paradas','el')+kp('Detenido',elN?fmtHrs(stopS):'–','',elN<OK.length?`Disponible en ${elN} de ${OK.length} salidas`:'Tiempo total − en movimiento','stop')+kp('Promedio por salida',OK.length?fmtHrs(S.mov/OK.length):'–','','En movimiento','mov')+kp('Mayor duración',OK.length?fmtHrs(mx(a=>a.mov)):'–','','En movimiento','mov'))
    ,grp('Velocidad',kp('Media general',S.v!=null?nf(S.v,1)+' km/h':'–',da(S.v,P&&P.v,v=>nf(v,1)+' km/h'),'Distancia total ÷ tiempo en movimiento total','spd')+kp('Media por salida',avgOf(a=>a.mov?a.dist/a.mov*3.6:null)!=null?nf(avgOf(a=>a.mov?a.dist/a.mov*3.6:null),1)+' km/h':'–','','Promedio de las velocidades medias de cada salida','spd')+kp('Máxima registrada',S.vmax?nf(S.vmax,1)+' km/h':'–','','Velocidad máxima instantánea (no promedio)','vmax'))
    ,grp('Desnivel',kp('Desnivel +',MM(S.up),da(S.up,P&&P.up,MM),'','up')+kp('Desnivel −',dnN?MM(dnS):'–','',dnN<OK.length?`Calculado en ${dnN} de ${OK.length} salidas (las demás no tienen altura)`:'','up')+kp('Mayor desnivel +',OK.length?MM(mx(a=>a.up)):'–','','','up')+kp('Promedio por salida',OK.length?MM(S.up/OK.length):'–','','','up'))
    ,grp('Actividades',kp('Salidas',S.n,da(S.n,P&&P.n,v=>String(Math.round(v))),'','n')+(nD>=7?kp('Por semana',nf(S.n/(nD/7),1),'','Salidas ÷ semanas del período'):'')+(nD>=28?kp('Por mes',nf(S.n/(nD/30.44),1),'','Salidas ÷ meses del período'):'')+kp('Frecuencia',Math.round(days/nD*100)+' %','',`${days} de ${nD} días con al menos una salida`))];
  const ctx={acts,cur,ok:OK,R,S,P,filters:perfF.f||{}};
  const cmp=P?`<p class="note pcmp">Comparado con ${PNAME[perfF.p]||'el período anterior'}${R.part?' hasta el mismo día':''} (${perfRangeTxt({a:R.pa,b:R.pc})}).</p>`:'';
  const badIn=bad.filter(x=>x.r.date>=R.a&&x.r.date<R.b),dupIn=dup.filter(x=>inR(x.a,R.a,R.b));
  const warn=(badIn.length?`<p class="note pwarn">⚠ ${badIn.length} ${badIn.length===1?'salida':'salidas'} sin datos suficientes (${[...new Set(badIn.map(x=>x.why))].join(', ')}): no cuentan como salida ni en velocidades ni promedios. ${badIn.slice(0,3).map(x=>`<button class="plink" data-tl="${esc(x.r.id)}">${esc(x.r.name)}</button>`).join(' · ')}</p>`:'')
    +(dupIn.length?`<p class="note pwarn">⧉ ${dupIn.length} ${dupIn.length===1?'salida repetida':'salidas repetidas'} (misma hora y distancia) se ${dupIn.length===1?'cuenta':'cuentan'} una sola vez: ${dupIn.slice(0,3).map(x=>`<button class="plink" data-tl="${esc(x.a.id)}">${esc(x.a.name)}</button>`).join(' · ')}</p>`:'');
  /* récords personales (todo el historial) y si alguno es de este período */
  const okA=acts.filter(a=>a.ok),best=(f,min)=>{let b=null;okA.forEach(a=>{const v=f(a);if(v>(min||0)&&(!b||v>b.v))b={a,v}});return b};
  const wk={},mo={};acts.forEach(a=>{const d=parseYmd(a.date),w=ymd(addD(d,-((d.getDay()+6)%7))),m=a.date.slice(0,7);wk[w]=(wk[w]||0)+a.dist/1000;mo[m]=(mo[m]||0)+a.dist/1000});
  const bW=Object.entries(wk).sort((x,y)=>y[1]-x[1])[0],bM=Object.entries(mo).sort((x,y)=>y[1]-x[1])[0];
  const rec=(icn,l,b,txt)=>b?`<button class="rec" data-tl="${esc(b.a.id)}"><span>${icn}</span><span><small>${l}${inR(b.a,R.a,R.b)?' <i class="pnew">en este período</i>':''}</small><b>${txt}</b><em>${esc(b.a.name)} · ${b.a.date.split('-').reverse().join('/')}</em></span></button>`:'';
  const rl=best(a=>a.dist/1000),ru=best(a=>a.up),rs=best(a=>a.dist>=10000?a.dist/a.mov*3.6:0),rt=best(a=>a.mov),rv=best(a=>a.vmax),re=best(a=>a.hasEl?a.el:0),rh=best(a=>a.hrMax),rc=best(a=>a.cadAvg),rp=best(a=>a.pwAvg),rpm=best(a=>a.pwMax);
  const recs=okA.length?`<div class="card"><h3>Récords personales</h3><div class="recs">${rec(ic('long'),'Salida más larga',rl,rl&&nf(rl.v,1)+' km')}${rec(ic('climb'),'Más desnivel',ru,ru&&Math.round(ru.v).toLocaleString('es-CL')+' m')}${rec(ic('flash'),'Mayor velocidad media (10 km o más)',rs,rs&&nf(rs.v,1)+' km/h')}${rec(ic('best'),'Mayor velocidad máxima (instantánea)',rv,rv&&nf(rv.v,1)+' km/h')}${rec(ic('timer'),'Más tiempo pedaleando',rt,rt&&fmtDur(rt.v))}${rec(ic('timer'),'Mayor duración total (con paradas)',re,re&&fmtDur(re.v))}${rec('♥','Pulso máximo registrado',rh,rh&&rh.v+' ppm')}${rec('⟳','Mayor cadencia media',rc,rc&&rc.v+' rpm')}${rec('⚡','Mayor potencia media',rp,rp&&rp.v+' W')}${rec('⚡','Potencia máxima',rpm,rpm&&rpm.v+' W')}
      ${bW?`<div class="rec"><span>${ic('calendar')}</span><span><small>Mejor semana${bW[0]>=R.a&&bW[0]<R.b?' <i class="pnew">en este período</i>':''}</small><b>${nf(bW[1],1)} km</b><em>semana del ${bW[0].split('-').reverse().join('/')}</em></span></div>`:''}${bM?`<div class="rec"><span>${ic('calendar')}</span><span><small>Mejor mes</small><b>${nf(bM[1],1)} km</b><em>${MESL[+bM[0].slice(5)-1]} ${bM[0].slice(0,4)}</em></span></div>`:''}</div></div>`:'';
  const chart=(id,t,sub)=>`<div class="card pch"><div class="pchh"><h3>${t}</h3><small>${sub||''}</small></div><div class="pfig" id="${id}"></div><details class="ptab"><summary>Ver datos</summary><div id="${id}T"></div></details></div>`;
  const mapCard=acts.length?`<div class="card"><h3>Tu mapa</h3><p class="note" style="margin:0 0 6px">Todas tus salidas, una encima de otra: lo más naranjo es por donde más andas.</p><div class="summap" id="sumMap">${allRidesSvg()}</div></div>`:'';
  const fHR=`${(()=>{const H=OK.filter(a=>a.hrAvg);if(!H.length)return `<div class="card"><h3>Frecuencia cardíaca</h3><p class="note" style="margin:0">Ninguna salida del período tiene pulso.</p></div>`;const w=H.reduce((t,a)=>t+(a.hrN||a.mov),0),av=Math.round(H.reduce((t,a)=>t+a.hrAvg*(a.hrN||a.mov),0)/w);
      return `<div class="card"><h3>Frecuencia cardíaca</h3><div class="pkpis">${kp('Promedio general',av+' ppm','','Ponderado por tiempo','hr')}${kp('Máxima registrada',Math.max(...H.map(a=>a.hrMax||0))+' ppm','','','hr')}${kp('Salidas con pulso',H.length+(H.length<OK.length?' de '+OK.length:''),'','Las que no tienen pulso no cuentan')}</div><div class="pfig" id="pcHR"></div></div>`})()}`,fCad=`${(()=>{const C=OK.filter(a=>a.cadAvg),W=OK.filter(a=>a.pwAvg);if(!C.length&&!W.length)return '';return `<div class="card"><h3>Cadencia y potencia</h3><div class="pkpis">${C.length?kp('Cadencia media',Math.round(C.reduce((t,a)=>t+a.cadAvg,0)/C.length)+' rpm','',`Promedio de ${C.length} salida${C.length>1?'s':''}`,'cad')+kp('Cadencia máxima',Math.max(...C.map(a=>a.cadMax||a.cadAvg))+' rpm','','','cad'):''}${W.length?kp('Potencia media',Math.round(W.reduce((t,a)=>t+a.pwAvg,0)/W.length)+' W','',`Medida con sensor en ${W.length} salida${W.length>1?'s':''}`,'pw')+kp('Potencia máxima',Math.max(...W.map(a=>a.pwMax||a.pwAvg))+' W','','','pw'):''}</div>${C.length?'<div class="pfig" id="pcCA"></div>':''}${W.length?'<div class="pfig" id="pcPW"></div>':''}<p class="note">Solo con datos de sensor: no se estima potencia.</p></div>`})()}`,fTr=`${(()=>{try{const X=trState(),lv=TR_LV[X.level];return `<div class="card trst" style="--lv:${lv[1]}"><h3><i class="trdot"></i>Carga y fatiga: ${lv[0]}</h3>${X.ac.acute!=null?`<p class="note" style="margin-top:0">Últimos 7 días: <b>${Math.round(X.ac.acute)} UA</b> (${TR_M[X.m].n})${X.ac.ratio!=null?` · relación aguda/crónica ${nf(X.ac.ratio,2)}`:''}</p>`:''}<p class="note" style="margin-top:0">${esc(X.sig[0]?X.sig[0].t:X.recs[0])}</p><button id="pTr" style="width:100%">Ver carga y fatiga</button></div>`}catch(e){return ''}})()}`,fZon=`${(()=>{const RM=new Map(load().map(r=>[r.id,r])),H=hrAgg(cur.filter(a=>a.ok).map(a=>RM.get(a.id)).filter(Boolean));return H.with?`<div class="card"><h3>Zonas cardíacas</h3>${hrZones()?hzBarHtml(H.z,H.none):'<p class="note">Configura tus zonas para ver la distribución.</p>'}<p class="note">${H.with} salida${H.with>1?'s':''} con pulso${H.without?` · ${H.without} sin pulso (no cuentan)`:''} · promedio ${H.avg} ppm · máximo ${H.max} ppm</p><button id="pHz" style="width:100%">Ver análisis de zonas</button></div>`:''})()}`;
  const HRo=OK.filter(a=>a.hrAvg),hrAv=HRo.length?Math.round(HRo.reduce((t,a)=>t+a.hrAvg*(a.hrN||a.mov),0)/HRo.reduce((t,a)=>t+(a.hrN||a.mov),0)):null;
  let trX=null;try{trX=trState()}catch(_){}
  const II=perfIndic(acts),vAvg=S.v!=null?nf(S.v,1)+' km/h':'–';
  /* cada sección es un dashboard: resumen breve visible; al tocarlo se despliega el detalle */
  const SEC=[
    ['dist',ic('long'),'Distancia',KM(S.km),dl(S.km,P&&P.km),`${S.n} ${S.n===1?'salida':'salidas'}${OK.length?' · máx. '+KM(mx(a=>a.dist/1000)):''}`,
      kpiG[0]+`${chart('pcW','Kilómetros por semana')}${chart('pcM','Kilómetros por mes')}${chart('pcDS','Distancia por salida')}`+perfYearsHtml(perfYears(acts))],
    ['time',ic('timer'),'Tiempo',fmtHrs(S.mov),dl(S.mov,P&&P.mov),`en movimiento · ${fmtHrs(S.el)} en total`,
      kpiG[1]+`${chart('pcH','Horas de pedaleo','por semana')}${chart('pcHM','Horas de pedaleo','por mes')}${chart('pcDU','Duración por salida','en movimiento')}`],
    ['spd',ic('flash'),'Velocidad',vAvg,dl(S.v,P&&P.v),`media · máx. ${S.vmax?nf(S.vmax,1)+' km/h':'–'}`,
      kpiG[2]+`${chart('pcV','Velocidad media','por semana, en movimiento')}`],
    ['up',ic('climb'),'Desnivel',MM(S.up),dl(S.up,P&&P.up),OK.length?'máx. '+MM(mx(a=>a.up))+' en una salida':'',
      kpiG[3]+`${chart('pcU','Desnivel acumulado','en el período')}<div class="card" id="pMtn"><h3>Rendimiento en montaña</h3><p class="note" style="margin:0">Analizando subidas…</p></div>`],
    ['act',ic('calendar'),'Actividades',String(S.n),dl(S.n,P&&P.n),`racha ${II.streak} ${II.streak===1?'semana':'semanas'} · ${days} ${days===1?'día':'días'} con salida`,
      kpiG[4]+perfIndicHtml(II)+`<div class="card"><h3>Calendario</h3><div id="pCal"></div></div>${P?`<div class="card"><h3>Este período frente al anterior</h3><div class="scroll"><table class="tb pcmpt"><thead><tr><th></th><th>Ahora</th><th>Antes</th><th>Diferencia</th></tr></thead><tbody>${[['Kilómetros',S.km,P.km,v=>nf(v,1)+' km'],['Horas',S.mov/3600,P.mov/3600,v=>nf(v,1)+' h'],['Salidas',S.n,P.n,v=>String(Math.round(v))],['Desnivel +',S.up,P.up,MM],['Velocidad media',S.v,P.v,v=>nf(v,1)+' km/h']].map(([n,c,q,f])=>`<tr><td>${n}</td><td>${c!=null?f(c):'–'}</td><td>${q!=null?f(q):'–'}</td><td>${c==null||q==null?'–':!q?(c?'nuevo':'='):`${c-q>=0?'+':'−'}${f(Math.abs(c-q))} (${c-q>=0?'+':'−'}${Math.round(Math.abs(c-q)/q*100)} %)`}</td></tr>`).join('')}</tbody></table></div><p class="note">${PNAME[perfF.p]?'Antes = '+PNAME[perfF.p]+(R.part?' hasta el mismo día':''):''}.</p></div>`:''}<div class="card" id="pAct"></div><div class="card"><h3>Comparar salidas</h3><p class="note" style="margin:0 0 8px">Elige de 2 a 4 salidas y compara tiempos, velocidad, desnivel, pulso, cadencia, potencia y recorridos.</p><button id="pCmp" style="width:100%">⇄ Abrir el comparador</button></div>`],
    ['hr','♥','Pulso y potencia',hrAv!=null?hrAv+' ppm':'–','',HRo.length?`media · ${HRo.length} ${HRo.length===1?'salida':'salidas'} con pulso`:'sin pulso en el período',fHR+fZon+fCad],
    ...(trX?[['load',ic('live'),'Carga y fatiga',TR_LV[trX.level][0],'',trX.ac.acute!=null?`${Math.round(trX.ac.acute)} UA en 7 días`:'según tus últimas salidas',fTr]]:[]),
    ...(recs?[['rec',ic('trophy'),'Récords',rl?nf(rl.v,1)+' km':'–','',`salida más larga${ru?' · '+Math.round(ru.v).toLocaleString('es-CL')+' m de desnivel':''}`,recs]]:[])];
  const secH=([id,icn,t,v,d,s,body])=>`<details class="card psec" data-psec="${id}"${perfOpen.has(id)?' open':''}><summary><span class="pst"><small><span class="psi">${icn}</span>${t}</small><b${String(v).length>11?' class="psm"':''}>${v}</b>${d||''}<em>${s}</em></span><span class="pchv" aria-hidden="true">›</span></summary><div class="psb">${body}</div></details>`;
  box.innerHTML=`<h2 class="ptitle">Panel de rendimiento<small>BiciCleteam Performance</small></h2><div class="card pflt"><div class="pchips" role="group" aria-label="Período">${chips}</div>
    <div class="row pcus"${perfF.p==='custom'?'':' hidden'}><div><label for="pfA">Desde</label><input type="date" id="pfA" value="${esc(perfF.a||R.a)}"></div><div><label for="pfB">Hasta</label><input type="date" id="pfB" value="${esc(perfF.b||ymd(addD(parseYmd(R.b),-1)))}"></div></div>
    <p class="prng">${perfRangeTxt(R)}</p>
    <details class="pfx"${perfFN()?' open':''}><summary>Filtros${perfFN()?' ('+perfFN()+')':''}</summary><div class="pfxr">
      <select data-pff="sp" class="sel">${[['','Todo tipo'],['ruta','Ruta'],['gravel','Gravel'],['mtb','MTB']].map(([v,n])=>`<option value="${v}"${(perfF.f||{}).sp===v?' selected':''}>${n}</option>`).join('')}</select>
      ${['dist','dur','up'].map(k=>`<select data-pff="${k}" class="sel">${PF_D[k].map(o=>`<option value="${o[0]}"${((perfF.f||{})[k]||'')===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select>`).join('')}
      <label class="pfck"><input type="checkbox" data-pff="hr"${(perfF.f||{}).hr?' checked':''}> Con pulso</label><label class="pfck"><input type="checkbox" data-pff="pw"${(perfF.f||{}).pw?' checked':''}> Con potencia</label></div></details></div>
    ${acts.length?`${perfFN()?`<p class="note pfnote">Filtros activos: ${perfFN()} · <button class="plink" id="pfClr">quitar</button></p>`:''}${cmp}${warn}<div class="psecs">${SEC.map(secH).join('')}</div>
`:'<div class="card"><p class="note" style="margin:0">Cuando termines tu primera salida, aquí verás tu rendimiento: kilómetros, horas, desnivel, velocidad, récords y calendario.</p></div>'}
    ${acts.length?perfExtHtml(ctx):''}${goalsHtml()}${mapCard}`;
  if(acts.length){perfActRows=OK;perfActTable();const g=f=>{try{f()}catch(e){console.error('Rendimiento: gráfico',e)}};perfRedraw=()=>{g(()=>perfCharts(acts,R));g(()=>perfCharts2(OK));g(()=>perfYearsChart(perfYears(acts)))};
    box.querySelectorAll('.psec').forEach(d=>d.addEventListener('toggle',()=>{if(d.open){perfOpen.add(d.dataset.psec);requestAnimationFrame(()=>perfRedraw&&perfRedraw())}else perfOpen.delete(d.dataset.psec)}));
    requestAnimationFrame(()=>{perfRedraw();perfExtAfter(ctx)});perfMtn(cur.filter(a=>a.ok).map(a=>a.id),P?acts.filter(a=>a.ok&&a.date>=R.pa&&a.date<R.pc).map(a=>a.id):null)}
  const sm=$('#sumMap');if(sm){const tr=load().filter(r=>r.done).map(r=>actOf(r).pts).filter(p=>p.length>1),key=tr.length+':'+tr.reduce((s,p)=>s+p.length,0);(miniC['all'+key]?Promise.resolve(miniC['all'+key]):miniMap(tr,640,320,0,true).then(u=>miniC['all'+key]=u)).then(u=>{const el=$('#sumMap');if(el&&u)el.innerHTML='<img alt="Mapa con todas tus salidas" src="'+u+'">'}).catch(()=>{})}}
/* gráficos por salida del período (distancia, duración, pulso, cadencia, potencia) */
function perfCharts2(L){const D=L.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.t0-b.t0),lb=a=>a.date.slice(8,10)+'/'+a.date.slice(5,7),ev=Math.max(1,Math.round(D.length/6)),tp=(a,v)=>`${a.name} (${a.date.split('-').reverse().join('/')}): ${v}`;
  if(D.length){perfLine($('#pcDS'),D.map(a=>({l:lb(a),v:a.dist/1000,tip:tp(a,nf(a.dist/1000,1)+' km')})),'km',ev);perfLine($('#pcDU'),D.map(a=>({l:lb(a),v:a.mov/3600,tip:tp(a,fmtHrs(a.mov))})),'h',ev)}
  [['pcHR','hrAvg','ppm'],['pcCA','cadAvg','rpm'],['pcPW','pwAvg','W']].forEach(([id,k,u])=>{const el=$('#'+id),X=D.filter(a=>a[k]);if(el&&X.length)perfLine(el,X.map(a=>({l:lb(a),v:a[k],tip:tp(a,a[k]+' '+u+' de promedio')})),u,Math.max(1,Math.round(X.length/6)))})}
/* montaña: subidas del módulo 4 dentro del período (mismo detector y caché) */
async function perfMtn(ids,prevIds){const box=$('#pMtn');if(!box)return;let A;try{A=await clAll()}catch(e){box.innerHTML='<h3>Rendimiento en montaña</h3><p class="note">No se pudieron analizar las subidas.</p>';return}
  if(!$('#pMtn'))return;const S=new Set(ids),C=A.filter(c=>S.has(c.rid)),Pv=prevIds?A.filter(c=>new Set(prevIds).has(c.rid)):null,vm=L=>{const v=L.filter(c=>c.vam);return v.length?Math.round(v.reduce((t,c)=>t+c.vam,0)/v.length):null};
  const top=C.filter(c=>c.vam).sort((a,b)=>b.vam-a.vam).slice(0,3),big=C.slice().sort((a,b)=>b.gain-a.gain)[0],steep=C.slice().sort((a,b)=>b.max-a.max)[0],reps=clGroups(A).filter(g=>g.length>1&&g.some(c=>S.has(c.rid))).length;
  /* nombres de las subidas (OpenStreetMap): al llegar, se ponen en «Mejores subidas por VAM» */
  setTimeout(()=>clNamesFor(top,()=>document.querySelectorAll('[data-clo2]').forEach((b,i)=>{const sm=b.querySelector('small');if(sm&&top[i])sm.textContent=clName(top[i])})),0);
  const v0=vm(C),v1=Pv&&vm(Pv);
  box.innerHTML=`<h3>Rendimiento en montaña</h3>${C.length?`<div class="pkpis"><div class="pk"><small>Subidas</small><b>${C.length}</b></div><div class="pk"><small>VAM promedio</small><b>${v0?v0+' m/h':'–'}</b>${v0&&v1?`<small class="pd ${v0>=v1?'up':'dn'}">${v0>=v1?'+':'−'}${Math.abs(v0-v1)} m/h frente al período anterior</small>`:''}</div><div class="pk"><small>Mayor desnivel en una subida</small><b>${Math.round(big.gain)} m</b></div><div class="pk"><small>Pendiente máx. superada</small><b>${Math.round(steep.max)} %</b></div></div>
    ${top.length?`<h4 class="sub">Mejores subidas por VAM</h4><div class="recs">${top.map(c=>`<button class="rec" data-clo2="${esc(c.rid)}|${c.n-1}"><span>${ic('climb')}</span><span><small>${esc(clName(c))}</small><b>${c.vam} m/h</b><em>${esc(c.rname)} · ${c.date.split('-').reverse().join('/')}</em></span></button>`).join('')}</div>`:''}
    <p class="note">${reps?reps+' subida'+(reps>1?'s':'')+' que repites aparecen en este período. ':''}Ficha, esfuerzo, comparador y récords en Análisis de Ascensos.</p>`:'<p class="note" style="margin:0 0 8px">Sin subidas detectadas en el período.</p>'}<button class="pri" id="pClimbs" style="width:100%">${ic('climb')} Análisis de Ascensos</button>`}
/* tocar un indicador: las salidas del período que lo componen, ordenadas por ese dato */
const PK_M={km:['Distancia',a=>a.dist/1000,v=>nf(v,1)+' km'],mov:['Tiempo en movimiento',a=>a.mov,fmtHrs],el:['Tiempo total',a=>a.hasEl?a.el:null,fmtHrs],stop:['Tiempo detenido',a=>a.hasEl?Math.max(0,a.el-a.mov):null,fmtHrs],spd:['Velocidad media',a=>a.mov?a.dist/a.mov*3.6:null,v=>nf(v,1)+' km/h'],vmax:['Velocidad máxima',a=>a.vmax||null,v=>nf(v,1)+' km/h'],up:['Desnivel +',a=>a.up,v=>Math.round(v)+' m'],n:['Fecha',a=>Date.parse(a.date),v=>''],hr:['Pulso promedio',a=>a.hrAvg,v=>v+' ppm'],cad:['Cadencia media',a=>a.cadAvg,v=>v+' rpm'],pw:['Potencia media',a=>a.pwAvg,v=>v+' W']};
function perfList(m){const M=PK_M[m];if(!M)return;const {acts:ALL}=perfActs(),acts=perfFilt(ALL),R=perfRange(perfF,ALL.length?ALL[0].date:null),L=acts.filter(a=>a.ok&&a.date>=R.a&&a.date<R.b).map(a=>({a,v:M[1](a)}));
  const withV=L.filter(x=>x.v!=null).sort((x,y)=>y.v-x.v),noV=L.filter(x=>x.v==null);
  $('#pkT').textContent=M[0];$('#pkS').textContent=perfRangeTxt(R)+' · '+L.length+' salida'+(L.length===1?'':'s');
  $('#pkB').innerHTML=`<ul class="pkl">${withV.map(x=>`<li><button data-tl="${esc(x.a.id)}"><span><b>${esc(x.a.name)}</b><small>${x.a.date.split('-').reverse().join('/')} · ${nf(x.a.dist/1000,1)} km · ${fmtHrs(x.a.mov)}</small></span><em>${M[2](x.v)}</em></button></li>`).join('')}</ul>${noV.length?`<p class="note">${noV.length} salida${noV.length>1?'s':''} sin este dato: ${noV.slice(0,5).map(x=>esc(x.a.name)).join(', ')}${noV.length>5?'…':''}</p>`:''}`;
  $('#pkw').hidden=false;$('#pkw').scrollTop=0}
/* todas las salidas en un solo dibujo (mientras carga el mapa con calles) */
function allRidesSvg(){const allPts=load().filter(r=>r.done).map(r=>actOf(r).pts).filter(p=>p.length>1);if(!allPts.length)return '';const flat=allPts.flat(),W=640,H=300,la0=flat.reduce((s,p)=>s+p[0],0)/flat.length,k=Math.cos(la0*Math.PI/180);
  const xs=flat.map(p=>p[1]*k),ys=flat.map(p=>-p[0]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),s=Math.min((W-20)/Math.max(1e-9,x1-x0),(H-20)/Math.max(1e-9,y1-y0)),ox=(W-(x1-x0)*s)/2,oy=(H-(y1-y0)*s)/2;
  return `<svg viewBox="0 0 ${W} ${H}" aria-label="Mapa con todas tus salidas">${allPts.map(P=>{const idx=thinIdx(P.length,300);return `<path d="${idx.map((i,j)=>(j?'L':'M')+((P[i][1]*k-x0)*s+ox).toFixed(1)+','+((-P[i][0]-y0)*s+oy).toFixed(1)).join('')}" fill="none" style="stroke:var(--perf-c,#ff6a00)" stroke-width="2.4" stroke-opacity=".55" stroke-linejoin="round"/>`}).join('')}</svg>`}
function perfCharts(acts,R){const T=ymd(addD(parseYmd(ymd(new Date())),1)),end=R.b<T?R.b:T;
  /* semanas: las del período, y al menos 12 para tener contexto (máx. 104) */
  let W_=weeksIn(R.a,end);if(W_.length<12){W_=weeksIn(ymd(addD(parseYmd(W_[W_.length-1]||R.a),-77)),end)}W_=W_.slice(-104);
  const wd=W_.map((w,i)=>{const e=ymd(addD(parseYmd(w),7)),L=acts.filter(a=>a.date>=w&&a.date<e),s=perfSum(L),d=parseYmd(w);return {k:w,l:d.getDate()+'/'+(d.getMonth()+1),s,now:T>w&&T<=e}});
  let M_=monthsIn(R.a,end);if(M_.length<12){const e=parseYmd(M_[M_.length-1]||R.a);M_=monthsIn(ymd(new Date(e.getFullYear(),e.getMonth()-11,1)),end)}M_=M_.slice(-60);
  const md=M_.map(m=>{const d=parseYmd(m),e=ymd(new Date(d.getFullYear(),d.getMonth()+1,1)),s=perfSum(acts.filter(a=>a.date>=m&&a.date<e));return {k:m,l:MESC[d.getMonth()]+(d.getMonth()===0||M_.length<=12?'':''),y:d.getFullYear(),s,now:T>m&&T<=e}});
  const wtip=x=>`Semana del ${x.l}: `;
  perfCol($('#pcW'),wd.map(x=>({l:x.l,v:x.s.km,now:x.now,tip:`${wtip(x)}${nf(x.s.km,1)} km · ${x.s.n} ${x.s.n===1?'salida':'salidas'}`})),'km',W_.length>16?4:1);
  perfCol($('#pcM'),md.map(x=>({l:x.l,v:x.s.km,now:x.now,tip:`${MESL[parseYmd(x.k).getMonth()]} ${x.y}: ${nf(x.s.km,1)} km · ${x.s.n} ${x.s.n===1?'salida':'salidas'}`})),'km',md.length>16?3:1);
  perfCol($('#pcH'),wd.map(x=>({l:x.l,v:x.s.mov/3600,now:x.now,tip:`${wtip(x)}${fmtHrs(x.s.mov)} pedaleando`})),'h',W_.length>16?4:1);
  perfCol($('#pcHM'),md.map(x=>({l:x.l,v:x.s.mov/3600,now:x.now,tip:`${MESL[parseYmd(x.k).getMonth()]} ${x.y}: ${fmtHrs(x.s.mov)} pedaleando`})),'h',md.length>16?3:1);
  perfLine($('#pcV'),wd.map(x=>({l:x.l,v:x.s.v,tip:x.s.v!=null?`${wtip(x)}${nf(x.s.v,1)} km/h`:`${wtip(x)}sin salidas`})),'km/h',W_.length>16?4:1);
  /* desnivel acumulado día a día dentro del período */
  const days=[];let acc=0;for(let d=parseYmd(R.a);ymd(d)<end;d=addD(d,1)){const k=ymd(d);acts.forEach(a=>{if(a.date===k)acc+=a.up});days.push({l:d.getDate()+'/'+(d.getMonth()+1),v:acc,tip:`Al ${d.getDate()} de ${MESL[d.getMonth()]}: ${Math.round(acc).toLocaleString('es-CL')} m acumulados`})}
  if(days.length>400){const st=Math.ceil(days.length/400);for(let i=days.length-1;i>0;i--)if(i%st)days.splice(i,1)}
  perfLine($('#pcU'),days,'m',Math.max(1,Math.round(days.length/6)),true);
  perfCal($('#pCal'),acts,R)}
/* tooltip común de los gráficos */
function perfTip(fig,x,y,txt){let t=fig.querySelector('.ptip');if(!t){t=document.createElement('div');t.className='ptip';fig.append(t)}if(txt==null){t.hidden=true;return}t.hidden=false;t.textContent=txt;const w=fig.clientWidth,tw=t.offsetWidth;t.style.left=Math.max(0,Math.min(w-tw,x-tw/2))+'px';t.style.top=Math.max(0,y-t.offsetHeight-10)+'px'}
const niceMax=v=>{if(!(v>0))return 1;const p=10**Math.floor(Math.log10(v)),f=v/p;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p};
const fmtAx=(v,u)=>u==='h'?nf(v,v<10&&v%1?1:0):Math.round(v).toLocaleString('es-CL');
function perfAxes(W,H,L0,B0,T0,mx,u){let o='';for(let i=0;i<=2;i++){const v=mx*i/2,y=H-B0-(H-B0-T0)*i/2;o+=`<line x1="${L0}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L0-6}" y="${y+4}" text-anchor="end" font-size="11" fill="var(--mute)">${fmtAx(v,u)}</text>`}return o}
function perfTable(id,data,u,f){const t=document.getElementById(id+'T');if(t)t.innerHTML=`<table class="tb"><tbody>${data.filter(d=>d.v!=null).map(d=>`<tr><td>${esc(d.tip.split(':')[0])}</td><td>${f(d.v)} ${u}</td></tr>`).join('')}</tbody></table>`}
function perfCol(fig,data,u,every){if(!fig)return;const W=fig.clientWidth||320,H=170,L0=34,B0=22,T0=14,n=data.length,sl=(W-L0)/n,bw=Math.max(2,Math.min(24,sl-2)),mx=niceMax(Math.max(...data.map(d=>d.v||0))),y=v=>H-B0-(H-B0-T0)*v/mx;
  const ev=Math.max(every||1,Math.ceil(30/sl));let o=perfAxes(W,H,L0,B0,T0,mx,u);const top=data.reduce((b,d,i)=>d.v>(data[b].v||0)?i:b,0);
  data.forEach((d,i)=>{const cx=L0+sl*(i+.5),h=Math.max(0,H-B0-y(d.v||0)),x=cx-bw/2,r=Math.min(4,bw/2,h);
    if(h>0)o+=`<path d="M${x},${H-B0}V${H-B0-h+r}Q${x},${H-B0-h} ${x+r},${H-B0-h}H${x+bw-r}Q${x+bw},${H-B0-h} ${x+bw},${H-B0-h+r}V${H-B0}Z" style="fill:${d.now?PERF_V:PERF_V2}" opacity="${d.now?1:.78}" data-i="${i}"/>`;
    if((i%ev===0||i===n-1)&&(i===n-1||n-1-i>=ev*.6))o+=`<text x="${cx}" y="${H-6}" text-anchor="middle" font-size="10.5" fill="${d.now?'var(--ink)':'var(--mute)'}"${d.now?' font-weight="700"':''}>${d.l}</text>`;
    if((i===top||d.now)&&d.v>0&&bw>=8)o+=`<text x="${cx}" y="${y(d.v)-4}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${fmtAx(d.v,u)}</text>`});
  fig.innerHTML=`<svg width="${W}" height="${H}" role="img" aria-label="Gráfico de columnas">${o}<rect class="phl" x="0" y="${T0}" width="0" height="${H-B0-T0}" fill="var(--ink)" opacity="0"/></svg>`;
  const hl=fig.querySelector('.phl'),mv=e=>{const rc=fig.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-rc.left-L0)/sl)));const d=data[i];hl.setAttribute('x',L0+sl*i);hl.setAttribute('width',sl);hl.setAttribute('opacity','.06');perfTip(fig,L0+sl*(i+.5),y(d.v||0),d.tip)};
  fig.onpointerdown=fig.onpointermove=mv;fig.onpointerleave=()=>{hl.setAttribute('opacity','0');perfTip(fig,0,0,null)};perfTable(fig.id,data,u,v=>u==='h'?nf(v,1):nf(v,v<100?1:0))}
function perfLine(fig,data,u,every,area){if(!fig)return;let L0=38;const W=fig.clientWidth||320,H=170,B0=22,T0=14,R0=8,n=data.length,vs=data.map(d=>d.v).filter(v=>v!=null);if(!vs.length){fig.innerHTML='<p class="note">Sin datos en este período.</p>';return}
  let lo=area?0:Math.min(...vs),hi=Math.max(...vs);if(!area){const pd=Math.max(1,(hi-lo)*.15);lo=Math.max(0,Math.floor(lo-pd));hi=hi+pd}else hi=niceMax(hi);if(hi<=lo)hi=lo+1;
  /* margen izquierdo según el largo de la etiqueta mayor (antes «10.000» quedaba cortado) */
  L0=Math.max(38,10+6.6*String(area?fmtAx(hi,u):nf(hi,0)).length);
  const x=i=>L0+(W-L0-R0)*(n>1?i/(n-1):.5),y=v=>H-B0-(H-B0-T0)*(v-lo)/(hi-lo);let o='';
  for(let i=0;i<=2;i++){const v=lo+(hi-lo)*i/2,yy=y(v);o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="var(--mute)">${area?fmtAx(v,u):nf(v,0)}</text>`}
  let seg=[],segs=[];if(!area)segs=[data.map((d,i)=>d.v!=null?i:-1).filter(i=>i>=0)];else{data.forEach((d,i)=>{if(d.v==null){if(seg.length)segs.push(seg);seg=[]}else seg.push(i)});if(seg.length)segs.push(seg)}
  segs.forEach(sg=>{const ln=sg.map((i,j)=>(j?'L':'M')+x(i).toFixed(1)+','+y(data[i].v).toFixed(1)).join('');if(area)o+=`<path d="${ln}L${x(sg[sg.length-1])},${H-B0}L${x(sg[0])},${H-B0}Z" style="fill:${PERF_V}" opacity=".1"/>`;o+=`<path d="${ln}" fill="none" style="stroke:${PERF_V}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if(!area||sg.length<2)sg.forEach(i=>{if(sg.length<40||i===sg[sg.length-1])o+=`<circle cx="${x(i)}" cy="${y(data[i].v)}" r="4" style="fill:${PERF_V}" stroke="var(--card)" stroke-width="2"/>`})});
  const ev=Math.max(every||1,Math.ceil(34/((W-L0-R0)/Math.max(1,n-1))));data.forEach((d,i)=>{if((i%ev===0||i===n-1)&&(i===n-1||n-1-i>=ev*.6))o+=`<text x="${x(i)}" y="${H-6}" text-anchor="middle" font-size="10.5" fill="var(--mute)">${d.l}</text>`});
  const li=data.map(d=>d.v).lastIndexOf(vs[vs.length-1]);o+=`<text x="${Math.min(W-R0,x(li))}" y="${y(data[li].v)-9}" text-anchor="end" font-size="11" font-weight="700" fill="var(--ink)">${area?fmtAx(data[li].v,u)+' '+u:nf(data[li].v,1)}</text>`;
  fig.innerHTML=`<svg width="${W}" height="${H}" role="img" aria-label="Gráfico de línea">${o}<g class="pcur" visibility="hidden"><line y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-opacity=".4"/><circle r="5" style="fill:${PERF_V}" stroke="var(--card)" stroke-width="2"/></g></svg>`;
  const g=fig.querySelector('.pcur'),gl=g.querySelector('line'),gc=g.querySelector('circle'),mv=e=>{const rc=fig.getBoundingClientRect();let i=Math.round((e.clientX-rc.left-L0)/((W-L0-R0)/Math.max(1,n-1)));i=Math.max(0,Math.min(n-1,i));const d=data[i];gl.setAttribute('x1',x(i));gl.setAttribute('x2',x(i));if(d.v!=null){gc.setAttribute('cx',x(i));gc.setAttribute('cy',y(d.v));gc.setAttribute('visibility','visible')}else gc.setAttribute('visibility','hidden');g.setAttribute('visibility','visible');perfTip(fig,x(i),d.v!=null?y(d.v):T0+20,d.tip)};
  fig.onpointerdown=fig.onpointermove=mv;fig.onpointerleave=()=>{g.setAttribute('visibility','hidden');perfTip(fig,0,0,null)};perfTable(fig.id,area?data.filter((d,i)=>i===n-1||i%Math.max(1,Math.round(n/12))===0):data,u,v=>area?Math.round(v).toLocaleString('es-CL'):nf(v,1))}
/* calendario: meses del período (máx. 12, los más recientes); cada día pintado según los km */
function perfCal(box,acts,R){if(!box)return;const T=ymd(new Date()),byD={};acts.forEach(a=>{(byD[a.date]=byD[a.date]||[]).push(a)});
  let M_=monthsIn(R.a,R.b<ymd(addD(parseYmd(T),1))?R.b:ymd(addD(parseYmd(T),1))).slice(-12).reverse();
  const mx=Math.max(1,...Object.entries(byD).filter(([k])=>M_.some(m=>k.startsWith(m.slice(0,7)))).map(([,L])=>L.reduce((s,a)=>s+a.dist/1000,0)));
  const lv=km=>km<=0?0:km<mx*.25?1:km<mx*.5?2:km<mx*.75?3:4;
  box.innerHTML=`<div class="pcl-leg"><span>Menos</span>${[0,1,2,3,4].map(l=>`<i class="l${l}"></i>`).join('')}<span>Más km</span></div>`+M_.map(m=>{const d0=parseYmd(m),nd=new Date(d0.getFullYear(),d0.getMonth()+1,0).getDate(),off=(d0.getDay()+6)%7;
    let c='';for(let i=0;i<off;i++)c+='<span></span>';for(let d=1;d<=nd;d++){const k=m.slice(0,8)+pad(d),L=byD[k]||[],km=L.reduce((s,a)=>s+a.dist/1000,0),out=k<R.a||k>=R.b;
      c+=`<button class="l${lv(km)}${k===T?' tdy':''}${out?' out':''}" data-day="${k}" aria-label="${d} de ${MESL[d0.getMonth()]}${L.length?': '+nf(km,1)+' km':''}">${d}</button>`}
    const tot=Object.entries(byD).filter(([k])=>k.startsWith(m.slice(0,7))).reduce((s,[,L])=>s+L.filter(a=>a.ok).length,0);
    return `<div class="pcm"><b>${MESL[d0.getMonth()][0].toUpperCase()+MESL[d0.getMonth()].slice(1)} ${d0.getFullYear()}<small>${tot} ${tot===1?'salida':'salidas'}</small></b><div class="pcg"><em>L</em><em>M</em><em>M</em><em>J</em><em>V</em><em>S</em><em>D</em>${c}</div></div>`}).join('')+'<div class="pday" id="pDay" hidden></div>';
  box.onclick=e=>{const b=e.target.closest('[data-day]');if(!b)return;const L=byD[b.dataset.day]||[],pd=$('#pDay'),d=parseYmd(b.dataset.day);box.querySelectorAll('.pcsel').forEach(x=>x.classList.remove('pcsel'));b.classList.add('pcsel');
    pd.hidden=false;pd.innerHTML=`<b>${d.getDate()} de ${MESL[d.getMonth()]} de ${d.getFullYear()}</b>`+(L.length?L.map(a=>`<button class="rec" data-tl="${esc(a.id)}"><span>${ic('play')}</span><span><b>${esc(a.name)}</b><em>${nf(a.dist/1000,1)} km · ${fmtHrs(a.mov)} · ↑${Math.round(a.up)} m${a.ok?'':' · sin datos suficientes'}</em></span></button>`).join(''):'<p class="note" style="margin:4px 0 0">Sin salidas este día.</p>')}}
/* ===== BiciCleteam Performance · Módulo 1 (panel): evolución anual, indicadores de rendimiento, salidas del período y
   puntos de extensión. Todo se calcula con perfActs/perfSum (mismas reglas que el resto del panel); nada se guarda ni se
   modifica en las salidas. Sin datos suficientes se dice, no se inventa. Ver docs/RENDIMIENTO.md («Performance»). ===== */
const perfWk=d=>{const x=parseYmd(d);return ymd(addD(x,-((x.getDay()+6)%7)))};
/* evolución anual: un registro por año calendario desde el primero con salidas hasta el actual (los años sin salidas cuentan como 0).
   El año en curso se compara además con el anterior hasta la misma fecha (ytdPrev). */
function perfYears(acts){const T=ymd(new Date()),cy=+T.slice(0,4),md=T.slice(4),Y={};acts.forEach(a=>{const y=a.date.slice(0,4);(Y[y]=Y[y]||[]).push(a)});
  const ys=Object.keys(Y).map(Number).filter(y=>y<=cy).sort((a,b)=>a-b);if(!ys.length)return [];const L=[];
  for(let y=ys[0];y<=cy;y++){const s=perfSum(Y[y]||[]),pv=L.length?L[L.length-1].s:null;L.push({y,s,prev:pv,ytdPrev:y===cy&&pv?perfSum((Y[y-1]||[]).filter(a=>a.date.slice(4)<=md)):null,now:y===cy})}return L}
/* tendencia: pendiente por mínimos cuadrados de una serie (los null no cuentan). pct = cambio a lo largo de la serie respecto
   de su promedio. dir: 1 sube, −1 baja, 0 estable (|pct| < 5 %). Menos de 4 valores → null (sin datos suficientes). */
function perfTrendOf(v){const p=v.map((y,i)=>[i,y]).filter(q=>q[1]!=null&&isFinite(q[1]));if(p.length<4)return null;const n=p.length,mx=p.reduce((t,q)=>t+q[0],0)/n,my=p.reduce((t,q)=>t+q[1],0)/n;
  let sxy=0,sxx=0;p.forEach(([x,y])=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)**2});const sl=sxx?sxy/sxx:0,pct=my>0?sl*(p[n-1][0]-p[0][0])/my*100:0;return {slope:sl,mean:my,pct,dir:Math.abs(pct)<5?0:pct>0?1:-1,n}}
/* indicadores: últimas 12 semanas completas (lunes a domingo, sin la semana en curso) */
function perfIndic(acts,nW){nW=nW||12;const w0=perfWk(ymd(new Date())),ok=acts.filter(a=>a.ok),byW={};ok.forEach(a=>{const k=perfWk(a.date);(byW[k]=byW[k]||[]).push(a)});
  const W=[];for(let i=nW;i>=1;i--){const k=ymd(addD(parseYmd(w0),-7*i));W.push({k,s:perfSum(byW[k]||[])})}
  const act=W.filter(w=>w.s.n>0).length,tot=W.reduce((t,w)=>({km:t.km+w.s.km,mov:t.mov+w.s.mov,up:t.up+w.s.up,n:t.n+w.s.n}),{km:0,mov:0,up:0,n:0});
  /* racha: semanas seguidas con al menos una salida, contando la actual si ya tiene */
  let st=0,k=byW[w0]?w0:ymd(addD(parseYmd(w0),-7));while(byW[k]&&st<1000){st++;k=ymd(addD(parseYmd(k),-7))}
  const en=act>=4,ser=f=>W.map(w=>en?f(w.s):null);
  return {nW,act,streak:st,curHas:!!byW[w0],volKm:tot.km/nW,volH:tot.mov/3600/nW,volUp:tot.up/nW,perW:tot.n/nW,
    tr:{km:perfTrendOf(ser(s=>s.km)),h:perfTrendOf(ser(s=>s.mov/3600)),up:perfTrendOf(ser(s=>s.up)),v:perfTrendOf(W.map(w=>w.s.n?w.s.v:null))}}}
function perfIndicHtml(I){const kp=(l,v,sub,t)=>`<div class="pk"${t?` title="${esc(t)}"`:''}><small>${l}</small><b>${v}</b>${sub?`<small class="pd">${sub}</small>`:''}</div>`;
  const tr=(l,T)=>!T?kp(l,'–','sin datos suficientes','Se necesitan al menos 4 semanas con salidas en las últimas '+I.nW):kp(l,T.dir>0?'↗ subiendo':T.dir<0?'↘ bajando':'→ estable',T.dir?`${T.pct>0?'+':'−'}${Math.abs(T.pct)<10?nf(Math.abs(T.pct),1):Math.round(Math.abs(T.pct))} % en ${I.nW} semanas`:`variación < 5 % en ${I.nW} semanas`,'Pendiente de la recta que mejor se ajusta a los valores semanales');
  return `<div class="card pgrp pind"><h3>Indicadores de rendimiento</h3><p class="note" style="margin:0 0 8px">Últimas ${I.nW} semanas completas, con los filtros elegidos (independiente del período).</p>
    <h4 class="sub">Volumen</h4><div class="pkpis">${kp('Horas por semana',nf(I.volH,1)+' h','','Promedio de tiempo en movimiento')+kp('Km por semana',nf(I.volKm,I.volKm<100?1:0)+' km')+kp('Desnivel por semana',Math.round(I.volUp).toLocaleString('es-CL')+' m')}</div>
    <h4 class="sub">Regularidad</h4><div class="pkpis">${kp('Semanas con salidas',I.act+' de '+I.nW,Math.round(I.act/I.nW*100)+' %')+kp('Racha actual',I.streak+(I.streak===1?' semana':' semanas'),I.curHas?'incluye esta semana':'','Semanas seguidas con al menos una salida')+kp('Salidas por semana',nf(I.perW,1))}</div>
    <h4 class="sub">Tendencias</h4><div class="pkpis">${tr('Distancia semanal',I.tr.km)+tr('Horas semanales',I.tr.h)+tr('Desnivel semanal',I.tr.up)+tr('Velocidad media',I.tr.v)}</div></div>`}
function perfYearsHtml(Y){if(!Y.length)return '';const pc=(c,p)=>c==null||p==null?'–':!p?(c?'nuevo':'='):`${c>=p?'+':'−'}${Math.round(Math.abs(c-p)/p*100)} %`,cy=Y[Y.length-1];
  return `<div class="card pch"><div class="pchh"><h3>Evolución anual</h3><small>kilómetros por año</small></div><div class="pfig" id="pcY"></div>
    <div class="scroll"><table class="tb pyr"><thead><tr><th>Año</th><th>Km</th><th>Horas</th><th>Desnivel +</th><th>Salidas</th><th>Vel. media</th><th>Km vs año ant.</th></tr></thead><tbody>${Y.slice().reverse().map(x=>`<tr${x.now?' class="pnow"':''}><td>${x.y}${x.now?' *':''}</td><td>${nf(x.s.km,x.s.km<100?1:0)}</td><td>${nf(x.s.mov/3600,1)}</td><td>${Math.round(x.s.up).toLocaleString('es-CL')} m</td><td>${x.s.n}</td><td>${x.s.v!=null?nf(x.s.v,1)+' km/h':'–'}</td><td>${x.prev?pc(x.s.km,x.prev.km):'–'}</td></tr>`).join('')}</tbody></table></div>
    ${cy.ytdPrev?`<p class="note">* Año en curso. A la misma fecha del año anterior: ${nf(cy.ytdPrev.km,1)} km, ${nf(cy.ytdPrev.mov/3600,1)} h, ${Math.round(cy.ytdPrev.up).toLocaleString('es-CL')} m → ${pc(cy.s.km,cy.ytdPrev.km)} en km.</p>`:''}</div>`}
function perfYearsChart(Y){const el=$('#pcY');if(el&&Y.length)perfCol(el,Y.map(x=>({l:String(x.y),v:x.s.km,now:x.now,tip:`${x.y}: ${nf(x.s.km,1)} km · ${x.s.n} ${x.s.n===1?'salida':'salidas'}`})),'km',1)}
/* salidas del período: tabla ordenable con las métricas de cada actividad; se eligen 2–4 para el comparador (módulo 6) */
/* secciones abiertas (se mantienen al cambiar período o filtros) */
const perfOpen=new Set();let perfRedraw=null;
let perfActRows=[],perfT={k:'date',d:-1,all:false};const perfSel=new Set();
const PT_C=[['date','Fecha',a=>a.date+(a.time||'')],['dist','Km',a=>a.dist],['mov','En mov.',a=>a.mov],['el','Total',a=>a.hasEl?a.el:null],['v','V. media',a=>a.mov?a.dist/a.mov*3.6:null],['vmax','V. máx.',a=>a.vmax||null],['up','Desn. +',a=>a.up],['hr','FC media',a=>a.hrAvg||null],['hrm','FC máx.',a=>a.hrMax||null]];
function perfActTable(){const box=$('#pAct');if(!box)return;const C=PT_C.find(c=>c[0]===perfT.k)||PT_C[0],L=perfActRows.slice().sort((a,b)=>{const x=C[2](a),y=C[2](b);if(x==null)return y==null?0:1;if(y==null)return -1;return (x<y?-1:x>y?1:0)*perfT.d});
  const ids=new Set(perfActRows.map(a=>a.id));[...perfSel].forEach(id=>{if(!ids.has(id))perfSel.delete(id)});const V=perfT.all?L:L.slice(0,15),d=v=>v==null?'–':v;
  box.innerHTML=`<h3>Salidas del período</h3>${L.length?`<p class="note" style="margin:0 0 6px">${L.length} salida${L.length>1?'s':''}. Toca un título de columna para ordenar, el nombre para abrir la salida, y marca de 2 a 4 para compararlas.</p>
    <div class="scroll"><table class="tb pact"><thead><tr><th></th><th class="pnm">Salida</th>${PT_C.map(c=>`<th><button class="psort" data-psort="${c[0]}" aria-sort="${perfT.k===c[0]?(perfT.d>0?'ascending':'descending'):'none'}">${c[1]}${perfT.k===c[0]?(perfT.d>0?' ▴':' ▾'):''}</button></th>`).join('')}</tr></thead><tbody>${V.map(a=>`<tr><td><input type="checkbox" data-psel="${esc(a.id)}"${perfSel.has(a.id)?' checked':''} aria-label="Comparar ${esc(a.name)}"></td><td class="pnm"><button class="plink" data-tl="${esc(a.id)}">${esc(a.name)}</button></td><td>${a.date.split('-').reverse().join('/')}</td><td>${nf(a.dist/1000,1)}</td><td>${fmtHrs(a.mov)}</td><td>${a.hasEl?fmtHrs(a.el):'–'}</td><td>${a.mov?nf(a.dist/a.mov*3.6,1):'–'}</td><td>${a.vmax?nf(a.vmax,1):'–'}</td><td>${Math.round(a.up).toLocaleString('es-CL')}</td><td>${d(a.hrAvg)}</td><td>${d(a.hrMax)}</td></tr>`).join('')}</tbody></table></div>
    <p class="note pactu">Velocidades en km/h, desnivel en m, pulso en ppm. «–» = la salida no tiene ese dato.</p>
    <div class="row pactb">${L.length>15?`<button id="pAll">${perfT.all?'Ver menos':'Ver todas ('+L.length+')'}</button>`:''}<button class="pri" id="pCmpSel" disabled>Comparar seleccionadas</button></div>`:'<p class="note" style="margin:0">Sin salidas en este período.</p>'}`;perfSelUpd()}
function perfSelUpd(){const b=$('#pCmpSel');if(!b)return;const n=perfSel.size;b.disabled=n<2;b.textContent=n?`Comparar seleccionadas (${n})`:'Comparar seleccionadas'}
/* ===== Puntos de extensión para los módulos siguientes de BiciCleteam Performance =====
   (zonas de FC, ascensos, brevet, nutrición, carga y fatiga, ciclocomputador, comparador, análisis avanzado, caídas, integraciones).
   perfRegister({id, title?, order?, when?(ctx)→bool, html(ctx)→string, after?(ctx, el)}) agrega una tarjeta al panel sin tocar renderPerf;
   un error en una extensión no rompe el panel. ctx = {acts: todas las salidas (con filtros, sin duplicados), cur: las del período,
   ok: las válidas del período, R: rango {a,b,pa,pb,pc}, S: resumen perfSum del período, P: del anterior o null, filters}.
   Contrato de cada actividad (perfActs): {id, name, date, time, t0, n, dist (m), mov (s), el (s), hasEl, up (m), dn (m|null), vmax (km/h),
   ok, sp, src, hrAvg, hrMax, hrN, cadAvg, cadMax, pwAvg, pwMax}. La salida original se obtiene con load().find(r=>r.id===a.id). */
const PERF_EXT=[];
function perfRegister(x){if(!x||!x.id||typeof x.html!=='function')return false;const i=PERF_EXT.findIndex(e=>e.id===x.id);if(i>=0)PERF_EXT.splice(i,1);PERF_EXT.push(x);PERF_EXT.sort((a,b)=>(a.order||0)-(b.order||0));return true}
function perfExtHtml(ctx){return PERF_EXT.map(x=>{try{if(x.when&&!x.when(ctx))return '';return `<div class="card" data-pext="${esc(x.id)}">${x.title?`<h3>${esc(x.title)}</h3>`:''}${x.html(ctx)}</div>`}catch(e){console.error('Rendimiento: extensión '+x.id,e);return ''}}).join('')}
function perfExtAfter(ctx){PERF_EXT.forEach(x=>{if(!x.after)return;const el=[...document.querySelectorAll('[data-pext]')].find(e=>e.dataset.pext===x.id);if(el)try{x.after(ctx,el)}catch(e){console.error('Rendimiento: extensión '+x.id,e)}})}
$('#formBox').addEventListener('click',e=>{if(e.target.closest('#pRetry')){renderPerf();return}{const s=e.target.closest('[data-psort]');if(s){const k=s.dataset.psort;perfT.d=perfT.k===k?-perfT.d:-1;perfT.k=k;perfActTable();return}}if(e.target.closest('#pAll')){perfT.all=!perfT.all;perfActTable();return}if(e.target.closest('#pCmpSel')){if(perfSel.size>=2)cmOpen([...perfSel]);return}if(e.target.closest('#pTr')){trOpen();return}if(e.target.closest('#pCmp')){cmOpen();return}if(e.target.closest('#pClimbs')){clHist();return}if(e.target.closest('#pfClr')){perfF.f={};try{localStorage.setItem(PERF_K,JSON.stringify(perfF))}catch(_){}renderPerf();return}{const k=e.target.closest('[data-pk]');if(k){perfList(k.dataset.pk);return}}{const c=e.target.closest('[data-clo2]');if(c){const [rid,i]=c.dataset.clo2.split('|');clOpen(rid,+i);return}}const b=e.target.closest('[data-pf]');if(!b)return;perfF.p=b.dataset.pf;try{localStorage.setItem(PERF_K,JSON.stringify(perfF))}catch(_){}renderPerf()});
$('#formBox').addEventListener('change',e=>{if(e.target.dataset.psel){const id=e.target.dataset.psel;if(e.target.checked){if(perfSel.size>=4){e.target.checked=false;return toast('Puedes comparar hasta 4 salidas')}perfSel.add(id)}else perfSel.delete(id);perfSelUpd();return}const ff=e.target.dataset.pff;if(ff){perfF.f=perfF.f||{};perfF.f[ff]=e.target.type==='checkbox'?e.target.checked:e.target.value;try{localStorage.setItem(PERF_K,JSON.stringify(perfF))}catch(_){}renderPerf();return}if(e.target.id!=='pfA'&&e.target.id!=='pfB')return;perfF.a=$('#pfA').value;perfF.b=$('#pfB').value;if(perfF.a&&perfF.b&&perfF.a>perfF.b)return toast('La fecha «Desde» debe ser anterior a «Hasta»');try{localStorage.setItem(PERF_K,JSON.stringify(perfF))}catch(_){}renderPerf()});
$('#formBox').addEventListener('click',e=>{const b=e.target.closest('[data-ppan]');if(!b)return;perfPan=b.dataset.ppan;renderPerf()});
