/* BiciCleteam · mapa de calor: por dónde andas más, con todas tus salidas grabadas (N6, 2026-12-22)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Cuenta SALIDAS distintas por celda de unos 40 m (pasar dos veces en la misma salida cuenta una). Cada salida marca también las celdas
   vecinas, porque el GPS no repite el mismo trazo. Todo se calcula en el teléfono: no se envía nada. */
const HM_C=40,HM_COL=['#5b8def','#22a6b3','#f2b134','#ef7d1a','#d7263d'],HM_TX=['1 vez','2','3–4','5–9','10 o más'];
const hmLv=n=>n>=10?4:n>=5?3:n>=3?2:n>=2?1:0;
let hmMap=null,hmYear='',hmJob=0,hmData=null,hmLay=null;
const hmCell=(la,lo,K)=>[Math.round(la*110540/HM_C),Math.round(lo*K/HM_C)];
const hmKey=(a,b)=>a*2e6+b;
/* puntos cada 40 m como máximo; un salto de más de 300 m es un corte del GPS y no se une */
function hmPath(P){const o=[];let run=[];for(let i=0;i<P.length;i++){const p=P[i];if(p[0]==null)continue;const q=run[run.length-1];if(!q){run.push([p[0],p[1]]);continue}
    const d=hav(q,p);if(d>300){if(run.length>1)o.push(run);run=[[p[0],p[1]]];continue}if(d<HM_C*.75)continue;
    const n=Math.ceil(d/HM_C);for(let k=1;k<=n;k++)run.push([q[0]+(p[0]-q[0])*k/n,q[1]+(p[1]-q[1])*k/n])}
  if(run.length>1)o.push(run);return o}
async function hmBuild(rides,alive=()=>true){const R=rides.map(r=>hmPath(actOf(r).pts)).filter(x=>x.length),N=new Map(),last=new Map();if(!R.length)return null;
  const K=111320*Math.cos(R[0][0][0][0]*Math.PI/180);
  for(let i=0;i<R.length;i++){for(const run of R[i])for(const p of run){const [a,b]=hmCell(p[0],p[1],K);for(let x=-1;x<2;x++)for(let y=-1;y<2;y++){const k=hmKey(a+x,b+y);if(last.get(k)!==i){last.set(k,i);N.set(k,(N.get(k)||0)+1)}}}
    if(i%15===14){await new Promise(r=>setTimeout(r));if(!alive())return null}}
  const at=p=>{const [a,b]=hmCell(p[0],p[1],K);return N.get(hmKey(a,b))||0},seen=new Map(),cov=new Set(),lines=HM_COL.map(()=>[]);let km=0;
  /* camino nuevo: no lo cubre ningún trazo anterior (los últimos 4 puntos propios se marcan con retraso para no contarse a sí mismos) */
  const mark=([a,b])=>{for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)cov.add(hmKey(a+x,b+y))};
  /* tramos seguidos del mismo nivel; donde ya hay dos trazos dibujados no se agrega otro igual */
  for(const runs of R)for(const run of runs){let cur=null,lv=-1;const q=[];for(let i=1;i<run.length;i++){const p=run[i],[a,b]=hmCell(p[0],p[1],K),k=hmKey(a,b),s=seen.get(k)||0,l=hmLv(at(p));seen.set(k,s+1);
      if(!cov.has(k)){km+=hav(run[i-1],p);q.push([a,b]);if(q.length>4)mark(q.shift())}
      if(s>=2){cur=null;continue}if(!cur||l!==lv){cur=[run[i-1]];lv=l;lines[l].push(cur)}cur.push(p)}q.forEach(mark)}
  return {at,lines,n:R.length,km:km/1000}}
const hmRides=()=>load().filter(r=>r.done&&actOf(r).pts.length>1);
function hmOpen(){const A=hmRides();if(!A.length)return toast('Aún no hay salidas con recorrido GPS');const Y=[...new Set(A.map(r=>(r.date||'').slice(0,4)).filter(Boolean))].sort().reverse();if(hmYear&&!Y.includes(hmYear))hmYear='';
  $('#hmw').hidden=false;$('#hmY').innerHTML=(Y.length>1?['',...Y]:[]).map(y=>`<button data-y="${y}" aria-pressed="${y===hmYear}">${y||'Todo'}</button>`).join('');$('#hmY').hidden=Y.length<2;
  $('#hmL').innerHTML=HM_TX.map((t,i)=>`<span><i style="background:${HM_COL[i]}"></i>${t}</span>`).join('');
  if(!hmMap){hmMap=L.map('hmCanvas',{zoomControl:false,preferCanvas:true});hmMap.attributionControl.setPrefix(false);const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(hmMap);
    hmMap.on('click',e=>{if(!hmData)return;const n=hmData.at([e.latlng.lat,e.latlng.lng]);if(n)L.popup({closeButton:false}).setLatLng(e.latlng).setContent(n===1?'Pasaste por aquí en 1 salida':'Pasaste por aquí en '+n+' salidas').openOn(hmMap)})}
  hmMap.invalidateSize();hmDraw(true)}
async function hmDraw(fit){const job=++hmJob,A=hmRides().filter(r=>!hmYear||(r.date||'').startsWith(hmYear));$('#hmS').textContent='Calculando…';hmMap.closePopup();
  const D=await hmBuild(A,()=>job===hmJob);if(job!==hmJob)return;hmData=D;if(hmLay)hmLay.remove();hmLay=L.layerGroup().addTo(hmMap);if(!D){$('#hmS').textContent='Sin recorridos en este período';return}
  const b=L.latLngBounds([]);D.lines.forEach((g,i)=>{if(!g.length)return;L.polyline(g,{color:HM_COL[i],weight:3+i*.6,opacity:.85,interactive:false}).addTo(hmLay);g.forEach(l=>l.forEach(p=>b.extend(p)))});
  if(fit&&b.isValid())hmMap.fitBounds(b,{padding:[24,24]});
  $('#hmS').innerHTML=`<b>${D.n}</b> ${D.n===1?'salida':'salidas'} · unos <b>${nf(D.km,D.km<100?1:0)} km</b> de caminos distintos. Toca el mapa para ver cuántas veces pasaste.`}
$('#hmwBack').onclick=()=>{$('#hmw').hidden=true;hmJob++};
$('#hmY').addEventListener('click',e=>{const b=e.target.closest('[data-y]');if(!b)return;hmYear=b.dataset.y;$('#hmY').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));hmDraw(true)});
document.addEventListener('click',e=>{if(e.target.closest('[data-hmopen]'))hmOpen()});
