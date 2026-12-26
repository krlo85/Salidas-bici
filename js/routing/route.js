/* BiciCleteam · ruteo (BRouter), elevación, cifras, perfil y clima de Planificar
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- ruteo ---------- */
function classify(tags){
  const t={};String(tags||'').split(' ').forEach(p=>{const i=p.indexOf('=');if(i>0)t[p.slice(0,i)]=p.slice(i+1)});
  const h=t.highway||'',s=t.surface||'';let sk='sd';
  if(s){if(/^(asphalt|paved|concrete|chipseal|metal|wood)/.test(s))sk='asf';else if(/paving_stones|sett|cobblestone|unhewn/.test(s))sk='ado';else if(/compacted|gravel|pebblestone/.test(s))sk='rip';else sk='tie'}
  else if(/^(motorway|trunk|primary|secondary|tertiary|residential|living_street|service|unclassified|cycleway|road)/.test(h))sk='asf';
  else if(h==='track'&&t.tracktype==='grade1')sk='asf';
  else if(h==='track')sk=t.tracktype==='grade2'?'rip':'tie';
  const cw=[t.cycleway,t['cycleway:right'],t['cycleway:left'],t['cycleway:both']].join(' ');
  let wk='otro';
  if(h==='cycleway'||t.bicycle==='designated'||/lane|track/.test(cw))wk='cic';
  else if(h==='track')wk='hue';
  else if(/^(path|footway|bridleway|steps|pedestrian)/.test(h))wk='sen';
  else if(/^(motorway|trunk|primary)/.test(h))wk='carr';
  else if(/^(secondary|tertiary)/.test(h))wk='ppal';
  else if(/^(residential|living_street|service|unclassified|road)/.test(h))wk='calle';
  return [sk,wk];
}
function parseBrouter(f){
  const t=f.geometry.coordinates.map(c=>[c[1],c[0],c[2]??null]);
  const m=(f.properties&&f.properties.messages)||[],h=m[0]||[];
  const iLo=h.indexOf('Longitude'),iLa=h.indexOf('Latitude'),iW=h.indexOf('WayTags');
  const s=[],g=[];
  if(iW>=0&&m.length>1){let i=1;
    for(let k=0;k<t.length-1;k++){const row=m[i];s.push(classify(row?row[iW]:''));g.push(row?row[iW]:'');
      if(row&&i<m.length-1&&Math.abs(+row[iLo]-Math.round(t[k+1][1]*1e6))<=2&&Math.abs(+row[iLa]-Math.round(t[k+1][0]*1e6))<=2)i++}}
  return {t,s,g,src:'brouter'};
}
async function viaBrouter(){
  /* criterio elegido en ⚙ durante la navegación: se usa la ruta ya calculada o se pide con ese criterio */
  if(rmApply){const f=rmApply.f;rmApply=null;return parseBrouter(f)}
  if(routeMode&&routeMode!=='best'){const r=await rmRoute(wps.map(w=>w.lng.toFixed(6)+','+w.lat.toFixed(6)).join('|'),routeMode);if(r)return parseBrouter(r.f)}
  /* "Evitar tráfico" (como el ruteo por popularidad de Komoot o el heatmap de Strava, pero gratis): perfiles BRouter de poco tráfico */
  const low=lowTr&&sport==='ruta',pk=sport+(low?'-low':''),list=low?['fastbike-lowtraffic','safety',...SPORTS[sport].p]:SPORTS[sport].p;
  const cand=okProf[pk]?[okProf[pk]]:list;
  const ll=wps.map(w=>w.lng.toFixed(6)+','+w.lat.toFixed(6)).join('|');
  for(const p of cand){
    try{const r=await fetch(`https://brouter.de/brouter?lonlats=${ll}&profile=${p}&alternativeidx=0&format=geojson`);
      if(!r.ok)continue;const j=await r.json(),f=j.features&&j.features[0];if(!f)continue;
      okProf[pk]=p;return parseBrouter(f)}catch(e){}
  }
  return null;
}
async function viaOsrm(){
  try{const r=await fetch('https://routing.openstreetmap.de/routed-bike/route/v1/driving/'+wps.map(w=>w.lng.toFixed(6)+','+w.lat.toFixed(6)).join(';')+'?overview=full&geometries=geojson');
    const j=await r.json();if(j.code==='Ok')return {t:j.routes[0].geometry.coordinates.map(c=>[c[1],c[0],null]),s:[],src:'osrm'}}catch(e){}
  return null;
}
async function recompute(){
  const my=++run;saveDraft();
  if(wps.length<2){track=wps.map(w=>[w.lat,w.lng,null]);seg=[];samples=[];src='';paint();return}
  $('#tip').textContent='Calculando ruta…';
  let r=await viaBrouter();if(my!==run)return;
  if(!r){r=await viaOsrm();if(my!==run)return;if(r)toast('Ruta calculada con el servicio alternativo (sin datos de superficie)')}
  if(!r){r={t:wps.map(w=>[w.lat,w.lng,null]),s:[],src:'recta'};toast('No se pudo calcular por caminos; uso línea recta')}
  track=r.t;seg=r.s;segRaw=r.g||[];src=r.src;
  await buildSamples(my);
}

