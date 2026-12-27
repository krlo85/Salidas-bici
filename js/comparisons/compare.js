/* BiciCleteam · comparador de salidas (módulo 6)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Comparador avanzado de salidas (módulo 6) — docs/COMPARADOR.md =====
   No calcula nada propio: métricas de perfActs/perfDer (módulo 3), altimetría de alAnalyze (5), zonas de hrTimes (2),
   subidas de clForRide (4), carga de rideLoad (7), calorías de rideKcal, series de rideS. Hasta 4 salidas (A, B, C, D). */
const CM_C={l:['#257de0','#f47230','#00b894','#f2a600'],d:['#338ced','#e76624','#00a888','#d28e05']},cmCol=i=>CM_C[document.documentElement.classList.contains('light')?'l':'d'][i],CM_L='ABCD';
let cmSel=[],cmF={p:'all',dist:'',dur:'',sp:'',sim:''},cmMap=null,cmMk=[],cmNorm=false;
function cmMetrics(r){const A=r.act||{},d=perfDer(r),al=alAnalyze(r),h=hrTimes(A.pts),P=A.pts||[];let el=+A.elapsed||0;if(!el&&P.length>1&&P[0][3]&&P[P.length-1][3])el=P[P.length-1][3]-P[0][3];
  const ld=trLoad(r);
  const M=rideMetrics(r);/* motor único (BUG-003) */
  return {r,dist:M?M.dist:A.dist||null,mov:M?M.moving||null:A.moving||null,el:el||null,v:M?(M.moving?M.dist/M.moving*3.6:null):A.moving?A.dist/A.moving*3.6:null,vmax:+A.max||null,up:M?M.up:A.up!=null?A.up:null,dn:M&&M.dn!=null?M.dn:al.none?d.dn:Math.round(al.dn),altMax:al.none?null:al.max,gUp:al.none?null:al.gUp,gMax:al.none?null:al.gmx,
    hr:d.hrAvg,hrMax:d.hrMax,zones:h.tot?h.z:null,zTot:h.tot,cad:d.cadAvg,cadMax:d.cadMax,pw:d.pwAvg,pwMax:d.pwMax,kcal:rideKcal(A),lRpe:ld.rpe,lHr:ld.hr,climbs:clForRide(r).length,reg:cmReg(P)}}
/* regularidad del ritmo: coeficiente de variación de la velocidad en movimiento (más bajo = más regular) */
function cmReg(P){if(!P||P.length<30)return null;const S=rideS(P).map(p=>p.v).filter(v=>v!=null&&v>5);if(S.length<30)return null;const m=S.reduce((a,b)=>a+b,0)/S.length,sd=Math.sqrt(S.reduce((a,b)=>a+(b-m)**2,0)/S.length);return m?sd/m*100:null}
/* recorridos parecidos: % de puntos de cada uno a menos de 100 m del otro (en ambos sentidos); no basta con medir lo mismo */
const cmSimC=new Map();
function cmSim(ra,rb){const k=ra.id+'|'+rb.id;if(cmSimC.has(k))return cmSimC.get(k);const pa=(ra.act&&ra.act.pts||ra.track||[]),pb=(rb.act&&rb.act.pts||rb.track||[]);if(pa.length<2||pb.length<2)return null;
  const A=thinIdx(pa.length,250).map(i=>pa[i]),B=thinIdx(pb.length,500).map(i=>pb[i]),cov=(X,Y)=>X.filter(p=>Y.some(q=>Math.abs(p[0]-q[0])<.002&&Math.abs(p[1]-q[1])<.003&&hav(p,q)<=100)).length/X.length;
  const o={ab:cov(A,B),ba:cov(B.filter((_,i)=>i%2===0),A)};o.same=o.ab>=.8&&o.ba>=.8;cmSimC.set(k,o);cmSimC.set(rb.id+'|'+ra.id,{ab:o.ba,ba:o.ab,same:o.same});return o}
