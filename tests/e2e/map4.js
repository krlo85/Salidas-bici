/* Regresión · Módulo 4 (Rutas y navegación): mapa claro sobrio sin «Oscuro», encuadre al abrir una ruta, zoom con botones,
   filtros y duplicar en Planificadas, navegación con tramo completado, posición (precisión, rumbo, señal), seguimiento
   y un solo GPS compartido con el ciclocomputador. Teselas simuladas (este entorno no llega a los servidores de mapas). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const fs=require('fs'),TILE=fs.readFileSync(require('path').join(__dirname,'..','lib','fixtures','tile.png'));
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
async function page(b,theme,init){const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
  const tiles=[];await p.route(/(tile|basemaps|cartocdn|arcgisonline|opentopomap|cyclosm)[^/]*\/.*\.png/,r=>{tiles.push(r.request().url());r.fulfill({body:TILE,contentType:'image/png'})});await p.route(/api\.mapbox\.com\/styles\//,r=>{tiles.push(r.request().url());r.fulfill({body:TILE,contentType:'image/png'})});p.tiles=tiles;
  await p.addInitScript(([t,i])=>{localStorage.setItem('salidas-bici-tema',t);if(i)Object.entries(i).forEach(([k,v])=>localStorage.setItem(k,v));
    /* GPS del navegador simulado: cuenta cuántas capturas se abren y deja enviar posiciones */
    window.__gps={n:0,cb:null};navigator.geolocation.watchPosition=(ok)=>{window.__gps.n++;window.__gps.cb=ok;return 7};navigator.geolocation.clearWatch=()=>{};
    navigator.geolocation.getCurrentPosition=()=>{}},[theme,init]);
  await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);return p}
async function seed(p){await p.evaluate(async()=>{const mk=(id,name,lat0,km,up,date)=>{const tr=[];for(let i=0;i<80;i++)tr.push([lat0+i*0.0004,-70.65+Math.sin(i/9)*0.004,500+i]);
    return {id,name,date:date||'',time:'',sport:'ruta',spd:25,done:false,km,up,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[79][0],lng:tr[79][1],name:''}],imported:true,track:tr,seg:[],samples:tr.map((q,i)=>({d:i*44,lat:q[0],lng:q[1],e:q[2]}))}};
  await __t.storeNow([mk('r1','Yerba loca',-33.43,3.5,60),mk('r2','Farellones',-33.20,45,1600),mk('r3','Costanera',-33.60,120,300,'2027-01-10')])});
  await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600)}
