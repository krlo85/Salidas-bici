/* AUD-03 · Respaldo integral: salidas, ajustes (zonas, rendimiento, ciclocomputador, unidades, metas…), fotos de IndexedDB y su relación
   con las salidas. «Instalación limpia» = otro contexto del navegador (IndexedDB y localStorage vacíos). Solo datos de prueba. */
const KEYS={'salidas-bici-zonas':'{"m":"karvonen"}','salidas-bici-rendimiento':'{"p":"year"}','salidas-bici-ciclocomputador':'{"auto":true}','salidas-bici-unidades':'mi','salidas-bici-metas':'[{"k":"km","v":500}]','salidas-bici-perfil':'{"hrMax":185,"hrRest":52}','salidas-bici-pantallas':'[["v","done"]]'};
/* 2 salidas hechas + 1 planificada, 3 fotos (2 de la salida s1 por `rid`, 1 suelta), ajustes */
const seed=p=>p.evaluate(async K=>{const pts=[];for(let i=0;i<300;i++)pts.push([-33.4+i*0.0002,-70.6,500+i*0.2,1.75e9+i*5,140,85,null]);
  const L=[{id:'s1',name:'Con fotos',date:'2026-11-01',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:6.6,up:60,act:{pts,dist:6600,moving:1500,elapsed:1600,up:60,max:30,start:1.75e12,upv:2},esf:{rpe:6,t:5}},
    {id:'s2',name:'Otra',date:'2026-11-03',time:'09:00',sport:'gravel',done:true,wps:[],track:[],seg:[],samples:[],km:3,up:10,act:{pts:pts.slice(0,100),dist:3000,moving:700,elapsed:800,up:10,max:25,start:1.751e12,upv:2}},
    {id:'p1',name:'Planificada',date:'',time:'',sport:'ruta',done:false,km:20,up:100,wps:[],track:[],seg:[],samples:[]}];
  if(!await __t.storeNow(L))throw new Error('seed');Object.entries(K).forEach(([k,v])=>localStorage.setItem(k,v));
  const img=async c=>{const cv=document.createElement('canvas');cv.width=40;cv.height=30;const g=cv.getContext('2d');g.fillStyle=c;g.fillRect(0,0,40,30);return new File([await new Promise(r=>cv.toBlob(r,'image/jpeg',.9))],'f.jpg',{type:'image/jpeg'})};
  await __t.addPhoto(await img('#c00'),{lat:-33.399,lng:-70.6},{rid:'s1',t:1.75e9+100});await __t.addPhoto(await img('#0c0'),{lat:-33.398,lng:-70.6},{rid:'s1',t:1.75e9+200});await __t.addPhoto(await img('#00c'),{lat:-33.5,lng:-70.7});
  return __t.PHOTOS.length},KEYS);
/* huella del estado: salidas, fotos (índice + bytes) y ajustes */
const snap=p=>p.evaluate(async K=>{const ph=[];for(const x of __t.PHOTOS){const b=await __t.photoBlob(x.id);const u=new Uint8Array(await b.arrayBuffer());let h=0;for(const c of u)h=(h*31+c)>>>0;ph.push([x.id,x.rid||'',x.lat,x.lng,b.size,h].join('|'))}
  return {rides:JSON.stringify(__t.load().slice().sort((a,b)=>a.id<b.id?-1:1)),photos:ph.sort(),keys:Object.keys(K).map(k=>k+'='+localStorage.getItem(k))}},KEYS);
/* instalación limpia en otro contexto */
async function fresh(p){const ctx=await p.context().browser().newContext({viewport:{width:390,height:844}});const q=await ctx.newPage();const errs=[];q.on('pageerror',e=>errs.push(e.message));
  await q.addInitScript(()=>{window.__off=0;localStorage.setItem('salidas-bici-tema','claro')});await q.goto('http://localhost:8765/_test.html');await q.waitForFunction(()=>window.__t&&document.querySelector('.bnav'),null,{timeout:15000});await q.waitForTimeout(500);return {ctx,q,errs}}
const restoreUi=async(q,json,answers)=>{if(!q.__ans){q.__ans=[];q.on('dialog',d=>{const a=q.__ans.length?q.__ans.shift():true;(a?d.accept():d.dismiss()).catch(()=>{})})}q.__ans.splice(0,q.__ans.length,...answers);
  await q.evaluate(()=>{document.querySelector('#toast').textContent=''});
  await q.evaluate(()=>__t.showTab('set'));await (await q.$('#bkFile')).setInputFiles({name:'respaldo.json',mimeType:'application/json',buffer:Buffer.from(json)});
  await q.waitForFunction(()=>/Respaldo restaurado|no es un respaldo|dañado|incompleto|versión más nueva|No se pud/.test(document.querySelector('#toast').textContent),null,{timeout:15000});return q.textContent('#toast')};
