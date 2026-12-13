/* Nombres de las subidas (OpenStreetMap, simulado: sin red en las pruebas): camino «Cuesta…» que recorre la subida, o cerro/portezuelo cerca
   de la cima; si no hay, «Subida N». Se muestran en la ficha, la lista de la salida y Rendimiento. */
module.exports=[
 {name:'subidas con nombre por camino o por cerro, y sin nombre si no hay nada cerca',run:async(p,t)=>{
   const r=await p.evaluate(async()=>{const pts=[];let lat=-33.4,e=500,ts=1796900000;
     const tramo=(n,g)=>{for(let i=0;i<n;i++){lat+=20/111195;e+=g*20/100;ts+=5;pts.push([+lat.toFixed(6),-70.6,+e.toFixed(1),ts,140,80,null])}};
     tramo(100,0);tramo(150,6);tramo(100,0);tramo(100,-5);tramo(100,0);tramo(120,5);tramo(100,0);tramo(100,-5);tramo(80,0);tramo(100,7);tramo(50,0);
     const ride={id:'n1',name:'Con cuestas',date:'2026-12-01',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:22,up:0,act:{pts,dist:22000,moving:4000,start:ts*1000,up:600,upv:2}};
     await __t.storeNow([ride]);const C=__t.clForRide(ride);if(C.length<3)return {n:C.length};
     const A=C[0],B=C[1];__t.clRoads['w1']={name:'Cuesta La Prueba',p:[[A.a[0]-0.001,A.a[1]],[A.b[0]+0.001,A.b[1]]]};__t.cols['7']={id:7,name:'Cerro Prueba',lat:B.b[0]+0.0015,lng:B.b[1]+0.0015,peak:true};
     return {n:C.length,names:C.map(c=>__t.clTitle(c))}});
   t.ok(r.n>=3,'3 subidas detectadas: '+r.n);t.eq(r.names.slice(0,3),['Cuesta La Prueba','Cerro Prueba','Subida 3']);
   await p.evaluate(()=>__t.viewRide('n1'));await p.waitForTimeout(700);
   t.ok(/^Cuesta La Prueba · /.test(await p.evaluate(()=>document.querySelector('#rvs-cl [data-clrv] b').textContent)),'lista de la salida con el nombre');
   await p.click('[data-clrv="1"]');await p.waitForTimeout(700);t.eq(await p.textContent('#clT'),'Cerro Prueba',0,'título de la ficha');t.ok(/^Subida 2 de /.test(await p.textContent('#clS')),'número de subida debajo')}},
 {name:'al abrir la salida se consulta OpenStreetMap con un recuadro chico por subida y el nombre aparece en la lista',run:async(p,t)=>{
   const AB=await p.evaluate(async()=>{const pts=[];let lat=-33.4,e=500,ts=1797000000;const tramo=(n,g)=>{for(let i=0;i<n;i++){lat+=20/111195;e+=g*20/100;ts+=5;pts.push([+lat.toFixed(6),-70.6,+e.toFixed(1),ts,140,80,null])}};
     tramo(100,0);tramo(150,6);tramo(100,0);tramo(1500,0);tramo(120,5);tramo(80,0);
     const ride={id:'n2',name:'Lejos',date:'2026-12-02',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:41,up:0,act:{pts,dist:41000,moving:7000,start:ts*1000,up:300,upv:2}};
     await __t.storeNow([ride]);return __t.clForRide(ride).map(c=>[c.a,c.b])});
   t.ok(AB.length>=2,'2 subidas separadas por 30 km');const qs=[];
   await p.route(/interpreter/,async r=>{const q=decodeURIComponent(r.request().postData()||'');qs.push(q);const [a,b]=AB[0];
     await r.fulfill({contentType:'application/json',body:JSON.stringify({elements:[{type:'way',id:5,tags:{highway:'secondary',name:'Camino Cuesta La Prueba'},geometry:[{lat:a[0]-0.0005,lon:a[1]},{lat:b[0]+0.0005,lon:b[1]}]}]})})});
   await p.evaluate(()=>__t.viewRide('n2'));await p.waitForFunction(()=>/Camino Cuesta La Prueba/.test(document.querySelector('#rvs-cl [data-clrv] b')?.textContent||''),null,{timeout:8000}).catch(()=>{});
   t.ok(/^Camino Cuesta La Prueba · /.test(await p.evaluate(()=>document.querySelector('#rvs-cl [data-clrv] b').textContent)),'nombre en la lista');
   t.eq(qs.length,1,0,'una sola consulta');const boxes=[...qs[0].matchAll(/way\["highway"\]\["name"~"[^"]*",i\]\(([-\d.,]+)\)/g)].map(m=>m[1].split(',').map(Number));
   t.eq(boxes.length,AB.length,0,'un recuadro por subida');t.ok(boxes.every(b=>b[2]-b[0]<0.05&&b[3]-b[1]<0.05),'recuadros chicos (< ~5 km)')}},
];
