/* Regresión · identidad de las referencias (decisiones del usuario 2026-12-20): modo claro por defecto, barra inferior
   Inicio · Rutas · Navegar · Performance · Historial con Ajustes en el engranaje, y la hoja inferior de la ficha de salida
   a pantalla completa como la referencia «Navegación en ruta» (4 datos, perfil gris con la subida en naranjo, botón Exportar GPX).
   Falla con el código anterior. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},colorScheme:'dark'});p.on('pageerror',e=>errs.push(e.message));
await p.route(/fontshare|open-meteo|overpass|mail\.ru|tile|arcgis|opentopo|cyclosm/,r=>r.abort());
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
ok(await p.evaluate(()=>document.documentElement.classList.contains('light')),'sin preferencia guardada (y el teléfono en oscuro): modo claro');
await p.evaluate(async()=>{const pts=[];let la=-33.40,e=600,t=Date.parse('2026-12-01T12:00:00Z')/1000;
  [[5000,0,8,120],[8000,7,3,160],[3000,0,8,125],[4000,-5,9,120],[3000,5,4,150],[3000,0,8,125]].forEach(([L,g,v,hr])=>{for(let x=0;x<L;x+=20){la+=20/111320;e+=g/100*20;t+=20/v;pts.push([+la.toFixed(6),-70.6,Math.round(e*10)/10,Math.round(t),hr,85,200])}});
  let dist=0;for(let i=1;i<pts.length;i++)dist+=(pts[i][0]-pts[i-1][0])*111320;
  await __t.storeNow([{id:'A',name:'San Cristóbal 19/12',date:'2026-12-19',time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:dist/1000,up:0,act:{dist,moving:pts[pts.length-1][3]-pts[0][3],elapsed:0,up:710,start:pts[0][3]*1000,pts,upv:2}}])});
await p.reload();await p.waitForTimeout(1200);
const labs=await p.$$eval('.bnav button',x=>x.map(e=>e.innerText.trim()));ok(labs.join()==='Inicio,Rutas,Navegar,Performance,Historial','barra: '+labs.join(' · '));
ok(await p.isVisible('#bSet'),'engranaje de Ajustes visible en Inicio');
await p.click('#bSet');await p.waitForTimeout(400);ok(await p.evaluate(()=>!document.querySelector('#tab-set').hidden),'el engranaje abre Ajustes');
await p.click('#bPerf');await p.waitForTimeout(800);
ok(await p.evaluate(()=>document.body.dataset.seg==='prog'&&/Panel de rendimiento/.test(document.querySelector('#formBox').innerText)),'Performance abre el panel de rendimiento');
ok(!(await p.isVisible('#tlQ'))&&!(await p.isVisible('#plQ'))&&!(await p.isVisible('#segH')),'Performance no repite el buscador ni las pestañas del Historial');
ok(await p.evaluate(()=>document.querySelector('#bPerf').hasAttribute('aria-current')&&document.querySelector('#secT').textContent==='Performance'),'Performance marcado y con su título');
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(500);ok(await p.evaluate(()=>document.body.dataset.seg!=='prog'&&!document.querySelector('#rides').hidden),'Historial muestra las salidas');
await p.evaluate(()=>__t.viewRide('A'));await p.waitForTimeout(900);
{const g=await p.evaluate(()=>{const e=document.querySelector('#rvs-e svg[data-k]');return{or:e.querySelectorAll('path[stroke="var(--orange)"]').length,bands:[...e.querySelectorAll('path[opacity=".4"]')].length}});
 ok(g.or===2&&g.bands===0,'perfil de la ficha: gris con TODAS las subidas en naranjo (2), sin bandas de colores ('+JSON.stringify(g)+')')}
await p.click('#rvs-e button.rvsh2');await p.waitForTimeout(800);
const r=await p.evaluate(()=>({labs:[...document.querySelectorAll('#rvSum span')].map(s=>s.textContent),t:document.querySelector('#rvPT').textContent,
  orange:document.querySelectorAll('#rvChart path[stroke="var(--orange)"]').length,pill:/Subida \d/.test(document.querySelector('#rvChart').textContent),
  btn:[...document.querySelectorAll('#rvPan .rvpb button')].filter(b=>!b.hidden).map(b=>b.textContent.trim())}));
console.log(JSON.stringify(r));
ok(r.labs.join()==='Distancia,Tiempo,Desnivel,Pendiente prom.','4 datos con etiqueta: '+r.labs.join(', '));ok(r.t==='San Cristóbal 19/12','nombre de la salida en la hoja');
const mp=await p.evaluate(()=>({w:[...document.querySelectorAll('#rvMap path.leaflet-interactive')].map(e=>+e.getAttribute('stroke-width')),pins:[...document.querySelectorAll('#rvMap .rvpin b')].map(e=>e.textContent),gray:!!document.querySelector('#rvMap .tgray')}));
ok(mp.w.length&&Math.max(...mp.w)<=6,'trazo fino en el mapa (máx. '+Math.max(...mp.w)+' px)');ok(mp.pins.join()==='INICIO,FIN','rótulos '+mp.pins.join(', '));ok(!mp.gray,'mapa en colores (sin filtro gris, pedido del usuario)');
ok(r.orange===2,'todas las subidas en naranjo, no solo la principal (pedido del usuario 2026-12-20): '+r.orange);
ok(await p.evaluate(()=>(document.querySelector('#rvChart').textContent.match(/Subida \d/g)||[]).length)===1,'una sola etiqueta: la subida principal');
ok(r.orange>=1&&r.pill,'perfil gris con la subida en naranjo y rotulada');ok(r.btn.join()==='Exportar GPX','botones (sin «Navegar», quitado el 2026-12-20): '+r.btn.join(', '));
await p.screenshot({path:OUT+'ref1.png'});
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'OK');await b.close()})();
