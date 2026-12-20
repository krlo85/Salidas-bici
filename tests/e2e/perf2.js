/* Regresión · BiciCleteam Performance, Módulo 1 (panel de rendimiento): indicadores, evolución anual, salidas del período
   (ordenar, abrir, elegir y comparar), colores oficiales por métrica (claro y oscuro), extensiones y error controlado.
   Recorre el camino real: barra inferior → Salidas → Rendimiento. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
const errs=[],fail=m=>errs.push(m),ok=(c,m)=>{if(!c)fail('Error: '+m)};
async function seed(p){await p.evaluate(async()=>{
  const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const mk=(id,daysAgo,km,movMin,up,hr)=>{const d=new Date();d.setDate(d.getDate()-daysAgo);d.setHours(8,30,0,0);const t0=d.getTime()/1000,n=60,pts=[];
    for(let i=0;i<n;i++){const t=i/(n-1);pts.push([-33.43+t*0.01*km/5,-70.65+t*0.02*km/5,560+up/2*Math.sin(t*3),t0+t*movMin*60,hr?hr+Math.round(10*Math.sin(i)):undefined])}
    return {id,name:'Salida '+id,date:ymd(d),time:'08:30',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km,up,
      act:{pts,dist:km*1000,moving:movMin*60,elapsed:Math.round(movMin*60*1.15),up,max:Math.round(km/(movMin/60)*1.6*10)/10,start:d.getTime(),upv:2}}};
  const L=[mk('a',0,32,75,420,140),mk('b',2,55,130,900),mk('c',6,20,50,150,150),mk('d',9,80,200,1400),mk('e',16,40,95,300),mk('f',23,100,260,1800),
    mk('g',30,60,150,700),mk('h',37,25,60,200),mk('i',44,120,330,2200),mk('j',51,45,110,500),mk('k',400,70,180,1000)];
  await __t.storeNow(L)})}
async function openPerf(p){await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#bPerf');await p.waitForTimeout(1200)}
(async()=>{const b=await chromium.launch();
for(const theme of ['claro','oscuro']){
  const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>fail(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))fail('console: '+m.text())});
  await p.addInitScript(t=>{localStorage.setItem('salidas-bici-tema',t)},theme);
  await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);await seed(p);await openPerf(p);
  /* dashboards por sección: cerrados muestran solo el resumen; al tocar se despliega el detalle */
  const secs=await p.$$eval('.psec',S=>S.map(s=>s.dataset.psec+(s.open?'*':'')));console.log(theme,'secciones',secs.join(' '));
  ok(['dist','time','spd','up','act'].every(k=>secs.includes(k)),'dashboards distancia, tiempo, velocidad, desnivel y actividades');
  ok(!(await p.isVisible('#pcW'))&&!(await p.isVisible('#pAct')),'detalle oculto hasta tocar el dashboard');
  ok(/km/.test(await p.textContent('.psec[data-psec=dist] > summary b')),'resumen de distancia con km');
  await p.click('.psec[data-psec=dist] > summary');await p.waitForTimeout(300);ok(await p.isVisible('#pcW'),'al tocar Distancia se ve su gráfico');
  await p.click('[data-pf="90"]');await p.waitForTimeout(600);
  ok(await p.isVisible('#pcW'),'la sección sigue abierta al cambiar el período');
  await p.click('.psec[data-psec=act] > summary');await p.waitForTimeout(300);
  /* indicadores de rendimiento */
  const ind=await p.evaluate(()=>{const c=document.querySelector('.pind');return c?[...c.querySelectorAll('.pk')].map(k=>k.querySelector('small').textContent+'='+k.querySelector('b').textContent).join(' | '):null});
  console.log(theme,'indicadores',ind);ok(ind&&/Semanas con salidas=\d+ de 12/.test(ind)&&/Distancia semanal=/.test(ind)&&/Racha actual=/.test(ind),'tarjeta de indicadores');
  /* evolución anual: un año por fila, año en curso marcado */
  const yr=await p.evaluate(()=>[...document.querySelectorAll('.pyr tbody tr')].map(r=>r.textContent));console.log(theme,'años',JSON.stringify(yr));
  ok(yr.length>=1&&/\*/.test(yr[0]),'tabla anual con año en curso');ok(await p.$('#pcY svg'),'gráfico anual');
  /* salidas del período: 90 días → 10 salidas (k queda fuera) */
  const rows=await p.$$eval('.pact tbody tr',r=>r.length);ok(rows===10,'10 salidas en la tabla: '+rows);
  await p.evaluate(()=>document.querySelector('#pAct').scrollIntoView({block:'start'}));
  await p.click('[data-psort="dist"]');await p.waitForTimeout(150);
  const first=await p.$eval('.pact tbody tr td.pnm',e=>e.textContent);ok(first==='Salida i','orden por km descendente: '+first);
  await p.click('[data-psort="dist"]');await p.waitForTimeout(150);
  const firstAsc=await p.$eval('.pact tbody tr td.pnm',e=>e.textContent);ok(firstAsc==='Salida c','orden por km ascendente: '+firstAsc);
  const hr=await p.$$eval('.pact tbody tr',R=>R.map(r=>r.children[9].textContent));ok(hr.filter(x=>x!=='–').length===2&&hr.includes('–'),'FC media solo donde hay pulso: '+hr);
  ok(await p.$eval('#pCmpSel',e=>e.disabled),'comparar deshabilitado sin selección');
  await p.check('[data-psel="a"]');await p.check('[data-psel="b"]');await p.check('[data-psel="c"]');
  ok(!(await p.$eval('#pCmpSel',e=>e.disabled))&&/\(3\)/.test(await p.textContent('#pCmpSel')),'comparar con 3 elegidas');
  await p.screenshot({path:OUT+`perf2-tabla-${theme}.png`});
  await p.click('#pCmpSel');await p.waitForTimeout(500);
  const sel=await p.evaluate(()=>__t.cmSel);ok(JSON.stringify(sel.slice().sort())==='["a","b","c"]','el comparador abre con las 3 elegidas: '+JSON.stringify(sel));
  ok(await p.evaluate(()=>!document.querySelector('#cmw').hidden),'comparador visible');
  await p.evaluate(()=>{document.querySelector('#cmw').hidden=true});
  /* identidad 2026-12: km = distancia (#64748B), velocidad azul (#2585E8), horas gris (#A1A1AA) */
  const col=await p.evaluate(()=>{const bar=document.querySelector('#pcW path[style]'),ink=getComputedStyle(document.body).color;return {bar:bar&&getComputedStyle(bar).fill,ink:getComputedStyle(document.querySelector('#formBox')).getPropertyValue('--perf-c').trim(),inkC:ink}});
  console.log(theme,'colores',JSON.stringify(col));const cv0=await p.evaluate(()=>Object.fromEntries(['pcW','pcH','pcV','pcU','hW'].map(id=>{const e=document.getElementById(id);return [id,e?getComputedStyle(e).getPropertyValue('--perf-c').trim().toUpperCase():null]})));
  ok(cv0.pcW==='#64748B','km por semana con el color de distancia: '+cv0.pcW);ok(cv0.pcH==='#A1A1AA','horas en gris de tiempo: '+cv0.pcH);ok(cv0.pcV==='#2585E8','velocidad azul: '+cv0.pcV);ok(cv0.pcU==='#16A6A0','desnivel turquesa: '+cv0.pcU);
  await p.evaluate(()=>document.querySelector('.pind').scrollIntoView({block:'start'}));await p.waitForTimeout(150);await p.screenshot({path:OUT+`perf2-indicadores-${theme}.png`});
  await p.evaluate(()=>document.querySelector('#pcW').scrollIntoView({block:'start'}));await p.waitForTimeout(150);await p.screenshot({path:OUT+`perf2-graficos-${theme}.png`});
  await p.evaluate(()=>document.querySelector('#pcY').scrollIntoView({block:'start'}));await p.waitForTimeout(150);await p.screenshot({path:OUT+`perf2-anual-${theme}.png`});
  await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:OUT+`perf2-arriba-${theme}.png`});
  await p.click('.bnav [data-tab=home]');await p.waitForTimeout(800);
  const home=await p.evaluate(()=>{const e=document.getElementById('hW');return e&&getComputedStyle(e).getPropertyValue('--perf-c').trim().toUpperCase()});ok(home==='#64748B','Inicio usa el mismo color de distancia: '+home);
  /* extensiones: una tarjeta registrada aparece; una que falla no rompe el panel */
  await p.evaluate(()=>{__t.perfRegister({id:'demo',title:'Módulo futuro',order:1,html:c=>`<p class="note" id="extOk">${c.ok.length} salidas válidas</p>`,after:(c,el)=>{el.dataset.after='1'}});__t.perfRegister({id:'roto',html:()=>{throw new Error('falla a propósito')}})});
  const errN=errs.length;await openPerf(p);
  ok(/salidas válidas/.test(await p.textContent('#extOk')),'extensión visible');ok(await p.$('[data-pext="demo"][data-after="1"]'),'after() de la extensión');ok(!(await p.$('[data-pext="roto"]')),'extensión con error omitida');
  errs.splice(errN);/* el console.error de la extensión rota es esperado */
  /* error controlado: si el cálculo falla, aviso con Reintentar y la app sigue */
  await p.evaluate(()=>{window.__pa=__t.perfActs;__t.perfActs=()=>{throw new Error('prueba')};__t.renderPerf()});
  ok(await p.$('#pRetry'),'aviso de error con Reintentar');await p.evaluate(()=>{__t.perfActs=window.__pa});await p.click('#pRetry');await p.waitForTimeout(400);ok(await p.$('.pind'),'Reintentar vuelve a mostrar el panel');
  errs.splice(errN);await p.close()}
/* sin salidas: estado vacío, sin tarjetas nuevas ni datos inventados */
{const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>fail(e.message));await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);await openPerf(p);
  ok(!(await p.$('.pind'))&&!(await p.$('.pact'))&&/primera salida/.test(await p.textContent('#formBox')),'estado vacío sin indicadores');await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
