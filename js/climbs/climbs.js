/* BiciCleteam · análisis avanzado de subidas (módulo 4)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Análisis avanzado de subidas (módulo 4) — docs/SUBIDAS.md =====
   Reutiliza: findClimbsIn (detector de la planificación), rideS (serie limpia de una salida: altura suavizada,
   saltos de GPS descartados, velocidad y sensores), gradeAt/GC/anlChart (pendiente y perfil del módulo 5).
   Los resultados se guardan en IndexedDB (clave «subidas») por salida, con la versión del algoritmo y los
   umbrales: si cambian, se recalculan. Las salidas nunca se modifican. */
const CL_V=4,/* 3: pendientes sin cruzar cortes del GPS · 4: km escalados a la distancia de la salida (BUG-003) */CLK='salidas-bici-subidas';
let clCfg={minLen:500,minGain:15,th:[1,2.5,5,8]};try{Object.assign(clCfg,JSON.parse(localStorage.getItem(CLK)||'{}'))}catch(e){}
const CL_N=['Fácil','Moderada','Exigente','Muy exigente','Extrema'],CL_C=['#2f9e5b','#d9a400','#ef7d1a','#d7263d','#7a1f3d'];
const clSig=()=>CL_V+'|'+clCfg.minLen+'|'+clCfg.minGain+'|'+clCfg.th.join(',');
/* índice de dificultad: núcleo FIETS (desnivel² / (10 × distancia), que junta desnivel, distancia y pendiente),
   + rampas duras (0,1 por punto de pendiente máxima sobre 12 %) + altura sobre 1.000 m (1 por cada 1.000 m) */
const clIndex=c=>c.gain*c.gain/(10*Math.max(1,c.len))+Math.max(0,c.max-12)*.1+Math.max(0,(c.top||0)-1000)/1000;
const clClass=I=>{let k=0;clCfg.th.forEach(t=>{if(I>=t)k++});return k};
/* serie de puntos: medida (salida grabada) o estimada (ruta planificada: tiempos según tu ritmo) */
function clSeries(r){if(r.done&&r.act&&r.act.pts&&r.act.pts.length>2)return {S:rideS(r.act.pts,r.act.dist),meas:true};
  const S=(r.samples||[]).filter(p=>p.lat!=null&&p.e!=null).map(p=>({d:p.d,lat:p.lat,lng:p.lng,e:p.e}));return {S,meas:false}}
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
function clForRide(r){const n=r.act&&r.act.pts?r.act.pts.length+':'+Math.round(r.act.dist||0):(r.samples||[]).length+':'+Math.round((+r.km||0)*1000),k=clSig(),c=CLC[r.id];
  if(c&&c.sig===k&&c.n===n)return c.cl;const {S,meas}=clSeries(r),cl=clDetect(S,meas,r);if(r.done){CLC[r.id]={sig:k,n,cl};clSave()}return cl}
/* todas las subidas de las salidas hechas, en tandas para no trabar la pantalla */
async function clAll(onProg){await clLoad();const R=load().filter(r=>r.done&&r.act&&r.act.pts&&r.act.pts.length>2),out=[];
  for(let i=0;i<R.length;i++){const r=R[i];clForRide(r).forEach(c=>out.push({...c,rid:r.id,rname:r.name,date:r.date||''}));if(i%4===3){onProg&&onProg(i+1,R.length);await new Promise(ok=>setTimeout(ok,0))}}
  const ids=new Set(R.map(r=>r.id));Object.keys(CLC).forEach(id=>{if(!ids.has(id)&&!load().some(r=>r.id===id))delete CLC[id]});clSave();return out}
