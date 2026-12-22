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
 {name:'mapas: «Mapa sin señal» guardado con Mapbox se ve sin red en un teléfono (pantalla @2x)',setup:async p=>{
   await p.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{get:()=>3}));
   await p.route(/tile\.openstreetmap\.org/,r=>r.abort());
   await p.route(/api\.mapbox\.com/,r=>p.__sinRed?r.abort('internetdisconnected'):r.fulfill({body:TILE,contentType:'image/png',headers:{'access-control-allow-origin':'*'}}))},run:async(p,t)=>{
   await E(p,async()=>{__t.showTab('plan');const T=[];for(let i=0;i<=40;i++)T.push([-33.40-i*0.0005,-70.6,500]);__t.track=T;await __t.offlineSave()});
   const ks=await E(p,async()=>(await (await caches.open('bicicleteam-teselas')).keys()).map(r=>r.url));
   t.ok(ks.length>0&&!ks.some(u=>/access_token|@2x/.test(u)),'guardadas '+ks.length+' sin clave ni @2x: '+(ks[0]||''));
   p.__sinRed=true;
   const r=await E(p,async()=>{const l=__t.layers['Mapa'];l._ok=0;l._bad=0;const load=z=>{const n=2**(z-1),r=Math.PI/180,lat=-33.41,c={z,x:Math.floor((-70.6+180)/360*n),y:Math.floor((1-Math.log(Math.tan(lat*r)+1/Math.cos(lat*r))/Math.PI)/2*n)};
       return new Promise(ok=>{const i=l.createTile(c,()=>{});i.addEventListener('load',()=>ok(i.src.slice(0,5)));i.addEventListener('error',()=>ok('error'))})};
     const z0=l._tileZoom;const out={};for(const z of [12,14,16]){l._tileZoom=z;out[z]=await load(z)}
     /* fuera de lo guardado y sin red: no debe pasar a OpenStreetMap */
     l._ok=0;l._bad=0;l._tileZoom=16;for(let k=0;k<4;k++)await new Promise(ok=>{const i=l.createTile({z:16,x:100+k,y:100},()=>{});i.addEventListener('error',ok);i.addEventListener('load',ok)});
     await new Promise(r=>setTimeout(r,1500));l._tileZoom=z0;return {out,url:l._url}});
   t.eq(r.out,{12:'blob:',14:'blob:',16:'blob:'},0,'teselas desde lo guardado');t.ok(/api\.mapbox\.com/.test(r.url),'sin red sigue en Mapbox: '+r.url.slice(0,50))}},
 {name:'mapas: miniaturas y tarjetas piden Mapbox y, si falla, OpenStreetMap',setup:async p=>{await p.route(/api\.mapbox\.com|tile\.openstreetmap\.org/,r=>r.abort())},run:async(p,t)=>{
   const r=await E(p,async()=>{const seen=[];const D=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
     Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,get(){return D.get.call(this)},set(v){if(v)seen.push(v);D.set.call(this,v)}});
     try{await Promise.race([__t.cardTile(13,2400,4900),new Promise(r=>setTimeout(r,3000))])}finally{Object.defineProperty(HTMLImageElement.prototype,'src',D)}return seen});
   t.ok(/api\.mapbox\.com\/styles\/v1\/mapbox\/outdoors-v12\/tiles\/256\/13\/2400\/4900/.test(r[0]||'')&&/tile\.openstreetmap\.org\/13\/2400\/4900\.png/.test(r[1]||''),'teselas: '+r.map(u=>u.slice(0,50)).join(' | '))}},
];
