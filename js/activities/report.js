/* BiciCleteam · informe de la salida: reúne en una hoja lo que ya calculan los demás módulos y una conclusión con reglas locales (módulo 6, 2026-12-24)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* No calcula métricas propias ni guarda nada: totales de rideMetrics/perfActs, récords de rcHist, tramos de sgAll, subidas de clAll, mismo
   recorrido de cmSim, carga de trLoad/trAC, zonas de zoneTimes y desacoplamiento de dcRide. Sirve para cualquier salida hecha.
   Todo se compara con las salidas ANTERIORES a esa: el informe de una salida antigua dice cómo te fue en ese momento. */
let infId=null,infJob=0;
const infAvg=(L,f)=>{const v=L.map(f).filter(x=>x!=null&&isFinite(x)&&x>0);return v.length>=3?v.reduce((a,b)=>a+b,0)/v.length:null},infSg=(v,t)=>(v>0?'+':v<0?'−':'')+t(Math.abs(v)),infMin=s=>infSg(s,x=>mmssH(x));
/* junta los datos; live() = false si el informe se cerró o cambió mientras tanto. Una parte que falla no bota a las demás */
async function infData(r,live,tick){const {acts}=perfActs(),ix=acts.findIndex(a=>a.id===r.id),me=ix<0?null:acts[ix],prev=ix<0?[]:acts.slice(0,ix).filter(a=>a.ok),ids=new Set(prev.map(a=>a.id)),all=load(),M=rideMetrics(r),A=r.act;
  const o={r,A,M,me,prev,recs:[],segs:[],cls:[],route:null,avg:null,load:null},part=async(n,f)=>{try{await f()}catch(e){console.error('informe: '+n,e)}};
  if(!me||!me.ok)return o;
  await part('récords',()=>{if(prev.length<3)return;RC.filter(R=>!R.g&&R.k!=='hr').forEach(R=>{const H=rcHist(R,acts.slice(0,ix+1)),x=H[H.length-1],p=H[H.length-2];if(x&&p&&x.a.id===r.id){const F=rcHist(R,acts);o.recs.push({R,v:x.v,p:p.v,still:F[F.length-1].a.id===r.id})}})});
  await part('habitual',()=>{const L=prev.filter(a=>a.sp===me.sp).slice(-10);if(L.length>=3)o.avg={n:L.length,dist:infAvg(L,a=>a.dist),mov:infAvg(L,a=>a.mov),v:infAvg(L,a=>a.dist/a.mov*3.6),up:infAvg(L,a=>a.up),hr:infAvg(L,a=>a.hrAvg)}});
  await part('carga',()=>{const S=trActs(),L=trLoad(r),m=L[trCfg.m]!=null?trCfg.m:L.rpe!=null?'rpe':L.hr!=null?'hr':null,T=ymd(addD(parseYmd(me.date),1)),x=m?trAC(trDays(S,m),T,S[0].date):null;
    const km=(a,b)=>S.filter(q=>q.date>=ymd(addD(parseYmd(T),a))&&q.date<ymd(addD(parseYmd(T),b))).reduce((t,q)=>t+q.dist/1000,0),pl=m?infAvg(S.filter(a=>ids.has(a.id)).slice(-10),a=>a.L[m]):null;
    o.load={L,m,v:m?L[m]:null,avg:pl,ratio:x&&x.ratio,km7:km(-7,0),km28:S[0].date<=ymd(addD(parseYmd(T),-35))?km(-35,-7)/4:null}});
  await part('recorrido',async()=>{const C=prev.filter(a=>Math.abs(a.dist-me.dist)<=me.dist*.15).slice(-40),B=[];for(let i=0;i<C.length;i++){const q=all.find(x=>x.id===C[i].id);if(q&&(cmSim(r,q)||{}).same)B.push(C[i]);if(i%8===7){await new Promise(s=>setTimeout(s,0));if(!live())return}}
    if(B.length)o.route={n:B.length,last:B[B.length-1],best:B.reduce((x,y)=>y.mov<x.mov?y:x)}});if(!live())return null;
  await part('tramos',async()=>{for(const s of sgLoad().slice()){const T=await sgAll(s,live);if(!T)return;const mine=T.filter(x=>x.rid===r.id),old=T.filter(x=>ids.has(x.rid));if(mine.length){const b=sgBest(mine),p=sgBest(old);o.segs.push({s,t:b.t,hr:b.hr,p:p&&p.t})}}});if(!live())return null;
  await part('subidas',async()=>{const cl=clForRide(r);if(!cl.length)return;const old=prev.length?(await clAll((i,n)=>tick(`Comparando subidas: ${i} de ${n}…`))).filter(c=>ids.has(c.rid)&&c.t&&!c.est):[];
    o.nCl=cl.length;cl.slice().sort((x,y)=>y.I-x.I).slice(0,4).sort((x,y)=>x.s-y.s).forEach(c=>{const S=old.filter(q=>clSame(q,c));o.cls.push({c,n:new Set(S.map(q=>q.rid)).size,p:S.length?Math.min(...S.map(q=>q.t)):null})})});
  return live()?o:null}
