/* BiciCleteam · protección de la grabación en curso (AUD-01)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   Mientras se graba, los puntos y los contadores de nav.rec se copian a IndexedDB (almacén 'kv', sin cambiar el esquema):
     rec:meta     contadores (distancia, tiempo en movimiento, subida, máximos, pulso…), contexto y n = puntos guardados
     rec:c:<k>    puntos k·500 … k·500+499 (solo se reescribe el bloque abierto: escribir no crece con la salida)
   Bloques y meta van en UNA transacción: o queda todo o nada, y n nunca apunta a puntos que no están (no hay duplicados al recuperar).
   La grabación en curso NUNCA va a 'rides': no puede aparecer como salida terminada. Se borra solo cuando la salida quedó guardada
   (confirmación de IndexedDB) o el usuario la descarta. Al abrir la app, si quedó una, se ofrece continuar, finalizar o descartar. */
const REC_CH=500,REC_META='rec:meta',REC_PRE='rec:c:';
let recP={id:null,saved:0,t:0,busy:null,again:false,fails:0,warned:false},recPend=null,recResume=false;
/* copia sin los puntos (contadores y contexto) */
function recMetaOf(r){const m={};for(const k in r)if(k!=='pts')m[k]=r[k];m.n=r.pts.length;m.v=1;m.savedAt=Date.now();return m}
/* guarda lo nuevo; devuelve true/false (nunca lanza). Si ya hay una escritura en marcha, se repite al terminar */
async function recFlush(r){
  if(!r||!useIDB)return false;if(recP.busy){recP.again=true;return recP.busy}
  recP.busy=(async()=>{let ok=false;
    try{
      if(recP.id!==r.recId){/* grabación nueva: limpia bloques de una anterior ya resuelta */const old=await IDB.keys(REC_PRE);if(old.length)await IDB.setMany([],old);recP.id=r.recId;recP.saved=0}
      const n=r.pts.length,put=[];for(let k=Math.floor(recP.saved/REC_CH);k*REC_CH<n;k++)put.push([REC_PRE+k,r.pts.slice(k*REC_CH,Math.min(n,(k+1)*REC_CH))]);
      put.push([REC_META,recMetaOf(r)]);await IDB.setMany(put);recP.saved=n;recP.t=Date.now();recP.fails=0;ok=true}
    catch(e){recP.fails++;console.warn('proteger grabación',e);
      if(!recP.warned){recP.warned=true;toast('No se puede proteger la grabación en el teléfono ('+storeWhy(e)+'). Sigue grabando; al terminar guárdala o descarga el GPX.')}}
    return ok})();
  const ok=await recP.busy;recP.busy=null;if(recP.again){recP.again=false;return recFlush(r)}return ok}
/* después de cada punto: guarda cada 15 puntos o 10 s */
function recTick(){if(!nav||!nav.rec||nav.sim)return;const r=nav.rec;
  if(!r.recId)r.recId=Date.now().toString(36)+rnd(4);
  r.ctx={free:!!nav.free,plan:!nav.free&&editId||null,name:$('#fName').value.trim(),sport};
  if(r.pts.length-recP.saved>=15||Date.now()-recP.t>=10000||recP.id!==r.recId)recFlush(r)}
const recFlushNow=()=>nav&&nav.rec&&!nav.sim&&nav.rec.recId?recFlush(nav.rec):Promise.resolve(false);
/* la app pasa a segundo plano o se cierra: guarda lo que falte */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')recFlushNow()});
addEventListener('pagehide',()=>{recFlushNow()});
/* borra la grabación protegida (solo tras guardar la salida o descartarla) */
async function recClear(){if(recP.busy)try{await recP.busy}catch(e){}recPend=null;recP.id=null;recP.saved=0;if(!useIDB)return true;
  try{const ks=await IDB.keys(REC_PRE);await IDB.setMany([],[REC_META,...ks]);return true}catch(e){console.warn('limpiar grabación',e);return false}}
/* lee la grabación protegida: puntos 0…n−1 en orden, sin repetidos ni inválidos */
async function recRead(){if(!useIDB)return null;let m;try{m=await IDB.get(REC_META)}catch(e){return null}
  if(!m||typeof m!=='object')return null;const pts=[];
  for(let k=0;k*REC_CH<(m.n||0);k++){let c=null;try{c=await IDB.get(REC_PRE+k)}catch(e){}if(!Array.isArray(c))break;pts.push(...c)}
  const out=[];for(const p of pts.slice(0,m.n||0)){if(!Array.isArray(p)||!isFinite(p[0])||!isFinite(p[1]))continue;const q=out[out.length-1];if(q&&q[3]===p[3]&&q[0]===p[0]&&q[1]===p[1])continue;out.push(p)}
  return {...m,pts:out}}
/* al abrir la app */
/* quien abre un link «Sígueme en vivo» solo mira: no se le ofrece recuperar una grabación propia encima del mapa (2026-12-22);
   se le ofrecerá la próxima vez que abra la app normalmente */
async function recCheck(){if(/^#live=/.test(location.hash)||document.body.classList.contains('viewer'))return;const m=await recRead();if(!m)return;
  /* ya se guardó (se cerró la app justo después): no se ofrece de nuevo ni se duplica */
  if(load().some(x=>x.act&&x.act.recId===m.recId)||!m.pts.length){await recClear();return}
  recPend=m;recShow()}
function recShow(){const m=recPend;if(!m)return;const d=new Date(m.startT||Date.now());
  $('#mRecTxt').textContent=`Iniciada el ${d.getDate()}/${d.getMonth()+1} a las ${pad(d.getHours())}:${pad(d.getMinutes())} · ${nf((m.dist||0)/1000,2)} km · ${fmtDur(m.moving||0)} en movimiento · ${m.pts.length} puntos. La app se cerró antes de terminarla: «Continuar» sigue grabando la misma salida; «Finalizar» la guarda.`;
  $('#mRec').hidden=false}
/* nav.rec a partir de lo guardado: sin unir el tramo hecho con la app cerrada (como al reanudar una pausa) */
function recRebuild(m){const r={...m};delete r.n;delete r.v;delete r.savedAt;r.pts=m.pts;r.lastP=null;r.eRef=null;r.hold=false;r.paused=false;r.lastT=Date.now();r.recovered=true;return r}
$('#recGo').onclick=()=>{const m=recPend;if(!m)return;$('#mRec').hidden=true;
  const plan=m.ctx&&m.ctx.plan&&editId===m.ctx.plan&&track.length>1;recResume=true;try{startNav(!plan)}finally{recResume=false}if(!nav)return;
  const r=recRebuild(m);nav.rec=r;recP.id=r.recId;recP.saved=r.pts.length;recP.t=Date.now();recPend=null;
  if(nav.trail)nav.trail.setLatLngs(r.pts.map(p=>[p[0],p[1]]));updNav();toast('Grabación recuperada: sigues grabando la misma salida')};
$('#recEnd').onclick=()=>{const m=recPend;if(!m)return;$('#mRec').hidden=true;const r=recRebuild(m);r.planId=null;askSaveAct(r)};
$('#recDel').onclick=async()=>{if(!recPend||!confirm('¿Descartar la grabación interrumpida? Se borrarán sus puntos y no se puede deshacer.'))return;$('#mRec').hidden=true;await recClear();toast('Grabación descartada')};
