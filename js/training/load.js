/* BiciCleteam · carga de entrenamiento y fatiga (módulo 7)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Carga de entrenamiento y fatiga (módulo 7) — docs/CARGA.md =====
   Dos métodos que NUNCA se suman entre sí:
   · sRPE  = minutos en movimiento × esfuerzo percibido (1–10). Necesita el RPE que anota el ciclista.
   · TRIMP = Σ minutos en cada zona cardíaca × nº de la zona (Edwards). Zonas y tiempos del módulo 2 (hrTimes/hrZones);
             solo si hay pulso válido en ≥ 50 % del tiempo en movimiento.
   Las salidas son las de perfActs (módulo 3: sin duplicados ni planificadas). El registro de esfuerzo se guarda en r.esf
   (no toca r.act) y viaja en el respaldo junto con las salidas. Nada se inventa: sin dato → la salida queda «sin carga». */
const TR_K='salidas-bici-carga',TR_M={rpe:{n:'sRPE (RPE × min)',u:'UA'},hr:{n:'Pulso (TRIMP por zonas)',u:'UA'}},
  RPE_L=['','Muy muy suave','Muy suave','Suave','Moderado','Algo duro','Duro','Muy duro','Muy muy duro','Casi máximo','Máximo'],
  ES_F={leg:['Piernas','Muy pesadas','Pesadas','Normales','Bien','Frescas'],rec:['Recuperación antes de salir','Muy mala','Mala','Normal','Buena','Muy buena'],fat:['Cansancio al terminar','Nada','Poco','Normal','Bastante','Agotado']};
let trCfg=(()=>{try{return {m:'rpe',p:'12w',...JSON.parse(localStorage.getItem(TR_K)||'{}')}}catch(e){return {m:'rpe',p:'12w'}}})();
const trSave=()=>{try{localStorage.setItem(TR_K,JSON.stringify(trCfg))}catch(e){}};
/* carga de una salida con cada método (null si falta el dato) */
function trLoad(r){const A=r&&r.act||{},mov=+A.moving||0,e=r&&r.esf||null,min=mov/60;
  const rpe=e&&e.rpe>=1&&e.rpe<=10&&mov>=60?Math.round(min*e.rpe):null;let hr=null,hrCov=0;
  if(mov>=60&&hrZones()){const h=hrTimes(A.pts);hrCov=h.tot/mov;if(h.tot&&hrCov>=.5)hr=Math.round(h.z.reduce((s,t,i)=>s+t/60*(i+1),0))}
  return {rpe,hr,min,esf:e,hrCov}}
/* sesiones válidas (sin duplicados) con su carga */
function trActs(){return perfActs().acts.filter(a=>a.ok).map(a=>{const r=load().find(x=>x.id===a.id);return {...a,r,L:trLoad(r)}})}
/* carga por día, días con actividad y días con actividad sin dato del método */
function trDays(S,m){const D={};S.forEach(a=>{const d=D[a.date]=D[a.date]||{v:0,n:0,miss:0,min:0};d.n++;d.min+=a.mov/60;if(a.L[m]==null)d.miss++;else d.v+=a.L[m]});return D}
const trSum=(D,a,b)=>{let v=0,n=0,miss=0;for(let d=parseYmd(a);d<parseYmd(b);d=addD(d,1)){const x=D[ymd(d)];if(x){v+=x.v;n+=x.n;miss+=x.miss}}return {v,n,miss}};
/* aguda = suma de los últimos 7 días; crónica = suma de los últimos 28 días ÷ 4 (promedio semanal). Ventanas que terminan en `end` (exclusivo) */
function trAC(D,end,first){const a=trSum(D,ymd(addD(parseYmd(end),-7)),end),c=trSum(D,ymd(addD(parseYmd(end),-28)),end),cov=x=>x.n?(x.n-x.miss)/x.n:1;
  const hist=first&&parseYmd(first)<=addD(parseYmd(end),-28);const okA=cov(a)>=.8,okC=hist&&cov(c)>=.8&&(c.n-c.miss)>=4;
  return {acute:okA?a.v:null,chronic:okC?c.v/4:null,ratio:okA&&okC&&c.v>0?a.v/(c.v/4):null,a,c,hist,okA,okC}}
