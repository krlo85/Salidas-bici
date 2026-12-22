/* BiciCleteam · Modo brevet / salida larga PRO (módulo 9): pantallas
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/BREVET.md
   Pantallas (hoja #brw): Inicio · Salida · Tiempos · Comida y agua · Controles y descansos · En vivo · Informe · Historial.
   En vivo, además, el ciclocomputador tiene el perfil «Brevet» y una barra con «Comí», «Bebí», «Control» y «Descanso». */
let brCur=null,brTab='res',brSc='real';
const BR_TABS=[['res','Inicio'],['cfg','Salida'],['time','Tiempos'],['nut','Comida y agua'],['ctl','Controles y descansos'],['live','En vivo'],['rep','Informe'],['hist','Historial']];
const brB=()=>brCur&&brGet(brCur);
function brOpen(tab,id){if(id)brCur=id;if(!brB())brCur=(BR.active&&brGet(BR.active)?BR.active:(BR.list[BR.list.length-1]||{}).id)||null;brTab=tab||(brB()?'res':'hist');
  $('#brw').hidden=false;$('#brw').scrollTop=0;brRender()}
function brRender(){const B=brB(),box=$('#brB');$('#brT').textContent=B?B.name:'Modo brevet';
  $('#brTabs').innerHTML=BR_TABS.map(([k,n])=>`<button data-br="tab:${k}" aria-pressed="${brTab===k}"${!B&&k!=='hist'?' disabled':''}>${n}</button>`).join('');
  try{box.innerHTML=!B||brTab==='hist'?brHistH():{res:brResH,cfg:brCfgH,time:brTimeH,nut:brNutH,ctl:brCtlH,live:brLiveH,rep:brRepH}[brTab](B);brAfter(B)}
  catch(e){console.warn('brevet',e);box.innerHTML=`<p class="note">No se pudo mostrar esta sección: ${esc(e.message||e)}</p>`}
  const t=$('#brTabs').querySelector('[aria-pressed=true]');if(t)t.scrollIntoView({block:'nearest',inline:'center'})}
const brKp=(l,v,s,c)=>`<div class="pk"${c?` style="--br-c:${c}"`:''}><small>${l}</small><b${c?' class="brc"':''}>${v}</b>${s?`<small class="brsrc">${s}</small>`:''}</div>`;
const brAlH=a=>a.length?`<ul class="bral">${a.map(x=>`<li class="${x.lv}">${esc(x.t)}</li>`).join('')}</ul>`:'';
const brMg=m=>m==null?'sin límite':m>=0?`${brDur(m)} de margen`:`${brDur(-m)} fuera del límite`;
const brLvC={baja:MC.alt,media:MC.pw,alta:MC.hr};
function brRing(pct,col,txt,sub){const r=34,c=2*Math.PI*r,v=Math.max(0,Math.min(1,pct));return `<svg class="brring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line)" stroke-width="8"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c*v).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 42 42)"/><text x="42" y="41" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">${txt}</text><text x="42" y="56" text-anchor="middle" font-size="9" fill="var(--mute)">${sub||''}</text></svg>`}

