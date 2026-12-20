/* Mapas (pedido del usuario 2026-12-20: «En rutas ya hechas veo el mismo mapa»): miniaturas y tarjetas con el mapa nuevo (CARTO Voyager)
   y sin mapa oscuro invertido; quien tenía guardado «Calles» (OSM) pasa una vez al mapa «Mapa». Fallan con el código anterior. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
const conCalles=async p=>{await p.addInitScript(()=>{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('salidas-bici-capa','Calles')}})};
module.exports=[
 {name:'mapas: «Calles» guardado pasa una vez a «Mapa»; si luego eliges «Calles», se respeta',setup:conCalles,run:async(p,t)=>{
   t.eq(await E(p,()=>__t.baseName),'Mapa',0,'al abrir: mapa nuevo');
   await E(p,()=>__t.setBase('Calles'));await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));
   t.eq(await E(p,()=>__t.baseName),'Calles',0,'elección posterior respetada')}},
 {name:'mapas: miniaturas de salidas hechas piden el mapa nuevo y no lo invierten en tema oscuro',setup:async p=>{
   await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','oscuro')});await p.route(/basemaps\.cartocdn\.com|tile\.openstreetmap\.org/,r=>r.abort())},
  run:async(p,t)=>{
   const r=await E(p,async()=>{const pts=[];for(let i=0;i<50;i++)pts.push([-33.43+i*0.001,-70.6+i*0.001,500]);
     const fl=[];const orig=CanvasRenderingContext2D.prototype.drawImage;const d0=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'filter');
     Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',{configurable:true,get(){return d0.get.call(this)},set(v){fl.push(v);d0.set.call(this,v)}});
     try{await __t.miniMap(pts,320,170,0,false,false)}finally{Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',d0)}return fl});
   t.ok(!r.some(f=>/invert/.test(f)),'sin filtro invertido: '+r.join(' | '));}},
 {name:'mapas: cardTile usa CARTO Voyager primero',run:async(p,t)=>{
   const r=await E(p,async()=>{const seen=[];const D=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
     Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,get(){return D.get.call(this)},set(v){if(v)seen.push(v);D.set.call(this,v)}});
     try{await Promise.race([__t.cardTile(13,2400,4900),new Promise(r=>setTimeout(r,1500))])}finally{Object.defineProperty(HTMLImageElement.prototype,'src',D)}return seen});
   t.ok(/basemaps\.cartocdn\.com\/rastertiles\/voyager\/13\/2400\/4900\.png/.test(r[0]||''),'primera tesela: '+r[0])}},
];
