/* Regresión · Smart Copilot (interfaz navBus): al navegar una ruta con una subida y una curva cerrada en bajada, la navegación
   emite los eventos que YA decidía (aviso 1 km antes, inicio, km restantes, últimos 400 m, cima, curva antes/cerca, llegada, tick)
   sin cambiar sus avisos: mismos textos de voz, aviso visual de curva y un solo GPS. Un oyente que falla no afecta la navegación. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const fs=require('fs'),TILE=fs.readFileSync(require('path').join(__dirname,'..','lib','fixtures','tile.png'));
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.route(/(tile|basemaps|cartocdn)[^/]*\/.*\.png/,r=>r.fulfill({body:TILE,contentType:'image/png'}));
await p.route(/fontshare|open-meteo|overpass|mail\.ru/,r=>r.abort());
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','oscuro');const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;
  window.__gps={n:0,cb:null};navigator.geolocation.watchPosition=(ok)=>{window.__gps.n++;window.__gps.cb=ok;return 7};navigator.geolocation.clearWatch=()=>{};navigator.geolocation.getCurrentPosition=()=>{}});
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(500);
/* ruta: 3 km llano al norte, 2,5 km al 7 %, 1 km bajando al 6 %, giro de 90° al este bajando, 1,5 km al este */
await p.evaluate(async()=>{const tr=[];let la=-33.50,ln=-70.60,e=500;const st=20,m2la=1/111320,m2ln=1/(111320*Math.cos(la*Math.PI/180));
  const go=(L,g,dir)=>{for(let x=0;x<L;x+=st){if(dir==='N')la+=st*m2la;else ln+=st*m2ln;e+=g/100*st;tr.push([+la.toFixed(6),+ln.toFixed(6),Math.round(e*10)/10])}};
  tr.push([la,ln,e]);go(3000,0,'N');go(2500,7,'N');go(1000,-6,'N');go(1500,-6,'E');
  let d=0;const sm=tr.map((q,i)=>{if(i)d+=__t.hav(tr[i-1],q);return {d,lat:q[0],lng:q[1],e:q[2]}});
  await __t.storeNow([{id:'r1',name:'Ruta copiloto',date:'',time:'',sport:'ruta',spd:25,done:false,km:d/1000,up:175,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[tr.length-1][0],lng:tr[tr.length-1][1],name:''}],imported:true,track:tr,seg:[],samples:sm}])});
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.evaluate(()=>__t.openRide('r1'));await p.waitForTimeout(500);
ok(await p.evaluate(()=>__t.climbs.length)===1,'la ruta tiene una subida detectada por el detector existente');
/* oyentes: uno que registra todo y uno que falla a propósito; también se registran las frases de voz */
await p.evaluate(()=>{window.__ev=[];window.__said=[];__t.navBus.on('*',(x,t)=>{if(t!=='tick'||!window.__ev.some(e=>e.t==='tick'))window.__ev.push({t,ev:x.ev||null,fase:x.fase||null,left:x.left??null,to:x.to??null,text:x.text||null,g:x.g??null});if(t==='tick')window.__ticks=(window.__ticks||0)+1});
  __t.navBus.on('climbStart',()=>{throw new Error('oyente roto a propósito')});
  const s0=__t.say;window.__sayWrap=1});
await p.evaluate(()=>__t.startNav());await p.waitForTimeout(500);await p.evaluate(()=>{if(!__t.nav.voice)document.querySelector('#nVoice')&&document.querySelector('#nVoice').click()});
ok(await p.evaluate(()=>__gps.n)===1,'una sola captura GPS');
const N=await p.evaluate(()=>__t.track.length);let curveSeen=false;
for(let i=0;i<N;i+=2){await p.evaluate(i=>{window.__off+=4000;const q=__t.track[i];__gps.cb({coords:{latitude:q[0],longitude:q[1],accuracy:5,speed:7,heading:null,altitude:q[2]}})},i);
  if(!curveSeen&&await p.evaluate(()=>{const c=document.querySelector('#nCurve');return !!c&&!c.hidden&&document.body.classList.contains('curvewarn')}))curveSeen=true}
await p.evaluate(i=>{const q=__t.track[i];__gps.cb({coords:{latitude:q[0],longitude:q[1],accuracy:5,speed:7,heading:null,altitude:q[2]}})},N-1);await p.waitForTimeout(300);
const ev=await p.evaluate(()=>window.__ev),T=ev.map(e=>e.ev||e.t);console.log('eventos:',T.join(' → '));
const idx=n=>T.indexOf(n);
ok(idx('climbSoon')>=0&&idx('climbStart')>idx('climbSoon'),'aviso antes de la subida y luego inicio');
ok(T.includes('climbKm')||T.includes('climbSeg'),'km o tramo restante durante la subida');
ok(idx('climbLast')>idx('climbStart')&&idx('climbTop')>idx('climbLast'),'últimos 400 m y luego cima');
ok(ev.some(e=>e.t==='curve'&&e.fase==='pre')&&ev.some(e=>e.t==='curve'&&e.fase==='near'),'curva cerrada: aviso previo y cercano');
ok(idx('curve')>idx('climbTop'),'la curva viene después de la cima (en la bajada)');
ok(idx('arrive')>idx('curve'),'llegada al final');
ok(await p.evaluate(()=>window.__ticks>20),'tick en cada posición');
ok(ev.find(e=>e.ev==='climbStart').text.startsWith('Comienza'),'el evento lleva el mismo texto del aviso existente');
ok(curveSeen,'el aviso visual de curva se conserva');
ok(await p.evaluate(()=>__t.nav.arrived===true),'la navegación sigue funcionando aunque un oyente falle');
await p.screenshot({path:OUT+'copilot.png'});
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
