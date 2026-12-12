/* Mapas OpenFreeMap: el servidor real se reemplaza por un estilo de prueba (sin red); no prueba el aspecto real del mapa */
const STYLE=c=>JSON.stringify({version:8,sources:{},layers:[{id:'fondo',type:'background',paint:{'background-color':c}}]});
const ofm=color=>async page=>{await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:STYLE(color)}))};
const caida=async page=>{await page.route('https://tiles.openfreemap.org/**',r=>r.abort())};
const seed=p=>p.evaluate(async()=>{const pts=[];for(let i=0;i<60;i++)pts.push([-33.4+i*0.0008,-70.6+i*0.0004,500+i,1.75e9+i*10]);await __t.storeNow([{id:'m1',name:'Con mapa',date:'2026-12-10',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:5,up:60,act:{pts,dist:5000,moving:600,elapsed:700,up:60,max:40,start:1.75e12}}])});
module.exports=[
 {name:'«Calles» usa el mapa vectorial OpenFreeMap cuando responde',setup:ofm('#123456'),run:async(p,t)=>{
   await p.evaluate(()=>{localStorage.setItem('salidas-bici-capa','Calles')});await p.reload();await p.waitForFunction(()=>window.__t&&__t.mainBase&&__t.mainBase._gl&&__t.mainBase._gl.getMaplibreMap().isStyleLoaded(),null,{timeout:15000});
   const r=await p.evaluate(()=>({gl:!!__t.mainBase._gl,fb:!!__t.mainBase._fb,attr:document.querySelector('.leaflet-control-attribution').textContent}));
   t.ok(r.gl&&!r.fb,'capa vectorial activa');t.ok(/OpenFreeMap/.test(r.attr),'atribución: '+r.attr)}},
 {name:'si OpenFreeMap no responde, vuelve al mapa de siempre',setup:caida,run:async(p,t)=>{
   await p.evaluate(()=>{localStorage.setItem('salidas-bici-capa','Calles')});await p.reload();await p.waitForFunction(()=>window.__t&&__t.mainBase&&__t.mainBase._fb,null,{timeout:15000});
   t.ok(await p.evaluate(()=>!!__t.mainBase._fb&&!__t.mainBase._gl),'mapa de respaldo activo')}},
 {name:'sin señal usa el mapa de imágenes y al volver la señal, el vectorial',setup:ofm('#223344'),run:async(p,t)=>{
   await p.waitForFunction(()=>__t.mainBase&&(__t.mainBase._gl||__t.mainBase._fb),null,{timeout:15000});
   await p.context().setOffline(true);await p.evaluate(()=>dispatchEvent(new Event('offline')));await p.waitForTimeout(300);t.ok(await p.evaluate(()=>!!__t.mainBase._fb),'sin señal → respaldo');
   await p.context().setOffline(false);await p.evaluate(()=>dispatchEvent(new Event('online')));await p.waitForFunction(()=>__t.mainBase._gl,null,{timeout:15000});t.ok(true,'con señal → vectorial')}},
 {name:'miniaturas con el mapa vectorial (fondo del estilo)',setup:ofm('#336699'),run:async(p,t)=>{await seed(p);
   const px=await p.evaluate(async()=>{const u=await __t.miniMap(__t.load()[0].act.pts,96,96,0,false,true);const im=new Image();im.src=u;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);return [...x.getImageData(4,4,1,1).data].slice(0,3)});
   t.eq(px[0],0x33,8,'rojo');t.eq(px[1],0x66,8,'verde');t.eq(px[2],0x99,8,'azul')}},
 {name:'otros mapas (vista de salida y comparador) usan la misma capa',setup:ofm('#445566'),run:async(p,t)=>{await seed(p);await p.evaluate(()=>__t.viewRide('m1'));await p.waitForTimeout(1500);
   t.ok(await p.evaluate(()=>!!document.querySelector('#rv .maplibregl-canvas, #rv canvas')),'la vista de la salida dibuja el mapa vectorial')}},
];