/* conclusión: solo frases que los datos respaldan. Orientación deportiva, nunca médica */
function infConclude(o){const {me,avg,load:C,recs,segs,cls,route}=o,out=[];if(!me||!me.ok)return ['La salida no tiene distancia o tiempo suficientes para evaluarla.'];
  const lr=C&&C.v!=null&&C.avg?C.v/C.avg:null,sz=avg&&avg.dist?(me.dist/1000+(me.up||0)/10)/(avg.dist/1000+(avg.up||0)/10):null,k=lr||sz,rpe=C&&C.L.esf&&C.L.esf.rpe,e=rpe?` Anotaste un esfuerzo de ${rpe} sobre 10 (${RPE_L[rpe].toLowerCase()}).`:'';
  if(k)out.push(`${k>1.3?'Salida más exigente que las que venías haciendo':k<.7?'Salida más suave que las que venías haciendo':'Salida de exigencia parecida a las que venías haciendo'}, ${lr?`según ${C.m==='hr'?'tu pulso':'el esfuerzo que anotaste'} y el tiempo`:'por distancia y desnivel'}.${e}`);
  else out.push('Todavía hay pocas salidas anteriores para saber qué tan exigente fue para ti.'+e);
  if(recs.length)out.push(`${recs.length===1?'Lograste un récord personal':`Lograste ${recs.length} récords personales`}: ${recs.map(x=>x.R.t.replace(/ \(.*\)/,'').toLowerCase()).join(', ')}.`);
  if(route){const d=me.mov-route.best.mov;out.push(d<0?`Fue tu mejor tiempo en este recorrido, por ${mmssH(-d)}.`:`Ya habías hecho este recorrido ${route.n===1?'una vez':route.n+' veces'}: tardaste ${mmssH(d)} más que en la mejor.`)}
  const w=[...segs.filter(x=>x.p&&x.t<x.p).map(x=>x.s.n),...cls.filter(x=>x.p&&x.c.t&&x.c.t<x.p).map(x=>clTitle(x.c))];if(w.length)out.push(`Mejoraste tu tiempo en ${w.join(', ')}.`);
  const d=dcRide(o.r);if(d.ok&&!d.low.length)out.push(dcTxt(d.pct));
  /* recuperación: solo en la última salida y si es reciente */
  const old=(parseYmd(ymd(new Date()))-parseYmd(me.date))/864e5,last=!perfActs().acts.some(a=>a.ok&&(a.date>me.date||(a.date===me.date&&a.t0>me.t0)));
  if(last&&old>=0&&old<=2&&k){const rs=[rpe>=8&&'el esfuerzo que anotaste',C&&C.ratio>1.3&&'la carga de tus últimos 7 días',k>1.5&&'lo exigente que fue para ti'].filter(Boolean);if(rs.length)out.push(`Por ${rs.join(' y ')}, conviene descansar o que la próxima salida sea suave.`)}
  return out}
