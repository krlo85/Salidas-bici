/* Sincronizar salidas entre equipos por Google Drive (G1, 2026-12-22): dos equipos simulados con la misma nube (tests/lib/drive-sim.js). */
const sim=require('../lib/drive-sim.js');
const E=(p,fn,a)=>p.evaluate(fn,a),wait=(p,ms)=>p.waitForTimeout(ms);
const ride=(id,x={})=>({id,name:'Salida '+id,date:'2026-12-10',time:'08:00',done:true,km:20,up:100,...x});
const con=async p=>{await E(p,()=>__t.showTab('set'));await p.click('#rowBk summary');await wait(p,200);await p.click('#gdCon');await wait(p,1500)};
const setup=async p=>{p.__d=sim.cloud();sim.dialogs(p);await sim.android(p);await sim.route(p,p.__d)};
/* otro equipo: contexto aparte, misma nube */
const otro=async(p,web)=>{const c=await p.context().browser().newContext({viewport:{width:1200,height:800}}),q=await c.newPage();q.__c=c;sim.dialogs(q);if(web)await sim.web(q);else await sim.android(q);await sim.route(q,p.__d);
  await q.goto(p.url());await q.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await wait(q,500);if(web)await E(q,()=>{__t.GDRIVE_CLIENT_ID='web.prueba';__t.gdRender()});return q};
const set=(p,L)=>E(p,r=>__t.storeNow(r),L),/* espera a que termine la automática, si justo está corriendo */
 sync=p=>E(p,async()=>{while(__t.gd.busy)await new Promise(r=>setTimeout(r,50));await __t.gdBackup(false)}),get=p=>E(p,()=>__t.load().map(r=>r.id+':'+r.name).sort());
