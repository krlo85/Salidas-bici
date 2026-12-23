/* Tarjeta del Historial (opción A, 2026-12-23): mapa protagonista, datos secundarios solo si existen y frase de la subida comparada con la
   vez anterior. Entra por el camino real (barra inferior › Historial). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{for(const [tema,w] of [['oscuro',390],['claro',390],['oscuro',340]]){
 const p=await b.newPage({viewport:{width:w,height:844},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(t=>localStorage.setItem('salidas-bici-tema',t),tema);
 await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
 await p.evaluate(async()=>{
  /* 5 km planos, subida de 4 km al 7 % a vS m/s, 3 km planos; sen: con sensores; stop: detención de 12 min en la cima */
  const mk=(id,name,day,vS,{sen,stop,flat,via,la0=-33.42}={})=>{const pts=[];let la=la0,e=560,t=Date.parse(day+'T12:00:00Z')/1000;const t0=t,H=v=>sen?v:null;let mov=0;
   [[5000,0,8,125],[4000,flat?0:7,vS,162],[3000,0,8,130]].forEach(([L,g,v,hr],k)=>{for(let x=0;x<L;x+=20){la+=20/111320;e+=g/100*20;t+=20/v;mov+=20/v;pts.push([+la.toFixed(6),-70.62+Math.sin(la*60)*.004,Math.round(e*10)/10,Math.round(t),H(hr),H(80),null])}if(k===1&&stop)t+=720});
   const dist=12000;return {id,name,date:day,time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:pts.map(q=>q.slice(0,3)),seg:[],samples:[],km:12,up:flat?2:280,
    act:{dist,moving:Math.round(mov),elapsed:Math.round(t-t0),up:flat?2:280,start:t0*1000,pts,upv:2,...(sen?{tempAvg:24}:{}),...(via?{via}:{})}}};
  const L=mk('L','Lo Vásquez 2026','2026-12-07',2.1,{sen:1,stop:1,via:'bsc200',la0:-33.8});L.km=162.3;Object.assign(L.act,{dist:162300,moving:33240,elapsed:45960,up:1359});
  await __t.storeNow([L,mk('A','Cerro uno','2026-12-01',3.2),mk('B','San Cristóbal','2026-12-08',3.6,{sen:1,stop:1,via:'bsc200'}),mk('C','Cerro tres','2026-12-15',3.0,{sen:1}),mk('D','Plano','2026-12-18',7,{flat:1,la0:-33.6})])});
 await p.reload();await p.waitForTimeout(1200);
 await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#segH');await p.waitForFunction(()=>document.querySelectorAll('#rides .tlcl').length===4,null,{timeout:15000});
 const T=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.tlc')].map(c=>[c.dataset.card,{x:c.innerText.replace(/\s+/g,' '),ok:!!c.querySelector('.tlcl.ok'),ex:!!c.querySelector('.tlx'),map:c.firstElementChild.className}])));
 const tag=tema+' '+w+': ';
 ok(T.B.map==='tlmap','mapa primero en la tarjeta');ok(/12,0 km/.test(T.B.x)&&/280 m de subida/.test(T.B.x)&&/pedaleando/.test(T.B.x),tag+'datos principales');
 ok(/BSC200/.test(T.B.x)&&!/BSC200/.test(T.A.x),tag+'origen solo si se conoce');
 ok(T.B.ok&&/en \d+ min/.test(T.B.x)&&/2 min menos que antes/.test(T.B.x),tag+'subida más rápida destacada: '+T.B.x);
 ok(!T.C.ok&&/4 min más que antes/.test(T.C.x),tag+'subida más lenta, sin destacar');ok(!T.A.ok&&/ al \d,\d %/.test(T.A.x),tag+'primera vez: largo y pendiente');
 ok(/12 min detenido/.test(T.B.x)&&/ppm/.test(T.B.x)&&/80 rpm/.test(T.B.x)&&/24 °C/.test(T.B.x),tag+'detenido, pulso, cadencia y temperatura');
 ok(!T.A.ex&&!/ppm|rpm|°C|detenido/.test(T.A.x),tag+'sin sensores ni paradas no muestra esos datos');ok(!/subiste|que antes/i.test(T.D.x),tag+'salida plana sin frase de subida');
 const ov=await p.evaluate(()=>{const o=[];document.querySelectorAll('.tlc').forEach(c=>{const R=c.getBoundingClientRect();c.querySelectorAll('.tlb *,.tldt,.tlmore').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&!e.closest('.vh')&&(r.right>R.right+.5||r.left<R.left-.5))o.push(e.className||e.tagName)})});return [o,document.documentElement.scrollWidth-innerWidth]});
 ok(!ov[0].length&&ov[1]<=0,tag+'nada se sale de la tarjeta '+JSON.stringify(ov));
 await p.evaluate(()=>document.querySelector('.tlc[data-card="B"]').closest('li').scrollIntoView());await p.waitForTimeout(600);await p.screenshot({path:OUT+`tarjeta-${tema}-${w}.png`});
 /* compacta: la salida con todos los datos e insignias ocupa mucho menos que la primera versión (≈ 530 px en 390) */
 const hh=await p.evaluate(()=>['L','B'].map(i=>Math.round(document.querySelector('.tlc[data-card="'+i+'"]').offsetHeight)));ok(hh[0]<=(w<360?400:335),tag+'tarjeta compacta '+JSON.stringify(hh));
 if(w===390)ok(await p.evaluate(()=>document.querySelector('.tlc[data-card="L"] .tlx').offsetHeight<24),tag+'datos secundarios en una sola línea');
 if(w===390)ok(await p.evaluate(()=>[...document.querySelectorAll('.tlcl')].every(e=>e.offsetHeight<40)),tag+'frase de la subida en una sola línea');
 const gb=await p.evaluate(()=>{const e=document.querySelector('#bSet').getBoundingClientRect();scrollTo(0,0);const q=document.querySelector('#bSet').getBoundingClientRect();return [e.bottom,q.top,q.right-innerWidth]});
 ok(gb[0]<0&&gb[1]>=0&&gb[2]<=0,tag+'Ajustes queda arriba y no tapa el menú de las tarjetas '+JSON.stringify(gb));await p.screenshot({path:OUT+`tarjeta-arriba-${tema}-${w}.png`});
 await p.click('.tlc[data-card="B"] .tlmore');await p.waitForTimeout(200);ok(/Cambiar nombre/.test(await p.textContent('.tlpop'))&&await p.evaluate(()=>document.querySelector('#rv').hidden),tag+'el menú abre sin abrir la salida');
 await p.keyboard.press('Escape');await p.click('.tlc[data-card="B"] .tlmap');await p.waitForTimeout(500);ok(await p.evaluate(()=>!document.querySelector('#rv').hidden),tag+'tocar el mapa abre la salida');
 await p.close()}
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
