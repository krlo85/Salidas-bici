/* Mapas (2026-12-20): CARTO («Mapa») exige clave y en el teléfono salía «API KEY REQUIRED»; se quitó y vuelve OpenStreetMap
   («Calles»). Miniaturas y tarjetas sin mapa oscuro invertido. Fallan con el código anterior. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
const conMapa=async p=>{await p.addInitScript(()=>{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('salidas-bici-capa','Mapa')}})};
module.exports=[
 {name:'mapas: sin CARTO; «Mapa» guardado pasa a «Calles» (OpenStreetMap)',setup:conMapa,run:async(p,t)=>{
   t.eq(await E(p,()=>__t.baseName),'Calles',0,'al abrir: OpenStreetMap');
   t.ok(await E(p,()=>!('Mapa' in __t.layers)&&!Object.values(__t.layers).some(l=>/cartocdn/.test(l._url))),'ninguna capa usa CARTO');
   t.ok(await E(p,()=>!localStorage.getItem('salidas-bici-capa')),'preferencia vieja borrada')}},
 {name:'mapas: miniaturas de salidas hechas no invierten el mapa en tema oscuro',setup:async p=>{
   await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','oscuro')});await p.route(/basemaps\.cartocdn\.com|tile\.openstreetmap\.org/,r=>r.abort())},
  run:async(p,t)=>{
   const r=await E(p,async()=>{const pts=[];for(let i=0;i<50;i++)pts.push([-33.43+i*0.001,-70.6+i*0.001,500]);
     const fl=[];const d0=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'filter');
     Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',{configurable:true,get(){return d0.get.call(this)},set(v){fl.push(v);d0.set.call(this,v)}});
     try{await __t.miniMap(pts,320,170,0,false,false)}finally{Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',d0)}return fl});
   t.ok(!r.some(f=>/invert/.test(f)),'sin filtro invertido: '+r.join(' | '));}},
 {name:'mapas: miniaturas y tarjetas piden OpenStreetMap, no CARTO',run:async(p,t)=>{
   const r=await E(p,async()=>{const seen=[];const D=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
     Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,get(){return D.get.call(this)},set(v){if(v)seen.push(v);D.set.call(this,v)}});
     try{await Promise.race([__t.cardTile(13,2400,4900),new Promise(r=>setTimeout(r,1500))])}finally{Object.defineProperty(HTMLImageElement.prototype,'src',D)}return seen});
   t.ok(/tile\.openstreetmap\.org\/13\/2400\/4900\.png/.test(r[0]||'')&&!r.some(u=>/cartocdn/.test(u)),'teselas: '+r.join(' '))}},
];
