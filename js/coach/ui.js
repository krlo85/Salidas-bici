/* BiciCleteam · Entrenador, parte 4: pantallas (Resumen, Calendario, Plan, Progreso, Objetivos, Perfil y Entrenador). Docs: docs/ENTRENADOR.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   Reutiliza: tarjetas .card/.pk/.pkpis, gráficos perfCol/perfLine (color por métrica con --perf-c = MC), zoneBars y hzTable (módulo 2),
   trOpen/esOpen (módulo 7), viewRide (salidas), goals/goalProgress (metas), hzOpen (zonas). */
let coTab='res',coCalV='w',coCalA=null,coCalSel=null,coProgP=12,coPrev=null;
const CO_TABS=[['res','Resumen'],['cal','Calendario'],['plan','Plan'],['prog','Progreso'],['chat','Entrenador'],['goal','Objetivos'],['prof','Perfil']];
const CO_STL={done:['Completada','var(--ok)'],det:['Realizada (salida detectada)','var(--ok)'],skip:['Omitida','#9aa3ab'],miss:['Sin hacer','#d7263d'],pend:['Pendiente','var(--m-spd)'],rest:['Descanso','#9aa3ab']};
const coIntC=ty=>ty==='descanso'?'#9aa3ab':ty==='rec'?'#9aa3ab':ty==='res'||ty==='largo'||ty==='b2b'?MC.alt:ty==='tempo'||ty==='fuerza'?MC.pw:ty==='evento'?'var(--route)':MC.hr;
function coOpen(tab){if(tab)coTab=tab;$('#cow').hidden=false;$('#cow').scrollTop=0;if(co.plan)coReviewRun(false);coRender()}
function coRender(){$('#coTabs').innerHTML=CO_TABS.map(([k,n])=>`<button data-co="tab:${k}"${coTab===k?' aria-current="page"':''}>${n}</button>`).join('');
  const b=$('#coB');try{b.innerHTML=({res:coHomeH,cal:coCalH,plan:coPlanH,prog:coProgH,chat:coChatH,goal:coGoalH,prof:coProfH}[coTab]||coHomeH)()}catch(e){b.innerHTML=`<div class="card"><p class="note">No se pudo mostrar esta sección (${esc(e.message)}). Tus datos no cambiaron.</p></div>`;console.error(e)}
  requestAnimationFrame(()=>{try{coAfter()}catch(e){}});const a=$('#coTabs [aria-current]');if(a)a.scrollIntoView({block:'nearest',inline:'center'})}
const coTag=(t,c)=>`<span class="cotag" style="--c:${c}">${esc(t)}</span>`;
const coEv=(ev,open)=>ev&&ev.length?`<details class="coev"${open?' open':''}><summary>Datos que lo respaldan</summary><ul>${ev.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></details>`:'';
const coAuto='<small class="coauto">Recomendación automatizada · reglas deportivas locales (no es IA generativa)</small>';
function coSesCard(s,RM,mini){const st=coSt(s,RM),L=CO_STL[st];
  return `<button class="coses${mini?' mini':''}" data-co="ses:${s.id}" style="--ic:${coIntC(s.ty)}"><i></i><span class="cosx"><b>${esc(s.ti)}</b><small>${coDate(s.date)}${s.min?' · '+fmtDur(s.min*60):''}${s.km?` · ${s.kmEst?'~':''}${s.km} km`:''}${s.env==='in'?' · rodillo':''}</small>${mini?'':`<small>${esc(s.hz||'')}</small>`}</span>${coTag(L[0]+(s.mod?' · modificada':''),L[1])}</button>`}

