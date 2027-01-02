/* BiciCleteam · análisis de una salida y series procesadas (rideS)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- análisis de la salida ---------- */
function anlChart(el,S,key,col,unit,dec,opt){
  /* referencia (2026-12-20): todo perfil de altura es gris con TODAS las subidas en naranjo (pedido del usuario 2026-12-20; antes solo la principal)
     y la principal rotulada; las bandas por pendiente solo si se piden (ficha de una subida). opt.only: solo la principal */
  if(key==='e'&&!(opt&&opt.grade)&&!(opt&&opt.gray)){const E=S.filter(p=>p.e!=null);opt={...(opt||{}),gray:true,name:()=>'Subida',climbs:typeof findClimbsIn==='function'?findClimbsIn(E.map(p=>({...p,sg:p.sg||0}))):[]}}
  const pts=S.filter(p=>p[key]!=null);if(pts.length<2){el.closest('.ch').hidden=true;return}
  const W=el.clientWidth,H=el.clientHeight,L0=40,R0=8,T0=8,B0=20,D=S[S.length-1].d||1;
  let lo=Math.min(...pts.map(p=>p[key])),hi=Math.max(...pts.map(p=>p[key]));if(hi-lo<1)hi=lo+1;const pd=(hi-lo)*.08;lo=Math.max(0,lo-pd);hi+=pd;
  const x=d=>L0+(W-L0-R0)*d/D,y=v=>T0+(H-T0-B0)*(1-(v-lo)/(hi-lo));
  let o='';for(let i=0;i<=2;i++){const v=lo+(hi-lo)*i/2,yy=y(v);o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="var(--mute)">${Math.round(v)}</text>`}
  const km=D/1000,stp=[1,2,5,10,20,50].find(v=>km/v<=6)||100;for(let k=0;k<=km;k+=stp)o+=`<text x="${x(k*1000)}" y="${H-4}" text-anchor="middle" font-size="11" fill="var(--mute)">${k}${k?' km':''}</text>`;
  /* un corte del GPS (sg distinto) empieza un trazo nuevo: no se dibuja el salto entre los dos lados */
  /* las métricas que saltan mucho (velocidad, pulso, cadencia, potencia) se dibujan suavizadas (media móvil del trazo, no de los valores que se leen) */
  const sw=key==='e'?0:Math.max(0,Math.round(pts.length/160)),sv=i=>{if(!sw)return pts[i][key];let a=0,n=0;for(let j=Math.max(0,i-sw);j<=Math.min(pts.length-1,i+sw);j++)if(pts[j].sg===pts[i].sg){a+=pts[j][key];n++}return a/n};
  const ln=pts.map((p,i)=>(i&&p.sg===pts[i-1].sg?'L':'M')+x(p.d).toFixed(1)+','+y(sv(i)).toFixed(1)).join('');
  /* relleno bajo la línea: cada tramo se cierra contra el suelo por separado (antes se cerraba como uno solo y, con un corte del GPS,
     salían triángulos diagonales grises sobre el gráfico; reporte del usuario 2026-12-20, «Lo Vasquez 2026») */
  const area=()=>{let a='',j0=0;for(let i=1;i<=pts.length;i++){if(i<pts.length&&pts[i].sg===pts[i-1].sg)continue;const q=pts.slice(j0,i);
    if(q.length>1)a+=q.map((p,j)=>(j?'L':'M')+x(p.d).toFixed(1)+','+y(sv(j0+j)).toFixed(1)).join('')+`L${x(q[q.length-1].d).toFixed(1)},${H-B0}L${x(q[0].d).toFixed(1)},${H-B0}Z`;j0=i}return a};
  /* opt.bgE: la cuesta de fondo (perfil de altura en gris, con su propia escala) detrás de velocidad, pulso, cadencia o potencia
     (pedido del usuario 2026-12-20, ficha de la subida): se ve qué pasa con cada dato mientras sube */
  if(key!=='e'&&opt&&opt.bgE){const E=S.filter(p=>p.e!=null);if(E.length>1){const es=E.map(p=>p.e);let a=Math.min(...es),b=Math.max(...es);if(b-a<1)b=a+1;
    const ye=v=>T0+(H-T0-B0)*(1-.9*(v-a)/(b-a)),le=E.map((p,i)=>(i?'L':'M')+x(p.d).toFixed(1)+','+ye(p.e).toFixed(1)).join('');
    o+=`<path class="bge" d="${le}L${x(E[E.length-1].d).toFixed(1)},${H-B0}L${x(E[0].d).toFixed(1)},${H-B0}Z" fill="#9aa3ae" fill-opacity=".22" stroke="#9aa3ae" stroke-opacity=".7" stroke-width="1.4"/>`}}
  /* desnivel: relleno pintado por pendiente (escala única GR_CL), como Komoot */
  /* hoja a pantalla completa (referencia «Navegación en ruta», 2026-12-20): perfil gris y las subidas en naranjo, con la principal rotulada */
  if(key==='e'&&opt&&opt.gray){o+=`<path class="pfill" d="${area()}" fill="var(--mute)" opacity=".16"/><path d="${ln}" fill="none" stroke="var(--mute)" stroke-opacity=".8" stroke-width="1.8"/>`;
    const cl=opt.climbs||[],top=cl.slice().sort((a,b)=>b.score-a.score)[0];
    (opt.only&&top?[top]:cl).forEach(c=>{const q=pts.filter(p=>p.d>=c.s&&p.d<=c.e);if(q.length<2)return;const l2=q.map((p,i)=>(i?'L':'M')+x(p.d).toFixed(1)+','+y(p.e).toFixed(1)).join('');
      o+=`<path d="${l2}L${x(q[q.length-1].d).toFixed(1)},${H-B0}L${x(q[0].d).toFixed(1)},${H-B0}Z" fill="var(--orange)" opacity=".2"/><path d="${l2}" fill="none" stroke="var(--orange)" stroke-width="2.6" stroke-linejoin="round"/>`});
    if(top){const q=pts.filter(p=>p.d>=top.s&&p.d<=top.e),pk=q[q.length-1]||pts[0],X=x(pk.d),Y=y(pk.e),t=`${opt.name?opt.name(top)+' ':''}${nf(top.avg,1)} %`,w=t.length*6.6+14,bx=Math.max(L0,Math.min(W-R0-w,X-w/2));
      o+=`<line x1="${X}" x2="${X}" y1="${T0+18}" y2="${H-B0}" stroke="var(--orange)" stroke-dasharray="3 3"/><circle cx="${X}" cy="${Y}" r="4.5" fill="var(--orange)" stroke="#fff" stroke-width="2"/><rect x="${bx}" y="${T0}" width="${w}" height="18" rx="5" fill="var(--orange)"/><text x="${bx+w/2}" y="${T0+13}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff">${esc(t)}</text>`}}
  else if(key==='e'){const G=pts.map((p,i)=>gradeAtS(pts,i));let i0=0;for(let i=1;i<=pts.length;i++){const cl=i<pts.length?GC(G[i]||0):null;if(i===pts.length||cl!==GC(G[i0]||0)){const seg=pts.slice(i0,Math.min(i+1,pts.length));if(seg.length>1)o+=`<path d="${seg.map((p,j)=>(j?'L':'M')+x(p.d).toFixed(1)+','+y(p.e).toFixed(1)).join('')}L${x(seg[seg.length-1].d).toFixed(1)},${H-B0}L${x(seg[0].d).toFixed(1)},${H-B0}Z" fill="${GC(G[i0]||0)}" opacity=".4"/>`;i0=i}}
    o+=`<path d="${ln}" fill="none" stroke="var(--ink)" stroke-opacity=".75" stroke-width="1.6"/>`
    /* opt.mark: {s,e,t} tramo destacado (el más duro de la subida) */
    if(opt&&opt.mark){const X1=x(opt.mark.s),X2=x(opt.mark.e),cx=Math.max(L0+34,Math.min(W-R0-34,(X1+X2)/2));o+=`<g class="hard"><rect x="${X1.toFixed(1)}" y="${T0}" width="${Math.max(2,X2-X1).toFixed(1)}" height="${H-T0-B0}" fill="var(--ink)" fill-opacity=".07" stroke="var(--ink)" stroke-opacity=".6" stroke-dasharray="3 3"/><text x="${cx.toFixed(1)}" y="${T0+12}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">${esc(opt.mark.t)}</text></g>`}}
  else o+=`<path class="pfill" d="${area()}" fill="${col}" opacity=".1"/><path d="${ln}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/>`;
  el.innerHTML=o;
  const vals=pts.map(p=>p[key]),avg=vals.reduce((a,b)=>a+b,0)/vals.length;
  const sm=el.closest('.ch').querySelector('small'),txt=`prom. ${nf(avg,dec)} · máx. ${nf(Math.max(...vals),dec)} ${unit}`;sm.textContent=txt;
  /* deslizar sobre el gráfico: muestra el valor en ese punto (y lo marca en el mapa de «Ver ruta») */
  el.style.touchAction='pan-y';el.insertAdjacentHTML('beforeend',`<g class="cur" visibility="hidden"><line y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-opacity=".5"/><circle r="4" fill="${col}" stroke="#fff" stroke-width="2"/></g>`);
  const g=el.querySelector('.cur'),gl=g.querySelector('line'),gc=g.querySelector('circle');
  const mv=e=>{const rc=el.getBoundingClientRect(),d=Math.max(0,Math.min(D,(e.clientX-rc.left-L0)/(W-L0-R0)*D));let lo2=0,hi2=pts.length-1;while(hi2-lo2>1){const m=(lo2+hi2)>>1;if(pts[m].d<d)lo2=m;else hi2=m}const p=d-pts[lo2].d<pts[hi2].d-d?pts[lo2]:pts[hi2];
    const X=x(p.d);gl.setAttribute('x1',X);gl.setAttribute('x2',X);gc.setAttribute('cx',X);gc.setAttribute('cy',y(p[key]));g.setAttribute('visibility','visible');
    const gi=key==='e'?gradeAtS(pts,pts.indexOf(p)):null;sm.textContent=`${nf(p[key],dec)} ${unit}${gi!=null?' · pendiente '+(gi<0?'−':'')+nf(Math.abs(gi),1)+' %':''} · km ${nf(p.d/1000,2)}`;const f=el._scrub||anlScrub;if(f)f(p)};
  el._showD=d0=>{const rc=el.getBoundingClientRect();mv({clientX:rc.left+L0+(W-L0-R0)*d0/D})};
  el.onpointerdown=e=>{if(e.pointerType!=='mouse')try{el.setPointerCapture(e.pointerId)}catch(_){}mv(e)};el.onpointermove=mv;el.onpointerleave=el.onpointercancel=e=>{/* con el dedo, el punto queda en el mapa al soltar (como Strava); con el ratón se oculta al salir */if(e&&e.pointerType&&e.pointerType!=='mouse')return;g.setAttribute('visibility','hidden');sm.textContent=txt;const f=el._scrub||anlScrub;if(f)f(null)};
}
let anlScrub=null,rvS=null;
/* serie de puntos de una salida grabada: distancia, altura suavizada, velocidad, pulso… */
/* pico de altura: un punto que se aleja más de 25 m de la mediana de sus vecinos (±5 puntos) con una pendiente
   implícita sobre 40 % no es terreno real (error del GPS o del barómetro): en la serie procesada queda sin altura */
function despike(S){let n=0;const E=S.map(p=>p.e);for(let i=0;i<S.length;i++){if(E[i]==null)continue;const nb=[];for(let j=Math.max(0,i-5);j<=Math.min(S.length-1,i+5);j++)if(j!==i&&E[j]!=null)nb.push(E[j]);if(nb.length<4)continue;
  nb.sort((a,b)=>a-b);const m=nb[nb.length>>1],dd=Math.max(5,(S[Math.min(S.length-1,i+5)].d-S[Math.max(0,i-5)].d)/2);if(Math.abs(E[i]-m)>25&&Math.abs(E[i]-m)/dd>.4){S[i].e=null;n++}}return n}
/* D (opcional): distancia total de la salida (act.dist). La serie se escala para terminar en ella si la diferencia es ≤ 5 % (BUG-003):
   así el perfil, el Análisis altimétrico y las subidas marcan los mismos km que la cabecera (antes 161,98 frente a 162,33 km por los
   saltos del GPS descartados). Las pendientes cambian menos de 0,3 %. S.scale = factor aplicado (1 si no se escala) */
function rideS(P,D){
  /* sg = número de tramo: sube en cada corte del GPS (salto descartado de la distancia). La pendiente, el suavizado y la pendiente máxima de
     las subidas no cruzan un corte: la altura de ambos lados quedaba a 0 m de distancia y fabricaba pendientes (13–15 % en una subida al 5 %) */
  const S=[],T=terrOf(P);/* altura del terreno si la salida se grabó con el GPS del teléfono (elevation/terrain.js) */let d=0,sg=0;for(let i=0;i<P.length;i++){if(i){const st=hav(P[i-1],P[i]),dt=(P[i][3]||0)-(P[i-1][3]||0);if(st<Math.max(250,dt*30))d+=st;else sg++}S.push({d,sg,lat:P[i][0],lng:P[i][1],e:T?T[i]:P[i][2]??null,t:P[i][3]||0,hr:P[i][4]??null,cad:P[i][5]??null,pw:P[i][6]??null})}
  /* posición congelada antes de un corte (túnel, sin señal: el GPS repite el último punto mientras se sigue pedaleando y el barómetro sigue
     subiendo): esa altura no tiene ubicación real y quedaba a distancia 0 (11,6 % en un tramo que en los puntos con GPS va al 4,4 %) */
  S.scale=1;if(D>0&&S.length>1&&S[S.length-1].d>0){const k=D/S[S.length-1].d;if(Math.abs(k-1)<=0.05&&k!==1){S.forEach(p=>p.d*=k);S.scale=k}}
  for(let g=1;g<S.length;g++){if(S[g].sg===S[g-1].sg)continue;let k=g-1;while(k>0&&hav([S[k-1].lat,S[k-1].lng],[S[k].lat,S[k].lng])<2){S[k].e=null;k--}}
  S.spikes=despike(S);if(S.length>2){const hw=Math.min(GR_HW,Math.max(60,S[S.length-1].d/40));
    /* la pendiente se mide siempre igual (grade.js): en salidas cortas, que se suavizan menos, y con altura del terreno, que ya viene suavizada, va aparte en «es» */
    if(T)S.forEach(p=>p.es=p.e);else if(hw<GR_HW)grSm(S).forEach((p,i)=>S[i].es=p.es);smoothE(S,hw)}
  for(let i=0;i<S.length;i++){let a=i,b=i;while(a>0&&S[i].t-S[a-1].t<=15)a--;while(b<S.length-1&&S[b+1].t-S[i].t<=15)b++;const dt=S[b].t-S[a].t;const v=dt>0?(S[b].d-S[a].d)/dt*3.6:null;S[i].v=v!=null&&v<90?v:null}
  return S}
/* calorías estimadas: con potencia, por el trabajo mecánico (eficiencia 24 %); si no, MET según la velocidad media y tu peso. null sin peso o sin tiempo */
/* calorías: las que midió el equipo (FIT importado, iGPSPORT) si vienen; si no, estimadas por potencia o por peso y velocidad */
function rideKcal(A){if(!A||!A.moving)return null;if(A.kcal>0)return Math.round(A.kcal);if(A.pwAvg)return Math.round(A.pwAvg*A.moving/1000/.24/4.184);if(!prof.kg)return null;const v=A.dist/A.moving*3.6,met=v<16?4:v<19?6:v<22?8:v<25?10:12;return Math.round(met*prof.kg*A.moving/3600)}
function openAnalysis(id,box){
  const r=load().find(x=>x.id===id);if(!r||!r.act)return;const A=r.act,P=A.pts||[];
  const S=rideS(P,A.dist);
  const sp=[];for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],dt=b.t-a.t,ds=b.d-a.d,k=Math.floor(a.d/1000);
    if(!sp[k])sp[k]={k,dist:0,t:0,up:0,hr:0,hn:0};const s=sp[k];s.dist+=ds;if(dt>0&&dt<=15&&ds/dt>=0.8)s.t+=dt;
    if(a.e!=null&&b.e!=null&&b.e>a.e)s.up+=b.e-a.e;if(b.hr){s.hr+=b.hr;s.hn++}}
  const hasHr=sp.some(s=>s&&s.hn);
  const kp=[['Distancia',nf(A.dist/1000,2)+' km'],['En movimiento',fmtDur(A.moving)],['Tiempo total',fmtDur(A.elapsed||A.moving)],['Vel. promedio',(A.moving?nf(A.dist/A.moving*3.6,1):'0')+' km/h'],['Vel. máxima',nf(A.max||0,1)+' km/h'],['Subida',actUp(A)+' m']];
  if(A.wk)kp.push(['Entrenamiento',A.wk]);
  if(A.hrAvg)kp.push(['Pulso prom. / máx.',A.hrAvg+' / '+A.hrMax+' ppm']);if(A.cadAvg)kp.push(['Cadencia prom.',A.cadAvg+' rpm']);
  /* calorías estimadas con tu peso (MET según la velocidad media; con potencia, por el trabajo mecánico) */
  {const kc=rideKcal(A);if(kc)kp.push(['Calorías aprox.',kc.toLocaleString('es-CL')+' kcal'])}
  if(prof.kg&&A.pwAvg)kp.push(['Potencia / peso',nf(A.pwAvg/prof.kg,2)+' W/kg']);if(A.pwAvg)kp.push(['Potencia prom. / máx.',A.pwAvg+' / '+A.pwMax+' W']);
  let h=`<div class="kpis">${kp.map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>`;
  if(A.plan){const pl=A.plan,rv=A.moving/3600,row=(n,p,v,f)=>`<tr><td>${n}</td><td>${p}</td><td>${v}</td><td>${f}</td></tr>`,df=(a,b,u,n)=>{const x=b-a;return (x>=0?'+':'−')+nf(Math.abs(x),n)+u};
    h+=`<h3>Planificado vs. real</h3><div class="scroll"><table class="tb"><thead><tr><th></th><th>Plan</th><th>Real</th><th>Dif.</th></tr></thead><tbody>
    ${row('Distancia',nf(pl.km,1)+' km',nf(A.dist/1000,1)+' km',df(pl.km,A.dist/1000,' km',1))}
    ${row('Duración',fmtDur(pl.h*3600),fmtDur(A.moving),df(pl.h*60,rv*60,' min',0))}
    ${row('Subida',Math.round(pl.up)+' m',actUp(A)+' m',df(pl.up,actUp(A),' m',0))}
    ${row('Vel. prom.',pl.h?nf(pl.km/pl.h,1)+' km/h':'–',rv?nf(A.dist/1000/rv,1)+' km/h':'–',pl.h&&rv?df(pl.km/pl.h,A.dist/1000/rv,' km/h',1):'–')}</tbody></table></div>`}
  const ch=[['e','Elevación','m',0],['v','Velocidad','km/h',1],['hr','Pulso','ppm',0],['cad','Cadencia','rpm',0],['pw','Potencia','W',0]].map(([k,n,u,d])=>[k,n,MCK[k],u,d]);
  h+=ch.map(([k,n])=>`<div class="ch"><div class="chh"><b>${n}</b><small></small></div><div class="fig2"><svg data-k="${k}"></svg></div></div>`).join('');
  {const Z=zoneTimes(P);if(Z.zh)h+=zoneBars(Z.zh,'Tiempo en zonas de pulso',Z.none);if(Z.zp)h+=zoneBars(Z.zp,'Tiempo en zonas de potencia');if(!Z.zh&&!Z.zp&&(A.hrAvg||A.pwAvg))h+='<p class="note">Configura tu FC máxima en Ajustes para ver el tiempo en zonas de pulso.</p>'}
  h+=`<h3>Parciales por kilómetro</h3><div class="scroll"><table class="tb"><thead><tr><th>Km</th><th>Tiempo</th><th>km/h</th><th>↑ m</th>${hasHr?'<th>ppm</th>':''}</tr></thead><tbody>${sp.filter(Boolean).map(s=>`<tr><td>${s.dist<950?nf(s.k+s.dist/1000,1):s.k+1}</td><td>${s.t?Math.floor(s.t/60)+':'+pad(Math.round(s.t%60)):'–'}</td><td>${s.t?nf(s.dist/s.t*3.6,1):'–'}</td><td>${Math.round(s.up)}</td>${hasHr?`<td>${s.hn?Math.round(s.hr/s.hn):'–'}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
  if(box){rvS=S;box.innerHTML=h;requestAnimationFrame(()=>ch.forEach(([k,,c,u,dec])=>anlChart(box.querySelector(`svg[data-k="${k}"]`),S,k,c,u,dec)));return}
  anlId=id;$('#anT').textContent=r.name;$('#anBody').innerHTML=h;$('#anl').hidden=false;$('#anl').scrollTop=0;
  requestAnimationFrame(()=>ch.forEach(([k,,c,u,dec])=>anlChart($(`#anBody svg[data-k="${k}"]`),S,k,c,u,dec)));
}
$('#anClose').onclick=()=>$('#anl').hidden=true;
let anlId=null;$('#anStrava').onclick=()=>{if(anlId)toStrava(anlId)};
