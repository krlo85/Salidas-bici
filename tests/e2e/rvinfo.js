/* Vista de una salida: al marcar un punto (deslizando el perfil o tocando la ruta) ya no aparece un globo sobre el mapa;
   la subida («Subida N: dificultad · ver») y los datos del punto van en la línea bajo el perfil de desnivel. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.route(/open-meteo/,r=>r.abort());/* con la altura real del terreno la subida simulada no existe */
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro');localStorage.setItem('salidas-bici-perfil',JSON.stringify({hrMax:190,hrRest:50,age:0,kg:0,hrSet:true,ftp:0}))});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.evaluate(async()=>{const pts=[];let la=-33.40,e=600,t=Date.parse('2026-12-01T12:00:00Z')/1000;
  /* plano 5 km, subida 8 km al 7 %, plano 3 km — con pulso y cadencia */
  [[5000,0,8,120],[8000,7,3,160],[3000,0,8,125]].forEach(([L,g,v,hr])=>{for(let x=0;x<L;x+=20){la+=20/111320;e+=g/100*20;t+=20/v;pts.push([+la.toFixed(6),-70.6,Math.round(e*10)/10,Math.round(t),hr,85,200])}});
  let dist=0;for(let i=1;i<pts.length;i++)dist+=(pts[i][0]-pts[i-1][0])*111320;
  await __t.storeNow([{id:'A',name:'Salida A',date:'2026-12-01',time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:dist/1000,up:0,act:{dist,moving:pts[pts.length-1][3]-pts[0][3],elapsed:0,up:560,start:pts[0][3]*1000,pts,upv:2}}])});
await p.reload();await p.waitForTimeout(1200);
await p.evaluate(()=>__t.viewRide('A'));await p.waitForTimeout(1200);
/* 1. tocar la ruta en el mapa (vista normal): sin globo; la línea bajo el desnivel muestra la subida */
const pt=await p.evaluate(()=>{const S=__t.rvS||[];const i=S.findIndex(q=>q.d>9000);const r=document.querySelector('#rvMap').getBoundingClientRect();const m=__t.rvMap?__t.rvMap.latLngToContainerPoint([S[i].lat,S[i].lng]):null;return m?{x:r.left+m.x,y:r.top+m.y}:null});
if(pt){await p.mouse.click(pt.x,pt.y);await p.waitForTimeout(300);
  ok(!(await p.$('#rvMap .leaflet-popup')),'tocar la ruta no abre globo sobre el mapa');
  ok(/Subida 1: .+ · ver/.test(await p.textContent('#rvs-e .rvinfo')),'perfil de la vista: '+(await p.textContent('#rvs-e .rvinfo')).trim())}
/* 1b. «Tiempo en zonas de pulso»: cada zona en una sola línea (nombre, rango, tiempo y %) */
await p.locator('#rvs-hr .leg').scrollIntoViewIfNeeded();await p.waitForTimeout(200);
const zl=await p.evaluate(()=>[...document.querySelectorAll('#rvs-hr .leg li')].map(li=>({h:Math.round(li.getBoundingClientRect().height),em:li.querySelector('em').getBoundingClientRect().top-li.getBoundingClientRect().top,t:li.innerText.replace(/\n/g,' ')})));
ok(zl.length>=5&&zl.every(z=>z.h<=30&&z.em<12),'zonas de pulso en una línea cada una ('+zl.map(z=>z.h+'px').join(' ')+'): '+zl[1].t);
await p.screenshot({path:OUT+'rvinfo-zonas.png'});
/* 2. perfil a pantalla completa (camino real: tocar el título «Desnivel +») y deslizar sobre la subida */
await p.click('#rvs-e button.rvsh2');await p.waitForTimeout(600);
const bx=await p.locator('#rvChart').boundingBox();const D=await p.evaluate(()=>{const S=__t.rvS;return S[S.length-1].d});
const xAt=d=>bx.x+40+(bx.width-48)*d/D;
await p.mouse.move(xAt(9000),bx.y+bx.height/2);await p.waitForTimeout(200);
ok(!(await p.$('#rvMap .leaflet-popup')),'deslizar el perfil no abre globo sobre el mapa');
const inf=(await p.textContent('#rvPan .rvinfo')).trim(),rd=(await p.textContent('#rvPan .chh small')).trim();
ok(/^⛰ Subida 1: .+ · ver/.test(inf),'línea bajo el perfil: «'+inf+'»');
ok(/Velocidad .*km\/h/.test(inf)&&/Pulso 160 ppm/.test(inf)&&/Cadencia 85 rpm/.test(inf),'trae velocidad, pulso y cadencia del punto');
ok(/ m · pendiente .*% · km 9,/.test(rd),'lectura del perfil: «'+rd+'»');
await p.screenshot({path:OUT+'rvinfo1.png'});
/* 3. fuera de la subida: solo datos, sin botón */
await p.mouse.move(xAt(2000),bx.y+bx.height/2);await p.waitForTimeout(200);
ok(!(await p.$('#rvPan .rvinfo .rvclb')),'fuera de una subida no aparece el botón de subida');
/* 4. «ver» abre la ficha de la subida */
await p.mouse.move(xAt(9000),bx.y+bx.height/2);await p.waitForTimeout(200);
await p.click('#rvPan .rvinfo .rvclb');await p.waitForTimeout(900);
ok(/Subida/.test(await p.textContent('#clT')||''),'«ver» abre la ficha: '+(await p.textContent('#clT')));
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
