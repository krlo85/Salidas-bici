/* BiciCleteam · análisis avanzado de subidas (módulo 4)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Análisis avanzado de subidas (módulo 4) — docs/SUBIDAS.md =====
   Reutiliza: findClimbsIn (detector de la planificación), rideS (serie limpia de una salida: altura suavizada,
   saltos de GPS descartados, velocidad y sensores), gradeAt/GC/anlChart (pendiente y perfil del módulo 5).
   Los resultados se guardan en IndexedDB (clave «subidas») por salida, con la versión del algoritmo y los
   umbrales: si cambian, se recalculan. Las salidas nunca se modifican. */
const CL_V=5,/* 3: pendientes sin cruzar cortes del GPS · 4: km escalados a la distancia de la salida (BUG-003) · 5: criterio único de pendientes (elevation/grade.js) */CLK='salidas-bici-subidas';
let clCfg={minLen:500,minGain:15,th:[1,2.5,5,8]};try{Object.assign(clCfg,JSON.parse(localStorage.getItem(CLK)||'{}'))}catch(e){}
const CL_N=['Fácil','Moderada','Exigente','Muy exigente','Extrema'],CL_C=GR_CL.slice(1).map(c=>c[2]);/* dificultad (índice), con los mismos colores de la pendiente */
const clSig=()=>CL_V+'|'+clCfg.minLen+'|'+clCfg.minGain+'|'+clCfg.th.join(',');
/* índice de dificultad: núcleo FIETS (desnivel² / (10 × distancia), que junta desnivel, distancia y pendiente),
   + rampas duras (0,1 por punto de pendiente máxima sobre 12 %) + altura sobre 1.000 m (1 por cada 1.000 m) */
const clIndex=c=>c.gain*c.gain/(10*Math.max(1,c.len))+Math.max(0,c.max-12)*.1+Math.max(0,(c.top||0)-1000)/1000;
const clClass=I=>{let k=0;clCfg.th.forEach(t=>{if(I>=t)k++});return k};
/* serie de puntos: medida (salida grabada) o estimada (ruta planificada: tiempos según tu ritmo) */
function clSeries(r){if(r.done&&r.act&&r.act.pts&&r.act.pts.length>2)return {S:rideS(r.act.pts,r.act.dist),meas:true};
  const S=(r.samples||[]).filter(p=>p.lat!=null&&p.e!=null).map(p=>({d:p.d,lat:p.lat,lng:p.lng,e:p.e}));return {S:grSm(S),meas:false}}
function clDetect(S,meas,r){const E=S.filter(p=>p.e!=null);if(E.length<3)return [];
  return findClimbsIn(E,{minLen:clCfg.minLen,minGain:clCfg.minGain}).map((c,n)=>{const seg=E.slice(c.si,c.pi+1),a=seg[0],b=seg[seg.length-1];
    const o={n:n+1,s:c.s,e:c.e,len:c.len,gain:c.gain,avg:c.avg,max:c.max,top:c.top,e0:a.e,e1:b.e,a:[a.lat,a.lng],b:[b.lat,b.lng],meas};
    if(meas){/* tiempo en movimiento dentro de la subida: suma de tramos de ≤30 s a ≥0,5 m/s (las detenciones no cuentan) */
      let mv=0,vm=0,hS=0,hN=0,hM=0,cS=0,cN=0,pS=0,pN=0;for(let i=1;i<seg.length;i++){const dt=seg[i].t-seg[i-1].t,dd=seg[i].d-seg[i-1].d;if(dt>0&&dt<=30&&dd/dt>=.5)mv+=dt}
      seg.forEach(p=>{if(p.v!=null&&p.v>vm)vm=p.v;if(p.hr){hS+=p.hr;hN++;if(p.hr>hM)hM=p.hr}if(p.cad>0){cS+=p.cad;cN++}if(p.pw!=null){pS+=p.pw;pN++}});
      o.t=mv>=30?Math.round(mv):null;o.v=o.t?c.len/o.t*3.6:null;o.vmax=vm||null;
      /* VAM solo con tiempo y desnivel suficientes (≥1 min y ≥15 m) */
      o.vam=o.t&&o.t>=60&&c.gain>=15?Math.round(c.gain/o.t*3600):null;
      if(hN)o.hr=Math.round(hS/hN),o.hrm=hM;if(cN)o.cad=Math.round(cS/cN);if(pN)o.pw=Math.round(pS/pN);o.t0=a.t}
    else if(r){const sp=SPORTS[r.sport]?r.sport:'ruta';o.t=Math.round(hours(c.len,c.gain,sp,r.spd)*3600);o.v=c.len/o.t*3.6;o.vam=Math.round(c.gain/o.t*3600);o.est=true}
    o.I=clIndex(o);o.k=clClass(o.I);return o})}
/* caché: IndexedDB «subidas» = {rideId:{sig,n,cl}}; se recalcula si cambian la salida, el algoritmo o los umbrales */
let CLC={},clLoaded=false,clSaveT=null;
async function clLoad(){if(clLoaded)return;let st={};try{st=(useIDB&&await IDB.get('subidas'))||{}}catch(e){}CLC={...st,...CLC};clLoaded=true}
const clSave=()=>{clearTimeout(clSaveT);clSaveT=setTimeout(()=>{if(useIDB)IDB.set('subidas',CLC).catch(()=>{})},800)};
function clForRide(r){const n=r.act&&r.act.pts?r.act.pts.length+':'+Math.round(r.act.dist||0)+(terrOf(r.act.pts)?':T':''):(r.samples||[]).length+':'+Math.round((+r.km||0)*1000),k=clSig(),c=CLC[r.id];
  if(c&&c.sig===k&&c.n===n)return c.cl;const {S,meas}=clSeries(r),cl=clDetect(S,meas,r);if(r.done){CLC[r.id]={sig:k,n,cl};clSave()}return cl}
/* todas las subidas de las salidas hechas, en tandas para no trabar la pantalla */
async function clAll(onProg){await clLoad();const R=load().filter(r=>r.done&&r.act&&r.act.pts&&r.act.pts.length>2),out=[];
  for(let i=0;i<R.length;i++){const r=R[i];clForRide(r).forEach(c=>out.push({...c,rid:r.id,rname:r.name,date:r.date||''}));if(i%4===3){onProg&&onProg(i+1,R.length);await new Promise(ok=>setTimeout(ok,0))}}
  const ids=new Set(R.map(r=>r.id));Object.keys(CLC).forEach(id=>{if(!ids.has(id)&&!load().some(r=>r.id===id))delete CLC[id]});clSave();return out}
/* mismo segmento: inicio y fin a ≤150 m, largo a ±15 % y desnivel a ±25 % (mín. 15 m) */
const clSame=(x,y)=>hav(x.a,y.a)<=150&&hav(x.b,y.b)<=150&&Math.abs(x.len-y.len)<=Math.max(x.len,y.len)*.15&&Math.abs(x.gain-y.gain)<=Math.max(15,Math.max(x.gain,y.gain)*.25);
function clGroups(all){const G=[];all.slice().sort((x,y)=>x.date.localeCompare(y.date)).forEach(c=>{const g=G.find(g=>clSame(g[0],c));if(g){if(!g.some(x=>x.rid===c.rid&&Math.abs(x.s-c.s)<50))g.push(c)}else G.push([c])});return G}
/* nombre de la subida (OpenStreetMap, climbNameAt de routing/ports) o «Subida N» */
/* nombres propios (Módulo 3): {a,b,n} en localStorage; mismo ascenso = inicio y final a ≤150 m. Tienen prioridad sobre OpenStreetMap */
const CLN_K='salidas-bici-ascensos-nombres';let clNames=[];try{clNames=JSON.parse(localStorage.getItem(CLN_K)||'[]')||[]}catch(e){}
const clCustom=c=>{if(!c||!c.a||!c.b)return null;const m=clNames.find(x=>x&&x.a&&x.b&&hav(x.a,c.a)<=150&&hav(x.b,c.b)<=150);return m?m.n:null};
function clSetName(c,n){clNames=clNames.filter(x=>!(hav(x.a,c.a)<=150&&hav(x.b,c.b)<=150));n=String(n||'').trim().slice(0,60);if(n)clNames.push({a:c.a,b:c.b,n});try{localStorage.setItem(CLN_K,JSON.stringify(clNames))}catch(e){}}
const clNm=c=>c&&c.a&&c.b?(clCustom(c)||climbNameAt(c.a,c.b)):null,clTitle=c=>clNm(c)||'Subida '+c.n;
const clName=c=>`${clNm(c)?clNm(c)+' · ':''}${CL_N[c.k]} · ${fmtKm(c.len)} al ${nf(c.avg,1)} %`;
/* busca en OpenStreetMap los nombres de la zona de estas subidas; si llegan nombres nuevos, vuelve a dibujar */
async function clNamesFor(list,redraw){const AB=(list||[]).filter(c=>c.a&&c.b).map(c=>[c.a,c.b]);if(!AB.length)return;
  try{if(await fetchClimbNames(AB)&&redraw)redraw()}catch(e){console.warn('nombres de subidas',e)}}
