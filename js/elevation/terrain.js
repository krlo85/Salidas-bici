/* BiciCleteam · altura del terreno para las salidas grabadas con el GPS del teléfono
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   Por qué: la altura del GPS se corre 10–30 m, sobre todo al empezar a grabar, y ese corrimiento lento no lo quita el suavizado: fabricaba
   subidas en calles casi planas (reporte del usuario 2026-12-27: 5,3 % donde hay 1–2 %). Se reemplaza por la altura del modelo de terreno, la
   misma fuente de las rutas planificadas (elevations, routing/route.js).
   · Solo salidas cuya altura viene del GPS (terrGps). Con barómetro, total del equipo o Strava se respeta la altura medida.
   · La salida guardada NO se modifica: las alturas van aparte, en IndexedDB «terreno» = {clave de la serie: Float32Array, una por punto}.
     rideS las usa al armar la serie, así que perfil, pendientes, subidas y desnivel salen de la misma altura.
   · Sin internet se sigue mostrando la altura del GPS y se reintenta al volver a abrir la salida. */
const TERR_STEP=30,/* un punto cada 30 m, como las rutas planificadas */
  TERR_HW=GR_HW;/* suavizado ±150 m: el modelo viene en celdas de 90 m y metros enteros; con menos, los escalones parecen rampas */
let TERR={};const terrJob=new Map(),terrUpC=new WeakMap();
const terrKey=P=>P&&P.length>2&&P[0][3]?P.length+':'+P[0][3]+':'+P[P.length-1][3]:null;
const terrOf=P=>{const k=terrKey(P);return k&&TERR[k]||null};
const terrGps=r=>{const A=r&&r.done&&r.act;return !!(A&&terrKey(A.pts)&&(A.upSrc==='calculado'||(!A.upSrc&&!A.src))&&A.pts.some(p=>p[2]!=null))};
/* desnivel + de una salida hecha: con la altura del terreno si ya se tiene; si no, el guardado */
function actUp(A){const T=A&&terrOf(A.pts);if(!T)return A?A.up:null;if(!terrUpC.has(T)){const g=gpsGain(A.pts);terrUpC.set(T,g?Math.round(g.up):A.up)}return terrUpC.get(T)}
async function terrLoad(){try{TERR={...((useIDB&&await IDB.get('terreno'))||{}),...TERR}}catch(e){}}
const terrSave=()=>{if(useIDB)IDB.set('terreno',TERR).catch(()=>{})};
function terrDel(r){const k=r&&r.act&&terrKey(r.act.pts);if(k&&TERR[k]){delete TERR[k];terrSave()}}
/* altura del terreno en cada punto de P */
async function terrCalc(P){const S=rideS(P),Q=[];S.forEach((p,i)=>{const l=Q[Q.length-1];if(!l||p.sg!==l.sg||p.d-l.d>=TERR_STEP||i===S.length-1)Q.push({d:p.d,sg:p.sg,lat:p.lat,lng:p.lng})});
  const e=await elevations(Q.map(q=>[q.lat,q.lng]));if(e.some(v=>typeof v!=='number'||!isFinite(v)))throw new Error('terreno incompleto');
  Q.forEach((q,i)=>q.e=e[i]);smoothE(Q,TERR_HW);
  const T=new Float32Array(P.length);let j=0;S.forEach((p,i)=>{while(j<Q.length-1&&(Q[j+1].sg<p.sg||(Q[j+1].sg===p.sg&&Q[j+1].d<=p.d)))j++;const a=Q[j],b=Q[j+1];
    T[i]=b&&b.sg===a.sg&&b.d>a.d?a.e+(b.e-a.e)*Math.min(1,Math.max(0,(p.d-a.d)/(b.d-a.d))):a.e});return T}
/* pide la altura del terreno de una salida (una vez) y actualiza lo que esté en pantalla */
function terrFix(r){if(!terrGps(r)||terrOf(r.act.pts))return Promise.resolve(false);const P=r.act.pts,k=terrKey(P);if(terrJob.has(k))return terrJob.get(k);
  const j=terrCalc(P).then(T=>{TERR[k]=T;terrSave();metC.clear();perfDC.clear();alC.clear();dcC.delete(P);tlCbSig='';terrShow(r.id);return true}).catch(e=>{console.warn('altura del terreno',e);return false}).finally(()=>terrJob.delete(k));
  terrJob.set(k,j);return j}
function terrShow(id){const r=load().find(x=>x.id===id);if(!r)return;
  if(!$('#clf').hidden&&clCur&&clCur.rid===id){const o=clCur.cl[clCur.i],cl=clForRide(r),i=cl.findIndex(c=>c.s<o.e&&c.e>o.s);
    if(i>=0)clOpen(id,i,cl);else{clClose();toast('Con la altura real del terreno, este tramo no es una subida')}}
  if(!$('#rv').hidden&&rvId===id&&$('#rvDescIn').hidden&&!$('#rv').classList.contains('full')){const y=$('#rv').scrollTop;viewRide(id);$('#rv').scrollTop=y}
  if(!$('#alw').hidden&&alCur&&alCur.r&&alCur.r.id===id)alOpen(id);
  if(!$('#clh').hidden)clHist();
  renderRides()}
