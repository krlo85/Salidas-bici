/* Voz y avisos del copiloto (docs/COPILOTO.md, etapa de voz), por el camino real:
   Ajustes → Navegación → «Voz y avisos»: volumen, anticipación de giros, «Quedan N kilómetros», categorías silenciables, «Probar la voz».
   Luego navega una ruta de 25 km con 400 m de subida: «Quedan 20/10 kilómetros» una sola vez cada uno, % del desnivel 25/50/75/90,
   el giro se anuncia a la distancia elegida, la voz usa el volumen elegido y una categoría silenciada no habla, pero «fuera de la ruta» sí. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
try{const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro');
  window.__said=[];const S=window.speechSynthesis;if(S){S.speak=u=>{window.__said.push({t:u.text,v:u.volume});setTimeout(()=>u.onend&&u.onend(),5)}}});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
/* ruta de 25 km hacia el norte: 101 puntos cada 250 m, de 500 a 900 m de altura, con un giro a la derecha en el km 12,5 */
await p.evaluate(async()=>{const tr=[];const dl=250/111320;for(let i=0;i<=100;i++){const e=500+i*4;if(i<=50)tr.push([-33.6+i*dl,-70.65,e]);else tr.push([-33.6+50*dl,-70.65+(i-50)*dl/Math.cos(33.6*Math.PI/180),e])}
  await __t.storeNow([{id:'rv',name:'Ruta de prueba voz',date:'',time:'',sport:'ruta',spd:22,done:false,km:25,up:400,wps:[],track:tr,samples:tr.map((t,i)=>({d:i*250,e:t[2]}))}])});await p.reload();await p.waitForTimeout(1200);
/* 1. Ajustes → Navegación → Voz y avisos */
await p.click('.bnav [data-tab=mine]');await p.click('#bSet');await p.waitForTimeout(300);await p.click('h3.foldh:has-text("Navegación")');await p.waitForTimeout(300);
await p.locator('#vzVol').scrollIntoViewIfNeeded();
ok(await p.inputValue('#vzVol')==='100'&&await p.inputValue('#vzPre')==='normal'&&await p.inputValue('#vzLeft')==='10','por omisión: volumen 100 %, giro a 160 m, «Quedan» cada 10 km');
ok((await p.$$('#vzCats [data-vzc]')).length===5&&await p.evaluate(()=>[...document.querySelectorAll('#vzCats [data-vzc]')].every(x=>x.checked)),'5 categorías, todas con voz');
await p.fill('#vzVol','60');await p.dispatchEvent('#vzVol','change');await p.selectOption('#vzPre','larga');await p.uncheck('[data-vzc="climb"]');await p.waitForTimeout(200);
ok(/60 %/.test(await p.textContent('#vzVolT')),'el volumen muestra 60 %');
const cfg=await p.evaluate(()=>JSON.parse(localStorage.getItem('salidas-bici-voz')));ok(cfg.vol===60&&cfg.pre==='larga'&&cfg.mute.climb===true,'se guarda: '+JSON.stringify(cfg));
await p.click('#vzTest');await p.waitForTimeout(300);let s=await p.evaluate(()=>window.__said.slice());
ok(s.length===1&&/En 350 metros, gira a la derecha/.test(s[0].t)&&Math.abs(s[0].v-.6)<.01,'«Probar la voz» habla con 60 % y 350 m: «'+(s[0]&&s[0].t)+'»');
await p.screenshot({path:OUT+'voz-ajustes.png'});
/* 2. categorías por texto (los avisos existentes no cambian de redacción) */
ok(await p.evaluate(()=>{const c=__t.vzCat;return c('En 160 metros, gira a la derecha')==='turn'&&c('Gira a la izquierda')==='turn'&&c('En 1 kilómetro empieza la subida: 2 km al 6 por ciento')==='climb'
  &&c('Hora de comer algo y tomar agua')==='food'&&c('Quedan 10 kilómetros para terminar la ruta.')==='dist'&&c('Kilómetro 15. Últimos 5 kilómetros en 12 minutos')==='dist'&&c('Has completado el 50 por ciento del desnivel: faltan 200 metros de subida.')==='dist'
  &&c('Atención: batería al 20 por ciento.')==='bat'&&c('Estás fuera de la ruta')===null&&c('Llegaste a tu destino')===null&&c('Llegas al control 2')===null}),'cada aviso cae en su categoría; fuera de ruta, llegada y controles no se pueden silenciar');
/* 3. navegar la ruta */
await p.evaluate(()=>{window.__said=[];__t.openRide('rv')});await p.waitForTimeout(500);await p.evaluate(()=>__t.startNav(false));await p.waitForTimeout(800);
ok(await p.evaluate(()=>!!__t.nav&&!__t.nav.free),'navegación con ruta');
const go=async(i0,i1)=>{await p.evaluate(([i0,i1])=>{const tr=__t.track;for(let i=i0;i<=i1;i++){const k=Math.min(tr.length-1,Math.floor(i/5)),k2=Math.min(tr.length-1,k+1),f=(i%5)/5;
  const la=tr[k][0]+(tr[k2][0]-tr[k][0])*f,lo=tr[k][1]+(tr[k2][1]-tr[k][1])*f;window.__off+=8200;__t.onPos(la,lo,5,0,false,500+(k+f)*4)}},[i0,i1]);await p.waitForTimeout(140)};/* la cola de voz descarta lo que espera más de 8 s: se da tiempo real a cada frase */
for(let i=0;i<500;i++)await go(i,i);await go(500,503);await p.waitForTimeout(500);
s=await p.evaluate(()=>window.__said.map(x=>x.t));const d=await p.evaluate(()=>Math.round(__t.nav.d));
console.log('    recorrido '+d+' m · dijo: '+s.filter(t=>!/^Navegación/.test(t)).join(' | '));
const q=s.filter(t=>/^Quedan \d+ kilómetros/.test(t));ok(q.length===2&&/Quedan 20/.test(q[0])&&/Quedan 10/.test(q[1]),'«Quedan 20» y «Quedan 10 kilómetros», una vez cada uno');
const u=s.filter(t=>/por ciento del desnivel/.test(t));ok(u.length===4&&/25 por ciento.*faltan 2[89]0 metros/.test(u[0])&&/90 por ciento/.test(u[3]),'desnivel completado 25/50/75/90 %: «'+(u[0]||'')+'»');
ok(!s.some(t=>/subida|cima/i.test(t)&&!/desnivel/.test(t)),'«Subidas» silenciada: sin avisos de subida por voz');
const g=s.filter(t=>/^En \d+ metros, gira a la derecha/.test(t));ok(g.length===1&&+g[0].match(/\d+/)[0]>160,'el giro se anuncia con anticipación larga: «'+(g[0]||'')+'»');
ok(await p.evaluate(()=>window.__said.every(x=>Math.abs(x.v-.6)<.01)),'toda la voz sale al 60 %');
ok(s.some(t=>/Llegaste a tu destino/.test(t)),'«Llegaste» siempre suena');
/* 4. silenciar «Giros» no apaga «fuera de ruta» */
await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('salidas-bici-voz'));c.mute.turn=true;localStorage.setItem('salidas-bici-voz',JSON.stringify(c));window.__said=[];__t.say('Gira a la izquierda');__t.say('Estás fuera de la ruta')});await p.waitForTimeout(400);
s=await p.evaluate(()=>window.__said.map(x=>x.t));ok(s.length===1&&/fuera de la ruta/.test(s[0]),'con «Giros» silenciado, «Estás fuera de la ruta» sigue sonando');
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
