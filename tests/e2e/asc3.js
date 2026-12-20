/* Regresión · Módulo 3 Performance: Análisis de Ascensos (pestañas Ascensos / Comparador / Récords), en claro y oscuro.
   Recorre el camino real: barra inferior → Salidas → Progreso → «Análisis de Ascensos». Comprueba colores oficiales, métricas que se
   activan y desactivan, lectura al tocar el perfil, nombre propio, comparador con diferencias y conclusión, y que las salidas no cambian. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m)};
(async()=>{const b=await chromium.launch();
for(const th of ['oscuro','claro']){const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.route(/basemaps|tile\.|fontshare|open-meteo|overpass|mail\.ru/,r=>r.abort());
await p.addInitScript(t=>{localStorage.setItem('salidas-bici-tema',t)},th);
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
await p.click('.bnav [data-tab=mine]');await p.click('#bPerf');await p.waitForTimeout(800);await p.click('.psec[data-psec=up] > summary');await p.click('#pClimbs');await p.waitForTimeout(1500);
ok(/BiciCleteam\s*Performance/i.test(await p.textContent('#clh .clhti small'))&&(await p.textContent('#clh .clhti h3'))==='Análisis de Ascensos','encabezado Performance + título');
ok(await p.isVisible('[data-cltab=cmp]')&&await p.isVisible('[data-cltab=rec]'),'pestañas visibles');
const kp=await p.evaluate(()=>[...document.querySelectorAll('.asck small')].map(x=>x.textContent));ok(JSON.stringify(kp)==='["Tiempo","Desnivel +","Distancia","Pendiente media"]','tarjeta de métricas: '+kp);
/* colores oficiales en el perfil */
const cols=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#clMul path[data-m]')].map(x=>[x.dataset.m,x.getAttribute('stroke').toUpperCase()])));
ok(cols.e==='#269B69'&&cols.v==='#2585E8'&&cols.hr==='#E53945'&&cols.g==='#16A6A0','colores del perfil: '+JSON.stringify(cols));
await p.click('[data-clm=hr]');await p.waitForTimeout(200);ok(!(await p.$('#clMul path[data-m=hr]')),'FC se puede ocultar');
await p.click('[data-clm=cad]');await p.waitForTimeout(200);ok(!!(await p.$('#clMul path[data-m=cad]')),'cadencia se puede mostrar');await p.click('[data-clm=hr]');await p.click('[data-clm=cad]');
await p.evaluate(()=>document.querySelector('#clMul').scrollIntoView({block:'center'}));const bb=await (await p.$('#clMul')).boundingBox();await p.mouse.click(bb.x+bb.width*.4,bb.y+bb.height/2);await p.waitForTimeout(200);
const rd=await p.textContent('.ascread');ok(/km \d/.test(rd)&&/Altitud/.test(rd)&&/Velocidad/.test(rd)&&/ppm/.test(rd),'lectura al tocar: '+rd);
await p.screenshot({path:OUT+`asc3-perfil-${th}.png`});
const ef=await p.evaluate(()=>[...document.querySelectorAll('.asct small')].slice(0,6).map(x=>x.textContent));ok(ef.join('|')==='Velocidad media|FC media|Altitud final|Cadencia media|Potencia media|VAM','análisis del esfuerzo: '+ef);
ok(/W\/kg: falta tu peso/.test(await p.textContent('.ascts')),'sin peso no se calcula W/kg');
ok(await p.isVisible('.asccmp'),'comparar intentos');ok(/Récord|Sin récord/.test(await p.textContent('.asccmp')),'récord o aviso');
/* nombre propio */
await p.click('#clNmB');await p.fill('#clNmI','Cuesta de prueba');await p.click('#clNmF button');await p.waitForTimeout(500);
ok((await p.textContent('#clNmT'))==='Cuesta de prueba','nombre propio guardado');ok(/Cuesta de prueba/.test(await p.textContent('#clGSel')),'nombre en el selector');
/* historial: elegir otro intento */
const n0=await p.textContent('.asck b');await p.evaluate(()=>document.querySelectorAll('.asch2 [data-clatt]')[1].scrollIntoView({block:'center'}));await p.click('.asch2 li:nth-child(2) [data-clatt]');await p.waitForTimeout(500);
ok((await p.textContent('.asck b'))!==n0,'otro intento del historial cambia la ficha');
/* comparador */
await p.evaluate(()=>document.querySelector('#clh').scrollTop=0);await p.click('[data-cltab=cmp]');await p.waitForTimeout(800);
ok((await p.$$('.ascsum .card')).length===2,'dos intentos elegidos por defecto');ok(!!(await p.$('#clOv path')),'perfil superpuesto');
const tb=await p.evaluate(()=>[...document.querySelectorAll('.asctb tbody th')].map(x=>x.textContent.trim()));ok(tb[0]==='Tiempo'&&tb.includes('Velocidad media')&&tb.includes('FC media')&&tb.includes('Desnivel +'),'tabla de diferencias: '+tb);
ok((await p.$$('.ascsec div')).length===5,'5 sectores');const cc=await p.textContent('.asccon p');ok(/mejoraste|tardaste|repetiste|no son del todo comparables/.test(cc),'conclusión: '+cc);
await p.evaluate(()=>document.querySelector('.asctb').scrollIntoView({block:'start'}));await p.screenshot({path:OUT+`asc3-comparador-${th}.png`});
/* récords */
await p.evaluate(()=>document.querySelector('#clh').scrollTop=0);await p.click('[data-cltab=rec]');await p.waitForTimeout(600);ok((await p.$$('#clhB .recs .rec')).length>=3,'récords globales');ok(/Evolución anual/.test(await p.textContent('#clhB')),'evolución anual');
ok(await p.evaluate(()=>JSON.stringify(__t.load())===localStorage.getItem('t-orig')),'las salidas no cambian');
await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