/* ---------- Inicio ---------- */
function brResH(B){const P=['cons','real','opt'].map(s=>brPlan(B,s)),p=P[1],R=brReady(B),rt=brRoute(B),lim=p.lim;
  const mPct=lim?Math.max(0,Math.min(1,p.margin/lim*4)):1,mCol=p.margin==null?MC.spd:p.margin<0?MC.hr:p.margin<1800?MC.pw:MC.alt;
  return `<div class="card brhero"><div class="brhl">${brRing(mPct,mCol,lim?(p.margin>=0?'+':'−')+brDur(Math.abs(p.margin)).replace(' min','′').replace(' h ','h'):'—',lim?'margen':'sin límite')}</div><div class="brhr"><small>${B.kind==='brevet'?'Brevet':'Salida larga'} · ${esc(B.date||'')} ${esc(B.time||'')}</small>
    <h3>${nf(+B.km||0,0)} km · ↑${Math.round(p.Pr.up)} m</h3><p class="note">Llegada estimada <b>${brClock(p.t0,p.total)}</b> (realista) · ${brDur(p.total)} en total · ${nf(p.avg,1)} km/h en movimiento</p>
    <p class="note">${rt?'Ruta: '+esc(rt.name):'Sin ruta: perfil estimado con el desnivel y el terreno'}${lim?' · límite '+brDur(lim):''}</p></div></div>
  <div class="card"><h3>Escenarios</h3><div class="brsc">${P.map(x=>`<button data-br="sc:${x.sc}" class="brsx${x.sc==='real'?' on':''}"><small>${x.n}</small><b>${brClock(x.t0,x.total)}</b><span>${brDur(x.total)}</span><span class="${x.margin!=null&&x.margin<0?'bad':''}">${brMg(x.margin)}</span></button>`).join('')}</div>
    <p class="note">Calculado con tu velocidad ${esc(p.Pc.src)} en plano (${nf(p.Pc.flat,1)} km/h), la pendiente de cada tramo, la fatiga acumulada y las detenciones. Son estimaciones, no mediciones.</p>${brAlH(P[1].alerts)}</div>
  <div class="card"><h3>Preparación <small class="brtag">Evaluación automática · reglas locales, sin IA</small></h3><p><b class="brv ${R.v}">${esc(R.t)}</b></p><ul class="brev">${R.ev.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${R.rec.length?`<p class="note"><b>Recomendaciones</b></p><ul class="brev">${R.rec.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</div>
  ${typeof brBscH==='function'?brBscH(B):''}
  <div class="brgo"><button class="pri" data-br="go">${B.status==='live'&&brLive()?'Volver a la salida en vivo':'Salir en vivo'}</button><button data-br="tab:time">Ver tiempos por tramo</button></div>`}

/* ---------- Salida (configuración) ---------- */
function brCfgH(B){const R=load().filter(r=>r.track&&r.track.length>1).sort((a,b)=>(b.date||'').localeCompare(a.date||'')),o=(m,v)=>Object.entries(m).map(([k,n])=>`<option value="${k}"${k===v?' selected':''}>${n}</option>`).join('');
  const f=(id,l,inp)=>`<label class="brf"><span>${l}</span>${inp}</label>`,num=(k,v,a)=>`<input type="number" step="any" inputmode="decimal" id="brf-${k}" value="${v??''}" ${a||''}>`;
  return `<form class="card brform" data-br-form="cfg"><h3>Perfil predefinido</h3><div class="brpre">${[100,150,200,300,400,600,1000].map(k=>`<button type="button" data-br="pre:${k}" aria-pressed="${+B.km===k}">${k===100||k===150?k+' km':'BRM '+k}</button>`).join('')}</div>
    <p class="note">Los brevet (BRM) usan los tiempos límite del reglamento ACP. Los controles que agrega son sugeridos: cámbialos por los de tu organizador.</p>
    ${f('n','Nombre',`<input id="brf-name" value="${esc(B.name)}" maxlength="60">`)}
    ${f('k','Tipo',`<select id="brf-kind" class="sel">${o({brevet:'Brevet',larga:'Salida larga'},B.kind)}</select>`)}
    ${f('r','Ruta',`<select id="brf-route" class="sel"><option value="">Sin ruta (perfil estimado)</option>${R.map(r=>`<option value="${esc(r.id)}"${r.id===B.routeId?' selected':''}>${esc(r.name)} · ${nf(+r.km||0,0)} km${r.done?' (salida hecha)':''}</option>`).join('')}</select>`)}
    <p class="note">Una ruta de Planificar o importada (GPX) da el perfil real de cada tramo. Para importar un GPX: Planificar → Importar.</p>
    <div class="brg2">${f('km','Distancia (km)',num('km',B.km,'min="20" max="1300"'))}${f('up','Desnivel + (m)',num('up',B.up,'min="0"'))}
    ${f('d','Fecha',`<input type="date" id="brf-date" value="${esc(B.date||'')}">`)}${f('t','Hora de partida',`<input type="time" id="brf-time" value="${esc(B.time||'06:00')}">`)}
    ${f('l','Tiempo límite (h)',num('limitH',B.limitH,'min="0"'))}${f('s','Velocidad objetivo (km/h, en movimiento)',num('spd',B.spd))}
    ${f('fl','Velocidad en plano de referencia (km/h)',num('flat',B.flat,'placeholder="de tus salidas"'))}${f('sm','Detenciones máximas (min)',num('stopMax',B.stopMax))}
    ${f('lv','Nivel de exigencia',`<select id="brf-level" class="sel">${o(BR_LVL,B.level)}</select>`)}${f('te','Terreno',`<select id="brf-terrain" class="sel">${o(BR_TER,B.terrain)}</select>`)}
    ${f('c','Condiciones previstas',`<select id="brf-cond" class="sel">${o(BR_COND,B.cond)}</select>`)}${f('tp','Temperatura prevista (°C)',num('temp',B.temp))}</div>
    <div class="row"><button type="button" data-br="wx">Traer temperatura del pronóstico</button></div>
    <div class="row"><button class="pri" type="submit">Guardar</button></div></form>`}
function brCfgRead(B){const v=k=>$('#brf-'+k)?$('#brf-'+k).value:'',n=k=>v(k)===''?null:+v(k);
  const km=n('km');if(!(km>=20&&km<=1300)){toast('La distancia va de 20 a 1.300 km');return false}
  Object.assign(B,{name:v('name').trim()||B.name,kind:v('kind'),routeId:v('route')||null,km,up:n('up')||0,date:v('date'),time:v('time')||'06:00',limitH:n('limitH'),spd:n('spd'),flat:n('flat'),stopMax:n('stopMax'),level:v('level'),terrain:v('terrain'),cond:v('cond'),temp:n('temp')});
  B.nom=B.kind==='brevet'&&BR_FIN[km]?km:B.kind==='brevet'?Object.keys(BR_FIN).map(Number).filter(x=>x<=km).pop()||null:null;return true}

/* ---------- Tiempos ---------- */
function brTimeH(B){const p=brPlan(B,brSc);return `<div class="card"><div class="seg" role="group" aria-label="Escenario">${Object.entries(BR_SC).map(([k,s])=>`<button data-br="sc:${k}" aria-pressed="${brSc===k}">${s.n}</button>`).join('')}</div>
    <div class="pkpis brkp">${brKp('Llegada',brClock(p.t0,p.total),'calculada',MC.spd)}${brKp('Tiempo total',brDur(p.total),'calculado')}${brKp('En movimiento',brDur(p.mov),`${nf(p.avg,1)} km/h`)}${brKp('Detenciones',brDur(p.stops+p.short),`${brDur(p.stops)} planificadas + ${brDur(p.short)} breves`)}</div>
    ${p.lim?`<p class="note">Límite ${brDur(p.lim)} → <b>${brMg(p.margin)}</b>.</p>`:''}${brAlH(p.alerts)}
    <div class="pfig brfig" id="brProf"></div><p class="note">Perfil: ${p.Pr.src==='ruta'?'de la ruta':'estimado (sin ruta)'} · velocidad base ${esc(p.Pc.src)} (${nf(p.Pc.flat,1)} km/h en plano)${p.nightS>0?` · ${brDur(p.nightS)} de noche (algo más lento)`:''}.</p></div>
  <div class="card"><h3>Tramos</h3><div class="scroll"><table class="tb brtb"><thead><tr><th>Km</th><th>Dist.</th><th>↑ / ↓ m</th><th>Pend.</th><th>Vel.</th><th>Tiempo</th><th>Acum.</th><th>Hora</th><th>Exigencia</th></tr></thead><tbody>
    ${p.segs.map(s=>`<tr><td>${nf(s.a,0)}–${nf(s.b,0)}</td><td>${nf(s.dist,1)}</td><td>${Math.round(s.up)} / ${Math.round(s.dn)}</td><td>${nf(s.g,1)} %</td><td>${nf(s.v,1)}</td><td>${brDur(s.mov)}</td><td>${brDur(s.arr)}</td><td>${brClock(p.t0,s.arr)}</td><td><span class="brlv" style="--br-c:${brLvC[s.lvl]}">${s.lvl}</span></td></tr><tr class="brrec"><td colspan="9">${esc(s.eff)}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Velocidad en km/h en movimiento. Hora = llegada al final del tramo (sin la detención).</p></div>`}

/* ---------- Comida y agua ---------- */
function brNutH(B){const n=brNut(B),N=B.nut,all=[...Object.keys(BR_FOOD),...(N.custom||[]).map(c=>c.id)];
  return `<div class="card"><p class="note brdis">Recomendaciones deportivas ajustables, no indicaciones médicas. Cada persona tolera cantidades distintas: pruébalas en entrenamiento.</p>
    <h3>Alimentación</h3><div class="pkpis brkp">${brKp('Carbohidratos',n.cho+' g/h',esc(n.choSrc),MC.pw)}${brKp('Cada '+n.freq+' min',n.per+' g','por toma')}${brKp('Total del recorrido',nf(n.totCho,0)+' g',`${nf(n.awH,1)} h despierto`)}</div>
    ${n.mix.length?`<p class="note">Con lo que elegiste, para todo el recorrido: ${n.mix.map(m=>`<b>${m.n}</b> × ${esc(m.f.n)} (${m.f.cho} g)`).join(' · ')}.</p>`:''}${n.notes.map(t=>`<p class="note">${esc(t)}</p>`).join('')}
    <h3>Hidratación</h3><div class="pkpis brkp">${brKp('Líquido',n.ml+' ml/h',esc(n.mlSrc),MC.spd)}${brKp('Total',nf(n.totMl/1000,1)+' l','proyectado')}${brKp('Sodio',n.na+' mg/h',`${n.naL} mg por litro · ${n.T.v} °C (${esc(n.T.src)})`)}${brKp('Bidones',n.cap?nf(n.cap/1000,2)+' l':'—',n.cap?`alcanzan ${brDur(n.autH*3600)}`:'sin datos')}</div>
    <p class="note">Bebe unos sorbos cada ${n.drink} min (≈ ${Math.round(n.ml*n.drink/60)} ml).</p>${brAlH(n.alerts)}</div>
  <div class="card"><h3>Qué llevar en cada tramo</h3><div class="scroll"><table class="tb brtb"><thead><tr><th>Tramo</th><th>Tiempo</th><th>Carbohidratos</th><th>Líquido</th><th>Relleno</th></tr></thead><tbody>
    ${n.legs.map(l=>`<tr><td>${esc(l.a.n)} (km ${nf(l.a.km,0)}) → km ${nf(l.b.km,0)}</td><td>${brDur(l.h*3600)}</td><td>${l.cho} g</td><td>${nf(l.ml/1000,2)} l</td><td>${l.refill?`<span class="brlv" style="--br-c:${MC.hr}">rellenar (${nf(l.need,1)} cargas)</span>`:'—'}</td></tr>`).join('')}</tbody></table></div></div>
  <form class="card brform" data-br-form="nut"><h3>Ajustes</h3><div class="brg2">
    <label class="brf"><span>Tu tolerancia (g/h)</span><input type="number" step="any" id="brn-cho" value="${N.cho??''}" placeholder="sin definir"></label>
    <label class="brf"><span>Líquido (ml/h)</span><input type="number" step="any" id="brn-fluid" value="${N.fluid??''}" placeholder="automático"></label>
    <label class="brf"><span>Comer cada (min)</span><input type="number" step="any" id="brn-freq" value="${N.freq}"></label>
    <label class="brf"><span>Beber cada (min)</span><input type="number" step="any" id="brn-drink" value="${N.drink}"></label>
    <label class="brf"><span>Bidones</span><input type="number" step="1" id="brn-bottles" value="${N.bottles}"></label>
    <label class="brf"><span>Capacidad de cada bidón (ml)</span><input type="number" step="any" id="brn-bottleMl" value="${N.bottleMl}"></label></div>
    <h3>Lo que llevas</h3><div class="brchips">${all.map(k=>{const f=brFoodOf(B,k);return f?`<label class="brchip"><input type="checkbox" data-brfood="${esc(k)}"${(N.items||[]).includes(k)?' checked':''}><span class="brfn">${esc(f.n)}</span><small>${f.cho} g${f.ml?' · '+f.ml+' ml':''}</small>${f.own?`<button type="button" data-br="fdel:${esc(k)}" aria-label="Quitar ${esc(f.n)}">✕</button>`:''}</label>`:''}).join('')}</div>
    <div class="brfadd"><input id="brn-fn" placeholder="Alimento propio" maxlength="30"><input id="brn-fc" type="number" step="any" placeholder="g carbos" aria-label="Gramos de carbohidratos"><input id="brn-fm" type="number" step="any" placeholder="ml" aria-label="Mililitros (opcional)"><button type="button" data-br="fadd">Agregar</button></div>
    <div class="row"><button class="pri" type="submit">Guardar</button></div></form>`}

/* ---------- Controles y descansos ---------- */
function brCtlH(B){const p=brPlan(B,'real'),rt=brRoute(B),S=(+B.km||0)>=400||p.total>18*3600?brSleepScen(B):[];
  return `<div class="card"><h3>Controles</h3><div class="scroll"><table class="tb brtb brctl"><thead><tr><th>Km</th><th>Control</th><th>Llegada</th><th>Salida</th><th>Detención</th><th>Acum.</th><th>Faltan</th>${B.kind==='brevet'?'<th>Abre / cierra</th>':''}<th></th></tr></thead><tbody>
    ${p.ctl.map(r=>`<tr class="${r.late?'brbad':''}"><td>${nf(r.km,1)}</td><td>${esc(r.c.name||'')}${r.c.type!=='control'?`<small class="brsrc">${BR_CTT[r.c.type]||''}</small>`:''}</td><td>${brClock(p.t0,r.arr)}</td><td>${brClock(p.t0,r.dep)}</td><td>${Math.round(r.stop/60)} min</td><td>${brDur(r.dep)}</td><td>${nf(r.left,0)} km</td>${r.acp?`<td>${brClock(p.t0,r.acp.open*60)} / <b>${brClock(p.t0,r.acp.close*60)}</b></td>`:''}<td><button data-br="cedit:${r.c.id}" aria-label="Editar control del km ${nf(r.km,0)}">✎</button></td></tr>`).join('')||'<tr><td colspan="9">Sin controles.</td></tr>'}</tbody></table></div>
    ${B.kind==='brevet'?'<p class="note">Apertura y cierre según el reglamento ACP (velocidad máxima y mínima por tramo). Confírmalos con tu organizador.</p>':''}${brAlH(p.alerts.filter(a=>/cierre|abra|detenci/.test(a.t)))}
    <div class="row"><button data-br="cadd">Agregar control</button>${rt&&(rt.wps||[]).length?'<button data-br="cimp">Importar puntos de la ruta</button>':''}</div></div>
  <div class="card"><h3>Descansos y sueño</h3>${(B.rest||[]).length?`<ul class="brrest">${B.rest.slice().sort((a,b)=>a.km-b.km).map(r=>`<li><b>km ${nf(+r.km,0)}</b> · ${esc(r.name||'')} · ${r.min} min ${r.sleep?'(dormir)':''}<button data-br="redit:${r.id}" aria-label="Editar descanso">✎</button></li>`).join('')}</ul>`:'<p class="note">Sin descansos planificados.</p>'}
    <div class="row"><button data-br="radd">Agregar descanso o sueño</button></div>
    ${(+B.km||0)>=400||p.total>18*3600?`<h3>¿Cuándo llegas según cuánto duermas?</h3><table class="tb brtb"><thead><tr><th>Estrategia</th><th>Llegada</th><th>Total</th><th>Margen</th></tr></thead><tbody>${S.map(x=>`<tr><td>${esc(x.n)}</td><td>${hmT(x.end)}</td><td>${brDur(x.total)}</td><td class="${x.margin!=null&&x.margin<0?'bad':''}">${brMg(x.margin)}</td></tr>`).join('')}</tbody></table>`:''}
    <p class="note brdis">Si tienes microsueños, ves doble o te cuesta mantener la línea, detente en un lugar seguro y duerme: seguir pedaleando así es peligroso. Ninguna hora de llegada vale más que eso.</p></div>`}

/* ---------- En vivo ---------- */
function brLiveH(B){const L=brLive()===B?brNow(B):null,A=B.alerts||{},tg=(k,n)=>`<label class="brchip"><input type="checkbox" data-bralert="${k}"${A[k]?' checked':''}>${n}</label>`;
  const log=(B.log||[]).slice(-8).reverse();
  return `${L?brLiveBox(L):`<div class="card"><h3>Centro de control en vivo</h3><p class="note">Al salir, la navegación graba como siempre y el ciclocomputador muestra el perfil <b>Brevet</b>: llegada estimada, adelanto o atraso, próximo control y próxima comida, con botones grandes para anotar lo que comes y bebes. Usa la misma grabación y los mismos sensores: no hay una conexión aparte.</p>
    <div class="brgo"><button class="pri" data-br="go">${brRoute(B)?'Salir con la ruta «'+esc(brRoute(B).name)+'»':'Salir sin ruta (grabar)'}</button></div>${B.status==='live'?'<p class="note">El brevet quedó «en curso» pero no hay navegación activa. Al salir otra vez se retoma su registro.</p>':''}</div>`}
  <div class="card"><h3>Avisos</h3><div class="brchips">${tg('sound','Con voz y sonido')}${tg('food','Comer')}${tg('drink','Beber')}${tg('plan','Atraso sobre el plan')}${tg('ctl','Cierre de control')}</div></div>
  ${log.length?`<div class="card"><h3>Últimos registros</h3><ul class="brrest">${log.map(x=>`<li><b>${hmT(new Date(x.t))}</b> · ${brLogTx(x)}${x.km!=null?` · km ${nf(x.km,1)}`:''}</li>`).join('')}</ul></div>`:''}`}
function brLogTx(x){return esc({food:'Comida',drink:'Bebida',ctl_in:'Llegada a control',ctl_out:'Salida de control',rest_in:'Inicio de descanso',rest_out:'Fin de descanso',mech:'Problema mecánico',note:'Nota',sleepy:'Sueño'}[x.type]||x.type)+(x.item?': '+esc(x.item):'')+(x.cho?` (${x.cho} g)`:'')+(x.ml?` (${x.ml} ml)`:'')+(x.txt?' — '+esc(x.txt):'')}
function brLiveBox(X){const d=Math.round(X.diff/60),dc=d>10?MC.hr:d<-5?MC.alt:MC.spd;
  return `<div class="card brlive"><div class="pkpis brkp">${brKp('Recorrido',nf(X.km,1)+' km',`${Math.round(X.pct)} % · faltan ${nf(X.left,1)} km`,MC.spd)}${brKp('Vs. plan',(d>0?'+':'')+d+' min',d>0?'atrasado':'adelantado',dc)}${brKp('Llegada estimada',hmT(X.eta),'calculada con tu ritmo real')}
    ${brKp('Próximo control',X.nx?nf(X.nx.km-X.km,1)+' km':'—',X.nx?`llegas ${hmT(X.nxEta)}${X.nxClose?' · cierra '+hmT(X.nxClose):''}`:'')}${brKp('Vel. objetivo del tramo',nf(X.seg.v,1)+' km/h',X.nseg?`luego ${nf(X.nseg.v,1)} km/h (${X.nseg.lvl})`:'')}
    ${brKp('Comida',X.cho+' g',`objetivo ${X.choGoal} g · próxima ${hmT(X.nextF)}`,MC.pw)}${brKp('Bebida',X.ml+' ml',`objetivo ${X.mlGoal} ml · próxima ${hmT(X.nextD)}`,MC.spd)}</div></div>`}

/* ---------- Informe ---------- */
function brRepH(B){const X=brReport(B);
  if(!X){const R=load().filter(r=>r.done&&r.act&&(r.act.pts||[]).length>30).map(r=>({r,dd:Math.abs(parseYmd(r.date||'2000-01-01')-parseYmd(B.date||ymd(new Date())))})).sort((a,b)=>a.dd-b.dd).slice(0,12);
    return `<div class="card"><h3>Informe post-salida</h3><p class="note">Elige la salida hecha (grabada en el teléfono o importada desde iGPSPORT, FIT o GPX) para compararla con este plan. Si saliste en vivo, se une sola al guardar.</p>
      ${R.length?`<ul class="brpick">${R.map(({r})=>`<li><button data-br="link:${esc(r.id)}"><b>${esc(r.name)}</b><small>${esc(r.date||'')} · ${nf((+r.act.dist||0)/1000,1)} km${r.act.src?' · '+esc(r.act.src):''}</small></button></li>`).join('')}</ul>`:'<p class="note">Todavía no hay salidas hechas con recorrido.</p>'}</div>`}
  const M=X.M,u=(v,s)=>v!=null?v+s:'—';
  return `<div class="card"><h3>${esc(X.r.name)}</h3><p class="note">Datos medidos de la salida (motor único de métricas) frente al plan realista recalculado con tu hora real de partida.</p>
    <div class="pkpis brkp">${brKp('Distancia',nf(M.dist/1000,1)+' km','medida',MC.spd)}${brKp('Desnivel +',Math.round(M.up)+' m','origen: '+esc(M.upSrc||''),MC.alt)}${brKp('Tiempo total',brDur(M.elapsed),'plan '+brDur(X.pk.el)+(X.full?'':' (hasta el km '+nf(X.dmax,1)+')'))}${brKp('En movimiento',brDur(M.moving),'plan '+brDur(X.pk.mov))}
    ${brKp('Detenido',brDur(X.stopR),'plan '+brDur(X.stopP))}${brKp('Velocidad media',nf(M.moving>0?M.dist/M.moving*3.6:0,1)+' km/h','máx. '+nf(X.vmax,1)+' km/h',MC.spd)}${brKp('Pulso',u(X.hr.avg,' ppm'),X.hr.max?'máx. '+X.hr.max+' ppm':'sin sensor',MC.hr)}${brKp('Potencia',u(X.pw.avg,' W'),X.pw.max?'máx. '+X.pw.max+' W':'sin potenciómetro',MC.pw)}
    ${brKp('Cadencia',u(X.cad.avg,' rpm'),'',MC.cad)}${brKp('Comida',X.cho+' g',(B.log||[]).length?'registrada':'sin registros',MC.pw)}${brKp('Bebida',X.ml+' ml',(B.log||[]).length?'registrada':'sin registros',MC.spd)}${brKp('Objetivo',X.okLim?'Cumplido':X.full?'Fuera del límite':'No completado',X.full?(+B.limitH>0?'límite '+brDur(B.limitH*3600):'recorrido completo'):`${nf(X.dmax,1)} de ${nf(+B.km||0,0)} km`,X.okLim?MC.alt:MC.hr)}</div></div>
  <div class="card"><h3>Conclusiones <small class="brtag">automáticas · reglas locales</small></h3>${X.G.length?`<p class="note"><b>Fortalezas</b></p><ul class="brev">${X.G.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}${X.I.length?`<p class="note"><b>Dificultades y qué mejorar</b></p><ul class="brev">${X.I.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}${X.C.length?`<ul class="brev">${X.C.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
    <p class="note"><b>Después</b>: 2–3 días de recuperación activa (salidas cortas y suaves, Z1–Z2) por cada 200 km antes de volver a cargar.</p></div>
  ${X.fat?`<div class="card"><h3>Fatiga estimada: ${esc(X.fat.lv)}${X.fat.score!=null?' ('+X.fat.score+'/100)':''} <small class="brtag">estimación, no medición</small></h3><ul class="brev">${X.fat.ev.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:''}
  <div class="card"><h3>Gráficos</h3>${[['e','Perfil de elevación','m',MC.alt],['v','Velocidad','km/h',MC.spd],['hr','Frecuencia cardíaca','ppm',MC.hr],['cad','Cadencia','rpm',MC.cad],['pw','Potencia','W',MC.pw],['gap','Ritmo acumulado: real − plan','min',MC.grade]].map(([k,n,un])=>`<h4 class="brh4">${n}</h4><div class="pfig brfig" data-brch="${k}" data-un="${un}"></div>`).join('')}</div>
  <div class="card"><h3>Planificado vs real por tramo</h3><div class="scroll"><table class="tb brtb"><thead><tr><th>Km</th><th>Plan</th><th>Real</th><th>Diferencia</th><th>Vel. real</th></tr></thead><tbody>${X.segs.map(x=>`<tr><td>${nf(x.s.a,0)}–${nf(x.b,0)}</td><td>${brDur(x.pl)}</td><td>${brDur(x.el)}</td><td class="${x.d>5*60?'bad':x.d<-5*60?'good':''}">${x.d>0?'+':'−'}${brDur(Math.abs(x.d))}</td><td>${x.v?nf(x.v,1):'—'}</td></tr>`).join('')}</tbody></table></div>
    ${X.ctl.length?`<h4 class="brh4">Horarios de paso</h4><table class="tb brtb"><thead><tr><th>Km</th><th>Plan</th><th>Real</th>${B.kind==='brevet'?'<th>Cierre</th>':''}</tr></thead><tbody>${X.ctl.map(c=>`<tr><td>${nf(c.c.km,0)}</td><td>${brDur(c.plan)}</td><td>${brDur(c.real)}</td>${c.close!=null?`<td class="${c.real>c.close?'bad':''}">${brDur(c.close)}</td>`:''}</tr>`).join('')}</tbody></table>`:''}
    <div class="row"><button data-br="unlink">Elegir otra salida</button></div></div>`}

/* ---------- Historial ---------- */
function brHistH(){const L=BR.list.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return `<div class="card"><h3>Nuevo</h3><div class="brpre">${[200,300,400,600,1000].map(k=>`<button data-br="new:${k}">BRM ${k}</button>`).join('')}<button data-br="new:120">Salida larga</button></div></div>
  <div class="card"><h3>Historial de brevet</h3>${L.length?`<ul class="brpick">${L.map(B=>{const r=B.rideId&&load().find(x=>x.id===B.rideId),M=r&&rideMetrics(r);return `<li><button data-br="open:${B.id}"><b>${esc(B.name)}</b><small>${esc(B.date||'')} · ${nf(+B.km||0,0)} km · ${B.status==='done'||M?'Realizado'+(M?' en '+brDur(M.elapsed):''):B.status==='live'?'En curso':'Planificado'}</small></button><button data-br="del:${B.id}" aria-label="Borrar ${esc(B.name)}">✕</button></li>`}).join('')}</ul>`:'<p class="note">Aún no hay brevet ni salidas largas planificadas.</p>'}</div>`}

/* ---------- gráficos (SVG simples; los datos vienen de rideS y brPlan) ---------- */
function brLine(el,ser,col,un,ref){if(!el)return;const W=el.clientWidth||330,H=130,L0=36,B0=18,T0=8;const all=ser.concat(ref||[]).filter(p=>p[1]!=null);if(all.length<2){el.innerHTML='<p class="note">Sin datos para este gráfico.</p>';return}
  const x0=Math.min(...all.map(p=>p[0])),x1=Math.max(...all.map(p=>p[0]))||1;let y0=Math.min(...all.map(p=>p[1])),y1=Math.max(...all.map(p=>p[1]));if(y1-y0<1){y1+=1;y0-=1}
  const X=x=>L0+(W-L0-6)*(x-x0)/((x1-x0)||1),Y=y=>T0+(H-B0-T0)*(1-(y-y0)/(y1-y0)),pth=s=>{let o='',pen=false;s.forEach(p=>{if(p[1]==null){pen=false;return}o+=(pen?'L':'M')+X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1);pen=true});return o};
  const tk=[y0,(y0+y1)/2,y1].map(v=>`<text x="${L0-4}" y="${Y(v)+3}" text-anchor="end" font-size="10" fill="var(--mute)">${Math.round(v)}</text><line x1="${L0}" x2="${W-6}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`).join('');
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Gráfico en ${esc(un)}">${tk}${ref?`<path d="${pth(ref)}" fill="none" stroke="var(--mute)" stroke-dasharray="4 3" stroke-width="1.4"/>`:''}<path d="${pth(ser)}" fill="none" stroke="${col}" stroke-width="1.8"/><text x="${W-6}" y="${H-4}" text-anchor="end" font-size="10" fill="var(--mute)">km · ${esc(un)}</text></svg>`}
function brAfter(B){if(!B)return;
  if(brTab==='time'){const p=brPlan(B,brSc),P=p.Pr.P,st=Math.max(1,Math.floor(P.length/300));brLine($('#brProf'),P.filter((x,i)=>i%st===0).map(x=>[x[0]/1000,x[1]]),MC.alt,'m')}
  if(brTab==='rep'){const X=brReport(B);if(!X)return;const S=X.S,st=Math.max(1,Math.floor(S.length/400)),T=S.filter((x,i)=>i%st===0);
    const sm=(k)=>T.map((x,i)=>{const w=T.slice(Math.max(0,i-3),i+4).map(y=>y[k]).filter(v=>v!=null&&v>0);return [x.d/1000,w.length?w.reduce((a,b)=>a+b,0)/w.length:null]});
    document.querySelectorAll('[data-brch]').forEach(el=>{const k=el.dataset.brch,c={e:MC.alt,v:MC.spd,hr:MC.hr,cad:MC.cad,pw:MC.pw,gap:MC.grade}[k];
      if(k==='e')brLine(el,T.map(x=>[x.d/1000,x.e]),c,'m');else if(k==='gap'){const g=[];for(let km=0;km<=X.dmax;km+=Math.max(1,X.dmax/120))g.push([km,(X.tAt(km)-X.p.at(km).el)/60]);brLine(el,g,c,'min',[[0,0],[X.dmax,0]])}
      else brLine(el,sm(k),c,el.dataset.un)})}}

/* ---------- acciones ---------- */
function brModal(h){$('#brMB').innerHTML=h;$('#brM').hidden=false}
function brCtlM(B,c){c=c||{id:'',km:'',name:'',stop:10,type:'control'};brModal(`<form data-br-form="ctl" data-id="${c.id}"><h3>${c.id?'Editar control':'Nuevo control'}</h3>
  <label class="brf"><span>Kilómetro</span><input type="number" step="any" id="brc-km" value="${c.km}" required></label><label class="brf"><span>Nombre</span><input id="brc-name" value="${esc(c.name)}" maxlength="40"></label>
  <label class="brf"><span>Tipo</span><select id="brc-type" class="sel">${Object.entries(BR_CTT).map(([k,n])=>`<option value="${k}"${k===c.type?' selected':''}>${n}</option>`).join('')}</select></label><label class="brf"><span>Detención (min)</span><input type="number" step="any" id="brc-stop" value="${c.stop}"></label>
  <div class="row"><button class="pri" type="submit">Guardar</button>${c.id?`<button type="button" data-br="cdel:${c.id}">Quitar</button>`:''}<button type="button" data-br="mclose">Cancelar</button></div></form>`)}
function brRestM(B,r){r=r||{id:'',km:'',min:30,sleep:false,name:'Descanso'};brModal(`<form data-br-form="rest" data-id="${r.id}"><h3>${r.id?'Editar descanso':'Nuevo descanso'}</h3>
  <label class="brf"><span>Kilómetro</span><input type="number" step="any" id="brr-km" value="${r.km}" required></label><label class="brf"><span>Duración (min)</span><input type="number" step="any" id="brr-min" value="${r.min}"></label>
  <label class="brf"><span>Nombre</span><input id="brr-name" value="${esc(r.name||'')}" maxlength="40"></label><label class="brchip"><input type="checkbox" id="brr-sleep"${r.sleep?' checked':''}>Para dormir</label>
  <div class="row"><button class="pri" type="submit">Guardar</button>${r.id?`<button type="button" data-br="rdel:${r.id}">Quitar</button>`:''}<button type="button" data-br="mclose">Cancelar</button></div></form>`)}
/* importar los puntos de la ruta como controles: kilómetro por proyección sobre el recorrido */
function brImportWps(B){const r=brRoute(B);if(!r||!(r.wps||[]).length)return 0;const T=r.track;let n=0;const cd=[0];for(let i=1;i<T.length;i++)cd.push(cd[i-1]+hav(T[i-1],T[i]));
  const k=(+B.km||0)*1000/(cd[cd.length-1]||1),W=r.wps.map(normW);W.forEach((w,j)=>{if(j===0||j===W.length-1)return;let bi=0,bd=1e18;T.forEach((p,i)=>{const d=hav(p,[w.lat,w.lng]);if(d<bd){bd=d;bi=i}});
    const km=Math.round(cd[bi]*k/100)/10;if(!B.ctl.some(c=>Math.abs(c.km-km)<.5)){B.ctl.push({id:brId(),km,name:w.name||`Punto ${j}`,stop:10,type:'control'});n++}});return n}
/* desde el menú ⋯ de una ruta: abre el brevet que ya la usa o crea uno con su distancia, desnivel, fecha y hora */
function brFromRoute(id){const r=load().find(x=>x.id===id);if(!r)return;const ex=BR.list.find(b=>b.routeId===id&&b.status!=='done');if(ex)return brOpen('res',ex.id);
  const km=Math.round((+r.km||(r.act?r.act.dist/1000:0))*10)/10,nom=Object.keys(BR_FIN).map(Number).find(n=>Math.abs(km-n)<=n*.08);
  const B=brNew({km:nom||km,kind:nom?'brevet':'larga',name:r.name,routeId:id,up:Math.round(+r.up||0),...(!r.done&&r.date?{date:r.date,time:r.time||'06:00'}:{})});if(nom)B.km=km;
  B.ctl.forEach(c=>{if(c.km>km||c.name==='Llegada')c.km=km});BR.list.push(B);brSave();brOpen('cfg',B.id);toast(nom?`Brevet ${nom} km con la ruta «${r.name}»: revisa los controles`:'Salida larga creada con la ruta: revisa los datos')}
function brGo(B){if(!B)return;if(typeof nav!=='undefined'&&nav){if(brLive()!==B){if(BR.active&&BR.active!==B.id&&brLive())return toast('Hay otro brevet en curso');brStartLive(B)}$('#brw').hidden=true;ccCfg.prof='brevet';ccOpen();return}
  brStartLive(B);$('#brw').hidden=true;audioOn();const r=brRoute(B);ccCfg.prof='brevet';
  if(r&&r.track&&r.track.length>1){openRide(r.id);if(r.done){editId=null;saveDraft()}setTimeout(()=>{try{startNav(false)}catch(e){toast('Navegación: '+(e&&e.message||e))}setTimeout(()=>nav&&ccOpen(),200)},150)}
  else{startNav(true);setTimeout(()=>nav&&ccOpen(),200)}}
$('#brw').addEventListener('click',e=>{const b=e.target.closest('[data-br]');if(!b||b.disabled)return;const [k,v]=b.dataset.br.split(/:(.*)/),B=brB();
  if(k==='tab'){brTab=v;brRender();$('#brw').scrollTop=0}
  else if(k==='sc'){brSc=v;if(brTab!=='time')brTab='time';brRender()}
  else if(k==='new'){const n=brNew({km:+v,kind:BR_FIN[+v]?'brevet':'larga'});BR.list.push(n);brSave();brCur=n.id;brTab='cfg';brRender();toast('Creado: completa los datos de la salida')}
  else if(k==='open'){brCur=v;brTab='res';brRender()}
  else if(k==='del'){const x=brGet(v);if(x&&confirm(`¿Borrar «${x.name}»? Las salidas no se borran.`)){BR.list=BR.list.filter(y=>y.id!==v);if(BR.active===v)BR.active=null;if(brCur===v)brCur=null;brSave();brRender()}}
  else if(k==='pre'&&B){const km=+v,n=brNew({km,kind:BR_FIN[km]?'brevet':'larga'});if(!brCfgRead(B))return;Object.assign(B,{km,kind:n.kind,nom:n.nom,limitH:n.limitH,ctl:n.ctl,rest:n.rest,name:n.name});brSave();brRender();toast(`Perfil ${n.name}: tiempo límite y controles sugeridos`)}
  else if(k==='wx'&&B)brWx(B);
  else if(k==='go')brGo(B);
  else if(k==='bsc')brBscSend(B);else if(k==='bscfit')brBscSend(B,true);
  else if(k==='cadd')brCtlM(B);else if(k==='cedit')brCtlM(B,B.ctl.find(c=>c.id===v));
  else if(k==='cdel'){B.ctl=B.ctl.filter(c=>c.id!==v);brSave();$('#brM').hidden=true;brRender()}
  else if(k==='cimp'){const n=brImportWps(B);brSave();brRender();toast(n?`${n} puntos agregados como controles`:'No hay puntos nuevos para agregar')}
  else if(k==='radd')brRestM(B);else if(k==='redit')brRestM(B,B.rest.find(r=>r.id===v));
  else if(k==='rdel'){B.rest=B.rest.filter(r=>r.id!==v);brSave();$('#brM').hidden=true;brRender()}
  else if(k==='mclose')$('#brM').hidden=true;
  else if(k==='fadd'){const n=$('#brn-fn').value.trim(),c=+$('#brn-fc').value;if(!n||!(c>=0))return toast('Escribe el nombre y los gramos de carbohidratos');B.nut.custom=B.nut.custom||[];const id='c'+brId();B.nut.custom.push({id,n,cho:c,ml:+$('#brn-fm').value||0});B.nut.items.push(id);brSave();brRender()}
  else if(k==='fdel'){B.nut.custom=(B.nut.custom||[]).filter(c=>c.id!==v);B.nut.items=B.nut.items.filter(x=>x!==v);brSave();brRender()}
  else if(k==='link'){B.rideId=v;B.status='done';brSave();brRender()}
  else if(k==='unlink'){B.rideId=null;if(B.status==='done')B.status='plan';brSave();brRender()}});
$('#brM').addEventListener('click',e=>{if(e.target.id==='brM'){$('#brM').hidden=true;return}const b=e.target.closest('[data-br]');if(b){const B=brB(),[k,v]=b.dataset.br.split(/:(.*)/);
  if(k==='mclose')$('#brM').hidden=true;else if(k==='cdel'){B.ctl=B.ctl.filter(c=>c.id!==v);brSave();$('#brM').hidden=true;brRender()}else if(k==='rdel'){B.rest=B.rest.filter(r=>r.id!==v);brSave();$('#brM').hidden=true;brRender()}}});
document.addEventListener('submit',e=>{const f=e.target.closest('[data-br-form]');if(!f)return;e.preventDefault();const B=brB();if(!B)return;const t=f.dataset.brForm;
  if(t==='cfg'){if(!brCfgRead(B))return;brSave();toast('Salida guardada');brTab='res';brRender()}
  else if(t==='nut'){const n=k=>{const v=$('#brn-'+k).value;return v===''?null:+v};Object.assign(B.nut,{cho:n('cho'),fluid:n('fluid'),freq:Math.max(5,n('freq')||20),drink:Math.max(5,n('drink')||15),bottles:Math.max(0,Math.round(n('bottles')||0)),bottleMl:Math.max(0,n('bottleMl')||0)});
    B.nut.items=[...document.querySelectorAll('[data-brfood]')].filter(x=>x.checked).map(x=>x.dataset.brfood);brSave();toast('Plan de comida y agua guardado');brRender()}
  else if(t==='ctl'){const km=+$('#brc-km').value;if(!(km>0&&km<=(+B.km||0)+.01))return toast('El kilómetro debe estar dentro del recorrido');const o={km,name:$('#brc-name').value.trim()||'Control',type:$('#brc-type').value,stop:Math.max(0,+$('#brc-stop').value||0)};
    const c=f.dataset.id&&B.ctl.find(x=>x.id===f.dataset.id);if(c)Object.assign(c,o);else B.ctl.push({id:brId(),...o});brSave();$('#brM').hidden=true;brRender()}
  else if(t==='rest'){const km=+$('#brr-km').value;if(!(km>0&&km<(+B.km||0)))return toast('El kilómetro debe estar dentro del recorrido');const o={km,min:Math.max(0,+$('#brr-min').value||0),name:$('#brr-name').value.trim()||'Descanso',sleep:$('#brr-sleep').checked};
    const r=f.dataset.id&&B.rest.find(x=>x.id===f.dataset.id);if(r)Object.assign(r,o);else B.rest.push({id:brId(),...o});brSave();$('#brM').hidden=true;brRender()}});
$('#brw').addEventListener('change',e=>{const B=brB();if(!B)return;const a=e.target.closest('[data-bralert]');if(a){B.alerts[a.dataset.bralert]=a.checked;brSave();return}
  if(e.target.id==='brf-route'){const r=load().find(x=>x.id===e.target.value);if(r){$('#brf-km').value=Math.round((+r.km||(r.act?r.act.dist/1000:0))*10)/10;$('#brf-up').value=Math.round(+r.up||0)}}});
async function brWx(B){const r=brRoute(B);if(!r||!r.track||!r.track.length)return toast('Elige una ruta para consultar el pronóstico');
  const days=Math.round((parseYmd(B.date)-parseYmd(ymd(new Date())))/864e5);if(days<0||days>15)return toast('El pronóstico llega hasta 16 días');
  try{const F=await pgForecast(r);const p=brPlan(B,'real'),i=F.H.time.indexOf(`${B.date}T${pad(p.t0.getHours())}:00`);if(i<0)throw 0;const n=Math.min(F.H.time.length-i,Math.max(1,Math.ceil(p.total/3600)));
    const T=F.H.temperature_2m.slice(i,i+n),avg=T.reduce((a,b)=>a+b,0)/T.length;$('#brf-temp').value=Math.round(avg);toast(`Pronóstico: ${Math.round(Math.min(...T))}–${Math.round(Math.max(...T))} °C, promedio ${Math.round(avg)} °C (Open-Meteo)`)}
  catch(e){toast('No se pudo consultar el pronóstico')}}
$('#brBack').onclick=()=>{$('#brw').hidden=true};

/* ---------- ciclocomputador: barra de registro rápido (los datos del perfil «Brevet» están en brevet.js) ---------- */
function brCcTick(){const bar=$('#ccBv');if(!bar)return;const B=brLive();bar.hidden=!B;if(!B)return;
  if(!bar.dataset.on){bar.dataset.on='1';bar.innerHTML=[['food','Comí'],['drink','Bebí'],['ctl','Control'],['rest','Parada'],['sleepy','Sueño']].map(([k,n])=>`<button data-brq="${k}">${n}</button>`).join('')}
  const r=[...(B.log||[])].reverse(),inC=r.find(x=>x.type==='ctl_in'||x.type==='ctl_out'),inR=r.find(x=>x.type==='rest_in'||x.type==='rest_out');
  const bc=bar.querySelector('[data-brq=ctl]'),br=bar.querySelector('[data-brq=rest]'),c1=!!(inC&&inC.type==='ctl_in'),r1=!!(inR&&inR.type==='rest_in');
  bc.textContent=c1?'Salgo':'Control';bc.classList.toggle('on',c1);br.textContent=r1?'Sigo':'Parada';br.classList.toggle('on',r1)}
function brQuick(k){const B=brLive();if(!B)return;const r=[...(B.log||[])].reverse();
  if(k==='food'||k==='drink'){const ids=k==='drink'?['agua','iso',...(B.nut.items||[]).filter(x=>{const f=brFoodOf(B,x);return f&&f.ml>0&&x!=='iso'})]:(B.nut.items||[]).filter(x=>x!=='agua');
    $('#brQB').innerHTML=`<h3>${k==='food'?'¿Qué comiste?':'¿Qué bebiste?'}</h3><div class="brqg">${ids.map(x=>{const f=brFoodOf(B,x);return f?`<button data-brqi="${esc(x)}" data-brqt="${k}">${esc(f.n)}<small>${f.cho} g${f.ml?' · '+f.ml+' ml':''}</small></button>`:''}).join('')}${k==='drink'?`<button data-brqi="sorbos" data-brqt="drink">Unos sorbos<small>≈ 150 ml</small></button>`:''}</div><div class="row"><button data-brqx>Cancelar</button></div>`;$('#brQ').hidden=false;return}
  if(k==='ctl'){const last=r.find(x=>x.type==='ctl_in'||x.type==='ctl_out'),t=last&&last.type==='ctl_in'?'ctl_out':'ctl_in';brLog(t);toast(t==='ctl_in'?'Llegada a control anotada':'Salida de control anotada')}
  else if(k==='rest'){const last=r.find(x=>x.type==='rest_in'||x.type==='rest_out'),t=last&&last.type==='rest_in'?'rest_out':'rest_in';brLog(t);toast(t==='rest_in'?'Descanso anotado':'Fin del descanso anotado')}
  else if(k==='sleepy'){brLog('sleepy');$('#brQB').innerHTML=`<h3>Tienes sueño</h3><p>Detente en un lugar seguro y duerme 15–20 minutos. Si tienes microsueños o te cuesta mantener la línea, <b>no sigas pedaleando</b>: ninguna hora de llegada vale más que tu seguridad.</p><div class="row"><button class="pri" data-brqrest>Anotar descanso</button><button data-brqx>Cerrar</button></div>`;$('#brQ').hidden=false}
  brCcTick();ccTick()}
$('#ccBv').addEventListener('click',e=>{const b=e.target.closest('[data-brq]');if(b)brQuick(b.dataset.brq)});
$('#brQ').addEventListener('click',e=>{const B=brLive();if(e.target.id==='brQ'||e.target.closest('[data-brqx]')){$('#brQ').hidden=true;return}
  if(e.target.closest('[data-brqrest]')){brLog('rest_in');$('#brQ').hidden=true;toast('Descanso anotado');brCcTick();return}
  const b=e.target.closest('[data-brqi]');if(!b||!B)return;const id=b.dataset.brqi,f=id==='sorbos'?{n:'Sorbos',cho:0,ml:150}:brFoodOf(B,id);
  brLog(b.dataset.brqt,{item:f.n,cho:f.cho||0,ml:f.ml||0});$('#brQ').hidden=true;toast(`Anotado: ${f.n}`);ccTick()});