/* mismo segmento: inicio y fin a ≤150 m, largo a ±15 % y desnivel a ±25 % (mín. 15 m) */
const clSame=(x,y)=>hav(x.a,y.a)<=150&&hav(x.b,y.b)<=150&&Math.abs(x.len-y.len)<=Math.max(x.len,y.len)*.15&&Math.abs(x.gain-y.gain)<=Math.max(15,Math.max(x.gain,y.gain)*.25);
function clGroups(all){const G=[];all.slice().sort((x,y)=>x.date.localeCompare(y.date)).forEach(c=>{const g=G.find(g=>clSame(g[0],c));if(g){if(!g.some(x=>x.rid===c.rid&&Math.abs(x.s-c.s)<50))g.push(c)}else G.push([c])});return G}
/* nombre de la subida (OpenStreetMap, climbNameAt de routing/ports) o «Subida N» */
const clNm=c=>c&&c.a&&c.b?climbNameAt(c.a,c.b):null,clTitle=c=>clNm(c)||'Subida '+c.n;
const clName=c=>`${clNm(c)?clNm(c)+' · ':''}${CL_N[c.k]} · ${fmtKm(c.len)} al ${nf(c.avg,1)} %`;
/* busca en OpenStreetMap los nombres de la zona de estas subidas; si llegan nombres nuevos, vuelve a dibujar */
async function clNamesFor(list,redraw){const AB=(list||[]).filter(c=>c.a&&c.b).map(c=>[c.a,c.b]);if(!AB.length)return;
  try{if(await fetchClimbNames(AB)&&redraw)redraw()}catch(e){console.warn('nombres de subidas',e)}}
const clKm=c=>'km '+nf(c.s/1000,1);
/* ---- ficha de una subida ---- */
let clCur=null,clMap=null,clLy=null,clScrubPrev=null;
function clOpen(rid,i,list){const r=load().find(x=>x.id===rid);if(!r)return;const cl=list||clForRide(r),c=cl[i];if(!c)return;clCur={rid,i,cl};
  const {S}=clSeries(r),E=S.filter(p=>p.e!=null),seg=E.filter(p=>p.d>=c.s-1&&p.d<=c.e+1),d0=seg.length?seg[0].d:0,S2=seg.map(p=>({...p,d:p.d-d0}));
  const same=c.meas?clSameIn(c,rid):[];
  const k2=(l,v,t)=>`<div${t?` title="${esc(t)}"`:''}><small>${l}</small><b>${v}</b></div>`,na='<span class="clna">sin datos</span>';
  $('#clT').textContent=clNm(c)||`Subida ${c.n} de ${cl.length}`;$('#clS').textContent=`${clNm(c)?`Subida ${c.n} de ${cl.length} · `:''}${r.name} · ${clKm(c)}`;
  clNamesFor(cl,()=>{if(clCur&&clCur.rid===rid&&clCur.i===i&&!$('#clT').closest('[hidden]'))clOpen(rid,i,list)});
  $('#clB').innerHTML=`<div class="clhd"><span class="clchip" style="background:${CL_C[c.k]}">${CL_N[c.k]}</span><small>Índice ${nf(c.I,1)} · ${c.meas?'tiempos medidos':'tiempos estimados con tu ritmo'}</small></div>
    <div class="clmap" id="clMap"></div>
    <div class="ch rvch"><div class="chh"><b>Perfil</b><small></small></div><div class="fig2"><svg data-k="e" id="clPr"></svg></div></div>
    <div class="kpis clk">${k2('Distancia',fmtKm(c.len))}${k2('Desnivel',Math.round(c.gain)+' m')}${k2('Pendiente media',nf(c.avg,1)+' %')}${k2('Pendiente máx.',Math.round(c.max)+' %','Máxima en tramos de 200–300 m')}${k2('Altura',Math.round(c.e0)+' → '+Math.round(c.e1)+' m')}
      ${k2(c.est?'Tiempo (estimado)':'Tiempo',c.t?fmtDur(c.t):na,c.meas?'En movimiento: no cuenta las detenciones':'')}${k2('Vel. media',c.v?nf(c.v,1)+' km/h':na)}${k2('Vel. máxima',c.vmax?nf(c.vmax,1)+' km/h':na)}${k2(c.est?'VAM (estimada)':'VAM',c.vam?c.vam+' m/h':na,'Metros de desnivel por hora')}
      ${c.meas?k2('Pulso medio / máx.',c.hr?c.hr+' / '+c.hrm+' ppm'+(hrZone(c.hr)!=null?` <small style="color:${ZC[hrZone(c.hr)]}">Z${hrZone(c.hr)+1}</small>`:''):na)+k2('Cadencia media',c.cad?c.cad+' rpm':na)+k2('Potencia media',c.pw?c.pw+' W':na):''}</div>
    ${c.meas?['v','hr','cad','pw'].map(k=>`<div class="ch"><div class="chh"><b>${{v:'Velocidad',hr:'Pulso',cad:'Cadencia',pw:'Potencia'}[k]}</b><small></small></div><div class="fig2"><svg data-k="${k}"></svg></div></div>`).join(''):''}
    ${same.length>1?`<h3 class="sub">Veces que subiste este segmento (${same.length})</h3><div class="fig2 clev"><svg id="clEv"></svg></div><ul class="cllist">${same.slice().reverse().map(x=>`<li${x.rid===rid&&Math.abs(x.s-c.s)<50?' class="me"':''}><span>${(x.date||'').split('-').reverse().join('/')}</span><b>${x.t?mmss(x.t):'–'}</b><span>${x.vam?x.vam+' m/h':''}</span><span>${x.hr?x.hr+' ppm':''}</span></li>`).join('')}</ul><p class="note">Se considera el mismo segmento si el inicio y el final están a menos de 150 m, y el largo y el desnivel son parecidos.</p>`:''}`;
  $('#clf').hidden=false;$('#clf').scrollTop=0;$('#clPrev').disabled=i<=0;$('#clNext').disabled=i>=cl.length-1;
  requestAnimationFrame(()=>{anlChart($('#clPr'),S2,'e','#ff7a1a','m',0);if(c.meas)['v','hr','cad','pw'].forEach(k=>{const el=$(`#clB svg[data-k="${k}"]`);if(el)anlChart(el,S2,k,{v:'#3fb6ff',hr:'#d7263d',cad:'#1a73e8',pw:'#8e44ad'}[k],{v:'km/h',hr:'ppm',cad:'rpm',pw:'W'}[k],k==='v'?1:0)});
    if(same.length>1)clEvo($('#clEv'),same);
    if(clMap){try{clMap.remove()}catch(_){}}clMap=L.map('clMap',{zoomControl:false,attributionControl:true});clMap.attributionControl.setPrefix(false);
    {const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(clMap)}const full=S.filter(p=>p.lat!=null).map(p=>[p.lat,p.lng]),sl=seg.map(p=>[p.lat,p.lng]),cm=L.circleMarker(sl[0]||[0,0],{radius:7,color:'#fff',weight:3,fillColor:'#3fb6ff',fillOpacity:1});
    clLy=L.layerGroup([L.polyline(thinIdx(full.length,800).map(i=>full[i]),{color:'#8a94a6',weight:3,opacity:.6}),...clSegLines(seg),L.circleMarker(sl[0],{radius:7,color:'#fff',weight:3,fillColor:'#2f9e5b',fillOpacity:1}),L.circleMarker(sl[sl.length-1],{radius:7,color:'#fff',weight:3,fillColor:'#d7263d',fillOpacity:1})]).addTo(clMap);
    clScrubPrev=anlScrub;anlScrub=p=>{if(!p){cm.remove();return}cm.setLatLng([p.lat,p.lng]).addTo(clMap)};
    clMap.invalidateSize();if(sl.length>1)clMap.fitBounds(L.latLngBounds(sl),{padding:[24,24]})})}
