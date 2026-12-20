/* Perfil de la ruta como la referencia 03 (Referencias_UI/BiciCleteam/03_navegacion_en_ruta.jpg; pedido del usuario 2026-12-20):
   área y línea grises, subidas en naranjo con su número en etiqueta naranja (sin relleno verde/amarillo/rojo por pendiente).
   Y el panel del perfil sobre el mapa en tarjeta clara con textos legibles (antes fondo oscuro con texto oscuro en modo claro). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro');localStorage.setItem('salidas-bici-perfil-mapa','1')});
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.evaluate(async()=>{const tr=[],sm=[];for(let i=0;i<=200;i++){const x=i*50,e=500+(x<3000?x*0.07:x<5000?210-(x-3000)*0.05:x<7000?110+(x-5000)*0.06:230-(x-7000)*0.03);tr.push([-33.43+i*0.00045,-70.65,e]);sm.push({d:x,lat:tr[i][0],lng:tr[i][1],e})}
  await __t.storeNow([{id:'r1',name:'Dos subidas',date:'',time:'',sport:'ruta',spd:25,done:false,km:10,up:330,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[200][0],lng:tr[200][1],name:''}],imported:true,track:tr,seg:[],samples:sm}])});
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.evaluate(()=>__t.openRide('r1'));await p.waitForTimeout(800);
const n=await p.evaluate(()=>__t.climbs.length);ok(n>=2,'la ruta tiene '+n+' subidas');
await p.evaluate(()=>{__t.drawProfile()});await p.waitForTimeout(300);
const prof=await p.evaluate(()=>{const s=document.querySelector('#svg');const fills=[...s.querySelectorAll('path')].map(e=>e.getAttribute('fill'));
  return {grade:fills.filter(f=>/^#(2a9d4b|f4c430|f39c12|e74c3c|c0392b|8e44ad)/i.test(f||'')||/^rgb/.test(f||'')).length,orange:[...s.querySelectorAll('rect')].filter(r=>r.getAttribute('fill')===ROUTE_OK()).length,paths:fills.length}
  function ROUTE_OK(){return __t.ROUTE}});
ok(prof.orange>=n,'cada subida tiene su etiqueta naranja ('+prof.orange+')');
const ROUTEC=await p.evaluate(()=>__t.ROUTE);const cols=await p.evaluate(()=>{const s=document.querySelector('#svg');return [...new Set([...s.querySelectorAll('path')].map(e=>e.getAttribute('fill')).filter(f=>f&&f!=='none'))]});
ok(cols.every(c=>c===ROUTEC||/prof-fill/.test(c)),'el perfil solo usa gris y naranjo: '+cols.join(', '));
await p.locator('#secRes').scrollIntoViewIfNeeded().catch(()=>{});await p.locator('#fig').screenshot({path:OUT+'perfil-ref1.png'});
/* panel del perfil sobre el mapa: fondo claro y texto oscuro */
await p.evaluate(()=>{__t.mapProfUpd()});await p.waitForTimeout(300);
const vis=await p.isVisible('#mProf');ok(vis,'el perfil sobre el mapa está visible');
const lum=c=>{const k=/^color\(/.test(c)?255:1,m=c.replace(/^color\(srgb/,'').match(/[\d.]+/g).map(v=>+v*k);return (0.2126*m[0]+0.7152*m[1]+0.0722*m[2])/255};
const cs=await p.evaluate(()=>{const g=e=>getComputedStyle(document.querySelector(e));return {bg:g('#mProf').backgroundColor,ink:getComputedStyle(document.querySelector('#mpTip b')||document.querySelector('#mpTip')).color,btn:g('#mpX').color,btnBg:g('#mpX').backgroundColor}});
ok(lum(cs.bg)>0.8,'panel del mapa con fondo claro ('+cs.bg+')');ok(lum(cs.ink)<0.35,'texto del panel oscuro, legible ('+cs.ink+')');
ok(Math.abs(lum(cs.btn)-lum(cs.btnBg.startsWith('rgba(0, 0, 0, 0)')?cs.bg:cs.btnBg))>0.4,'botón ▾ legible ('+cs.btn+' sobre '+cs.btnBg+')');
await p.screenshot({path:OUT+'perfil-ref2.png'});
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
