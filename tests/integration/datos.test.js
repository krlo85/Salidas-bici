/* Integración: almacenamiento, respaldos, importación y paso de datos entre módulos. Solo datos de prueba en un contexto aislado. */
const seed=p=>p.evaluate(async()=>{const ymd=d=>d.toISOString().slice(0,10);const mk=(id,da,km,min,o={})=>{const d=new Date();d.setDate(d.getDate()-da);d.setHours(8,0,0,0);const t0=d.getTime()/1000,n=Math.round(min*12),pts=[];
  for(let i=0;i<=n;i++){const f=i/n;pts.push([-33.4+f*0.09*km/10,-70.6,500+(f>.3&&f<.4?(f-.3)*1800:f>=.4?180:0),t0+i*5,o.hr??null,null,null])}
  return {id,name:o.name||('Salida '+id),date:ymd(d),time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km,up:180,act:{pts,dist:km*1000,moving:min*60,elapsed:min*60+300,up:180,max:40,start:d.getTime(),upv:2},...(o.esf?{esf:o.esf}:{})}};
  const L=[mk('a',10,30,75,{hr:140,esf:{rpe:5,t:1}}),mk('b',3,32,72,{hr:145}),mk('c',1,30,70),{id:'p',name:'Planificada',date:'',time:'',sport:'ruta',done:false,km:20,up:100,wps:[],track:[],samples:[]}];
  await __t.storeNow(L);localStorage.setItem('salidas-bici-metas',JSON.stringify({km:500}));return L.length});
