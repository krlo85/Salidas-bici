/* Salidas favoritas: se marcan y se quitan desde el menú ⋯ (tarjeta y ficha), salen en «Destacadas», persisten y no cambian los demás datos. */
const seed=p=>p.evaluate(()=>{const mk=(id,name,date,km)=>({id,name,date,time:'09:00',km,up:km*10,sport:'ruta',done:true,track:[[-33.4,-70.6,600],[-33.41,-70.61,610]],act:{dist:km*1000,moving:km*200,up:km*10}});
  return __t.storeNow([mk('a','La más larga','2026-12-01',90),mk('b','Mi preferida','2026-12-10',20),mk('c','Otra corta','2026-12-12',25)])});
const hist=async p=>{await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#segH');await p.waitForTimeout(300)};
const names=p=>p.$$eval('#rides .tlc .t',x=>x.map(e=>e.textContent));
module.exports=[
 {name:'marcar una salida como favorita desde ⋯: queda en Destacadas, con su etiqueta, y sigue tras reabrir la app',run:async(p,t)=>{await seed(p);const antes=await p.evaluate(()=>JSON.stringify(__t.load().find(r=>r.id==='b')));await hist(p);
   await p.selectOption('#tlSp','star');await p.waitForTimeout(150);t.ok(!(await names(p)).includes('Mi preferida'),'sin marcar no está');await p.selectOption('#tlSp','');await p.waitForTimeout(150);
   await p.click('[data-menu="b"]');await p.click('.tlpop button:has-text("Marcar como favorita")');await p.waitForTimeout(400);
   t.ok(/Favorita/.test(await p.textContent('.tlc[data-card="b"] .tlbd')),'etiqueta en la tarjeta');
   await p.selectOption('#tlSp','star');await p.waitForTimeout(150);t.ok((await names(p)).includes('Mi preferida')&&(await names(p)).includes('La más larga'),'favorita y récord en Destacadas');
   await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
   const r=await p.evaluate(()=>{const {fav,...x}=__t.load().find(r=>r.id==='b');return [fav,JSON.stringify(x)]});t.eq(r,[true,antes],0,'persiste y el resto de la salida no cambia')}},
 {name:'quitar la favorita desde la ficha de la salida',run:async(p,t)=>{await seed(p);await p.evaluate(()=>{const L=__t.load();L.find(r=>r.id==='b').fav=true;return __t.storeNow(L)});await hist(p);
   await p.click('.tlc[data-card="b"] .t');await p.waitForTimeout(500);await p.click('#rvMore');await p.click('.tlpop button:has-text("Quitar de favoritas")');await p.waitForTimeout(400);
   t.eq(await p.evaluate(()=>'fav' in __t.load().find(r=>r.id==='b')),false,0,'sin la marca');await p.click('#rvBack');await p.waitForTimeout(200);
   await p.selectOption('#tlSp','star');await p.waitForTimeout(150);t.ok(!(await names(p)).includes('Mi preferida'),'sale de Destacadas')}},
];
