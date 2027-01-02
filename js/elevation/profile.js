/* BiciCleteam · perfil altimétrico avanzado (módulo 5)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Perfil altimétrico avanzado (módulo 5) — docs/PERFIL.md =====
   Piezas compartidas con el módulo 4: rideS/smoothE/despike (serie procesada), gradeAtS y grMax (criterio único de pendientes, elevation/grade.js),
   gainOf (desnivel con umbral GAIN_TH), findClimbsIn (subidas, y bajadas recorriendo la ruta al revés), clForRide.
   Se trabaja sobre una serie remuestreada cada 25 m (independiente de los puntos originales, que no se tocan). */
const AL_CL=[['Descenso','#3f8fd6'],['Plano o falso plano','#9aa3ae'],['Suave','#2f9e5b'],['Moderada','#d9a400'],['Exigente','#ef7d1a'],['Muy exigente','#d7263d']];
const AL_RG=['< 0 %','0–2 %','2–5 %','5–8 %','8–12 %','> 12 %'];
/* entre −0,5 % y 0 % cuenta como plano: es el margen de error de la altura (si no, un plano con ruido sale «descenso» a pedazos) */
const alK=g=>g<-.5?0:g<2?1:g<5?2:g<8?3:g<12?4:5;
const AL_STEP=25,alC=new Map();
/* serie de una salida o ruta: medida (grabada) o de la ruta (alturas del modelo de terreno de BRouter/Open-Meteo) */
function alSrc(r){if(r.done&&r.act&&r.act.pts&&r.act.pts.length>2)return {S:rideS(r.act.pts,r.act.dist),meas:true,name:r.name,id:r.id,raw:r.act.pts.length,miss:r.act.pts.filter(p=>p[2]==null).length};
  const sm=r.samples||[];return {S:grSm(sm.map(p=>({d:p.d,e:p.e,lat:p.lat,lng:p.lng}))),meas:false,name:r.name,id:r.id,raw:sm.length,miss:sm.filter(p=>p.e==null).length}}
/* remuestreo cada 25 m por interpolación; si no hay altura a menos de 150 m, queda sin altura (hueco, no se inventa) */
function alRes(S){const P=S.filter(p=>p.lat!=null);if(P.length<2)return [];const D=P[P.length-1].d,R=[];let j=0;
  const E=P.filter(p=>p.e!=null);let k=0;
  for(let d=0;d<=D;d+=AL_STEP){while(j<P.length-2&&P[j+1].d<d)j++;const a=P[j],b=P[j+1]||a,f=b.d>a.d?Math.min(1,Math.max(0,(d-a.d)/(b.d-a.d))):0;
    while(k<E.length-2&&E[k+1].d<d)k++;let e=null,es=null;const ea=E[k],eb=E[k+1];
    if(ea&&eb&&ea.d<=d&&eb.d>=d&&eb.d-ea.d<=300){const f=(d-ea.d)/Math.max(1,eb.d-ea.d);e=ea.e+(eb.e-ea.e)*f;es=grH(ea)+(grH(eb)-grH(ea))*f}else{const q=ea&&Math.abs(ea.d-d)<=150?ea:eb&&Math.abs(eb.d-d)<=150?eb:null;if(q){e=q.e;es=grH(q)}}
    R.push({d,e,es,lat:a.lat+(b.lat-a.lat)*f,lng:a.lng+(b.lng-a.lng)*f,t:a.t&&b.t?a.t+(b.t-a.t)*f:null})}
  for(let i=0;i<R.length;i++)R[i].g=R[i].e==null?null:gradeAtS(R,i);return R}