const infCard=(t,b,id)=>`<div class="card"${id?` id="${id}"`:''}><h3>${t}</h3>${b}</div>`,infLi=(b,s,v,x,at)=>{const h=`<span><b>${b}</b><small>${s}</small></span><em>${v}${x?`<small>${x}</small>`:''}</em>`;return `<li>${at?`<button ${at}>${h}</button>`:`<div class="rcro">${h}</div>`}</li>`};
function infHtml(o){const {r,A,M,me,avg,route,load:C}=o,mov=M?M.moving:+A.moving||0,dist=M?M.dist:+A.dist||0,el=me&&me.hasEl?me.el:+A.elapsed||0,kc=rideKcal(A),k=(l,v)=>`<div><small>${l}</small><b>${v}</b></div>`,H=[];
  const al=alAnalyze(r),up=M?M.up:A.up,vm=me&&me.vmax||null,d=dcRide(r);
  H.push(infCard('Conclusión',`<ul class="infc">${infConclude(o).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`,'infC'));
  H.push(infCard('Resumen',`<div class="hkp">${k('Distancia',nf(dist/1000,1)+' <i>km</i>')}${k('En movimiento',fmtDur(mov))}${el?k('Tiempo total',fmtDur(el)):''}${mov?k('Velocidad media',nf(dist/mov*3.6,1)+' <i>km/h</i>'):''}${vm?k('Velocidad máxima',nf(vm,1)+' <i>km/h</i>'):''}${up!=null?k('Desnivel +',Math.round(up)+' <i>m</i>'):''}${kc?k('Calorías (estimadas)',rcI(kc)+' <i>kcal</i>'):''}</div>
    ${A.plan&&A.plan.km?`<p class="note">Planificado: ${nf(A.plan.km,1)} km${A.plan.up?`, ${Math.round(A.plan.up)} m de subida`:''}${A.plan.h?` en ${fmtH(A.plan.h)}`:''}.</p>`:''}`));
  if(!me)H.push('<p class="note">Esta salida está repetida en tu historial, así que no se compara con las demás.</p>');
  else if(me.ok){
    if(o.recs.length)H.push(infCard('Récords',`<ul class="pkl">${o.recs.map(x=>infLi(x.R.t,`antes ${x.R.m(x.p)}${x.still?'':' · superado después'}`,x.R.m(x.v))).join('')}</ul>`,'infR'));
    if(route||avg){const row=(n,v,a,t)=>v&&a?`<tr><td>${n}</td><td>${t(v)}</td><td>${t(a)}</td><td>${infSg(v-a,t)}</td></tr>`:'';
      H.push(infCard('Comparación',`${route?`<p class="note" style="margin:0">Mismo recorrido, ${route.n===1?'1 vez':route.n+' veces'} antes:</p><ul class="pkl">${infLi('Tu mejor tiempo anterior',rcDt(route.best.date),fmtDur(route.best.mov),infMin(me.mov-route.best.mov),`data-tl="${esc(route.best.id)}"`)}${route.last.id!==route.best.id?infLi('La vez anterior',rcDt(route.last.date),fmtDur(route.last.mov),infMin(me.mov-route.last.mov),`data-tl="${esc(route.last.id)}"`):''}</ul>`:''}
      ${avg?`<div class="scroll"><table class="tb"><thead><tr><th></th><th>Esta</th><th>Promedio</th><th>Dif.</th></tr></thead><tbody>${row('Distancia (km)',me.dist/1000,avg.dist/1000,v=>nf(v,1))}${row('En movimiento',me.mov,avg.mov,v=>fmtDur(v))}${row('Vel. media (km/h)',me.dist/me.mov*3.6,avg.v,v=>nf(v,1))}${row('Desnivel (m)',me.up,avg.up,v=>rcI(v))}${row('Pulso medio (ppm)',me.hrAvg,avg.hr,v=>''+Math.round(v))}</tbody></table></div><p class="note">Promedio de tus ${avg.n} salidas anteriores con el mismo tipo de bici. El recorrido y el viento también cambian la velocidad.</p>`:''}`,'infP'))}
    if(o.segs.length)H.push(infCard('Mis tramos',`<ul class="pkl">${o.segs.map(x=>infLi(esc(x.s.n),x.p?`mejor anterior ${mmssH(x.p)}`:'primera vez',mmssH(x.t),x.p?(x.t<x.p?'mejoraste '+mmssH(x.p-x.t):infMin(x.t-x.p)):'',`data-infsg="${esc(x.s.id)}"`)).join('')}</ul>`,'infS'));
    if(o.cls.length)H.push(infCard(o.nCl>o.cls.length?`Subidas principales (${o.cls.length} de ${o.nCl})`:'Subidas',`<ul class="pkl">${o.cls.map(({c,n,p})=>infLi(esc(clTitle(c)),`${fmtKm(c.len)} al ${nf(c.avg,1)} %${c.hr?` · ${c.hr} ppm`:''}${p?` · mejor anterior ${mmssH(p)}`:n?'':' · primera vez'}`,c.t&&!c.est?mmssH(c.t):'–',p&&c.t?(c.t<p?'mejoraste '+mmssH(p-c.t):infMin(c.t-p)):'')).join('')}</ul>${al.none||!(al.gmx>0)?'':`<p class="note">Pendiente máxima: ${nf(al.gmx,0)} %.</p>`}`,'infU'))}
  let z='';try{const Z=zoneTimes(A.pts);if(Z.zh)z=zoneBars(Z.zh,'Tiempo en zonas',Z.none)}catch(e){}
  const hr=me?me.hrAvg:A.hrAvg,hm=me?me.hrMax:A.hrMax;
  H.push(infCard('Pulso',hr?`<div class="hkp">${k('Promedio',Math.round(hr)+' <i>ppm</i>')}${hm?k('Máximo',Math.round(hm)+' <i>ppm</i>'):''}</div>${z}${dcBtn(r)}`:'<p class="note" style="margin:0">Esta salida no tiene pulso.</p>','infH'));
  const E=r.esf||{},b=[];if(C){if(C.v!=null)b.push(`<p>Carga de la salida: <b>${rcI(C.v)} UA</b> por ${C.m==='hr'?'pulso':'esfuerzo percibido'}${C.avg?` (promedio anterior: ${rcI(C.avg)})`:''}.</p>`);
    b.push(`<p>${nf(C.km7,0)} km en los 7 días hasta esta salida${C.km28!=null?`; las 4 semanas anteriores promediaron ${nf(C.km28,0)} km`:''}.</p>`);if(C.ratio!=null)b.push(`<p>Carga de 7 días: ${nf(C.ratio,1)} veces tu promedio de 4 semanas.</p>`)}
  if(E.rpe||E.nota)b.push(`<p>${E.rpe?`Esfuerzo anotado: <b>${E.rpe} de 10</b>. `:''}${E.nota?`«${esc(E.nota)}»`:''}</p>`);
  H.push(infCard('Esfuerzo y carga',`${b.join('')}<button class="rvadd" data-infes>${r.esf?'Cambiar':'Anotar'} esfuerzo y comentario</button>`,'infE'));
  const bv=BR.list.find(x=>x.rideId===r.id);if(bv)H.push(`<button class="rvadd" data-infbr="${esc(bv.id)}" style="margin-bottom:10px">Informe de brevet: controles, comida y agua</button>`);
  H.push('<p class="note">Conclusión automática con reglas y tus propios datos; no es consejo médico.</p>');return H.join('')}
