/* Modo brevet por el camino real (botones visibles), en claro y oscuro:
   Inicio → Brevet → BRM 200 → Salida (desnivel, guardar) → Tiempos (escenarios) → Comida y agua (tolerancia) → Controles (agregar uno)
   → En vivo: «Salir sin ruta» abre el ciclocomputador con el perfil Brevet → «Comí» → Gel → «Control»/«Salgo» → Terminar → Guardar
   → Informe unido a la salida → Historial. Además: ⋯ de una ruta guardada → «Preparar brevet o salida larga». */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
for(const theme of ['claro','oscuro']){console.log('Tema',theme);
const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(t=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema',t)},theme);
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
await p.evaluate(async()=>{const S=[];for(let d=0;d<=60000;d+=100){S.push({d,e:500+(d>20000&&d<30000?(d-20000)*.05:d>=30000?500:0),lat:-33.4+d/111320,lng:-70.6})}
  await __t.storeNow([{id:'R1',name:'Ruta del cerro',date:'',done:false,sport:'ruta',track:S.filter((x,i)=>i%10===0).map(x=>[x.lat,x.lng,x.e]),samples:S,wps:[],seg:[],km:60,up:500}]);__t.renderHome&&__t.renderHome()});
/* Inicio → Brevet → nuevo BRM 200 */
await p.click('.bnav [data-tab=home]').catch(()=>{});await p.waitForTimeout(200);await p.click('#homeB [data-h=brev]');await p.waitForTimeout(300);
ok(await p.isVisible('#brw'),'Inicio → Brevet abre el modo brevet');await p.click('[data-br="new:200"]');await p.waitForTimeout(300);
ok(await p.isVisible('#brf-km')&&(await p.inputValue('#brf-km'))==='200','BRM 200 con su distancia');
await p.fill('#brf-up','2000');await p.selectOption('#brf-terrain','ondulado');await p.click('[data-br-form=cfg] button[type=submit]');await p.waitForTimeout(300);
const res=await p.textContent('#brB');ok(/Escenarios/.test(res)&&/Conservador/.test(res)&&/Optimista/.test(res),'Inicio del brevet con los tres escenarios');ok(/reglas locales, sin IA/.test(res),'preparación marcada como reglas locales');
await p.screenshot({path:OUT+`brevet-${theme}-inicio.png`});
/* Tiempos */
await p.click('[data-br="tab:time"]');await p.waitForTimeout(300);const n=(await p.$$('.brtb tbody tr:not(.brrec)')).length;/* cortes cada 20 km más los controles sugeridos de los km 70 y 140: 0-20-40-60-70-80-100-120-140-160-180-200 = 11 tramos */
ok(n===11,'200 km en tramos de 20 km y cortes en los controles: '+n);
await p.click('[data-br="sc:cons"]');await p.waitForTimeout(200);ok(await p.getAttribute('[data-br="sc:cons"]','aria-pressed')==='true','escenario conservador');await p.screenshot({path:OUT+`brevet-${theme}-tiempos.png`});
/* Comida y agua: tolerancia propia */
await p.click('[data-br="tab:nut"]');await p.waitForTimeout(300);await p.fill('#brn-cho','45');await p.click('[data-br-form=nut] button[type=submit]');await p.waitForTimeout(300);
ok(/45 g\/h/.test(await p.textContent('#brB'))&&/tu tolerancia/.test(await p.textContent('#brB')),'respeta la tolerancia ingresada');
await p.locator('.brchips').scrollIntoViewIfNeeded();await p.waitForTimeout(150);
{const ch=await p.evaluate(()=>[...document.querySelectorAll('.brchip')].map(c=>{const n=c.querySelector('.brfn'),b=c.querySelector('input').getBoundingClientRect();return {h:Math.round(c.getBoundingClientRect().height),cb:Math.round(b.width),one:n.scrollHeight<=n.clientHeight+2&&n.scrollWidth<=n.clientWidth+1}}));
ok(ch.length>=6&&ch.every(c=>c.h<=44&&c.cb<=22&&c.one),'«Lo que llevas» compacto: filas de '+Math.max(...ch.map(c=>c.h))+' px, casilla de '+ch[0].cb+' px, nombre completo en una línea');}
await p.screenshot({path:OUT+`brevet-${theme}-comida.png`});
/* Controles: agregar uno */
await p.click('[data-br="tab:ctl"]');await p.waitForTimeout(300);const c0=(await p.$$('#brB .brtb:first-of-type tbody tr')).length;
await p.click('[data-br=cadd]');await p.waitForTimeout(200);await p.fill('#brc-km','105');await p.fill('#brc-name','Bencinera');await p.fill('#brc-stop','15');await p.click('#brMB button[type=submit]');await p.waitForTimeout(300);
const c1=(await p.$$('#brB .brtb:first-of-type tbody tr')).length;ok(c1===c0+1&&/Bencinera/.test(await p.textContent('#brB')),'control agregado en la tabla');ok(/Abre \/ cierra/.test(await p.textContent('#brB')),'horarios ACP');
await p.screenshot({path:OUT+`brevet-${theme}-controles.png`});
/* En vivo: sin ruta → navegación libre + ciclocomputador con el perfil Brevet */
await p.click('[data-br="tab:live"]');await p.waitForTimeout(200);await p.click('#brB [data-br=go]');await p.waitForTimeout(900);
ok(await p.isVisible('#cc'),'se abre el ciclocomputador');ok(/Brevet/.test(await p.textContent('#ccProf')),'perfil Brevet');ok(await p.isVisible('#ccBv'),'barra de registro rápido visible');
/* contraste del texto de cada botón (WCAG ≥ 4,5): en claro el texto quedaba oscuro sobre fondo oscuro (captura del usuario, 2026-12-21) */
const ctr=await p.evaluate(()=>{const L=c=>{/* rgb(0–255) o color(srgb 0–1) (lo que entrega color-mix) */const m=c.match(/[\d.]+/g).map(Number).map(v=>/^color\(/.test(c)?v*255:v),f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
  return [...document.querySelectorAll('#ccBv button')].map(b=>{const s=getComputedStyle(b),a=L(s.color),c=L(s.backgroundColor);return [b.textContent,+((Math.max(a,c)+.05)/(Math.min(a,c)+.05)).toFixed(1)]})});
ok(ctr.length===5&&ctr.every(x=>x[1]>=4.5),'botones Comí/Bebí/Control/Parada/Sueño legibles: '+ctr.map(x=>x.join(' ')).join(', '));
await p.evaluate(()=>{for(let i=0;i<400;i++){window.__off+=1000;window.__lat=(window.__lat??-33.43)+7/111195;__t.onPos(window.__lat,-70.65,7,0,false,500)}});await p.waitForTimeout(1200);
const fl=await p.evaluate(()=>[...document.querySelectorAll('#ccG .cct')].map(x=>x.querySelector('small').textContent+'='+x.querySelector('.num').textContent).join(' | '));ok(/Brevet: vs\. plan=[-+]?\d/.test(fl)&&/Próximo control=\d/.test(fl),'datos del brevet en vivo: '+fl);
await p.screenshot({path:OUT+`brevet-${theme}-vivo.png`});
await p.click('#ccBv [data-brq=food]');await p.waitForTimeout(200);ok(await p.isVisible('#brQ'),'«Comí» abre la lista');await p.click('#brQ [data-brqi=gel]');await p.waitForTimeout(200);
await p.click('#ccBv [data-brq=ctl]');await p.waitForTimeout(200);ok((await p.textContent('#ccBv [data-brq=ctl]'))==='Salgo','«Control» cambia a «Salgo»');
ok(await p.evaluate(()=>document.querySelector('#ccBv [data-brq=ctl]').classList.contains('on')),'«Salgo» se ve relleno mientras estás en el control');await p.locator('#ccBv').screenshot({path:OUT+`brevet-${theme}-barra.png`});
const lg=await p.evaluate(()=>__t.BR.list.find(x=>x.status==='live').log.map(x=>x.type+(x.cho?':'+x.cho:'')).join(','));ok(lg==='food:25,ctl_in','registros guardados: '+lg);
/* cambiar de pantalla no pierde nada: volver al mapa y al ciclocomputador */
await p.click('#ccMap');await p.waitForTimeout(200);await p.click('#nCcB');await p.waitForTimeout(300);ok(/25/.test(await p.textContent('#ccG')),'al volver sigue el registro');
await p.click('#ccEnd');await p.waitForTimeout(200);await p.click('#ccEndOk');await p.waitForTimeout(400);await p.click('#mSave');await p.waitForTimeout(800);
const st=await p.evaluate(()=>{const B=__t.BR.list[0];return B.status+':'+!!B.rideId});ok(st==='done:true','al guardar la salida queda unida al brevet ('+st+')');
await p.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.hidden=true)});
await p.click('.bnav [data-tab=home]').catch(()=>{});await p.waitForTimeout(200);await p.click('#homeB [data-h=brev]');await p.waitForTimeout(300);await p.click('[data-br="tab:rep"]');await p.waitForTimeout(500);
const rp=await p.textContent('#brB');ok(/Planificado vs real/.test(rp)&&/Conclusiones/.test(rp),'informe post-salida');ok((await p.$$('#brB [data-brch] svg')).length>=2,'gráficos del informe');ok(/No completado/.test(rp)&&!/Cumplido/.test(rp),'una salida de 3 km no cumple un brevet de 200');await p.screenshot({path:OUT+`brevet-${theme}-informe.png`,fullPage:true});
await p.click('[data-br="tab:hist"]');await p.waitForTimeout(200);ok(/Realizado/.test(await p.textContent('#brB')),'historial: realizado');
/* ⋯ de una ruta guardada → Preparar brevet */
await p.click('#brBack');await p.evaluate(()=>__t.viewRide('R1'));await p.waitForTimeout(500);await p.click('#rvMore');await p.waitForTimeout(200);
const mi=await p.$('text=Preparar brevet o salida larga');ok(!!mi,'menú ⋯ de la ruta: «Preparar brevet o salida larga»');if(mi){await mi.click();await p.waitForTimeout(400)}
ok(await p.isVisible('#brw')&&(await p.inputValue('#brf-route'))==='R1'&&(await p.inputValue('#brf-km'))==='60','salida larga creada con la ruta (60 km)');
await p.click('[data-br="tab:time"]');await p.waitForTimeout(300);ok(/de la ruta/.test(await p.textContent('#brB')),'tiempos con el perfil de la ruta');
await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
