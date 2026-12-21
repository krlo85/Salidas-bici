/* Conectividad de dispositivos (iGPSPORT BSC200) por el camino real (botones visibles), en claro y oscuro, con un BSC200 SIMULADO:
   Ajustes › Conectividad de dispositivos → Conectar → batería y serie → Recorridos en el BSC200 → Enviar recorrido (elegir ruta)
   → Transferencia completada · «Sincronizar ahora» descarga actividades al historial · Planificar › Compartir › «Enviar directo al BSC200» · Modo brevet › Inicio › «Enviar al BSC200».
   Además: los sensores Bluetooth siguen sin cambios. No reemplaza la prueba con el dispositivo físico. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright'),{mock,route,fits,putActs,usbMock}=require('../unit/bsc200.test.js');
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
/* actividades del BSC200: «Sincronizar ahora» las descarga al historial y la lista dice cuáles ya están */
await putActs(p,fits().slice(0,2));await p.click('[data-dv=sync]');
ok(await until(p,()=>document.querySelector('#dvPill').textContent==='Completada'&&/2 salidas importadas/.test(document.querySelector('#dvMsg').textContent),15000),'«Sincronizar ahora» → 2 salidas importadas');
ok((await p.evaluate(()=>__t.load().filter(r=>r.act&&r.act.via==='bsc200').length))===2,'quedan en el historial');
await p.click('[data-dv=acts]');ok(await until(p,()=>document.querySelectorAll('#dvActs li').length===2&&[...document.querySelectorAll('#dvActs li')].every(li=>/En BiciCleteam/.test(li.textContent))),'«Actividades en el BSC200»: ya están en BiciCleteam');
await p.screenshot({path:OUT+`bsc200-${theme}-actividades.png`,fullPage:true});
/* textos legibles: la descripción de cada botón contrasta con su fondo (≥ 4.5) */
const cr=await p.evaluate(()=>{const L=c=>{const m=c.match(/[\d.]+/g).map(Number),f=c.startsWith('color(')?m.slice(0,3).map(v=>v*255):m.slice(0,3);return f.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)};
  /* fondo real: se mezclan los fondos semitransparentes (p. ej. al pasar el dedo o el mouse) con los de abajo */
  const bg=e=>{const st=[];for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor,m=c.match(/[\d.]+/g).map(Number),f=c.startsWith('color(')?m.slice(0,3).map(v=>v*255):m.slice(0,3),al=m.length>3?m[3]:1;if(al>0)st.push([f,al]);if(al>=1)break}
    let r=[255,255,255];for(const [f,al] of st.reverse())r=r.map((v,i)=>v*(1-al)+f[i]*al);return `rgb(${r.join(',')})`};
  return Math.min(...[...document.querySelectorAll('.dvact button')].map(b=>{const a=L(bg(b)),c=L(getComputedStyle(b.querySelector('small')).color);return (Math.max(a,c)+.05)/(Math.min(a,c)+.05)}))});
