/* Gráfico combinado de una salida (pedido del usuario, 2026-12-22): el desnivel como área gris de fondo y encima las líneas de
   velocidad, frecuencia cardíaca, cadencia y potencia, cada una con su propia escala. Con botones se apaga o enciende cada serie
   (se recuerda en el teléfono). Deslizar sobre el gráfico marca el punto en el mapa de la salida (mismo anlScrub que los otros
   gráficos) y muestra los valores de ese punto. Solo dibuja: los datos salen de rideS (rvS), sin cálculos nuevos. */
const MC_SER=[['e','Desnivel','m',0],['v','Velocidad','km/h',1],['hr','FC','ppm',0],['cad','Cadencia','rpm',0],['pw','Potencia','W',0]];
const MC_KEY='salidas-bici-graf-combinado';
function mcOn(){try{const o=JSON.parse(localStorage.getItem(MC_KEY)||'null');if(o&&typeof o==='object')return o}catch(e){}return {e:true,v:true,hr:true,cad:false,pw:true}}
function mcSetOn(k,v){const o=mcOn();o[k]=v;try{localStorage.setItem(MC_KEY,JSON.stringify(o))}catch(e){}}
/* series con datos en esta salida (al menos 2 puntos) */
function mcAvail(S){return MC_SER.filter(([k])=>(S||[]).filter(p=>p[k]!=null&&(k==='cad'||k==='pw'?p[k]>0:true)).length>1)}
function mcHas(S){return mcAvail(S).filter(([k])=>k!=='e').length>0}
/* botones para encender/apagar cada serie */
function mcChips(S){const on=mcOn();return `<div class="mcchips" role="group" aria-label="Series del gráfico">${mcAvail(S).map(([k,n])=>`<button type="button" class="mcchip" data-mc="${k}" aria-pressed="${on[k]!==false}" style="--mc:${k==='e'?'#8b95a1':MCK[k]}"><i aria-hidden="true"></i>${n}</button>`).join('')}</div>`}
/* dibuja en el svg; el contenedor .ch lleva el <small> con la lectura del punto */
function mcChart(el,S,still){if(!el)return;const on=mcOn(),av=mcAvail(S),ks=av.filter(([k])=>on[k]!==false);
  const W=el.clientWidth,H=el.clientHeight,L0=8,R0=8,T0=10,B0=20,D=(S[S.length-1]||{}).d||1,x=d=>L0+(W-L0-R0)*d/D;
  const sm=el.closest('.ch')&&el.closest('.ch').querySelector('.chh small');
  let o='';for(let i=0;i<=3;i++){const yy=T0+(H-T0-B0)*i/3;o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-dasharray="${i===3?'':'3 4'}"/>`}
  const km=D/1000,stp=[1,2,5,10,20,50].find(v=>km/v<=6)||100;for(let k=0;k<=km;k+=stp)o+=`<text x="${Math.min(W-R0-14,Math.max(L0+6,x(k*1000)))}" y="${H-4}" text-anchor="middle" font-size="11" fill="var(--mute)">${k}${k?' km':''}</text>`;
  /* cada serie con su escala (mínimo–máximo de la salida); velocidad, pulso, cadencia y potencia suavizadas en el trazo, como anlChart */
  const sc={};ks.forEach(([k])=>{const P=S.filter(p=>p[k]!=null);const v=P.map(p=>p[k]);let lo=Math.min(...v),hi=Math.max(...v);if(k==='cad'||k==='pw'){lo=0}if(hi-lo<1)hi=lo+1;const pd=(hi-lo)*.06;
    sc[k]={P,lo:k==='e'?lo-pd*3:Math.max(0,lo-pd),hi:hi+pd}});
  const y=(k,v)=>T0+(H-T0-B0)*(1-(v-sc[k].lo)/(sc[k].hi-sc[k].lo));
  ks.forEach(([k])=>{const P=sc[k].P,sw=k==='e'?0:Math.max(0,Math.round(P.length/160)),sv=i=>{if(!sw)return P[i][k];let a=0,n=0;for(let j=Math.max(0,i-sw);j<=Math.min(P.length-1,i+sw);j++)if(P[j].sg===P[i].sg){a+=P[j][k];n++}return a/n};
    const ln=P.map((p,i)=>(i&&p.sg===P[i-1].sg?'L':'M')+x(p.d).toFixed(1)+','+y(k,sv(i)).toFixed(1)).join('');
    if(k==='e')o=`<path d="${ln}L${x(P[P.length-1].d).toFixed(1)},${H-B0}L${x(P[0].d).toFixed(1)},${H-B0}Z" fill="#9aa3ae" fill-opacity=".25" stroke="#9aa3ae" stroke-opacity=".8" stroke-width="1.4"/>`+o;
    else o+=`<path data-ln="${k}" d="${ln}" fill="none" stroke="${MCK[k]}" stroke-width="1.7" stroke-linejoin="round"/>`});
  if(!ks.length)o+=`<text x="${W/2}" y="${H/2}" text-anchor="middle" font-size="13" fill="var(--mute)">Enciende una serie para verla</text>`;
  el.innerHTML=o;el.setAttribute('data-k','mc');
  const lines=ks.filter(([k])=>k!=='e'),base=lines.length?'Promedios: '+lines.map(([k,n,u,dec])=>{const v=sc[k].P.map(p=>p[k]);return `${n} ${nf(v.reduce((a,b)=>a+b,0)/v.length,dec)} ${u}`}).join(' · '):'';
  if(sm)sm.textContent=base;
  /* cursor: línea vertical + un punto por serie; lectura de todos los valores del punto */
  el.insertAdjacentHTML('beforeend',`<g class="cur" visibility="hidden"><line y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-opacity=".5"/>${ks.map(([k])=>`<circle data-c="${k}" r="3.6" fill="${k==='e'?'#8b95a1':MCK[k]}" stroke="#fff" stroke-width="1.6"/>`).join('')}</g>`);
  const g=el.querySelector('.cur'),gl=g.querySelector('line'),near=(P,d)=>{let a=0,b=P.length-1;while(b-a>1){const m=(a+b)>>1;if(P[m].d<d)a=m;else b=m}return d-P[a].d<P[b].d-d?P[a]:P[b]};
  const mv=e=>{if(!S.length)return;const rc=el.getBoundingClientRect(),d=Math.max(0,Math.min(D,(e.clientX-rc.left-L0)/(W-L0-R0)*D)),p=near(S,d),X=x(p.d);
    gl.setAttribute('x1',X);gl.setAttribute('x2',X);const rd=[];
    ks.forEach(([k,n,u,dec])=>{const c=g.querySelector(`[data-c="${k}"]`),q=near(sc[k].P,p.d);if(Math.abs(q.d-p.d)>Math.max(200,D/150)){c.setAttribute('visibility','hidden');return}c.removeAttribute('visibility');c.setAttribute('cx',X);c.setAttribute('cy',y(k,q[k]));rd.push(`${k==='e'?'Altura':n} ${nf(q[k],dec)} ${u}`)});
    g.setAttribute('visibility','visible');/* con mapa (anlScrub), la línea de datos bajo el gráfico ya muestra el punto: no se repite aquí (pedido del usuario, 2026-12-22) */
    if(sm)sm.textContent=anlScrub?'':`km ${nf(p.d/1000,2)} · `+rd.join(' · ');if(anlScrub)anlScrub(p)};
  el._showD=d0=>{const rc=el.getBoundingClientRect();mv({clientX:rc.left+L0+(W-L0-R0)*d0/D})};
  /* en la ficha (still) el gráfico no se desliza: doble toque abre el mapa a pantalla completa, como los demás gráficos */
  if(still)return;el.style.touchAction='pan-y';
  el.onpointerdown=e=>{if(e.pointerType!=='mouse')try{el.setPointerCapture(e.pointerId)}catch(_){}mv(e)};el.onpointermove=mv;
  el.onpointerleave=el.onpointercancel=e=>{if(e&&e.pointerType&&e.pointerType!=='mouse')return;g.setAttribute('visibility','hidden');if(sm)sm.textContent=base;if(anlScrub)anlScrub(null)}}
/* un toque en un botón enciende/apaga la serie y redibuja los gráficos combinados visibles */
document.addEventListener('click',e=>{const b=e.target.closest('[data-mc]');if(!b)return;const k=b.dataset.mc,v=b.getAttribute('aria-pressed')!=='true';mcSetOn(k,v);
  document.querySelectorAll(`[data-mc="${k}"]`).forEach(x=>x.setAttribute('aria-pressed',String(v)));
  document.querySelectorAll('svg[data-k="mc"]').forEach(el=>{if(el.clientWidth)mcChart(el,rvS||[],!!el.closest('#rvBody'))})});
