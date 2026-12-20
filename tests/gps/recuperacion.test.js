/* AUD-01 · Protección de la grabación en curso: copia en IndexedDB mientras se graba y recuperación al volver a abrir la app.
   «Cerrar la app» se simula recargando la página en el mismo contexto (IndexedDB se conserva, la memoria se pierde). Reloj controlado. */
const start=async p=>{await p.click('.bnav #bGo');await p.waitForTimeout(400);const go=await p.$('#goFree');if(go&&await go.isVisible()){await go.click();await p.waitForTimeout(300)}
  await p.waitForFunction(()=>__t.nav&&__t.nav.rec,null,{timeout:5000})};
const feed=(p,n,step,o={})=>p.evaluate(([n,step,o])=>{for(let i=0;i<n;i++){window.__off+=1000;window.__lat=(window.__lat??-33.43)+step/111195;__t.onPos(window.__lat,-70.65,o.spd??step,0,false,o.alt??500)}},[n,step,o]);
const meta=p=>p.evaluate(async()=>{const m=await __t.IDB.get('rec:meta');const ks=await __t.IDB.keys('rec:c:');return m?{n:m.n,dist:m.dist,mov:m.moving,id:m.recId,chunks:ks.length}:{n:0,chunks:ks.length}});
/* cierra la app: la recarga pierde la memoria; window.__off/__lat siguen del lado de la prueba */
const reopen=async p=>{const off=await p.evaluate(()=>[window.__off,window.__lat]);await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'),null,{timeout:15000});
  await p.evaluate(([o,l])=>{window.__off=o;window.__lat=l},off);await p.waitForTimeout(900)};