ok(cr>=4.5,'descripciones de los botones de Transferencia legibles (contraste mínimo '+cr.toFixed(1)+')');
await p.click('[data-dv=sync]');ok(await until(p,()=>/Sin actividades nuevas/.test(document.querySelector('#dvMsg').textContent)),'sincronizar otra vez no duplica');
/* rutas del BSC200 */
await p.click('[data-dv=list]');ok(await until(p,()=>document.querySelectorAll('.dvlist:not(#dvActs) li').length===3),'«Recorridos en el BSC200» muestra 3 rutas');
/* enviar recorrido: elegir una ruta guardada */
await p.click('[data-dv=send]');await p.waitForTimeout(200);ok(await p.isVisible('#dvM'),'elige la ruta');await p.click('#dvM [data-dvp=R30]');
ok(await until(p,()=>!document.querySelector('#dvw').hidden&&document.querySelector('#dvPill').textContent==='Completada',15000),'Transferencia completada (estado «Completada»)');
ok(/Vuelta al cerro\.fit · \d+ kB · completada/.test(await p.textContent('#dvB')),'historial de transferencias');ok(await until(p,()=>document.querySelectorAll('.dvlist:not(#dvActs) li').length===4),'la ruta aparece en el BSC200');
await p.screenshot({path:OUT+`bsc200-${theme}-enviado.png`,fullPage:true});
/* etapa 3: elegir GPX en «Enviar recorrido» (la ruta se revisa antes) y volver a FIT */
await p.click('[data-dv=send]');await p.waitForTimeout(200);await p.check('#dvM input[value=gpx]');await p.screenshot({path:OUT+`bsc200-${theme}-formato.png`});await p.click('#dvM [data-dvp=R30]');
ok(await until(p,()=>__M.files.length===2&&__M.files[1].ext==='gpx'&&!document.querySelector('#dvw').hidden&&/\.gpx · \d+ kB · completada/.test(document.querySelector('#dvB').textContent),15000),'Enviar recorrido en GPX');
ok((await p.textContent('#dvPill'))==='Completada'&&/Vuelta al cerro\.gpx · \d+ kB · completada/.test(await p.textContent('#dvB')),'historial: GPX completado');ok(/\d+ puntos · 30,\d km/.test(await p.textContent('#dvB')),'muestra la revisión (puntos y km)');
ok(/formato: GPX/.test(await p.textContent('[data-dv=send]')),'recuerda el formato elegido');
await p.click('[data-dv=send]');await p.waitForTimeout(200);await p.check('#dvM input[value=fit]');await p.click('#dvM [data-dvx]');ok(/formato: FIT/.test(await p.textContent('[data-dv=send]')),'vuelve a FIT');
/* etapa 4: cable USB (complemento simulado) → elegir carpeta → importar actividades → enviar recorrido por USB */
ok(/Disponible en la app Android/.test(await p.textContent('#dvB')),'en el navegador el USB avisa que es de la app Android');
await usbMock(p,fits().slice(2,3));await p.evaluate(()=>{__t.dvUsbInit();__U.ev({attached:true,classes:[8],product:'BSC200'})});
ok(await until(p,()=>/almacenamiento USB · BSC200/.test(document.querySelector('#dvUsb').textContent)),'tarjeta «Cable USB»: reconoce el BSC200 como almacenamiento');
ok(await p.isDisabled('[data-dv=usbimp]'),'«Importar por USB» espera la carpeta');
await p.click('[data-dv=usbpick]');ok(await until(p,()=>/actividades: iGPSPORT\/Activities · recorridos: iGPSPORT\/Courses/.test(document.querySelector('#dvUsb').textContent)),'elige la carpeta y encuentra Activities y Courses');
await p.click('[data-dv=usbimp]');ok(await until(p,()=>/BiciCleteam|Ya estaba|importada/.test(document.querySelector('#dvMsg')?document.querySelector('#dvMsg').textContent:'')&&document.querySelector('#dvPill').textContent==='Completada',15000),'«Importar actividades por USB»: '+await p.textContent('#dvMsg').catch(()=>''));
await p.click('[data-dv=usbsend]');await p.waitForTimeout(200);ok(/por USB/.test(await p.textContent('#dvMB h3')),'elige la ruta para el USB');await p.click('#dvM [data-dvp=R30]');
ok(await until(p,()=>!document.querySelector('#dvw').hidden&&/Vuelta al cerro\.fit · USB · \d+ kB · completada/.test(document.querySelector('#dvB').textContent),15000),'«Enviar recorrido por USB» → copiada y verificada');
ok(await p.evaluate(()=>!!__U.fs.iGPSPORT.Courses['Vuelta al cerro.fit']),'la ruta quedó en iGPSPORT/Courses');
await p.locator('#dvB .card:has(#dvUsb)').screenshot({path:OUT+`bsc200-${theme}-usb.png`});
/* ficha de la ruta › Compartir › Enviar directo al BSC200 */
await p.click('#dvBack');await p.evaluate(()=>__t.viewRide('R30'));await p.waitForTimeout(500);await p.click('#rvShare');await p.waitForTimeout(800);
ok(await p.isVisible('#bBsc'),'Compartir ruta trae «Enviar directo al BSC200»');
await p.click('#bBsc');ok(await until(p,()=>__M.files.length===3,15000),'Compartir › «Enviar directo al BSC200»');ok(await p.isHidden('#mShare'),'cierra Compartir y muestra el avance');
await p.click('#dvBack');
/* Modo brevet › Inicio › Enviar al BSC200 */
await p.click('.bnav [data-tab=home]');await p.waitForTimeout(200);await p.click('#homeB [data-h=brev]');await p.waitForTimeout(300);await p.click('[data-br="new:120"]');await p.waitForTimeout(300);
await p.selectOption('#brf-route','R30');await p.click('[data-br-form=cfg] button[type=submit]');await p.waitForTimeout(400);
await p.click('[data-br="tab:ctl"]');await p.waitForTimeout(250);await p.click('[data-br=cadd]');await p.waitForTimeout(200);await p.fill('#brc-km','15');await p.fill('#brc-name','Cima');await p.click('#brMB button[type=submit]');await p.waitForTimeout(300);
await p.click('[data-br="tab:res"]');await p.waitForTimeout(300);
ok(/Ruta al ciclocomputador/.test(await p.textContent('#brB')),'tarjeta «Ruta al ciclocomputador» en el brevet');ok(/BSC200 conectado/.test(await p.textContent('#brBscSt')),'muestra que el BSC200 está conectado');
await p.click('#brB [data-br=bsc]');ok(await until(p,()=>__M.files.length===4,15000),'«Enviar al BSC200» desde el brevet');
ok(await until(p,()=>/último envío: completado/.test(document.querySelector('#brBscSt').textContent)),'estado del envío en el brevet');
const fit=await p.evaluate(()=>new TextDecoder('latin1').decode(__M.files[3].data));ok(/C1 Cima/.test(fit),'el curso trae los controles del brevet');
await p.locator('#brB .card',{hasText:'Ruta al ciclocomputador'}).screenshot({path:OUT+`bsc200-${theme}-brevet.png`});
await p.click('#brBack');
ok((await p.textContent('#sensList'))===sens0,'los sensores Bluetooth siguen igual');
await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close();process.exit(errs.length?1:0)})();
