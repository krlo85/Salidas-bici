/* Energía y batería (docs/COPILOTO.md, 2026-12-22), por el camino real:
   Ajustes → Navegación → «Energía y batería» (modo y monitor) → Navegar → «Salir sin ruta» con la batería simulada bajando:
   consumo observado medido, avisos al 30/20/10 % una sola vez, «Más ▾ → Energía» cambia el modo; en Autonomía máxima la voz solo dice
   lo importante y no hay animaciones. El GPS y la grabación siguen igual en todos los modos. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
try{const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
/* batería simulada del navegador (window.__bat) y reloj adelantable (window.__off) */
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro');
  window.__bat={level:.8,charging:false};navigator.getBattery=()=>Promise.resolve({get level(){return window.__bat.level},get charging(){return window.__bat.charging},addEventListener(){}});
  window.__said=[];const S=window.speechSynthesis;if(S){S.speak=u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),10)}}});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
/* 1. Ajustes → Navegación → Energía y batería */
await p.click('.bnav [data-tab=mine]');await p.click('#bSet');await p.waitForTimeout(300);
await p.click('h3.foldh:has-text("Navegación")');await p.waitForTimeout(300);await p.locator('#enMode').scrollIntoViewIfNeeded();
ok(await p.isVisible('#enMode')&&await p.inputValue('#enMode')==='normal','modo Normal por omisión, visible en Ajustes');
await p.click('#enRef');await p.waitForTimeout(300);
const mon=await p.textContent('#enMon');ok(/80 %/.test(mon)&&/sin cargar/.test(mon)&&/midiendo/.test(mon),'monitor: batería 80 %, sin cargar, consumo «midiendo» (sin inventar)');
await p.selectOption('#enMode','max');await p.waitForTimeout(200);
ok(await p.evaluate(()=>document.body.classList.contains('eco')&&localStorage.getItem('salidas-bici-energia')==='max'),'Autonomía máxima: guardado y sin animaciones');
ok(/Pantalla apagada/.test(await p.textContent('#enDesc')),'explica qué hace el modo');
await p.screenshot({path:OUT+'energia-ajustes.png'});
await p.selectOption('#enMode','normal');await p.waitForTimeout(200);
/* 2. consumo observado: 80 → 70 % en 1 h = 10 %/h; al cargar se reinicia la medición */
ok(await p.evaluate(()=>{const t0=0,S=[0,15,30,45,60].map((m,i)=>({t:t0+m*60000,lv:80-i*2.5,chg:false}));const r=__t.enRate(S);
  const S2=S.concat([{t:61*60000,lv:71,chg:true}]);return Math.abs(r-10)<.01&&__t.enRate(S2)===null&&__t.enRate(S.slice(0,1))===null}),'consumo: 10 %/h exacto con 80→70 % en 1 h; nulo si está cargando o faltan datos');
/* 3. navegar sin ruta y bajar la batería */
await p.click('.bnav [data-tab=home]');await p.waitForTimeout(400);await p.click('#bGo');await p.waitForTimeout(300);if(await p.isVisible('#goFree'))await p.click('#goFree');await p.waitForTimeout(800);
const step=async(lv,min)=>{await p.evaluate(([lv,min])=>{window.__off+=min*60000;window.__bat.level=lv/100},[lv,min]);await p.evaluate(()=>__t.enTick());await p.waitForTimeout(80)};
for(const [lv,m] of [[34,0],[33,10],[32,10],[31,10]])await step(lv,m);
const r1=await p.evaluate(()=>({r:__t.enRate(__t.enS),a:__t.enAuto()}));ok(r1.r>5.5&&r1.r<6.5&&r1.a>4.5&&r1.a<5.8,'en la salida: consumo medido ≈6 %/h y autonomía ≈5 h ('+r1.r.toFixed(2)+' %/h, '+r1.a.toFixed(2)+' h)');
await step(30,10);let said=await p.evaluate(()=>window.__said.slice());ok(said.some(t=>/batería al 30 por ciento\. Quedan unas 5 horas de uso/.test(t)),'aviso de voz al 30 %: «'+(said.find(t=>/batería/.test(t))||'')+'»');
await step(29,10);await step(28,10);said=await p.evaluate(()=>window.__said.filter(t=>/batería/.test(t)));ok(said.length===1,'el aviso del 30 % no se repite');
await step(19,40);said=await p.evaluate(()=>window.__said.filter(t=>/batería/.test(t)));ok(said.length===2&&/19 por ciento/.test(said[1]),'aviso al 20 % (19 %)');
await step(5,60);said=await p.evaluate(()=>window.__said.filter(t=>/batería/.test(t)));ok(said.length===3,'aviso al 10 %, una sola vez aunque baje directo a 5 %');
/* 4. «Más ▾ → Energía» en la navegación */
await p.click('#nMore');await p.waitForTimeout(200);ok(/Energía: Normal/.test(await p.textContent('#nEnB')),'«Más ▾» muestra el modo de energía');
await p.click('#nEnB');await p.waitForTimeout(700);ok(await p.evaluate(()=>localStorage.getItem('salidas-bici-energia')==='brevet'),'un toque pasa a Brevet');
await p.click('#nMore');await p.waitForTimeout(200);await p.click('#nEnB');await p.waitForTimeout(300);ok(await p.evaluate(()=>localStorage.getItem('salidas-bici-energia')==='max'&&document.body.classList.contains('eco')),'otro toque pasa a Autonomía máxima');
/* 5. Autonomía máxima: voz solo para lo importante; mapa redibujado cada 10 s; el GPS se sigue grabando */
ok(await p.evaluate(()=>!__t.enSayOk('Subida en 500 metros: 4 kilómetros al 6 por ciento')&&__t.enSayOk('Gira a la derecha')&&__t.enSayOk('Estás fuera de la ruta')&&__t.enSayOk('Es hora de comer algo')),'voz en Autonomía máxima: giros, fuera de ruta y comida sí; aviso de subida no');
ok(await p.evaluate(()=>{const a=__t.enDrawOk(),b2=__t.enDrawOk();window.__off+=11000;return a&&!b2&&__t.enDrawOk()}),'mapa: un redibujo cada 10 s');
const n0=await p.evaluate(()=>__t.nav.rec.pts.length);await p.evaluate(()=>{for(let i=0;i<5;i++){window.__off+=1000;__t.onPos(-33.43+i*8/111320,-70.65,8,0,false,500)}});
ok(await p.evaluate(()=>__t.nav.rec.pts.length)>=n0+4,'la grabación GPS sigue igual en Autonomía máxima');
ok(await p.evaluate(()=>!!__t.FIELDS.bata&&/\d+<small>(min|h)<\/small>/.test(__t.FIELDS.bata.f())),'indicador «Autonomía» disponible para las pantallas de datos');
await p.screenshot({path:OUT+'energia-nav.png'});
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
