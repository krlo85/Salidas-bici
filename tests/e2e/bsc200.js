/* Conectividad de dispositivos (iGPSPORT BSC200) por el camino real (botones visibles), en claro y oscuro, con un BSC200 SIMULADO:
   Ajustes › Conectividad de dispositivos → Conectar → batería y serie → Recorridos en el BSC200 → Enviar recorrido (elegir ruta)
   → Transferencia completada · Planificar › Compartir › «Enviar directo al BSC200» · Modo brevet › Inicio › «Enviar al BSC200».
   Además: los sensores Bluetooth siguen sin cambios. No reemplaza la prueba con el dispositivo físico. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright'),{mock,route}=require('../unit/bsc200.test.js');
(async()=>{const b=await chromium.launch(),errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
const until=async(p,fn,ms)=>{for(let i=0;i<(ms||8000)/100;i++){if(await p.evaluate(fn))return true;await p.waitForTimeout(100)}return false};
for(const theme of ['claro','oscuro']){console.log('Tema',theme);
const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(t=>localStorage.setItem('salidas-bici-tema',t),theme);
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
await route(p);await mock(p);const sens0=await p.textContent('#sensList');
/* Ajustes › Conectividad de dispositivos */
await p.click('.bnav [data-tab=home]').catch(()=>{});await p.click('#bSet');await p.waitForTimeout(300);await p.click('#rowDev summary');await p.waitForTimeout(150);
ok(/iGPSPORT BSC200/.test(await p.textContent('#ssDev')),'fila en Ajustes');await p.click('#bDev');await p.waitForTimeout(250);
ok(await p.isVisible('#dvw'),'abre la pantalla');ok((await p.textContent('#dvPill'))==='Sin conexión','estado inicial «Sin conexión»');
ok(await p.isDisabled('[data-dv=send]'),'«Enviar recorrido» desactivado sin conexión');
await p.click('[data-dv=on]');ok(await until(p,()=>document.querySelector('#dvPill').textContent==='Conectado'&&/87 %/.test(document.querySelector('#dvB').textContent)),'Conectar → «Conectado» con la batería');
ok(/serie SN-TEST-001/.test(await p.textContent('#dvB')),'número de serie');await p.screenshot({path:OUT+`bsc200-${theme}-conectado.png`});
/* rutas del BSC200 */
await p.click('[data-dv=list]');ok(await until(p,()=>document.querySelectorAll('.dvlist li').length===3),'«Recorridos en el BSC200» muestra 3 rutas');
/* enviar recorrido: elegir una ruta guardada */
await p.click('[data-dv=send]');await p.waitForTimeout(200);ok(await p.isVisible('#dvM'),'elige la ruta');await p.click('#dvM [data-dvp=R30]');
ok(await until(p,()=>!document.querySelector('#dvw').hidden&&document.querySelector('#dvPill').textContent==='Completada',15000),'Transferencia completada (estado «Completada»)');
ok(/Vuelta al cerro\.fit · \d+ kB · completada/.test(await p.textContent('#dvB')),'historial de transferencias');ok(await until(p,()=>document.querySelectorAll('.dvlist li').length===4),'la ruta aparece en el BSC200');
await p.screenshot({path:OUT+`bsc200-${theme}-enviado.png`,fullPage:true});
/* ficha de la ruta › Compartir › Enviar directo al BSC200 */
await p.click('#dvBack');await p.evaluate(()=>__t.viewRide('R30'));await p.waitForTimeout(500);await p.click('#rvShare');await p.waitForTimeout(800);
ok(await p.isVisible('#bBsc'),'Compartir ruta trae «Enviar directo al BSC200»');
await p.click('#bBsc');ok(await until(p,()=>__M.files.length===2,15000),'Compartir › «Enviar directo al BSC200»');ok(await p.isHidden('#mShare'),'cierra Compartir y muestra el avance');
await p.click('#dvBack');
/* Modo brevet › Inicio › Enviar al BSC200 */
await p.click('.bnav [data-tab=home]');await p.waitForTimeout(200);await p.click('#homeB [data-h=brev]');await p.waitForTimeout(300);await p.click('[data-br="new:120"]');await p.waitForTimeout(300);
await p.selectOption('#brf-route','R30');await p.click('[data-br-form=cfg] button[type=submit]');await p.waitForTimeout(400);
await p.click('[data-br="tab:ctl"]');await p.waitForTimeout(250);await p.click('[data-br=cadd]');await p.waitForTimeout(200);await p.fill('#brc-km','15');await p.fill('#brc-name','Cima');await p.click('#brMB button[type=submit]');await p.waitForTimeout(300);
await p.click('[data-br="tab:res"]');await p.waitForTimeout(300);
ok(/Ruta al ciclocomputador/.test(await p.textContent('#brB')),'tarjeta «Ruta al ciclocomputador» en el brevet');ok(/BSC200 conectado/.test(await p.textContent('#brBscSt')),'muestra que el BSC200 está conectado');
await p.click('#brB [data-br=bsc]');ok(await until(p,()=>__M.files.length===3,15000),'«Enviar al BSC200» desde el brevet');
ok(await until(p,()=>/último envío: completado/.test(document.querySelector('#brBscSt').textContent)),'estado del envío en el brevet');
const fit=await p.evaluate(()=>new TextDecoder('latin1').decode(__M.files[2].data));ok(/C1 Cima/.test(fit),'el curso trae los controles del brevet');
await p.locator('#brB .card',{hasText:'Ruta al ciclocomputador'}).screenshot({path:OUT+`bsc200-${theme}-brevet.png`});
await p.click('#brBack');
ok((await p.textContent('#sensList'))===sens0,'los sensores Bluetooth siguen igual');
await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close();process.exit(errs.length?1:0)})();