/* tramos: cada paso de 25 m se clasifica por su pendiente; los tramos de menos de 200 m se funden con el vecino más largo (así una variación chica o un error del GPS no crea un tramo) */
function alSectors(R){let T=[];R.forEach((p,i)=>{if(i===0)return;const k=p.g==null?-1:alK(p.g),l=T[T.length-1];if(l&&l.k===k)l.j=i;else T.push({k,i:i-1,j:i})});
  const len=x=>R[x.j].d-R[x.i].d;for(let it=0;it<8;it++){let ch=false;for(let x=0;x<T.length;x++){if(T[x].k<0||len(T[x])>=200||T.length<2)continue;const a=T[x-1],b=T[x+1],to=!a?b:!b?a:(len(a)>=len(b)?a:b);if(!to||to.k<0)continue;
      if(to===a)a.j=T[x].j;else b.i=T[x].i;T.splice(x,1);x--;ch=true}
    T.forEach(t=>{if(t.k<0)return;const a=R[t.i],b=R[t.j];if(a.e!=null&&b.e!=null&&b.d>a.d){const k=alK((grH(b)-grH(a))/(b.d-a.d)*100);if(k!==t.k){t.k=k;ch=true}}});
    const M=[];T.forEach(t=>{const l=M[M.length-1];if(l&&l.k===t.k)l.j=t.j;else M.push(t)});T=M;if(!ch)break}
  return T.map(t=>{const a=R[t.i],b=R[t.j],L=b.d-a.d;let up=0,dn=0;for(let i=t.i+1;i<=t.j;i++){const x=R[i].e,y=R[i-1].e;if(x==null||y==null)continue;x>y?up+=x-y:dn+=y-x}
    return {k:t.k,s:a.d,e:b.d,len:L,up,dn,avg:a.e!=null&&b.e!=null&&L>0?(grH(b)-grH(a))/L*100:null,dur:a.t&&b.t&&b.t>a.t?b.t-a.t:null,i:t.i,j:t.j}})}
/* bajadas = subidas de la ruta recorrida al revés (mismo detector del módulo 4, sin duplicar el algoritmo) */
function alDescents(R){const E=R.filter(p=>p.e!=null);if(E.length<3)return [];const D=R[R.length-1].d,M=E.slice().reverse().map(p=>({...p,d:D-p.d}));
  return findClimbsIn(M,{minLen:clCfg.minLen,minGain:clCfg.minGain}).map((c,n)=>{const s0=D-c.e,e0=D-c.s,a=R.find(p=>p.d>=s0),b=[...R].reverse().find(p=>p.d<=e0);
    return {n:n+1,s:s0,e:e0,len:c.len,drop:c.gain,avg:-c.avg,max:-c.max,dur:a&&b&&a.t&&b.t&&b.t>a.t?b.t-a.t:null}}).reverse().map((c,i)=>({...c,n:i+1}))}
function alAnalyze(r){const sm=r.samples||[],key=r.id+':'+(r.act&&r.act.pts?r.act.pts.length+':'+Math.round(r.act.dist||0):sm.length+':'+Math.round(sm.length?sm[sm.length-1].d:0)+':'+Math.round(sm.reduce((a,p)=>a+(p.e||0),0)))+':'+CL_V+':'+MET_V+':'+(r.act?(r.act.up??'')+'/'+(r.act.dn??''):'');if(alC.has(key))return alC.get(key);
  const src=alSrc(r),R=alRes(src.S),E=R.filter(p=>p.e!=null);
  if(E.length<3){const o={src,R,none:true};alC.set(key,o);return o}
  /* totales de una salida hecha: motor único (BUG-003). Rutas planificadas: su propio cálculo, como antes */
  const M=rideMetrics(r),g0=gainOf(R.map(p=>p.e),GAIN_TH),gl=M&&M.dn!=null?{up:M.up,dn:M.dn}:g0,es=E.map(p=>p.e),D=M?M.dist:R[R.length-1].d,[gmx,gmn]=grMax(R);
  let asc=0,dsc=0,sumE=0,gA=0,gD=0;/* media: promedio de las pendientes en los puntos que suben (o bajan); mismo criterio que la máxima */const byK=[0,0,0,0,0,0];for(let i=1;i<R.length;i++){const g=R[i].g;if(g==null)continue;byK[alK(g)]+=AL_STEP;if(g>.5){asc+=AL_STEP;gA+=g*AL_STEP}else if(g<-.5){dsc+=AL_STEP;gD+=g*AL_STEP}}E.forEach(p=>sumE+=p.e);
  const gapD=R.filter(p=>p.e==null).length*AL_STEP;
  const o={src,R,D,up:gl.up,dn:gl.dn,min:Math.min(...es),max:Math.max(...es),avgE:sumE/E.length,gUp:asc?gA/asc:0,gDn:dsc?gD/dsc:0,gmx,gmn,asc,dsc,byK,gapD,
    sect:alSectors(R),desc:alDescents(R),climbs:clForRide(r)};alC.set(key,o);if(alC.size>12)alC.delete(alC.keys().next().value);return o}
