/* BiciCleteam · récords personales: historial, récord anterior y mejores por año y por mes (2026-12-24)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Todo sale de perfActs() (sin salidas incompletas ni repetidas) y de los filtros del panel. No se guarda nada: se calcula al mostrarlo. */

/* Velocidad máxima creíble. Un salto del GPS puede dejar una máxima imposible en el resumen de la salida. Se compara con los puntos: la
   mayor MEDIANA de 5 velocidades seguidas (un salto suelto, de ida y vuelta, no la mueve). Si la máxima pasa de 1,5 veces eso + 8 km/h, o de
   110 km/h, se usa la de los puntos. El dato guardado no se toca. Sin puntos seguidos (≤ 6 s) solo se aplica el tope de 110 km/h. */
const RC_VTOP=110,rcVC=new Map();
function rcVmax(max,P,id){const k=id+':'+P.length+':'+max;if(rcVC.has(k))return rcVC.get(k);
  let ref=null;if(P.length>20&&P[1][3]){const v=[],g=[];for(let i=1;i<P.length;i++){const dt=(P[i][3]||0)-(P[i-1][3]||0);if(dt>0&&dt<=15){v.push(hav(P[i-1],P[i])/dt*3.6);g.push(dt)}}
    g.sort((a,b)=>a-b);if(v.length>=20&&g[g.length>>1]<=6){ref=0;for(let i=4;i<v.length;i++){const m=v.slice(i-4,i+1).sort((a,b)=>a-b)[2];if(m>ref&&m<=RC_VTOP)ref=m}}}
  const bad=max>RC_VTOP||(ref!=null&&max>ref*1.5+8),o={v:bad?(ref||0):max,bad};rcVC.set(k,o);return o}

const rcI=v=>Math.round(v).toLocaleString('es-CL'),rcDt=d=>d.split('-').reverse().join('/');
/* k clave · i ícono · t título · f valor (0 o null = sin dato) · m formato · u/c unidad y valor del gráfico · g agrupado por semana o mes */
const RC=[
  {k:'dist',i:()=>ic('long'),t:'Salida más larga',f:a=>a.dist/1000,m:v=>nf(v,1)+' km',u:'km'},
  {k:'up',i:()=>ic('climb'),t:'Más desnivel',f:a=>a.up,m:v=>rcI(v)+' m',u:'m'},
  {k:'spd',i:()=>ic('flash'),t:'Mayor velocidad media (10 km o más)',f:a=>a.dist>=10000?a.dist/a.mov*3.6:0,m:v=>nf(v,1)+' km/h',u:'km/h',n:'En movimiento: distancia ÷ tiempo pedaleando, sin las paradas.'},
  {k:'vmax',i:()=>ic('best'),t:'Mayor velocidad máxima (instantánea)',f:a=>a.vmax,m:v=>nf(v,1)+' km/h',u:'km/h'},
  {k:'mov',i:()=>ic('timer'),t:'Más tiempo pedaleando',f:a=>a.mov,m:v=>fmtHrs(v),u:'h',c:v=>v/3600},
  {k:'el',i:()=>ic('timer'),t:'Mayor duración total (con paradas)',f:a=>a.hasEl?a.el:0,m:v=>fmtHrs(v),u:'h',c:v=>v/3600},
  {k:'hr',i:()=>'♥',t:'Pulso máximo registrado',f:a=>a.hrMax,m:v=>v+' ppm',u:'ppm'},
  {k:'cad',i:()=>'⟳',t:'Mayor cadencia media',f:a=>a.cadAvg,m:v=>v+' rpm',u:'rpm'},
  {k:'pw',i:()=>'⚡',t:'Mayor potencia media',f:a=>a.pwAvg,m:v=>v+' W',u:'W'},
  {k:'pwm',i:()=>'⚡',t:'Potencia máxima',f:a=>a.pwMax,m:v=>v+' W',u:'W'},
  {k:'wk',i:()=>ic('calendar'),t:'Mejor semana',g:'w',m:v=>nf(v,1)+' km',u:'km'},
  {k:'mo',i:()=>ic('calendar'),t:'Mejor mes',g:'m',m:v=>nf(v,1)+' km',u:'km'}];
/* marcas en orden de fecha: una por salida, o el total de km de cada semana (desde el lunes) o mes */
function rcItems(R,acts){if(!R.g)return acts.filter(a=>a.ok).map(a=>({v:R.f(a),d:a.date,a})).filter(x=>x.v>0);
  const T={};acts.forEach(a=>{const d=parseYmd(a.date),k=R.g==='w'?ymd(addD(d,-((d.getDay()+6)%7))):a.date.slice(0,7)+'-01';T[k]=(T[k]||0)+a.dist/1000});
  return Object.keys(T).sort().map(d=>({v:T[d],d})).filter(x=>x.v>0)}