/* estado orientativo: señales a partir de carga, frecuencia, RPE, sensaciones y rendimiento (nunca solo del pulso) */
function trState(m){m=m||trCfg.m;const S=trActs(),D=trDays(S,m),T=ymd(addD(parseYmd(ymd(new Date())),1)),first=S.length?S[0].date:null,ac=trAC(D,T,first),sig=[],info=[];
  const rec14=S.filter(a=>a.date>=ymd(addD(parseYmd(T),-15)));
  if(!rec14.length)return {m,S,D,ac,level:'nodata',sig,info,recs:['No hay salidas en las últimas 2 semanas: retoma de forma gradual, con salidas suaves al principio.'],first};
  const p7=trSum(D,ymd(addD(parseYmd(T),-14)),ymd(addD(parseYmd(T),-7))),cov=x=>x.n?(x.n-x.miss)/x.n:1;
  if(ac.okA&&cov(p7)>=.8&&p7.v>0){const ch=(ac.a.v-p7.v)/p7.v*100;if(ch>=30)sig.push({t:`La carga de los últimos 7 días subió ${Math.round(ch)} % respecto a los 7 anteriores.`,w:1});else if(ch<=-30)info.push(`La carga de los últimos 7 días bajó ${Math.round(-ch)} %: tendencia de menor carga.`);else info.push('La carga semanal se mantiene estable respecto a la semana anterior.')}
  if(ac.ratio!=null){if(ac.ratio>1.3)sig.push({t:`Tu carga reciente es ${nf(ac.ratio,1)} veces tu promedio habitual de 4 semanas.`,w:1});else if(ac.ratio<.8)info.push('Estás entrenando menos que tu promedio de 4 semanas.')}
  /* días consecutivos con salida, terminando hoy o ayer */
  let st=0;{let d=parseYmd(ymd(new Date()));if(!D[ymd(d)])d=addD(d,-1);while(D[ymd(d)]){st++;d=addD(d,-1)}}
  if(st>=4)sig.push({t:`Llevas ${st} días seguidos pedaleando.`,w:1});
  const L7=S.filter(a=>a.date>=ymd(addD(parseYmd(T),-7))),hard=L7.filter(a=>a.L.esf&&a.L.esf.rpe>=7).length;if(hard>=3)sig.push({t:`Acumulaste ${hard} sesiones exigentes (RPE ≥ 7) en 7 días.`,w:1});
  const R=S.filter(a=>a.L.esf&&a.L.esf.rpe),mean=L=>L.reduce((x,y)=>x+y,0)/L.length;
  if(R.length>=6){const u=R.slice(-3).map(a=>a.L.esf.rpe),pv=R.slice(-8,-3).map(a=>a.L.esf.rpe);if(mean(u)-mean(pv)>=1.5)sig.push({t:`El esfuerzo percibido está aumentando (RPE medio ${nf(mean(u),1)} en las 3 últimas frente a ${nf(mean(pv),1)}).`,w:1})}
  const E=k=>S.filter(a=>a.L.esf&&a.L.esf[k]).slice(-3).map(a=>a.L.esf[k]);
  {const x=E('rec');if(x.length>=2&&mean(x)<=2)sig.push({t:'Anotaste mala recuperación antes de tus últimas salidas.',w:1})}
  {const x=E('leg');if(x.length>=2&&mean(x)<=2)sig.push({t:'Anotaste piernas pesadas en tus últimas salidas.',w:1})}
  {const x=E('fat');if(x.length>=2&&mean(x)>=4)sig.push({t:'Terminaste tus últimas salidas con bastante cansancio.',w:1})}
  /* rendimiento: velocidad por pulsación (solo apoya, no decide) */
  {const H=S.filter(a=>a.hrAvg&&a.mov>=600).map(a=>a.dist/a.mov*3.6/a.hrAvg);if(H.length>=6){const d=(mean(H.slice(-3))-mean(H.slice(-8,-3)))/mean(H.slice(-8,-3))*100;if(d<=-5)sig.push({t:`Vas ${Math.round(-d)} % más lento por cada pulsación que antes (puede deberse también al recorrido o al clima).`,w:.5})}}
  const w=sig.reduce((x,y)=>x+y.w,0),noRpe=!S.some(a=>a.L[m]!=null);
  const level=(noRpe||!ac.okA)&&!sig.length?'insuf':w>=2?'fatiga':w>=1?'atencion':'estable';
  const recs=level==='insuf'?[m==='rpe'?'Anota el esfuerzo percibido (RPE) de todas tus salidas: con eso se calcula la carga y aparecen las orientaciones.':'Para la carga por pulso hace falta grabar con pulsómetro (y tener configuradas tus zonas).','Con datos incompletos no se dan orientaciones de carga; mientras tanto, mantén salidas de intensidad moderada.']
    :level==='fatiga'?['Considera una jornada de recuperación o una salida suave.','Evita aumentar la carga hasta que las sensaciones mejoren.','Revisa tu percepción de esfuerzo y tu descanso.']
    :level==='atencion'?['Evita aumentar bruscamente la carga esta semana.','Mantén entrenamiento moderado y observa tus sensaciones.']
    :['Mantén una progresión gradual: aumenta la carga semanal de a poco.'];
  return {m,S,D,ac,level,sig,info,recs,first,streak:st}}
