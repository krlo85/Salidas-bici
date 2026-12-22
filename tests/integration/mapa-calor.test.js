/* N6 (2026-12-22): mapa de calor. Cuenta salidas distintas por camino, no pasadas */
const E=(p,fn,a)=>p.evaluate(fn,a);
const L=(lat,n=60,dx=0)=>[...Array(n).keys()].map(i=>[lat+dx,-70.6+i*.0005,500,1e12+i*5000]);
const R=(id,date,pts)=>({id,name:id,date,time:'08:00',done:true,sport:'ruta',km:3,act:{dist:2700,moving:300,up:0,pts}});
const DB=()=>{const a=L(-33.4),v=[...a,...a.slice().reverse()];return [R('a','2025-05-01',v),R('b','2026-05-01',L(-33.4,60,.0001)),R('c','2026-06-01',L(-33.41))]};
module.exports=[
 {name:'mapa de calor: cuenta salidas, no pasadas, y tolera el ruido del GPS',run:async(p,t)=>{const r=await E(p,async D=>{const H=await __t.hmBuild(D);return {dos:H.at([-33.4,-70.59]),una:H.at([-33.41,-70.59]),nada:H.at([-33.45,-70.59]),km:H.km,n:H.n}},DB());
   t.eq([r.dos,r.una,r.nada,r.n],[2,1,0,3]);t.ok(Math.abs(r.km-5.5)<.5,'dos calles de 2,7 km: '+r.km)}},
 {name:'mapa de calor: un corte del GPS no inventa un camino',run:async(p,t)=>{const n=await E(p,async D=>{const H=await __t.hmBuild(D);return H.at([-33.43,-70.585])},[R('x','2026-01-01',[...L(-33.4,30),...L(-33.46,30)])]);t.eq(n,0)}},
 {name:'mapa de calor: se abre desde «Tu mapa» y filtra por año',run:async(p,t)=>{await E(p,async D=>{await __t.storeNow(D);__t.showTab('mine');document.querySelector('#segG').click()},DB());await p.waitForSelector('button[data-hmopen]',{state:'attached'});
   await E(p,()=>document.querySelector('button[data-hmopen]').click());await p.waitForFunction(()=>/3 salidas/.test(document.querySelector('#hmS').innerText));await p.click('#hmY [data-y="2025"]');await p.waitForFunction(()=>/1 salida ·/.test(document.querySelector('#hmS').innerText));
   t.ok((await p.locator('#hmCanvas').boundingBox()).height>400,'el mapa ocupa la pantalla');await p.click('#hmwBack');t.ok(!await p.isVisible('#hmw'),'cierra')}},
 {name:'mapa de calor: 300 salidas largas en pocos segundos',run:async(p,t)=>{const ms=await E(p,async()=>{const A=[...Array(300).keys()].map(k=>({done:true,act:{dist:5e4,pts:[...Array(1500).keys()].map(i=>[-33.4+Math.sin(i/200+k%9)*.08,-70.6+i*.00035,500])}})),a=performance.now();await __t.hmBuild(A);return performance.now()-a});t.ok(ms<8000,Math.round(ms)+' ms');console.log('   300 salidas: '+Math.round(ms)+' ms')}},
];
