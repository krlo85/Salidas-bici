const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.evaluate(async()=>{
  /* perfil: tramos [largo m, pendiente %, velocidad m/s, pulso] */
  const mk=(id,name,date,tr,lon0,seed)=>{let r=seed;const rnd=()=>{r=(r*9301+49297)%233280;return r/233280};const pts=[];let la=-33.40,e=600,t=Date.parse(date+'T12:00:00Z')/1000,step=20;
    tr.forEach(([L,g,v,hr,wave])=>{for(let x=0;x<L;x+=step){la+=step/111320;e+=g/100*step;const w=wave?wave*Math.sin(x/120):0;t+=step/v;pts.push([+la.toFixed(6),lon0,Math.round((e+w+(rnd()-.5)*6)*10)/10,Math.round(t),hr,85,v>4?150:230])}});
    pts.splice(Math.floor(pts.length/3),0,[pts[Math.floor(pts.length/3)][0]+0.005,lon0+0.004,600,pts[Math.floor(pts.length/3)][3],140,85,200]);/* salto de GPS */
    let dist=0;for(let i=1;i<pts.length;i++){const dl=(pts[i][0]-pts[i-1][0])*111320;dist+=Math.abs(dl)<250?Math.abs(dl):0}
    return {id,name,date,time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:dist/1000,up:0,act:{dist,moving:pts[pts.length-1][3]-pts[0][3],elapsed:0,up:0,start:pts[0][3]*1000,pts,upv:2}}};
  const A=[[5000,0,8,120],[1200,6,4,150],[5000,0,7,130,8],[8000,7,3,160],[300,12,2.2,170],[1000,7,3,160],[6000,-6,12,110]];
  const B=[[5000,0,8,120],[1200,6,4.5,150],[5000,0,7,130,8],[8000,7,3.5,158],[300,12,2.6,168],[1000,7,3.5,158],[6000,-6,12,110]];
  const C=[[3000,0,8,120],[4000,4,4,145],[4000,-4,10,110]];
  await __t.storeNow([mk('A','Salida A','2026-11-20',A,-70.6,1),mk('B','Salida B','2026-12-05',B,-70.6,7),mk('C','Salida C','2026-12-01',C,-70.4,3)]);
  localStorage.setItem('t-orig',JSON.stringify(__t.load()))});
