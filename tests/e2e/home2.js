/* Regresión · Inicio: la tarjeta «Última salida» muestra la miniatura CON mapa de fondo (pedido del usuario 2026-12-20:
   «en resumen última salida sin mapa»). Las teselas se simulan con un azul fijo para comprobar que se dibujan.
   Falla con el código anterior (solo había un SVG con el trazo). */
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
const BLUE=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQSHgAAAIEAWFYJMtfAAAAAElFTkSuQmCC','base64');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.route(/fontshare|open-meteo|overpass|arcgis|opentopo|cyclosm/,r=>r.abort());
await p.route(/tile\.openstreetmap|api\.mapbox\.com/,r=>r.fulfill({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:BLUE}));
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.evaluate(async()=>{const pts=[];let la=-33.40,lo=-70.62,t=Date.parse('2026-12-19T12:00:00Z')/1000;
  for(let i=0;i<600;i++){la+=Math.sin(i/60)*20/111320;lo+=Math.cos(i/90)*20/94000;t+=4;pts.push([+la.toFixed(6),+lo.toFixed(6),600+i/5,t,140,85,200])}
  await __t.storeNow([{id:'A',name:'San Cristóbal 19/12',date:'2026-12-19',time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:12,up:0,act:{dist:12000,moving:2400,elapsed:0,up:120,start:pts[0][3]*1000,pts,upv:2}}])});
await p.reload();await p.waitForTimeout(800);
await p.click('.bnav button:has-text("Inicio")').catch(()=>{});
ok(await p.isVisible('.hlast'),'tarjeta «Última salida» visible en Inicio');
await p.waitForSelector('.hlast .hmap img',{timeout:15000}).catch(()=>{});
const img=await p.$('.hlast .hmap img');ok(!!img,'la miniatura es una imagen de mapa (no solo el trazo)');
if(img){const px=await p.evaluate(async()=>{const im=document.querySelector('.hlast .hmap img');await im.decode().catch(()=>{});const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.drawImage(im,0,0);return [...g.getImageData(2,2,1,1).data]});
  ok(px[2]>180&&px[0]<80,'el fondo de la miniatura viene de las teselas del mapa (pixel '+px.slice(0,3)+')');
  const bx=await img.boundingBox();ok(bx&&bx.width>=70&&Math.abs(bx.width-bx.height)<2,'miniatura cuadrada y del tamaño de la tarjeta ('+(bx&&Math.round(bx.width))+' px)')}
for(const e of errs)console.log(e);console.log('ERRORES',JSON.stringify(errs.filter(e=>!e.startsWith('Error: ')).length?errs:[]));if(errs.length)console.log('Error: falló');await b.close()})();