const mod=(p,id,x)=>E(p,([id,x])=>__t.storeNow(__t.load().map(r=>r.id===id?{...r,...x}:r)),[id,x]);
const del=(p,id)=>E(p,id=>__t.delRide(id),id);
const two=async(p,L)=>{await set(p,L);await con(p);const q=await otro(p);await con(q);return q};
const nube=p=>p.__d.files.filter(f=>f.name.startsWith('salida~'));
module.exports=[
 {name:'sincronizar: lo del teléfono aparece en la web y lo que se arma en la web llega al teléfono',setup,run:async(p,t)=>{
   await set(p,[ride('a')]);await con(p);const q=await otro(p,true);await con(q);t.eq(await get(q),['a:Salida a'],0,'web recibe');
   t.eq(p.__d.files.filter(f=>f.name.startsWith('respaldo~')).length,1,0,'la web no crea respaldos');
   await E(q,r=>__t.storeNow([...__t.load(),r]),ride('ruta 1~ñ',{done:false,name:'Ruta web'}));await sync(q);await sync(p);t.eq(await get(p),['a:Salida a','ruta 1~ñ:Ruta web'],0,'teléfono recibe');await q.__c.close()}},
 {name:'sincronizar: cambios y borrados confirmados viajan en ambos sentidos; sin cambios no se sube nada',setup,run:async(p,t)=>{
   const q=await two(p,[ride('a'),ride('b'),ride('c')]);await mod(p,'a',{name:'Nuevo'});await sync(p);await sync(q);t.eq((await get(q))[0],'a:Nuevo',0,'cambio');
   await del(q,'b');await sync(q);await sync(p);t.eq(await get(p),['a:Nuevo','c:Salida c'],0,'borrado');
   const n=nube(p).map(f=>f.modifiedTime).join();await sync(p);await sync(q);t.eq(nube(p).map(f=>f.modifiedTime).join(),n,0,'sin cambios');await q.__c.close()}},
 {name:'sincronizar: si se pierden salidas sin borrarlas, vuelven solas y la nube no se toca',setup,run:async(p,t)=>{
   const q=await two(p,[ride('a'),ride('b')]);await set(p,[]);await sync(p);t.eq((await get(p)).length,2,0,'volvieron');await sync(q);t.eq((await get(q)).length,2,0,'el otro equipo intacto');await q.__c.close()}},
 {name:'sincronizar: cambio en ambos equipos no pierde ninguna versión',setup,run:async(p,t)=>{
   const q=await two(p,[ride('a')]);await mod(p,'a',{name:'Tel'});await mod(q,'a',{name:'Otro'});await sync(p);await sync(q);await sync(p);
   t.eq([await get(p),await get(q)],[['a:Otro'],['a:Otro']],0,'los dos quedan iguales');t.eq(await E(q,async()=>{const k=await __t.IDB.keys('conflict:a:');return (await __t.IDB.get(k[0])).ride.name}),'Tel',0,'la otra quedó guardada');await q.__c.close()}},
 {name:'sincronizar: borrada en un equipo y cambiada en el otro → se conserva; restaurar una borrada la revive',setup,run:async(p,t)=>{
   const q=await two(p,[ride('a'),ride('b')]);await del(p,'a');await mod(q,'a',{name:'Editada'});await sync(q);await sync(p);t.eq((await get(p))[0],'a:Editada',0,'gana la edición');
   await del(p,'b');await sync(p);await sync(q);t.eq((await get(q)).length,1,0,'b borrada');await E(p,r=>__t.storeNow([...__t.load(),r]),ride('b'));await sync(p);await sync(q);t.eq((await get(q)).length,2,0,'b revive');await q.__c.close()}},
 {name:'sincronizar: muchos borrados de golpe quedan en espera hasta confirmarlos',setup,run:async(p,t)=>{
   const L=[...'abcdefgh'].map(x=>ride(x)),q=await two(p,L);/* que ya haya pasado la revisión automática de los 6 s: si cae entre dos borrados, llegan por partes y no hay freno */await wait(p,6500);
   /* ni la del otro equipo, que podía leer la nube a mitad de la subida de los borrados */await E(q,async()=>{while(__t.gd.busy)await new Promise(r=>setTimeout(r,50));clearTimeout(__t.gd.timer)});for(const x of 'abcdef')await del(p,x);await sync(p);await sync(q);t.eq((await get(q)).length,8,0,'en espera');
   await E(q,()=>__t.gdBackup(true));t.eq((await get(q)).length,2,0,'con confirmación sí');await q.__c.close()}},
 {name:'sincronizar: los borrados que llegan por partes también se frenan, y los pocos pasan sin preguntar',setup,run:async(p,t)=>{
   const q=await two(p,[...'abcdefgh'].map(x=>ride(x)));const n=async()=>(await get(q)).length,baja=async s=>{for(const x of s)await del(p,x);await sync(p);await sync(q);return n()};
   t.eq(await baja('abcd'),4,0,'4 de 8: pasan');t.eq(await baja('ef'),4,0,'con 2 más ya son 6: en espera');await sync(q);t.eq(await n(),4,0,'siguen en espera');
   await E(q,()=>__t.gdBackup(true));t.eq(await n(),2,0,'con confirmación sí');t.eq(await baja('g'),1,0,'después de confirmar, la cuenta parte de cero');await q.__c.close()}},
 {name:'sincronizar: los borrados de hace más de 24 horas no cuentan para el freno',setup,run:async(p,t)=>{
   const q=await two(p,[...'abcdefgh'].map(x=>ride(x)));for(const x of 'abcd')await del(p,x);await sync(p);await sync(q);
   await E(q,()=>{const k=Object.keys(localStorage).find(k=>k.endsWith('-llegaron')),a=JSON.parse(localStorage[k]);a.forEach(x=>x[1]-=25*36e5);localStorage[k]=JSON.stringify(a)});
   for(const x of 'ef')await del(p,x);await sync(p);await sync(q);t.eq((await get(q)).length,2,0,'pasan');await q.__c.close()}},
 {name:'sincronizar: una salida borrada justo cuando empieza la sincronización no vuelve a aparecer',setup,run:async(p,t)=>{
   await set(p,[ride('a'),ride('b')]);await con(p);await sync(p);
   const hit=await E(p,async()=>{while(__t.gd.busy)await new Promise(r=>setTimeout(r,50));const g=__t.IDB.get;let hit=0;
     __t.IDB.get=async function(k){const v=await g.call(this,k);if(k==='sync:base'&&!hit){hit=1;await __t.delRide('a')}return v};try{await __t.gdBackup(false)}finally{__t.IDB.get=g}return hit});
   t.eq(hit,1,0,'se borró a la mitad');await sync(p);t.eq(await get(p),['b:Salida b'],0,'sigue borrada');t.eq(nube(p).filter(f=>f.name.endsWith('~1.json')).length,1,0,'borrado enviado')}},
 {name:'sincronizar: corte de red a la mitad no pierde nada y se completa después',setup,run:async(p,t)=>{
   await set(p,[ride('a')]);await con(p);await set(p,[...'abcdefg'].map(x=>ride(x)));p.__d.failAfter=5;await sync(p);t.ok(nube(p).length<7,'quedó a medias: '+nube(p).length);p.__d.failAfter=null;await sync(p);
   t.eq([nube(p).length,(await get(p)).length],[7,7],0,'completo y sin duplicados')}},
 {name:'sincronizar: si una subida falla, espera las que van en camino y no empieza más',run:async(p,t)=>{
   t.eq(await E(p,async()=>{const ini=[],fin=[];let m='';try{await __t.syPool([1,2,3,4,5,6],async x=>{ini.push(x);await new Promise(r=>setTimeout(r,x===1?20:120));if(x===1)throw new Error('corte');fin.push(x)})}catch(e){m=e.message}return [m,ini.length,fin.length]}),['corte',4,3])}},
 {name:'sincronizar: listas de varias páginas y nubes con duplicados',setup,run:async(p,t)=>{
   p.__d.page=2;await set(p,[...'abcde'].map(x=>ride(x)));await con(p);const f=nube(p)[0];sim.add(p.__d,f.name,f.body);await sync(p);t.eq([nube(p).length,(await get(p)).length],[5,5])}},
 {name:'sincronizar: apagado no envía salidas sueltas y la ruta que estás editando no se cambia',setup,run:async(p,t)=>{
   const q=await two(p,[ride('a',{done:false})]);await mod(p,'a',{name:'X'});await sync(p);await E(q,()=>{__t.editId='a'});await sync(q);t.eq((await get(q))[0],'a:Salida a',0,'en edición no cambia');await E(q,()=>{__t.editId=null});await sync(q);t.eq((await get(q))[0],'a:X',0,'después sí');
   await p.click('#gdSync');await wait(p,200);const n=nube(p).length;await set(p,[ride('a'),ride('z')]);await sync(p);t.eq(nube(p).length,n,0,'apagado');await q.__c.close()}},
 {name:'entrar con Google: Inicio lo ofrece, se puede seguir sin cuenta y al entrar desaparece',setup,run:async(p,t)=>{
   await E(p,()=>__t.showTab('home'));t.ok(await p.isVisible('#acGo'),'se ofrece');await p.click('#acGo');await wait(p,1500);t.ok(await E(p,()=>__t.gdOn()),'conectado');t.ok(!await p.isVisible('#acGo'),'ya no se ofrece');
   const q=await otro(p);await E(q,()=>__t.showTab('home'));await q.click('#acNo');t.ok(!await q.isVisible('#acGo'),'sin cuenta');await E(q,()=>__t.renderHome());t.ok(!await q.isVisible('#acGo'),'no insiste');await q.__c.close()}},
];