/* ---------- elevación ---------- */
const ecache=new Map();
async function elevations(pts){
  const key=p=>p[0].toFixed(4)+','+p[1].toFixed(4);
  const need=[...new Set(pts.map(key).filter(k=>!ecache.has(k)))];
  const ch=[];for(let i=0;i<need.length;i+=100)ch.push(need.slice(i,i+100));
  /* de a 4 consultas a la vez para no saturar Open-Meteo en rutas largas */
  let next=0;const worker=async()=>{while(next<ch.length){const c=ch[next++];
    const r=await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${c.map(k=>k.split(',')[0]).join(',')}&longitude=${c.map(k=>k.split(',')[1]).join(',')}`);if(!r.ok)throw new Error('elev');const j=await r.json();
    c.forEach((k,i)=>ecache.set(k,j.elevation[i]))}};
  await Promise.all([worker(),worker(),worker(),worker()]);
  return pts.map(p=>ecache.get(key(p)));
}
/* una muestra cada 30 m (hasta 240 km); antes eran máx. 400 muestras y en 100 km quedaba una cada 250 m */
const SAMPLE_M=30;
async function buildSamples(my){
  const c=cum(track),D=c[c.length-1]||0;
  if(D<1){samples=[];paint();return}
  const hasE=track.every(p=>p[2]!=null),n=Math.max(2,Math.min(8000,Math.ceil(D/SAMPLE_M)+1)),s=[];let k=0;
  for(let i=0;i<n;i++){const d=D*i/(n-1);while(k<c.length-2&&c[k+1]<d)k++;
    const sg=c[k+1]-c[k]||1,f=Math.min(1,Math.max(0,(d-c[k])/sg)),a=track[k],b=track[k+1];
    s.push({d,lat:a[0]+(b[0]-a[0])*f,lng:a[1]+(b[1]-a[1])*f,e:hasE?a[2]+(b[2]-a[2])*f:null})}
  if(!hasE){
    $('#tip').textContent='Obteniendo elevación…';
    try{const e=await elevations(s.map(p=>[p.lat,p.lng]));s.forEach((p,i)=>p.e=e[i])}catch(err){toast('No se pudo obtener la elevación')}
  }
  if(my!==run)return;
  if(imported&&hasE)smoothE(s,Math.min(150,Math.max(60,D/40)));
  samples=s;paint();
}
/* las alturas de un GPS (salidas grabadas, GPX importados) traen ruido de unos metros: promedio ponderado por distancia en una ventana de ±hw metros, para que el perfil, las pendientes y las curvas no salgan quebrados */
function smoothE(s,hw){const e=s.map(p=>p.e);let j0=0;for(let i=0;i<s.length;i++){const x=s[i].d;while(s[j0].d<x-hw)j0++;let sw=0,se=0;for(let j=j0;j<s.length&&s[j].d<=x+hw;j++){const w=1-Math.abs(s[j].d-x)/hw;if(w>0&&e[j]!=null&&s[j].sg===s[i].sg){sw+=w;se+=w*e[j]}/* sg: tramo entre cortes del GPS (rideS); no se promedia a través de un corte */}if(sw&&e[i]!=null)s[i].e=se/sw}return s}

/* ---------- cifras ---------- */
/* subida y bajada con el mismo umbral que la grabación en ruta (3 m), para que "Plan vs. real" sea comparable */
const GAIN_TH=3;
/* subida y bajada de una salida grabada con la altura del GPS suavizada (el ruido de unos metros ya no suma subidas falsas) */
function gpsGain(pts){if(!pts||pts.length<3||pts.filter(p=>p[2]!=null).length<pts.length*.6)return null;const S=rideS(pts);return gainOf(S.map(p=>p.e),GAIN_TH)}
/* una vez: recalcula la subida de las salidas ya guardadas */
function upMigrate(){let ch=false;const all=RIDES.map(r=>{const A=r.act;if(!r.done||!A||!A.pts||A.upv===2)return r;const g=gpsGain(A.pts);if(!g)return {...r,act:{...A,upv:2}};ch=true;const up=Math.round(g.up);
  return {...r,act:{...A,up,upRaw:A.upRaw??A.up,upv:2},...(r.imported?{up}:{})}});if(ch||all.some((r,i)=>r!==RIDES[i]))store(all)}
function gainOf(e,th){let up=0,dn=0,ref=null;for(const v of e){if(v==null)continue;if(ref==null){ref=v;continue}const d=v-ref;if(d>=th){up+=d;ref=v}else if(-d>=th){dn-=d;ref=v}}return {up,dn}}
function stats(){
  const D=samples.length?samples[samples.length-1].d:0;let up=0,dn=0,mx=null;
  const e=samples.map(p=>p.e);
  if(e.length&&e.every(v=>v!=null)){
    const sm=e.map((v,i)=>{const a=e.slice(Math.max(0,i-2),i+3);return a.reduce((x,y)=>x+y,0)/a.length});
    ({up,dn}=gainOf(sm,GAIN_TH));mx=e.reduce((m,v)=>v>m?v:m,-1e9)}
  return {D,up,dn,mx};
}
const hours=(D,up,sp,spd)=>D/1000/Math.max(5,spd||SPORTS[sp].v)+up/SPORTS[sp].cl;
function difficulty(D,up,sp){const eq=D/1000*SPORTS[sp].m+up/10;return eq<60?['Fácil','']:eq<130?['Intermedia','m']:['Difícil','h']}
function paint(){
  renderRoute();
  const s=stats(),spd=+$('#fSpd').value;
  $('#sD').textContent=fmtKm(s.D);$('#sU').textContent=Math.round(s.up)+' m';$('#sB').textContent=Math.round(s.dn)+' m';
  if(s.D){const h=planHours(s);$('#sT').innerHTML=h<1?`${Math.max(1,Math.round(h*60))}<i>min</i>`:`${Math.floor(h)}<i>h</i>${pad(Math.round(h%1*60))}<i>min</i>`;
    const [dn,dc]=difficulty(s.D,s.up,sport);const d=$('#diff');d.hidden=false;d.className='diff '+dc;d.textContent=dn}
  else{$('#sT').textContent='–';$('#diff').hidden=true}
  /* resumen siempre a la vista arriba de la hoja (antes había que bajar para ver tiempo, km y subida) */
  $('#rSum').hidden=!s.D;if(s.D){const h_=planHours(s);$('#rsT').textContent=fmtH(h_);$('#rsM').textContent=`${fmtKm(s.D)} · ↑${Math.round(s.up)} m · ${difficulty(s.D,s.up,sport)[0]}`}
  $('#tip').textContent=samples.length?'Desliza sobre el perfil para ver cada punto en el mapa.':'';
  findClimbs();drawProfile();renderSurf();renderClimbs();weather();sunInfo();paceNote();extrasAfterPaint();wcPaint();
  if(nav&&nav.rerouting&&samples.length){nav.rerouting=false;navReset();updNav()}
}
function renderRoute(){
  {const n=$('#bNav');if(n)n.innerHTML=track.length<2?ic('rec')+' Comenzar a grabar (sin ruta)':ic('play')+' Navegar esta ruta';const f=$('#bFree');if(f)f.hidden=track.length<2}
  document.body.classList.toggle('hasroute',track.length>1);routeG.clearLayers();setTimeout(()=>{try{drawPhotos()}catch(e){}},0);if(track.length<2){try{arrowG.clearLayers();cmOk=false;cmLegend()}catch(e){}return}
  const ll=track.map(p=>[p[0],p[1]]);
  L.polyline(ll,{color:'#fff',weight:6,opacity:.9,lineCap:'round',lineJoin:'round'}).addTo(routeG);
  const cols=segColors();cmOk=!!cols;try{cmLegend()}catch(e){}
  if(!cols){L.polyline(ll,{color:ROUTE,weight:3,opacity:1}).addTo(routeG);addDragHit();drawArrows();if(typeof drawClimbHL==='function')drawClimbHL();return}
  let st=0;for(let k=1;k<=cols.length;k++){if(k===cols.length||cols[k]!==cols[st]){L.polyline(ll.slice(st,k+1),{color:cols[st],weight:3,opacity:1}).addTo(routeG);st=k}}
  addDragHit();drawArrows();if(typeof drawClimbHL==='function')drawClimbHL();
}
/* flechas con el sentido de circulación, cada ~110 px de pantalla (se rehacen al cambiar el zoom) */
const arrowG=L.layerGroup().addTo(map);
const ARROW='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 11L8 5l4.5 6" fill="none" stroke="#0b0d10" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/><path d="M3.5 11L8 5l4.5 6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* dibuja en G las flechas del recorrido T (c = distancias acumuladas) sobre el mapa m, cada `px` de pantalla; sirve para Planificar y la ficha.
   `win` = metros a cada lado para el rumbo: con el mapa alejado conviene la dirección general, no la de cada curva */
function dirArrows(m,T,c,G,px,win){
  G.clearLayers();if(T.length<2)return;
  const D=c[c.length-1],z=m.getZoom(),lat=m.getCenter().lat,mpp=40075016*Math.cos(lat*Math.PI/180)/2**(z+8),step=Math.max(60,px*mpp),w=win?Math.max(15,win*mpp):15,B=m.getBounds().pad(.2);let n=0;
  const at=d=>{let a=0,b=c.length-1;while(b-a>1){const k=(a+b)>>1;if(c[k]<=d)a=k;else b=k}const L0=c[b]-c[a],t=L0>0?Math.min(1,Math.max(0,(d-c[a])/L0)):0;return [T[a][0]+(T[b][0]-T[a][0])*t,T[a][1]+(T[b][1]-T[a][1])*t]};
  for(let d=step/2;d<D-step/4&&n<400;d+=step){const p=at(d);if(!B.contains(p))continue;const br=bearing(at(Math.max(0,d-w)),at(Math.min(D,d+w)));
    L.marker(p,{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:`<div class="rarr" style="transform:rotate(${br.toFixed(0)}deg)">${ARROW}</div>`,iconSize:[16,16],iconAnchor:[8,8]})}).addTo(G);n++}}
function drawArrows(){if(track.length<2){arrowG.clearLayers();return}dirArrows(map,track,tcum(),arrowG,110)}
map.on('zoomend moveend',()=>{if(track.length>1)drawArrows()});
/* arrastrar el trazado para pasar por otra calle (como Komoot) */
let dragHit=null,noClickUntil=0;
function addDragHit(){
  if(dragHit){dragHit.remove();dragHit=null}
  if(nav||imported||wps.length<2||track.length<2)return;
  dragHit=L.polyline(track.map(p=>[p[0],p[1]]),{color:'#000',opacity:0,weight:26,interactive:true,className:'rhit'}).addTo(routeG);
  const el=dragHit.getElement&&dragHit.getElement();if(el)el.addEventListener('pointerdown',routeDragStart);
}
function legIndex(ll){
  const n=track.length,cl=Math.cos(ll.lat*Math.PI/180),M=111320,c=[0];
  for(let k=1;k<n;k++)c.push(c[k-1]+hav(track[k-1],track[k]));
  const proj=(P,k0)=>{let b={o:1e18,d:0,k:k0};for(let k=k0;k<n-1;k++){const a=track[k],q=track[k+1],ax=(a[1]-P[1])*M*cl,ay=(a[0]-P[0])*M,dx=(q[1]-a[1])*M*cl,dy=(q[0]-a[0])*M,L2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L2)),o=Math.hypot(ax+t*dx,ay+t*dy);if(o<b.o-.5)b={o,d:c[k]+t*(c[k+1]-c[k]),k}}return b};
  const p=proj([ll.lat,ll.lng],0);let k0=0,idx=1;
  for(let j=1;j<wps.length-1;j++){const w=proj([wps[j].lat,wps[j].lng],k0);k0=w.k;if(w.d<=p.d)idx=j+1;else break}
  return idx;
}
function routeDragStart(ev){
  if(nav||curTab!=='plan'||imported||(ev.button!=null&&ev.button>0))return;
  ev.preventDefault();ev.stopPropagation();
  const start=map.mouseEventToLatLng(ev),x0=ev.clientX,y0=ev.clientY,idx=legIndex(start);
  map.dragging.disable();let moved=false,cur=start;
  const ghost=L.marker(start,{interactive:false,icon:L.divIcon({className:'',html:'<div class="wp gh"></div>',iconSize:[24,24],iconAnchor:[12,12]})}).addTo(map);
  const a=wps[idx-1],b=wps[idx];
  const guide=L.polyline([[a.lat,a.lng],start,[b.lat,b.lng]],{color:'#ff7a1a',weight:3,dashArray:'6 8',opacity:.9,interactive:false}).addTo(map);
  const mv=e=>{if(Math.hypot(e.clientX-x0,e.clientY-y0)>8)moved=true;cur=map.mouseEventToLatLng(e);ghost.setLatLng(cur);guide.setLatLngs([[a.lat,a.lng],cur,[b.lat,b.lng]])};
  const up=e=>{document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);
    map.dragging.enable();ghost.remove();guide.remove();noClickUntil=Date.now()+500;
    const w={lat:cur.lat,lng:cur.lng,name:''},n=wps.slice();n.splice(idx,0,w);setWps(n);nameWp(w);
    toast(moved?'Ruta desviada: recalculando…':'Parada agregada: arrástrala a otra calle')};
  document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
}
/* pendiente para colorear: promedio en 200 m (la altura del modelo de terreno viene en escalones y en tramos cortos da colores al azar) */
function gradeAt(d){return gradeAvg(d,100)}
function segColors(){
  if(cmode==='surf')return seg.length&&seg.length===track.length-1?seg.map(x=>SURF[x[0]].c):null;
  if(cmode==='wind')return wxRoute&&wxRoute.segCol.length===track.length-1?wxRoute.segCol:null;
  if(cmode==='pend'){if(samples.length<2||samples.some(p=>p.e==null))return null;const c=cum(track);return c.slice(0,-1).map((d,k)=>GC(gradeAt((d+c[k+1])/2)))}
  return null;
}
function renderSurf(){
  const ok=seg.length&&seg.length===track.length-1;
  ['#barS','#legS','#barW','#legW'].forEach(s=>$(s).innerHTML='');
  $('#surfNote').textContent=ok?'Datos de OpenStreetMap; “sin dato” son tramos sin superficie registrada.':track.length>1?(imported?'Las rutas importadas no traen superficie.':'No disponible para esta ruta (servicio alternativo).'):'Aparece cuando calculas una ruta.';
  if(!ok)return;
  const S={},W={};for(let k=0;k<seg.length;k++){const d=hav(track[k],track[k+1]);S[seg[k][0]]=(S[seg[k][0]]||0)+d;W[seg[k][1]]=(W[seg[k][1]]||0)+d}
  bar($('#barS'),$('#legS'),S,SURF);bar($('#barW'),$('#legW'),W,WAY);
}
function bar(el,leg,o,DEF){
  const tot=Object.values(o).reduce((a,b)=>a+b,0)||1,ks=Object.keys(DEF).filter(k=>o[k]>0).sort((a,b)=>o[b]-o[a]);
  el.innerHTML=ks.map(k=>`<i style="width:${o[k]/tot*100}%;background:${DEF[k].c}"></i>`).join('');
  leg.innerHTML=ks.map(k=>`<li><span style="background:${DEF[k].c}"></span>${DEF[k].n}<b>${fmtKm(o[k])}</b><em>${Math.round(o[k]/tot*100)} %</em></li>`).join('');
}

/* ---------- perfil ---------- */
/* perfil de elevación: se dibuja en la ficha (Perfil y subidas) y en una franja ancha sobre la parte inferior del mapa, como en Komoot */
const PROFS=[{fig:$('#fig'),svg:$('#svg'),tip:$('#tip'),empty:$('#empty'),geo:null},{fig:$('#mpFig'),svg:$('#mpSvg'),tip:$('#mpTip'),geo:null,map:true}];
let geo=null;
/* colores de pendiente por tramo, sin franjas de menos de 150 m (el modelo de terreno trae escalones que pintaban rayas sueltas) */
function profColors(){const n=samples.length,c=[];for(let i=1;i<n;i++)c.push(GC(gradeAt((samples[i-1].d+samples[i].d)/2)));
  const minN=Math.max(1,Math.round(150/((samples[n-1].d/(n-1))||30)));let i=0;
  while(i<c.length){let j=i;while(j+1<c.length&&c[j+1]===c[i])j++;if(j-i+1<minN&&i>0){for(let k=i;k<=j;k++)c[k]=c[i-1]}i=j+1}return c}
function drawProfileIn(P){
  if(P.map){const c=climbSel();if(c){P.geo=null;P.fig.onpointermove=null;if(P.fig.clientWidth>=60)drawClimbIn(c,P.svg,P.fig,P.tip);return}P.fig.onpointermove=null;P.fig.onpointerleave=null}
  const ok=samples.length>1&&samples.every(p=>p.e!=null);
  if(P.empty)P.empty.style.display=ok?'none':'grid';
  const W=P.fig.clientWidth,H=P.fig.clientHeight;
  if(!ok||W<60||H<40){P.svg.innerHTML='';P.geo=null;return}
  const sm=P.map,L0=W<520?34:42,R0=8,T0=sm?6:8,B0=sm?18:22,D=samples[samples.length-1].d,es=samples.map(p=>p.e);
  let lo=Math.min(...es),hi=Math.max(...es);const sp=Math.max(40,hi-lo);lo=Math.floor((lo-sp*.1)/10)*10;hi=Math.ceil((hi+sp*.1)/10)*10;
  const x=d=>L0+(W-L0-R0)*d/D,y=e=>T0+(H-T0-B0)*(1-(e-lo)/(hi-lo));
  P.geo={x,y,D,L0,R0,W};
  let o='';
  const nl=sm?2:3;for(let i=0;i<=nl;i++){const v=lo+(hi-lo)*i/nl,yy=y(v);o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${Math.round(v)}</text>`}
  const km=D/1000,stp=[0.5,1,2,5,10,20,25,50].find(v=>km/v<=(W<520?4:W<900?7:10))||100;
  for(let k=0;k<=km+1e-9;k+=stp)o+=`<text x="${x(k*1000)}" y="${H-4}" text-anchor="middle" font-size="12" fill="var(--mute)">${+k.toFixed(1)}${k===0?'':' km'}</text>`;
  /* como la referencia 03 (Referencias_UI/BiciCleteam/03_navegacion_en_ruta.jpg, pedido del usuario 2026-12-20): perfil gris (área
     clara + línea gris) y cada subida resaltada en naranjo, con su número en una etiqueta naranja. Antes: relleno por colores de
     pendiente (verde/amarillo/rojo) y línea negra. Los colores por pendiente siguen en el detalle de cada subida (drawClimbIn) */
  const pth=S=>S.map((p,i)=>(i?'L':'M')+x(p.d).toFixed(1)+','+y(p.e).toFixed(1)).join(''),area=S=>`${pth(S)}L${x(S[S.length-1].d).toFixed(1)},${H-B0}L${x(S[0].d).toFixed(1)},${H-B0}Z`;
  o+=`<path d="${area(samples)}" fill="var(--prof-fill,#9aa3af)" fill-opacity=".22"/>`;
  climbs.forEach(c=>{const S=samples.filter(p=>p.d>=c.s&&p.d<=c.e);if(S.length>1)o+=`<path d="${area(S)}" fill="${ROUTE}" fill-opacity=".16"/>`});
  o+=`<path d="${pth(samples)}" fill="none" stroke="var(--prof-line,#8a93a0)" stroke-width="2" stroke-linejoin="round"/>`;
  climbs.forEach((c,i)=>{const S=samples.filter(p=>p.d>=c.s&&p.d<=c.e);if(S.length<2)return;o+=`<path d="${pth(S)}" fill="none" stroke="${ROUTE}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
    const a=x(c.s),b=x(c.e),cx=(a+b)/2,t=String(i+1),w=8+t.length*7;o+=`<g font-size="11" font-weight="800"><rect x="${(cx-w/2).toFixed(1)}" y="${T0}" width="${w}" height="16" rx="5" fill="${ROUTE}"/><text x="${cx.toFixed(1)}" y="${T0+12}" text-anchor="middle" fill="#fff">${t}</text></g>`});
  o+=`<g class="cur" style="display:none"><line class="cl" y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-dasharray="3 3"/><circle class="cc" r="5" fill="${ROUTE}" stroke="#fff" stroke-width="2"/></g>`;
  P.svg.innerHTML=o;if(!P.map)geo=P.geo}
function drawProfile(){PROFS.forEach(drawProfileIn);mapProfUpd()}
const profRO=new ResizeObserver(()=>PROFS.forEach(drawProfileIn));PROFS.forEach(P=>profRO.observe(P.fig));
const tipTxt=p=>`Km <b>${nf(p.d/1000,2)}</b> · altura <b>${Math.round(p.e)} m</b> · pendiente <b>${nf(gradeAt(p.d),1)} %</b>`;
PROFS.forEach(P=>{
  P.fig.addEventListener('pointermove',e=>{
    if(!P.geo)return;const r=P.fig.getBoundingClientRect(),G=P.geo;
    const d=Math.max(0,Math.min(G.D,(e.clientX-r.left-G.L0)/(G.W-G.L0-G.R0)*G.D)),i=Math.round(d/G.D*(samples.length-1)),p=samples[i];
    const g=P.svg.querySelector('.cur');if(!g)return;g.style.display='';const l=g.querySelector('.cl'),c=g.querySelector('.cc');
    l.setAttribute('x1',G.x(p.d));l.setAttribute('x2',G.x(p.d));c.setAttribute('cx',G.x(p.d));c.setAttribute('cy',G.y(p.e));
    P.tip.innerHTML=tipTxt(p);hov.setLatLng([p.lat,p.lng]).addTo(map)});
  P.fig.addEventListener('pointerleave',()=>{const g=P.svg.querySelector('.cur');if(g)g.style.display='none';hov.remove();if(P.map)P.tip.innerHTML=mapProfIdle()})});
/* abierto por defecto en pantallas grandes; en el teléfono parte plegado (la ficha de abajo ya muestra el perfil) */
const mpOpen=()=>{let v=null;try{v=localStorage.getItem('salidas-bici-perfil-mapa')}catch(e){}return v==null?innerWidth>900:v==='1'};
const mapProfIdle=()=>{const c=climbSel();if(c)return innerWidth<600?`<b>${climbOpen+1} · ${fmtKm(c.len)} al ${nf(c.avg,1)} %</b> · +${Math.round(c.gain)} m`:`<b>${climbOpen+1} · ${esc(cName(c))}</b> · ${fmtKm(c.len)} al <b>${nf(c.avg,1)} %</b> · +${Math.round(c.gain)} m · máx. ${Math.round(c.max)} % · cima ${Math.round(c.top)} m · ~${fmtDur(secAt(c.e)-secAt(c.s))}`;const S=stats();return S.D?`<b>${fmtKm(S.D)}</b> · ↑ <b>${Math.round(S.up)} m</b> · ↓ ${Math.round(S.dn)} m${innerWidth>600?' · desliza sobre el perfil':''}`:''};
function mapProfUpd(){
  const ok=samples.length>1&&samples.every(p=>p.e!=null)&&!nav&&(curTab==='plan'||curTab==='mine'),open=mpOpen()||!!climbSel();
  $('#mpBack').hidden=!climbSel();
  $('#mProf').hidden=!ok||!open;$('#mpShow').hidden=!ok||open;document.body.classList.toggle('mprof-on',ok&&open);
  if(ok&&open){$('#mpTip').innerHTML=mapProfIdle();drawProfileIn(PROFS[1])}}
$('#mpBack').onclick=()=>{climbOpen=-1;renderClimbs();mapProfUpd();drawClimbHL();if(track.length>1)map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]})};
$('#mpX').onclick=()=>{climbOpen=-1;renderClimbs();drawClimbHL();try{localStorage.setItem('salidas-bici-perfil-mapa','0')}catch(e){}mapProfUpd()};
$('#mpShow').onclick=()=>{try{localStorage.setItem('salidas-bici-perfil-mapa','1')}catch(e){}mapProfUpd()};
L.DomEvent.disableClickPropagation($('#mProf'));L.DomEvent.disableScrollPropagation($('#mProf'));L.DomEvent.disableClickPropagation($('#mpShow'));

/* ---------- clima ---------- */
let wxKey='';
['#fDate','#fTime'].forEach(s=>$(s).addEventListener('change',weather));
$('#fSpd').addEventListener('input',paint);

