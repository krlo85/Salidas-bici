/* Altura del terreno en salidas grabadas con el GPS del teléfono (js/elevation/terrain.js). Caso real del usuario (2026-12-27): el GPS se corre
   al empezar y fabricaba una subida (22 m en 700 m, 5–6 %) en una calle que sube 1,5 %. Open-Meteo está simulado: metros enteros en celdas de 90 m. */
const H={'access-control-allow-origin':'*'},LAT0=-33.43;
const dem=(rate,off)=>async p=>{await p.route('https://api.open-meteo.com/v1/elevation**',r=>{if(off)return r.abort();const la=new URL(r.request().url()).searchParams.get('latitude').split(',').map(Number);
  r.fulfill({status:200,contentType:'application/json',headers:H,body:JSON.stringify({elevation:la.map(x=>Math.round(550+Math.floor((x-LAT0)*111195/90)*90*rate))})})})};
/* 3 km a 5 m/s; el GPS parte 22 m bajo y converge en 700 m */
const add=(p,act)=>p.evaluate(async act=>{const P=[];for(let i=0;i<=600;i++){const d=i*5;P.push([-33.43+d/111195,-70.66,Math.round((550+d*.015-14*Math.max(0,1-d/700)+(d<300?-8*(1-d/300):0))*10)/10,1766800000+i,null,null,null])}
  const r={id:'g1',name:'Salida 27/12',date:'2026-12-27',time:'12:00',sport:'ruta',done:true,imported:true,track:P.map(x=>x.slice(0,3)),wps:[],seg:[],samples:[],km:3,up:60,act:{dist:3000,moving:600,elapsed:600,up:60,max:18,start:1766800000000,pts:P,upv:2,...act}};
  await __t.storeNow([r]);__t.renderRides();window.__antes=JSON.stringify(__t.load()[0]);return __t.clForRide(r).length},act||{});
const st=p=>p.evaluate(()=>{const r=__t.load()[0],S=__t.rideS(r.act.pts,r.act.dist);return {cl:__t.clForRide(r).length,g:Math.max(...S.map((x,i)=>__t.gradeAtS(S,i)||0)),up:__t.rideMetrics(r).up,src:__t.rideMetrics(r).upSrc,igual:JSON.stringify(r)===window.__antes}});
module.exports=[
 {name:'el corrimiento del GPS ya no fabrica una subida: pendiente ≈ la del terreno, en todas las cifras',setup:dem(.015),run:async(p,t)=>{
   t.eq(await add(p),1,0,'con la altura del GPS sale una subida falsa');const a=await st(p);t.ok(a.g>4,'pendiente falsa del GPS: '+a.g);
   await p.evaluate(()=>__t.clOpen('g1',0));await p.waitForFunction(()=>__t.terrOf(__t.load()[0].act.pts),null,{timeout:5000});
   t.ok(await p.evaluate(()=>document.querySelector('#clf').hidden),'la ficha de la subida falsa se cierra');
   const b=await st(p);t.eq(b.cl,0,0,'sin subidas');t.ok(b.g<2.6,'pendiente máx. '+b.g);t.eq(b.up,45,5,'desnivel del terreno');t.eq(b.src,'terreno');t.ok(b.igual,'la salida guardada no cambia');
   t.eq(await p.evaluate(()=>__t.actOf(__t.load()[0]).up),b.up,0,'el Historial muestra el mismo desnivel');
   await p.waitForTimeout(300);await p.reload();await p.waitForFunction(()=>window.__t&&__t.load().length,null,{timeout:15000});
   t.ok(await p.evaluate(()=>!!__t.terrOf(__t.load()[0].act.pts)),'queda guardada al reabrir la app')}},
 {name:'una subida real del 6 % se mantiene',setup:dem(.06),run:async(p,t)=>{await add(p);await p.evaluate(()=>__t.viewRide('g1'));await p.waitForFunction(()=>__t.terrOf(__t.load()[0].act.pts),null,{timeout:5000});
   const c=await p.evaluate(()=>{const c=__t.clForRide(__t.load()[0])[0];return c&&{avg:c.avg,max:c.max}});t.ok(c,'detecta la subida');t.eq(c.avg,6,.4,'media');t.ok(c.max<7.2,'máx. '+c.max);
   t.eq(await p.evaluate(()=>parseInt(document.querySelector('#rvK').textContent.match(/Desnivel(\d+)/)[1])),180,12,'cabecera de la salida')}},
 {name:'con barómetro o total del equipo no se toca la altura; sin internet queda la del GPS',setup:dem(.015,true),run:async(p,t)=>{
   await add(p,{src:'archivo',upSrc:'equipo'});t.eq(await p.evaluate(()=>__t.terrGps(__t.load()[0])),false);
   await add(p);t.eq(await p.evaluate(()=>__t.terrFix(__t.load()[0])),false,0,'falla sin romper');const a=await st(p);t.eq(a.src,'gps');t.eq(a.cl,1);
   await p.evaluate(()=>__t.clOpen('g1',0));t.ok(/altura del GPS, aproximada/.test(await p.textContent('#clB')),'avisa que es aproximada')}},
];
