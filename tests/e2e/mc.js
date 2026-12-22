/* Gráfico combinado de una salida (2026-12-22), por el camino real, en claro y oscuro:
   ficha → pestaña «Gráfico» → desnivel de fondo + líneas → apagar FC / encender Cadencia con los botones (se recuerda)
   → doble toque abre el mapa a pantalla completa con el gráfico combinado → deslizar marca el punto en el mapa y lee todos los valores. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
try{for(const theme of ['claro','oscuro']){console.log('Tema',theme);
const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(t=>{localStorage.setItem('salidas-bici-tema',t);localStorage.setItem('salidas-bici-perfil',JSON.stringify({hrMax:190,hrRest:50,age:0,kg:0,hrSet:true,ftp:0}))},theme);
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.evaluate(async()=>{const pts=[];let la=-33.40,e=600,t=Date.parse('2026-12-01T12:00:00Z')/1000;
  [[5000,0,8,120,90,180],[8000,7,3,160,70,260],[3000,0,8,125,92,170]].forEach(([L,g,v,hr,cad,pw])=>{for(let x=0;x<L;x+=20){la+=20/111320;e+=g/100*20;t+=20/v;pts.push([+la.toFixed(6),-70.6,Math.round(e*10)/10,Math.round(t),hr,cad,pw])}});
  let dist=0;for(let i=1;i<pts.length;i++)dist+=(pts[i][0]-pts[i-1][0])*111320;
  await __t.storeNow([{id:'A',name:'Salida A',date:'2026-12-01',time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:dist/1000,up:0,act:{dist,moving:pts[pts.length-1][3]-pts[0][3],elapsed:0,up:560,start:pts[0][3]*1000,pts,upv:2}}])});
await p.reload();await p.waitForTimeout(1200);
/* Inicio → Historial → tarjeta de la salida (camino real) */
await p.click('.hq [data-h="hist"]');await p.waitForTimeout(600);await p.click('.tlc[data-card="A"] .tlh');await p.waitForTimeout(1200);
ok(await p.isVisible('#rv'),'se abre la ficha de la salida');
await p.click('#rvTabs [data-sec="mc"]');await p.waitForTimeout(700);
const st=()=>p.evaluate(()=>{const s=document.querySelector('#rvs-mc');return {chips:[...s.querySelectorAll('[data-mc]')].map(b=>b.textContent+(b.getAttribute('aria-pressed')==='true'?'+':'-')),ln:[...s.querySelectorAll('path[data-ln]')].map(x=>x.dataset.ln),bg:!!s.querySelector('svg path[fill="#9aa3ae"]')}});
let s=await st();ok(s.chips.join(' ')==='Desnivel+ Velocidad+ FC+ Cadencia- Potencia+','botones con las 5 series (Cadencia apagada al inicio): '+s.chips.join(' '));
ok(s.bg&&s.ln.join()==='v,hr,pw','desnivel de fondo y líneas de velocidad, FC y potencia: '+s.ln.join());
await p.screenshot({path:OUT+`mc-${theme}-ficha.png`});
await p.click('#rvs-mc [data-mc="hr"]');await p.click('#rvs-mc [data-mc="cad"]');await p.waitForTimeout(300);s=await st();
ok(s.ln.join()==='v,cad,pw'&&/FC-/.test(s.chips.join(' ')),'apagar FC y encender Cadencia: '+s.ln.join());
await p.click('#rvs-mc [data-mc="e"]');await p.waitForTimeout(200);s=await st();ok(!s.bg,'apagar el desnivel quita el fondo');await p.click('#rvs-mc [data-mc="e"]');await p.waitForTimeout(200);
ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('salidas-bici-graf-combinado')).hr===false),'la elección queda guardada');
ok(await p.evaluate(()=>__t.load()[0].act.pts.length>500&&!('mc' in __t.load()[0])),'la salida no se modifica');
/* doble toque → mapa a pantalla completa con el gráfico combinado */
const bx=await p.locator('#rvs-mc svg[data-k="mc"]').boundingBox();await p.mouse.click(bx.x+bx.width/2,bx.y+bx.height/2);await p.waitForTimeout(80);await p.mouse.click(bx.x+bx.width/2,bx.y+bx.height/2);await p.waitForTimeout(900);
ok(await p.evaluate(()=>document.querySelector('#rv').classList.contains('full')&&document.querySelector('#rvSel').value==='mc'),'doble toque abre el mapa con el gráfico combinado');
ok(await p.evaluate(()=>document.querySelectorAll('#rvMcB [data-mc]').length===5&&[...document.querySelectorAll('#rvChart path[data-ln]')].map(x=>x.dataset.ln).join()==='v,cad,pw'),'el panel tiene los mismos botones y series');
const cb=await p.locator('#rvChart').boundingBox();await p.mouse.move(cb.x+cb.width*.5,cb.y+cb.height/2);await p.waitForTimeout(250);
const rd=(await p.textContent('#rvPan .rvinfo')).trim(),dup=(await p.textContent('#rvPan .rvch .chh small')).trim();
ok(/Velocidad 10,[78] km\/h/.test(rd)&&/Cadencia 70 rpm/.test(rd)&&/Potencia 260 W/.test(rd)&&!/km [78],/.test(dup)&&!/Velocidad/.test(dup),'lectura del punto una sola vez: «'+rd+'» (arriba: «'+dup+'»)');
ok(await p.evaluate(()=>!!document.querySelector('#rvMap .leaflet-marker-pane *, #rvMap path.leaflet-interactive')&&__t.rvMap.hasLayer(__t.rvMap._cm)),'el punto queda marcado en el mapa');
await p.click('#rvMcB [data-mc="hr"]');await p.waitForTimeout(250);ok(await p.evaluate(()=>[...document.querySelectorAll('#rvChart path[data-ln]')].map(x=>x.dataset.ln).join()==='v,hr,cad,pw'),'encender FC desde el panel');
await p.screenshot({path:OUT+`mc-${theme}-mapa.png`});await p.close()}
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
