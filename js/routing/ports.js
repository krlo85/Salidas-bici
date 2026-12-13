/* BiciCleteam · puertos con nombre (OpenStreetMap)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- puertos con nombre (OpenStreetMap) ---------- */
const COLK='salidas-bici-cols',COLC='salidas-bici-cols-cache';
let cols={},colDone={},colMk={};const fetched=[];
/* caminos cuyo nombre es el de una subida («Cuesta Lo Prado», «Subida al Cerro…», «Alto…», «Portezuelo…»): nombran las subidas que los recorren */
const CLN_RE='(^|[ ])(Cuesta|Subida|Portezuelo|Puerto|Alto)( |$)|^Paso |^Camino (a |al )?(Cerro|Alto|Cuesta)',CLRK='salidas-bici-cuestas';
let clRoads={};try{clRoads=JSON.parse(localStorage.getItem(CLRK)||'{}')}catch(e){}
const saveRoads=()=>{try{const k=Object.keys(clRoads);if(k.length>400)k.slice(0,k.length-400).forEach(x=>delete clRoads[x]);localStorage.setItem(CLRK,JSON.stringify(clRoads))}catch(e){}};
try{cols=JSON.parse(localStorage.getItem(COLC)||'{}');colDone=JSON.parse(localStorage.getItem(COLK)||'{}')}catch(e){}
const saveCols=()=>{try{if(Object.keys(cols).length>6000){const k={};Object.keys(colDone).forEach(id=>{if(cols[id])k[id]=cols[id]});cols=k}localStorage.setItem(COLC,JSON.stringify(cols))}catch(e){}};
const saveDone=()=>{try{localStorage.setItem(COLK,JSON.stringify(colDone))}catch(e){}};
async function fetchCols(b){
  if(fetched.some(f=>f.contains(b)))return false;
  const S=b.getSouth().toFixed(4),W=b.getWest().toFixed(4),N=b.getNorth().toFixed(4),E=b.getEast().toFixed(4);
  const bb=`${S},${W},${N},${E}`,q=`[out:json][timeout:25];(node["mountain_pass"="yes"]["name"](${bb});node["natural"="saddle"]["name"](${bb});node["natural"="peak"]["name"](${bb});way["highway"]["name"~"${CLN_RE}",i](${bb}););out geom 600;`;
  const j=await overpass(q);
  (j.elements||[]).forEach(n=>{if(!n.tags||!n.tags.name)return;
    if(n.type==='way'){if(n.geometry&&n.geometry.length>1)clRoads['w'+n.id]={name:n.tags.name,p:n.geometry.map(g=>[+g.lat.toFixed(5),+g.lon.toFixed(5)])};return}
    cols[n.id]={id:n.id,name:n.tags.name,lat:n.lat,lng:n.lon,peak:n.tags.natural==='peak'||undefined,ele:n.tags.ele&&isFinite(parseFloat(n.tags.ele))?Math.round(parseFloat(n.tags.ele)):null}});
  fetched.push(b);saveCols();saveRoads();return true;
}
/* busca los nombres de los puertos de la ruta en OpenStreetMap (antes fetchCols nunca se llamaba) */
let colsKey='';
async function routeCols(){
  if(!climbs.length||samples.length<2)return;const k=tcKey+'|'+climbs.length;if(k===colsKey)return;colsKey=k;
  try{const b=L.latLngBounds(samples.map(p=>[p.lat,p.lng])).pad(.02);if(await fetchCols(b)&&k===colsKey){nameClimbs();renderClimbs();if(nav)updNav()}}
  catch(e){colsKey=''}
}
function nameClimbs(){
  climbs.forEach(c=>c.col=null);if(!climbs.length||samples.length<2)return;
  const bb=L.latLngBounds(samples.map(p=>[p.lat,p.lng])).pad(.02);
  // cada puerto con nombre que la ruta toca (a menos de 150 m) se asigna a la subida cuya cima está cerca de él
  Object.values(cols).forEach(k=>{if(!bb.contains([k.lat,k.lng]))return;
    let best=150,bd=null;for(const p of samples){const h=hav([k.lat,k.lng],[p.lat,p.lng]);if(h<best){best=h;bd=p.d}}if(bd==null)return;
    let cb=null,cdist=1e9;climbs.forEach(c=>{if(bd>=c.e-400&&bd<=Math.max(c.e,c.eRaw||0)+600){const x=Math.abs(bd-c.e);if(x<cdist){cdist=x;cb=c}}});
    if(cb&&(!cb.col||cdist<cb.colD)){cb.col={id:k.id,name:k.name,ele:k.ele};cb.colD=cdist}});
  /* sin portezuelo: camino con nombre de subida que recorre la subida */
  climbs.forEach(c=>{if(c.col||c.si==null||c.pi==null||!samples[c.si]||!samples[c.pi])return;const a=[samples[c.si].lat,samples[c.si].lng],b=[samples[c.pi].lat,samples[c.pi].lng];
    for(const w of Object.values(clRoads))if(roadDist(a,w.p)<=80&&roadDist(b,w.p)<=80){c.col={id:null,name:w.name,ele:null};break}});
}
/* nombres para subidas concretas: UNA consulta con un recuadro chico (~500 m) alrededor de cada subida. Un solo recuadro para toda la
   salida (p. ej. 60 km) hacía que la consulta tardara más que el límite y no llegaba ningún nombre */