const clKm=c=>'km '+nf(c.s/1000,1);
/* el tramo de 500 m más duro {s,e,g}: desnivel ÷ distancia sobre la altura suavizada. null si la subida es corta o pareja (menos de 1 punto sobre la media) */
function clHard(S2,avg){const n=S2.length,D=n?S2[n-1].d:0;if(D<1000)return null;let b=0,h=null;
  for(let a=0;a<n;a++){while(b<n-1&&S2[b].d-S2[a].d<500)b++;const L=S2[b].d-S2[a].d;if(L<500)break;if(L>650||S2[a].sg!==S2[b].sg)continue;const g=(grH(S2[b])-grH(S2[a]))/L*100;if(!h||g>h.g)h={s:S2[a].d,e:S2[b].d,g}}
  return h&&h.g>=avg+1?h:null}
/* dónde bajó el ritmo: partes iguales de unos 500 m (4 a 12) con su velocidad en movimiento, pendiente y la velocidad que le tocaba (x). x sale de
   la recta velocidad–pendiente de esta misma subida, así una rampa más dura no cuenta como bajón; si no hay relación clara, es la media.
   low = 10 % o más bajo lo esperado. Solo con tiempos medidos */
function clPace(S2){const D=S2.length?S2[S2.length-1].d:0;if(D<1000)return null;const n=Math.max(4,Math.min(12,Math.round(D/500))),P=Array.from({length:n},(_,i)=>({s:D*i/n,e:D*(i+1)/n,t:0,l:0}));
  clMoving(S2).forEach(m=>{const p=P[Math.min(n-1,Math.floor(m.d/D*n))];p.t+=m.dt;p.l+=m.dd});
  const eAt=d=>{let i=0;while(i<S2.length-2&&S2[i+1].d<d)i++;const a=S2[i],b=S2[i+1];return grH(a)+(grH(b)-grH(a))*Math.max(0,Math.min(1,(d-a.d)/Math.max(.1,b.d-a.d)))};
  if(P.some(p=>p.t<10||p.l<(p.e-p.s)*.6))return null;/* con huecos del GPS no se reparte el tiempo a ciegas */
  P.forEach(p=>{p.v=p.l/p.t*3.6;p.g=(eAt(p.e)-eAt(p.s))/(p.e-p.s)*100});
  const mg=P.reduce((a,p)=>a+p.g,0)/n,mv=P.reduce((a,p)=>a+p.v,0)/n;let xy=0,xx=0,yy=0;P.forEach(p=>{xy+=(p.g-mg)*(p.v-mv);xx+=(p.g-mg)**2;yy+=(p.v-mv)**2});
  const k=xx>0&&yy>0&&xy<0&&xy*xy/(xx*yy)>=.3?xy/xx:0;P.forEach(p=>{p.x=Math.max(2,mv+k*(p.g-mg));p.dv=p.v/p.x-1;p.low=p.dv<=-.1});return P}
function clPaceHtml(P){if(!P)return '';const mx=Math.max(...P.map(p=>p.v)),low=P.filter(p=>p.low),w=low.slice().sort((a,b)=>a.dv-b.dv)[0],km=v=>nf(v/1000,1);
  return `<h3 class="sub">Dónde bajaste el ritmo</h3><p class="note" style="margin:0 0 6px">${w?`Donde más aflojaste: km ${km(w.s)}–${km(w.e)}, un ${Math.round(-w.dv*100)} % bajo lo que llevabas para esa pendiente.`:'Ritmo parejo: ningún tramo quedó 10 % bajo lo esperado para su pendiente.'}</p>
    <ul class="clpc">${P.map(p=>`<li${p.low?' class="low"':''}><small>km ${km(p.s)}–${km(p.e)}</small><span><i style="width:${(p.v/mx*100).toFixed(0)}%;background:${GC(p.g)}"></i></span><b>${nf(p.v,1)}<small> km/h</small></b><em>${nf(p.g,1)} %${p.low?' ↓'+Math.round(-p.dv*100)+' %':''}</em></li>`).join('')}</ul>`}
/* ---- ficha de una subida ---- */
let clCur=null,clMap=null,clLy=null;
function clOpen(rid,i,list){const r=load().find(x=>x.id===rid);if(!r)return;const cl=list||clForRide(r),c=cl[i];if(!c)return;clCur={rid,i,cl};terrFix(r);
  const {S}=clSeries(r),E=S.filter(p=>p.e!=null),seg=E.filter(p=>p.d>=c.s-1&&p.d<=c.e+1),d0=seg.length?seg[0].d:0,S2=seg.map(p=>({...p,d:p.d-d0}));
  const same=c.meas?clSameIn(c,rid):[],hard=clHard(S2,c.avg);
  const k2=(l,v,t)=>`<div${t?` title="${esc(t)}"`:''}><small>${l}</small><b>${v}</b></div>`,na='<span class="clna">sin datos</span>';
  $('#clT').textContent=clNm(c)||`Subida ${c.n} de ${cl.length}`;$('#clS').textContent=`${clNm(c)?`Subida ${c.n} de ${cl.length} · `:''}${r.name} · ${clKm(c)}`;
  clNamesFor(cl,()=>{if(clCur&&clCur.rid===rid&&clCur.i===i&&!$('#clT').closest('[hidden]'))clOpen(rid,i,list)});
  $('#clB').innerHTML=`<div class="clhd"><span class="clchip" style="background:${CL_C[c.k]}">${CL_N[c.k]}</span><small>Índice ${nf(c.I,1)} · ${c.meas?'tiempos medidos':'tiempos estimados con tu ritmo'}${terrGps(r)?terrOf(r.act.pts)?' · altura del terreno':' · altura del GPS, aproximada':''}</small></div>
    <div class="clmap" id="clMap"></div>
    <div class="ch rvch"><div class="chh"><b>Perfil</b><small></small></div><div class="fig2"><svg data-k="e" id="clPr"></svg></div></div>
    <div class="kpis clk">${k2('Distancia',fmtKm(c.len))}${k2('Desnivel',Math.round(c.gain)+' m')}${k2('Pendiente media',nf(c.avg,1)+' %')}${k2('Pendiente máx.',Math.round(c.max)+' %','La mayor medida en 300 m')}${hard?k2('Tramo más duro',`${nf(hard.g,1)} % <small>km ${nf(hard.s/1000,1)}–${nf(hard.e/1000,1)}</small>`,'Los 500 m más empinados'):''}${k2('Altura',Math.round(c.e0)+' → '+Math.round(c.e1)+' m')}
      ${k2(c.est?'Tiempo (estimado)':'Tiempo',c.t?fmtDur(c.t):na,c.meas?'En movimiento: no cuenta las detenciones':'')}${k2('Vel. media',c.v?nf(c.v,1)+' km/h':na)}${k2('Vel. máxima',c.vmax?nf(c.vmax,1)+' km/h':na)}${k2(c.est?'VAM (estimada)':'VAM',c.vam?c.vam+' m/h':na,'Metros de desnivel por hora')}
      ${c.meas?k2('Pulso medio / máx.',c.hr?c.hr+' / '+c.hrm+' ppm'+(hrZone(c.hr)!=null?` <small style="color:${ZC[hrZone(c.hr)]}">Z${hrZone(c.hr)+1}</small>`:''):na)+k2('Cadencia media',c.cad?c.cad+' rpm':na)+k2('Potencia media',c.pw?c.pw+' W':na):''}</div>
    ${c.meas?['v','hr','cad','pw'].map(k=>`<div class="ch"><div class="chh"><b>${{v:'Velocidad',hr:'Pulso',cad:'Cadencia',pw:'Potencia'}[k]}</b><small></small></div><div class="fig2"><svg data-k="${k}"></svg></div></div>`).join(''):''}
    ${c.meas&&c.t?clPaceHtml(clPace(S2)):''}
    ${same.length>1?`<h3 class="sub">Veces que subiste este segmento (${same.length})</h3><div class="fig2 clev"><svg id="clEv"></svg></div><ul class="cllist">${same.slice().reverse().map(x=>`<li${x.rid===rid&&Math.abs(x.s-c.s)<50?' class="clme"':''}><span>${(x.date||'').split('-').reverse().join('/')}</span><b>${x.t?mmss(x.t):'–'}</b><span>${x.vam?x.vam+' m/h':''}</span><span>${x.hr?x.hr+' ppm':''}</span></li>`).join('')}</ul><p class="note">Se considera el mismo segmento si el inicio y el final están a menos de 150 m, y el largo y el desnivel son parecidos.</p>`:''}`;
  $('#clf').hidden=false;$('#clf').scrollTop=0;$('#clPrev').disabled=i<=0;$('#clNext').disabled=i>=cl.length-1;
  requestAnimationFrame(()=>{anlChart($('#clPr'),S2,'e',MCK.e,'m',0,{grade:true,mark:hard&&{...hard,t:`más duro ${nf(hard.g,1)} %`}});if(c.meas)['v','hr','cad','pw'].forEach(k=>{const el=$(`#clB svg[data-k="${k}"]`);if(el)anlChart(el,S2,k,MCK[k],{v:'km/h',hr:'ppm',cad:'rpm',pw:'W'}[k],k==='v'?1:0,{bgE:true})});/* con la cuesta de fondo */
    if(same.length>1)clEvo($('#clEv'),same);
    if(clMap){try{clMap.remove()}catch(_){}}clMap=L.map('clMap',{zoomControl:false,attributionControl:true});clMap.attributionControl.setPrefix(false);
    {const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(clMap)}const full=S.filter(p=>p.lat!=null).map(p=>[p.lat,p.lng]),sl=seg.map(p=>[p.lat,p.lng]),cm=L.circleMarker(sl[0]||[0,0],{radius:7,color:'#fff',weight:3,fillColor:'#3fb6ff',fillOpacity:1});
    clLy=L.layerGroup([L.polyline(thinIdx(full.length,800).map(i=>full[i]),{color:'#8a94a6',weight:3,opacity:.6}),...clSegLines(seg),L.circleMarker(sl[0],{radius:7,color:'#fff',weight:3,fillColor:'#2f9e5b',fillOpacity:1}),L.circleMarker(sl[sl.length-1],{radius:7,color:'#fff',weight:3,fillColor:'#d7263d',fillOpacity:1})]).addTo(clMap);
    /* el punto de esta ficha va atado a sus propios gráficos: antes tomaba prestado anlScrub y, al redibujarse la ficha (llega el nombre del cerro,
       anterior/siguiente), no lo devolvía: el perfil de la ruta ya no movía el punto en su mapa (reporte del usuario, 2026-12-24) */
    $('#clB').querySelectorAll('svg[data-k]').forEach(el=>{el._scrub=p=>{if(!p){cm.remove();return}cm.setLatLng([p.lat,p.lng]).addTo(clMap)}});
    clMap.invalidateSize();if(sl.length>1)clMap.fitBounds(L.latLngBounds(sl),{padding:[24,24]})})}
