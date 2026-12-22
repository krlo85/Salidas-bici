/* Ajustes (captura del usuario, 2026-12-22): al bajar, el engranaje flotante tapaba la fila «Seguridad» y el botón
   «Recuperar de Drive» se cortaba («Recuperar de D…»). Camino real: Inicio → engranaje → Ajustes → Respaldo, con Drive conectado. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
try{for(const tema of ['oscuro','claro']){const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
  /* como en la app Android (el respaldo en Drive solo funciona ahí): complemento BiciDrive simulado, sin llamar a Google */
  await p.addInitScript(()=>{const noop=new Proxy({},{get:()=>async()=>({})});window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({BiciDrive:{async token(){return {need:true}}},BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})}});
  await p.addInitScript(t=>{localStorage.setItem('salidas-bici-tema',t);localStorage.setItem('salidas-bici-drive','1');localStorage.setItem('salidas-bici-drive-ultimo',new Date().toISOString())},tema);
  await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
  ok(await p.isVisible('#bSet'),tema+': engranaje visible en Inicio');
  await p.click('#bSet');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>document.body.dataset.tab==='set'),tema+': el engranaje abre Ajustes');
  ok(!(await p.isVisible('#bSet')),tema+': en Ajustes el engranaje flotante no tapa las filas');
  const sum=await p.$('#rowBk summary, #rowBk .foldh');if(sum)await sum.click();await p.waitForTimeout(200);
  const g=await p.$('#gdGet');if(g){await g.scrollIntoViewIfNeeded();await p.waitForTimeout(150)}
  const cut=await p.evaluate(()=>{const x=document.querySelector('#gdGet');return x&&x.offsetParent?x.scrollWidth>x.clientWidth+1:null});
  ok(cut===false,tema+': «Recuperar de Drive» se ve completo');
  await p.screenshot({path:OUT+`ajustes-${tema}.png`});
  await p.click('.bnav [data-tab=home]');await p.waitForTimeout(200);ok(await p.isVisible('#bSet'),tema+': al volver a Inicio el engranaje vuelve');
  await p.close()}
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