/* la subida pintada por pendiente en el mapa (mismos colores del perfil) */
/* color por pendiente en 200 m (gradeAtS), igual que el perfil: antes 6 puntos, que en rutas planificadas eran pocos metros y saltaba de color */
function clSegLines(seg){const out=[];let run=null;for(let i=1;i<seg.length;i++){const c=GC(Math.max(0,gradeAtS(seg,i)??0));if(!run||run.c!==c){if(run)out.push(L.polyline(run.p,{color:run.c,weight:6}));run={c,p:[[seg[i-1].lat,seg[i-1].lng]]}}run.p.push([seg[i].lat,seg[i].lng])}if(run)out.push(L.polyline(run.p,{color:run.c,weight:6}));return out}
function clSameIn(c,rid){const out=[];Object.entries(CLC).forEach(([id,x])=>{const r=load().find(q=>q.id===id);if(!r)return;(x.cl||[]).forEach(y=>{if(clSame(c,y))out.push({...y,rid:id,date:r.date||''})})});if(!out.some(x=>x.rid===rid))out.push({...c,rid,date:(load().find(q=>q.id===rid)||{}).date||''});return out.sort((a,b)=>a.date.localeCompare(b.date))}
/* evolución del tiempo en el mismo segmento (más bajo = mejor) */
function clEvo(el,L_){const P=L_.filter(x=>x.t);if(P.length<2){el.parentElement.hidden=true;return}const W=el.clientWidth||320,H=el.clientHeight||140,l=44,rr=10,tt=12,bb=22,mx=Math.max(...P.map(x=>x.t)),mn=Math.min(...P.map(x=>x.t)),sp=Math.max(30,mx-mn),lo=mn-sp*.1,hi=mx+sp*.1;
  const x=i=>l+(W-l-rr)*(P.length>1?i/(P.length-1):.5),y=t=>tt+(H-tt-bb)*(t-lo)/(hi-lo);let o='';[lo,(lo+hi)/2,hi].forEach(v=>{o+=`<line x1="${l}" x2="${W-rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${mmss(v)}</text>`});
  o+=`<path d="${P.map((p,i)=>(i?'L':'M')+x(i)+','+y(p.t)).join('')}" fill="none" stroke="#f26b0f" stroke-width="2"/>`+P.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.t)}" r="4" fill="#f26b0f" stroke="var(--card)" stroke-width="2"><title>${(p.date||'').split('-').reverse().join('/')}: ${mmss(p.t)}</title></circle>`).join('')+`<text x="${l}" y="${H-5}" font-size="10.5" fill="var(--mute)">${(P[0].date||'').split('-').reverse().join('/')}</text><text x="${W-rr}" y="${H-5}" text-anchor="end" font-size="10.5" fill="var(--mute)">${(P[P.length-1].date||'').split('-').reverse().join('/')}</text>`;el.innerHTML=o}
