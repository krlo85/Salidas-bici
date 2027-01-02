/* BiciCleteam · subidas de la ruta planificada y récords por subida
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- subidas ---------- */
let climbs=[],nav=null,meM=null;
const catOf=c=>c.score>=80000?'Puerto HC':c.score>=64000?'Puerto Cat 1':c.score>=32000?'Puerto Cat 2':c.score>=16000?'Puerto Cat 3':c.score>=8000?'Puerto Cat 4':'Subida';
const vCat=c=>c.score>=80000?'un puerto fuera de categoría':c.score>=8000?'un puerto de categoría '+catOf(c).slice(-1):'una subida';
function findClimbs(){const k=climbs.map(c=>Math.round(c.s)).join();climbs=findClimbsIn(grSm(samples));nameClimbs();if(climbs.map(c=>Math.round(c.s)).join()!==k)climbOpen=-1}
function findClimbsIn(samples,o){
  const climbs=[],minL=o&&o.minLen||500,minG=o&&o.minGain||15;if(samples.length<3||samples.some(p=>p.e==null))return climbs;
  const d=samples.map(p=>p.d),e=samples.map((p,i)=>{const a=samples.slice(Math.max(0,i-2),i+3).filter(q=>q.sg===p.sg);return a.reduce((x,y)=>x+y.e,0)/a.length});
  let s=0,p=0;
  const gr=(i,j)=>(e[j]-e[i])/Math.max(1,d[j]-d[i])*100;
  /* pendiente del kilómetro que sigue a i (dir 1) o que termina en i (dir -1), dentro de [lo,hi] */
  const g1k=(i,dir,lo,hi)=>{let j=i;if(dir>0){while(j<hi&&d[j]-d[i]<1000)j++;return gr(i,j)}while(j>lo&&d[i]-d[j]<1000)j--;return gr(j,i)};
  const close=(s,p)=>{const p0=p;
    /* si en medio hay 1,5 km o más casi planos (menos de 1,2 % por km), son dos subidas distintas */
    for(let i=s;i<p;){if(g1k(i,1,s,p)<1.2&&d[p]-d[i]>=1000){let j=i;while(j<p&&d[p]-d[j]>=1000&&g1k(j,1,s,p)<1.2)j++;
        if(d[j]-d[i]>=1500&&i>s&&j<p){close(s,i);close(j,p);return}i=j+1}else i++}
    /* recortar la aproximación y el final suaves: el kilómetro del borde debe subir al menos el 40 % de la pendiente media (mín. 2 %) */
    while(s<p&&d[p]-d[s]>500&&g1k(s,1,s,p)<Math.max(2,.4*gr(s,p)))s++;
    while(p>s&&d[p]-d[s]>500&&g1k(p,-1,s,p)<Math.max(2,.4*gr(s,p)))p--;
    /* ajuste fino: el puerto empieza y termina donde la pendiente pasa del 3 % en 100 m */
    while(s<p){let j=s;while(j<p&&d[j]-d[s]<100)j++;if(gr(s,j)>=3)break;s++}
    while(p>s){let j=p;while(j>s&&d[p]-d[j]<100)j--;if(gr(j,p)>=3)break;p--}
    const L=d[p]-d[s],G=e[p]-e[s];if(L<minL)return;const g=G/L*100;if(g<3||G<minG)return;
    const mx=grMax(samples,s,p)[0];
    climbs.push({s:d[s],e:d[p],len:L,gain:G,avg:g,max:Math.min(GR_CAP,Math.max(mx,g)),top:e[p],score:L*g,lat:samples[p].lat,lng:samples[p].lng,si:s,pi:p,eRaw:d[p0]})};
  for(let i=1;i<e.length;i++){
    if(e[i]>=e[p]){p=i;continue}
    if(p===s){s=p=i;continue}
    if(e[p]-e[i]>15||d[i]-d[p]>1000){close(s,p);s=p=i}
  }
  if(p>s)close(s,p);
  return climbs;
}
/* H: otras alturas para los mismos puntos (las suavizadas de grade.js) */
function eAtD(d,H){const n=samples.length;if(!n)return 0;const D=samples[n-1].d,h=i=>H?H[i]:samples[i].e;if(d<=0)return h(0);if(d>=D)return h(n-1);
  let i=Math.min(n-2,Math.floor(d/D*(n-1)));while(i>0&&samples[i].d>d)i--;while(i<n-2&&samples[i+1].d<d)i++;
  const a=samples[i],b=samples[i+1];return h(i)+(h(i+1)-h(i))*(d-a.d)/Math.max(1,b.d-a.d)}