/* ---- pantalla ---- */
let alCur=null,alMap=null,alMk=null,alSelLy=null,alSel=null,alSelMode=false,alCmp=null,alNorm=false;
function alOpen(id){const r=id&&id.samples?id:load().find(x=>x.id===id);if(!r)return;const A=alAnalyze(r);alCur={r,A};if(alMap){try{alMap.remove()}catch(_){}}alMap=null;alSelLy=null;alSel=null;alSelMode=false;alCmp=null;alNorm=false;
  $('#alT').textContent='Perfil altimétrico';$('#alS').textContent=r.name||'Ruta actual';$('#alw').hidden=false;$('#alw').scrollTop=0;alRender()}
function alRender(){const {r,A}=alCur,b=$('#alB');
  if(A.none){b.innerHTML=`<div class="rvnone">⛰<p>${A.src.meas?'Esta salida':'Esta ruta'} no tiene datos de altura suficientes.<small>No se inventan alturas: el perfil y el análisis aparecen cuando la salida o la ruta traen altura.</small></p></div>`;return}
  const k2=(l,v,t)=>`<div${t?` title="${esc(t)}"`:''}><small>${l}</small><b>${v}</b></div>`,m=v=>Math.round(v).toLocaleString('es-CL')+' m',pc=v=>(v<0?'−':'')+nf(Math.abs(v),1)+' %',km=v=>nf(v/1000,1)+' km';
  const q=[];if(A.gapD>0)q.push(`${km(A.gapD)} sin datos de altura (huecos en el gráfico; no se rellenan)`);if(A.src.S.spikes)q.push(`${A.src.S.spikes} pico${A.src.S.spikes>1?'s':''} de altura descartado${A.src.S.spikes>1?'s':''}`);
  b.innerHTML=`<p class="note almeas">${A.src.meas&&terrOf(r.act.pts)?'Alturas del modelo de terreno (el GPS del teléfono no mide bien la altura)':A.src.meas?'Alturas medidas por el GPS del teléfono o el equipo, suavizadas':'Alturas de la ruta (modelo de terreno); tiempos no disponibles'} · ${A.src.meas&&!terrOf(r.act.pts)?'pendientes medidas en 300 m':'pendientes aproximadas, en 300 m: el modelo no ve cortes, puentes ni túneles'}${q.length?' · '+q.join(' · '):''}</p>
    <div class="kpis alk">${k2('Desnivel +',m(A.up))}${k2('Desnivel −',m(A.dn))}${k2('Altura mín. / máx.',Math.round(A.min)+' / '+m(A.max))}${k2('Altura promedio',m(A.avgE))}${k2('Pendiente media',`<span class="alup">${pc(A.gUp)}</span> <span class="aldn">${pc(A.gDn)}</span>`,'Media de los km de subida y de los de bajada')}${k2('Pendiente máx.',`<span class="alup">${pc(A.gmx)}</span> <span class="aldn">${pc(A.gmn)}</span>`,'La mayor medida en 300 m')}${k2('Km subiendo',km(A.asc))}${k2('Km bajando',km(A.dsc))}</div>
    <div class="card alc"><div class="alch"><b id="alRd">Desliza sobre el perfil</b><button id="alSelB" aria-pressed="${alSelMode}">${alSelMode?'Toca inicio y fin…':'Seleccionar tramo'}</button></div><div class="alfig" id="alFig"></div>
      <div class="alleg">${AL_CL.map((c,i)=>`<span><i style="background:${c[1]}"></i>${AL_RG[i]}</span>`).join('')}</div></div>
    <div id="alSelBox"></div>
    <div class="card"><h3>Distancia por pendiente</h3><div class="aldist">${A.byK.map((v,i)=>v?`<i style="width:${v/A.D*100}%;background:${AL_CL[i][1]}" title="${AL_CL[i][0]}"></i>`:'').join('')}</div>
      <ul class="alkl">${A.byK.map((v,i)=>`<li><i style="background:${AL_CL[i][1]}"></i><span>${AL_CL[i][0]} <small>${AL_RG[i]}</small></span><b>${km(v)}</b><em>${Math.round(v/A.D*100)} %</em></li>`).join('')}</ul></div>
    <div class="seg alseg"><button data-alt="t" aria-pressed="true">Hoja de ruta</button><button data-alt="c" aria-pressed="false">Subidas (${A.climbs.length})</button><button data-alt="d" aria-pressed="false">Bajadas (${A.desc.length})</button></div>
    <div id="alList"></div>
    <div class="card"><h3>Comparar perfiles</h3><div id="alCmpB">${alCmpPick()}</div><div id="alCmpR"></div></div>`;
  alList('t');requestAnimationFrame(()=>alDraw())}