/* la subida pintada por pendiente en el mapa (mismos colores del perfil) */
/* color por pendiente en 200 m (gradeAtS), igual que el perfil: antes 6 puntos, que en rutas planificadas eran pocos metros y saltaba de color */
function clSegLines(seg){const out=[];let run=null;for(let i=1;i<seg.length;i++){const c=GC(gradeAtS(seg,i)??0);if(!run||run.c!==c){if(run)out.push(L.polyline(run.p,{color:run.c,weight:4}));run={c,p:[[seg[i-1].lat,seg[i-1].lng]]}}run.p.push([seg[i].lat,seg[i].lng])}if(run)out.push(L.polyline(run.p,{color:run.c,weight:6}));return out}
function clSameIn(c,rid){const out=[];Object.entries(CLC).forEach(([id,x])=>{const r=load().find(q=>q.id===id);if(!r)return;(x.cl||[]).forEach(y=>{if(clSame(c,y))out.push({...y,rid:id,date:r.date||''})})});if(!out.some(x=>x.rid===rid))out.push({...c,rid,date:(load().find(q=>q.id===rid)||{}).date||''});return out.sort((a,b)=>a.date.localeCompare(b.date))}
/* evolución del tiempo en el mismo segmento (más bajo = mejor) */
function clEvo(el,L_){const P=L_.filter(x=>x.t);if(P.length<2){el.parentElement.hidden=true;return}const W=el.clientWidth||320,H=el.clientHeight||140,l=44,rr=10,tt=12,bb=22,mx=Math.max(...P.map(x=>x.t)),mn=Math.min(...P.map(x=>x.t)),sp=Math.max(30,mx-mn),lo=mn-sp*.1,hi=mx+sp*.1;
  const x=i=>l+(W-l-rr)*(P.length>1?i/(P.length-1):.5),y=t=>tt+(H-tt-bb)*(t-lo)/(hi-lo);let o='';[lo,(lo+hi)/2,hi].forEach(v=>{o+=`<line x1="${l}" x2="${W-rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${mmss(v)}</text>`});
  o+=`<path d="${P.map((p,i)=>(i?'L':'M')+x(i)+','+y(p.t)).join('')}" fill="none" stroke="${MC.time}" stroke-width="2"/>`+P.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.t)}" r="4" fill="${MC.time}" stroke="var(--card)" stroke-width="2"><title>${(p.date||'').split('-').reverse().join('/')}: ${mmss(p.t)}</title></circle>`).join('')+`<text x="${l}" y="${H-5}" font-size="10.5" fill="var(--mute)">${(P[0].date||'').split('-').reverse().join('/')}</text><text x="${W-rr}" y="${H-5}" text-anchor="end" font-size="10.5" fill="var(--mute)">${(P[P.length-1].date||'').split('-').reverse().join('/')}</text>`;el.innerHTML=o}
function clClose(){$('#clf').hidden=true}
$('#clBack').onclick=clClose;$('#clPrev').onclick=()=>{if(clCur)clOpen(clCur.rid,clCur.i-1,clCur.cl)};$('#clNext').onclick=()=>{if(clCur)clOpen(clCur.rid,clCur.i+1,clCur.cl)};
/* ---- historial, récords, filtros y comparador ---- */
let clF={len:'',gain:'',k:''},clSel=new Set(),clAllC=null;
/* clHist y clHistRender (pantalla «Análisis de Ascensos» con pestañas): más abajo, sección Módulo 3 */
/* contenido anterior (récords, repetidas, lista con filtros y comparación libre): ahora repartido en las pestañas */
function clOldHtml(A){
  const okL=c=>!clF.len||(clF.len==='a'?c.len<2000:clF.len==='b'?c.len<5000&&c.len>=2000:clF.len==='c'?c.len<10000&&c.len>=5000:c.len>=10000),okG=c=>!clF.gain||(clF.gain==='a'?c.gain<100:clF.gain==='b'?c.gain<300&&c.gain>=100:clF.gain==='c'?c.gain<600&&c.gain>=300:c.gain>=600);
  const L_=A.filter(c=>okL(c)&&okG(c)&&(clF.k===''||c.k===+clF.k)).sort((x,y)=>y.date.localeCompare(x.date)||x.s-y.s);
  const best=(f,lbl,fmt)=>{const b=A.filter(c=>f(c)!=null).sort((x,y)=>f(y)-f(x))[0];return b?`<button class="rec" data-clo="${esc(b.rid)}|${b.n-1}"><span>${ic('climb')}</span><span><small>${lbl}</small><b>${fmt(f(b))}</b><em>${esc(b.rname)} · ${clKm(b)} · ${(b.date||'').split('-').reverse().join('/')}</em></span></button>`:''};
  const G=clGroups(A).filter(g=>g.length>1).sort((a,b)=>b.length-a.length);
  const chip=(key,v,n)=>`<button data-clf="${key}:${v}" aria-pressed="${clF[key]===v}">${n}</button>`;
  return {rec:`<div class="card"><h3>Récords de subida</h3><div class="recs">${best(c=>c.vam,'Mayor VAM',v=>v+' m/h')}${best(c=>c.gain,'Mayor desnivel',v=>Math.round(v)+' m')}${best(c=>c.len,'Subida más larga',v=>fmtKm(v))}${best(c=>c.v,'Mejor velocidad media',v=>nf(v,1)+' km/h')}${best(c=>c.I,'La más difícil',v=>'índice '+nf(v,1))}</div></div>
    ${G.length?`<div class="card"><h3>Subidas que repites</h3><ul class="clrep">${G.slice(0,12).map(g=>{const T=g.filter(x=>x.t),b=T.slice().sort((x,y)=>x.t-y.t)[0],l=g[g.length-1];return `<li><button data-clo="${esc(l.rid)}|${l.n-1}"><span class="clchip" style="background:${CL_C[l.k]}">${CL_N[l.k]}</span><span><b>${clNm(l)?esc(clNm(l))+' · ':''}${fmtKm(l.len)} al ${nf(l.avg,1)} % · +${Math.round(l.gain)} m</b><small>${g.length} veces · mejor ${b?mmss(b.t)+' ('+(b.date||'').split('-').reverse().join('/')+')':'–'} · última ${l.t?mmss(l.t):'–'}</small></span></button></li>`}).join('')}</ul></div>`:''}`,all:`<div class="card"><h3>Todas tus subidas (${L_.length})</h3>
      <div class="clfl"><span>Largo</span>${chip('len','','Todas')}${chip('len','a','< 2 km')}${chip('len','b','2–5 km')}${chip('len','c','5–10 km')}${chip('len','d','> 10 km')}</div>
      <div class="clfl"><span>Desnivel</span>${chip('gain','','Todos')}${chip('gain','a','< 100 m')}${chip('gain','b','100–300')}${chip('gain','c','300–600')}${chip('gain','d','> 600 m')}</div>
      <div class="clfl"><span>Dificultad</span>${chip('k','','Todas')}${CL_N.map((n,i)=>chip('k',String(i),n)).join('')}</div>
      <p class="note">Marca dos o más para compararlas.</p>
      <ul class="clall">${L_.slice(0,150).map(c=>{const id=c.rid+'|'+(c.n-1);return `<li><input type="checkbox" data-cls="${esc(id)}"${clSel.has(id)?' checked':''} aria-label="Comparar"><button data-clo="${esc(id)}"><span class="clchip" style="background:${CL_C[c.k]}">${CL_N[c.k]}</span><span><b>${fmtKm(c.len)} · +${Math.round(c.gain)} m · ${nf(c.avg,1)} %</b><small>${esc(c.rname)} · ${(c.date||'').split('-').reverse().join('/')} · ${c.t?mmss(c.t):'sin tiempo'}${c.vam?' · '+c.vam+' m/h':''}</small></span></button></li>`}).join('')}</ul>
      <button class="pri" id="clCmp" style="width:100%;margin-top:8px"${clSel.size>1?'':' disabled'}>Comparar ${clSel.size>1?clSel.size:''}</button></div>
    <div id="clCmpBox"></div>`}}
