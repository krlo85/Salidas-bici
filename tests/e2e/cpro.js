/* Regresión · vista de subida en navegación (pedido del usuario 2026-12-20, captura del teléfono): sin «Faltan» ni «Por subir»
   (salían vacías), panel más bajo con el perfil chico, «Este tramo» visible, y sin botones de zoom en navegación (se tapaban con la
   brújula; queda «Centrar»). Falla con el código anterior. */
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
await p.evaluate(()=>__t.startNav());await p.waitForTimeout(500);
for(let i=0;i<=Math.round(3600/20);i+=2){await p.evaluate(i=>{window.__off+=4000;const q=__t.track[i];__gps.cb({coords:{latitude:q[0],longitude:q[1],accuracy:5,speed:7,heading:null,altitude:q[2]}})},i)}
await p.waitForTimeout(400);
const r=await p.evaluate(()=>{const c=document.querySelector('#cPro'),R=e=>e.getBoundingClientRect(),vis=e=>!!e&&getComputedStyle(e).display!=='none'&&R(e).height>0;
  const z=document.querySelector('#mZoom'),n=document.querySelector('#nNorth');
  return {show:vis(c),h:R(c).height,txt:c.innerText,cpL:!!document.querySelector('#cpL'),cpU:!!document.querySelector('#cpU'),g:document.querySelector('#cpG').textContent,
    svgH:R(document.querySelector('#cpSvg')).height,zoom:vis(z),centrar:vis(document.querySelector('#nCenter')||document.querySelector('[id*=Center]'))}});
console.log(JSON.stringify(r));
ok(r.show,'vista de subida visible dentro de la subida');
ok(!r.cpL&&!r.cpU&&!/Faltan|Por subir/i.test(r.txt),'sin «Faltan» ni «Por subir»');
ok(/^-?\d+ %$/.test(r.g),'«Este tramo» con la pendiente: '+r.g);
ok(r.svgH<=90,'perfil chico: '+Math.round(r.svgH)+' px');ok(r.h<=200,'panel bajo: '+Math.round(r.h)+' px');
ok(!r.zoom,'sin botones de zoom en navegación');
await p.screenshot({path:OUT+'cpro.png'});
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'OK');await b.close()})();
