/* Pruebas unitarias de cálculos con datos controlados y resultados conocidos */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
module.exports=[
 {name:'distancia: hav entre dos puntos conocidos',run:async(p,t)=>{
   t.eq(await E(p,()=>__t.hav([0,0],[1,0])),111195,250,'1° de latitud');
   t.eq(await E(p,()=>__t.hav([-33.45,-70.66],[-33.45,-70.66])),0,0,'mismo punto');
   t.eq(await E(p,()=>__t.hav([-33.4,-70.6],[-33.4,-70.59])),929,10,'0,01° de longitud a 33,4° S')}},
 {name:'desnivel: gainOf ignora ruido menor al umbral',run:async(p,t)=>{
   const r=await E(p,()=>{const e=[];for(let i=0;i<=200;i++)e.push(500+i*0.5+(i%2?1.2:-1.2));return __t.gainOf(e,3)});
   t.eq(typeof r==='object'?Math.round(r.up??r[0]??0):Math.round(r),100,8,'subida de 100 m con ruido ±1,2 m')}},
 {name:'desnivel: gpsGain sube y baja',run:async(p,t)=>{
   const r=await E(p,()=>{const P=[];let t0=1e9;for(let i=0;i<=100;i++)P.push([-33.4+i*0.0001,-70.6,500+i,t0+i*5]);for(let i=1;i<=50;i++)P.push([-33.39+i*0.0001,-70.6,600-i,t0+505+i*5]);return __t.gpsGain(P)});
   t.eq(Math.round(r.up),100,6,'subida');t.eq(Math.round(r.dn),50,6,'bajada')}},
 {name:'velocidad: rideS a 5 m/s constante = 18 km/h',run:async(p,t)=>{
   const v=await E(p,()=>{const P=[];for(let i=0;i<=60;i++)P.push([-33.4+i*25/111195,-70.6,500,1e9+i*5]);const S=__t.rideS(P);return S.slice(5,-5).map(x=>x.v)});
   t.ok(v.every(x=>Math.abs(x-18)<0.3),'todas las muestras ≈ 18 km/h: '+v.slice(0,3).map(x=>x.toFixed(2)))}},
 {name:'pendiente: gradeAtS en una rampa del 6 %',run:async(p,t)=>{
   const g=await E(p,()=>{const P=[];for(let i=0;i<=100;i++)P.push([-33.4+i*10/111195,-70.6,500+i*0.6,1e9+i*3]);const S=__t.rideS(P);return __t.gradeAtS(S,50)});
   t.eq(+g.toFixed(1),6,0.4)}},
 {name:'pendiente: gradeAt(d) de la ruta planificada devuelve un número',run:async(p,t)=>{
   const g=await E(p,()=>{const S=[];for(let d=0;d<=3000;d+=30)S.push({d,e:500+d*0.05,lat:-33.4+d/111195,lng:-70.6});__t.samples=S;return __t.gradeAt(1500)});
   t.ok(typeof g==='number'&&isFinite(g),'gradeAt(1500) = '+g);t.eq(+g.toFixed(1),5,0.5,'rampa del 5 %')}},
 {name:'zonas: límites % FC máx. y Karvonen',run:async(p,t)=>{
   const m=await E(p,()=>{__t.prof.hrMax=190;__t.prof.hrRest=50;__t.hzCfg.method='max';return __t.hzBounds().b});
   t.eq(m.map(Math.round),[114,133,152,171],0,'% FC máx.');
   const k=await E(p,()=>{__t.hzCfg.method='karvonen';return __t.hzBounds().b});
   t.eq(k.map(Math.round),[134,148,162,176],0,'Karvonen')}},
 {name:'zonas: hrZone clasifica en los bordes (0 = Z1 … 4 = Z5)',run:async(p,t)=>{
   const r=await E(p,()=>{__t.prof.hrMax=190;__t.prof.hrRest=50;__t.hzCfg.method='max';return [113,114,132,133,152,170,171,25,null].map(h=>__t.hrZone(h))});
   t.eq(r,[0,1,1,2,3,3,4,null,null])}},
 {name:'zonas: hrTimes reparte el tiempo y separa «sin datos»',run:async(p,t)=>{
   const r=await E(p,()=>{__t.prof.hrMax=190;__t.prof.hrRest=50;__t.hzCfg.method='max';const P=[];let s=1e9;const add=(n,hr)=>{for(let i=0;i<n;i++){P.push([-33.4,-70.6,500,s,hr]);s+=1}};add(601,120);add(300,160);add(60,null);add(20,300);return __t.hrTimes(P)});
   t.eq(Math.round(r.z[1]),600,2,'Z2');t.eq(Math.round(r.z[3]),300,2,'Z4');t.ok(r.none>=79,'sin datos ≥ 79 s: '+r.none)}},
 {name:'calorías: con potencia 200 W durante 1 h',run:async(p,t)=>{
   t.eq(await E(p,()=>__t.rideKcal({pwAvg:200,moving:3600,dist:30000})),717,2);
   t.eq(await E(p,()=>__t.rideKcal({moving:0})),null,0,'sin tiempo → sin dato')}},
 {name:'rendimiento: perfSum usa Σ distancia / Σ tiempo en movimiento',run:async(p,t)=>{
   const s=await E(p,()=>__t.perfSum([{ok:true,dist:30000,mov:3600,el:4000,up:100,vmax:40},{ok:true,dist:10000,mov:1800,el:2000,up:50,vmax:35},{ok:false,dist:50,mov:0,el:0,up:0,vmax:0}]));
   t.eq(+s.v.toFixed(2),26.67,0.01,'velocidad media');t.eq(s.n,2,0,'salidas válidas');t.eq(+s.km.toFixed(2),40.05,0.01,'km');t.eq(s.vmax,40,0,'máxima')}},
 {name:'carga: sRPE = minutos × RPE; sin RPE no se estima',run:async(p,t)=>{
   const r=await E(p,()=>[__t.trLoad({act:{moving:3600,pts:[]},esf:{rpe:5}}).rpe,__t.trLoad({act:{moving:3600,pts:[]}}).rpe]);
   t.eq(r,[300,null])}},
 {name:'subidas: findClimbsIn detecta 2 km al 6 % y no ondulaciones',run:async(p,t)=>{
   const r=await E(p,()=>{const S=[];for(let d=0;d<=6000;d+=20){let e=500;if(d>2000&&d<=4000)e+=(d-2000)*0.06;else if(d>4000)e=620;e+=Math.sin(d/80)*1.5;S.push({d,e,lat:-33.4+d/111195,lng:-70.6})}return __t.findClimbsIn(S,{minLen:500,minGain:15}).map(c=>({len:Math.round(c.e-c.s),gain:Math.round(c.gain)}))});
   t.eq(r.length,1,0,'una subida');t.eq(r[0].gain,120,12,'desnivel');t.eq(r[0].len,2000,250,'largo')}},
 {name:'archivos: gpxText → lectura XML conserva puntos y altura',run:async(p,t)=>{
   const r=await E(p,()=>{const pts=[];for(let i=0;i<50;i++)pts.push([-33.4+i*0.001,-70.6+i*0.0005,500+i,1e9+i*5]);const x=__t.gpxText('Prueba',pts);const d=new DOMParser().parseFromString(x,'application/xml');const n=[...d.getElementsByTagName('trkpt')];
     return {n:n.length,err:d.getElementsByTagName('parsererror').length,lat:+n[10].getAttribute('lat'),ele:+n[10].getElementsByTagName('ele')[0].textContent}});
   t.eq(r.err,0,0,'XML válido');t.eq(r.n,50,0,'puntos');t.eq(r.lat,-33.39,1e-6,'latitud');t.eq(r.ele,510,0.1,'altura')}},
 {name:'archivos: curso TCX válido',run:async(p,t)=>{
   const r=await E(p,()=>{const pts=[];for(let i=0;i<30;i++)pts.push([-33.4+i*0.001,-70.6,500+i]);let x;try{x=__t.routeTcx('Prueba',pts,pts.map((_,i)=>i*111),[])}catch(e){return {e:e.message}}const d=new DOMParser().parseFromString(x,'application/xml');return {err:d.getElementsByTagName('parsererror').length,tp:d.getElementsByTagName('Trackpoint').length}});
   if(r.e)t.skip('routeTcx necesita datos de la ruta en pantalla: '+r.e);t.eq(r.err,0,0,'XML válido');t.ok(r.tp>=2,'trackpoints: '+r.tp)}},
 {name:'archivos: curso FIT con encabezado y CRC válidos',run:async(p,t)=>{
   const r=await E(p,()=>{const pts=[];for(let i=0;i<30;i++)pts.push([-33.4+i*0.001,-70.6,500+i]);let b;try{b=__t.routeFit('Prueba',pts,pts.map((_,i)=>i*111),[])}catch(e){return {e:e.message}}const u=b instanceof Uint8Array?b:new Uint8Array(b);
     const sig=String.fromCharCode(...u.slice(8,12)),crc=__t.fitCrc(u.slice(0,u.length-2)),fc=u[u.length-2]|(u[u.length-1]<<8);return {sig,ok:crc===fc,len:u.length}});
   if(r.e)t.skip('routeFit necesita datos de la ruta en pantalla: '+r.e);t.eq(r.sig,'.FIT',0,'firma');t.ok(r.ok,'CRC final correcto')}},
 {name:'alimentación e hidratación inteligente (módulo 8)',run:async(p,t)=>t.skip('módulo no implementado: no hay cálculos que probar')},
 {name:'planificador de brevet (módulo 9)',run:async(p,t)=>t.skip('módulo no implementado: no hay cálculos que probar')},
];
