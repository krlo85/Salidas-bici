/* BiciCleteam · puertos con nombre (OpenStreetMap)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- puertos con nombre (OpenStreetMap) ---------- */
const COLK='salidas-bici-cols',COLC='salidas-bici-cols-cache';
let cols={},colDone={},colMk={};const fetched=[];
try{cols=JSON.parse(localStorage.getItem(COLC)||'{}');colDone=JSON.parse(localStorage.getItem(COLK)||'{}')}catch(e){}
const saveCols=()=>{try{if(Object.keys(cols).length>6000){const k={};Object.keys(colDone).forEach(id=>{if(cols[id])k[id]=cols[id]});cols=k}localStorage.setItem(COLC,JSON.stringify(cols))}catch(e){}};
const saveDone=()=>{try{localStorage.setItem(COLK,JSON.stringify(colDone))}catch(e){}};
async function fetchCols(b){
  if(fetched.some(f=>f.contains(b)))return false;
  const S=b.getSouth().toFixed(4),W=b.getWest().toFixed(4),N=b.getNorth().toFixed(4),E=b.getEast().toFixed(4);
  const q=`[out:json][timeout:25];(node["mountain_pass"="yes"]["name"](${S},${W},${N},${E});node["natural"="saddle"]["name"](${S},${W},${N},${E}););out body 400;`;
  const j=await overpass(q);
  (j.elements||[]).forEach(n=>{if(n.tags&&n.tags.name)cols[n.id]={id:n.id,name:n.tags.name,lat:n.lat,lng:n.lon,ele:n.tags.ele&&isFinite(parseFloat(n.tags.ele))?Math.round(parseFloat(n.tags.ele)):null}});
  fetched.push(b);saveCols();return true;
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
}
const cName=c=>c.col?c.col.name:catOf(c);
const vName=c=>c.col?`${c.col.name}, ${vCat(c)}`:vCat(c);
function drawCols(){}
