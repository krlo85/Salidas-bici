/* Mapas OpenFreeMap: el servidor real se reemplaza por un estilo de prueba (sin red); no prueba el aspecto real del mapa */
const STYLE=c=>JSON.stringify({version:8,sources:{},layers:[{id:'fondo',type:'background',paint:{'background-color':c}}]});
const ofm=color=>async page=>{await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:STYLE(color)}))};
const caida=async page=>{await page.route('https://tiles.openfreemap.org/**',r=>r.abort())};
const seed=p=>p.evaluate(async()=>{const pts=[];for(let i=0;i<60;i++)pts.push([-33.4+i*0.0008,-70.6+i*0.0004,500+i,1.75e9+i*10]);await __t.storeNow([{id:'m1',name:'Con mapa',date:'2026-12-10',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:5,up:60,act:{pts,dist:5000,moving:600,elapsed:700,up:60,max:40,start:1.75e12}}])});
module.exports=[
 {name:'«Calles» usa el mapa vectorial OpenFreeMap cuando responde',setup:ofm('#123456'),run:async(p,t)=>{
   await p.evaluate(()=>{localStorage.setItem('salidas-bici-capa','Calles')});await p.reload();await p.waitForFunction(()=>window.__t&&__t.showTab,null,{timeout:15000});await p.evaluate(()=>__t.showTab('plan'));await p.waitForFunction(()=>__t.mainBase&&__t.mainBase._gl&&__t.mainBase._gl.getMaplibreMap().isStyleLoaded(),null,{timeout:15000});
   const r=await p.evaluate(()=>({gl:!!__t.mainBase._gl,fb:!!__t.mainBase._fb,attr:document.querySelector('.leaflet-control-attribution').textContent}));
   t.ok(r.gl&&!r.fb,'capa vectorial activa');t.ok(/OpenFreeMap/.test(r.attr),'atribución: '+r.attr)}},
 {name:'en Inicio (mapa oculto) no se crea el mapa vectorial',setup:ofm('#111111'),run:async(p,t)=>{await p.waitForTimeout(1500);t.ok(await p.evaluate(()=>document.body.dataset.tab==='home'&&!__t.mainBase._gl),'sin capa vectorial mientras el mapa no se ve')}},
 {name:'si OpenFreeMap no responde, vuelve al mapa de siempre',setup:caida,run:async(p,t)=>{
   await p.evaluate(()=>{localStorage.setItem('salidas-bici-capa','Calles')});await p.reload();await p.waitForFunction(()=>window.__t&&__t.showTab,null,{timeout:15000});await p.evaluate(()=>__t.showTab('plan'));await p.waitForFunction(()=>__t.mainBase&&__t.mainBase._fb,null,{timeout:15000});
   t.ok(await p.evaluate(()=>!!__t.mainBase._fb&&!__t.mainBase._gl),'mapa de respaldo activo')}},
 {name:'sin señal usa el mapa de imágenes y al volver la señal, el vectorial',setup:ofm('#223344'),run:async(p,t)=>{
   await p.evaluate(()=>__t.showTab('plan'));await p.waitForFunction(()=>__t.mainBase&&(__t.mainBase._gl||__t.mainBase._fb),null,{timeout:15000});
   await p.context().setOffline(true);await p.evaluate(()=>dispatchEvent(new Event('offline')));await p.waitForTimeout(300);t.ok(await p.evaluate(()=>!!__t.mainBase._fb),'sin señal → respaldo');
   await p.context().setOffline(false);await p.evaluate(()=>dispatchEvent(new Event('online')));await p.waitForFunction(()=>__t.mainBase._gl,null,{timeout:15000});t.ok(true,'con señal → vectorial')}},
 {name:'miniaturas con el mapa vectorial (fondo del estilo)',setup:ofm('#336699'),run:async(p,t)=>{await seed(p);
   const px=await p.evaluate(async()=>{const u=await __t.miniMap(__t.load()[0].act.pts,96,96,0,false,true);const im=new Image();im.src=u;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);return [...x.getImageData(4,4,1,1).data].slice(0,3)});
   t.eq(px[0],0x33,8,'rojo');t.eq(px[1],0x66,8,'verde');t.eq(px[2],0x99,8,'azul')}},
 {name:'otros mapas (vista de salida y comparador) usan la misma capa',setup:ofm('#445566'),run:async(p,t)=>{await seed(p);await p.evaluate(()=>__t.viewRide('m1'));await p.waitForTimeout(1500);
   t.ok(await p.evaluate(()=>!!document.querySelector('#rv .maplibregl-canvas, #rv canvas')),'la vista de la salida dibuja el mapa vectorial')}},
 ...[['vectorial',ofm('#556677')],['OpenFreeMap caído',caida]].flatMap(([n,setup])=>['Editar ruta','Compartir'].map(act=>({name:`Planificadas: «${act}» con mapa ${n}`,setup,run:async(p,t)=>{
   await p.evaluate(async()=>{const tr=[];for(let i=0;i<40;i++)tr.push([-33.4+i*0.001,-70.6+i*0.0005,500+i]);await __t.storeNow([{id:'r1',name:'Mi ruta',date:'',time:'',sport:'ruta',done:false,km:4,up:40,wps:[{lat:-33.4,lng:-70.6,name:''},{lat:-33.361,lng:-70.58,name:''}],track:tr,seg:[],samples:[]}]);__t.renderRides();__t.showTab('mine');document.querySelector('#segP').click()});await p.waitForTimeout(700);
   await p.click('.tlmore[data-menu="r1"]');await p.waitForTimeout(200);await p.click(`.tlpop button:has-text("${act}")`);await p.waitForTimeout(2000);
   const r=await p.evaluate(()=>({tab:document.body.dataset.tab,ed:document.body.classList.contains('editing'),sh:!document.querySelector('#mShare').hidden,z:__t.map.getZoom()}));
   t.eq(r.tab,'plan',0,'abre Planificar');t.ok(r.ed,'queda en edición');t.ok(isFinite(r.z),'vista del mapa válida');if(act==='Compartir')t.ok(r.sh,'abre Compartir')}}))),
 {name:'importar GPX con mapa vectorial',setup:ofm('#667788'),run:async(p,t)=>{let x='<?xml version="1.0"?><gpx version="1.1"><trk><name>GPX</name><trkseg>';for(let i=0;i<40;i++)x+=`<trkpt lat="${-33.4+i*0.001}" lon="-70.6"><ele>${500+i}</ele></trkpt>`;x+='</trkseg></trk></gpx>';
   await p.evaluate(()=>__t.showTab('mine'));await p.waitForTimeout(300);await p.evaluate(()=>__t.showTab('plan'));await (await p.$('#file')).setInputFiles({name:'r.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(x)});await p.waitForTimeout(1500);
   t.eq(await p.evaluate(()=>__t.track.length),40,0,'puntos');t.ok(await p.evaluate(()=>isFinite(__t.map.getZoom())),'vista válida')}},
];
