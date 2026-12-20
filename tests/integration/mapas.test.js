/* Mapas (2026-12-20): CARTO exigía clave («API KEY REQUIRED»); el usuario autorizó Mapbox con su clave pública: «Mapa» (Mapbox
   Outdoors) es el predeterminado y, si Mapbox no responde, pasa solo a OpenStreetMap. Miniaturas sin mapa oscuro invertido. */
const E=(page,fn,arg)=>page.evaluate(fn,arg),TILE=require('fs').readFileSync(require('path').join(__dirname,'..','lib','fixtures','tile.png'));
module.exports=[
 {name:'mapas: «Mapa» es Mapbox (clave pública) y no queda nada de CARTO',setup:async p=>{await p.route(/api\.mapbox\.com/,r=>r.fulfill({body:TILE,contentType:'image/png'}))},run:async(p,t)=>{
   t.eq(await E(p,()=>__t.baseName),'Mapa',0,'predeterminado');
   const u=await E(p,()=>__t.layers['Mapa']._url);t.ok(/^https:\/\/api\.mapbox\.com\/styles\/v1\/mapbox\/outdoors-v12\/tiles\/512\//.test(u)&&/access_token=pk\./.test(u),'Mapbox con clave pública: '+u.slice(0,60));
   t.ok(await E(p,()=>!Object.values(__t.layers).some(l=>/cartocdn/.test(l._url))),'ninguna capa usa CARTO')}},
 {name:'mapas: si Mapbox no carga, la capa pasa sola a OpenStreetMap',setup:async p=>{await p.route(/api\.mapbox\.com/,r=>r.fulfill({status:401,body:'no'}));await p.route(/tile\.openstreetmap\.org/,r=>r.abort())},run:async(p,t)=>{
   await E(p,()=>__t.showTab('plan'));await p.waitForFunction(()=>!/mapbox/.test(__t.layers['Mapa']._url),null,{timeout:8000}).catch(()=>{});
   const o=await E(p,()=>({u:__t.layers['Mapa']._url,ts:__t.layers['Mapa'].options.tileSize}));t.ok(/tile\.openstreetmap\.org/.test(o.u)&&o.ts===256,'respaldo OpenStreetMap: '+o.u)}},
 {name:'mapas: miniaturas de salidas hechas no invierten el mapa en tema oscuro',setup:async p=>{
   await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','oscuro')});await p.route(/api\.mapbox\.com|tile\.openstreetmap\.org/,r=>r.abort())},
  run:async(p,t)=>{
   const r=await E(p,async()=>{const pts=[];for(let i=0;i<50;i++)pts.push([-33.43+i*0.001,-70.6+i*0.001,500]);
     const fl=[];const d0=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'filter');
     Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',{configurable:true,get(){return d0.get.call(this)},set(v){fl.push(v);d0.set.call(this,v)}});
     try{await __t.miniMap(pts,320,170,0,false,false)}finally{Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',d0)}return fl});
   t.ok(!r.some(f=>/invert/.test(f)),'sin filtro invertido: '+r.join(' | '));}},
 {name:'mapas: miniaturas y tarjetas piden Mapbox y, si falla, OpenStreetMap',setup:async p=>{await p.route(/api\.mapbox\.com|tile\.openstreetmap\.org/,r=>r.abort())},run:async(p,t)=>{
   const r=await E(p,async()=>{const seen=[];const D=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
     Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,get(){return D.get.call(this)},set(v){if(v)seen.push(v);D.set.call(this,v)}});
     try{await Promise.race([__t.cardTile(13,2400,4900),new Promise(r=>setTimeout(r,3000))])}finally{Object.defineProperty(HTMLImageElement.prototype,'src',D)}return seen});
   t.ok(/api\.mapbox\.com\/styles\/v1\/mapbox\/outdoors-v12\/tiles\/256\/13\/2400\/4900/.test(r[0]||'')&&/tile\.openstreetmap\.org\/13\/2400\/4900\.png/.test(r[1]||''),'teselas: '+r.map(u=>u.slice(0,50)).join(' | '))}},
];
