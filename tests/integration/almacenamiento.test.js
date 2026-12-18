/* BUG-002 · Almacenamiento seguro: IndexedDB que falla y vuelve, unión con localStorage sin perder salidas, versiones en conflicto,
   fallos repetidos, protección del respaldo y persistencia al cerrar y abrir. «Cerrar y abrir» = recargar en el mismo contexto.
   La falla de IndexedDB se simula reemplazando indexedDB.open según la marca 't-rompe' de localStorage ('1' = siempre falla,
   'nK' = fallan las K próximas aperturas). Solo datos de prueba en un contexto aislado. */
const R=(id,name)=>({id,name:name||('Salida '+id),date:'',time:'',sport:'ruta',done:false,km:1,up:0,wps:[],track:[],seg:[],samples:[]});
const rompible=p=>p.addInitScript(()=>{const real=indexedDB.open.bind(indexedDB);
  indexedDB.open=function(...a){const f=localStorage.getItem('t-rompe');window.__opens=(window.__opens||0)+1;
    if(f==='1')throw new Error('IndexedDB no disponible (prueba)');
    if(f&&f[0]==='n'){const n=+f.slice(1);if(n>0){localStorage.setItem('t-rompe','n'+(n-1));throw new Error('falla transitoria (prueba)')}}
    return real(...a)}});
const listo=p=>p.waitForFunction(()=>window.__t&&document.querySelector('.bnav')&&(__t.useIDB||__t.storeDeg),null,{timeout:20000});
const reabrir=async p=>{await p.reload();await listo(p);await p.waitForTimeout(400)};
const ids=p=>p.evaluate(()=>__t.load().map(r=>r.id).sort());
const idb=p=>p.evaluate(async()=>{const r=await __t.IDB.get('rides');return {rides:(r||[]).map(x=>x.id).sort(),orig:(await __t.IDB.keys('ls-orig:')).length,conf:await __t.IDB.keys('conflict:'),ileg:(await __t.IDB.keys('ls-ilegible:')).length}});
const ls=p=>p.evaluate(()=>{const v=localStorage.getItem('salidas-bici-v1');try{return v==null?null:JSON.parse(v).map(r=>r.id).sort()}catch(e){return 'ilegible'}});
/* sesión con IndexedDB caído en la que se guarda la salida B (queda en localStorage) */
const sesionCaida=async(p,t)=>{await p.evaluate(R=>__t.storeNow([R]),R('A'));await p.evaluate(()=>localStorage.setItem('t-rompe','1'));await reabrir(p);
  t.ok(await p.evaluate(()=>!!__t.storeDeg&&!__t.useIDB),'modo degradado');t.ok(await p.isVisible('#stWarn'),'aviso visible');
  t.ok(/No se pueden leer tus salidas guardadas/.test(await p.textContent('#stWarn')),'texto del aviso');t.eq(await ids(p),[],0,'A no se ve (está en IndexedDB)');
  t.ok(await p.evaluate(R=>__t.storeNow([...__t.load(),R]),R('B')),'guardar B en modo degradado');t.eq(await ls(p),['B'],0,'B quedó en localStorage')};