await p.reload();await p.waitForTimeout(1200);
const det=await p.evaluate(()=>['A','B','C'].map(id=>{const r=__t.load().find(x=>x.id===id);return id+': '+__t.clForRide(r).map(c=>`#${c.n} ${c.k}:${['Fácil','Moderada','Exigente','Muy exigente','Extrema'][c.k]} km${(c.s/1000).toFixed(1)} ${Math.round(c.len)}m +${Math.round(c.gain)}m ${c.avg.toFixed(1)}% máx${Math.round(c.max)}% t=${c.t} v=${c.v&&c.v.toFixed(1)} vmax=${c.vmax&&c.vmax.toFixed(1)} VAM=${c.vam} FC=${c.hr}/${c.hrm} cad=${c.cad} pw=${c.pw} I=${c.I.toFixed(2)}`).join(' | ')}));
console.log('1-6 detección:\n  '+det.join('\n  '));
console.log('   esperado subida larga A: ~9.300 m, ~650 m (8 km×7 % + 300 m×12 % + 1 km×7 %), máx ≈12 %, t≈(8000+1000)/3+300/2,2≈3.136 s, VAM≈746 m/h');
// umbrales configurables
await p.evaluate(()=>{__t.clCfg.minLen=1500});console.log('   largo mínimo 1.500 m → A:',await p.evaluate(()=>__t.clForRide(__t.load().find(x=>x.id==='A')).length),'subida(s)');await p.evaluate(()=>{__t.clCfg.minLen=500});
// 7, 10: históricas, sin duplicados al reprocesar
const all1=await p.evaluate(async()=>(await __t.clAll()).length),all2=await p.evaluate(async()=>(await __t.clAll()).length);
console.log('7/10 historial: subidas',all1,'| al reprocesar',all2,'| caché por salida',await p.evaluate(()=>Object.keys(__t.CLC).join(',')),'| salidas sin cambios:',await p.evaluate(()=>JSON.stringify(__t.load())===localStorage.getItem('t-orig')));
// 9 segmentos repetidos
console.log('9 segmentos: grupos con repeticiones',await p.evaluate(async()=>__t.clGroups(await __t.clAll()).filter(g=>g.length>1).map(g=>g.map(c=>c.rid+'#'+c.n).join('=')).join(' ; ')),'| la de C no se junta con A:',await p.evaluate(async()=>{const L=await __t.clAll();const a=L.find(c=>c.rid==='A'&&c.len>5000),c=L.find(c=>c.rid==='C');return !__t.clSame(a,c)}));
// interfaz: historial, récords, filtros, comparación
await p.click('.bnav [data-tab=mine]');await p.click('#bPerf');await p.waitForTimeout(800);await p.click('.psec[data-psec=up] > summary');await p.click('#pClimbs');await p.waitForTimeout(1200);
/* Módulo 3: récords y repetidas en la pestaña «Récords»; lista, filtros y comparación libre en «Ascensos» */
await p.click('[data-cltab=rec]');await p.waitForTimeout(500);
console.log('9 récords:',await p.evaluate(()=>[...document.querySelectorAll('#clhB .recs .rec')].map(b=>b.innerText.replace(/\n/g,' ')).join(' || ')));
console.log('   repetidas:',await p.evaluate(()=>[...document.querySelectorAll('.clrep li')].map(l=>l.innerText.replace(/\n/g,' ')).join(' || ')));
await p.screenshot({path:OUT+'cl1.png'});
await p.click('[data-cltab=asc]');await p.waitForTimeout(800);
await p.click('[data-clf="gain:c"]');await p.waitForTimeout(300);console.log('   filtro desnivel 300–600:',await p.evaluate(()=>document.querySelectorAll('.clall li').length),'| todas:',await p.evaluate(()=>{return 1}));await p.click('[data-clf="gain:"]');await p.waitForTimeout(200);
// 8 comparar: las dos repeticiones y luego con la de C
const ids=await p.evaluate(()=>[...document.querySelectorAll('[data-cls]')].map(x=>x.dataset.cls));
await p.check(`[data-cls="A|1"]`);await p.check(`[data-cls="B|1"]`);await p.click('#clCmp');await p.waitForTimeout(400);
console.log('8 comparar A y B (misma subida):',await p.textContent('#clCmpBox .note'),'|',await p.evaluate(()=>[...document.querySelectorAll('#clCmpBox tr')].slice(6,9).map(r=>r.innerText.replace(/\t/g,' ')).join(' / ')));
await p.screenshot({path:OUT+'cl2.png'});
await p.check(`[data-cls="C|0"]`);await p.click('#clCmp');await p.waitForTimeout(300);console.log('   + subida de C (distinta):',await p.textContent('#clCmpBox .note'));
// 5/11 ficha con mapa y perfil (módulo 5)
await p.click('[data-cltab=rec]');await p.waitForTimeout(500);await p.click('.clrep button');await p.waitForTimeout(1200);
console.log('ficha:',await p.textContent('#clT'),'|',await p.textContent('#clS'),'| gráficos con datos',await p.evaluate(()=>[...document.querySelectorAll('#clB .ch')].filter(c=>!c.hidden).map(c=>c.querySelector('b').textContent).join(',')),'| perfil por pendiente (colores):',await p.evaluate(()=>new Set([...document.querySelectorAll('#clPr path[fill]')].map(x=>x.getAttribute('fill'))).size),'| veces en el segmento',await p.evaluate(()=>document.querySelectorAll('.cllist li').length));
/* pedido del usuario 2026-12-20: la cuesta de fondo en los gráficos de la ficha de la subida (velocidad, pulso, cadencia, potencia), detrás del dato */
{const g=await p.evaluate(()=>[...document.querySelectorAll('#clB .ch')].filter(c=>!c.hidden&&c.querySelector('svg[data-k]')&&c.querySelector('svg[data-k]').dataset.k!=='e').map(c=>{const sv=c.querySelector('svg[data-k]'),bg=sv.querySelector('path.bge'),ps=[...sv.querySelectorAll('path')];
  return {k:sv.dataset.k,bg:!!bg,atras:!!bg&&ps.indexOf(bg)<ps.length-1}}));console.log('   cuesta de fondo:',JSON.stringify(g));
 if(g.length<3||!g.every(x=>x.bg&&x.atras))errs.push('Error: falta la cuesta de fondo en los gráficos de la subida '+JSON.stringify(g))}
/* «Veces que subiste este segmento»: la fila de esta salida (resaltada) ocupa todo el ancho, como las demás (antes la clase «me»
   del ícono de posición la dejaba en 30×30 px y el texto se montaba; reporte del usuario 2026-12-22) */
{const L=await p.evaluate(()=>[...document.querySelectorAll('#clB .cllist li')].map(li=>({me:li.classList.contains('clme'),w:Math.round(li.getBoundingClientRect().width),h:Math.round(li.getBoundingClientRect().height)})));
 console.log('   veces que subiste:',JSON.stringify(L));if(!L.length||!L.some(x=>x.me)||!L.every(x=>x.w>=300&&x.h<=40&&x.h>=20))errs.push('Error: filas de «Veces que subiste» mal armadas '+JSON.stringify(L))}
await p.screenshot({path:OUT+'cl3.png'});await p.evaluate(()=>document.querySelector('#clf').scrollTop=600);await p.waitForTimeout(200);await p.screenshot({path:OUT+'cl4.png'});
await p.click('#clBack');await p.click('#clhBack');
// vista de la salida: sección Subidas, mapa resaltado, popup «ver subida»
await p.evaluate(()=>__t.viewRide('A'));await p.waitForTimeout(1200);
console.log('vista salida: pestaña Subidas',await p.evaluate(()=>[...document.querySelectorAll('#rvTabs button')].map(b=>b.textContent).join(',')),'| líneas resaltadas',await p.evaluate(()=>document.querySelectorAll('#rvMap path.leaflet-interactive').length));
await p.click('[data-clrv="1"]');await p.waitForTimeout(800);console.log('   tocar subida 2 → ficha:',await p.textContent('#clT'),'| siguiente deshabilitado:',await p.evaluate(()=>document.querySelector('#clNext').disabled));await p.click('#clPrev');await p.waitForTimeout(600);console.log('   anterior →',await p.textContent('#clT'));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