/* ---- 9 · récords por subida (como los segmentos de Strava): tu mejor tiempo en cada subida, buscado en tus salidas grabadas ---- */
const climbRecC={};
function climbRec(c){
  const S=trackAt(c.s),E=trackAt(c.e),key=S.map(v=>v.toFixed(4)).join()+'|'+E.map(v=>v.toFixed(4)).join()+'|'+RIDES.length;
  if(climbRecC[key])return climbRecC[key];const out={n:0,best:null,date:null,last:null};
  for(const r of load()){const P=r.act&&r.act.pts;if(!P||P.length<10)continue;let bestR=null,bestQ=null;
    for(let i=0;i<P.length;i++){if(hav(P[i],S)>40)continue;let dist=0;const q=[[0,0]];
      for(let j=i+1;j<P.length&&dist<=c.len*1.3;j++){dist+=hav(P[j-1],P[j]);q.push([dist,P[j][3]-P[i][3]]);
        if(dist>=c.len*.8&&hav(P[j],E)<=40){const t=P[j][3]-P[i][3];if(t>0&&(bestR==null||t<bestR)){bestR=t;bestQ=q}break}}}
    if(bestR!=null){out.n++;if(out.best==null||bestR<out.best){out.best=bestR;out.date=r.date||null;out.q=bestQ}if(!out.lastD||(r.date||'')>out.lastD){out.lastD=r.date||'';out.last=bestR}}}
  return climbRecC[key]=out}
/* segundos de ventaja (+) o atraso (−) contra tu récord en la misma parte de la subida; k = avance 0–1, t = tiempo que llevas */
function climbGap(rc,k,t){const q=rc&&rc.q;if(!q||q.length<3||!(t>0))return null;const d=q[q.length-1][0]*Math.max(0,Math.min(1,k));let i=1;while(i<q.length-1&&q[i][0]<d)i++;const a=q[i-1],b=q[i];
  return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,(d-a[0])/Math.max(.1,b[0]-a[0])))-t}
/* tramo más duro de la subida según los tramos dibujados; null si es pareja */
const hardSeg=(c,segs)=>{if(segs.length<2)return null;const h=segs.reduce((a,b)=>b.g>a.g?b:a);return h.g>=c.avg+1?h:null};
const durV=s=>{s=Math.round(s);const m=Math.floor(s/60),x=s%60;return (m?`${m} minuto${m>1?'s':''}`:'')+(x?`${m?' ':''}${x} segundo${x>1?'s':''}`:'')||'0 segundos'};
function recTxt(c){const r=climbRec(c);if(!r.n)return '';const dt=r.date?new Date(r.date+'T12:00').toLocaleDateString('es-CL',{day:'numeric',month:'short'}):'';
  return `${ic('trophy')} ${mmss(r.best)}${dt?' ('+dt+')':''} · ${Math.round(c.gain/r.best*3600)} m/h${r.n>1?` · ${r.n} veces`:''}`}
function renderClimbs(){
  const ul=$('#climbs');
  if(!climbs.length){ul.innerHTML=`<li class="none">${samples.length>1&&samples.every(p=>p.e!=null)?'Esta ruta no tiene subidas importantes.':'Aparecen cuando calculas una ruta.'}</li>`;return}
  ul.innerHTML=climbs.map((c,i)=>`<li><button data-c="${i}"><span class="cn" style="background:${GC(c.avg)}">${i+1}</span><span><b>${c.col?esc(c.col.name)+' · ':''}${catOf(c)}</b> · desde km ${nf(c.s/1000,1)}<small>${fmtKm(c.len)} al ${nf(c.avg,1)} % · +${Math.round(c.gain)} m · máx. ${Math.round(c.max)} % · ~${fmtDur(secAt(c.e)-secAt(c.s))}${(()=>{const t=recTxt(c);return t?`<em class="crec">${t}</em>`:""})()}</small></span><i class="cchev" aria-hidden="true">${i===climbOpen?'◉':'›'}</i></button></li>`).join('');
  [...ul.querySelectorAll('button[data-c]')].forEach(b=>{const on=+b.dataset.c===climbOpen;b.classList.toggle('sel',on);b.setAttribute('aria-pressed',String(on))});
}
$('#climbs').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;const i=+b.dataset.c,c=climbs[i];
  climbOpen=climbOpen===i?-1:i;renderClimbs();mapProfUpd();drawClimbHL();
  /* encuadra la subida completa en la parte del mapa que no tapa la franja del perfil */
  const pts=samples.filter(p=>p.d>=c.s&&p.d<=c.e).map(p=>[p.lat,p.lng]);if(pts.length>1)setTimeout(()=>{const mp=$('#mProf'),hb=mp.hidden?0:mp.getBoundingClientRect().height+20;map.fitBounds(L.latLngBounds(pts),{paddingTopLeft:[50,70],paddingBottomRight:[50,hb+40]})},60);
  if(innerWidth<=900)scrollTo({top:0,behavior:'smooth'})});