const uniq=pts=>new Set(pts.map(x=>x[3]+','+x[0]+','+x[1])).size;
module.exports=[
 {name:'grabando: los puntos y contadores se copian a IndexedDB sin crear una salida',run:async(p,t)=>{await start(p);await feed(p,61,6);await p.evaluate(()=>__t.recFlushNow());
   const r=await p.evaluate(()=>({n:__t.nav.rec.pts.length,dist:__t.nav.rec.dist,rides:__t.load().length})),m=await meta(p);
   t.eq(m.n,r.n,0,'puntos copiados');t.eq(m.dist,r.dist,0.01,'distancia copiada');t.eq(r.rides,0,0,'la grabación en curso no es una salida guardada');
   await feed(p,1100,6);await p.evaluate(()=>__t.recFlushNow());const m2=await meta(p),n2=await p.evaluate(()=>__t.nav.rec.pts.length);
   t.eq(m2.n,n2,0,'puntos copiados con varios bloques');t.eq(m2.chunks,Math.ceil(n2/500),0,'bloques de 500 puntos')}},
 {name:'cerrar y abrir la app → continuar: mismos puntos, sin duplicar, y se guarda una sola salida',run:async(p,t)=>{await start(p);await feed(p,121,6);await p.evaluate(()=>__t.recFlushNow());
   const a=await p.evaluate(()=>({n:__t.nav.rec.pts.length,dist:__t.nav.rec.dist,mov:__t.nav.rec.moving,start:__t.nav.rec.startT}));
   await reopen(p);t.ok(await p.isVisible('#mRec'),'al abrir avisa de la grabación interrumpida');t.ok(/0,72 km/.test(await p.textContent('#mRecTxt')),'muestra la distancia: '+await p.textContent('#mRecTxt'));
   t.eq(await p.evaluate(()=>__t.load().length),0,0,'no aparece como salida terminada');
   await p.click('#recGo');await p.waitForTimeout(300);
   const b=await p.evaluate(()=>({n:__t.nav.rec.pts.length,dist:__t.nav.rec.dist,mov:__t.nav.rec.moving,start:__t.nav.rec.startT,rec:__t.nav.rec.recovered}));
   t.eq(b.n,a.n,0,'puntos recuperados');t.eq(b.dist,a.dist,0.01,'distancia recuperada');t.eq(b.mov,a.mov,0.01,'tiempo en movimiento recuperado');t.eq(b.start,a.start,0,'misma hora de inicio');t.ok(b.rec,'marcada como recuperada');
   await feed(p,61,6);const c=await p.evaluate(()=>({n:__t.nav.rec.pts.length,dist:__t.nav.rec.dist,u:new Set(__t.nav.rec.pts.map(x=>x[3])).size}));
   t.eq(c.n,a.n+61,0,'sigue sumando puntos');t.eq(c.dist-a.dist,360,6,'distancia nueva (el tramo con la app cerrada no se une)');t.eq(c.u,c.n,0,'sin puntos repetidos');
   await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(300);await p.click('#mSave');await p.waitForTimeout(700);
   const s=await p.evaluate(async()=>{const L=__t.load();return {n:L.length,pts:L[0].act.pts.length,rid:!!L[0].act.recId,recov:L[0].act.recovered,meta:await __t.IDB.get('rec:meta')}});
   t.eq(s.n,1,0,'una salida');t.eq(s.pts,a.n+61,0,'todos los puntos en la salida');t.ok(s.rid&&s.recov,'salida marcada como recuperada');t.ok(!s.meta,'copia temporal borrada tras guardar');
   await reopen(p);t.ok(!(await p.isVisible('#mRec')),'al volver a abrir ya no pregunta');t.eq(await p.evaluate(()=>__t.load().length),1,0,'sigue habiendo una salida')}},
 {name:'cerrar y abrir → finalizar: se guarda con sus puntos y la copia se borra',run:async(p,t)=>{await start(p);await feed(p,81,6);await p.evaluate(()=>__t.recFlushNow());const n=await p.evaluate(()=>__t.nav.rec.pts.length);
   await reopen(p);await p.click('#recEnd');await p.waitForTimeout(300);t.ok(await p.isVisible('#mAct'),'pregunta si guardar');
   t.ok(!!(await meta(p)).n,'la copia sigue hasta confirmar');await p.click('#mSave');await p.waitForTimeout(700);
   const s=await p.evaluate(()=>{const L=__t.load();return {n:L.length,pts:L[0]&&L[0].act.pts.length,done:L[0]&&L[0].done}});t.eq(s,{n:1,pts:n,done:true});t.eq((await meta(p)).n,0,0,'copia borrada')}},
 {name:'guardada pero la copia no se alcanzó a borrar: al abrir no se ofrece ni se duplica',run:async(p,t)=>{await start(p);await feed(p,81,6);await p.evaluate(()=>__t.recFlushNow());
   const keep=await p.evaluate(async()=>({m:await __t.IDB.get('rec:meta'),c:await __t.IDB.get('rec:c:0')}));
   await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(300);await p.click('#mSave');await p.waitForTimeout(700);
   await p.evaluate(async k=>{await __t.IDB.setMany([['rec:meta',k.m],['rec:c:0',k.c]])},keep);/* como si la app se cerrara antes de borrar */
   await reopen(p);t.ok(!(await p.isVisible('#mRec')),'no pregunta por una salida ya guardada');t.eq(await p.evaluate(()=>__t.load().length),1,0,'una sola salida');t.eq((await meta(p)).n,0,0,'copia borrada')}},
 {name:'con una grabación interrumpida pendiente, «Grabar» no la pisa',run:async(p,t)=>{await start(p);await feed(p,41,6);await p.evaluate(()=>__t.recFlushNow());const m0=await meta(p);
   await reopen(p);await p.evaluate(()=>{document.querySelector('#mRec').hidden=true});await p.click('.bnav #bGo');await p.waitForTimeout(400);const go=await p.$('#goFree');if(go&&await go.isVisible()){await go.click();await p.waitForTimeout(300)}
   t.ok(await p.isVisible('#mRec'),'vuelve a preguntar qué hacer con la interrumpida');t.ok(!(await p.evaluate(()=>!!__t.nav)),'no empezó otra grabación');t.eq((await meta(p)).n,m0.n,0,'copia intacta')}},
 {name:'descartar la interrumpida pide confirmación y borra la copia',run:async(p,t)=>{await start(p);await feed(p,41,6);await p.evaluate(()=>__t.recFlushNow());await reopen(p);
   let ans=false;p.on('dialog',d=>ans?d.accept():d.dismiss());await p.click('#recDel');await p.waitForTimeout(200);t.ok(!!(await meta(p)).n,'al cancelar no se borra');
   ans=true;await p.click('#recDel');await p.waitForTimeout(400);t.eq((await meta(p)).n,0,0,'copia borrada');t.ok(!(await p.isVisible('#mRec')),'ventana cerrada');t.eq(await p.evaluate(()=>__t.load().length),0,0,'sin salidas')}},
 {name:'falla de escritura (sin espacio): avisa una vez y la grabación sigue en memoria',run:async(p,t)=>{await start(p);await feed(p,21,6);await p.evaluate(()=>__t.recFlushNow());
   await p.evaluate(()=>{window.__sm=__t.IDB.setMany;__t.IDB.setMany=()=>Promise.reject(new DOMException('lleno','QuotaExceededError'))});
   await feed(p,61,6);await p.evaluate(()=>__t.recFlushNow());const tx=await p.textContent('#toast');
   t.ok(/No se puede proteger la grabación.*espacio/.test(tx),'aviso: '+tx);const r=await p.evaluate(()=>({n:__t.nav.rec.pts.length,d:__t.nav.rec.dist}));t.eq(r.n,82,1,'puntos en memoria');t.eq(r.d,486,8,'distancia sigue');
   await p.evaluate(()=>{__t.IDB.setMany=window.__sm});await feed(p,20,6);await p.evaluate(()=>__t.recFlushNow());t.eq((await meta(p)).n,await p.evaluate(()=>__t.nav.rec.pts.length),0,'al volver el espacio se pone al día')}},
 {name:'recorrido de menos de 200 m: al terminar no se ofrece guardar y la copia se borra (como antes)',run:async(p,t)=>{await start(p);await feed(p,21,6);await p.evaluate(()=>__t.recFlushNow());
   await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(500);t.ok(!(await p.isVisible('#mAct')),'no pregunta');t.eq((await meta(p)).n,0,0,'copia borrada')}},
 {name:'cierre sin aviso (sin forzar el guardado): se recuperan todos los puntos salvo, como máximo, los de los últimos 10 s',run:async(p,t)=>{await start(p);await feed(p,200,6);await p.waitForTimeout(300);
   const n=await p.evaluate(()=>__t.nav.rec.pts.length);await reopen(p);t.ok(await p.isVisible('#mRec'),'ofrece recuperar');await p.click('#recGo');await p.waitForTimeout(200);
   const m=await p.evaluate(()=>__t.nav.rec.pts.length);t.ok(m>=n-15&&m<=n,`recuperados ${m} de ${n}`)}},
];