async function infOpen(id){infId=id;$('#infw').hidden=false;$('#infw').scrollTop=0;$('#infB').innerHTML='';await infRender()}
async function infRender(){const r=load().find(x=>x.id===infId);if(!r||!r.done||!r.act){$('#infw').hidden=true;return toast('El informe es para salidas hechas')}
  const job=++infJob,B=$('#infB'),live=()=>job===infJob&&!$('#infw').hidden,tick=t=>{const p=$('#infW');if(live()&&p)p.textContent=t};
  $('#infS0').textContent=`${r.name}${r.date?' · '+rcDt(r.date):''}`;if(!B.innerHTML)B.innerHTML='<p class="note" id="infW" role="status">Preparando el informe…</p>';await new Promise(s=>setTimeout(s,30));if(!live())return;
  try{const o=await infData(r,live,tick);if(o&&live())B.innerHTML=infHtml(o)}catch(e){console.error('informe',e);if(live())B.innerHTML='<p class="note">No se pudo preparar el informe de esta salida.</p>'}}
$('#infBack').onclick=()=>{$('#infw').hidden=true;infJob++};
$('#infw').addEventListener('click',e=>{const q=s=>e.target.closest(s);let b;if(b=q('[data-tl]'))viewRide(b.dataset.tl);else if(q('[data-infes]'))esOpen(infId);else if(b=q('[data-infbr]'))brOpen('rep',b.dataset.infbr);else if(b=q('[data-infsg]')){sgOpen();sgSee(b.dataset.infsg)}});
$('#rvInf').onclick=()=>infOpen(rvId);$('#mdInf').onclick=()=>{$('#mDone').hidden=true;if(lastSavedRide)infOpen(lastSavedRide)};