/* ---- detalle de una subida: al tocarla en la lista, la franja del perfil sobre el mapa muestra solo esa subida en tramos coloreados ---- */
let climbOpen=-1;
/* tramos de 500 m; en subidas de más de 6 km, de 1 km para que se lean */
const detSeg=c=>c.len>6000?1000:500;
function drawClimbIn(c,s,f,tip){
  if(!s||!f)return;const W=f.clientWidth,H=f.clientHeight;if(W<60)return;
  const segs=climbSegs(c,detSeg(c)),L0=40,R0=8,T0=22,B0=20,lo=Math.floor((eAtD(c.s)-10)/10)*10,hi=Math.ceil((c.top+15)/10)*10;
  const x=d=>L0+(W-L0-R0)*(d-c.s)/(c.e-c.s),y=e=>T0+(H-T0-B0)*(1-(e-lo)/Math.max(1,hi-lo));let o='';
  for(let i=0;i<=2;i++){const v=lo+(hi-lo)*i/2,yy=y(v);o+=`<line x1="${L0}" x2="${W-R0}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L0-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${Math.round(v)}</text>`}
  segs.forEach(q=>{const n=10,pts=[];for(let k=0;k<=n;k++){const d=q.a+(q.b-q.a)*k/n;pts.push(x(d).toFixed(1)+','+y(eAtD(d)).toFixed(1))}
    o+=`<path d="M${pts.join('L')}L${x(q.b).toFixed(1)},${H-B0}L${x(q.a).toFixed(1)},${H-B0}Z" fill="${GC(q.g)}" stroke="#0b0d10" stroke-width="1"/>`;
    if(x(q.b)-x(q.a)>20)o+=`<text x="${((x(q.a)+x(q.b))/2).toFixed(1)}" y="${(y(eAtD((q.a+q.b)/2))-7).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="var(--ink)">${q.g}</text>`});
  {const h=hardSeg(c,segs);if(h){const X1=x(h.a),X2=x(h.b),t=`más duro ${h.g} %`,cx=Math.max(L0+36,Math.min(W-R0-36,(X1+X2)/2));o+=`<g class="hard"><rect x="${X1.toFixed(1)}" y="${T0}" width="${(X2-X1).toFixed(1)}" height="${H-T0-B0}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="4 3"/><text x="${cx.toFixed(1)}" y="${T0-7}" text-anchor="middle" font-size="12" font-weight="800" fill="var(--ink)">${t}</text></g>`}}
  const maxL=Math.max(2,Math.floor((W-L0-R0)/58)),st=[500,1000,2000,5000,10000].find(v=>c.len/v<=maxL)||20000;for(let d=0;d<=c.len+1;d+=st)o+=`<text x="${x(c.s+d).toFixed(1)}" y="${H-4}" text-anchor="middle" font-size="12" fill="var(--mute)">${nf(d/1000,d%1000?1:0)} km</text>`;
  o+=`<g class="cur" style="display:none"><line class="cl" y1="${T0}" y2="${H-B0}" stroke="var(--ink)" stroke-dasharray="3 3"/><circle class="cc" r="5" fill="${ROUTE}" stroke="#fff" stroke-width="2"/></g>`;
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=o;
  f.onpointermove=e=>{const r=f.getBoundingClientRect(),d=c.s+Math.max(0,Math.min(1,(e.clientX-r.left-L0)/(W-L0-R0)))*(c.e-c.s),el=eAtD(d),g=s.querySelector('.cur');
    g.style.display='';g.querySelector('.cl').setAttribute('x1',x(d));g.querySelector('.cl').setAttribute('x2',x(d));g.querySelector('.cc').setAttribute('cx',x(d));g.querySelector('.cc').setAttribute('cy',y(el));
    tip.innerHTML=`<b>${nf((d-c.s)/1000,2)} km</b> de subida · altura <b>${Math.round(el)} m</b> · pendiente <b>${nf(gradeAt(d),1)} %</b> · faltan <b>${Math.max(0,Math.round(c.top-el))} m</b>`;
    const p=trackAt(d);hov.setLatLng(p).addTo(map)};
  f.onpointerleave=()=>{const g=s.querySelector('.cur');if(g)g.style.display='none';hov.remove();tip.innerHTML=mapProfIdle()}}
const climbSel=()=>climbOpen>=0&&climbs[climbOpen]?climbs[climbOpen]:null;
/* la subida elegida se marca en el mapa en celeste, con su inicio y su cima */
const climbHL=L.layerGroup().addTo(map);
function drawClimbHL(){
  climbHL.clearLayers();const c=climbSel();if(!c||track.length<2||nav)return;
  const cc=tcum(),pts=[trackAt(c.s)];for(let k=0;k<track.length;k++)if(cc[k]>c.s&&cc[k]<c.e)pts.push([track[k][0],track[k][1]]);pts.push(trackAt(c.e));
  L.polyline(pts,{color:'#0b0d10',weight:8,opacity:.85,interactive:false}).addTo(climbHL);
  L.polyline(pts,{color:'#22d3ee',weight:4,opacity:1,interactive:false}).addTo(climbHL);
  const lab=(p,cls,txt)=>L.marker(p,{interactive:false,keyboard:false,zIndexOffset:800,icon:L.divIcon({className:'',html:`<div class="chl ${cls}">${txt}</div>`,iconSize:null,iconAnchor:[0,0]})}).addTo(climbHL);
  lab(pts[0],'s',`▶ Inicio · km ${nf(c.s/1000,1)}`);lab(pts[pts.length-1],'e',`▲ Cima · ${Math.round(c.top)} m`)}


