/* Simulación en el teléfono (pedido del usuario, 2026-12-20: «se vuelve a mi ubicación real de GPS y no avanza por la ruta»).
   Puente nativo simulado: el GPS real manda cada segundo una posición fija sobre la ruta; toques de pantalla (Pixel 7);
   y los cuadros de animación (requestAnimationFrame) no llegan, como en un teléfono cargado. La simulación debe partir del
   inicio de la ruta, avanzar sola, no volver a la posición real mientras corre, y no grabar nada. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.addInitScript(()=>{const noop=new Proxy(function(){},{get:(t,k)=>k==='then'?undefined:noop,apply:()=>Promise.resolve({})});
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({BackgroundGeolocation:{addWatcher:async(o,cb)=>{window.__gps=setInterval(()=>cb({latitude:-33.42,longitude:-70.65,speed:0,accuracy:8,altitude:600,bearing:null}),1000);return 'w'},removeWatcher:async()=>{clearInterval(window.__gps)}}},{get:(t,k)=>t[k]||noop})};
  localStorage.setItem('salidas-bici-tema','claro');localStorage.setItem('salidas-bici-aviso-bateria','1')});
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
/* ruta recta hacia el norte de 5,5 km; la posición real (-33.42) queda sobre la ruta, a ~1,1 km del inicio */
await p.evaluate(async()=>{const tr=[];for(let i=0;i<100;i++)tr.push([-33.43+i*0.0005,-70.65,500+i]);await __t.storeNow([{id:'r1',name:'Yerba loca',date:'',time:'',sport:'ruta',spd:25,done:false,km:5.5,up:100,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[99][0],lng:tr[99][1],name:''}],imported:false,track:tr,seg:[],samples:tr.map((q,i)=>({d:i*55.6,lat:q[0],lng:q[1],e:q[2]}))}])});
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(800);
await p.evaluate(()=>__t.viewRide('r1'));await p.waitForTimeout(600);await p.tap(await p.isVisible('#rvNav')?'#rvNav':'#rvPNav');await p.waitForTimeout(2500);
const st=()=>p.evaluate(()=>({sim:!!(__t.nav&&__t.nav.sim),d:__t.nav?Math.round(__t.nav.d):null,lat:__t.meM?__t.meM.getLatLng().lat:null}));
const s0=await st();ok(Math.abs(s0.lat+33.42)<1e-4,'antes de simular el marcador está en la posición real');
await p.evaluate(()=>{window.requestAnimationFrame=()=>0});/* sin cuadros de animación */
await p.tap('#nMore');await p.waitForTimeout(300);await p.tap('#nSim');await p.waitForTimeout(400);
const s1=await st();ok(s1.sim&&s1.d<150,'parte del inicio de la ruta: '+s1.d+' m');
await p.waitForTimeout(3000);const s2=await st();
ok(s2.sim&&s2.d>s1.d+100,'avanza sola sin cuadros de animación: '+s1.d+' → '+s2.d+' m');
ok(Math.abs(s2.lat+33.42)>2e-4||s2.d>1000,'el GPS real no la devuelve a tu posición');
await p.screenshot({path:OUT+'sim-android.png'});
await p.tap('#nMore');await p.waitForTimeout(300);ok(/Parar/.test(await p.textContent('#nSim')),'«Parar simulación» en Más');
await p.tap('#nSim');await p.waitForTimeout(1500);const s3=await st();ok(!s3.sim&&Math.abs(s3.lat+33.42)<1e-4,'al parar vuelve a la posición real');
await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(400);ok((await p.evaluate(()=>__t.load().length))===1,'no se grabó ninguna salida');
/* el camino del video del usuario: Historial › Planificadas › ⋮ › «Simular navegación» */
await p.tap('.bnav [data-tab=mine]');await p.waitForTimeout(500);await p.tap('.pr .tlmore[data-menu="r1"]');await p.waitForTimeout(300);
await p.tap('.tlpop button:has-text("Simular navegación")');await p.waitForTimeout(3500);const s4=await st();
ok(s4.sim&&s4.d>150&&Math.abs(s4.lat+33.42)>2e-4,'desde ⋮ › Simular navegación avanza desde el inicio: '+s4.d+' m');
await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(500);
/* al terminar la simulación no queda «Editando…» (pedido del usuario: para editar está «Editar ruta») */
const e=await p.evaluate(()=>({edit:__t.editId,bar:!document.querySelector('#editBar').hidden,tab:document.body.dataset.tab}));
ok(e.edit==null&&!e.bar,'al terminar la simulación no queda en edición');ok(e.tab==='mine','vuelve a Historial');
await p.tap('.bnav [data-tab=plan]');await p.waitForTimeout(400);ok(!(await p.isVisible('#editBar')),'en Rutas no aparece «Editando…»');
ok((await p.evaluate(()=>__t.load().find(x=>x.id==='r1').track.length))===100,'la ruta planificada no cambió');
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