/* ---------- Resumen ---------- */
function coHomeH(){const A=coAnalyze(),ath=coAth(),P=co.plan,RM=coRides(A),T=parseYmd(ymd(new Date()));let H='';
  if(!coReady())H+=`<div class="card coob"><h3>Configura tu perfil deportivo</h3><p class="note">Con tu nivel, días y horas disponibles y tus objetivos, el entrenador arma un plan con tus datos reales. Lo que no sepas (FTP, umbral) se deja vacío: no se inventa.</p><button class="pri" data-co="tab:prof">Configurar perfil</button></div>`;
  /* 1. estado */
  const X=A.tr,lv=X?TR_LV[X.level]:['–','#9aa3ab'],Tn=coTrend(A),wk=P?P.weeks.filter(w=>w.a<=ymd(T)).slice(-1)[0]:null;
  H+=`<div class="card"><div class="hsec"><h3>Estado del entrenamiento</h3>${wk?`<small>Semana ${wk.n} de ${P.weeks.length} · ${CO_BLK[wk.b]}</small>`:''}</div>
    <div class="pkpis cokp"><div class="pk"><small>Carga y fatiga</small><b style="color:${lv[1]}">${esc(lv[0])}</b></div><div class="pk"><small>Tendencia</small><b>${{mejora:'▲ Mejora',baja:'▼ Baja',estable:'= Estable',insuf:'Sin datos'}[Tn.v]}</b></div>
    <div class="pk"><small>Horas · 4 semanas</small><b>${hT(A.w4.h)}</b></div><div class="pk"><small>Kilómetros · 4 semanas</small><b style="color:var(--m-spd)">${kmT(A.w4.km)}</b></div></div>
    <p class="note" style="margin:8px 0 0">${esc(Tn.t)}</p>${coEv(Tn.ev)}</div>`;
  /* 2. próxima sesión */
  const nx=coNext();H+=`<div class="card"><div class="hsec"><h3>Próxima sesión</h3></div>${nx?coSesCard(nx,RM)+`<p class="note" style="margin:8px 0 0">${esc(nx.obj)}</p>`:P?'<p class="note">No quedan sesiones pendientes. Crea un plan nuevo en «Plan».</p>':`<p class="note">Aún no tienes plan.</p><button class="pri" data-co="tab:plan">Crear plan</button>`}</div>`;
  /* 3. cumplimiento semanal */
  if(P){const W=coWeek(ymd(coMon(T)),A),pc=W.pcAll!=null?W.pcAll:0;H+=`<div class="card"><div class="hsec"><h3>Cumplimiento semanal</h3><small>${W.pl.length?`${W.done.length} de ${W.pl.length} sesiones · ${fmtDur(W.doMin*60)} de ${fmtDur(W.plMin*60)}`:P.start>ymd(T)?'el plan empieza el '+coDate(P.start):'sin sesiones esta semana'}</small></div>
    <div class="cobar"><i style="width:${Math.round(pc*100)}%"></i></div><div class="cowk">${[0,1,2,3,4,5,6].map(i=>{const d=ymd(addD(coMon(T),i)),L=P.ses.filter(s=>s.date===d&&s.ty!=='descanso'),st=L.length?coSt(L[0],RM):RM[d]?'det':'';
      return `<span class="${d===ymd(T)?'now':''}"><small>${CO_D3[(i+1)%7]}</small><i style="background:${st?CO_STL[st][1]:'transparent'};border-color:${L.length?coIntC(L[0].ty):'var(--line)'}"></i></span>`}).join('')}</div></div>`}
  /* 4. evolución */
  H+=`<div class="card"><div class="hsec"><h3>Evolución del rendimiento</h3><small>horas por semana</small></div><div class="pcfig" id="coHW" style="--perf-c:${MC.time};--perf-c2:${MC.time}"></div>${A.w4.v?`<p class="note" style="margin:6px 0 0">Velocidad media 4 semanas: <b style="color:var(--m-spd)">${nf(A.w4.v,1)} km/h</b>${A.w4.hr?` · pulso medio <b style="color:var(--m-hr)">${A.w4.hr} ppm</b>`:''}${A.w4.pw?` · potencia <b style="color:var(--m-pw)">${A.w4.pw} W</b>`:''}</p>`:''}</div>`;
  /* 5. recuperación */
  const R=coRecov(A),rc={si:['Recuperado','var(--ok)'],parcial:['Parcial','#e0a100'],no:['Con fatiga','#d7263d'],alarma:['No entrenes','#d7263d'],insuf:['Sin datos','#9aa3ab']}[R.v];
  H+=`<div class="card trst" style="--lv:${rc[1]}"><h3><i class="trdot"></i>Recuperación: ${rc[0]}</h3><p class="note" style="margin:0">${esc(R.t)}</p>${coEv(R.ev)}<button data-co="rep" style="width:100%;margin-top:8px">¿Cómo te sientes hoy?</button></div>`;
  /* 6. recomendación del entrenador y propuestas */
  const PR=co.props.filter(p=>p.st==='pend'),SW=coSW(A);
  H+=`<div class="card"><div class="hsec"><h3>Recomendación del entrenador</h3></div>${coAuto}`;
  if(PR.length)H+=PR.map(coPropH).join('');else{const w=SW.w[0];H+=`<p style="margin:8px 0 0">${esc(w?w.t+': '+(w.fix||''):'Mantén la regularidad y una progresión gradual.')}</p>${w?coEv(w.ev):''}`}
  H+=`<button data-co="tab:chat" style="width:100%;margin-top:8px">Conversar con el entrenador</button></div>`;
  /* 7 y 8. accesos */
  H+=`<div class="coacc"><button data-co="tab:cal"><b>Calendario</b><small>${P?P.ses.filter(s=>!s.x&&s.ty!=='descanso').length+' sesiones':'sin plan'}</small></button><button data-co="tab:goal"><b>Objetivos</b><small>${co.goal?esc(CO_GOALS[co.goal.type]||'')+(co.goal.date?' · '+coDate(co.goal.date):''):'sin objetivo'}</small></button></div>`;
  H+=`<p class="note comed">${CO_MED} El entrenador usa tus salidas guardadas (grabadas, iGPSPORT, FIT o GPX) y nunca cambia tu plan sin tu autorización.</p>`;
  return H}
function coPropH(p){return `<div class="coprop"><b>${esc(p.title)}</b><ul>${p.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>${p.changes.length?`<small>${p.changes.length} cambio${p.changes.length>1?'s':''} en tu plan: ${p.changes.map(c=>{const s=co.plan&&co.plan.ses.find(x=>x.id===c.sid);return s?esc(s.ti+' '+coDate(s.date))+' → '+esc(c.set.ty?CO_ST[c.set.ty].n:c.set.date?coDate(c.set.date):c.set.min!=null?fmtDur(r5(c.set.min)*60):''):''}).join(' · ')}</small>
  <div class="row"><button class="pri" data-co="pok:${esc(p.id)}">Aplicar</button><button data-co="pno:${esc(p.id)}">Descartar</button></div>`:`<div class="row"><button data-co="pno:${esc(p.id)}">Entendido</button></div>`}</div>`}

/* ---------- Calendario ---------- */
function coCalH(){const P=co.plan,A=coAnalyze(),RM=coRides(A),T=parseYmd(ymd(new Date()));if(!coCalA)coCalA=ymd(coMon(T));
  let H=`<div class="row cocalh"><div class="seg"><button data-co="calv:w"${coCalV==='w'?' aria-pressed="true"':''}>Semana</button><button data-co="calv:m"${coCalV==='m'?' aria-pressed="true"':''}>Mes</button></div>
    <button class="rvic" data-co="caln:-1" aria-label="Anterior">‹</button><button data-co="calt">Hoy</button><button class="rvic" data-co="caln:1" aria-label="Siguiente">›</button></div>`;
  if(!P)H+='<p class="note">Aún no hay plan: se muestran tus salidas reales. Crea un plan en «Plan».</p>';
  const dayH=d=>{const L=P?P.ses.filter(s=>s.date===d):[],used=L.some(s=>!s.x&&s.ty!=='descanso'),rd=(RM[d]||[]);
    return L.map(s=>coSesCard(s,RM,true)).join('')+(used?'':rd.map(a=>`<button class="coses mini" data-co="ride:${esc(a.id)}" style="--ic:var(--m-spd)"><i></i><span class="cosx"><b>${esc(a.name)}</b><small>${kmT(a.dist/1000)} · ${fmtDur(a.mov)}</small></span>${coTag(P?'Fuera de plan':'Salida','var(--m-spd)')}</button>`).join(''))||'<small class="note">Descanso</small>'};
  if(coCalV==='w'){const a=parseYmd(coCalA),W=P?coWeek(coCalA,A):null,wk=P&&P.weeks.find(w=>w.a===coCalA);
    H+=`<div class="hsec"><h3>Semana del ${a.getDate()}/${a.getMonth()+1}</h3><small>${wk?CO_BLK[wk.b]+' · objetivo '+fmtDur(wk.H*60):''}</small></div>`;
    if(W&&W.pl.length)H+=`<p class="note">Cumplimiento: ${W.done.length} de ${W.pl.length} sesiones · ${fmtDur(W.doMin*60)} de ${fmtDur(W.plMin*60)}</p>`;
    H+=`<div class="coweek">${[0,1,2,3,4,5,6].map(i=>{const d=ymd(addD(a,i)),x=parseYmd(d);return `<div class="coday${d===ymd(T)?' now':''}"><h4>${CO_DAYS[x.getDay()]} <small>${x.getDate()}/${x.getMonth()+1}</small></h4>${dayH(d)}</div>`}).join('')}</div>`}
  else{const a=parseYmd(coCalA),m0=new Date(a.getFullYear(),a.getMonth(),1),g0=coMon(m0),days=[];for(let d=g0;d<new Date(a.getFullYear(),a.getMonth()+1,1)||days.length%7;d=addD(d,1))days.push(d);
    H+=`<div class="hsec"><h3>${m0.toLocaleDateString('es-CL',{month:'long',year:'numeric'})}</h3></div><div class="comonth">${['L','M','M','J','V','S','D'].map(x=>`<b>${x}</b>`).join('')}${days.map(d=>{const k=ymd(d),L=P?P.ses.filter(s=>s.date===k&&s.ty!=='descanso'):[],rd=RM[k]||[];
      return `<button data-co="cald:${k}" class="${d.getMonth()!==m0.getMonth()?'out':''}${k===ymd(T)?' now':''}${k===coCalSel?' sel':''}"><span>${d.getDate()}</span>${L.map(s=>`<i style="background:${CO_STL[coSt(s,RM)][1]};outline:2px solid ${coIntC(s.ty)}"></i>`).join('')}${!L.length&&rd.length?'<i style="background:var(--m-spd)"></i>':''}</button>`}).join('')}</div>
      <p class="note colegend"><i style="background:var(--ok)"></i>completada <i style="background:var(--m-spd)"></i>pendiente o salida <i style="background:#d7263d"></i>sin hacer <i style="background:#9aa3ab"></i>omitida</p>`;
    if(coCalSel)H+=`<div class="coday"><h4>${coDate(coCalSel)}</h4>${dayH(coCalSel)}</div>`}
  if(P)H+=`<button data-co="extra" style="width:100%;margin-top:12px">Registrar sesión fuera de planificación</button>`;
  return H}