function clCfgHtml(){return `<details class="card clcfg"><summary>Ajustes del detector</summary>
  <div class="row"><div><label for="clML">Largo mínimo (m)</label><input id="clML" type="number" min="200" max="5000" step="100" value="${clCfg.minLen}"></div><div><label for="clMG">Desnivel mínimo (m)</label><input id="clMG" type="number" min="10" max="500" step="5" value="${clCfg.minGain}"></div></div>
  <label>Límites del índice de dificultad (Fácil | Moderada | Exigente | Muy exigente | Extrema)</label><div class="row">${clCfg.th.map((t,i)=>`<input type="number" step="0.5" min="0" data-clth="${i}" value="${t}" aria-label="Límite ${i+1}">`).join('')}</div>
  <p class="note">Índice = desnivel² ÷ (10 × distancia) + 0,1 por cada punto de pendiente máxima sobre 12 % + 1 por cada 1.000 m de altura sobre los 1.000 m. Por ejemplo, 5 km al 6 % ≈ 1,8 (Moderada); 10 km al 7 % ≈ 4,9 (Exigente); 14 km al 8 % llegando a 1.860 m ≈ 10 (Extrema). Al cambiar algo, las subidas se recalculan.</p>
  <button id="clCfgReset" style="width:100%">Volver a los valores por defecto</button></details>`}
function clCompare(){const A=clAllC||[],C=[...clSel].map(id=>{const [rid,i]=id.split('|');return A.find(c=>c.rid===rid&&c.n-1===+i)}).filter(Boolean);if(C.length<2)return;
  const rows=[['Fecha',c=>(c.date||'').split('-').reverse().join('/')],['Salida',c=>esc(c.rname)],['Dificultad',c=>CL_N[c.k]],['Distancia',c=>fmtKm(c.len)],['Desnivel',c=>Math.round(c.gain)+' m'],['Pendiente media',c=>nf(c.avg,1)+' %'],['Tiempo',c=>c.t?mmss(c.t):'–'],['Vel. media',c=>c.v?nf(c.v,1)+' km/h':'–'],['VAM',c=>c.vam?c.vam+' m/h':'–'],['Pulso medio',c=>c.hr?c.hr+' ppm':'–'],['Potencia media',c=>c.pw?c.pw+' W':'–'],['Cadencia media',c=>c.cad?c.cad+' rpm':'–']];
  const dl=Math.max(...C.map(c=>c.len))/Math.min(...C.map(c=>c.len))-1,dg=Math.max(...C.map(c=>c.gain))/Math.max(1,Math.min(...C.map(c=>c.gain)))-1,same=C.every(c=>clSame(C[0],c));
  const warn=same?'<p class="note clok">✓ Es el mismo segmento: los tiempos se pueden comparar directamente.</p>':(dl>.1||dg>.15)?`<p class="note clwarn">⚠ No son la misma subida: la distancia difiere hasta un ${Math.round(dl*100)} % y el desnivel hasta un ${Math.round(dg*100)} %. Compara la VAM y la velocidad, no el tiempo.</p>`:'<p class="note">Subidas parecidas en distancia y desnivel, pero no el mismo recorrido.</p>';
  const bars=(f,u,fmt,lowBest)=>{const V=C.map(f);if(V.every(v=>v==null))return '';const mx=Math.max(...V.filter(v=>v!=null));const b=lowBest?Math.min(...V.filter(v=>v!=null)):mx;return C.map((c,i)=>`<div class="clbar"><span>${(c.date||'').split('-').reverse().join('/')} · ${clKm(c)}</span><i style="width:${V[i]==null?0:Math.max(4,V[i]/mx*100)}%"${V[i]===b?' class="best"':''}></i><b>${V[i]==null?'–':fmt(V[i])}</b></div>`).join('')};
  $('#clCmpBox').innerHTML=`<div class="card"><h3>Comparación</h3>${warn}<div class="scroll"><table class="tb"><tbody>${rows.map(([n,f])=>`<tr><th>${n}</th>${C.map(c=>`<td>${f(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <h4 class="sub">VAM</h4>${bars(c=>c.vam,'m/h',v=>v+' m/h')}<h4 class="sub">Tiempo${same?'':' (no comparable si son subidas distintas)'}</h4>${bars(c=>c.t,'',v=>mmss(v),true)}</div>`;$('#clCmpBox').scrollIntoView({behavior:'smooth'})}
$('#clhBack').onclick=()=>{$('#clh').hidden=true};
$('#clh').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.clo){const [rid,i]=b.dataset.clo.split('|');clOpen(rid,+i)}
  else if(b.dataset.clf){const [k,v]=b.dataset.clf.split(':');clF[k]=v;clHistRender()}
  else if(b.id==='clCmp')clCompare();else if(b.id==='clCfgReset'){clCfg={minLen:500,minGain:15,th:[1,2.5,5,8]};try{localStorage.removeItem(CLK)}catch(_){}clHist()}});
$('#clh').addEventListener('change',e=>{const t=e.target;if(t.dataset.cls){t.checked?clSel.add(t.dataset.cls):clSel.delete(t.dataset.cls);const b=$('#clCmp');b.disabled=clSel.size<2;b.textContent='Comparar '+(clSel.size>1?clSel.size:'');return}
  if(t.id==='clML')clCfg.minLen=Math.max(200,+t.value||500);else if(t.id==='clMG')clCfg.minGain=Math.max(10,+t.value||15);else if(t.dataset.clth!=null){clCfg.th[+t.dataset.clth]=Math.max(0,+t.value||0);clCfg.th.sort((a,b)=>a-b)}else return;
  try{localStorage.setItem(CLK,JSON.stringify(clCfg))}catch(_){}clSel.clear();clHist()});
/* ===== BiciCleteam Performance · Módulo 3: análisis de ascensos — docs/ASCENSOS_M3.md =====
   Reutiliza el detector y la caché de js/climbs/climbs.js (clAll, clForRide, clSeries, clSame, clGroups, CL_N/CL_C),
   la serie limpia rideS (analysis.js), gradeAtS/GC y los colores oficiales MC/MCK (core/app.js).
   No guarda actividades ni las modifica: solo nombres propios (climbs.js) y la pestaña elegida. */

/* ---- lógica (sin DOM) ---- */
/* tipo: repecho = rampa corta (< 1 km o < 40 m de desnivel); el resto, subida continua */
const clType=c=>c.len<1000||c.gain<40?'Repecho':'Subida continua';
/* tramo de un intento: serie de la salida recortada a la subida, distancia desde 0 y pendiente en 200 m (g) */
function clSeg(c){const r=load().find(x=>x.id===c.rid);if(!r)return null;const {S}=clSeries(r),E=S.filter(p=>p.e!=null),seg=E.filter(p=>p.d>=c.s-1&&p.d<=c.e+1);if(seg.length<2)return null;
  const d0=seg[0].d;return seg.map((p,i)=>({...p,d:p.d-d0,g:gradeAtS(seg,i)}))}
/* tramos en movimiento: ≤30 s entre puntos y ≥0,5 m/s (igual que el tiempo de la subida en climbs.js) */
const clMoving=S2=>{const out=[];for(let i=1;i<S2.length;i++){const a=S2[i-1],b=S2[i],dt=b.t-a.t,dd=b.d-a.d;if(dt>0&&dt<=30&&dd/dt>=.5)out.push({dt,dd,v:dd/dt*3.6,d:(a.d+b.d)/2,g:b.g,hr:b.hr,cad:b.cad,pw:b.pw})}return out};
/* calidad de la altura: densidad de puntos, saltos (>30 % entre dos puntos) y cortes del GPS. 3 alta · 2 media · 1 baja · 0 estimada */
function clQual(S2,c){if(!c.meas)return {k:0,n:'Estimada',t:'Ruta planificada: altura del terreno y tiempos estimados'};if(!S2||S2.length<2)return {k:1,n:'Baja',t:'Pocos puntos'};
  const L=S2[S2.length-1].d||1,sp=L/(S2.length-1);let spk=0,gap=false;for(let i=1;i<S2.length;i++){const dd=S2[i].d-S2[i-1].d;if(dd>2&&Math.abs(S2[i].e-S2[i-1].e)/dd>.3)spk++;if(S2[i].sg!==S2[i-1].sg)gap=true}
  const k=sp<=25&&!spk&&!gap?3:sp<=60&&spk<=2?2:1;return {k,n:['','Baja','Media','Alta'][k],t:`Un punto cada ${Math.round(sp)} m${spk?` · ${spk} salto${spk>1?'s':''} de altura`:''}${gap?' · corte del GPS':''}`}}
/* análisis del esfuerzo. Todo sale de datos medidos: sin pulso, cadencia o potencia, el dato queda en null («Sin datos»).
   W/kg solo con potencia registrada y peso en el perfil: nunca se estima potencia. */