/* respaldo en el teléfono simulado (Capacitor) */
const nativo=p=>p.addInitScript(()=>{const files={};window.__files=files;const noop=new Proxy({},{get:()=>async()=>({})});
  const FS={async writeFile(o){files[o.directory+':'+o.path]=o.data;return {uri:'file:///'+o.directory+'/'+o.path}},async readdir(o){const pre=o.directory+':'+o.path+'/';return {files:Object.keys(files).filter(k=>k.startsWith(pre)).map(k=>({name:k.slice(pre.length)}))}},
    async deleteFile(o){delete files[o.directory+':'+o.path]},async rename(o){const a=o.directory+':'+o.from,b=(o.toDirectory||o.directory)+':'+o.to;if(!(a in files))throw new Error('no existe');if(b in files)throw new Error('ya existe');files[b]=files[a];delete files[a]},
    async getUri(o){return {uri:'file:///'+o.directory+'/'+o.path}}};
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({Filesystem:FS,Share:{async share(o){(window.__shares=window.__shares||[]).push(o)}},BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})}});
const F='DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json',FR='DOCUMENTS:BiciCleteam/respaldo-bicicleteam-revisar.json';
module.exports=[
 {name:'recuperación de IndexedDB durante la sesión («Reintentar»): las salidas guardadas en la sesión caída se unen sin perder ninguna',setup:rompible,run:async(p,t)=>{
   await sesionCaida(p,t);await p.evaluate(()=>localStorage.setItem('t-rompe','0'));
   await p.click('#stRetry');await p.waitForFunction(()=>!__t.storeDeg,null,{timeout:8000});
   t.ok(!(await p.isVisible('#stWarn')),'aviso oculto');t.eq(await ids(p),['A','B'],0,'A y B visibles');const d=await idb(p);
   t.eq(d.rides,['A','B'],0,'A y B en IndexedDB');t.eq(await ls(p),null,0,'localStorage se borró después de verificar');t.eq(d.orig,1,0,'copia del original guardada (ls-orig)')}},
 {name:'migración al abrir la app: lo guardado sin IndexedDB se une y persiste al cerrar y abrir (sin duplicados)',setup:rompible,run:async(p,t)=>{
   await sesionCaida(p,t);await p.evaluate(()=>localStorage.setItem('t-rompe','0'));await reabrir(p);
   t.ok(await p.evaluate(()=>__t.useIDB&&!__t.storeDeg),'modo normal');t.eq(await ids(p),['A','B'],0,'unidas al abrir');t.eq(await ls(p),null,0,'localStorage borrado tras verificar');
   for(let i=0;i<2;i++){await reabrir(p);t.eq(await ids(p),['A','B'],0,'cerrar y abrir #'+(i+1))}
   const d=await idb(p);t.eq(d.rides,['A','B']);t.eq(d.conf.length,0,0,'sin conflictos');t.eq(d.orig,1,0,'una copia del original')}},
 {name:'conflicto: la misma salida distinta en IndexedDB y en localStorage conserva ambas versiones (idempotente)',run:async(p,t)=>{
   await p.evaluate(R=>__t.storeNow([R]),R('A','Original'));
   await p.evaluate(L=>localStorage.setItem('salidas-bici-v1',JSON.stringify(L)),[R('A','Cambiada sin IndexedDB'),R('C')]);await reabrir(p);
   t.eq(await ids(p),['A','C']);t.eq(await p.evaluate(()=>__t.load().find(r=>r.id==='A').name),'Original',0,'queda la versión de IndexedDB');
   let d=await idb(p);t.eq(d.conf.length,1,0,'una versión aparte');t.eq(await p.evaluate(k=>__t.IDB.get(k).then(v=>v.ride.name),d.conf[0]),'Cambiada sin IndexedDB',0,'la versión de localStorage no se perdió');
   t.eq(await ls(p),null,0,'localStorage borrado tras verificar');
   await p.evaluate(L=>localStorage.setItem('salidas-bici-v1',JSON.stringify(L)),[R('A','Cambiada sin IndexedDB'),R('C')]);await reabrir(p);
   d=await idb(p);t.eq(d.conf.length,1,0,'repetir la unión no duplica versiones');t.eq(await ids(p),['A','C'])}},
 {name:'fallos repetidos: sigue en modo degradado sin perder nada; una falla transitoria se supera con los reintentos de apertura',setup:rompible,run:async(p,t)=>{
   await sesionCaida(p,t);
   for(let i=1;i<=3;i++){t.eq(await p.evaluate(()=>__t.idbRetryNow()),false,0,'reintento '+i+' falla');t.eq(await ls(p),['B'],0,'B intacta en localStorage')}
   t.ok(/Intentos: 3/.test(await p.textContent('#stWarn')),'el aviso cuenta los intentos');t.ok(await p.evaluate(()=>window.__opens>=9),'cada reintento prueba 3 aperturas: '+await p.evaluate(()=>window.__opens));
   await p.evaluate(()=>localStorage.setItem('t-rompe','n2'));await reabrir(p);t.ok(await p.evaluate(()=>__t.useIDB&&!__t.storeDeg),'2 fallas transitorias: abre al tercer intento');
   t.eq(await ids(p),['A','B'],0,'y une B')}},
 {name:'guardar en modo degradado justo cuando vuelve IndexedDB no pisa las salidas (se une después)',setup:rompible,run:async(p,t)=>{
   await sesionCaida(p,t);await p.evaluate(()=>localStorage.setItem('t-rompe','0'));
   await p.evaluate(async R=>{const rec=__t.idbRetryNow(),w=__t.storeNow([...__t.load(),R]);await Promise.all([rec,w]);await new Promise(r=>setTimeout(r,800))},R('B2'));
   t.eq((await idb(p)).rides,['A','B','B2'],0,'A, B y B2 en IndexedDB');t.eq(await ids(p),['A','B','B2'],0,'en pantalla');await reabrir(p);t.eq(await ids(p),['A','B','B2'],0,'al reabrir')}},
 {name:'si la verificación falla no se borra localStorage; localStorage ilegible se copia y no se borra',run:async(p,t)=>{
   await p.evaluate(R=>__t.storeNow([R]),R('A'));
   const r=await p.evaluate(async B=>{localStorage.setItem('salidas-bici-v1',JSON.stringify([B]));const g=__t.IDB.get.bind(__t.IDB);
     __t.IDB.get=async k=>{const v=await g(k);return k==='rides'&&Array.isArray(v)?v.filter(x=>x.id!=='B'):v};/* la relectura no encuentra B */
     const base=await g('rides');await __t.lsMerge(base,__t.lsRead());__t.IDB.get=g;return {last:__t.lsMergeLast,ls:localStorage.getItem('salidas-bici-v1')!=null}},R('B'));
   t.eq(r.last.removed,false,0,'verificación fallida');t.ok(r.ls,'localStorage se conserva');
   await p.evaluate(()=>localStorage.setItem('salidas-bici-v1','{roto'));await reabrir(p);
   t.eq(await ls(p),'ilegible',0,'el original ilegible sigue ahí');t.eq((await idb(p)).ileg,1,0,'copia en IndexedDB');t.ok((await ids(p)).includes('A'),'A intacta')}},
 {name:'protección del respaldo: en modo degradado el respaldo automático queda en pausa y el anterior no se toca',setup:async p=>{await rompible(p);await nativo(p)},run:async(p,t)=>{
   await p.evaluate(R=>__t.storeNow([R,{...R,id:'A2'}]),R('A'));await p.evaluate(()=>__t.bkAfterRide());await p.waitForTimeout(300);
   const before=await p.evaluate(F=>window.__files[F],F);t.ok(before&&JSON.parse(before).cuenta.salidas===2,'respaldo íntegro con 2 salidas');
   /* los archivos simulados viven en memoria: se guardan para la sesión siguiente */
   await p.evaluate(()=>sessionStorage.setItem('t-files',JSON.stringify(window.__files)));
   await p.addInitScript(()=>{const s=sessionStorage.getItem('t-files');if(s)Object.assign(window.__files,JSON.parse(s))});
   await p.evaluate(()=>localStorage.setItem('t-rompe','1'));await reabrir(p);t.ok(await p.evaluate(()=>!!__t.storeDeg),'modo degradado');
   await p.evaluate(R=>__t.storeNow([...__t.load(),R]),R('B'));await p.evaluate(()=>__t.bkAfterRide());await p.waitForTimeout(300);
   t.eq(await p.evaluate(F=>window.__files[F],F),before,0,'el respaldo íntegro no se reemplazó');t.ok(/Respaldo automático en pausa/.test(await p.textContent('#toast')),'aviso: '+await p.textContent('#toast'));
   t.eq(await p.evaluate(()=>(window.__shares||[]).length),0,0,'no ofrece compartir un respaldo incompleto')}},
 {name:'protección del respaldo: con menos salidas que el anterior (sin borrados que lo expliquen) se guarda aparte; con borrados, reemplaza',setup:nativo,run:async(p,t)=>{
   await p.evaluate(Rs=>__t.storeNow(Rs),['A','B','C','D','E'].map(x=>R(x)));await p.evaluate(()=>__t.bkAfterRide());await p.waitForTimeout(300);
   const ok5=await p.evaluate(F=>JSON.parse(window.__files[F]).cuenta.salidas,F);t.eq(ok5,5,0,'respaldo con 5');
   await p.evaluate(Rs=>__t.storeNow(Rs),['A','B'].map(x=>R(x)));/* faltan 3 sin borrados registrados */await p.evaluate(()=>__t.bkAfterRide());await p.waitForTimeout(300);
   t.eq(await p.evaluate(F=>JSON.parse(window.__files[F]).cuenta.salidas,F),5,0,'el de 5 sigue intacto');t.eq(await p.evaluate(F=>JSON.parse(window.__files[F]).cuenta.salidas,FR),2,0,'el de 2 se guardó aparte para revisar');
   t.ok(/menos salidas/.test(await p.textContent('#toast')),'aviso');
   await p.evaluate(()=>localStorage.setItem('salidas-bici-borradas-desde-respaldo','3'));await p.evaluate(()=>__t.bkAfterRide());await p.waitForTimeout(300);
   t.eq(await p.evaluate(F=>JSON.parse(window.__files[F]).cuenta.salidas,F),2,0,'3 borrados confirmados explican la diferencia: reemplaza');
   t.eq(await p.evaluate(()=>localStorage.getItem('salidas-bici-borradas-desde-respaldo')),'0',0,'contador de borrados reiniciado')}},
 {name:'borrar una salida (confirmado) cuenta para el respaldo; exportar en modo degradado marca el archivo como incompleto',setup:rompible,run:async(p,t)=>{
   await p.evaluate(Rs=>__t.storeNow(Rs),[R('A'),R('B')]);p.on('dialog',d=>d.accept());await p.evaluate(()=>__t.delRide('A'));await p.waitForTimeout(300);
   t.eq(await p.evaluate(()=>localStorage.getItem('salidas-bici-borradas-desde-respaldo')),'1',0,'borrado contado');
   await p.evaluate(()=>localStorage.setItem('t-rompe','1'));await reabrir(p);await p.evaluate(()=>__t.showTab('set'));await p.click('#rowBk summary');
   const dl=p.waitForEvent('download',{timeout:8000});await p.click('#bBk');const d=await dl;t.eq(d.suggestedFilename(),'respaldo-bicicleteam-incompleto.json',0,'nombre de archivo');
   const o=JSON.parse(require('fs').readFileSync(await d.path(),'utf8'));t.ok(!!o.incompleto,'marcado como incompleto');
   const ver=await p.evaluate(async o=>{try{await __t.bkCheck(o);return 'ok'}catch(e){return e.message}},o);t.eq(ver,'ok',0,'la marca va dentro de la verificación (archivo válido)')}},
];
