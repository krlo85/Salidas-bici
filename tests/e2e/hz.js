const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(900);
await p.evaluate(async()=>{const T=Date.now()/1000-86400;const mk=(id,name,date,seg)=>{const pts=[];let t=Math.round(Date.parse(date+'T12:00:00Z')/1000),la=-33.4;seg.forEach(([dur,hr,step])=>{for(let k=0;k<dur;k+=step){t+=step;la+=step*6/111320;pts.push([+la.toFixed(6),-70.6,500,t,hr,85,null])}});return {id,name,date,time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:20,up:0,act:{dist:20000,moving:1800,elapsed:2000,up:0,start:pts[0][3]*1000,pts,upv:2}}};
  const ymdA=d=>{const x=new Date(Date.now()-d*864e5);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
  await __t.storeNow([mk('H1','Con pulso',ymdA(2),[[600,120,1],[300,160,1],[20,185,1],[60,null,1],[10,0,1],[10,300,1],[120,140,120],[60,150,5]]),mk('H2','Con pulso 2',ymdA(5),[[900,135,1],[300,175,1]]),mk('N1','Sin pulso',ymdA(3),[[600,null,1]])]);
  localStorage.setItem('t-orig',JSON.stringify(__t.load()));localStorage.setItem('salidas-bici-perfil',JSON.stringify({hrMax:190,hrRest:50,age:0,kg:0,hrSet:true,ftp:0}))});
await p.reload();await p.waitForTimeout(1000);
// 1-2-5 % FC máx.
const z1=await p.evaluate(()=>({b:__t.hzBounds().b,cl:[113,114,132,133,151,152,170,171,190,25,231,null].map(h=>h+'→'+(__t.hrZone(h)==null?'∅':'Z'+(__t.hrZone(h)+1))).join(' ')}));
console.log('2/5 % FC máx (190): límites',z1.b.join(','),'(esperado 114,133,152,171) |',z1.cl);
// 6-7-9 tiempos y porcentajes
const t1=await p.evaluate(()=>{const t=__t.hrTimes(__t.load().find(r=>r.id==='H1').act.pts);return {z:t.z,none:t.none,tot:t.tot,avg:t.avg,max:t.max,pc:t.z.map(v=>Math.round(v/t.tot*100))}});
console.log('6/7/9 tiempo por zona (s):',t1.z.join('/'),'| sin datos',t1.none,'s (60 nulo + 20 inválidos) | total',t1.tot,'| % ',t1.pc.join('/'),'| prom',t1.avg,'máx',t1.max,'(esperado Z2 600, Z3 60, Z4 300, Z5 20; la pausa de 120 s no cuenta)');
// 8 sin pulso
console.log('8 sin pulso:',await p.evaluate(()=>{const t=__t.hrTimes(__t.load().find(r=>r.id==='N1').act.pts);const A=__t.hrAgg(__t.load());return 'any='+t.any+' tot='+t.tot+' none='+t.none+' | agregado: con '+A.with+', sin '+A.without}));
// 1,3 Karvonen desde la pantalla
await p.click('.bnav [data-tab=mine]');await p.click('#bSet');await p.waitForTimeout(200);await p.evaluate(()=>__t.hzOpen());await p.waitForTimeout(300);
await p.check('input[name="hzM"][value="karvonen"]');await p.waitForTimeout(300);
console.log('3 Karvonen (máx 190, reposo 50): límites',await p.evaluate(()=>__t.hzBounds().b.join(',')),'(esperado 134,148,162,176) | tabla:',await p.evaluate(()=>[...document.querySelectorAll('.hzt tbody tr')].map(r=>r.children[1].textContent+'('+r.children[2].textContent+')').join(' ')));
// 10 cambio de parámetros recalcula, datos originales iguales
console.log('10 con Karvonen H1:',await p.evaluate(()=>__t.hrTimes(__t.load().find(r=>r.id==='H1').act.pts).z.join('/')),'| 11 salidas sin cambios:',await p.evaluate(()=>JSON.stringify(__t.load())===localStorage.getItem('t-orig')));
// 1 FCM/FCR desde la pantalla y persistencia
await p.fill('#hzMax','185');await p.dispatchEvent('#hzMax','change');await p.fill('#hzRest','55');await p.dispatchEvent('#hzRest','change');await p.waitForTimeout(200);
await p.reload();await p.waitForTimeout(900);console.log('1 FCM/FCR guardadas tras recargar:',await p.evaluate(()=>[__t.prof.hrMax,__t.prof.hrRest,__t.prof.hrSet,__t.hzCfg.method].join(',')));
// 4 personalizadas, válidas e inválidas
await p.click('.bnav [data-tab=mine]');await p.click('#bSet');await p.evaluate(()=>__t.hzOpen());await p.waitForTimeout(200);await p.check('input[name="hzM"][value="custom"]');await p.waitForTimeout(200);
for(const [i,v] of [[0,120],[1,140],[2,155],[3,170]]){await p.fill(`[data-hzc="${i}"]`,String(v));await p.dispatchEvent(`[data-hzc="${i}"]`,'change');await p.waitForTimeout(80)}
console.log('4 personalizadas 120/140/155/170:',await p.evaluate(()=>[119,120,154,155,169,170].map(h=>h+'→Z'+(__t.hrZone(h)+1)).join(' ')));
await p.fill('[data-hzc="2"]','130');await p.dispatchEvent('[data-hzc="2"]','change');await p.waitForTimeout(200);console.log('   inválidas (155→130):',await p.evaluate(()=>document.querySelector('.hzwarn')&&document.querySelector('.hzwarn').textContent),'| zona',await p.evaluate(()=>__t.hrZone(150)));
await p.fill('[data-hzc="2"]','155');await p.dispatchEvent('[data-hzc="2"]','change');await p.waitForTimeout(200);
// análisis histórico con filtros
await p.click('[data-hzp="30"]');await p.waitForTimeout(200);console.log('análisis 30 días:',await p.evaluate(()=>document.querySelector('#hzAn').innerText.replace(/\n/g,' ').slice(0,200)));
await p.click('[data-hzp="act"]');await p.waitForTimeout(200);console.log('   una salida:',await p.evaluate(()=>document.querySelector('#hzAn .hzk').innerText.replace(/\n/g,' ')));
await p.click('[data-hzp="30"]');await p.check('[data-hzs="H1"]');await p.check('[data-hzs="H2"]');await p.waitForTimeout(200);console.log('   comparar:',await p.evaluate(()=>[...document.querySelectorAll('.hzc')].map(c=>c.innerText.replace(/\n/g,' ')).join(' || ')));
await p.screenshot({path:OUT+'hz1.png'});await p.evaluate(()=>document.querySelector('#hzAn').scrollIntoView());await p.waitForTimeout(150);await p.screenshot({path:OUT+'hz2.png'});
// 12 integraciones: Rendimiento, subidas, carga, ciclocomputador y avisos en ruta
await p.click('#hzwBack');await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(200);await p.click('#bPerf');await p.waitForTimeout(600);await p.click('.psec[data-psec=hr] > summary');await p.waitForTimeout(200);console.log('12 Rendimiento:',await p.evaluate(()=>{const c=[...document.querySelectorAll('#formBox .card')].find(c=>/Zonas cardíacas/.test(c.innerText));return c?c.querySelector('.note:last-of-type').textContent:'(sin tarjeta)'}));
console.log('   carga (módulo 7, usa FCM/FCR del perfil):',await p.evaluate(()=>JSON.stringify(__t.rideLoad(__t.load().find(r=>r.id==='H1')))));
await p.click('.bnav [data-tab=plan]');await p.evaluate(()=>{__t.sens.dev.hr={id:'x'};__t.sens.hr=null});await p.click('#bGo');await p.waitForTimeout(500);
await p.evaluate(()=>{__t.sens.hr=180;__t.sens.hrT=Date.now();__t.hzCfg.al.max=175;__t.hzLive()});console.log('   aviso límite (180 > 175):',await p.textContent('.toast'),'| ciclocomputador zona:',await p.evaluate(()=>{const z=__t.hrZone(180);return 'Z'+(z+1)}));
await p.evaluate(()=>{window.__off+=30000;__t.hzLive();window.__off+=21000;__t.hzLive()});await p.waitForTimeout(100);console.log('   aviso no se repite antes de 2 min:',await p.evaluate(()=>Object.keys(__t.hzSt.at).join(',')),'| sensor perdido (30 s sin datos):',await p.textContent('.toast'));
await p.evaluate(()=>{__t.sens.hr=172;__t.sens.hrT=Date.now();__t.hzCfg.al.max=0;__t.hzCfg.al.hiZ=5;__t.hzCfg.al.hiMin=1;__t.hzLive();window.__off+=61000;__t.sens.hrT=Date.now();__t.hzLive()});console.log('   intensidad alta sostenida (Z5 1 min):',await p.textContent('.toast'));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
