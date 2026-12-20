/* Vuelta por distancia o por tiempo, circuito o ida y vuelta, desde el planificador (camino real: pestaña Planificar → «Vuelta por distancia o tiempo»).
   BRouter simulado: une los puntos pedidos en línea recta (un punto cada ~50 m) con altura que sube 3 % al alejarse del inicio. */
const brouter=async page=>{await page.route('https://brouter.de/**',r=>{
  const q=new URL(r.request().url()).searchParams.get('lonlats').split('|').map(s=>s.split(',').map(Number)),R=6371000,rad=Math.PI/180;
  const hav=(a,b)=>{const dLa=(b[1]-a[1])*rad,dLo=(b[0]-a[0])*rad,x=Math.sin(dLa/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
  const c=[];for(let i=0;i+1<q.length;i++){const a=q[i],b=q[i+1],n=Math.max(1,Math.ceil(hav(a,b)/50));for(let k=i?1:0;k<=n;k++){const x=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];c.push([x[0],x[1],500+hav(q[0],x)*.03])}}
  r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:c}}]})})})};
const abrir=async p=>{await p.click('.bnav button[data-tab="plan"]');await p.evaluate(()=>{__t.wps=[{lat:-33.45,lng:-70.66,name:'Inicio'}];__t.drawMarkers();document.querySelector('#fSpd').value=25});
  const s=await p.$('details.lgen summary');await s.scrollIntoViewIfNeeded();await s.click();await p.waitForSelector('#lgGo',{state:'visible'})};
const crear=async p=>{await p.click('#lgGo');await p.waitForFunction(()=>!document.querySelector('#lgGo').disabled&&/Crear vuelta/.test(document.querySelector('#lgGo').textContent),null,{timeout:60000});
  return p.evaluate(()=>({n:__t.wps.length,D:__t.stats().D,h:__t.planHours(),toast:document.querySelector('#toast').textContent}))};
module.exports=[
 {name:'vuelta por tiempo, ida y vuelta: 1 h 30 min en movimiento (±8 %) con un solo punto de retorno',setup:brouter,run:async(p,t)=>{
   await abrir(p);t.ok(await p.isHidden('#lgTBox'),'por defecto se pide distancia');
   await p.click('#lgBy button[data-by="t"]');t.ok(await p.isVisible('#lgTBox')&&await p.isHidden('#lgKmBox'),'al elegir Tiempo aparece el selector de tiempo');
   await p.selectOption('#lgT','90');await p.click('#lgShape button[data-sh="ob"]');await p.selectOption('#lgDir','0');
   const r=await crear(p);t.eq(r.n,3,0,'inicio, retorno y llegada');t.eq(r.h*60,90,7.2,'tiempo estimado');t.ok(/Ida y vuelta de .* · 1 h 3\d min|Ida y vuelta de .* · 1 h [2-3]\d min/.test(r.toast),'aviso con km y tiempo: '+r.toast)}},
 {name:'vuelta por distancia, circuito: 30 km (±10 %) como antes',setup:brouter,run:async(p,t)=>{
   await abrir(p);await p.fill('#lgKm','30');await p.selectOption('#lgDir','90');
   const r=await crear(p);t.eq(r.n,5,0,'circuito de 4 tramos');t.eq(r.D/1000,30,3,'distancia');t.ok(/^Vuelta de /.test(r.toast),'aviso: '+r.toast)}},
];