/* cada vez que se superó la marca (si se ve igual al redondear, no cuenta como superada) */
function rcHist(R,acts){const H=[];rcItems(R,acts).forEach(x=>{const b=H[H.length-1];if(!b||(x.v>b.v&&R.m(x.v)!==R.m(b.v)))H.push(x)});return H}
/* la mejor marca de cada año (n=4) o de cada mes (n=7), de la más reciente a la más antigua */
function rcBy(R,acts,n){const B={};rcItems(R,acts).forEach(x=>{const k=x.d.slice(0,n);if(!B[k]||x.v>B[k].v)B[k]=x});return Object.keys(B).sort().reverse().map(k=>({k,...B[k]}))}
const rcWhoT=(R,x)=>x.a?`${x.a.name} · ${rcDt(x.d)}`:R.g==='w'?'semana del '+rcDt(x.d):`${MESL[+x.d.slice(5,7)-1]} ${x.d.slice(0,4)}`;
const rcWho=(R,x)=>esc(rcWhoT(R,x));
let rcA=[],rcCur=null;
/* tarjeta del panel */
function rcCard(acts,a,b){rcA=acts;const L=RC.map(R=>({R,H:rcHist(R,acts)})).filter(x=>x.H.length);if(!acts.some(x=>x.ok)||!L.length)return '';
  const bad=acts.filter(x=>x.vBad);
  return `<div class="card"><h3>Récords personales</h3><p class="note" style="margin:0 0 8px">Toca un récord para ver su historial y tus mejores marcas por año y por mes.</p><div class="recs">${L.map(({R,H})=>{const x=H[H.length-1],p=H[H.length-2];
    return `<button class="rec" data-rc="${R.k}"><span>${R.i()}</span><span><small>${R.t}${x.d>=a&&x.d<b?' <i class="pnew">en este período</i>':''}</small><b>${R.m(x.v)}</b><em>${rcWho(R,x)}</em>${p?`<em>Antes: ${R.m(p.v)}</em>`:''}</span></button>`}).join('')}</div>
    ${bad.length?`<p class="note">Velocidad máxima corregida en ${bad.length} ${bad.length===1?'salida':'salidas'} por un salto del GPS: ${bad.slice(0,3).map(x=>`<button class="plink" data-tl="${esc(x.id)}">${esc(x.name)}</button> (marcaba ${nf(x.vBad,0)} km/h)`).join(', ')}${bad.length>3?'…':''}. El dato original no se modificó.</p>`:''}</div>`}
/* detalle: misma hoja que las listas de los indicadores (#pkw) */
function rcOpen(k,tab){const R=RC.find(r=>r.k===k);if(!R)return;const H=rcHist(R,rcA);if(!H.length)return;const same=rcCur===k;rcCur=k;tab=tab||'h';
  const x=H[H.length-1],p=H[H.length-2],row=(X,t,s,e)=>{const h=`<span><b>${t}</b><small>${s}</small></span><em>${R.m(X.v)}${e?`<small>${e}</small>`:''}</em>`;return `<li>${X.a?`<button data-tl="${esc(X.a.id)}">${h}</button>`:`<div class="rcro">${h}</div>`}</li>`};
  const dif=(v,q)=>{const s=R.m(Math.abs(v-q));return R.m(v)===R.m(q)?'igual':(v>q?'+':'−')+s};
  $('#pkT').textContent=R.t;$('#pkS').textContent=rcWhoT(R,x);
  const tabs=[['h','Historial'],['y','Por año'],...(R.g?[]:[['m','Por mes']])];
  let body;if(tab==='h')body=`${H.length>1?'<div class="card pch"><div class="pchh"><h3>Cómo fue subiendo</h3></div><div class="pfig" id="rcG"></div></div>':''}<ul class="pkl">${H.map((h,i)=>row(h,R.g?rcWho(R,h):rcDt(h.d),h.a?esc(h.a.name):'',i?'+'+R.m(h.v-H[i-1].v):'primera marca')).reverse().join('')}</ul>`;
  else{const n=tab==='y'?4:7,B=rcBy(R,rcA,n);body=`<ul class="pkl">${B.map((h,i)=>row(h,n===4?h.k:`${MESL[+h.k.slice(5)-1]} ${h.k.slice(0,4)}`,rcWho(R,h),B[i+1]?`${dif(h.v,B[i+1].v)} vs. ${n===4?B[i+1].k:MESC[+B[i+1].k.slice(5)-1]+' '+B[i+1].k.slice(2,4)}`:'')).join('')}</ul>`}
  $('#pkB').innerHTML=`<div class="hkp"><div><small>Récord actual</small><b>${R.m(x.v)}</b></div><div><small>Récord anterior</small><b>${p?R.m(p.v):'–'}</b></div><div><small>Lo superaste por</small><b>${p?R.m(x.v-p.v):'–'}</b></div><div><small>Veces superado</small><b>${H.length-1}</b></div></div>
    ${R.n?`<p class="note">${R.n}</p>`:''}${perfFN()?'<p class="note">Con los filtros activos del panel.</p>':''}${x.a?`<button class="pri" data-tl="${esc(x.a.id)}" style="width:100%;margin:10px 0">Ver la salida del récord</button>`:''}
    <div class="pchips rctb" role="group" aria-label="Ver">${tabs.map(([t,n])=>`<button data-rct="${t}" aria-pressed="${t===tab}">${n}</button>`).join('')}</div>${body}`;
  $('#pkw').hidden=false;if(!same)$('#pkw').scrollTop=0;
  if(tab==='h'&&H.length>1)perfLine($('#rcG'),H.map(h=>({l:MESC[+h.d.slice(5,7)-1],v:R.c?R.c(h.v):h.v,tip:`${rcDt(h.d)}: ${R.m(h.v)}`})),R.u,Math.max(1,Math.round(H.length/5)))}
$('#formBox').addEventListener('click',e=>{const b=e.target.closest('[data-rc]');if(b){rcCur=null;rcOpen(b.dataset.rc)}});
$('#pkw').addEventListener('click',e=>{const b=e.target.closest('[data-rct]');if(b&&rcCur)rcOpen(rcCur,b.dataset.rct)});