/* ---------- Plan ---------- */
function coPlanH(){const P=co.plan,ath=coAth();let H='';
  if(!coReady())return `<div class="card"><p class="note">Primero completa tu perfil deportivo (nivel, días y horas disponibles).</p><button class="pri" data-co="tab:prof">Ir al perfil</button></div>`;
  H+=`<div class="card"><h3>${P?'Crear un plan nuevo':'Crear plan'}</h3><p class="note">Se arma con tus salidas reales, tu disponibilidad (${ath.days.filter(d=>!ath.rest.includes(d)).map(d=>CO_D3[d]).join(', ')} · ${hT(ath.hrs)} por sesión${ath.long?' · día largo '+hT(ath.long):''}) y tu objetivo. Verás una vista previa antes de aceptarlo.</p>
    <div class="row" style="flex-wrap:wrap"><select id="coKind" class="sel" style="flex:1 1 100%">${Object.entries(CO_KINDS).map(([k,[n]])=>`<option value="${k}"${k==='date'&&!(co.goal&&co.goal.date)?' disabled':''}>${n}${k==='date'&&!(co.goal&&co.goal.date)?' (elige fecha en Objetivos)':''}</option>`).join('')}</select><button class="pri" data-co="gen" style="flex:1 1 100%">Vista previa</button></div></div>`;
  if(!P)return H;
  const A=coAnalyze(),RM=coRides(A);
  H+=`<div class="card"><div class="hsec"><h3>${esc((CO_KINDS[P.kind]||['Plan'])[0])}</h3><small>${coDate(P.start)} → ${coDate(P.end)}</small></div>
    <p class="note">${P.goal?'Objetivo: '+esc(CO_GOALS[P.goal.type]||'')+(P.goal.date?' · '+coDate(P.goal.date):'')+'. ':''}Volumen inicial ${fmtDur(P.base.min*60)}/semana (${P.base.src}) · disponibilidad ${fmtDur(P.avail*60)}/semana.</p>
    <ul class="cowhy">${P.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>
    <div class="coblocks">${P.weeks.map(w=>{const W=coWeek(w.a,A);return `<button data-co="wk:${w.a}" class="cob cob-${w.b}"><b>S${w.n}</b><small>${CO_BLK[w.b]}</small><small>${fmtDur(w.H*60)}</small>${W.pl.length&&w.a<=ymd(new Date())?`<em>${W.done.length}/${W.pl.length}</em>`:''}</button>`}).join('')}</div>
    <details class="coev"><summary>Bloques y criterios de cada semana</summary><ul>${P.weeks.map(w=>`<li><b>Semana ${w.n} · ${CO_BLK[w.b]}</b> (${fmtDur(w.H*60)}): ${esc(w.why)} ${esc(CO_BLK_D[w.b])}</li>`).join('')}</ul></details>
    <button data-co="del" class="red" style="width:100%;margin-top:10px">Eliminar plan</button></div>`;
  return H}
function coPreviewH(P){const n=P.ses.filter(s=>!s.x&&s.ty!=='descanso');
  return `<h3>Vista previa · ${esc(CO_KINDS[P.kind][0])}</h3><p class="note">${coDate(P.start)} → ${coDate(P.end)} · ${n.length} sesiones · ${n.filter(s=>CO_HARD.includes(s.ty)).length} exigentes · ${n.filter(s=>s.env==='in').length} en rodillo</p>
    <ul class="cowhy">${P.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>
    <div class="coblocks">${P.weeks.map(w=>`<span class="cob cob-${w.b}"><b>S${w.n}</b><small>${CO_BLK[w.b]}</small><small>${fmtDur(w.H*60)}</small></span>`).join('')}</div>
    <h4 style="margin:12px 0 6px">Primera semana</h4>${n.filter(s=>s.w===P.weeks[0].n||s.date<=ymd(addD(parseYmd(P.start),6))).map(s=>coSesCard(s,{},true)).join('')||'<p class="note">Sin sesiones esta semana.</p>'}
    ${co.plan?'<p class="note hzwarn">Aceptar reemplaza tu plan actual (las salidas guardadas no cambian).</p>':''}
    <div class="row" style="margin-top:10px"><button class="pri" data-co="acc">Aceptar plan</button><button data-co="mclose">Cancelar</button></div>`}

