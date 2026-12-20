/* Regresión · Copiloto visible (pedido del usuario 2026-12-20: «dónde veo el copiloto»): al navegar una ruta con una subida dura
   y una curva cerrada en bajada, la tarjeta «Copiloto» del panel muestra consejos (antes de la subida, en la subida, cima, curva,
   llegada), la voz agrega un consejo sin repetir el aviso existente y «Más ▾ → Copiloto: no» la apaga. Falla con el código anterior
   (no había #nCop ni botón). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const fs=require('fs'),TILE=fs.readFileSync(require('path').join(__dirname,'..','lib','fixtures','tile.png'));
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.route(/(tile|basemaps|cartocdn|mapbox)[^/]*\/.*\.png/,r=>r.fulfill({body:TILE,contentType:'image/png'}));
await p.route(/fontshare|open-meteo|overpass|mail\.ru|api\.mapbox/,r=>r.abort());
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;
  window.__gps={n:0,cb:null};navigator.geolocation.watchPosition=(ok)=>{window.__gps.n++;window.__gps.cb=ok;return 7};navigator.geolocation.clearWatch=()=>{};navigator.geolocation.getCurrentPosition=()=>{}});
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
/* ruta: 3 km llano, 2,5 km al 7 % con 500 m al 11 % al final, 1 km bajando, giro de 90° bajando, 1,5 km */
await p.evaluate(async()=>{const tr=[];let la=-33.50,ln=-70.60,e=500;const st=20,m2la=1/111320,m2ln=1/(111320*Math.cos(la*Math.PI/180));
  const go=(L,g,dir)=>{for(let x=0;x<L;x+=st){if(dir==='N')la+=st*m2la;else ln+=st*m2ln;e+=g/100*st;tr.push([+la.toFixed(6),+ln.toFixed(6),Math.round(e*10)/10])}};
  tr.push([la,ln,e]);go(3000,0,'N');go(2000,6,'N');go(500,11,'N');go(1000,-6,'N');go(1500,-6,'E');
  let d=0;const sm=tr.map((q,i)=>{if(i)d+=__t.hav(tr[i-1],q);return {d,lat:q[0],lng:q[1],e:q[2]}});
  await __t.storeNow([{id:'r1',name:'Ruta copiloto',date:'',time:'',sport:'ruta',spd:25,done:false,km:d/1000,up:175,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[tr.length-1][0],lng:tr[tr.length-1][1],name:''}],imported:true,track:tr,seg:[],samples:sm}])});
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.evaluate(()=>__t.openRide('r1'));await p.waitForTimeout(500);
await p.evaluate(()=>{window.__said=[];const s0=__t.say;__t.say=t=>{window.__said.push(t);return s0(t)}});
await p.evaluate(()=>__t.startNav());await p.waitForTimeout(500);
ok(await p.locator('#nCop').isHidden(),'al empezar la tarjeta del copiloto está oculta');
/* el botón está en «Más ▾» y viene encendido */
await p.click('#nMore');ok((await p.locator('#nCopB').textContent())==='Copiloto: sí','«Más ▾» muestra «Copiloto: sí»');await p.click('#nMore');
const N=await p.evaluate(()=>__t.track.length);const seen={};
for(let i=0;i<N;i+=2){await p.evaluate(i=>{window.__off+=4000;const q=__t.track[i];__gps.cb({coords:{latitude:q[0],longitude:q[1],accuracy:5,speed:7,heading:null,altitude:q[2]}})},i);
  const c=await p.evaluate(()=>{const e=document.querySelector('#nCop');return e&&!e.hidden?e.textContent:''});
  if(c){if(/Subida dura|Subida larga|Subida corta/.test(c))seen.soon=c;if(/Lo más duro|Ritmo constante/.test(c))seen.start=c;if(/Cima/.test(c))seen.top=c;
    if(/frena antes/.test(c)){seen.curve=c;if(!seen.shot){seen.shot=1;await p.screenshot({path:OUT+'copilot2.png'})}}}}
await p.evaluate(i=>{const q=__t.track[i];__gps.cb({coords:{latitude:q[0],longitude:q[1],accuracy:5,speed:7,heading:null,altitude:q[2]}})},N-1);await p.waitForTimeout(200);
const fin=await p.locator('#nCop').textContent();console.log('consejos:',JSON.stringify(seen),'· final:',fin);
ok(!!seen.soon&&/Subida dura/.test(seen.soon),'antes de la subida: consejo de subida dura (máx. ≥10 %)');
ok(!!seen.start&&/Lo más duro: km 2/.test(seen.start),'al empezar: avisa dónde está lo más duro (último tramo)');
ok(!!seen.top,'en la cima: consejo de abrigarse e hidratarse');
ok(!!seen.curve,'curva cerrada en bajada: frenar antes de entrar');
ok(/Buena salida/.test(fin),'al llegar: consejo final');
const said=await p.evaluate(()=>window.__said);
ok(said.some(t=>t.startsWith('Consejo: baja cambios')),'la voz agrega el consejo por la misma cola (say)');
ok(said.filter(t=>/^En 1 kilómetro empieza/.test(t)).length===1,'el aviso existente de la subida no se repite');
ok(said.some(t=>/^Atención: curva/.test(t))&&said.includes('Frena antes de entrar.'),'la curva conserva su aviso y suma el consejo');
ok(await p.evaluate(()=>__t.nav.arrived===true&&__gps.n===1),'la navegación termina con una sola captura GPS');
/* apagarlo desde «Más ▾» oculta la tarjeta y se recuerda */
await p.click('#nMore');await p.click('#nCopB');ok((await p.locator('#nCopB').textContent())==='Copiloto: no','el botón cambia a «Copiloto: no»');
ok(await p.locator('#nCop').isHidden(),'al apagarlo la tarjeta se oculta');
ok(await p.evaluate(()=>localStorage.getItem('salidas-bici-copiloto'))==='0','la elección queda guardada');
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