function clEffort(S2,c){const M=clMoving(S2||[]);if(M.length<5)return null;const T=M.reduce((s,x)=>s+x.dt,0),L=S2[S2.length-1].d||1;
  const wavg=(A,k)=>{const B=A.filter(x=>x[k]!=null&&x[k]>0),t=B.reduce((s,x)=>s+x.dt,0);return t?B.reduce((s,x)=>s+x[k]*x.dt,0)/t:null};
  const wcv=(A,k)=>{const B=A.filter(x=>x[k]!=null&&x[k]>0);if(B.length<5)return null;const m=wavg(B,k),t=B.reduce((s,x)=>s+x.dt,0);return Math.sqrt(B.reduce((s,x)=>s+x.dt*(x[k]-m)**2,0)/t)/m};
  const half=k=>{const f=M.filter(x=>x.d<=L/2),s=M.filter(x=>x.d>L/2),a=wavg(f,k),b=wavg(s,k);return a!=null&&b!=null?{a,b}:null};
  const third=[0,0,0];M.forEach(x=>third[Math.min(2,Math.floor(x.d/L*3))]+=x.dt);
  /* velocidad frente a pendiente: recta de mínimos cuadrados (km/h por cada 1 % más) y correlación */
  const G=M.filter(x=>x.g!=null);let slope=null,r=null;if(G.length>=8){const t=G.reduce((s,x)=>s+x.dt,0),mx=G.reduce((s,x)=>s+x.g*x.dt,0)/t,my=G.reduce((s,x)=>s+x.v*x.dt,0)/t;
    let sxx=0,sxy=0,syy=0;G.forEach(x=>{sxx+=x.dt*(x.g-mx)**2;sxy+=x.dt*(x.g-mx)*(x.v-my);syy+=x.dt*(x.v-my)**2});if(sxx>0&&syy>0){slope=sxy/sxx;r=sxy/Math.sqrt(sxx*syy)}}
  const cv=wcv(M,'v'),kg=typeof prof!=='undefined'&&prof&&prof.kg>0?prof.kg:null,pw=wavg(M,'pw');
  return {T,v:wavg(M,'v'),cv,reg:cv==null?null:Math.max(0,Math.min(100,Math.round(100-cv*100))),hr:wavg(M,'hr'),hrm:M.reduce((m,x)=>x.hr>m?x.hr:m,0)||null,hrH:half('hr'),
    cad:wavg(M,'cad'),cadCv:wcv(M,'cad'),pw,wkg:pw&&kg?pw/kg:null,third:third.map(x=>x/T),slope,r,vam:c&&c.vam||null}}
/* tiempo en movimiento por sector (n partes iguales de la distancia de cada intento: sirve aunque el recorrido difiera un poco) */
function clSectors(S2,n=5){if(!S2||S2.length<2)return null;const L=S2[S2.length-1].d;if(!L)return null;const out=Array(n).fill(0);clMoving(S2).forEach(x=>{out[Math.min(n-1,Math.floor(x.d/L*n))]+=x.dt});return out}
/* ¿se pueden comparar los tiempos? mismo segmento (clSame), los dos medidos, con tiempo y altura de calidad media o alta */
function clComparable(x,y,qx,qy){return !!(x&&y&&x.meas&&y.meas&&x.t&&y.t&&clSame(x,y)&&(!qx||qx.k>=2)&&(!qy||qy.k>=2))}
/* mejor tiempo de un ascenso: solo entre intentos comparables con el más reciente; si no hay al menos dos, no hay récord */
function clRecord(g,Q){const ref=g[g.length-1],ok=g.filter(c=>c.t&&clComparable(c,ref,Q&&Q.get(c),Q&&Q.get(ref)));if(ok.length<2)return null;return ok.slice().sort((a,b)=>a.t-b.t)[0]}
/* evolución: mejor tiempo por mes (aaaa-mm) o por año, con el número de intentos */
function clEvoBy(g,by){const m=new Map();g.filter(c=>c.t&&c.date).forEach(c=>{const k=by==='y'?c.date.slice(0,4):c.date.slice(0,7),x=m.get(k)||{k,n:0,best:null};x.n++;if(x.best==null||c.t<x.best)x.best=c.t;m.set(k,x)});return [...m.values()].sort((a,b)=>a.k.localeCompare(b.k))}