/* ---------- Progreso ---------- */
function coProgH(){const A=coAnalyze(),n=coProgP,T=parseYmd(ymd(new Date())),a=ymd(addD(coMon(T),-7*(n-1))),pa=ymd(addD(parseYmd(a),-7*n)),cur=coSum(A.S.filter(x=>x.date>=a)),prv=coSum(A.S.filter(x=>x.date>=pa&&x.date<a));
  const dl=(c,p)=>p?`<span class="pd ${c>=p?'up':'dn'}">${c>=p?'▲':'▼'} ${Math.abs(Math.round((c-p)/p*100))} %</span>`:'';
  const P=co.plan,W=P?weeksIn(a,ymd(addD(T,1))).map(w=>coWeek(w,A)).filter(w=>w.pl.length):[],cp=W.length?W.reduce((x,w)=>x+w.done.length,0)/Math.max(1,W.reduce((x,w)=>x+w.pl.filter(s=>s.date<=ymd(T)).length,0)):null;
  let H=`<div class="row"><div class="seg">${[8,12,26].map(k=>`<button data-co="pp:${k}"${n===k?' aria-pressed="true"':''}>${k} sem.</button>`).join('')}</div></div>
    <div class="pkpis cokp" style="margin-top:10px"><div class="pk"><small>Cumplimiento del plan</small><b>${cp!=null?coPct(Math.min(1,cp)):'–'}</b></div><div class="pk"><small>Horas</small><b>${hT(cur.h)}</b>${dl(cur.h,prv.h)}</div>
    <div class="pk"><small>Kilómetros</small><b style="color:var(--m-spd)">${kmT(cur.km)}</b>${dl(cur.km,prv.km)}</div><div class="pk"><small>Desnivel</small><b style="color:var(--m-alt)">${Math.round(cur.up).toLocaleString('es-CL')} m</b>${dl(cur.up,prv.up)}</div></div>
    <p class="note">Comparación con las ${n} semanas anteriores.</p>`;
  const fig=(id,t,c,u)=>`<div class="card"><div class="pchh"><h3>${t}</h3><small>${u}</small></div><div class="pcfig" id="${id}" style="--perf-c:${c};--perf-c2:${c}"></div></div>`;
  if(P)H+=`<div class="card"><div class="pchh"><h3>Cumplimiento semanal</h3><small>h hechas / planificadas</small></div><div id="coCmp" class="cocmp"></div></div>`;
  H+=fig('coPH','Horas entrenadas',MC.time,'h por semana')+fig('coPK','Kilómetros',MC.spd,'km por semana')+fig('coPU','Desnivel acumulado',MC.alt,'m por semana');
  const L=load().filter(r=>r.done&&r.date>=a),hz=hrZones()?hrAgg(L):null;H+=`<div class="card">${hz&&hz.tot?zoneBars(hz.z,'Distribución de intensidad',hz.none):'<h3>Distribución de intensidad</h3><p class="note">Sin datos de pulso o sin zonas configuradas en este período.</p>'}</div>`;
  H+=fig('coPHR','Frecuencia cardíaca media',MC.hr,'ppm por semana')+(A.S.some(x=>x.pwAvg)?fig('coPPW','Potencia media',MC.pw,'W por semana'):'')+fig('coPV','Velocidad media',MC.spd,'km/h por semana')+fig('coPL','Tendencia de carga',MC.pw,'UA por semana ('+(A.tr?TR_M[A.tr.m].n:'')+')');
  /* objetivos alcanzados */
  const G=[];if(typeof goals!=='undefined')goals.forEach(g=>{const v=goalProgress(g);G.push(`${GT[g.t][1]} ${GP[g.p]}: ${v>=g.v?'✓ cumplida':Math.round(v/g.v*100)+' %'}`)});
  if(co.goal&&CO_BREVET[co.goal.type]){const km=CO_BREVET[co.goal.type],hit=A.S.find(x=>x.dist/1000>=km*.97);G.push(`${CO_GOALS[co.goal.type]}: ${hit?'✓ hiciste '+kmT(hit.dist/1000)+' el '+hit.date:'aún no (salida más larga '+kmT(A.longAll)+')'}`)}
  P&&P.weeks.filter(w=>w.a<ymd(coMon(T))).forEach(w=>{const x=coWeek(w.a,A);if(x.pcAll!=null&&x.pcAll>=.8)G.push(`Semana ${w.n} (${CO_BLK[w.b]}): ✓ ${x.done.length}/${x.pl.length} sesiones`)});
  H+=`<div class="card"><h3>Objetivos alcanzados</h3>${G.length?`<ul class="cowhy">${G.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>`:'<p class="note">Aún no hay objetivos ni metas registrados.</p>'}</div>`;
  return H}

/* ---------- Objetivos ---------- */
function coGoalH(){const g=co.goal||{},ath=coAth(),E=g.type?coGoalEval(g):null;
  return `<div class="card"><h3>Objetivo principal</h3><div class="cof"><label>Objetivo<select id="coGT" class="sel">${Object.entries(CO_GOALS).map(([k,n])=>`<option value="${k}"${(g.type||ath.g1)===k?' selected':''}>${n}</option>`).join('')}</select></label>
    <label>Fecha objetivo (opcional)<input id="coGD" type="date" value="${esc(g.date||'')}" min="${ymd(new Date())}"></label></div>
    <div class="row" style="margin-top:8px"><button class="pri" data-co="gsave">Guardar y evaluar</button>${g.type?'<button data-co="gdel">Quitar objetivo</button>':''}</div></div>
    ${E?`<div class="card trst" style="--lv:${{ok:'var(--ok)',justo:'#e0a100',corto:'#d7263d',pasada:'#d7263d',sinfecha:'var(--m-spd)'}[E.v]}"><h3><i class="trdot"></i>Tiempo disponible</h3><p class="note" style="margin:0">${esc(E.t)}</p>${coEv(E.ev,true)}${g.date&&E.v!=='pasada'?'<button class="pri" data-co="gplan" style="width:100%;margin-top:8px">Crear plan hasta la fecha objetivo</button>':''}</div>`:''}
    ${CO_BREVET[g.type]?(()=>{const R=coReadyFor(CO_BREVET[g.type]);return `<div class="card"><h3>¿Preparado para ${CO_BREVET[g.type]} km?</h3><p class="note" style="margin:0">${esc(R.t)}</p>${coEv(R.ev)}<p class="note" style="margin:8px 0 0">Planificador de brevet (controles y tiempos) y alimentación inteligente: pendientes en BiciCleteam. Mientras, usa Ajustes → «Comer y beber» para los recordatorios en ruta.</p></div>`})():''}
    <div class="card"><h3>Objetivos secundarios</h3><div class="cochk">${Object.entries(CO_GOALS).filter(([k])=>!CO_BREVET[k]).map(([k,n])=>`<label><input type="checkbox" data-cog2="${k}"${ath.g2.includes(k)?' checked':''}> ${n}</label>`).join('')}</div></div>
    <div class="card"><h3>Metas de volumen</h3><p class="note">Tus metas de Performance (kilómetros, horas, desnivel por semana, mes o año) también cuentan como objetivos del entrenador.</p>
    ${typeof goals!=='undefined'&&goals.length?`<ul class="cowhy">${goals.map(x=>{const v=goalProgress(x);return `<li>${GT[x.t][1]} ${GP[x.p]}: ${nf(v,v<10?1:0)} / ${x.v} ${GT[x.t][0]}</li>`}).join('')}</ul>`:'<p class="note">Sin metas. Se agregan en Performance → Metas.</p>'}</div>`}

/* ---------- Perfil ---------- */
function coProfH(){const a=coAth(),src=(v,s)=>`<small class="cosrc ${v&&(s==='medido'||s==='ingresado')?'ok':''}">${v?s:'sin dato'}</small>`,num=(id,l,v,u,s,ph)=>`<label>${l}${s!=null?src(v,s):''}<span class="coin"><input id="${id}" type="number" step="any" inputmode="decimal" value="${v||''}" placeholder="${ph||''}"><i>${u}</i></span></label>`;
  const days=(id,sel)=>`<div class="codays" id="${id}">${[1,2,3,4,5,6,0].map(d=>`<button type="button" data-cod="${d}" aria-pressed="${sel.includes(d)}">${CO_D3[d]}</button>`).join('')}</div>`;
  return `<div class="card"><h3>Datos personales</h3><div class="cof">${num('coAge','Edad',a.age,'años','ingresado')}${num('coKg','Peso',a.kg,'kg','ingresado')}${num('coHt','Estatura',a.height,'cm','ingresado')}
    <label>Experiencia en ciclismo<select id="coExp" class="sel"><option value="">—</option>${Object.entries(CO_EXP).map(([k,n])=>`<option value="${k}"${a.exp===k?' selected':''}>${n}</option>`).join('')}</select></label>
    <label>Nivel deportivo<select id="coLvl" class="sel"><option value="">—</option>${Object.entries(CO_LVL).map(([k,n])=>`<option value="${k}"${a.lvl===k?' selected':''}>${n}</option>`).join('')}</select></label></div>
    <h4>Tipo de ciclismo</h4><div class="cochk">${Object.entries(CO_TYPE).map(([k,n])=>`<label><input type="checkbox" data-coty="${k}"${a.types.includes(k)?' checked':''}> ${n}</label>`).join('')}</div></div>
    <div class="card"><h3>Disponibilidad</h3><h4>Días disponibles para entrenar</h4>${days('coDays',a.days)}<h4>Días de descanso preferidos</h4>${days('coRest',a.rest)}
    <div class="cof">${num('coHrs','Horas por sesión',a.hrs,'h','','1,5')}${num('coLong','Horas del día largo (opcional)',a.long,'h','','3')}
    <label>Día largo<select id="coLD" class="sel"><option value="">Automático (fin de semana)</option>${[1,2,3,4,5,6,0].map(d=>`<option value="${d}"${a.longDay===d?' selected':''}>${CO_DAYS[d]}</option>`).join('')}</select></label>
    <label>Objetivo principal<select id="coG1" class="sel"><option value="">—</option>${Object.entries(CO_GOALS).map(([k,n])=>`<option value="${k}"${a.g1===k?' selected':''}>${n}</option>`).join('')}</select></label></div></div>
    <div class="card"><h3>Fisiología</h3><p class="note">Deja vacío lo que no sepas: el entrenador no inventa valores. Sin FC máxima se estima por edad (Tanaka) y se marca como estimada.</p>
    <div class="cof">${num('coHrM','FC máxima conocida',prof.hrSet?a.hrMax:'','ppm',a.hrMaxSrc,a.hrMaxSrc==='estimado'?a.hrMax+' (estimada)':'')}${num('coHrR','FC en reposo',a.hrRest,'ppm',a.hrRestSrc)}${num('coLt','Umbral de FC (si lo conoces)',a.lthr,'ppm',a.lthrSrc)}${num('coFtp','FTP (con potenciómetro)',a.ftp,'W',a.ftpSrc)}</div>
    <h4>Zonas de entrenamiento</h4>${hzTable(true)}${a.ftp?`<ul class="cowhy">${CO_PZ.map((_,i)=>`<li>${coPz(i)}</li>`).join('')}</ul>`:'<p class="note">Zonas de potencia: ingresa tu FTP para calcularlas.</p>'}
    <button data-co="hz" style="width:100%;margin-top:8px">Zonas cardíacas: método y ajustes</button></div>
    <button class="pri" data-co="psave" style="width:100%">Guardar perfil</button>
    <div class="card" style="margin-top:12px"><h3>Servicio de IA (opcional)</h3><p class="note">Sin servicio, el entrenador responde con reglas deportivas locales (sin conexión). Puedes conectar un servicio de IA propio: escribe su dirección https. La app no guarda claves; el servicio debe protegerlas. Solo se envían datos resumidos (sin recorridos).</p>
    <div class="cof"><label>Proveedor<select id="coAiM" class="sel">${Object.entries(CO_AI).map(([k,p])=>`<option value="${k}"${co.ai.mode===k?' selected':''}>${esc(p.n)}</option>`).join('')}</select></label><label>Dirección del servicio<input id="coAiU" type="url" placeholder="https://…" value="${esc(co.ai.url||'')}"></label></div>
    <button data-co="aisave" style="width:100%;margin-top:8px">Guardar servicio</button></div>`}

/* ---------- Entrenador (conversación) ---------- */
function coChatH(){const L=co.chat.slice(-40);
  return `<div class="cochat" id="coChat">${L.length?L.map(coMsgH).join(''):`<div class="comsg c"><p>Hola. Soy tu entrenador: respondo con tus salidas reales, tu perfil y tu plan, y te muestro los datos de cada conclusión.</p>${coAuto}</div>`}</div>
    <div class="cosug">${CO_HELP.map(q=>`<button data-coq="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form class="coform" id="coForm"><input id="coQ" autocomplete="off" maxlength="500" placeholder="Escribe tu pregunta…" aria-label="Pregunta al entrenador"><button class="pri" type="submit">Enviar</button></form>`}
function coMsgH(m){if(m.r==='u')return `<div class="comsg u"><p>${esc(m.txt)}</p></div>`;
  return `<div class="comsg c"><p>${esc(m.txt)}</p>${m.src==='ia'?`<small class="coauto ia">IA generativa · ${esc(m.prov)} · basada en tus datos</small>`:coAuto}${m.err?`<small class="coauto">${esc(m.err)}</small>`:''}${coEv(m.ev)}${(m.acts||[]).length?`<div class="row">${m.acts.map(a=>`<button data-co="${esc(a.a)}">${esc(a.l)}</button>`).join('')}</div>`:''}</div>`}

/* ---------- ventanas: sesión, reporte, sesión fuera de plan ---------- */
const coM=h=>{$('#coMB').innerHTML=h;$('#coM').hidden=false};
function coSesM(id){const s=co.plan&&co.plan.ses.find(x=>x.id===id);if(!s)return;const RM=coRides(),st=coSt(s,RM),rd=RM[s.date]||[];
  coM(`<h3>${esc(s.ti)}</h3><p class="note" style="margin:0 0 8px">${CO_DAYS[parseYmd(s.date).getDay()]} ${coDate(s.date).split(' ')[1]} · ${coTag(CO_STL[st][0],CO_STL[st][1])}${s.mod?' '+coTag('Modificada','#e0a100'):''}</p>
    <dl class="codl"><dt>Objetivo</dt><dd>${esc(s.obj)}</dd><dt>Duración estimada</dt><dd>${s.min?fmtDur(s.min*60):'—'}</dd>${s.km?`<dt>Distancia ${s.kmEst?'estimada':''}</dt><dd>${s.kmEst?'~':''}${s.km} km</dd>`:''}<dt>Intensidad</dt><dd>${esc(s.int)}</dd><dt>Zona cardíaca</dt><dd>${esc(s.hz||'—')}</dd>${s.pz?`<dt>Zona de potencia</dt><dd>${esc(s.pz)}</dd>`:''}<dt>Lugar</dt><dd>${s.env==='in'?'Indoor (rodillo)':'Outdoor'}</dd>
    <dt>Descripción</dt><dd>${esc(s.desc)}</dd><dt>Calentamiento</dt><dd>${esc(s.warm)}</dd><dt>Bloque principal</dt><dd>${esc(s.main)}</dd><dt>Recuperación</dt><dd>${esc(s.rec)}</dd><dt>Enfriamiento</dt><dd>${esc(s.cool)}</dd>
    ${s.orig?`<dt>Original</dt><dd>${coDate(s.orig.date)} · ${fmtDur(s.orig.min*60)} · ${esc(CO_ST[s.orig.ty].n)}${s.why?' — '+esc(s.why):''}</dd>`:''}${s.done?`<dt>Registro</dt><dd>${fmtDur(s.done.min*60)}${s.done.rpe?' · RPE '+s.done.rpe:''}${s.done.note?' · '+esc(s.done.note):''}</dd>`:''}</dl>
    ${rd.length?`<p class="note">Salida de ese día: ${rd.map(a=>`<button class="plink" data-co="ride:${esc(a.id)}">${esc(a.name)} (${kmT(a.dist/1000)}, ${fmtDur(a.mov)})</button>`).join(' ')}</p>`:''}
    ${s.ty!=='descanso'&&!s.x?`<div class="cof"><label>Fecha<input id="coSD" type="date" value="${s.date}"></label><label>Duración (min)<input id="coSM" type="number" inputmode="numeric" value="${s.min}"></label></div>
    <div class="row"><button data-co="smove:${s.id}">Guardar cambios</button></div>
    ${st==='pend'||st==='miss'||st==='det'?`<div class="cof"><label>Minutos realizados<input id="coSDM" type="number" inputmode="numeric" value="${rd.length?Math.round(rd.reduce((x,a)=>x+a.mov,0)/60):s.min}"></label><label>Esfuerzo (RPE 1–10)<input id="coSR" type="number" min="1" max="10" inputmode="numeric"></label></div>
      <div class="row"><button class="pri" data-co="sdone:${s.id}">Marcar completada</button><button data-co="sskip:${s.id}">Omitir</button></div>`:`<div class="row"><button data-co="spend:${s.id}">Volver a pendiente</button></div>`}`:''}
    <button data-co="mclose" style="width:100%;margin-top:8px">Cerrar</button>`)}
function coRepM(kind){coM(`<h3>¿Cómo te sientes?</h3><p class="note">Se usa para adaptar tus recomendaciones. ${CO_MED}</p>
  <div class="seg coseg" id="coRK">${[['bien','Bien'],['fatiga','Cansado'],['molestia','Molestia'],['enfermedad','Enfermo']].map(([k,n])=>`<button type="button" data-cork="${k}" aria-pressed="${(kind||'bien')===k}">${n}</button>`).join('')}</div>
  <label class="cof1">Nivel de fatiga (1 poca … 5 mucha)<input id="coRL" type="range" min="1" max="5" value="3"></label>
  <h4>Síntomas</h4><div class="cochk">${Object.entries(CO_SYM).map(([k,n])=>`<label><input type="checkbox" data-cosym="${k}"> ${n}</label>`).join('')}</div>
  <label class="cof1">Nota<input id="coRN" maxlength="300" placeholder="Opcional"></label>
  <div class="row" style="margin-top:10px"><button class="pri" data-co="rsave">Guardar</button><button data-co="mclose">Cancelar</button></div>`)}
function coExtraM(){coM(`<h3>Sesión fuera de planificación</h3><p class="note">Para lo que no quedó grabado (p. ej. rodillo sin GPS). Las salidas grabadas o importadas ya aparecen solas en el calendario.</p>
  <div class="cof"><label>Fecha<input id="coXD" type="date" value="${ymd(new Date())}" max="${ymd(new Date())}"></label><label>Tipo<select id="coXT" class="sel">${['res','rec','tempo','umbral','subidas','fuerza','largo'].map(k=>`<option value="${k}">${CO_ST[k].n}</option>`).join('')}</select></label>
  <label>Minutos<input id="coXM" type="number" inputmode="numeric" value="45"></label><label>Esfuerzo (RPE 1–10)<input id="coXR" type="number" min="1" max="10" inputmode="numeric"></label>
  <label>Lugar<select id="coXE" class="sel"><option value="in">Indoor (rodillo)</option><option value="out">Outdoor</option></select></label></div><label class="cof1">Nota<input id="coXN" maxlength="200"></label>
  <div class="row" style="margin-top:10px"><button class="pri" data-co="xsave">Registrar</button><button data-co="mclose">Cancelar</button></div>`)}

/* ---------- después de dibujar: gráficos ---------- */
function coAfter(){const A=coAnalyze(),T=parseYmd(ymd(new Date()));
  const ser=(n,f,u,tipF)=>weeksIn(ymd(addD(coMon(T),-7*(n-1))),ymd(addD(T,1))).map(w=>{const e=ymd(addD(parseYmd(w),7)),L=A.S.filter(a=>a.date>=w&&a.date<e),v=f(L,w,e),d=parseYmd(w);return {l:d.getDate()+'/'+(d.getMonth()+1),v,now:ymd(T)>=w&&ymd(T)<e,tip:`Semana del ${d.getDate()}/${d.getMonth()+1}: ${v==null?'sin datos':(tipF||(x=>nf(x,1)))(v)+' '+u}`}});
  if($('#coHW'))perfCol($('#coHW'),ser(8,L=>L.reduce((x,a)=>x+a.mov/3600,0),'h'),'h',1);
  if(coTab!=='prog')return;const n=coProgP,ev=n>12?2:1,s=coSum;
  perfCol($('#coPH'),ser(n,L=>L.reduce((x,a)=>x+a.mov/3600,0),'h'),'h',ev);perfCol($('#coPK'),ser(n,L=>s(L).km,'km'),'km',ev);perfCol($('#coPU'),ser(n,L=>s(L).up,'m',x=>Math.round(x)),'m',ev);
  perfLine($('#coPHR'),ser(n,L=>s(L).hr,'ppm',x=>Math.round(x)),'ppm',ev);if($('#coPPW'))perfLine($('#coPPW'),ser(n,L=>s(L).pw,'W',x=>Math.round(x)),'W',ev);perfLine($('#coPV'),ser(n,L=>s(L).v,'km/h'),'km/h',ev);
  if(A.tr){const m=A.tr.m;perfCol($('#coPL'),ser(n,(L,w,e)=>A.tr.S.filter(a=>a.date>=w&&a.date<e).reduce((x,a)=>x+(a.L[m]||0),0),'UA',x=>Math.round(x)),'UA',ev)}
  const c=$('#coCmp');if(c&&co.plan){const W=weeksIn(ymd(addD(coMon(T),-7*(n-1))),ymd(addD(T,1))).map(w=>({w,...coWeek(w,A)})).filter(w=>w.pl.length),mx=Math.max(1,...W.map(w=>Math.max(w.plMin,w.doMin)));
    c.innerHTML=W.length?W.map(w=>{const d=parseYmd(w.w);return `<div><small>${d.getDate()}/${d.getMonth()+1}</small><span><i class="pl" style="width:${w.plMin/mx*100}%"></i><i class="dn" style="width:${Math.min(w.doMin,mx)/mx*100}%"></i></span><b>${nf(w.doMin/60,1)}/${nf(w.plMin/60,1)} h</b></div>`}).join(''):'<p class="note">El plan aún no tiene semanas en este período.</p>'}}

/* ---------- eventos ---------- */
const coVal=id=>{const e=$(id);return e?e.value:''};
$('#cow').addEventListener('click',async e=>{const q=e.target.closest('[data-coq]');if(q){coTab='chat';await coSend(q.dataset.coq);return}
  const d=e.target.closest('[data-cod]');if(d){d.setAttribute('aria-pressed',d.getAttribute('aria-pressed')==='true'?'false':'true');return}
  const b=e.target.closest('[data-co]');if(!b)return;coAct(b.dataset.co)});
$('#coM').addEventListener('click',e=>{if(e.target.id==='coM'){$('#coM').hidden=true;return}const k=e.target.closest('[data-cork]');if(k){$('#coRK').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===k?'true':'false'));return}
  const b=e.target.closest('[data-co]');if(b)coAct(b.dataset.co)});