const TR_LV={estable:['Estable','#2f9e5b'],atencion:['Atención','#e0a100'],fatiga:['Señales de fatiga acumulada','#d7263d'],insuf:['Datos insuficientes','#9aa3ab'],nodata:['Sin salidas recientes','#9aa3ab']};
function trOpen(){$('#trw').hidden=false;$('#trw').scrollTop=0;trRender()}
function trRender(){const box=$('#trB'),X=trState(),m=X.m,u=TR_M[m].u,S=X.S,D=X.D;
  if(!S.length){box.innerHTML='<div class="rvnone">📈<p>Todavía no hay salidas.<small>Cuando grabes o importes salidas, aquí verás tu carga de entrenamiento.</small></p></div>';return}
  const T=parseYmd(ymd(new Date())),nW={'4w':4,'12w':12,'26w':26,'52w':52}[trCfg.p]||12,a0=addD(T,-nW*7+1),aY=ymd(a0),bY=ymd(addD(T,1)),pa=ymd(addD(a0,-nW*7));
  const P=S.filter(a=>a.date>=aY),Pp=S.filter(a=>a.date>=pa&&a.date<aY),sm=L=>({v:L.reduce((x,a)=>x+(a.L[m]||0),0),min:L.reduce((x,a)=>x+a.mov/60,0),n:L.length,miss:L.filter(a=>a.L[m]==null).length});
  const cur=sm(P),prv=sm(Pp),days=Math.round((parseYmd(bY)-a0)/864e5),act=new Set(P.map(a=>a.date)).size,last=S[S.length-1];
  const chip=(k,v,n)=>`<button data-trc="${k}:${v}" aria-pressed="${trCfg[k]===v}">${n}</button>`,lv=TR_LV[X.level];
  const dif=(c,p,f)=>p?`<span class="pd">${c>=p?'▲':'▼'} ${Math.round(Math.abs(c-p)/p*100)} % (${f(Math.abs(c-p))} ${c>=p?'más':'menos'})</span>`:c?'<span class="pd">nuevo</span>':'';
  const tile=(l,v,sub)=>`<div class="pk"><small>${l}</small><b>${v}</b>${sub||''}</div>`;
  const miss=S.filter(a=>a.date>=ymd(addD(T,-27))&&a.L.rpe==null);
  box.innerHTML=`<div class="clfl"><span>Método</span>${chip('m','rpe','RPE × min')}${chip('m','hr','Pulso (zonas)')}</div>
   <div class="card trst" style="--lv:${lv[1]}"><h3><i class="trdot"></i>${lv[0]}</h3>
    ${X.sig.length?`<ul>${X.sig.map(x=>`<li>${x.t}</li>`).join('')}</ul>`:''}${X.info.length?`<ul class="trinfo">${X.info.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}
    <h4>Recomendaciones</h4><ul>${X.recs.map(x=>`<li>${x}</li>`).join('')}</ul>
    <p class="note">Orientación según tus registros, no un diagnóstico. Ante dolor, malestar o dudas, consulta a un profesional de la salud.</p></div>
   ${m==='rpe'&&miss.length?`<div class="card"><h3>Salidas sin esfuerzo anotado</h3><p class="note" style="margin-top:0">${miss.length} ${miss.length===1?'salida':'salidas'} de las últimas 4 semanas no tienen RPE y no suman carga (no se estima).</p><ul class="trls">${miss.slice(-6).reverse().map(a=>`<li><span>${esc(a.name)}<small>${a.date.split('-').reverse().join('/')} · ${fmtHrs(a.mov)}</small></span><button data-esf="${esc(a.id)}">Anotar</button></li>`).join('')}</ul></div>`:''}
   <div class="card"><h3>Carga aguda y crónica</h3>${X.ac.acute!=null?`<div class="pkpis">${tile('Aguda (7 días)',Math.round(X.ac.acute)+' '+u)}${tile('Crónica (prom. semanal 28 días)',X.ac.chronic!=null?Math.round(X.ac.chronic)+' '+u:'—')}${tile('Relación aguda / crónica',X.ac.ratio!=null?nf(X.ac.ratio,2):'—')}</div>`:'<p class="note">Faltan datos de carga en los últimos 7 días para calcularla.</p>'}
    ${X.ac.chronic==null?`<p class="note">${!X.ac.hist?'La carga crónica necesita al menos 4 semanas de historial.':'La carga crónica necesita que al menos el 80 % de las salidas de las últimas 4 semanas (y mínimo 4) tengan dato de carga.'}</p>`:`<p class="note">Relación &lt; 0,8: menos de lo habitual · 0,8–1,3: en línea con lo habitual · &gt; 1,3: por encima de lo habitual. Es una referencia orientativa que depende de que registres todas tus salidas; no es un límite de seguridad.</p>`}
    <div class="pchh"><small>Evolución (${u}, promedio semanal)</small></div><div class="pcfig" id="trAC"></div></div>
   <div class="clfl"><span>Período</span>${chip('p','4w','4 sem.')}${chip('p','12w','12 sem.')}${chip('p','26w','6 meses')}${chip('p','52w','1 año')}</div>
   <div class="pkpis">${tile('Última sesión',last.L[m]!=null?last.L[m]+' '+u:'sin dato',`<span class="pd">${last.date.split('-').reverse().join('/')}${last.L.esf&&last.L.esf.rpe?' · RPE '+last.L.esf.rpe:''}</span>`)}
     ${tile('Carga del período',Math.round(cur.v)+' '+u,dif(cur.v,prv.v,v=>Math.round(v)))}${tile('Últimos 7 días',Math.round(trSum(D,ymd(addD(T,-6)),bY).v)+' '+u)}${tile('Últimos 28 días',Math.round(trSum(D,ymd(addD(T,-27)),bY).v)+' '+u)}
     ${tile('Tiempo de entrenamiento',fmtHrs(cur.min*60),dif(cur.min,prv.min,v=>fmtHrs(v*60)))}${tile('Salidas',cur.n,dif(cur.n,prv.n,v=>v))}${tile('Días de descanso',days-act,`<span class="pd">de ${days} días</span>`)}${tile('Días seguidos ahora',X.streak||0)}</div>
   ${cur.miss?`<p class="note">${cur.miss} de ${cur.n} salidas del período no tienen dato para este método y no suman carga.</p>`:''}
   <div class="card"><div class="pchh"><h3>Carga por día</h3><small>${u}</small></div><div class="pcfig" id="trD"></div></div>
   <div class="card"><div class="pchh"><h3>Carga por semana</h3><small>${u}</small></div><div class="pcfig" id="trW"></div></div>
   <div class="card"><div class="pchh"><h3>Carga por mes</h3><small>${u}</small></div><div class="pcfig" id="trM"></div></div>
   <div class="card"><h3>Calendario</h3><div class="trcal" id="trCal"></div><p class="note">Más oscuro = más carga · gris = salida sin dato · vacío = descanso.</p></div>
   <div class="card"><h3>Distribución de intensidad</h3>${trInt(P)}</div>
   <div class="card"><div class="pchh"><h3>Esfuerzo percibido</h3><small>RPE por salida</small></div><div class="pcfig" id="trR"></div></div>
   <div class="card"><h3>Historial de recuperación</h3>${trHist(S)}</div>
   <div class="card"><h3>Cómo se calcula</h3><p class="note" style="margin-top:0"><b>RPE × min</b>: minutos en movimiento × esfuerzo percibido (1–10). <b>Pulso (zonas)</b>: minutos en cada zona cardíaca × número de la zona (TRIMP de Edwards), con tus zonas; solo si hay pulso en al menos la mitad del tiempo. Los dos métodos no se mezclan. Aguda = suma de 7 días; crónica = suma de 28 días ÷ 4. Las salidas sin dato no se estiman. Detalle en docs/CARGA.md.</p></div>`;
  requestAnimationFrame(()=>trCharts(X,a0,T))}
function trInt(P){const b=[0,0,0,0],n=['Suave (1–4)','Moderada (5–6)','Exigente (7–8)','Muy exigente (9–10)'],C=['#2f9e5b','#1a73e8','#e0a100','#d7263d'];let sin=0;
  P.forEach(a=>{const r=a.L.esf&&a.L.esf.rpe;if(!r){sin+=a.mov;return}b[r<=4?0:r<=6?1:r<=8?2:3]+=a.mov});const T=b.reduce((x,y)=>x+y,0);
  const rp=T?`<p class="note" style="margin-top:0">Por esfuerzo percibido (tiempo)</p><div class="hzbar">${b.map((v,i)=>v?`<i style="width:${v/T*100}%;background:${C[i]}"></i>`:'').join('')}</div><p class="note">${b.map((v,i)=>`<span class="zdot" style="background:${C[i]}"></span>${n[i]} ${Math.round(v/T*100)} %`).join(' · ')}${sin?` · sin RPE ${fmtHrs(sin)}`:''}</p>`:'<p class="note" style="margin-top:0">Sin RPE anotado en este período.</p>';
  const H=hrAgg(P.map(a=>a.r));return rp+`<p class="note">Por zonas cardíacas (módulo 2)</p>`+(H.with&&hrZones()?hzBarHtml(H.z,H.none):'<p class="note">Sin pulso en este período.</p>')}
function trHist(S){const L=S.filter(a=>a.L.esf).slice(-10).reverse();if(!L.length)return '<p class="note" style="margin-top:0">Aún no anotas sensaciones. Hazlo al terminar una salida o desde el menú ⋮ de cada salida (Esfuerzo percibido).</p>';
  const f=(k,v)=>v?ES_F[k][v]:null;return `<ul class="trls">${L.map(a=>{const e=a.L.esf,t=[e.rpe?'RPE '+e.rpe:null,f('leg',e.leg)&&'piernas '+f('leg',e.leg).toLowerCase(),f('rec',e.rec)&&'recuperación '+f('rec',e.rec).toLowerCase(),f('fat',e.fat)&&'cansancio '+f('fat',e.fat).toLowerCase()].filter(Boolean).join(' · ');
    return `<li><span>${esc(a.name)}<small>${a.date.split('-').reverse().join('/')} · ${t}${e.nota?' · “'+esc(e.nota)+'”':''}</small></span><button data-esf="${esc(a.id)}">Editar</button></li>`}).join('')}</ul>`}
function trCharts(X,a0,T){const m=X.m,u=TR_M[m].u,D=X.D,days=[];for(let d=new Date(a0);d<=T;d=addD(d,1))days.push(d);
  const dl=d=>d.getDate()+'/'+(d.getMonth()+1);
  if(days.length<=120)perfCol($('#trD'),days.map(d=>{const x=D[ymd(d)];return {l:dl(d),v:x?x.v:0,now:+d===+T,tip:`${dl(d)}: ${x?Math.round(x.v)+' '+u+(x.miss?' ('+x.miss+' sin dato)':''):'descanso'}`}}),u,7);else $('#trD').closest('.card').hidden=true;
  const W_=weeksIn(ymd(a0),ymd(addD(T,1)));perfCol($('#trW'),W_.map(w=>{const s=trSum(D,w,ymd(addD(parseYmd(w),7)));return {l:dl(parseYmd(w)),v:s.v,now:parseYmd(w)<=T&&addD(parseYmd(w),7)>T,tip:`Semana del ${dl(parseYmd(w))}: ${Math.round(s.v)} ${u} · ${s.n} salidas${s.miss?' ('+s.miss+' sin dato)':''}`}}),u,W_.length>16?4:1);
  const M_=monthsIn(ymd(addD(T,-364)),ymd(addD(T,1)));perfCol($('#trM'),M_.map(k=>{const d=parseYmd(k),s=trSum(D,k,ymd(new Date(d.getFullYear(),d.getMonth()+1,1)));return {l:MESC[d.getMonth()],v:s.v,now:d.getMonth()===T.getMonth()&&d.getFullYear()===T.getFullYear(),tip:`${MESC[d.getMonth()]} ${d.getFullYear()}: ${Math.round(s.v)} ${u}`}}),u,1);
  /* aguda y crónica día a día (solo días con ventanas válidas) */
  {const el=$('#trAC'),pts=[];for(const d of days){const r=trAC(D,ymd(addD(d,1)),X.first);pts.push({d,a:r.acute,c:r.chronic})}
   if(!pts.some(p=>p.a!=null||p.c!=null)){el.innerHTML='<p class="note">Sin datos suficientes en este período.</p>'}else{const W=el.clientWidth||320,H=160,L0=34,B0=22,T0=10,mx=niceMax(Math.max(1,...pts.map(p=>Math.max(p.a||0,p.c||0)))),x=i=>L0+(W-L0-6)*i/Math.max(1,pts.length-1),y=v=>H-B0-(H-B0-T0)*v/mx;
    const ln=(k,c,dash)=>{let o='',on=false;pts.forEach((p,i)=>{if(p[k]==null){on=false;return}o+=(on?'L':'M')+x(i).toFixed(1)+','+y(p[k]).toFixed(1);on=true});return o?`<path d="${o}" fill="none" stroke="${c}" stroke-width="2.2"${dash?' stroke-dasharray="5 4"':''}/>`:''};
    let o=perfAxes(W,H,L0,B0,T0,mx,u);const ev=Math.ceil(pts.length/6);pts.forEach((p,i)=>{if(i%ev===0)o+=`<text x="${x(i)}" y="${H-6}" text-anchor="middle" font-size="10.5" fill="var(--mute)">${dl(p.d)}</text>`});
    el.innerHTML=`<svg width="${W}" height="${H}" role="img" aria-label="Carga aguda y crónica">${o}${ln('c','#9aa3ab',true)}${ln('a',PERF_C)}</svg><p class="note"><span class="zdot" style="background:${PERF_C}"></span>Aguda (7 días) · <span class="zdot" style="background:#9aa3ab"></span>Crónica (promedio semanal de 28 días)</p>`}}
  /* RPE por salida */
  {const R=X.S.filter(a=>a.date>=ymd(a0)&&a.L.esf&&a.L.esf.rpe);const el=$('#trR');if(!R.length)el.innerHTML='<p class="note">Sin RPE anotado en este período.</p>';else perfCol(el,R.map(a=>({l:a.date.slice(8)+'/'+(+a.date.slice(5,7)),v:a.L.esf.rpe,tip:`${a.date.split('-').reverse().join('/')} · ${esc(a.name)}: RPE ${a.L.esf.rpe} (${RPE_L[a.L.esf.rpe]})`})),'',R.length>16?3:1)}
  trCalDraw(X)}
/* calendario por mes: un mes a la vez, con ‹ › para recorrer desde la primera salida hasta el mes actual */
let trCalM=null;
function trCalDraw(X){const el=$('#trCal');if(!el)return;X=X||trState();const D=X.D,u=TR_M[X.m].u,T=parseYmd(ymd(new Date())),cur=new Date(T.getFullYear(),T.getMonth(),1);
  const first=X.first?parseYmd(X.first):cur,f0=new Date(first.getFullYear(),first.getMonth(),1);
  if(!trCalM||trCalM>cur)trCalM=cur;if(trCalM<f0)trCalM=f0;
  const y=trCalM.getFullYear(),mo=trCalM.getMonth(),nd=new Date(y,mo+1,0).getDate(),lead=(new Date(y,mo,1).getDay()+6)%7;
  let mx=1,sv=0,n=0,act=0,miss=0;for(let d=1;d<=nd;d++){const x=D[ymd(new Date(y,mo,d))];if(x){mx=Math.max(mx,x.v);sv+=x.v;n+=x.n;act++;miss+=x.miss}}
  const past=+trCalM===+cur?T.getDate():nd,rest=past-act;
  let o=`<div class="trch"><button data-trm="-1" aria-label="Mes anterior"${+trCalM<=+f0?' disabled':''}>‹</button><b>${MESL[mo].replace(/^./,c=>c.toUpperCase())} ${y}</b><button data-trm="1" aria-label="Mes siguiente"${+trCalM>=+cur?' disabled':''}>›</button></div>`;
  o+='<div class="trcw">'+['L','M','M','J','V','S','D'].map(x=>`<b>${x}</b>`).join('')+'</div><div class="trcw">';
  for(let i=0;i<lead;i++)o+='<i class="pad"></i>';
  for(let d=1;d<=nd;d++){const dt=new Date(y,mo,d),x=D[ymd(dt)],fut=dt>T,today=+dt===+T;
    o+=`<i class="${fut?'fut':x?(x.v?'':'nd'):'rest'}${today?' hoy':''}" style="${x&&x.v?`background:color-mix(in srgb,${PERF_C} ${Math.round(25+75*x.v/mx)}%,transparent)`:''}" title="${d}/${mo+1}: ${x?(x.v?Math.round(x.v)+' '+u:'salida sin dato'):fut?'':'descanso'}">${d}</i>`;
    if((lead+d)%7===0&&d<nd)o+='</div><div class="trcw">'}
  o+='</div>';
  o+=`<p class="note trcs">${n?`${n} ${n===1?'salida':'salidas'} · ${Math.round(sv)} ${u}${miss?` · ${miss} sin dato`:''} · ${rest} ${rest===1?'día':'días'} de descanso`:'Sin salidas este mes'}</p>`;
  el.innerHTML=o}
/* registro de esfuerzo percibido (opcional, editable; no toca los datos grabados) */
let esId=null;
function esOpen(id){const r=load().find(x=>x.id===id);if(!r)return;esId=id;const e=r.esf||{};$('#esT').textContent=r.name;
  $('#esB').innerHTML=`<p class="note" style="margin-top:0">Todo es opcional. Puedes cambiarlo cuando quieras; la grabación de la salida no se modifica.</p>
   <h4>Esfuerzo percibido (RPE)</h4><div class="esg">${[1,2,3,4,5,6,7,8,9,10].map(v=>`<button data-esv="rpe:${v}" aria-pressed="${e.rpe===v}" title="${RPE_L[v]}">${v}</button>`).join('')}</div><p class="note" id="esRl">${e.rpe?RPE_L[e.rpe]:'1 = muy muy suave · 10 = máximo'}</p>
   ${Object.entries(ES_F).map(([k,L])=>`<h4>${L[0]}</h4><div class="esg es5">${[1,2,3,4,5].map(v=>`<button data-esv="${k}:${v}" aria-pressed="${e[k]===v}">${L[v]}</button>`).join('')}</div>`).join('')}
   <h4>Comentario</h4><textarea id="esN" rows="2" maxlength="300" placeholder="Cómo te sentiste, clima, molestias…">${esc(e.nota||'')}</textarea>
   <div class="row" style="margin-top:10px"><button class="pri" id="esOk">Guardar</button>${r.esf?'<button id="esDel">Borrar registro</button>':''}</div>`;
  $('#esw').hidden=false}
async function esPut(id,e){const all=load(),i=all.findIndex(x=>x.id===id);if(i<0)return false;const r={...all[i]};if(e)r.esf={...e,t:Date.now()};else delete r.esf;all[i]=r;const ok=await storeNow(all);renderRides();if(!$('#trw').hidden)trRender();if(!$('#infw').hidden)infRender();return ok}
$('#esw').addEventListener('click',async e=>{const b=e.target.closest('[data-esv]');if(b){const [k,v]=b.dataset.esv.split(':'),on=b.getAttribute('aria-pressed')==='true';b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));if(!on)b.setAttribute('aria-pressed','true');if(k==='rpe')$('#esRl').textContent=on?'1 = muy muy suave · 10 = máximo':RPE_L[+v];return}
  if(e.target.closest('#esOk')){const g=k=>{const x=$('#esB').querySelector(`[data-esv^="${k}:"][aria-pressed=true]`);return x?+x.dataset.esv.split(':')[1]:null},o={rpe:g('rpe'),leg:g('leg'),rec:g('rec'),fat:g('fat'),nota:$('#esN').value.trim()||null};
    Object.keys(o).forEach(k=>o[k]==null&&delete o[k]);const ok=await esPut(esId,Object.keys(o).length?o:null);$('#esw').hidden=true;toast(ok?'Registro guardado':'No se pudo guardar');return}
  if(e.target.closest('#esDel')){await esPut(esId,null);$('#esw').hidden=true;toast('Registro borrado');return}
  if(e.target.closest('#eswBack'))$('#esw').hidden=true});
$('#trwBack').onclick=()=>$('#trw').hidden=true;
$('#trw').addEventListener('click',e=>{const mb=e.target.closest('[data-trm]');if(mb){trCalM=new Date(trCalM.getFullYear(),trCalM.getMonth()+(+mb.dataset.trm),1);trCalDraw();return}const c=e.target.closest('[data-trc]');if(c){const [k,v]=c.dataset.trc.split(':');trCfg[k]=v;trSave();trRender();return}const f=e.target.closest('[data-esf]');if(f)esOpen(f.dataset.esf)});
/* registro rápido al guardar una salida */
$('#mDone').addEventListener('click',async e=>{const b=e.target.closest('[data-mdr]');if(b&&lastSavedRide){const v=+b.dataset.mdr,r=load().find(x=>x.id===lastSavedRide);await esPut(lastSavedRide,{...(r&&r.esf||{}),rpe:v});$('#mDone').querySelectorAll('[data-mdr]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('#mdRl').textContent=RPE_L[v]+' · guardado';return}
  if(e.target.closest('#mdEsf')&&lastSavedRide){$('#mDone').hidden=true;esOpen(lastSavedRide)}});
