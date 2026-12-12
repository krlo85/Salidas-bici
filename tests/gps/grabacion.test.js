/* Grabación GPS con recorridos sintéticos (Date.now controlado). NO valida el GPS real ni el segundo plano en un teléfono. */
const start=async p=>{/* reloj fijo: solo avanza con __off (en CI la página va lenta y el tiempo real se colaba en las cifras) */await p.evaluate(()=>{window.__t0=Date.now()-window.__off;Date.now=()=>window.__t0+window.__off});await p.click('.bnav #bGo');await p.waitForTimeout(400);const go=await p.$('#goCc');if(go&&await go.isVisible()){await go.click();await p.waitForTimeout(300)}
  await p.waitForFunction(()=>__t.nav&&__t.nav.rec,null,{timeout:5000})};
/* avanza el reloj 1 s por punto; paso en metros hacia el norte */
const feed=(p,n,step,o={})=>p.evaluate(([n,step,o])=>{for(let i=0;i<n;i++){window.__off+=1000*(o.dt||1);window.__lat=(window.__lat??-33.43)+step/111195;__t.onPos(o.lat??window.__lat,o.lng??-70.65,o.spd??step/(o.dt||1),0,false,o.alt??500)}},[n,step,o]);
const rec=p=>p.evaluate(()=>{const r=__t.nav.rec;return {dist:r.dist,mov:r.moving,max:r.max,n:r.pts.length,bad:r.pts.filter(x=>!isFinite(x[0])||!isFinite(x[1])||x[0]==null).length}});
module.exports=[
 {name:'inicio, distancia, tiempo en movimiento y velocidad (60 s a 5 m/s)',run:async(p,t)=>{await start(p);await feed(p,61,5);const r=await rec(p);
   t.eq(r.dist,300,10,'distancia');t.eq(r.mov,60,2,'tiempo en movimiento');t.eq(r.max,5,0.01,'velocidad máxima (m/s)');t.eq(await p.evaluate(()=>__t.nav.spd),5,0.01,'velocidad instantánea')}},
 {name:'coordenadas inválidas no se guardan ni cortan la distancia',run:async(p,t)=>{await start(p);await feed(p,21,5);
   await p.evaluate(()=>{window.__off+=1000;__t.onPos(NaN,-70.65,5,0,false,500);window.__off+=1000;__t.onPos(-33.43,undefined,5,0,false,500);window.__off+=1000;__t.onPos(999,-70.65,5,0,false,500)});
   await feed(p,21,5);const r=await rec(p);t.eq(r.bad,0,0,'puntos inválidos guardados');t.eq(r.dist,200,25,'distancia tras puntos inválidos')}},
 {name:'puntos duplicados no suman distancia ni puntos',run:async(p,t)=>{await start(p);await feed(p,11,5);const a=await rec(p);
   await feed(p,10,0,{spd:0});const b=await rec(p);t.eq(b.dist,a.dist,0.01,'distancia');t.eq(b.n,a.n,0,'puntos')}},
 {name:'salto de ubicación (5 km en 1 s) no suma distancia',run:async(p,t)=>{await start(p);await feed(p,11,5);const a=await rec(p);
   await p.evaluate(()=>{window.__off+=1000;window.__lat+=5000/111195;__t.onPos(window.__lat,-70.65,5,0,false,500)});const b=await rec(p);t.eq(b.dist,a.dist,0.01,'distancia')}},
 {name:'pérdida de señal de 60 s: no cuenta como movimiento',run:async(p,t)=>{await start(p);await feed(p,11,5);const a=await rec(p);
   await feed(p,1,300,{dt:60,spd:5});const b=await rec(p);t.eq(b.mov,a.mov,0.01,'tiempo en movimiento durante el corte');t.eq(b.dist-a.dist,300,5,'tramo tras volver la señal')}},
 {name:'pausa y reanudación (ciclocomputador)',run:async(p,t)=>{await start(p);await p.evaluate(()=>__t.ccOpen());await feed(p,11,5);const a=await rec(p);
   await p.click('#ccPause');await feed(p,10,5);const b=await rec(p);await p.click('#ccPause');await feed(p,11,5);const c=await rec(p);
   t.eq(b.dist,a.dist,0.01,'en pausa no suma');t.eq(b.mov,a.mov,0.01,'en pausa no suma tiempo');t.eq(c.dist-b.dist,50,8,'al reanudar no salta')}},
 {name:'terminar → guardar → historial, estadísticas y análisis (integración)',run:async(p,t)=>{await start(p);await feed(p,121,6,{alt:500});const r=await rec(p);
   await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(400);t.ok(await p.isVisible('#mAct'),'pregunta si guardar');await p.click('#mSave');await p.waitForTimeout(700);
   const s=await p.evaluate(()=>{const L=__t.load();const x=L[0];return {n:L.length,dist:x&&x.act.dist,mov:x&&x.act.moving,pts:x&&x.act.pts.length,perf:__t.perfActs().acts.length}});
   t.eq(s.n,1,0,'salidas guardadas');t.eq(s.dist,Math.round(r.dist),1,'distancia guardada');t.eq(s.perf,1,0,'aparece en estadísticas');
   await p.evaluate(()=>{__t.showTab('mine');document.querySelector('#segH').click()});await p.waitForTimeout(400);t.eq(await p.evaluate(()=>document.querySelectorAll('.tlc').length),1,0,'aparece en el historial')}},
 {name:'recuperación de la grabación tras cerrar la app',run:async(p,t)=>t.skip('BiciCleteam no guarda la grabación en curso: si la app se cierra durante una salida, se pierde (pendiente de desarrollo)')},
 {name:'GPS real, segundo plano y pantalla apagada en Android',run:async(p,t)=>t.skip('requiere teléfono real: prueba manual pendiente (docs/RELEASE_CHECKLIST.md)')},
];
