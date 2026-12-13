/* Módulo 14 · importar salidas del ciclocomputador (iGPSPORT BC200 u otro) en FIT o GPX, por Salidas › Cronología › Importar.
   Archivos FIT generados por la prueba (tests/lib/fit-make.js), nunca datos reales. */
const {makeFit,makeFitCompressed}=require('../lib/fit-make.js');
const open=async p=>{await p.click('.bnav [data-tab=mine]');await p.click('#segH');await p.waitForTimeout(300)};
const imp=async(p,files)=>{await p.evaluate(()=>{document.querySelector('#toast').textContent=''});await (await p.$('#actFile')).setInputFiles(files);
  await p.waitForFunction(()=>document.querySelector('#toast').textContent&&!/Importando/.test(document.querySelector('#toast').textContent),null,{timeout:10000});return p.textContent('#toast')};
const F=(name,buf,mime)=>({name,mimeType:mime||'application/octet-stream',buffer:buf});
/* 20 min a 6 m/s (21,6 km/h), pulso 120→150, cadencia 85, potencia 180, MTB, desnivel del equipo 240 m */
const base={start:1796000000,n:1201,step:6,dt:1,hr:i=>120+Math.floor(i/40),cad:85,pw:180,grade:2,sub:8,asc:240};
module.exports=[
 {name:'importar un FIT: crea la salida con distancia, tiempos, pulso, cadencia, potencia, tipo y desnivel del equipo',run:async(p,t)=>{await open(p);
   t.ok(await p.isVisible('#tlImp'),'botón «Importar» visible en Cronología');
   const tx=await imp(p,F('salida.fit',makeFit(base)));t.ok(/Salida importada/.test(tx),'aviso: '+tx);
   const r=await p.evaluate(()=>{const r=__t.load()[0];const a=r.act;return {done:r.done,sport:r.sport,dist:a.dist,mov:a.moving,el:a.elapsed,up:a.up,upSrc:a.upSrc,max:a.max,hr:[a.hrAvg,a.hrMax],cad:a.cadAvg,pw:[a.pwAvg,a.pwMax],n:a.pts.length,start:a.start,p0:a.pts[0],dev:a.dev,src:a.srcId}});
   t.ok(r.done,'salida hecha');t.eq(r.sport,'mtb',0,'tipo desde el FIT (montaña)');t.eq(r.dist,7200,1,'distancia (session)');t.eq(r.mov,1200,0,'tiempo en movimiento');t.eq(r.el,1200,0,'tiempo total');
   t.eq(r.up,240,0,'desnivel medido por el equipo');t.eq(r.upSrc,'equipo');t.eq(r.max,21.6,0.05,'velocidad máxima km/h');t.eq(r.hr,[135,150],1,'pulso medio y máximo');
   t.eq(r.cad,85,0,'cadencia');t.eq(r.pw,[180,180],0,'potencia');t.eq(r.n,1201,0,'puntos');t.eq(r.start,1796000000000,0,'hora de inicio');
   t.eq(r.p0.slice(4),[120,85,180],0,'sensores por punto');t.eq(r.dev,{man:115,prod:200},0,'equipo');t.ok(/^fit:12345:/.test(r.src),'identificador del archivo');
   t.ok(await p.isVisible('#rv'),'abre la salida importada')}},
 {name:'la salida importada entra a Rendimiento, zonas, subidas, carga y comparador',run:async(p,t)=>{await open(p);await imp(p,F('s.fit',makeFit({...base,grade:6,asc:null})));
   const r=await p.evaluate(()=>{const x=__t.load()[0];return {perf:__t.perfActs().acts.length,hz:__t.hrTimes(x.act.pts).tot>0,cl:__t.clForRide(x).length,cmp:!!__t.cmMetrics(x).dist,trimp:__t.trLoad(x).hr>0,upSrc:x.act.upSrc,up:x.act.up}});
   t.eq(r.perf,1,0,'rendimiento');t.ok(r.hz,'zonas de pulso');t.ok(r.cl>=1,'subida detectada');t.ok(r.cmp,'comparador');t.ok(r.trimp,'carga por pulso');t.eq(r.upSrc,'calculado',0,'sin desnivel del equipo se calcula');t.eq(r.up,430,40,'desnivel calculado (7,2 km al 6 %)')}},
 {name:'sin duplicados: el mismo archivo dos veces, y la misma salida grabada con el teléfono',run:async(p,t)=>{await open(p);await imp(p,F('a.fit',makeFit(base)));
   let tx=await imp(p,F('a.fit',makeFit(base)));t.ok(/Ya estaba/.test(tx),'mismo archivo: '+tx);t.eq(await p.evaluate(()=>__t.load().length),1,0,'una salida');
   await p.evaluate(async()=>{await __t.storeNow([{id:'tel',name:'Grabada con el teléfono',date:'2026-11-29',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:20,up:0,act:{start:1796500000000+60000,dist:20150,moving:3000,pts:[[-33.4,-70.6,500,1796500060],[-33.5,-70.6,500,1796503060]],upv:2}}])});
   tx=await imp(p,F('b.fit',makeFit({...base,start:1796500000,n:3334,step:6})));t.ok(/Ya estaba: «Grabada con el teléfono»/.test(tx),'misma salida (inicio ±2 min, distancia ±5 %): '+tx);t.eq(await p.evaluate(()=>__t.load().length),1,0,'no se duplicó')}},
 {name:'varios archivos a la vez: resumen de nuevas, repetidas y con problemas',run:async(p,t)=>{await open(p);
   const bad=makeFit(base);bad[bad.length-5]^=0xff;
   const tx=await imp(p,[F('1.fit',makeFit(base)),F('2.fit',makeFit({...base,start:1796100000})),F('1b.fit',makeFit(base)),F('malo.fit',bad)]);
   t.ok(/2 salidas importadas/.test(tx)&&/Ya estaba|ya estaban/.test(tx)&&/«malo\.fit»: el archivo FIT está dañado/.test(tx),'resumen: '+tx);t.eq(await p.evaluate(()=>__t.load().length),2)}},
 {name:'archivos dañados, cortados, sin GPS, TCX o de otro tipo: error claro y nada guardado',run:async(p,t)=>{await open(p);const ok=makeFit(base);
   const cases=[['cortado.fit',ok.subarray(0,ok.length/2),/incompleto/],['dañado.fit',(()=>{const b=Buffer.from(ok);b[200]^=0xff;return b})(),/dañado/],['rodillo.fit',makeFit({...base,noGps:true}),/no trae recorrido GPS/],
     ['x.tcx',Buffer.from('<?xml version="1.0"?><TrainingCenterDatabase></TrainingCenterDatabase>'),/TCX aún no se importan/],['foto.jpg',Buffer.from([0xff,0xd8,0xff,0xe0,1,2,3,4,5,6,7,8,9]),/no es un archivo FIT ni GPX/]];
   for(const [n,b,re] of cases){const tx=await imp(p,F(n,b));t.ok(re.test(tx),n+': '+tx)}t.eq(await p.evaluate(()=>__t.load().length),0,0,'nada guardado')}},
 {name:'FIT con marcas de tiempo comprimidas, campos de desarrollador y definición big-endian',run:async(p,t)=>{await open(p);
   await imp(p,F('c.fit',makeFitCompressed({n:200})));let r=await p.evaluate(()=>{const a=__t.load()[0].act;return {n:a.pts.length,u:new Set(a.pts.map(x=>x[3])).size,el:a.elapsed,hr:a.hrAvg}});
   t.eq(r,{n:200,u:200,el:199,hr:130},0,'comprimidas');
   await imp(p,F('d.fit',makeFit({...base,start:1796200000,devField:true,bigEndian:true})));r=await p.evaluate(()=>{const a=__t.load().find(x=>x.act.start===1796200000000).act;return {n:a.pts.length,dist:a.dist,hr:a.hrMax}});
   t.eq(r,{n:1201,dist:7200,hr:150},0,'desarrollador + big-endian')}},
 {name:'GPX con horas se importa como salida; GPX sin horas indica usar Planificar',run:async(p,t)=>{await open(p);
   let x='<?xml version="1.0"?><gpx version="1.1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>Vuelta al cerro</name><trkseg>';
   for(let i=0;i<300;i++)x+=`<trkpt lat="${(-33.4+i*6/111195).toFixed(7)}" lon="-70.6"><ele>${500+i*0.1}</ele><time>${new Date((1796300000+i*2)*1000).toISOString()}</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr><gpxtpx:cad>80</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions></trkpt>`;
   x+='</trkseg></trk></gpx>';let tx=await imp(p,F('v.gpx',Buffer.from(x),'application/gpx+xml'));t.ok(/Salida importada: Vuelta al cerro/.test(tx),'aviso: '+tx);
   const r=await p.evaluate(()=>{const a=__t.load()[0].act;return {n:a.pts.length,dist:a.dist,mov:a.moving,hr:a.hrAvg,cad:a.cadAvg}});t.eq(r.n,300);t.eq(r.dist,1794,15,'distancia');t.eq(r.mov,598,0,'tiempo en movimiento');t.eq([r.hr,r.cad],[140,80]);
   let y='<?xml version="1.0"?><gpx version="1.1"><trk><trkseg>';for(let i=0;i<20;i++)y+=`<trkpt lat="${-33.4+i*0.001}" lon="-70.6"></trkpt>`;y+='</trkseg></trk></gpx>';
   tx=await imp(p,F('ruta.gpx',Buffer.from(y)));t.ok(/es una ruta.*Planificar/.test(tx),'aviso: '+tx);t.eq(await p.evaluate(()=>__t.load().length),1)}},
 {name:'actividad que no es de bicicleta: pregunta antes de importar',run:async(p,t)=>{await open(p);let asked=0;p.on('dialog',d=>{asked++;d.dismiss()});
   const tx=await imp(p,F('trote.fit',makeFit({...base,sport:1})));t.eq(asked,1,0,'preguntó');t.eq(await p.evaluate(()=>__t.load().length),0,0,'al cancelar no se importa');t.ok(/No se importó nada/.test(tx),'aviso: '+tx)}},
];