module.exports=[
 {name:'el respaldo trae versión, fecha, verificación, salidas, ajustes y fotos con su relación (y nada de secretos)',run:async(p,t)=>{t.eq(await seed(p),3,0,'fotos de prueba');
   await p.evaluate(()=>{localStorage.setItem('salidas-bici-strava','{"access_token":"x"}');localStorage.setItem('salidas-bici-cols-cache','{}')});
   const o=await p.evaluate(async()=>{const b=await __t.buildBackup();return {v:b.v,fecha:!!Date.parse(b.fecha),alg:b.sum.alg,sum:!!b.sum.v,cuenta:b.cuenta,keys:Object.keys(b.data).sort(),idx:b.fotos.idx.map(x=>x.rid||'').sort(),b:b.fotos.b.map(x=>x.b64.length>100)}});
   t.eq(o.v,2,0,'versión del formato');t.ok(o.fecha,'fecha');t.ok(o.sum,'verificación '+o.alg);t.eq(o.cuenta,{salidas:3,fotos:3,claves:o.keys.length-1});
   for(const k of ['salidas-bici-zonas','salidas-bici-rendimiento','salidas-bici-ciclocomputador','salidas-bici-unidades','salidas-bici-metas','salidas-bici-perfil','salidas-bici-pantallas','salidas-bici-v1'])t.ok(o.keys.includes(k),'incluye '+k);
   t.ok(!o.keys.includes('salidas-bici-strava'),'sin token de Strava');t.ok(!o.keys.includes('salidas-bici-cols-cache'),'sin cachés');t.eq(o.idx,['','s1','s1'],0,'relación foto → salida');t.eq(o.b,[true,true,true],0,'imágenes')}},
 {name:'exportar → instalación limpia → restaurar por la interfaz: salidas, ajustes, fotos y relaciones iguales',run:async(p,t)=>{await seed(p);const a=await snap(p);
   const json=await p.evaluate(async()=>JSON.stringify(await __t.buildBackup()));const {ctx,q,errs}=await fresh(p);
   try{t.eq(await q.evaluate(()=>[__t.load().length,__t.PHOTOS.length]),[0,0],0,'instalación vacía');
     const tx=await restoreUi(q,json,[true]);t.ok(/Respaldo restaurado: 3 salidas nuevas, 3 fotos/.test(tx),'aviso: '+tx);
     const b=await snap(q);t.eq(b.rides,a.rides,0,'salidas idénticas');t.eq(b.photos,a.photos,0,'fotos idénticas (bytes, ubicación y salida)');t.eq(b.keys,a.keys,0,'ajustes');
     await q.reload();await q.waitForFunction(()=>window.__t&&__t.load().length===3,null,{timeout:10000});await q.waitForTimeout(600);t.eq((await snap(q)).photos,a.photos,0,'fotos tras volver a abrir');
     t.eq(await q.evaluate(()=>__t.ridePhotos(__t.load().find(r=>r.id==='s1')).length),2,0,'la salida muestra sus 2 fotos');
     t.eq(errs,[],0,'sin errores de JavaScript')}finally{await ctx.close()}}},
 {name:'restaurar sobre datos existentes: no duplica, no pisa salidas, y los ajustes distintos solo se reemplazan si se acepta',run:async(p,t)=>{await seed(p);
   const json=await p.evaluate(async()=>JSON.stringify(await __t.buildBackup()));
   await p.evaluate(()=>{localStorage.setItem('salidas-bici-unidades','km');const L=__t.load();L[0]={...L[0],name:'Cambiada aquí'};return __t.storeNow(L)});
   let tx=await restoreUi(p,json,[true,false]);t.ok(/sin salidas nuevas/.test(tx)&&/conservaron 1 ajustes/.test(tx),'aviso: '+tx);
   t.eq(await p.evaluate(()=>[__t.load().length,__t.PHOTOS.length,__t.load().find(r=>r.id==='s1').name,localStorage.getItem('salidas-bici-unidades')]),[3,3,'Cambiada aquí','km'],0,'sin duplicados ni sobrescritura');
   tx=await restoreUi(p,json,[true,true]);t.eq(await p.evaluate(()=>[__t.load().length,__t.PHOTOS.length,localStorage.getItem('salidas-bici-unidades')]),[3,3,'mi'],0,'al aceptar, se reemplaza el ajuste');
   const n=await p.evaluate(async()=>(await __t.IDB.keys('photo:')).length);t.eq(n,3,0,'sin fotos duplicadas en IndexedDB')}},
 {name:'cancelar en el resumen no restaura nada',run:async(p,t)=>{await seed(p);const json=await p.evaluate(async()=>JSON.stringify(await __t.buildBackup()));const {ctx,q}=await fresh(p);
   try{q.on('dialog',d=>d.dismiss().catch(()=>{}));await q.evaluate(()=>__t.showTab('set'));await (await q.$('#bkFile')).setInputFiles({name:'r.json',mimeType:'application/json',buffer:Buffer.from(json)});await q.waitForTimeout(800);
     t.eq(await q.evaluate(()=>[__t.load().length,__t.PHOTOS.length,localStorage.getItem('salidas-bici-zonas')]),[0,0,null])}finally{await ctx.close()}}},
 {name:'respaldos dañados, cortados, modificados o de una versión futura: error claro y no se toca nada',run:async(p,t)=>{await seed(p);const json=await p.evaluate(async()=>JSON.stringify(await __t.buildBackup()));const {ctx,q}=await fresh(p);
   try{const o=JSON.parse(json);
     const mod=JSON.parse(json);mod.data['salidas-bici-unidades']='km';
     const ph=JSON.parse(json);ph.fotos.b[0].b64=ph.fotos.b[0].b64.slice(0,-40);
     const fut=JSON.parse(json);fut.v=9;
     const noid=JSON.parse(json);noid.data['salidas-bici-v1']=JSON.stringify([{name:'sin id'}]);delete noid.sum;
     const cases=[['cortado',json.slice(0,json.length/2),/no es un respaldo válido/],['ajuste modificado',JSON.stringify(mod),/dañado o incompleto/],['foto cortada',JSON.stringify(ph),/dañado o incompleto/],['versión futura',JSON.stringify(fut),/versión más nueva/],['sin verificación',JSON.stringify(noid),/incompleto|dañado/]];
     for(const [n,txt,re] of cases){const tx=await restoreUi(q,txt,[true,true]);t.ok(re.test(tx),n+': '+tx);t.eq(await q.evaluate(()=>[__t.load().length,__t.PHOTOS.length,localStorage.getItem('salidas-bici-unidades')]),[0,0,null],0,n+': nada restaurado')}}
   finally{await ctx.close()}}},
 {name:'respaldo antiguo (v1, sin fotos ni verificación) se sigue restaurando',run:async(p,t)=>{const {ctx,q}=await fresh(p);
   try{const v1={app:'salidas-bici',v:1,fecha:'2026-10-01T10:00:00Z',data:{'salidas-bici-v1':JSON.stringify([{id:'v1a',name:'Vieja',date:'2025-03-01',time:'09:00',done:true,km:20,up:200,act:{dist:20000,moving:3600,up:200,pts:[[-33.4,-70.6,500,1.74e9],[-33.41,-70.6,520,1.74e9+600]]}}]),'salidas-bici-zonas':'{"m":"fcm"}','salidas-bici-metas':'[]'}};
     const tx=await restoreUi(q,JSON.stringify(v1),[true]);t.ok(/1 salida nueva/.test(tx),'aviso: '+tx);t.eq(await q.evaluate(()=>[__t.load().map(r=>r.id),localStorage.getItem('salidas-bici-zonas')]),[['v1a'],'{"m":"fcm"}'])}finally{await ctx.close()}}},
 {name:'sin espacio al restaurar fotos: error claro, sin salidas a medias, y al reintentar se completa sin duplicar',run:async(p,t)=>{await seed(p);const json=await p.evaluate(async()=>JSON.stringify(await __t.buildBackup()));const {ctx,q}=await fresh(p);
   try{await q.evaluate(()=>{window.__sm=__t.IDB.setMany;let n=0;__t.IDB.setMany=function(put,del){if(put&&put[0]&&String(put[0][0]).startsWith('photo:')&&++n>1)return Promise.reject(new DOMException('lleno','QuotaExceededError'));return window.__sm.call(this,put,del)}});
     const tx=await restoreUi(q,json,[true]);t.ok(/No se pudieron guardar las fotos.*espacio.*1 de 3/.test(tx),'aviso: '+tx);t.eq(await q.evaluate(()=>[__t.load().length,__t.PHOTOS.length]),[0,1],0,'ninguna salida, 1 foto con su índice');
     await q.evaluate(()=>{__t.IDB.setMany=window.__sm});const tx2=await restoreUi(q,json,[true]);t.ok(/3 salidas nuevas, 2 fotos/.test(tx2),'reintento: '+tx2);
     t.eq(await q.evaluate(async()=>[__t.load().length,__t.PHOTOS.length,(await __t.IDB.keys('photo:')).length]),[3,3,3],0,'completo y sin duplicados')}finally{await ctx.close()}}},
];
