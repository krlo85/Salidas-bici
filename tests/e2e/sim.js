/* Simular la navegación de una ruta planificada desde el menú ⋮ de Salidas › Planificadas (y desde el ⋯ de la vista de la ruta).
   No debe grabar nada ni pedir guardar al terminar. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.addInitScript(()=>localStorage.setItem('salidas-bici-tema','claro'));/* sin tocar el ajuste «Botón Simular» (activado de fábrica desde 2026-12-20) */
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.evaluate(async()=>{const tr=[];for(let i=0;i<60;i++)tr.push([-33.43+i*0.0005,-70.65,500+i]);await __t.storeNow([{id:'r1',name:'Yerba loca',date:'',time:'',sport:'ruta',spd:25,done:false,km:3.3,up:60,wps:[{lat:-33.43,lng:-70.65,name:''},{lat:-33.4005,lng:-70.65,name:''}],imported:true,track:tr,seg:[],samples:tr.map((q,i)=>({d:i*55.6,lat:q[0],lng:q[1],e:q[2]}))}])});
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(500);
await p.click('.pr .tlmore[data-menu="r1"]');await p.waitForTimeout(300);
const items=await p.evaluate(()=>[...document.querySelectorAll('.tlpop button')].map(b=>b.textContent.trim()));ok(items.includes('Simular navegación'),'menú ⋮: '+items.join(' · '));
ok(items.indexOf('Simular navegación')<items.indexOf('Borrar ruta'),'va antes de «Borrar ruta»');
await p.screenshot({path:OUT+'sim1.png'});
await p.click('.tlpop button:has-text("Simular navegación")');await p.waitForTimeout(1800);
const s=await p.evaluate(()=>({nav:!!__t.nav,free:__t.nav&&__t.nav.free,sim:!!(__t.nav&&__t.nav.sim),d:__t.nav&&__t.nav.d}));
ok(s.nav&&!s.free,'navegando la ruta');ok(s.sim,'simulación en marcha');ok(s.d>20,'avanza por la ruta: '+Math.round(s.d)+' m');
await p.click('#nMore');await p.waitForTimeout(200);ok(await p.isVisible('#nSim')&&/Parar/.test(await p.textContent('#nSim')),'«Parar simulación» en Más');
await p.screenshot({path:OUT+'sim2.png'});
await p.click('#nSim');await p.waitForTimeout(200);ok(!(await p.evaluate(()=>!!__t.nav.sim)),'se detiene');
await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(400);ok(!(await p.isVisible('#mAct')),'al terminar no pide guardar');ok((await p.evaluate(()=>__t.load().length))===1,'no se creó ninguna salida');
/* desde la vista de la ruta (⋯) */
await p.evaluate(()=>__t.viewRide('r1'));await p.waitForTimeout(600);await p.click('#rvMore');await p.waitForTimeout(200);
await p.click('.tlpop button:has-text("Simular navegación")');await p.waitForTimeout(1500);ok(await p.evaluate(()=>!!(__t.nav&&__t.nav.sim)),'también desde ⋯ de la vista de la ruta');
await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(300);
/* la vista de la ruta ya no tiene «Navegar» (no funcionaba en el teléfono); queda «Simular navegación» en ⋯ */
await p.evaluate(()=>__t.viewRide('r1'));await p.waitForTimeout(600);ok(!(await p.$('#rvNav'))&&!(await p.$('#rvPNav'))&&await p.isVisible('#rvEdit'),'vista de la ruta sin «Navegar», con «Editar ruta»');await p.click('#rvBack');await p.waitForTimeout(300);
/* navegación con ruta: Más → Simular aparece sin activar nada en Ajustes y la navegación avanza sola */
await p.evaluate(()=>{__t.openRide('r1')});await p.waitForTimeout(500);await p.evaluate(()=>__t.startNav(false));await p.waitForTimeout(800);ok(await p.evaluate(()=>!!__t.nav&&!__t.nav.free&&!__t.nav.sim),'navegación con ruta');
await p.click('#nMore');await p.waitForTimeout(200);ok(await p.isVisible('#nSim'),'Navegar → Más muestra «Simular» con el ajuste de fábrica');
await p.click('#nSim');await p.waitForTimeout(1500);const s2=await p.evaluate(()=>({sim:!!__t.nav.sim,d:__t.nav.d}));ok(s2.sim&&s2.d>20,'Navegar → Simular avanza: '+Math.round(s2.d)+' m');
await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(300);
/* navegación libre (sin ruta): no hay nada que simular, el botón no aparece */
await p.evaluate(()=>__t.startNav(true));await p.waitForTimeout(400);await p.click('#nMore');await p.waitForTimeout(200);ok(!(await p.isVisible('#nSim')),'sin ruta no aparece «Simular»');
await p.evaluate(()=>__t.stopNav());
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