/* pre: una salida (id) o, desde el panel de rendimiento, una lista de 2 a 4 ids */
function cmOpen(pre){cmSel=Array.isArray(pre)?pre.filter(id=>load().some(r=>r.id===id)).slice(0,4):pre?[pre]:cmSel.filter(id=>load().some(r=>r.id===id));$('#cmw').hidden=false;$('#cmw').scrollTop=0;cmRender()}
const cmRides=()=>load().filter(r=>r.done&&r.act&&(r.act.dist||0)>=100).sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||'')));
function cmRender(){const all=cmRides(),box=$('#cmB');
  if(!all.length){box.innerHTML='<div class="rvnone">⇄<p>Todavía no hay salidas para comparar.<small>Cuando grabes o importes al menos dos salidas, aquí podrás compararlas.</small></p></div>';return}
  const T=parseYmd(ymd(new Date())),from=cmF.p==='30'?ymd(addD(T,-29)):cmF.p==='90'?ymd(addD(T,-89)):cmF.p==='year'?T.getFullYear()+'-01-01':'';
  const rg=(k,v)=>{const o=PF_D[k].find(x=>x[0]===cmF[k]);return !o||!o[0]||(v>=o[2]&&v<o[3])},ref=cmSel[0]&&load().find(r=>r.id===cmSel[0]);
  let L=all.filter(r=>(!from||(r.date||'')>=from)&&(!cmF.sp||(SPORTS[r.sport]?r.sport:'ruta')===cmF.sp)&&rg('dist',(r.act.dist||0)/1000)&&rg('dur',(r.act.moving||0)/3600));
  if(cmF.sim&&ref)L=L.filter(r=>r.id===ref.id||(cmSim(ref,r)||{}).same);
  const chip=(k,v,n)=>`<button data-cmf="${k}:${v}" aria-pressed="${cmF[k]===v}">${n}</button>`;
  box.innerHTML=`<div class="card"><h3>Elige las salidas</h3><p class="note" style="margin-top:0">Marca de 2 a 4. La primera que marcas es la referencia (A): las diferencias se miden contra ella.</p>
    <div class="clfl"><span>Período</span>${chip('p','all','Todo')}${chip('p','30','30 días')}${chip('p','90','90 días')}${chip('p','year','Este año')}</div>
    <div class="pfxr"><select data-cmff="sp" class="sel">${[['','Todo tipo'],['ruta','Ruta'],['gravel','Gravel'],['mtb','MTB']].map(([v,n])=>`<option value="${v}"${cmF.sp===v?' selected':''}>${n}</option>`).join('')}</select>${['dist','dur'].map(k=>`<select data-cmff="${k}" class="sel">${PF_D[k].map(o=>`<option value="${o[0]}"${(cmF[k]||'')===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select>`).join('')}
      <label class="pfck"><input type="checkbox" data-cmff="sim"${cmF.sim?' checked':''}${ref?'':' disabled'}> Solo recorridos parecidos a A</label></div>
    <ul class="cmpick">${L.slice(0,80).map(r=>{const i=cmSel.indexOf(r.id),A=r.act,sm=ref&&r.id!==ref.id&&cmF.sim?cmSim(ref,r):null;return `<li><label><input type="checkbox" data-cms="${esc(r.id)}"${i>=0?' checked':''}>${i>=0?`<b class="cmtag" style="background:${cmCol(i)}">${CM_L[i]}</b>`:'<b class="cmtag off"></b>'}<span><b>${esc(r.name)}</b><small>${(r.date||'').split('-').reverse().join('/')} · ${nf(A.dist/1000,1)} km · ${fmtHrs(A.moving||0)} · ↑${Math.round(actUp(A)||0)} m${sm?' · '+Math.round(sm.ab*100)+' % igual a A':''}</small></span></label></li>`}).join('')||'<li class="note">Ninguna salida con estos filtros.</li>'}</ul></div>
    <div id="cmRes"></div>`;
  if(cmSel.length>=2)cmResult()}
function cmResult(){const R=cmSel.map(id=>load().find(r=>r.id===id)).filter(Boolean);if(R.length<2){$('#cmRes').innerHTML='';return}
  const M=R.map(cmMetrics),A0=M[0],sim=R.slice(1).map(r=>cmSim(R[0],r)),allSame=sim.every(x=>x&&x.same);
  const tag=i=>`<b class="cmtag" style="background:${cmCol(i)}">${CM_L[i]}</b>`;
  /* fila: valor de cada salida y diferencia con A; sin dato → «sin datos» (nunca 0) */
  const row=(n,f,fmt,better,only)=>{const v=M.map(f);if(v.every(x=>x==null))return '';return `<tr><th>${n}</th>${v.map((x,i)=>{if(x==null)return '<td class="cmna">sin datos</td>';if(i===0||v[0]==null)return `<td><b>${fmt(x)}</b></td>`;const d=x-v[0],pc=v[0]?d/v[0]*100:null,good=better&&(only==null||allSame)?(better>0?d>0:d<0):null,cls=Math.abs(d)<1e-9||pc!=null&&Math.abs(pc)<.5?'':good==null?'cmneu':good?'cmup':'cmdn';
      return `<td><b>${fmt(x)}</b><small class="${cls}">${Math.abs(d)<1e-9?'= igual':pc!=null&&Math.abs(pc)<.5?'≈ igual':(d>0?'+':'−')+fmt(Math.abs(d))+(pc!=null?` (${d>0?'▲':'▼'} ${Math.abs(pc)<10?nf(Math.abs(pc),1):Math.round(Math.abs(pc))} %)`:'')}</small></td>`}).join('')}</tr>`};
  const km=v=>nf(v/1000,1)+' km',hh=v=>fmtHrs(v),kmh=v=>nf(v,1)+' km/h',mm=v=>Math.round(v).toLocaleString('es-CL')+' m',pc=v=>nf(v,1)+' %';
  const zr=M.some(m=>m.zones)&&hrZones()?[0,1,2,3,4].map(z=>row(`Z${z+1} ${HZ_N[z].toLowerCase()}`,m=>m.zones?m.zones[z]:null,hh)).join(''):'';
  const tbl=`<div class="scroll"><table class="tb cmt"><thead><tr><th></th>${R.map((r,i)=>`<th>${tag(i)} <span>${esc(r.name.slice(0,18))}</span><small>${(r.date||'').split('-').reverse().join('/')}</small></th>`).join('')}</tr></thead><tbody>
    ${row('Distancia',m=>m.dist,km,1)}${row('Tiempo en movimiento',m=>m.mov,hh,-1,1)}${row('Tiempo total',m=>m.el,hh,-1,1)}${row('Velocidad media',m=>m.v,kmh,1)}${row('Velocidad máxima',m=>m.vmax,kmh)}
    ${row('Desnivel +',m=>m.up,mm)}${row('Desnivel −',m=>m.dn,mm)}${row('Altura máxima',m=>m.altMax,mm)}${row('Pendiente media de subida',m=>m.gUp,pc)}${row('Pendiente máxima',m=>m.gMax,pc)}${row('Subidas detectadas',m=>m.climbs||null,v=>String(v))}
    ${row('Pulso medio',m=>m.hr,v=>Math.round(v)+' ppm')}${row('Pulso máximo',m=>m.hrMax,v=>Math.round(v)+' ppm')}${zr}
    ${row('Cadencia media',m=>m.cad,v=>Math.round(v)+' rpm')}${row('Cadencia máxima',m=>m.cadMax,v=>Math.round(v)+' rpm')}${row('Potencia media',m=>m.pw,v=>Math.round(v)+' W')}${row('Potencia máxima',m=>m.pwMax,v=>Math.round(v)+' W')}
    ${row('Calorías (estimadas)',m=>m.kcal,v=>Math.round(v).toLocaleString('es-CL')+' kcal')}${row('Carga RPE × min',m=>m.lRpe,v=>Math.round(v)+' UA')}${row('Carga pulso (zonas)',m=>m.lHr,v=>Math.round(v)+' UA')}${row('Variación del ritmo',m=>m.reg,pc,-1)}</tbody></table></div>
    <p class="note">Verde = mejor y rojo = peor solo cuando la comparación es justa (velocidad, o tiempos en el mismo recorrido). Los colores de A, B, C, D son los de los gráficos y el mapa.</p>`;
  const simTx=R.slice(1).map((r,i)=>{const s=sim[i];return s?`${tag(i+1)} ${s.same?'mismo recorrido que A':Math.max(s.ab,s.ba)>=.4?'comparte parte del recorrido con A ('+Math.round(Math.min(s.ab,s.ba)*100)+'–'+Math.round(Math.max(s.ab,s.ba)*100)+' %)':'recorrido distinto de A'}`:`${tag(i+1)} sin GPS para comparar el recorrido`}).join(' · ');
  const has=k=>R.filter(r=>r.act.pts&&r.act.pts.some(p=>k==='hr'?hrValid(p[4]):k==='cad'?p[5]>0:p[6]!=null)).length>=1;
  const ch=(id,t,sub)=>`<div class="card"><div class="pchh"><h3>${t}</h3><small>${sub||''}</small></div><div class="cmleg">${R.map((r,i)=>`<span>${tag(i)} ${esc(r.name.slice(0,14))}</span>`).join('')}</div><div class="cmfig" id="${id}"></div></div>`;
  $('#cmRes').innerHTML=`<div class="card cmcon"><h3>Conclusiones</h3><ul>${cmConclude(R,M,sim).map(c=>`<li class="${c.k}">${c.t}</li>`).join('')}</ul></div>
    <div class="card"><h3>Comparación</h3><p class="note" style="margin-top:0">${simTx}</p>${tbl}</div>
    <div class="card"><h3>Recorridos</h3><div class="cmmap" id="cmMap"></div><label class="lsw"><span>Distancia normalizada (%)<small>Alinea los gráficos por el % del recorrido en vez de por km (útil si miden distinto)</small></span><input type="checkbox" id="cmNorm"${cmNorm?' checked':''}></label></div>
    ${ch('cmE','Altimetría','altura (m)')}${ch('cmV','Velocidad','km/h, media móvil de 1 km')}${has('hr')?ch('cmH','Frecuencia cardíaca','ppm'):''}${has('cad')?ch('cmC','Cadencia','rpm'):''}${has('pw')?ch('cmP','Potencia','W'):''}
    ${M.some(m=>m.zones)&&hrZones()?`<div class="card"><h3>Tiempo por zona cardíaca</h3>${R.map((r,i)=>{const m=M[i];if(!m.zones)return `<p class="note">${tag(i)} sin pulso</p>`;const t=m.zTot||1;return `<div class="cmz">${tag(i)}<div class="hzbar">${m.zones.map((v,z)=>v?`<i style="width:${v/t*100}%;background:${ZC[z]}" title="Z${z+1} ${Math.round(v/t*100)} %"></i>`:'').join('')}</div></div>`}).join('')}<p class="note">${HZ_N.map((n,z)=>`<span class="zdot" style="background:${ZC[z]}"></span>Z${z+1}`).join(' ')}</p></div>`:''}`;
  requestAnimationFrame(()=>{cmMapInit(R);cmCharts(R)})}
/* conclusiones: solo lo que los datos respaldan, con las salvedades del caso */
function cmConclude(R,M,sim){const out=[],A=M[0],tagI=i=>`<b class="cmtag" style="background:${cmCol(i)}">${CM_L[i]}</b>`;
  M.slice(1).forEach((m,j)=>{const i=j+1,s=sim[j],same=s&&s.same,dv=A.v&&m.v?(m.v-A.v)/A.v*100:null,dist=A.dist&&m.dist?(m.dist-A.dist)/A.dist*100:null,upk=x=>x.up!=null&&x.dist?x.up/(x.dist/1000):null,ua=upk(A),ub=upk(m),comp=same||(dist!=null&&Math.abs(dist)<=15&&ua!=null&&ub!=null&&Math.abs(ub-ua)<=Math.max(3,ua*.2));
    const P=t=>out.push({t:`${tagI(i)} ${t}`,k:''}),W=t=>out.push({t:`${tagI(i)} ${t}`,k:'cmcw'});
    if(same&&A.mov&&m.mov){const d=m.mov-A.mov;if(Math.abs(d)>=60)P(`${d<0?'Hiciste el mismo recorrido':'Te tomó más tiempo el mismo recorrido'}: ${fmtDur(Math.abs(d))} ${d<0?'menos':'más'} que A (en movimiento).`)}
    if(dv!=null&&Math.abs(dv)>=3){if(comp)P(`Velocidad media ${dv>0?'mayor':'menor'} que A: ${nf(Math.abs(m.v-A.v),1)} km/h (${dv>0?'+':'−'}${Math.round(Math.abs(dv))} %) en un recorrido ${same?'igual':'comparable (distancia y desnivel por km parecidos)'}.`);else W(`Velocidad media ${dv>0?'mayor':'menor'} (${dv>0?'+':'−'}${Math.round(Math.abs(dv))} %), pero el recorrido es distinto: la diferencia puede deberse al trazado o al desnivel.`)}
    if(A.hr&&m.hr&&dv!=null){const dh=m.hr-A.hr;if(Math.abs(dv)<3&&dh<=-3)P(`Mismo ritmo con ${Math.round(-dh)} ppm menos de pulso medio: señal de mejor eficiencia aeróbica.`);else if(Math.abs(dv)<3&&dh>=3)P(`Ritmo parecido con ${Math.round(dh)} ppm más de pulso medio: más esfuerzo cardíaco para un rendimiento similar (puede influir el calor, el cansancio o la hidratación).`);else if(dv>=3&&Math.abs(dh)<3)P(`Más rápido con un pulso medio similar.`);else if(dv>=3&&dh<=-3)P(`Más rápido y con ${Math.round(-dh)} ppm menos de pulso medio${comp?'':' (en otro recorrido)'}.`)}
    if(dist!=null&&dist>=10&&A.hr&&m.hr&&Math.abs(m.hr-A.hr)<3)P(`Recorriste ${nf((m.dist-A.dist)/1000,1)} km más con un pulso medio similar.`);
    if(A.up!=null&&m.up!=null&&m.up-A.up>=Math.max(50,A.up*.1))P(`Acumulaste más desnivel: +${Math.round(m.up-A.up)} m.`);
    if(A.reg!=null&&m.reg!=null&&Math.abs(m.reg-A.reg)>=Math.max(2,A.reg*.1))P(`Ritmo ${m.reg<A.reg?'más regular':'menos regular'} que A (variación de velocidad ${nf(m.reg,0)} % frente a ${nf(A.reg,0)} %).`);
    if(A.pw&&m.pw&&Math.abs(m.pw-A.pw)>=10)P(`Potencia media ${m.pw>A.pw?'mayor':'menor'}: ${m.pw>A.pw?'+':'−'}${Math.round(Math.abs(m.pw-A.pw))} W.`)});
  if(!out.length)out.push({t:'Sin diferencias claras que los datos permitan atribuir a tu rendimiento.',k:''});
  out.push({t:'BiciCleteam no registra viento, temperatura ni tráfico de cada salida: considéralos antes de sacar conclusiones.',k:'cmcw'});return out}
function cmMapInit(R){if(cmMap){try{cmMap.remove()}catch(_){}}const el=$('#cmMap');if(!el)return;cmMap=L.map('cmMap',{zoomControl:false,attributionControl:true});cmMap.attributionControl.setPrefix(false);{const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(cmMap)}
  const b=L.latLngBounds([]);cmMk=R.map((r,i)=>{const P=(r.act.pts||[]).filter(p=>p[0]!=null);if(P.length<2)return null;const T=thinIdx(P.length,700).map(k=>[P[k][0],P[k][1]]);L.polyline(T,{color:'#fff',weight:8,opacity:.6}).addTo(cmMap);L.polyline(T,{color:cmCol(i),weight:4,opacity:.95}).addTo(cmMap);T.forEach(p=>b.extend(p));
    return L.marker(T[0],{icon:L.divIcon({className:'',html:`<b class="cmtag cmmk" style="background:${cmCol(i)}">${CM_L[i]}</b>`,iconSize:[22,22],iconAnchor:[11,11]})})});
  cmMap.invalidateSize();if(b.isValid())cmMap.fitBounds(b,{padding:[20,20]});else el.innerHTML='<p class="note" style="padding:12px">Estas salidas no tienen recorrido GPS.</p>'}
/* gráficos por distancia (o % del recorrido): una línea por salida; al deslizar, cada salida se marca en el mapa en ese punto */
function cmCharts(R){const SS=R.map(r=>{const P=r.act.pts||[];return P.length>2?rideS(P,r.act.dist):[]});
  const ser=(k,smooth)=>SS.map(S=>{if(!S.length)return [];const D=S[S.length-1].d||1;let pts=S.filter(p=>k==='e'?p.e!=null:k==='hr'?hrValid(p.hr):k==='cad'?p.cad>0:k==='pw'?p.pw!=null:p.v!=null).map(p=>({d:p.d,f:p.d/D,v:k==='e'?p.e:p[k],lat:p.lat,lng:p.lng}));
    if(smooth&&pts.length){const o=[];let j=0,s=0;for(let i=0;i<pts.length;i++){s+=pts[i].v;while(pts[i].d-pts[j].d>1000){s-=pts[j].v;j++}o.push({...pts[i],v:s/(i-j+1)})}pts=o}return pts.length>600?thinIdx(pts.length,600).map(i=>pts[i]):pts});
  [['cmE','e',false,'m'],['cmV','v',true,'km/h'],['cmH','hr',true,'ppm'],['cmC','cad',true,'rpm'],['cmP','pw',true,'W']].forEach(([id,k,sm,u])=>{const el=$('#'+id);if(el)cmLine(el,ser(k,sm),u)})}
function cmLine(el,S,u){const W=el.clientWidth||340,H=180,L0=40,R0=8,T0=10,B0=22,all=S.flat();if(!all.length){el.innerHTML='<p class="note">Sin datos.</p>';return}
  const X=p=>cmNorm?p.f*100:p.d/1000,XM=Math.max(...S.map(s=>s.length?X(s[s.length-1]):0))||1,lo0=Math.min(...all.map(p=>p.v)),hi0=Math.max(...all.map(p=>p.v)),pd=Math.max(1,(hi0-lo0)*.08),lo=Math.floor(lo0-pd),hi=Math.ceil(hi0+pd);
  const x=v=>L0+(W-L0-R0)*v/XM,y=v=>T0+(H-T0-B0)*(1-(v-lo)/(hi-lo||1));let o='';
  for(let i=0;i<=2;i++){const v=lo+(hi-lo)*i/2;o+=`<line x1="${L0}" x2="${W-R0}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L0-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${Math.round(v)}</text>`}
  const st=cmNorm?25:[1,2,5,10,20,25,50,100].find(v=>XM/v<=6)||200;for(let k=0;k<=XM+1e-9;k+=st)o+=`<text x="${x(k)}" y="${H-5}" text-anchor="${k+st>XM+1e-9&&k>0?'end':'middle'}" font-size="11" fill="var(--mute)">${k}${k?(cmNorm?' %':' km'):''}</text>`;
  S.forEach((s,i)=>{if(s.length>1)o+=`<path d="${s.map((p,j)=>(j?'L':'M')+x(X(p)).toFixed(1)+','+y(p.v).toFixed(1)).join('')}" fill="none" stroke="${cmCol(i)}" stroke-width="2" stroke-linejoin="round"/>`});
  el.innerHTML=`<svg width="${W}" height="${H}">${o}<g class="cmcur" visibility="hidden"><line y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-opacity=".5"/></g></svg><div class="cmrd"></div>`;
  const g=el.querySelector('.cmcur'),rd=el.querySelector('.cmrd');
  const mv=e=>{const rc=el.getBoundingClientRect(),xv=Math.max(0,Math.min(XM,(e.clientX-rc.left-L0)/(W-L0-R0)*XM));g.querySelector('line').setAttribute('x1',x(xv));g.querySelector('line').setAttribute('x2',x(xv));g.setAttribute('visibility','visible');
    rd.innerHTML=`<b>${cmNorm?Math.round(xv)+' %':nf(xv,1)+' km'}</b> `+S.map((s,i)=>{if(!s.length||X(s[s.length-1])<xv-1e-9)return `<span>${CM_L[i]}: –</span>`;let lo2=0,hi2=s.length-1;while(hi2-lo2>1){const m=(lo2+hi2)>>1;if(X(s[m])<xv)lo2=m;else hi2=m}const p=s[hi2];if(cmMap&&cmMk[i]&&p.lat!=null)cmMk[i].setLatLng([p.lat,p.lng]).addTo(cmMap);return `<span style="color:${cmCol(i)}">${CM_L[i]}: ${u==='km/h'?nf(p.v,1):Math.round(p.v)} ${u}</span>`}).join(' ')};
  el.onpointerdown=el.onpointermove=mv;el.style.touchAction='pan-y'}
$('#cmwBack').onclick=()=>{$('#cmw').hidden=true;if(cmMap){try{cmMap.remove()}catch(_){}cmMap=null}};
$('#cmw').addEventListener('click',e=>{const b=e.target.closest('[data-cmf]');if(b){const [k,v]=b.dataset.cmf.split(':');cmF[k]=v;cmRender()}});
$('#cmw').addEventListener('change',e=>{const t=e.target;if(t.dataset.cms){const id=t.dataset.cms;if(t.checked){if(cmSel.length>=4){t.checked=false;return toast('Hasta 4 salidas')}cmSel.push(id)}else cmSel=cmSel.filter(x=>x!==id);cmRender();if(cmSel.length>=2)$('#cmRes').scrollIntoView({behavior:'smooth'});return}
  if(t.dataset.cmff){cmF[t.dataset.cmff]=t.type==='checkbox'?t.checked:t.value;cmRender();return}if(t.id==='cmNorm'){cmNorm=t.checked;const R=cmSel.map(id=>load().find(r=>r.id===id)).filter(Boolean);cmCharts(R)}});
