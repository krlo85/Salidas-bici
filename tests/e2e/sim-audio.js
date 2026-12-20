/* Simulación con audio y en salidas ya hechas (pedido del usuario, 2026-12-20: «funciona solo para rutas programadas, pero sin audio;
   para rutas ya hechas no funciona»). Puente nativo simulado: la voz de Android (TextToSpeech.speak) NO responde cuando se corta,
   como al tocar Terminar a media frase; antes la voz quedaba muda hasta reiniciar la app. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.addInitScript(()=>{const noop=new Proxy(function(){},{get:(t,k)=>k==='then'?undefined:noop,apply:()=>Promise.resolve({})});window.__said=[];
  const TTS={speak:o=>{window.__said.push(o.text);return new Promise(()=>{})}/* nunca responde */,stop:async()=>{},getSupportedLanguages:async()=>({languages:['es-CL']})};
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({TextToSpeech:TTS,BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})};
  localStorage.setItem('salidas-bici-tema','claro');localStorage.setItem('salidas-bici-aviso-bateria','1')});
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
/* una salida ya hecha (done) con su recorrido */
await p.evaluate(async()=>{const tr=[],pts=[];const t0=Date.now()/1000-86400;for(let i=0;i<80;i++){tr.push([-33.43+i*0.0005,-70.65,500+i]);pts.push([tr[i][0],tr[i][1],tr[i][2],t0+i*10])}
  await __t.storeNow([{id:'h1',name:'Salida hecha',date:new Date(t0*1000).toISOString().slice(0,10),time:'08:00',sport:'ruta',spd:25,done:true,imported:true,wps:[],track:tr,seg:[],samples:[],km:4.4,up:80,act:{pts,dist:4400,up:80,moving:800,elapsed:800}}])});
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(800);
await p.tap('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.tap('#segH');await p.waitForTimeout(500);
await p.tap('.tlmore[data-menu="h1"]');await p.waitForTimeout(300);
const items=await p.evaluate(()=>[...document.querySelectorAll('.tlpop button')].map(b=>b.textContent.trim()));ok(items.includes('Simular navegación'),'salida hecha: ⋮ ofrece «Simular navegación»');
await p.tap('.tlpop button:has-text("Simular navegación")');await p.waitForTimeout(3000);
const s=await p.evaluate(()=>({sim:!!(__t.nav&&__t.nav.sim),d:__t.nav&&Math.round(__t.nav.d),edit:__t.editId}));
ok(s.sim&&s.d>150,'la salida hecha se simula y avanza: '+s.d+' m');ok(s.edit==null,'no queda en edición (la salida no se modifica)');
const said1=await p.evaluate(()=>__said.slice());ok(said1.length>=1,'habla al empezar: «'+said1[0]+'»');
await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(400);ok(!(await p.isVisible('#mAct')),'al terminar no pide guardar');
/* la voz se cortó a media frase (speak no respondió): la segunda simulación igual habla */
await p.evaluate(()=>{__said.length=0});
await p.tap('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.tap('.tlmore[data-menu="h1"]');await p.waitForTimeout(300);
await p.tap('.tlpop button:has-text("Simular navegación")');await p.waitForTimeout(1500);
ok((await p.evaluate(()=>__said.length))>=1,'tras cortar la voz, la siguiente simulación vuelve a hablar: «'+(await p.evaluate(()=>__said[0]))+'»');
await p.evaluate(()=>__t.stopNav());
const sal=await p.evaluate(()=>__t.load().find(x=>x.id==='h1'));ok(sal&&sal.done&&sal.track.length===80,'la salida hecha queda igual');ok((await p.evaluate(()=>__t.load().length))===1,'no se creó ninguna salida');
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
