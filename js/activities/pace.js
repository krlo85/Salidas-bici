/* BiciCleteam · tiempos personalizados (ritmo propio)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ================= tiempos personalizados ================= */
const MK='salidas-bici-ritmo';let paceOn=true;try{paceOn=localStorage.getItem(MK)!=='0'}catch(e){}
const GB=[-99,-6,-3,-1,1,3,5,7,9,12,99],GBL=['Bajada fuerte (< −6 %)','Bajada (−6 a −3 %)','Bajada suave','Plano (±1 %)','Subida 1–3 %','Subida 3–5 %','Subida 5–7 %','Subida 7–9 %','Subida 9–12 %','Subida > 12 %'];
let paceModel=null;
/* ritmo aprendido por tipo de salida (k) o de todas tus salidas ('*'); se guarda en memoria hasta que grabes otra */
let paceCache={};
function buildPace(){paceCache={};paceModel=paceFor(sport)||paceFor('*');secKey='';if(typeof renderSports==='function'&&$('#sports').children.length)renderSports()}
/* tramos de ~150 m de una salida: [rango de pendiente, m/s, metros], con la pendiente de toda la app (gradeAtS). Se calcula una vez por salida */
const paceC=new WeakMap();
function paceBits(P){const T=terrOf(P),c=paceC.get(P);if(c&&c.T===T)return c.o;const S=rideS(P),o=[];let i0=0,dist=0,mov=0;
  for(let i=1;i<P.length;i++){const ds=hav(P[i-1],P[i]),dt=(P[i][3]||0)-(P[i-1][3]||0);
    if(dt>15){i0=i;dist=0;mov=0;continue}if(dt>0&&ds/dt>=0.8&&ds/dt<25){dist+=ds;mov+=dt}
    if(dist>=150){const g=mov>=5?gradeAtS(S,(i0+i)>>1):null;if(g!=null){const b=GB.findIndex((x,j)=>g>=x&&g<GB[j+1]);if(b>=0)o.push([b,dist/mov,dist])}i0=i;dist=0;mov=0}}
  paceC.set(P,{T,o});return o}