/* ---- presentación ---- */
const CL_AC=['#4EA8FF','#FF7A7F','#F2C94C','#C9CED6'];/* colores de intentos (no se usan para métricas) */
const CLM=[['e','Altitud','m',0,MC.alt],['g','Pendiente','%',1,MC.grade],['v','Velocidad','km/h',1,MC.spd],['hr','FC','ppm',0,MC.hr],['cad','Cadencia','rpm',0,MC.cad],['pw','Potencia','W',0,MC.pw]];
let clTab='asc',clGK=null,clAtt=null,clOn={e:1,g:1,v:1,hr:1,cad:0,pw:0},clCa=null,clGs=[],clQC=new Map();
const clDt=d=>(d||'').split('-').reverse().join('/'),clSD=(c,S2)=>clQC.get(c)||(clQC.set(c,clQual(S2,c)),clQC.get(c));
const clKey=c=>c.rid+'|'+(c.n-1),clNa='<span class="clna">Sin datos</span>';
/* perfil con varias métricas: cada una con su propia escala (valores a la derecha, en su color); la altitud manda el eje izquierdo */
function clMulti(el,S2,on){const eMx=Math.max(...S2.map(p=>p.e??0)),W=el.clientWidth||340,H=el.clientHeight||230,L0=Math.max(36,12+6.4*(nf(eMx,0)+' m').length),T0=10,B0=22,ks=CLM.filter(m=>on[m[0]]&&S2.some(p=>p[m[0]]!=null)),R0=8+56*Math.max(0,ks.filter(m=>m[0]!=='e').length?1:0);
  const D=S2[S2.length-1].d||1,x=d=>L0+(W-L0-R0)*d/D;let o='';
  const sc={};ks.forEach(([k])=>{let V=S2.map(p=>p[k]).filter(v=>v!=null);if(k==='g')V=V.map(v=>Math.max(-15,Math.min(25,v)));let lo=Math.min(...V),hi=Math.max(...V);if(k!=='g'&&k!=='e')lo=Math.max(0,lo);if(hi-lo<1)hi=lo+1;const pd=(hi-lo)*.06;sc[k]={lo:lo-pd,hi:hi+pd}});
  const y=(k,v)=>T0+(H-T0-B0)*(1-(v-sc[k].lo)/(sc[k].hi-sc[k].lo));
  for(let i=0;i<=3;i++){const yy=T0+(H-T0-B0)*i/3;o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-opacity=".7"/>`;if(sc.e){const v=sc.e.hi-(sc.e.hi-sc.e.lo)*i/3;o+=`<text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="10.5" fill="${MC.alt}">${nf(v,0)}${i?'':' m'}</text>`}}
  const km=D/1000,stp=[.5,1,2,5,10].find(v=>km/v<=6)||20;for(let k=0;k<=km+1e-9;k+=stp)o+=`<text x="${x(k*1000)}" y="${H-5}" text-anchor="middle" font-size="10.5" fill="var(--mute)">${nf(k,stp<1?1:0)}${k?'':' km'}</text>`;
  let ri=0;ks.forEach(([k,n,u,dec,col])=>{const P=S2.filter(p=>p[k]!=null),ln=P.map((p,i)=>(i&&p.sg===P[i-1].sg?'L':'M')+x(p.d).toFixed(1)+','+y(k,k==='g'?Math.max(-15,Math.min(25,p[k])):p[k]).toFixed(1)).join('');
    if(k==='e')o+=`<path d="${ln}L${x(P[P.length-1].d)},${H-B0}L${x(P[0].d)},${H-B0}Z" fill="${col}" opacity=".16"/>`;
    o+=`<path d="${ln}" fill="none" stroke="${col}" stroke-width="${k==='e'?2.2:1.7}" stroke-linejoin="round" data-m="${k}"/>`;
    if(k!=='e'){o+=`<text x="${W-4}" y="${T0+10+ri*12}" text-anchor="end" font-size="10.5" font-weight="700" fill="${col}">${nf(sc[k].hi,dec)} ${u}</text><text x="${W-4}" y="${H-B0-4-(ks.length-2-ri)*12}" text-anchor="end" font-size="10.5" fill="${col}">${nf(sc[k].lo,dec)}</text>`;ri++}});
  o+=`<g class="cur" visibility="hidden"><line y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-opacity=".55"/></g>`;el.innerHTML=o;
  const g=el.querySelector('.cur'),gl=g.querySelector('line'),out=el.closest('.ascch').querySelector('.ascread');
  const at=d=>{let lo=0,hi=S2.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(S2[m].d<d)lo=m;else hi=m}return d-S2[lo].d<S2[hi].d-d?S2[lo]:S2[hi]};
  const mv=e=>{const rc=el.getBoundingClientRect(),d=Math.max(0,Math.min(D,(e.clientX-rc.left-L0)/(W-L0-R0)*D)),p=at(d),X=x(p.d);gl.setAttribute('x1',X);gl.setAttribute('x2',X);g.setAttribute('visibility','visible');
    out.innerHTML=`<b>km ${nf(p.d/1000,2)}</b>`+CLM.filter(m=>p[m[0]]!=null&&S2.some(q=>q[m[0]]!=null)).map(([k,n,u,dec,col])=>`<span><i style="background:${col}"></i>${n} <b>${nf(p[k],dec)}</b> ${u}</span>`).join('')};
  el.onpointerdown=e=>{if(e.pointerType!=='mouse')try{el.setPointerCapture(e.pointerId)}catch(_){}mv(e)};el.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)mv(e)};el.style.touchAction='pan-y';
  el._at=d0=>{const rc=el.getBoundingClientRect();mv({clientX:rc.left+L0+(W-L0-R0)*d0/D})}}
/* silueta del ascenso pintada por pendiente: identificación visual (no es una foto) */
function clSil(S2){const W=320,H=74,D=S2[S2.length-1].d||1,es=S2.map(p=>p.e),lo=Math.min(...es),hi=Math.max(...es)+1,x=d=>W*d/D,y=e=>H-4-(H-10)*(e-lo)/(hi-lo);let o='';
  for(let i=1;i<S2.length;i++)o+=`<path d="M${x(S2[i-1].d).toFixed(1)},${H}L${x(S2[i-1].d).toFixed(1)},${y(S2[i-1].e).toFixed(1)}L${x(S2[i].d).toFixed(1)},${y(S2[i].e).toFixed(1)}L${x(S2[i].d).toFixed(1)},${H}Z" fill="${GC(S2[i].g||0)}" opacity=".85"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="ascsil" aria-hidden="true">${o}<path d="${S2.map((p,i)=>(i?'L':'M')+x(p.d).toFixed(1)+','+y(p.e).toFixed(1)).join('')}" fill="none" stroke="var(--ink)" stroke-opacity=".8" stroke-width="1.5"/></svg>`}
const clK=(ic_,col,v,l)=>`<div class="asck"><span class="ascki" style="color:${col};background:color-mix(in srgb,${col} 16%,transparent)">${ic(ic_)}</span><b>${v}</b><small>${l}</small></div>`;
const clT=(l,v,col,sub)=>`<div class="asct"><small><i style="background:${col}"></i>${l}</small><b>${v}</b>${sub?`<em>${sub}</em>`:''}</div>`;
const clArrow=(d,good,p)=>d==null||Math.abs(d)<1e-9||(p!=null&&Math.abs(p)<.05)?'<span class="ascar">—</span>':`<span class="ascar ${good==null?'':good?'ok':'bad'}">${d>0?'↗':'↘'}</span>`;
const clPct=(a,b)=>a!=null&&b!=null&&a?(b-a)/a*100:null,clSgn=(v,f)=>(v>0?'+':v<0?'−':'')+f(Math.abs(v));

async function clHist(){$('#clh').hidden=false;$('#clhB').innerHTML='<p class="note">Analizando tus salidas…</p>';
  clAllC=await clAll((i,n)=>{const b=$('#clhB');if(b)b.innerHTML=`<p class="note">Analizando tus salidas… ${i} de ${n}</p>`});clQC=new Map();clHistRender()}
function clHistRender(){const A=clAllC||[],box=$('#clhB');
  const tabs=`<div class="seg asctab" role="tablist">${[['asc','Ascensos'],['cmp','Comparador'],['rec','Récords']].map(([k,n])=>`<button role="tab" data-cltab="${k}" aria-pressed="${clTab===k}">${n}</button>`).join('')}</div>`;
  if(!A.length){box.innerHTML=tabs+'<div class="card"><p class="note" style="margin:0">Aún no hay subidas en tus salidas grabadas (o no tienen datos de altura). Cuando grabes o importes salidas con subidas, aparecerán aquí.</p></div>'+clCfgHtml();return}
  /* ascensos: grupos del mismo segmento, primero los más repetidos y recientes */
  clGs=clGroups(A).sort((a,b)=>b.length-a.length||b[b.length-1].gain-a[a.length-1].gain);
  let g=clGs.find(g=>g.some(c=>clKey(c)===clGK))||clGs[0];clGK=clKey(g[g.length-1]);
  const old=clOldHtml(A);
  try{box.innerHTML=tabs+(clTab==='cmp'?clCmpHtml(g):clTab==='rec'?clRecHtml(g,old):clAscHtml(g,old))}catch(e){console.error('ascensos',e);box.innerHTML=tabs+'<div class="card"><p class="note">No se pudo mostrar el análisis de este ascenso. Tus salidas no se modificaron.</p><button id="clRetry">Reintentar</button></div>'+old.all;return}
  requestAnimationFrame(()=>clAfter(g));clNamesFor(g,()=>{if(!$('#clh').hidden)clHistRender()})}
const clSel_=g=>`<label class="ascsel"><span class="sr">Ascenso</span><select id="clGSel">${clGs.slice(0,60).map(x=>{const l=x[x.length-1];return `<option value="${esc(clKey(l))}"${x===clGs.find(q=>q.some(c=>clKey(c)===clGK))?' selected':''}>${esc(clTitle(l))} · ${fmtKm(l.len)} · +${Math.round(l.gain)} m · ${x.length} ${x.length===1?'intento':'intentos'}</option>`}).join('')}</select></label>`;
function clAscHtml(g,old){const att=g.find(c=>clKey(c)===clAtt)||g[g.length-1];clAtt=clKey(att);const S2=clSeg(att),Q=clSD(att,S2),ef=att.meas&&S2?clEffort(S2,att):null;
  const Qm=new Map();g.forEach(c=>Qm.set(c,c===att?Q:clSD(c,clSeg(c))));const rec=clRecord(g,Qm),T=g.filter(c=>c.t),last=g[g.length-1];
  const nm=clNm(att),loc=[clCustom(att)&&climbNameAt(att.a,att.b)&&climbNameAt(att.a,att.b)!==nm?climbNameAt(att.a,att.b):'',att.rname].filter(Boolean).join(' · ');
  const effs=g.map(c=>({c,e:c===att?ef:(c.meas?clEffort(clSeg(c),c):null)}));
  const bReg=effs.filter(x=>x.e&&x.e.reg!=null&&Qm.get(x.c).k>=2).sort((a,b)=>b.e.reg-a.e.reg)[0],bV=g.filter(c=>c.v&&c.meas).sort((a,b)=>b.v-a.v)[0];
  const hrd=ef&&ef.hrH?ef.hrH.b-ef.hrH.a:null;
  return `${clSel_(g)}
  <div class="card asch"><div class="aschd"><div><h2 id="clNmT">${esc(clTitle(att))}</h2><small>${esc(loc)} · ${clDt(att.date)}</small></div><button class="rvic" id="clNmB" aria-label="Poner nombre al ascenso">${ic('edit')}</button></div>
    <form id="clNmF" class="ascnm" hidden><input id="clNmI" maxlength="60" placeholder="Nombre del ascenso, p. ej. Cerro San Cristóbal" value="${esc(clCustom(att)||'')}"><button class="pri">Guardar</button></form>
    ${S2?clSil(S2):''}<div class="aschips"><span class="clchip" style="background:${CL_C[att.k]}">${CL_N[att.k]}</span><span class="ascpill">${clType(att)}</span><span class="ascpill q${Q.k}" title="${esc(Q.t)}">Altura: ${Q.n}</span></div></div>
  <div class="asckp">${clK('timer',MC.time,att.t?(att.est?'~':'')+mmss(att.t):clNa,'Tiempo')}${clK('climb',MC.grade,Math.round(att.gain)+' m','Desnivel +')}${clK('long',MC.dist,fmtKm(att.len),'Distancia')}${clK('climb',MC.grade,nf(att.avg,1)+' %','Pendiente media')}</div>
  <p class="note asck2">Pendiente máx. ${Math.round(att.max)} % · Altitud ${Math.round(att.e0)} → ${Math.round(att.e1)} m · ${esc(Q.t)}</p>
  ${S2?`<div class="card ascch"><h3>Perfil del ascenso</h3><div class="ascleg">${CLM.filter(m=>S2.some(p=>p[m[0]]!=null)).map(([k,n,u,d,col])=>`<button data-clm="${k}" aria-pressed="${!!clOn[k]}" style="--c:${col}"><i></i>${n}</button>`).join('')}</div>
    <div class="ascfig"><svg id="clMul" role="img" aria-label="Perfil del ascenso con altitud y métricas"></svg></div><div class="ascread" aria-live="polite"><span class="note">Toca o desliza sobre el gráfico para ver los valores en cada punto.</span></div>
    <p class="note">Cada métrica usa su propia escala (sus valores, a la derecha y en su color). La altitud usa el eje izquierdo.</p></div>`:''}
  <div class="card"><h3>Análisis del esfuerzo</h3>${att.meas?(ef?`<div class="ascts">${clT('Velocidad media',nf(ef.v,1)+' km/h',MC.spd,att.vmax?'máx. '+nf(att.vmax,1)+' km/h':'')}${clT('FC media',ef.hr?Math.round(ef.hr)+' ppm':clNa,MC.hr,ef.hrm?'máx. '+ef.hrm+' ppm':'')}${clT('Altitud final',Math.round(att.e1)+' m',MC.alt,'inicio '+Math.round(att.e0)+' m')}${clT('Cadencia media',ef.cad?Math.round(ef.cad)+' rpm':clNa,MC.cad)}${clT('Potencia media',ef.pw?Math.round(ef.pw)+' W':clNa,MC.pw,ef.wkg?nf(ef.wkg,2)+' W/kg':ef.pw?'W/kg: falta tu peso en Ajustes → Perfil':'')}${clT('VAM',att.vam?att.vam+' m/h':clNa,MC.grade,'ritmo de ascenso')}</div>
    <ul class="ascin">
      <li><b>Regularidad de la velocidad</b><span>${ef.reg!=null?`${ef.reg}/100 <small>(variación ${nf(ef.cv*100,0)} %)</small>`:clNa}</span></li>
      <li><b>Evolución de la FC</b><span>${hrd!=null?`${clSgn(hrd,v=>nf(v,0))} ppm de la 1.ª a la 2.ª mitad <small>(${Math.round(ef.hrH.a)} → ${Math.round(ef.hrH.b)})</small>`:clNa}</span></li>
      <li><b>Variación de cadencia</b><span>${ef.cadCv!=null?`${nf(ef.cadCv*100,0)} %${ef.cadCv<.1?' <small>(muy estable)</small>':''}`:clNa}</span></li>
      <li><b>Velocidad frente a pendiente</b><span>${ef.slope!=null&&Math.abs(ef.r)>=.3?`${clSgn(ef.slope,v=>nf(v,1))} km/h por cada 1 % más <small>(r = ${nf(ef.r,2)})</small>`:ef.slope!=null?'<small>Sin relación clara: la pendiente casi no cambia o el ritmo no la sigue</small>':clNa}</span></li>
    </ul>
    <h4 class="sub">Distribución del esfuerzo (tiempo por tercio)</h4><div class="ascthird">${ef.third.map((f,i)=>`<div style="flex:${Math.max(.05,f)}"><b>${nf(f*100,0)} %</b><small>${['1.er','2.º','3.er'][i]} tercio</small></div>`).join('')}</div>`
    :'<p class="note">Sin datos suficientes de tiempo en este intento.</p>'):'<p class="note">Tramo de una ruta planificada: los tiempos son estimados y no hay datos de esfuerzo.</p>'}</div>
  <div class="card"><h3>Comparar intentos</h3>${T.length<2?'<p class="note" style="margin:0">Solo hay un intento con tiempo en este ascenso. Cuando lo repitas, aquí verás la diferencia.</p>':(()=>{const best=rec||T.slice().sort((a,b)=>a.t-b.t)[0],prev=best===last?T.filter(c=>c!==last&&clComparable(c,last,Qm.get(c),Qm.get(last))).sort((a,b)=>a.t-b.t)[0]:best,d=last.t&&prev&&prev.t?last.t-prev.t:null;
    return `<div class="asccmp"><div><small>Mejor tiempo</small><b>${mmss(best.t)}</b>${rec?'<span class="ascrec">Récord</span>':'<span class="ascpill" title="Los intentos no son comparables: recorrido o datos distintos">Sin récord</span>'}<em>${clDt(best.date)}</em></div><div><small>Último intento</small><b>${last.t?mmss(last.t):'–'}</b><em>${clDt(last.date)}</em></div><div><small>${best===last?'Vs. mejor anterior':'Diferencia'}</small><b class="${d>0?'bad':d<0?'ok':''}">${d==null?'–':clSgn(d,mmss)}</b><em>${d==null?'':clSgn(clPct(prev.t,last.t),v=>nf(v,1))+' %'}</em></div></div>
    ${rec?'':'<p class="note clwarn">No se declara récord: los intentos no son lo bastante comparables (recorrido distinto o altura de baja calidad).</p>'}<button id="clToCmp" style="width:100%">Abrir comparador</button>`})()}</div>
  <div class="card"><h3>Récord personal en este ascenso</h3>${T.length?`<div class="ascts">${clT('Mejor tiempo',rec?mmss(rec.t):T.length<2?mmss(T[0].t):clNa,MC.time,rec?clDt(rec.date):T.length<2?'único intento':'no comparable')}${clT('Mejor vel. media',bV?nf(bV.v,1)+' km/h':clNa,MC.spd,bV?clDt(bV.date):'')}${clT('Mejor regularidad',bReg?bReg.e.reg+'/100':clNa,MC.time,bReg?clDt(bReg.c.date):'')}</div>`:'<p class="note">Sin tiempos medidos.</p>'}</div>
  <div class="card"><h3>Historial del ascenso (${g.length})</h3>${T.length>1?'<div class="fig2 clev"><svg id="clEv2"></svg></div>':''}
    <ul class="asch2">${g.slice().reverse().map(c=>`<li${c===att?' class="asccur"':''}><button data-clatt="${esc(clKey(c))}"><span>${c.date?c.date.slice(8)+'/'+c.date.slice(5,7)+'/'+c.date.slice(2,4):'–'}</span><b>${c.t?(c.est?'~':'')+mmss(c.t):'–'}</b><span>${c.v?nf(c.v,1)+' km/h':''}</span><span>${c.hr?c.hr+' ppm':''}</span></button><button class="rvic" data-clo="${esc(clKey(c))}" aria-label="Ver ficha con mapa">${ic('eye')}</button></li>`).join('')}</ul>
    ${(()=>{const M=clEvoBy(g,'m'),Y=clEvoBy(g,'y');return M.length>1||Y.length>1?`<div class="ascevo"><div><h4 class="sub">Por mes</h4>${M.slice(-12).map(x=>`<p><span>${x.k.slice(5)}/${x.k.slice(0,4)}</span><b>${mmss(x.best)}</b><small>${x.n}×</small></p>`).join('')}</div><div><h4 class="sub">Por año</h4>${Y.map(x=>`<p><span>${x.k}</span><b>${mmss(x.best)}</b><small>${x.n}×</small></p>`).join('')}</div></div>`:''})()}</div>
  ${old.all}`}
function clCmpHtml(g){const T=g.filter(c=>c.t);if(T.length<2)return clSel_(g)+'<div class="card"><p class="note" style="margin:0">Este ascenso tiene un solo intento con tiempo. Elige otro con dos o más intentos, o compara subidas distintas desde la lista de «Ascensos».</p></div>';
  if(!clCa||clCa.g!==clGK)clCa={g:clGK,s:T.slice(-2).map(clKey)};const C=T.filter(c=>clCa.s.includes(clKey(c)));
  const Sx=C.map(c=>clSeg(c)),Q=C.map((c,i)=>clSD(c,Sx[i])),E=C.map((c,i)=>clEffort(Sx[i],c)),ok=C.length>1&&C.every((c,i)=>clComparable(c,C[0],Q[i],Q[0]));
  const A0=C[0],B0=C[C.length-1],eA=E[0],eB=E[E.length-1];
  const row=(n,col,f,fmt,good)=>{const V=C.map((c,i)=>f(c,E[i])),a=V[0],b=V[V.length-1],d=a!=null&&b!=null?b-a:null,p=clPct(a,b);
    return `<tr><th><i style="background:${col}"></i>${n}</th>${V.map(v=>`<td>${v==null?'–':fmt(v)}</td>`).join('')}<td class="ascd">${d==null?'–':clArrow(d,good==null?null:good(d),n==='Tiempo'?null:p)+' '+(n==='Tiempo'?clSgn(d,mmss):p==null?'':clSgn(p,v=>nf(v,1))+' %')}</td></tr>`};
  const secs=C.map((c,i)=>clSectors(Sx[i])),Lk=(A0.len/1000);
  const sd=secs[0]&&secs[secs.length-1]?secs[secs.length-1].map((t,i)=>t-secs[0][i]):null;
  const gain=sd?sd.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v)[0]:null,loss=sd?sd.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v)[0]:null,secN=i=>`sector ${i+1} (km ${nf(Lk*i/5,1)}–${nf(Lk*(i+1)/5,1)})`;
  const dT=B0.t-A0.t,pv=clPct(eA&&eA.v,eB&&eB.v);
  const concl=!ok?`Estos intentos no son del todo comparables (${C.some(c=>!c.meas)?'hay tiempos estimados':Q.some(q=>q.k<2)?'altura de baja calidad':'recorrido distinto'}): las diferencias de tiempo pueden deberse a eso y no se declara récord.`
    :`En el intento del ${clDt(B0.date)} ${dT<0?'mejoraste':dT>0?'tardaste':'repetiste'} el tiempo${dT?` ${dT<0?'en':''} ${Math.abs(dT)<60?Math.abs(dT)+' segundos':mmss(Math.abs(dT))}${dT>0?' más':''}`:''} respecto al ${clDt(A0.date)}${pv!=null?`, con una velocidad media un ${nf(Math.abs(pv),1)} % ${pv>=0?'mayor':'menor'}`:''}.${gain&&gain.v<-2?` Donde más ganaste: ${secN(gain.i)}, ${Math.round(-gain.v)} s.`:''}${loss&&loss.v>2?` Donde más perdiste: ${secN(loss.i)}, ${Math.round(loss.v)} s.`:''}`;
  return `${clSel_(g)}<div class="card"><h3>Comparar intentos</h3><p class="note">Elige 2 a 4 intentos. Se compara el primero elegido con el último.</p>
    <div class="ascatt">${T.slice().reverse().map(c=>{const i=C.indexOf(c);return `<label class="${i>=0?'on':''}"><input type="checkbox" data-clca="${esc(clKey(c))}"${i>=0?' checked':''}><i style="background:${i>=0?CL_AC[i%4]:'var(--line)'}"></i><span><b>${clDt(c.date)}</b><small>${mmss(c.t)} · ${fmtKm(c.len)} · ${Math.round(c.gain)} m · ${nf(c.avg,1)} %</small></span></label>`}).join('')}</div></div>
  ${C.length<2?'':`<div class="ascsum">${C.map((c,i)=>`<div class="card"><small><i style="background:${CL_AC[i%4]}"></i>Intento ${i+1}</small><b>${mmss(c.t)}</b><span>${fmtKm(c.len)} • ${Math.round(c.gain)} m</span><span>${nf(c.avg,1)} %</span></div>`).join('')}</div>
  <div class="card ascch"><h3>Perfil superpuesto</h3><div class="ascleg ascleg2">${C.map((c,i)=>`<span><i style="background:${CL_AC[i%4]}"></i>${clDt(c.date)}</span>`).join('')}</div><div class="ascfig"><svg id="clOv" role="img" aria-label="Perfiles de elevación superpuestos"></svg></div><div class="ascread"></div></div>
  <div class="card"><h3>Diferencias</h3>${ok?'<p class="note clok">✓ Mismo ascenso y datos de calidad: los tiempos se pueden comparar.</p>':'<p class="note clwarn">⚠ No son del todo comparables: compara la velocidad y la VAM más que el tiempo.</p>'}
    <div class="scroll"><table class="tb asctb"><thead><tr><th></th>${C.map((c,i)=>`<th><i style="background:${CL_AC[i%4]}"></i>${i+1}</th>`).join('')}<th>Dif.</th></tr></thead><tbody>
    ${row('Tiempo',MC.time,c=>c.t,mmss,d=>d<0)}${row('Velocidad media',MC.spd,(c,e)=>e?e.v:c.v,v=>nf(v,1)+' km/h',d=>d>0)}${row('FC media',MC.hr,(c,e)=>e&&e.hr?e.hr:null,v=>Math.round(v)+' ppm',null)}${row('FC máxima',MC.hr,(c,e)=>e&&e.hrm||null,v=>v+' ppm',null)}
    ${row('Cadencia media',MC.cad,(c,e)=>e&&e.cad||null,v=>Math.round(v)+' rpm',null)}${row('Potencia media',MC.pw,(c,e)=>e&&e.pw||null,v=>Math.round(v)+' W',d=>d>0)}${row('Desnivel +',MC.grade,c=>c.gain,v=>Math.round(v)+' m',null)}${row('Pendiente media',MC.grade,c=>c.avg,v=>nf(v,1)+' %',null)}</tbody></table></div>
    ${sd?`<h4 class="sub">Tiempo por sector</h4><div class="ascsec">${sd.map((v,i)=>`<div><small>S${i+1}</small><b class="${v<-1?'ok':v>1?'bad':''}">${clSgn(Math.round(v),x=>x+' s')}</b></div>`).join('')}</div><p class="note">Cada intento se divide en 5 partes iguales de su distancia; negativo = más rápido en el último elegido.</p>`:''}</div>
  <div class="card asccon"><h3>${ic('flash')} Conclusión</h3><p>${esc(concl)}</p></div>`}`}
function clRecHtml(g,old){const A=clAllC||[],Y=new Map();A.forEach(c=>{const k=(c.date||'').slice(0,4);if(!k)return;const x=Y.get(k)||{k,n:0,up:0,vam:0};x.n++;x.up+=c.gain;if(c.vam&&c.meas&&c.vam>x.vam)x.vam=c.vam;Y.set(k,x)});
  const yrs=[...Y.values()].sort((a,b)=>b.k.localeCompare(a.k));
  return `${old.rec}<div class="card"><h3>Evolución anual en subidas</h3><div class="scroll"><table class="tb"><thead><tr><th>Año</th><th>Subidas</th><th>Desnivel en subidas</th><th>Mejor VAM</th></tr></thead><tbody>${yrs.map(x=>`<tr><td>${x.k}</td><td>${x.n}</td><td>${nf(x.up,0)} m</td><td>${x.vam?x.vam+' m/h':'–'}</td></tr>`).join('')}</tbody></table></div></div>${clCfgHtml()}`}
/* gráficos después de pintar (necesitan el ancho real) */
function clAfter(g){const m=$('#clMul');if(m){const att=g.find(c=>clKey(c)===clAtt)||g[g.length-1],S2=clSeg(att);if(S2)clMulti(m,S2,clOn)}
  const ev=$('#clEv2');if(ev)clEvo(ev,g);
  const ov=$('#clOv');if(ov&&clCa){const C=g.filter(c=>c.t&&clCa.s.includes(clKey(c))),Sx=C.map(clSeg).filter(Boolean);if(Sx.length>1)clOverlay(ov,Sx)}}
/* perfiles de elevación superpuestos: misma escala de altura (m) y distancia; cada intento con su color */
function clOverlay(el,Sx){const W=el.clientWidth||340,H=el.clientHeight||200,L0=Math.max(36,12+6.4*(nf(Math.max(...Sx.flat().map(p=>p.e)),0)+' m').length),R0=10,T0=10,B0=22,D=Math.max(...Sx.map(S=>S[S.length-1].d)),es=Sx.flat().map(p=>p.e),lo=Math.min(...es),hi=Math.max(...es)+1,pd=(hi-lo)*.06;
  const x=d=>L0+(W-L0-R0)*d/D,y=e=>T0+(H-T0-B0)*(1-(e-lo+pd)/(hi-lo+2*pd));let o='';
  for(let i=0;i<=3;i++){const v=lo-pd+(hi-lo+2*pd)*(1-i/3),yy=y(v);o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-opacity=".7"/><text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="10.5" fill="var(--mute)">${nf(v,0)}${i?'':' m'}</text>`}
  const km=D/1000,stp=[.5,1,2,5,10].find(v=>km/v<=6)||20;for(let k=0;k<=km+1e-9;k+=stp)o+=`<text x="${x(k*1000)}" y="${H-5}" text-anchor="middle" font-size="10.5" fill="var(--mute)">${nf(k,stp<1?1:0)}${k?'':' km'}</text>`;
  Sx.forEach((S,i)=>{o+=`<path d="${S.map((p,j)=>(j?'L':'M')+x(p.d).toFixed(1)+','+y(p.e).toFixed(1)).join('')}" fill="none" stroke="${CL_AC[i%4]}" stroke-width="2" stroke-linejoin="round"/>`});el.innerHTML=o}
