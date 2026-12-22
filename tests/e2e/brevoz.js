/* Copiloto del brevet (docs/COPILOTO.md, etapa E), por el camino real: Inicio → Brevet → BRM 200 → Guardar → En vivo → «Salir sin ruta».
   Pedalea 72 km a 32 km/h: estado cada 25 km respecto del plan, «El control del km 70 está a 5 kilómetros…» y «Llegas al control…»,
   una vez cada uno. Con «Avance de la ruta» silenciado, el estado no habla pero el control sí. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
try{const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro');
  window.__said=[];const S=window.speechSynthesis;if(S){S.speak=u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),5)}}});
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
await p.click('#homeB [data-h=brev]');await p.waitForTimeout(300);await p.click('[data-br="new:200"]');await p.waitForTimeout(300);
await p.click('[data-br-form=cfg] button[type=submit]');await p.waitForTimeout(300);
await p.click('[data-br="tab:live"]');await p.waitForTimeout(200);await p.click('#brB [data-br=go]');await p.waitForTimeout(900);
ok(await p.evaluate(()=>!!__t.brLive()),'brevet en vivo');
const ride=async(km)=>{const n=Math.round(km*1000/9);for(let i=0;i<n;i+=150){await p.evaluate(m=>{for(let j=0;j<m;j++){window.__off+=1000;window.__lat=(window.__lat??-33.43)+9/111195;__t.onPos(window.__lat,-70.65,6,0,false,500)}},Math.min(150,n-i));await p.waitForTimeout(30)}};
/* se anota lo que el copiloto manda a decir (say): la cola de voz descarta frases de más de 8 s y aquí el reloj avanza 150 s por tanda */
await p.evaluate(()=>{window.__calls=[];const o=__t.say;__t.say=t=>{window.__calls.push(t);o(t)}});
await ride(72);await p.waitForTimeout(600);
const said=await p.evaluate(()=>window.__calls.slice()),km=await p.evaluate(()=>Math.round(__t.nav.rec.dist/100)/10);
console.log('    recorrido '+km+' km · dijo: '+said.filter(t=>/Brevet: kil|control|Llegas/.test(t)).join(' | '));
const st=said.filter(t=>/^Brevet: kilómetro/.test(t));
ok(st.length===2&&/kilómetro 25 de 200/.test(st[0])&&/kilómetro 50 de 200/.test(st[1])&&st.every(t=>/(atrás|adelante) del plan|según el plan/.test(t)&&/Llegada estimada \d{1,2}:\d{2}/.test(t)),'estado a los 25 y 50 km con plan y llegada estimada: «'+(st[0]||'')+'»');
const c5=said.filter(t=>/El control del km 70 está a \d kilómetros/.test(t));ok(c5.length===1&&/Llegas a las \d{1,2}:\d{2} y el control cierra a las \d{1,2}:\d{2}/.test(c5[0]),'aviso del control a 5 km, con hora de llegada y cierre: «'+(c5[0]||'')+'»');
const c0=said.filter(t=>/Llegas al control del km 70/.test(t));ok(c0.length===1&&/10 minutos de detención/.test(c0[0]),'al llegar al control, una vez: «'+(c0[0]||'')+'»');
/* silenciar «Avance de la ruta»: el estado se calla, los controles no */
await p.evaluate(()=>{localStorage.setItem('salidas-bici-voz',JSON.stringify({mute:{dist:true}}));window.__said=[];__t.say('Brevet: kilómetro 75 de 200, vas según el plan. Llegada estimada 18:00.');__t.say('El control del km 140 está a 5 kilómetros. Llegas a las 12:00.')});await p.waitForTimeout(400);
const s2=await p.evaluate(()=>window.__said.slice());ok(s2.length===1&&/control del km 140/.test(s2[0]),'con «Avance de la ruta» silenciado solo habla el control');
ok(await p.evaluate(()=>__t.vzCat('Brevet: come unos 30 g de carbohidratos')==='food'&&__t.vzCat('Vas 25 minutos atrás del plan')==='dist'),'«come unos…» es comida y «atrás del plan» es avance');
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
