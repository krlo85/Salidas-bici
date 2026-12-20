/* Regresión · Rutas: se quitó el generador «Vuelta por distancia o tiempo» (pedido del usuario 2026-12-20: «el planificador
   por km elimínalo, me da rutas con pendientes del 40 %»). El planificador manual sigue entero. Falla con el código anterior. */
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.route(/fontshare|open-meteo|overpass|tile|mapbox|arcgis|opentopo|cyclosm|brouter/,r=>r.abort());
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.click('.bnav button[data-tab="plan"]');await p.waitForTimeout(500);
ok(!(await p.getByText('Vuelta por distancia').count()),'Rutas ya no ofrece «Vuelta por distancia o tiempo»');
ok(!(await p.$('#lgGo')),'no queda el botón «Crear vuelta»');
ok(await p.isVisible('#bLoop')&&await p.isVisible('#bRev')&&await p.isVisible('#bImp'),'siguen «Cerrar circuito», «Invertir» y «Abrir GPX»');
ok(await p.isVisible('#q'),'sigue el buscador de paradas');
for(const e of errs)console.log(e);console.log('ERRORES',JSON.stringify(errs.filter(e=>!e.startsWith('Error: ')).length?errs:[]));if(errs.length)console.log('Error: falló');await b.close()})();
