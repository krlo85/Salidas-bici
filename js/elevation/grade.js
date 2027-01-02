/* BiciCleteam · pendientes: criterio ÚNICO de toda la app (pedido del usuario 2027-01-02). docs/PERFIL.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   Antes cada pantalla medía a su manera (en 100, 120, 160, 200, 300 o 600 m, y muchas sobre la altura sin suavizar): el mismo punto daba cifras
   distintas, y en caminos de ladera el modelo de terreno inventaba rampas (17 % en el Pie Andino). Ahora, siempre sobre la altura suavizada:
   · pendiente en un punto: la de los 300 m que lo rodean, ±150 m (gradeAt en la ruta planificada, gradeAtS en una serie);
   · pendiente máxima: la mayor de esas pendientes (grMax). Así ningún punto marca más que la máxima.
   Nadie más calcula pendientes en un punto ni máximas. La pendiente media de un tramo es desnivel ÷ distancia. */
const GR_HW=150,/* suavizado ±150 m, el mismo de las salidas grabadas de más de 6 km (rideS) */GR_PT=150,GR_CAP=35;
/* altura para pendientes: es (suavizada aparte) en las rutas; en las salidas, e ya viene suavizada por rideS */
const grH=p=>p.es??p.e;
/* copia de una serie de ruta con la altura suavizada en «es»; «e» queda igual, así el desnivel, el perfil y las alturas no cambian */
function grSm(S){const c=smoothE(S.map(p=>({...p})),GR_HW);return S.map((p,i)=>({...p,es:c[i].e}))}
/* alturas suavizadas de la ruta planificada (samples), calculadas una vez por ruta */
const grC=new WeakMap();
function grRoute(){if(!grC.has(samples))grC.set(samples,grSm(samples).map(p=>p.es));return grC.get(samples)}
const grAtD=d=>eAtD(d,grRoute());
/* pendiente de la ruta planificada entre a y b, y en el punto d */
const grSeg=(a,b)=>(grAtD(b)-grAtD(a))/Math.max(1,b-a)*100;
function gradeAt(d){const D=samples.length?samples[samples.length-1].d:0,a=Math.max(0,d-GR_PT),b=Math.min(D,d+GR_PT);return b>a?grSeg(a,b):0}
/* pendiente en el punto i de una serie, con la altura interpolada justo a ±150 m (da lo mismo cada cuántos metros haya puntos); no cruza
   cortes del GPS (sg) */
function gradeAtS(S,i){if(i<0||!S[i]||S[i].e==null)return null;const p=S[i];let a=i,b=i;while(a>0&&p.d-S[a].d<GR_PT&&S[a-1].sg===p.sg)a--;while(b<S.length-1&&S[b].d-p.d<GR_PT&&S[b+1].sg===p.sg)b++;
  if(S[a].e==null||S[b].e==null)return null;
  /* punto a la distancia x entre k (más lejos) y su vecino n (más cerca) */
  const at=(k,n,x)=>{const q=S[k],r=S[n];return Math.abs(q.d-p.d)<=GR_PT||r.e==null||q.d===r.d?[q.d,grH(q)]:[x,grH(q)+(grH(r)-grH(q))*(x-q.d)/(r.d-q.d)]};
  const A=at(a,Math.min(a+1,i),p.d-GR_PT),B=at(b,Math.max(b-1,i),p.d+GR_PT);return B[0]-A[0]>10?(B[1]-A[1])/(B[0]-A[0])*100:null}
/* pendiente máxima de subida y de bajada [máx, mín] entre los puntos i0 e i1: la mayor de las pendientes en un punto, con tope de ±35 %. En las
   puntas de la serie, donde queda menos de 200 m para medir, no cuenta */
function grMax(S,i0=0,i1=S.length-1){let mx=0,mn=0;for(let i=i0,a=i0,b=i0;i<=i1;i++){const x=S[i].d;a=Math.min(a,i);b=Math.max(b,i);while(S[a].d<x-GR_PT)a++;while(b<S.length-1&&S[b].d<x+GR_PT)b++;
    if(S[b].d-S[a].d<200)continue;const g=gradeAtS(S,i);if(g==null)continue;if(g>mx)mx=g;if(g<mn)mn=g}
  return [Math.min(GR_CAP,mx),Math.max(-GR_CAP,mn)]}
/* grabando sin ruta no se conoce lo que viene: los últimos 300 m, con la recta que mejor calza con todos los puntos [lat,lng,altura] (un punto
   malo del GPS no la mueve como al restar solo el primero y el último) */
function grLast(P){const X=[];let d=0;for(let i=P.length-1;i>=0;i--){if(i<P.length-1)d+=hav(P[i],P[i+1]);if(P[i][2]!=null)X.push([-d,P[i][2]]);if(d>=2*GR_PT)break}
  if(d<2*GR_PT||X.length<3||P[P.length-1][2]==null)return null;const n=X.length,mx=X.reduce((a,x)=>a+x[0],0)/n,my=X.reduce((a,x)=>a+x[1],0)/n;
  let xy=0,xx=0;X.forEach(([x,y])=>{xy+=(x-mx)*(y-my);xx+=(x-mx)**2});return xx?Math.max(-GR_CAP,Math.min(GR_CAP,xy/xx*100)):null}