module.exports=[
 {name:'guardar y consultar salidas (IndexedDB)',run:async(p,t)=>{await seed(p);await p.reload();await p.waitForFunction(()=>window.__t&&__t.load().length===4,null,{timeout:8000});
   t.eq(await p.evaluate(()=>__t.load().map(r=>r.id).sort()),['a','b','c','p'],0,'mismas salidas tras recargar')}},
 {name:'editar el nombre de una salida sin tocar la grabación',run:async(p,t)=>{await seed(p);const before=await p.evaluate(()=>JSON.stringify(__t.load().find(r=>r.id==='b').act));
   await p.evaluate(async()=>{const L=__t.load().map(r=>r.id==='b'?{...r,name:'Renombrada'}:r);await __t.storeNow(L)});const r=await p.evaluate(()=>__t.load().find(x=>x.id==='b'));
   t.eq(r.name,'Renombrada');t.ok(JSON.stringify(r.act)===before,'act intacto')}},
 {name:'borrar una salida desde el menú ⋮: confirma, borra y ajusta los datos',run:async(p,t)=>{await seed(p);await p.evaluate(()=>{__t.showTab('mine');document.querySelector('#segH').click()});await p.waitForTimeout(400);
   const before=await p.evaluate(()=>__t.perfActs().acts.length);let ans=false;p.on('dialog',d=>ans?d.accept():d.dismiss());
   const menu=async()=>{await p.click('.tlmore[data-menu="c"]');await p.waitForTimeout(200);await p.click('.tlpop button:has-text("Borrar salida")');await p.waitForTimeout(400)};
   await menu();t.eq(await p.evaluate(()=>__t.load().some(r=>r.id==='c')),true,0,'cancelar no borra');
   ans=true;await menu();t.eq(await p.evaluate(()=>__t.load().some(r=>r.id==='c')),false,0,'aceptar borra');
   t.eq(await p.evaluate(()=>__t.perfActs().acts.length),before-1,0,'estadísticas ajustadas');t.eq(await p.evaluate(()=>document.querySelectorAll('.tlc').length),2,0,'historial ajustado');
   await p.reload();await p.waitForFunction(()=>window.__t&&__t.load().length===3,null,{timeout:8000});t.ok(true,'el borrado persiste al recargar');
   await p.evaluate(()=>__t.showTab('home'));t.ok(!/Salida c\b/.test(await p.evaluate(()=>document.querySelector('#homeB').textContent)),'Inicio ya no la muestra')}},
 {name:'borrar una ruta planificada desde su menú ⋮ y desde la vista',run:async(p,t)=>{await seed(p);p.on('dialog',d=>d.accept());
   await p.evaluate(async()=>{const L=__t.load();L.push({id:'p2',name:'Otra ruta',date:'',time:'',sport:'ruta',done:false,km:15,up:80,wps:[],track:[[-33.4,-70.6,500],[-33.41,-70.61,510],[-33.42,-70.62,520]],samples:[]});await __t.storeNow(L);__t.showTab('mine');document.querySelector('#segP').click()});await p.waitForTimeout(400);
   await p.click('.tlmore[data-menu="p"]');await p.waitForTimeout(200);await p.click('.tlpop button:has-text("Borrar ruta")');await p.waitForTimeout(400);
   t.eq(await p.evaluate(()=>__t.load().some(r=>r.id==='p')),false,0,'borrada desde ⋮');
   await p.evaluate(()=>__t.viewRide('p2'));await p.waitForTimeout(500);await p.click('#rvMore');await p.waitForTimeout(200);await p.click('.tlpop button:has-text("Borrar ruta")');await p.waitForTimeout(400);
   t.eq(await p.evaluate(()=>__t.load().some(r=>r.id==='p2')),false,0,'borrada desde la vista');t.ok(await p.evaluate(()=>document.querySelector('#rv').hidden),'la vista se cierra')}},
 {name:'respaldo → restauración en una base vacía',run:async(p,t)=>{await seed(p);
   const r=await p.evaluate(async()=>{const bk=JSON.parse(JSON.stringify(await __t.buildBackup()));await __t.storeNow([]);localStorage.removeItem('salidas-bici-metas');const n=await __t.importBackup(bk);await new Promise(r=>setTimeout(r,300));
     return {n,ids:__t.load().map(r=>r.id).sort(),esf:(__t.load().find(r=>r.id==='a')||{}).esf,metas:localStorage.getItem('salidas-bici-metas'),pts:__t.load().find(r=>r.id==='b').act.pts.length}});
   t.eq(r.n,4,0,'salidas restauradas');t.eq(r.ids,['a','b','c','p']);t.eq(r.esf&&r.esf.rpe,5,0,'registro de esfuerzo');t.ok(r.metas,'preferencias restauradas');t.ok(r.pts>800,'puntos GPS completos')}},
 {name:'restaurar dos veces no duplica salidas',run:async(p,t)=>{await seed(p);const r=await p.evaluate(async()=>{const bk=JSON.parse(JSON.stringify(await __t.buildBackup()));const n1=await __t.importBackup(bk),n2=await __t.importBackup(bk);return [n1,n2,__t.load().length]});t.eq(r,[0,0,4])}},
 {name:'respaldos inválidos se rechazan sin tocar los datos',run:async(p,t)=>{await seed(p);const r=await p.evaluate(async()=>{const out=[];for(const o of [null,{},{app:'otra',data:{}},{app:'salidas-bici'}]){try{await __t.importBackup(o);out.push('aceptado')}catch(e){out.push('rechazado')}}return [out,__t.load().length]});
   t.eq(r[0],['rechazado','rechazado','rechazado','rechazado']);t.eq(r[1],4,0,'datos intactos');
   await p.evaluate(()=>{__t.showTab('set')});const inp=await p.$('#bkFile');if(!inp)t.skip('sin selector de archivo');await inp.setInputFiles({name:'malo.json',mimeType:'application/json',buffer:Buffer.from('{no es json')});await p.waitForTimeout(300);
   t.ok(/no es un respaldo válido/.test(await p.evaluate(()=>document.querySelector('.toast')?.textContent||'')),'aviso al usuario')}},
 {name:'respaldo antiguo (salidas sin campos nuevos) se restaura y se puede ver',run:async(p,t)=>{const r=await p.evaluate(async()=>{const old={app:'salidas-bici',v:1,data:{'salidas-bici-v1':JSON.stringify([{id:'old1',name:'Vieja',date:'2025-03-01',time:'09:00',done:true,km:20,up:200,act:{dist:20000,moving:3600,up:200,pts:[[-33.4,-70.6,500,1.74e9],[-33.41,-70.6,520,1.74e9+600],[-33.42,-70.6,510,1.74e9+1200]]}}])}};
   const n=await __t.importBackup(old);await new Promise(r=>setTimeout(r,300));let ok=true;try{__t.perfActs();__t.trState();__t.viewRide('old1')}catch(e){ok=e.message}return [n,ok]});t.eq(r,[1,true])}},
 {name:'importar GPX → ruta en Planificar',run:async(p,t)=>{let x='<?xml version="1.0"?><gpx version="1.1"><trk><name>Ruta GPX</name><trkseg>';for(let i=0;i<40;i++)x+=`<trkpt lat="${-33.4+i*0.001}" lon="-70.6"><ele>${500+i}</ele></trkpt>`;x+='</trkseg></trk></gpx>';
   await p.evaluate(()=>__t.showTab('plan'));await (await p.$('#file')).setInputFiles({name:'ruta.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(x)});await p.waitForTimeout(800);
   const r=await p.evaluate(()=>({n:__t.track.length,name:document.querySelector('#fName').value}));t.eq(r.n,40,0,'puntos');t.eq(r.name,'Ruta GPX')}},
 {name:'salida → rendimiento, subidas, comparador y carga',run:async(p,t)=>{await seed(p);const r=await p.evaluate(()=>{const A=__t.perfActs();const rb=__t.load().find(x=>x.id==='b');return {acts:A.acts.length,cl:__t.clForRide(rb).length,cmp:!!__t.cmMetrics(rb).dist,load:__t.trLoad(__t.load().find(x=>x.id==='a')).rpe,st:__t.trState().level}});
   t.eq(r.acts,3,0,'salidas hechas (sin la planificada)');t.ok(r.cl>=1,'subida detectada');t.ok(r.cmp,'comparador');t.eq(r.load,375,0,'carga sRPE');t.ok(!!r.st,'estado de fatiga')}},
 {name:'carga y fatiga: calendario por mes con navegación',run:async(p,t)=>{await seed(p);await p.evaluate(()=>__t.trOpen());await p.waitForTimeout(500);
   const st=()=>p.evaluate(()=>({mes:document.querySelector('.trch b').textContent,dias:document.querySelectorAll('#trCal .trcw:not(:first-of-type) i:not(.pad)').length,sig:document.querySelector('[data-trm="1"]').disabled}));
   const T=new Date(),M=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];const a=await st();
   t.eq(a.mes,M[T.getMonth()]+' '+T.getFullYear(),0,'mes actual');t.eq(a.dias,new Date(T.getFullYear(),T.getMonth()+1,0).getDate(),0,'días del mes');t.ok(a.sig,'no avanza más allá del mes actual')}},
 {name:'navegación entre pantallas sin errores',run:async(p,t)=>{await seed(p);for(const tab of ['home','plan','mine','set','home']){await p.click(tab==='set'?'#bSet':`.bnav [data-tab=${tab}]`);await p.waitForTimeout(250);t.eq(await p.evaluate(()=>document.body.dataset.tab),tab)}
   for(const s of ['#segP','#segH']){await p.click('.bnav [data-tab=mine]');await p.click(s);await p.waitForTimeout(250)}
   /* Historial ya no repite «Rendimiento»: ese panel es el botón Performance (pedido del usuario, 2026-12-20) */
   t.ok(!(await p.isVisible('#segG')),'Historial sin la pestaña Rendimiento repetida');
   await p.click('#bPerf');await p.waitForTimeout(300);t.eq(await p.evaluate(()=>document.body.dataset.seg),'prog',0,'Performance en la barra');
   for(const f of ['hzOpen','cmOpen','trOpen','clHist']){await p.evaluate(f=>__t[f](),f);await p.waitForTimeout(300);t.ok(await p.evaluate(()=>!!document.querySelector('.sheet:not([hidden])')),f+' abre');await p.evaluate(()=>document.querySelectorAll('.sheet').forEach(x=>x.hidden=true))}}},
];