function alList(w){const {A}=alCur,km=v=>nf(v/1000,1),box=$('#alList');document.querySelectorAll('.alseg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.alt===w)));
  /* hoja de ruta: inicio → tramos por pendiente (tipo, distancia, inclinación, desnivel) → término, con km y altura en cada punto */
  if(w==='t'){const R=A.R,eAt=d=>{const p=alAt(d);return p&&p.e!=null?Math.round(p.e)+' m':'—'},pt=(cls,tit,d)=>`<li class="rbp ${cls}"><i></i><span><b>${tit}</b><small>km ${km(d)} · ${eAt(d)}</small></span></li>`;
    box.innerHTML=`<ol class="rb">${pt('ini','Inicio',0)}${A.sect.map((t,i)=>`<li class="rbt"><button data-als="${t.s}|${t.e}" style="--c:${t.k<0?'#5b6372':AL_CL[t.k][1]}"><span class="rbbar"></span><span><b>${t.k<0?'Sin datos de altura':AL_CL[t.k][0]} · ${fmtKm(t.len)}${t.avg!=null?` · <em>${(t.avg<0?'−':'')+nf(Math.abs(t.avg),1)} %</em>`:''}</b><small>+${Math.round(t.up)} / −${Math.round(t.dn)} m${t.dur?' · '+fmtDur(t.dur):''}</small></span></button></li>${i<A.sect.length-1?pt('mid','',t.e):''}`).join('')}${pt('fin','Término',A.D)}</ol><p class="note">Toca un tramo para marcarlo en el perfil.</p>`}
  else if(w==='c')box.innerHTML=A.climbs.length?`<ul class="alli">${A.climbs.map((c,i)=>`<li><button data-alc="${i}"><i style="background:${CL_C[c.k]}"></i><span><b>${esc(clTitle(c))} · ${CL_N[c.k]} · ${fmtKm(c.len)} al ${nf(c.avg,1)} %</b><small>km ${km(c.s)}–${km(c.e)} · +${Math.round(c.gain)} m · máx. ${Math.round(c.max)} %${c.t?' · '+(c.est?'~':'')+fmtDur(c.t):''}${c.vam?' · '+(c.est?'~':'')+c.vam+' m/h':''}</small></span></button></li>`).join('')}</ul><p class="note">Toca una subida para ver su ficha (módulo de subidas).</p>`:'<p class="note">Sin subidas que superen los mínimos del detector.</p>';
  else box.innerHTML=A.desc.length?`<ul class="alli">${A.desc.map(c=>`<li><button data-als="${c.s}|${c.e}"><i style="background:#3f8fd6"></i><span><b>Bajada ${c.n} · ${fmtKm(c.len)} al −${nf(Math.abs(c.avg),1)} %</b><small>km ${km(c.s)}–${km(c.e)} · −${Math.round(c.drop)} m · máx. −${Math.round(Math.abs(c.max))} %${c.dur?' · '+fmtDur(c.dur):''}</small></span></button></li>`).join('')}</ul>`:'<p class="note">Sin bajadas que superen los mínimos del detector.</p>'}
/* gráfico: área pintada por tramo de pendiente; huecos sin altura quedan vacíos; se dibujan como máximo ~1.200 puntos */
let alGeo=null;
function alDraw(){const {A}=alCur,fig=$('#alFig');if(!fig)return;const R=A.R,W=fig.clientWidth||340,H=200,L0=42,R0=8,T0=10,B0=22,D=A.D||1;
  const C=alCmp&&alCmp.A&&!alCmp.A.none?alCmp.A:null,norm=C&&alNorm,lo0=Math.min(A.min,C?C.min:A.min),hi0=Math.max(A.max,C?C.max:A.max),pd=Math.max(10,(hi0-lo0)*.08),lo=Math.floor((lo0-pd)/10)*10,hi=Math.ceil((hi0+pd)/10)*10;
  const x=(d,DD)=>L0+(W-L0-R0)*(norm?d/(DD||D):d/(C&&!norm?Math.max(D,C.D):D)),y=e=>T0+(H-T0-B0)*(1-(e-lo)/(hi-lo));alGeo={x,y,L0,R0,W,H,T0,B0,D};
  const st=Math.max(1,Math.ceil(R.length/1200));let o='';
  for(let i=0;i<=3;i++){const v=lo+(hi-lo)*i/3,yy=y(v);o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="var(--mute)">${Math.round(v)}</text>`}
  const XM=norm?100:(C?Math.max(D,C.D):D)/1000,stp=norm?25:[1,2,5,10,20,25,50,100].find(v=>XM/v<=6)||200;for(let k=0;k<=XM+1e-9;k+=stp)o+=`<text x="${L0+(W-L0-R0)*k/XM}" y="${H-5}" text-anchor="${k+stp>XM+1e-9&&k>0?'end':'middle'}" font-size="11" fill="var(--mute)">${k}${k?(norm?' %':' km'):''}</text>`;
  if(alSel)o+=`<rect x="${x(alSel[0])}" y="${T0}" width="${Math.max(2,x(alSel[1])-x(alSel[0]))}" height="${H-T0-B0}" fill="var(--ink)" opacity=".08"/>`;
  if(!C)A.sect.forEach(t=>{if(t.k<0)return;const P=[];for(let i=t.i;i<=t.j;i+=Math.min(st,Math.max(1,t.j-i)))if(R[i].e!=null)P.push(R[i]);if(R[t.j].e!=null&&P[P.length-1]!==R[t.j])P.push(R[t.j]);if(P.length<2)return;
    o+=`<path d="M${x(P[0].d)},${H-B0}${P.map(p=>`L${x(p.d).toFixed(1)},${y(p.e).toFixed(1)}`).join('')}L${x(P[P.length-1].d)},${H-B0}Z" fill="${AL_CL[t.k][1]}" opacity=".45"/>`});
  const line=(R2,DD,col,w)=>{let dd='',pen=false;for(let i=0;i<R2.length;i+=st){const p=R2[i];if(p.e==null){pen=false;continue}dd+=(pen?'L':'M')+x(p.d,DD).toFixed(1)+','+y(p.e).toFixed(1);pen=true}return `<path d="${dd}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round"/>`};
  if(C)o+=line(C.R,C.D,'var(--mute)',2);o+=line(R,D,C?MC.alt:'var(--ink)',C?2:1.6);
  if(C)o+=`<g font-size="11.5" font-weight="700"><rect x="${L0+6}" y="${T0+2}" width="10" height="3" fill="${MC.alt}"/><text x="${L0+20}" y="${T0+8}" fill="var(--ink)">${esc((alCur.r.name||'Esta').slice(0,22))}</text><rect x="${L0+6}" y="${T0+16}" width="10" height="3" fill="var(--mute)"/><text x="${L0+20}" y="${T0+22}" fill="var(--ink)">${esc((alCmp.r.name||'Otra').slice(0,22))}</text></g>`;
  fig.innerHTML=`<svg width="${W}" height="${H}" role="img" aria-label="Perfil de elevación">${o}<g class="alcur" visibility="hidden"><line y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-opacity=".5"/><circle r="5" fill="${MC.alt}" stroke="var(--card)" stroke-width="2"/></g></svg>`;
  const pick=e=>{const rc=fig.getBoundingClientRect(),fx=Math.max(0,Math.min(1,(e.clientX-rc.left-L0)/(W-L0-R0)));return norm?fx*D:fx*(C?Math.max(D,C.D):D)};
  fig.onpointerdown=e=>{const d=Math.min(D,pick(e));if(alSelMode){if(!alSel||alSel.length===2)alSel=[d];else{alSel=[Math.min(alSel[0],d),Math.max(alSel[0],d)];alSelMode=false;alSelShow()}$('#alSelB').textContent=alSelMode?(alSel&&alSel.length===1?'Toca el fin…':'Toca inicio y fin…'):'Seleccionar tramo';if(alSel.length===2)alDraw();return}alCursor(d)};
  fig.onpointermove=e=>{if(!alSelMode)alCursor(Math.min(D,pick(e)))};fig.onpointerleave=()=>{const g=fig.querySelector('.alcur');if(g)g.setAttribute('visibility','hidden')}}
/* punto del perfil ↔ punto del mapa */
function alAt(d){const R=alCur.A.R,i=Math.max(0,Math.min(R.length-1,Math.round(d/AL_STEP)));return R[i]}
function alCursor(d){const p=alAt(d),g=$('#alFig .alcur');if(!p||!g||!alGeo)return;const X=alGeo.x(p.d);g.querySelector('line').setAttribute('x1',X);g.querySelector('line').setAttribute('x2',X);
  const c=g.querySelector('circle');if(p.e!=null){c.setAttribute('cx',X);c.setAttribute('cy',alGeo.y(p.e));c.setAttribute('visibility','visible')}else c.setAttribute('visibility','hidden');g.setAttribute('visibility','visible');
  $('#alRd').innerHTML=`km ${nf(p.d/1000,2)} · ${p.e!=null?Math.round(p.e)+' m':'sin altura'}${p.g!=null?` · <span style="color:${AL_CL[alK(p.g)][1]}">${(p.g<0?'−':'')+nf(Math.abs(p.g),1)} % ${AL_CL[alK(p.g)][0].toLowerCase()}</span>`:''}`;
  if(alMap&&p.lat!=null){alMk.setLatLng([p.lat,p.lng]).addTo(alMap)}}
function alMapInit(){const {A}=alCur,R=A.R;if(alMap){try{alMap.remove()}catch(_){}}alMap=L.map('alM',{zoomControl:false,attributionControl:true});alMap.attributionControl.setPrefix(false);
  {const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(alMap)}
  A.sect.forEach(t=>{const P=[];for(let i=t.i;i<=t.j;i+=2)P.push([R[i].lat,R[i].lng]);P.push([R[t.j].lat,R[t.j].lng]);L.polyline(P,{color:t.k<0?'#5b6372':AL_CL[t.k][1],weight:5,opacity:.95}).addTo(alMap)});
  alMk=L.circleMarker([R[0].lat,R[0].lng],{radius:7,color:'#fff',weight:3,fillColor:'#f26b0f',fillOpacity:1});alSelLy=L.layerGroup().addTo(alMap);
  alMap.on('click',e=>{const c=alMap.latLngToContainerPoint(e.latlng);let bi=0,bd=1e9;for(let i=0;i<R.length;i+=2){const q=alMap.latLngToContainerPoint([R[i].lat,R[i].lng]),dd=(q.x-c.x)**2+(q.y-c.y)**2;if(dd<bd){bd=dd;bi=i}}if(bd<45*45)alCursor(R[bi].d)});
  alMap.invalidateSize();alMap.fitBounds(L.latLngBounds(R.map(p=>[p.lat,p.lng])),{padding:[20,20]});if(alSel&&alSel.length===2)alSelShow()}
/* tramo elegido: cifras y resaltado en el mapa */
function alSelShow(){const {A}=alCur,[a,b]=alSel,R=A.R.filter(p=>p.d>=a&&p.d<=b),E=R.filter(p=>p.e!=null);if(R.length<2)return;
  const gl=gainOf(R.map(p=>p.e),GAIN_TH),L_=R[R.length-1].d-R[0].d,net=E.length>1?E[E.length-1].e-E[0].e:null,[mx,mn]=grMax(A.R,A.R.indexOf(R[0]),A.R.indexOf(R[R.length-1])),dur=R[0].t&&R[R.length-1].t?R[R.length-1].t-R[0].t:null,k2=(l,v)=>`<div><small>${l}</small><b>${v}</b></div>`;
  $('#alSelBox').innerHTML=`<div class="card alselc"><div class="alch"><b>Tramo km ${nf(a/1000,1)}–${nf(b/1000,1)}</b><button id="alSelX">Quitar</button></div><div class="kpis">${k2('Distancia',fmtKm(L_))}${k2('Desnivel',`+${Math.round(gl.up)} / −${Math.round(gl.dn)} m`)}${k2('Pendiente media',net!=null?(net<0?'−':'')+nf(Math.abs(net/L_*100),1)+' %':'–')}${k2('Pendiente máx.',`${nf(mx,1)} / ${nf(mn,1)} %`)}${k2('Tiempo',dur?fmtDur(dur):alCur.A.src.meas?'–':'no disponible')}${k2('Vel. media',dur?nf(L_/dur*3.6,1)+' km/h':'–')}</div></div>`;
  if(alSelLy){alSelLy.clearLayers();L.polyline(R.map(p=>[p.lat,p.lng]),{color:'#fff',weight:6,opacity:.9}).addTo(alSelLy);L.polyline(R.map(p=>[p.lat,p.lng]),{color:'#f26b0f',weight:3}).addTo(alSelLy);alMap.fitBounds(L.latLngBounds(R.map(p=>[p.lat,p.lng])),{padding:[24,24]})}}
/* comparación de perfiles */
function alCmpPick(){const o=load().filter(r=>r.id!==alCur.r.id&&((r.act&&r.act.pts&&r.act.pts.length>2)||(r.samples&&r.samples.length>2))).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,80);
  return o.length?`<select id="alCmpS" class="sel" style="width:100%"><option value="">Elige otra salida o ruta…</option>${o.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}${r.date?' · '+r.date.split('-').reverse().join('/'):''}${r.done?'':' (ruta)'}</option>`).join('')}</select>`:'<p class="note" style="margin:0">No hay otras salidas o rutas con altura.</p>'}
function alCompare(id){const r=load().find(x=>x.id===id);if(!r){alCmp=null;$('#alCmpR').innerHTML='';alDraw();return}const B=alAnalyze(r);alCmp={r,A:B};const A=alCur.A;
  if(B.none){$('#alCmpR').innerHTML='<p class="note">Esa salida no tiene datos de altura: no se puede comparar.</p>';alCmp=null;alDraw();return}
  const row=(n,f,u)=>`<tr><th>${n}</th><td>${f(A)}</td><td>${f(B)}</td></tr>`,m=v=>Math.round(v).toLocaleString('es-CL')+' m';
  /* diferencia de altitud (esta − otra) en la misma distancia, hasta donde ambas llegan (sin normalizar) o en el mismo % del recorrido */
  const N=60,dif=[...Array(N+1)].map((_,i)=>{const f=i/N,da=alNorm?f*A.D:f*Math.min(A.D,B.D),db=alNorm?f*B.D:da,pa=alAtIn(A,da),pb=alAtIn(B,db);return pa&&pb&&pa.e!=null&&pb.e!=null?pa.e-pb.e:null});
  const dmx=Math.max(1,...dif.filter(v=>v!=null).map(Math.abs));
  $('#alCmpR').innerHTML=`<label class="lsw"><span>Distancia normalizada (%)<small>Estira ambos perfiles al mismo largo para compararlos a la vista. Las cifras no cambian.</small></span><input type="checkbox" id="alNormC"${alNorm?' checked':''}></label>
    <div class="scroll"><table class="tb"><thead><tr><th></th><th style="color:${MC.alt}">Esta</th><th style="color:var(--mute)">Otra</th></tr></thead><tbody>${row('Distancia',x=>fmtKm(x.D))}${row('Desnivel +',x=>m(x.up))}${row('Desnivel −',x=>m(x.dn))}${row('Altura máx.',x=>m(x.max))}${row('Altura mín.',x=>m(x.min))}${row('Pendiente máx.',x=>nf(x.gmx,1)+' %')}${row('Km subiendo',x=>fmtKm(x.asc))}</tbody></table></div>
    <h4 class="sub">Diferencia de altitud (esta − otra)${alNorm?' en el mismo % del recorrido':' a la misma distancia'}</h4><div class="aldif">${dif.map(v=>`<span><i style="height:${v==null?0:Math.abs(v)/dmx*50}%;${v>=0?'bottom:50%':'top:50%'};background:${v>=0?MC.alt:'var(--mute)'}"></i></span>`).join('')}</div>
    <p class="note">Hasta ${dmx>=1?Math.round(dmx)+' m':'1 m'} de diferencia. Naranja: esta va más alta; azul: la otra.${!alNorm&&Math.abs(A.D-B.D)>A.D*.1?' Los largos difieren más de 10 %: la comparación llega hasta el largo de la más corta.':''}</p>`;alDraw()}
const alAtIn=(A,d)=>A.R[Math.max(0,Math.min(A.R.length-1,Math.round(d/AL_STEP)))];
$('#alwBack').onclick=()=>{$('#alw').hidden=true;if(alMap){try{alMap.remove()}catch(_){}alMap=null}};
$('#alw').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='alSelB'){alSelMode=!alSelMode;if(alSelMode)alSel=null;b.textContent=alSelMode?'Toca inicio y fin…':'Seleccionar tramo';b.setAttribute('aria-pressed',String(alSelMode));alDraw();if(!alSelMode)$('#alSelBox').innerHTML=''}
  else if(b.id==='alSelX'){alSel=null;$('#alSelBox').innerHTML='';alSelLy&&alSelLy.clearLayers();alDraw()}
  else if(b.dataset.alt)alList(b.dataset.alt);
  else if(b.dataset.als){alSel=b.dataset.als.split('|').map(Number);alDraw();alSelShow();$('#alFig').scrollIntoView({behavior:'smooth',block:'center'})}
  else if(b.dataset.alc!=null){const r=alCur.r;if(r.id&&load().some(x=>x.id===r.id))clOpen(r.id,+b.dataset.alc,alCur.A.climbs)}});
$('#alw').addEventListener('change',e=>{if(e.target.id==='alCmpS'){alNorm=false;alCompare(e.target.value)}else if(e.target.id==='alNormC'){alNorm=e.target.checked;alCompare(alCmp&&alCmp.r.id)}});
addEventListener('resize',()=>{if(alCur&&!$('#alw').hidden)alDraw()});
$('#bAlt').onclick=()=>{if(samples.length<2||!samples.some(p=>p.e!=null))return toast('Primero calcula una ruta con elevación');alOpen({id:'_plan',name:$('#fName').value.trim()||'Ruta actual',sport,spd:+$('#fSpd').value||SPORTS[sport].v,samples,km:stats().D/1000,up:stats().up,done:false})};