$('#clh').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cltab){clTab=b.dataset.cltab;clHistRender();$('#clh .sbox')&&($('#clh').scrollTop=0);return}
  if(b.dataset.clm){clOn[b.dataset.clm]=!clOn[b.dataset.clm];b.setAttribute('aria-pressed',!!clOn[b.dataset.clm]);const g=clGs.find(g=>g.some(c=>clKey(c)===clGK));if(g)clAfter(g);return}
  if(b.dataset.clatt){clAtt=b.dataset.clatt;clHistRender();return}
  if(b.id==='clToCmp'){clTab='cmp';clHistRender();return}
  if(b.id==='clNmB'){const f=$('#clNmF');f.hidden=!f.hidden;if(!f.hidden)$('#clNmI').focus();return}
  if(b.id==='clRetry'){clHist();return}});
$('#clh').addEventListener('submit',e=>{if(e.target.id!=='clNmF')return;e.preventDefault();const g=clGs.find(g=>g.some(c=>clKey(c)===clGK)),att=g&&(g.find(c=>clKey(c)===clAtt)||g[g.length-1]);if(!att)return;
  clSetName(att,$('#clNmI').value);toast($('#clNmI').value.trim()?'Nombre guardado':'Nombre quitado');clHistRender()});
$('#clh').addEventListener('change',e=>{const t=e.target;if(t.id==='clGSel'){clGK=t.value;clAtt=null;clCa=null;clHistRender();return}
  if(t.dataset.clca){const k=t.dataset.clca;if(t.checked){if(clCa.s.length>=4){t.checked=false;toast('Máximo 4 intentos');return}clCa.s.push(k)}else clCa.s=clCa.s.filter(x=>x!==k);
    const g=clGs.find(g=>g.some(c=>clKey(c)===clGK));if(g){const ord=g.map(clKey);clCa.s.sort((a,b)=>ord.indexOf(a)-ord.indexOf(b))}clHistRender()}});