$('#cowBack').onclick=()=>{$('#cow').hidden=true;$('#coM').hidden=true;try{renderHome()}catch(e){}};
$('#cow').addEventListener('submit',e=>{if(e.target.id!=='coForm')return;e.preventDefault();const v=$('#coQ').value;$('#coQ').value='';coSend(v)});
$('#cow').addEventListener('change',e=>{const g=e.target.closest('[data-cog2]');if(g){const L=new Set(coAth().g2);g.checked?L.add(g.dataset.cog2):L.delete(g.dataset.cog2);coSetProf({g2:[...L]})}});
async function coSend(q){if(!String(q||'').trim())return;coTab='chat';const p=coAsk(q);coRender();const c=$('#coChat');if(c)c.insertAdjacentHTML('beforeend',`<div class="comsg u"><p>${esc(q)}</p></div><div class="comsg c wait"><p>…</p></div>`);
  await p;coRender();const c2=$('#coChat');if(c2&&c2.lastElementChild)c2.lastElementChild.scrollIntoView({block:'end'})}
function coAct(a){const [k,v]=a.split(/:(.*)/);const close=()=>{$('#coM').hidden=true};
  if(k==='tab'){coTab=v;coRender();$('#cow').scrollTop=0}
  else if(k==='mclose')close();
  else if(k==='ses')coSesM(v);
  else if(k==='ride'){close();$('#cow').hidden=true;viewRide(v)}
  else if(k==='tr')trOpen();else if(k==='hz')hzOpen();
  else if(k==='rep')coRepM(v==='alarm'?'enfermedad':v);else if(k==='extra')coExtraM();
  else if(k==='calv'){coCalV=v;coCalSel=null;coRender()}
  else if(k==='calt'){coCalA=ymd(coCalV==='w'?coMon(parseYmd(ymd(new Date()))):new Date());coCalSel=null;coRender()}
  else if(k==='caln'){const x=parseYmd(coCalA||ymd(new Date()));coCalA=ymd(coCalV==='w'?addD(coMon(x),7*+v):new Date(x.getFullYear(),x.getMonth()+ +v,1));coCalSel=null;coRender()}
  else if(k==='cald'){coCalSel=v;coRender()}
  else if(k==='wk'){coCalV='w';coCalA=v;coTab='cal';coRender()}
  else if(k==='pp'){coProgP=+v;coRender()}
  else if(k==='gen'){const P=coPlan(coVal('#coKind'));if(P.err)return toast(P.err);coPrev=P;coM(coPreviewH(P))}
  else if(k==='gplan'){const P=coPlan('date');if(P.err)return toast(P.err);coPrev=P;coM(coPreviewH(P))}
  else if(k==='acc'){if(coAccept(coPrev)){close();coPrev=null;coReviewRun(true);toast('Plan guardado');coTab='res';coRender()}else toast('No se pudo guardar el plan')}
  else if(k==='del'){if(confirm('¿Eliminar el plan? Tus salidas guardadas no cambian.')){co.plan=null;co.props=co.props.filter(p=>p.st!=='pend');coSave();coRender()}}
  else if(k==='pok'||k==='pno'){if(coDecide(v,k==='pok'))toast(k==='pok'?'Cambios aplicados al plan':'Propuesta descartada');coRender()}
  else if(k==='smove'){const s=co.plan.ses.find(x=>x.id===v),dt=coVal('#coSD'),m=+coVal('#coSM');if(!dt)return toast('Elige una fecha');if(!(m>=10&&m<=720))return toast('Duración entre 10 y 720 min');
    coEdit(v,{date:dt!==s.date?dt:undefined,min:m!==s.min?m:undefined});close();toast('Sesión actualizada');coRender()}
  else if(k==='sdone'){const r=+coVal('#coSR');if(r&&(r<1||r>10))return toast('El RPE va de 1 a 10');coEdit(v,{st:'done',dmin:+coVal('#coSDM'),rpe:r});close();toast('Sesión completada');coRender()}
  else if(k==='sskip'){coEdit(v,{st:'skip'});close();coRender()}
  else if(k==='spend'){coEdit(v,{st:'pend'});close();coRender()}
  else if(k==='xsave'){const m=+coVal('#coXM');if(!(m>=5&&m<=720))return toast('Minutos entre 5 y 720');coExtra({date:coVal('#coXD'),ty:coVal('#coXT'),min:m,rpe:+coVal('#coXR'),env:coVal('#coXE'),note:coVal('#coXN')});close();toast('Sesión registrada');coRender()}
  else if(k==='rsave'){const kind=($('#coRK [aria-pressed=true]')||{}).dataset?.cork||'bien',sym=[...document.querySelectorAll('[data-cosym]:checked')].map(x=>x.dataset.cosym);
    const r=coReport({kind,lvl:kind==='fatiga'?+coVal('#coRL'):0,sym,note:coVal('#coRN')});close();coReviewRun(true);
    if(r.alarm)coM(`<h3>No entrenes hoy</h3><p>Los síntomas que marcaste pueden ser de alarma. Consulta a un profesional de la salud. Ante dolor en el pecho, desmayo o falta de aire intensa, llama al 131 (SAMU).</p><p class="note">${CO_MED}</p><a class="btn red" href="tel:131">Llamar 131 · SAMU</a><button data-co="mclose" style="width:100%;margin-top:8px">Entendido</button>`);
    else toast('Registrado');coRender()}
  else if(k==='gsave'){const t=coVal('#coGT'),d=coVal('#coGD');if(d&&d<ymd(new Date()))return toast('La fecha ya pasó');co.goal={type:t,date:d||null,set:Date.now()};coSetProf({g1:t});toast('Objetivo guardado');coRender()}
  else if(k==='gdel'){co.goal=null;coSave();coRender()}
  else if(k==='goal'){co.goal={type:v,date:co.goal&&co.goal.type===v?co.goal.date:null,set:Date.now()};coSetProf({g1:v});coTab='goal';coRender();toast('Objetivo fijado: elige la fecha')}
  else if(k==='psave'){const pd=id=>[...$(id).querySelectorAll('[aria-pressed=true]')].map(x=>+x.dataset.cod),n=id=>coVal(id)===''?0:+String(coVal(id)).replace(',','.');
    const o={age:n('#coAge'),kg:n('#coKg'),height:n('#coHt'),exp:coVal('#coExp'),lvl:coVal('#coLvl'),types:[...document.querySelectorAll('[data-coty]:checked')].map(x=>x.dataset.coty),days:pd('#coDays'),rest:pd('#coRest'),
      hrs:n('#coHrs'),long:n('#coLong'),longDay:coVal('#coLD')===''?null:+coVal('#coLD'),g1:coVal('#coG1'),hrMax:n('#coHrM'),hrRest:n('#coHrR'),lthr:n('#coLt'),ftp:n('#coFtp')};
    const bad=o.age&&(o.age<10||o.age>100)?'Edad entre 10 y 100':o.kg&&(o.kg<30||o.kg>250)?'Peso entre 30 y 250 kg':o.height&&(o.height<120||o.height>230)?'Estatura entre 120 y 230 cm':o.hrs&&(o.hrs<.5||o.hrs>8)?'Horas por sesión entre 0,5 y 8':o.long&&(o.long<.5||o.long>16)?'Día largo entre 0,5 y 16 h':
      o.hrMax&&(o.hrMax<120||o.hrMax>230)?'FC máxima entre 120 y 230':o.hrRest&&(o.hrRest<30||o.hrRest>110)?'FC en reposo entre 30 y 110':o.lthr&&(o.lthr<90||o.lthr>220||o.hrMax&&o.lthr>=o.hrMax)?'Umbral entre 90 y 220 ppm y menor que la FC máxima':o.ftp&&(o.ftp<50||o.ftp>600)?'FTP entre 50 y 600 W':o.days.some(d=>o.rest.includes(d))&&o.days.filter(d=>!o.rest.includes(d)).length===0?'Deja al menos un día para entrenar':'';
    if(bad)return toast(bad);coSetProf(o);toast(coReady()?'Perfil guardado':'Perfil guardado. Faltan nivel, días u horas para crear un plan');coRender()}
  else if(k==='aisave'){const m=coVal('#coAiM'),u=coVal('#coAiU').trim();if(m!=='local'&&!/^https:\/\//.test(u))return toast('La dirección debe empezar con https://');co.ai={mode:m,url:u};coSave();toast('Servicio guardado')}}
/* Inicio: acceso y tarjeta de la próxima sesión; Performance: tarjeta del entrenador (extensión perfRegister) */
perfRegister({id:'coach',title:'Entrenador',order:5,html:()=>{const nx=coNext(),W=co.plan?coWeek(ymd(coMon(parseYmd(ymd(new Date()))))):null;
  return `<p class="note" style="margin:0 0 8px">${nx?'Próxima sesión: '+esc(coDate(nx.date)+' · '+nx.ti)+(nx.min?' · '+fmtDur(nx.min*60):''):co.plan?'Sin sesiones pendientes.':'Plan de entrenamiento con tus datos reales.'}${W&&W.pl.length?` · esta semana ${W.done.length}/${W.pl.length}`:''}</p><button class="pri" data-coopen="1" style="width:100%">Abrir entrenador</button>`},
  after:(c,el)=>{const b=el&&el.querySelector('[data-coopen]');if(b)b.onclick=()=>coOpen('res')}});