const clnSeen=new Set();
async function fetchClimbNames(AB){const box=[];
  for(const [a,b] of AB){const k=a.concat(b).map(v=>v.toFixed(3)).join(',');if(clnSeen.has(k))continue;clnSeen.add(k);
    const S=Math.min(a[0],b[0])-.005,N=Math.max(a[0],b[0])+.005,W=Math.min(a[1],b[1])-.006,E=Math.max(a[1],b[1])+.006;box.push([S,W,N,E].map(v=>v.toFixed(4)).join(','))}
  if(!box.length)return false;
  const q=`[out:json][timeout:25];(${box.map(bb=>`node["mountain_pass"="yes"]["name"](${bb});node["natural"="saddle"]["name"](${bb});node["natural"="peak"]["name"](${bb});way["highway"]["name"~"${CLN_RE}",i](${bb});`).join('')});out geom 400;`;
  let j;try{j=await overpass(q,30000)}catch(e){AB.forEach(([a,b])=>clnSeen.delete(a.concat(b).map(v=>v.toFixed(3)).join(',')));throw e}
  (j.elements||[]).forEach(n=>{if(!n.tags||!n.tags.name)return;
    if(n.type==='way'){if(n.geometry&&n.geometry.length>1)clRoads['w'+n.id]={name:n.tags.name,p:n.geometry.map(g=>[+g.lat.toFixed(5),+g.lon.toFixed(5)])};return}
    cols[n.id]={id:n.id,name:n.tags.name,lat:n.lat,lng:n.lon,peak:n.tags.natural==='peak'||undefined,ele:n.tags.ele&&isFinite(parseFloat(n.tags.ele))?Math.round(parseFloat(n.tags.ele)):null}});
  saveCols();saveRoads();return true}
/* distancia (m) de un punto a un camino (polilínea), aproximación plana */
function roadDist(pt,w){const ky=111195,kx=ky*Math.cos(pt[0]*Math.PI/180);let b=1e9;for(let i=1;i<w.length;i++){const ax=(w[i-1][1]-pt[1])*kx,ay=(w[i-1][0]-pt[0])*ky,bx=(w[i][1]-pt[1])*kx,by=(w[i][0]-pt[0])*ky,dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy;let t=L2?-(ax*dx+ay*dy)/L2:0;t=Math.max(0,Math.min(1,t));const x=ax+t*dx,y=ay+t*dy,d=Math.sqrt(x*x+y*y);if(d<b)b=d}return b}
/* nombre de una subida por su inicio (a) y su cima (b): camino con nombre de subida que pasa por ambos (≤ 80 m), si no el portezuelo,
   collado o cerro con nombre más cercano a la cima (≤ 300 m). Fuente única para Planificar y para las subidas de salidas y rutas guardadas */
function climbNameAt(a,b){if(!a||!b)return null;
  for(const w of Object.values(clRoads))if(roadDist(a,w.p)<=80&&roadDist(b,w.p)<=80)return w.name;
  let best=300,nm=null;for(const k of Object.values(cols)){const h=hav(b,[k.lat,k.lng]);if(h<best){best=h;nm=k.name}}return nm}
const cName=c=>c.col?c.col.name:catOf(c);
const vName=c=>c.col?`${c.col.name}, ${vCat(c)}`:vCat(c);
function drawCols(){}