function paceFor(k){if(k in paceCache)return paceCache[k];
  const rides=load().filter(r=>r.act&&r.act.pts&&r.act.pts.length>30&&r.act.pts.filter(p=>p[2]!=null).length>r.act.pts.length*.6);
  const use=k==='*'?rides:rides.filter(r=>(SPORTS[r.sport]?r.sport:'ruta')===k),bins=GB.slice(0,-1).map(()=>[]);let km=0;
  for(const r of use){const P=r.act.pts;for(const [b,v,d] of paceBits(P)){bins[b].push(v);km+=d/1000}}
  const med=a=>{if(a.length<4)return null;const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
  const v=bins.map(med);return paceCache[k]=km>=40&&v[3]!=null?{v,km:Math.round(km),n:use.length}:null;
}
/* velocidad según la pendiente con física (idea tomada de Fogline): con la velocidad en plano se calcula la fuerza que mantienes
   (roce del aire y del suelo según la bici, tu peso del Perfil o 75 kg); en subida empujas un poco más, en bajada aflojas y frenas en las curvas.
   g en %; devuelve m/s. Tabla de −20 % a +20 % cada 0,5 %, recalculada solo si cambia la bici, la velocidad en plano o el peso. */
const PHY={ruta:{bk:8,cda:.36,crr:.005,dn:11.1},gravel:{bk:10,cda:.40,crr:.010,dn:9.7},mtb:{bk:13,cda:.45,crr:.020,dn:7.5}};
let phyKey='',phyTab=null;
/* fl (km/h) y sp opcionales: el Modo brevet calcula con su propia velocidad en plano y tipo de bici (mismo motor, sin duplicarlo) */
function phyV(g,fl,sp){sp=PHY[sp]?sp:sport;
  const flat=(fl>=5?fl:Math.max(5,+$('#fSpd').value||SPORTS[sport].v))/3.6,c=PHY[sp]||PHY.ruta,w=typeof prof==='object'&&prof.kg>=30&&prof.kg<=200?+prof.kg:75,m=w+c.bk,k=sp+':'+flat+':'+m;
  if(k!==phyKey){phyKey=k;phyTab=new Float64Array(81);const rho=1.19,G=9.81,P0=flat*m*G*c.crr+.5*rho*c.cda*flat**3;
    for(let i=0;i<81;i++){const gr=(i-40)/200,th=Math.atan(gr),F=m*G*(Math.sin(th)+c.crr*Math.cos(th)),P=P0*(gr>0?1+Math.min(.45,gr*7.5):gr<-.02?.5:1);
      let lo=.3,hi=30;for(let j=0;j<40;j++){const v=(lo+hi)/2;if(v*F+.5*rho*c.cda*v**3>P)hi=v;else lo=v}
      const cap=gr<-.03?Math.max(flat,c.dn*(1-.28*Math.min(1,(-gr-.03)/.07))):Math.max(flat*1.05,c.dn*1.2);
      phyTab[i]=Math.max(1,Math.min(lo,cap))}}
  const x=Math.max(0,Math.min(80,(g+20)*2)),i=Math.min(79,Math.floor(x)),f=x-i;return phyTab[i]+(phyTab[i+1]-phyTab[i])*f}
function paceV(g){
  const flat=Math.max(5,+$('#fSpd').value||SPORTS[sport].v)/3.6;
  const def=phyV(g);
  if(!paceOn||!paceModel)return def;
  const b=GB.findIndex((x,j)=>g>=x&&g<GB[j+1]),v=paceModel.v[b];
  return v!=null?v:def*(paceModel.v[3]/flat);
}
let secKey='',secArr=null;
function secCumArr(){
  if(samples.length<2||samples.some(p=>p.e==null))return null;
  const k=[samples.length,samples[samples.length-1].d.toFixed(0),samples[1].e,sport,$('#fSpd').value,paceOn,paceModel?paceModel.km:0,typeof prof==='object'?prof.kg:0].join(':');if(k===secKey)return secArr;secKey=k;
  const out=[0];
  for(let i=1;i<samples.length;i++){const L=samples[i].d-samples[i-1].d,g=L>0?gradeAt((samples[i].d+samples[i-1].d)/2):0;out.push(out[i-1]+L/paceV(g))}
  return secArr=out;
}
function secAt(d){const a=secCumArr();
  if(!a){const S=stats();return S.D?hours(S.D,S.up,sport,+$('#fSpd').value)*3600*Math.max(0,Math.min(1,d/S.D)):0}
  const n=samples.length,D=samples[n-1].d||1,i=Math.max(0,Math.min(n-2,Math.floor(d/D*(n-1)))),f=(d-samples[i].d)/Math.max(1,samples[i+1].d-samples[i].d);
  return a[i]+(a[i+1]-a[i])*Math.max(0,Math.min(1,f))}
function planHours(S){S=S||stats();if(!S.D)return 0;const a=secCumArr();return a?a[a.length-1]/3600:hours(S.D,S.up,sport,+$('#fSpd').value)}
function renderPace(){
  $('#paceOn').checked=paceOn;const el=$('#paceTbl'),flat=Math.max(5,+$('#fSpd').value||SPORTS[sport].v);
  if(!paceModel){el.innerHTML='<p class="note" style="margin:0">Aún no hay suficientes salidas grabadas (se necesitan unos 40 km con GPS). Mientras tanto el tiempo se estima según la pendiente de cada tramo y tu velocidad en plano.</p>';return}
  el.innerHTML=`<p class="note" style="margin:0 0 6px">Aprendido de ${paceModel.n} ${paceModel.n===1?'salida':'salidas'} (${paceModel.km} km analizados).</p><table class="tb zt"><thead><tr><th>Terreno</th><th>Tu velocidad</th></tr></thead><tbody>${GBL.map((l,i)=>`<tr><td>${l}</td><td>${paceModel.v[i]!=null?nf(paceModel.v[i]*3.6,1)+' km/h':'<span style="color:var(--mute)">sin datos</span>'}</td></tr>`).join('')}</tbody></table>`;
}
$('#paceOn').onchange=e=>{paceOn=e.target.checked;try{localStorage.setItem(MK,paceOn?'1':'0')}catch(x){}secKey='';renderSports();wxKey='';paint()};
function paceNote(){const el=$('#paceNote');if(!el)return;el.textContent=!stats().D?'':paceModel&&paceOn?`Duración según tu ritmo real (aprendido de ${paceModel.n} ${paceModel.n===1?'salida':'salidas'}).`:'Duración estimada según la pendiente de cada tramo, tu velocidad en plano y tu peso. Graba salidas y la app aprenderá tu ritmo real.'}

