/* Regresión · «Colorear la ruta» (Mapa › Pendiente / Superficie / Viento), recorrida con toques como en el teléfono.
   Error corregido (2026-12-20): en el teléfono el panel «Mapas» quedaba abierto y tapaba la ruta, así que al elegir un color
   no se veía ningún cambio; además el botón elegido quedaba blanco sobre gris (el :hover se queda pegado tras tocar).
   Ahora el panel se cierra, la ruta queda coloreada con una leyenda sobre el mapa, y si falta el dato se explica por qué.
   BRouter y Open-Meteo simulados (este entorno no llega a esos servidores). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium,devices}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
async function page(b,{surf=true,wind=true}={}){const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.route(/\.png|api\.mapbox|overpass|fontshare|arcgis|nominatim|air-quality/,r=>r.abort());
  /* ruta hacia el norte: primera mitad plana y asfaltada, después empinada, ripio y tierra */
  await p.route(/brouter\.de/,r=>{const ll=new URL(r.request().url()).searchParams.get('lonlats').split('|').map(s=>s.split(',').map(Number));
    const [a,z]=ll,N=120,co=[];for(let i=0;i<N;i++){const f=i/(N-1);co.push([+(a[0]+(z[0]-a[0])*f).toFixed(6),+(a[1]+(z[1]-a[1])*f).toFixed(6),Math.round(500+(i<60?i*0.3:18+(i-60)*5))])}
    const H=['Longitude','Latitude','Elevation','Distance','CostPerKm','ElevCost','TurnCost','NodeCost','InitialCost','WayTags','NodeTags','Time','Energy'];
    const row=(i,t)=>[String(Math.round(co[i][0]*1e6)),String(Math.round(co[i][1]*1e6)),'0','0','0','0','0','0','0',t,'','0','0'];
    const msgs=surf?[H,row(40,'highway=residential surface=asphalt'),row(80,'highway=track tracktype=grade2'),row(N-1,'highway=path surface=dirt')]:[];
    r.fulfill({contentType:'application/json',body:JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',properties:{messages:msgs},geometry:{type:'LineString',coordinates:co}}]})})});
  /* pronóstico: viento de 25 km/h desde el norte → en contra en toda la ruta */
  await p.route(/api\.open-meteo\.com\/v1\/forecast/,r=>{if(!wind)return r.abort();const u=new URL(r.request().url()),n=u.searchParams.get('latitude').split(',').length,t0=new Date();t0.setHours(0,0,0,0);
    const time=[],L=[];for(let h=0;h<24*4;h++){const d=new Date(t0.getTime()+h*36e5);time.push(ymd(d)+'T'+String(d.getHours()).padStart(2,'0')+':00');L.push(h)}
    const one={hourly:{time,temperature_2m:L.map(()=>18),precipitation_probability:L.map(()=>0),wind_speed_10m:L.map(()=>25),wind_direction_10m:L.map(()=>0),uv_index:L.map(()=>3)}};
    r.fulfill({contentType:'application/json',body:JSON.stringify(n>1?Array(n).fill(one):one)})});
  await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
  await p.tap('.bnav [data-tab=plan]');await p.waitForTimeout(600);
  const mb=await (await p.$('#map')).boundingBox();await p.touchscreen.tap(mb.x+mb.width/2,mb.y+mb.height*.6);await p.waitForTimeout(400);
  await p.touchscreen.tap(mb.x+mb.width/2,mb.y+mb.height*.3);await p.waitForFunction(()=>__t.samples.length>1,null,{timeout:10000});await p.waitForTimeout(800);return {p,ctx}}
const cols=p=>p.evaluate(()=>[...new Set(__t.routeG.getLayers().filter(l=>l.options.opacity!==0&&l.options.color!=='#fff').map(l=>l.options.color))]);
async function pick(p,c){await p.tap('#bLayers');await p.waitForTimeout(250);await p.tap(`.cmode [data-c=${c}]`);await p.waitForTimeout(400);
  return p.evaluate(()=>{const lp=document.querySelector('#lpick'),lg=document.querySelector('#rcLeg'),b=document.querySelector('.cmode [aria-pressed=true]'),cs=getComputedStyle(b),pr=document.createElement('i');pr.style.color='var(--pri-bg)';document.body.append(pr);const acc=getComputedStyle(pr).color;pr.remove();
    return {open:!lp.hidden,leg:lg.hidden?null:lg.textContent,vis:!lg.hidden&&lg.getBoundingClientRect().height>0&&lg.getBoundingClientRect().height<200,bg:cs.backgroundColor,acc,fg:cs.color,pressed:b.dataset.c}})}
(async()=>{const b=await chromium.launch();
/* 1. ruta con superficie, altura y pronóstico: cada modo colorea, cierra el panel y deja la leyenda a la vista */
{const {p,ctx}=await page(b);
  let s=await pick(p,'pend'),c=await cols(p);
  ok(!s.open,'Pendiente: el panel se cierra y deja ver la ruta');ok(s.vis&&/Pendiente/.test(s.leg)&&['bajada','0–3 %','3–6 %','6–9 %','9–12 %','> 12 %'].every(x=>s.leg.includes(x)),'Pendiente: leyenda sobre el mapa');
  ok(c.includes('#2f9e5b')&&c.includes('#d7263d'),'Pendiente: tramo plano verde y subida roja ('+c.join(' ')+')');
  ok(s.pressed==='pend'&&s.bg===s.acc&&s.fg==='rgb(255, 255, 255)','botón elegido con el color de acento y texto blanco tras tocarlo ('+s.bg+')');
  await p.screenshot({path:OUT+'colorear-pend.png'});
  s=await pick(p,'surf');c=await cols(p);
  ok(!s.open&&s.vis&&/Superficie/.test(s.leg)&&/Ripio/.test(s.leg),'Superficie: panel cerrado y leyenda');ok(c.length>=3,'Superficie: asfalto, ripio y tierra con colores distintos ('+c.join(' ')+')');
  await p.screenshot({path:OUT+'colorear-surf.png'});
  await p.waitForFunction(()=>__t.wxRoute,null,{timeout:8000}).catch(()=>{});
  s=await pick(p,'wind');c=await cols(p);
  ok(!s.open&&s.vis&&/en contra/.test(s.leg),'Viento: panel cerrado y leyenda');ok(c.length===1&&c[0]==='#d7263d','Viento del norte en una ruta hacia el norte: todo en contra (rojo) ('+c.join(' ')+')');
  await p.screenshot({path:OUT+'colorear-wind.png'});
  await p.tap('#cmX');await p.waitForTimeout(300);c=await cols(p);
  ok(await p.evaluate(()=>__t.cmode==='normal'&&document.querySelector('#rcLeg').hidden)&&c.join()==='#e8572a','× de la leyenda vuelve al color normal');
  await ctx.close()}
/* 2. sin datos: lo dice en la leyenda en vez de quedarse naranja sin explicación */
{const {p,ctx}=await page(b,{surf:false,wind:false});
  let s=await pick(p,'surf');ok(!s.open&&s.vis&&/no trae datos de superficie/.test(s.leg),'Superficie sin datos: se explica en la leyenda');
  s=await pick(p,'wind');ok(s.vis&&/Elige fecha y hora/.test(s.leg),'Viento sin pronóstico: se explica en la leyenda');
  ok((await cols(p)).join()==='#e8572a','sin datos: la ruta queda con su color normal');
  await ctx.close()}
await b.close();
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'OK · 0 errores de JavaScript');process.exit(errs.length?1:0)})();