function clClose(){$('#clf').hidden=true;if(clScrubPrev!==null){anlScrub=clScrubPrev;clScrubPrev=null}}
$('#clBack').onclick=clClose;$('#clPrev').onclick=()=>{if(clCur)clOpen(clCur.rid,clCur.i-1,clCur.cl)};$('#clNext').onclick=()=>{if(clCur)clOpen(clCur.rid,clCur.i+1,clCur.cl)};
/* ---- historial, récords, filtros y comparador ---- */
let clF={len:'',gain:'',k:''},clSel=new Set(),clAllC=null;
async function clHist(){$('#clh').hidden=false;$('#clhB').innerHTML='<p class="note">Analizando tus salidas…</p>';
  clAllC=await clAll((i,n)=>{const b=$('#clhB');if(b)b.innerHTML=`<p class="note">Analizando tus salidas… ${i} de ${n}</p>`});clHistRender()}
function clHistRender(){const A=clAllC||[],box=$('#clhB');if(!A.length){box.innerHTML='<p class="note">Aún no hay subidas en tus salidas grabadas (o no tienen datos de altura).</p>'+clCfgHtml();return}
  const okL=c=>!clF.len||(clF.len==='a'?c.len<2000:clF.len==='b'?c.len<5000&&c.len>=2000:clF.len==='c'?c.len<10000&&c.len>=5000:c.len>=10000),okG=c=>!clF.gain||(clF.gain==='a'?c.gain<100:clF.gain==='b'?c.gain<300&&c.gain>=100:clF.gain==='c'?c.gain<600&&c.gain>=300:c.gain>=600);
  const L_=A.filter(c=>okL(c)&&okG(c)&&(clF.k===''||c.k===+clF.k)).sort((x,y)=>y.date.localeCompare(x.date)||x.s-y.s);
  const best=(f,lbl,fmt)=>{const b=A.filter(c=>f(c)!=null).sort((x,y)=>f(y)-f(x))[0];return b?`<button class="rec" data-clo="${esc(b.rid)}|${b.n-1}"><span>${ic('climb')}</span><span><small>${lbl}</small><b>${fmt(f(b))}</b><em>${esc(b.rname)} · ${clKm(b)} · ${(b.date||'').split('-').reverse().join('/')}</em></span></button>`:''};
  const G=clGroups(A).filter(g=>g.length>1).sort((a,b)=>b.length-a.length);
  const chip=(key,v,n)=>`<button data-clf="${key}:${v}" aria-pressed="${clF[key]===v}">${n}</button>`;
  box.innerHTML=`<div class="card"><h3>Récords de subida</h3><div class="recs">${best(c=>c.vam,'Mayor VAM',v=>v+' m/h')}${best(c=>c.gain,'Mayor desnivel',v=>Math.round(v)+' m')}${best(c=>c.len,'Subida más larga',v=>fmtKm(v))}${best(c=>c.v,'Mejor velocidad media',v=>nf(v,1)+' km/h')}${best(c=>c.I,'La más difícil',v=>'índice '+nf(v,1))}</div></div>
    ${G.length?`<div class="card"><h3>Subidas que repites</h3><ul class="clrep">${G.slice(0,12).map(g=>{const T=g.filter(x=>x.t),b=T.slice().sort((x,y)=>x.t-y.t)[0],l=g[g.length-1];return `<li><button data-clo="${esc(l.rid)}|${l.n-1}"><span class="clchip" style="background:${CL_C[l.k]}">${CL_N[l.k]}</span><span><b>${fmtKm(l.len)} al ${nf(l.avg,1)} % · +${Math.round(l.gain)} m</b><small>${g.length} veces · mejor ${b?mmss(b.t)+' ('+(b.date||'').split('-').reverse().join('/')+')':'–'} · última ${l.t?mmss(l.t):'–'}</small></span></button></li>`}).join('')}</ul></div>`:''}
    <div class="card"><h3>Todas tus subidas (${L_.length})</h3>
      <div class="clfl"><span>Largo</span>${chip('len','','Todas')}${chip('len','a','< 2 km')}${chip('len','b','2–5 km')}${chip('len','c','5–10 km')}${chip('len','d','> 10 km')}</div>
      <div class="clfl"><span>Desnivel</span>${chip('gain','','Todos')}${chip('gain','a','< 100 m')}${chip('gain','b','100–300')}${chip('gain','c','300–600')}${chip('gain','d','> 600 m')}</div>
      <div class="clfl"><span>Dificultad</span>${chip('k','','Todas')}${CL_N.map((n,i)=>chip('k',String(i),n)).join('')}</div>
      <p class="note">Marca dos o más para compararlas.</p>
      <ul class="clall">${L_.slice(0,150).map(c=>{const id=c.rid+'|'+(c.n-1);return `<li><input type="checkbox" data-cls="${esc(id)}"${clSel.has(id)?' checked':''} aria-label="Comparar"><button data-clo="${esc(id)}"><span class="clchip" style="background:${CL_C[c.k]}">${CL_N[c.k]}</span><span><b>${fmtKm(c.len)} · +${Math.round(c.gain)} m · ${nf(c.avg,1)} %</b><small>${esc(c.rname)} · ${(c.date||'').split('-').reverse().join('/')} · ${c.t?mmss(c.t):'sin tiempo'}${c.vam?' · '+c.vam+' m/h':''}</small></span></button></li>`}).join('')}</ul>
      <button class="pri" id="clCmp" style="width:100%;margin-top:8px"${clSel.size>1?'':' disabled'}>Comparar ${clSel.size>1?clSel.size:''}</button></div>
    <div id="clCmpBox"></div>${clCfgHtml()}`}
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
/* Salidas y Progreso juntos: tres segmentos en la misma sección */
function setSeg(which){showDone=which==='H';const g=which==='G';
  [['#segP','P'],['#segH','H'],['#segG','G']].forEach(([id,k])=>$(id).setAttribute('aria-pressed',k===which));
  $('#rides').hidden=g;$('#formBox').hidden=!g;$('#plHead').hidden=which!=='P';$('#tlHead').hidden=which!=='H';if(g){document.body.dataset.seg='prog';renderPerf();const sm=$('#sumMap');if(sm){const tr=load().filter(r=>r.done).map(r=>actOf(r).pts).filter(p=>p.length>1),key=tr.length+':'+tr.reduce((s,p)=>s+p.length,0);(miniC['all'+key]?Promise.resolve(miniC['all'+key]):miniMap(tr,640,320,0,true).then(u=>miniC['all'+key]=u)).then(u=>{const el=$('#sumMap');if(el&&u)el.innerHTML='<img alt="Mapa con todas tus salidas" src="'+u+'">'}).catch(()=>{})}}else{delete document.body.dataset.seg;renderRides()}
  setTimeout(()=>{map.invalidateSize();mapProfUpd()},60)}