(async()=>{const b=await chromium.launch();
/* 1. mapa: sin «Oscuro» ni CARTO, Mapbox por defecto, preferencia antigua migrada, claro también con la app en modo oscuro */
{const p=await page(b,'oscuro',{'salidas-bici-capa':'Oscuro'});
  const s=await p.evaluate(()=>({base:__t.baseName,names:Object.keys(__t.layers),saved:localStorage.getItem('salidas-bici-capa'),bg:getComputedStyle(document.querySelector('#map')).backgroundColor,inv:[...document.querySelectorAll('#map img')].some(i=>getComputedStyle(i).filter!=='none')}));
  ok(!s.names.includes('Oscuro')&&s.names[0]==='Mapa','capas sin «Oscuro»: '+s.names.join(', '));ok(s.base==='Mapa'&&!s.saved,'«Oscuro» guardado pasa a «Mapa» (Mapbox)');
  ok(s.bg==='rgb(238, 240, 234)','fondo del mapa claro en modo oscuro: '+s.bg);ok(!s.inv,'teselas sin filtro de inversión');
  await p.click('.bnav [data-tab=plan]');await p.waitForTimeout(600);ok(p.tiles.some(u=>/api\.mapbox\.com\/styles\/v1\/mapbox\/outdoors-v12/.test(u))&&!p.tiles.some(u=>/cartocdn/.test(u)),'teselas de Mapbox, sin CARTO');
  await p.click('#bLayers');await p.waitForTimeout(300);const L=await p.$$eval('#lgrid button span',x=>x.map(e=>e.textContent));ok(L.join()==='Mapa,Calles,Ciclovías,Topográfico,Satélite','selector: '+L.join(', '));
  await p.click('#lgrid [data-l="Ciclovías"]');await p.waitForTimeout(200);ok(await p.evaluate(()=>__t.baseName==='Ciclovías'&&localStorage.getItem('salidas-bici-capa')==='Ciclovías'),'cambiar a Ciclovías y recordarlo');
  await p.click('#lgrid [data-l="Mapa"]');await p.waitForTimeout(200);await p.click('#lClose');
  const z0=await p.evaluate(()=>__t.map.getZoom());await p.click('#zIn');await p.waitForTimeout(400);const z1=await p.evaluate(()=>__t.map.getZoom());await p.click('#zOut');await p.waitForTimeout(400);
  ok(z1===z0+1&&await p.evaluate(()=>__t.map.getZoom())===z0,'zoom con botones');
  ok(await p.evaluate(()=>{const t=__t.tKey('https://c.basemaps.cartocdn.com/rastertiles/voyager/14/1/2@2x.png');return t==='https://a.basemaps.cartocdn.com/rastertiles/voyager/14/1/2.png'}),'sin señal, la tesela @2x usa la guardada normal');
  await p.close()}
/* 2. Planificadas: filtros, cercanía, duplicar; abrir una ruta la encuadra (antes zoom 20 con el mapa oculto) */
{const p=await page(b,'claro');await seed(p);await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(500);
  const names=()=>p.$$eval('#rides .pr .t',x=>x.map(e=>e.textContent));ok((await names()).length===3,'3 rutas');
  /* filtros plegados: una sola línea, y el buscador de Cronología no aparece aquí (2026-12-25) */
  ok(!(await p.isVisible('#tlQ'))&&!(await p.isVisible('#plKm'))&&!(await p.isVisible('#plCnt')),'un solo buscador y filtros plegados');
  const top=await p.evaluate(()=>document.querySelector('#rides .pr').getBoundingClientRect().top-document.querySelector('#segP').getBoundingClientRect().bottom);ok(top<100,'la primera ruta queda a '+Math.round(top)+' px de las pestañas');
  await p.click('#plFb');await p.screenshot({path:OUT+'filtros.png'});
  await p.selectOption('#plKm','30-60');await p.waitForTimeout(150);ok((await names()).join()==='Farellones','filtro 30–60 km');ok((await p.textContent('#plFn'))==='1'&&/1 de 3 rutas/.test(await p.textContent('#plCnt')),'el botón avisa 1 filtro puesto y el conteo');await p.click('#plFb');ok(!(await p.isVisible('#plKm'))&&await p.isVisible('#plFn'),'al plegar sigue avisando');await p.click('#plClr');await p.waitForTimeout(100);ok((await names()).length===3&&!(await p.isVisible('#plFn')),'«Quitar filtros»');await p.click('#plFb');await p.selectOption('#plKm','');
  await p.selectOption('#plUp','1500-1e9');await p.waitForTimeout(150);ok((await names()).join()==='Farellones','filtro > 1.500 m');await p.selectOption('#plUp','');
  await p.selectOption('#plDf','h');await p.waitForTimeout(150);ok((await names()).join()==='Farellones,Costanera'||(await names()).join()==='Costanera,Farellones','filtro Difícil: '+(await names()).join());
  await p.selectOption('#plDf','f');await p.waitForTimeout(150);ok((await names()).join()==='Yerba loca','filtro Fácil');await p.selectOption('#plDf','');
  await p.evaluate(()=>__t.map.setView([-33.59,-70.65],12));await p.click('#plNear');await p.waitForTimeout(150);ok((await names())[0]==='Costanera','más cercana al centro del mapa primero: '+(await names()).join());await p.click('#plNear');
  await p.click('#plFb');await p.screenshot({path:OUT+'filtros0.png'});await p.click('#segH');await p.waitForTimeout(200);ok(await p.isVisible('#tlQ')&&!(await p.isVisible('#plQ'))&&await p.isVisible('#tlImp'),'Cronología: solo su buscador');await p.screenshot({path:OUT+'filtros-cron.png'});await p.click('#segP');await p.waitForTimeout(200);
  await p.click('.pr .tlmore[data-menu="r1"]');await p.waitForTimeout(200);await p.click('.tlpop button:has-text("Duplicar ruta")');await p.waitForTimeout(500);
  const d=await p.evaluate(()=>__t.load().filter(r=>/Yerba loca/.test(r.name)).map(r=>({n:r.name,id:r.id,tr:r.track.length,date:r.date})));
  ok(d.length===2&&d.some(x=>x.n==='Yerba loca (copia)'&&x.tr===80&&!x.date)&&new Set(d.map(x=>x.id)).size===2,'duplicar: copia con id nuevo y la original intacta');
  await p.evaluate(()=>__t.openRide('r1'));await p.waitForTimeout(600);const z=await p.evaluate(()=>({z:__t.map.getZoom(),in:__t.map.getBounds().contains(__t.L.latLngBounds(__t.track.map(q=>[q[0],q[1]])))}));
  ok(z.z<19&&z.in,'abrir una ruta la encuadra completa (zoom '+z.z+')');await p.screenshot({path:OUT+'map4-plan.png'});await p.close()}
/* 3. navegación: un solo GPS, tramo completado, precisión, rumbo, señal, seguimiento, ciclocomputador con la misma fuente */
for(const theme of ['claro','oscuro']){const p=await page(b,theme);await seed(p);await p.evaluate(()=>__t.openRide('r1'));await p.waitForTimeout(500);
  await p.evaluate(()=>__t.startNav());await p.waitForTimeout(500);
  ok(await p.evaluate(()=>__gps.n)===1,theme+': una sola captura GPS al navegar');
  const send=(i,acc,spd)=>p.evaluate(([i,acc,spd])=>{const q=__t.track[i];__gps.cb({coords:{latitude:q[0],longitude:q[1],accuracy:acc,speed:spd,heading:null,altitude:500}})},[i,acc,spd]);
  for(let i=0;i<=30;i+=2){await send(i,8,6);await p.waitForTimeout(30)}
  let s=await p.evaluate(()=>{const el=__t.meM.getElement(),dl=__t.nav.doneL;return {pts:__t.nav.rec.pts.length,cls:el.className,gps:el.dataset.gps,acc:!!__t.nav.accC,done:dl?dl.getLatLngs().length:0,col:dl&&getComputedStyle(dl.getElement()).stroke,d:Math.round(__t.nav.d)}});
  ok(s.pts===16,theme+': 16 posiciones → 16 puntos grabados, sin duplicar ('+s.pts+')');ok(s.done>10&&s.d>1000,theme+': tramo completado dibujado ('+s.done+' puntos, '+s.d+' m)');
  ok(s.col==='rgb(139, 146, 156)',theme+': tramo completado gris: '+s.col);ok(/mehdg/.test(s.cls)&&/mesm/.test(s.cls)&&s.gps==='ok',theme+': marcador con rumbo, deslizamiento y señal ok');ok(!s.acc,theme+': precisión 8 m → sin círculo');
  await send(31,35,0);s=await p.evaluate(()=>({acc:__t.nav.accC&&Math.round(__t.nav.accC.getRadius()),cls:__t.meM.getElement().className}));ok(s.acc===35&&!/mehdg/.test(s.cls),theme+': detenido con precisión 35 m → círculo y punto sin flecha');
  await send(31,80,0);ok(await p.evaluate(()=>__t.meM.getElement().dataset.gps)==='weak',theme+': precisión 80 m → señal débil');
  await p.evaluate(()=>{__t.nav.fixT=Date.now()-25000;__t.meSig()});ok(await p.evaluate(()=>__t.meM.getElement().dataset.gps)==='lost',theme+': 25 s sin posición → sin señal');
  await send(32,8,6);ok(await p.evaluate(()=>__t.meM.getElement().dataset.gps)==='ok',theme+': vuelve la señal');
  /* seguimiento: arrastrar lo apaga y Centrar se destaca; tocar Centrar lo vuelve a activar */
  const mb=await (await p.$('#map')).boundingBox();await p.mouse.move(mb.x+mb.width/2,mb.y+250);await p.mouse.down();await p.mouse.move(mb.x+mb.width/2+80,mb.y+330,{steps:6});await p.mouse.up();await p.waitForTimeout(200);
  ok(await p.evaluate(()=>!__t.nav.follow&&document.querySelector('#nCenter').classList.contains('pri')),theme+': explorar el mapa apaga el seguimiento');
  await p.screenshot({path:OUT+`map4-nav-libre-${theme}.png`});
  await p.click('#nCenter');await p.waitForTimeout(300);ok(await p.evaluate(()=>__t.nav.follow&&!document.querySelector('#nCenter').classList.contains('pri')),theme+': Centrar vuelve a seguir');
  /* ciclocomputador: misma fuente, sin otra captura; cambiar de pantalla no corta la grabación */
  await p.evaluate(()=>__t.ccOpen());await p.waitForTimeout(300);await send(34,8,6);await p.evaluate(()=>__t.ccClose());await p.waitForTimeout(200);await send(36,8,6);
  s=await p.evaluate(()=>({n:__gps.n,pts:__t.nav.rec.pts.length}));ok(s.n===1&&s.pts===20,theme+': ciclocomputador y mapa con el mismo GPS; la posición repetida no se graba dos veces ('+s.n+' captura, '+s.pts+' puntos)');
  await p.click('.bnav [data-tab=mine]').catch(()=>{});await p.waitForTimeout(200);await send(38,8,6);ok(await p.evaluate(()=>!!__t.nav&&__t.nav.rec.pts.length===21),theme+': la grabación sigue al cambiar de pantalla');
  await p.screenshot({path:OUT+`map4-nav-${theme}.png`});
  await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