/* Salidas y Progreso juntos: tres segmentos en la misma sección */
function setSeg(which){showDone=which==='H';const g=which==='G';setTimeout(()=>{if(typeof bnavMark==='function')bnavMark()},0);
  [['#segP','P'],['#segH','H'],['#segG','G']].forEach(([id,k])=>$(id).setAttribute('aria-pressed',k===which));
  $('#rides').hidden=g;$('#formBox').hidden=!g;$('#plHead').hidden=which!=='P';$('#tlHead').hidden=which!=='H';if(g){document.body.dataset.seg='prog';renderPerf();const sm=$('#sumMap');if(sm){const tr=load().filter(r=>r.done).map(r=>actOf(r).pts).filter(p=>p.length>1),key=tr.length+':'+tr.reduce((s,p)=>s+p.length,0);(miniC['all'+key]?Promise.resolve(miniC['all'+key]):miniMap(tr,640,320,0,true).then(u=>miniC['all'+key]=u)).then(u=>{const el=$('#sumMap');if(el&&u)el.innerHTML='<img alt="Mapa con todas tus salidas" src="'+u+'">'}).catch(()=>{})}}else{delete document.body.dataset.seg;renderRides()}
  setTimeout(()=>{map.invalidateSize();mapProfUpd()},60)}
