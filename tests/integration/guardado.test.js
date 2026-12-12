/* AUD-02 · Confirmación real del guardado: store()/storeNow() se cumplen cuando IndexedDB confirmó la transacción;
   si falla, se avisa, no se dice «guardado» y los datos siguen en memoria para reintentar. Contexto aislado, datos de prueba. */
const R=(id,name)=>({id,name,date:'',time:'',sport:'ruta',done:false,km:10,up:50,wps:[],track:[[-33.4,-70.6],[-33.41,-70.6]],seg:[],samples:[]});
const failIDB=p=>p.evaluate(()=>{window.__set=__t.IDB.set;__t.IDB.set=function(k,v){return k==='rides'?Promise.reject(new DOMException('lleno','QuotaExceededError')):window.__set.call(this,k,v)}});
const okIDB=p=>p.evaluate(()=>{__t.IDB.set=window.__set});
const disk=p=>p.evaluate(async()=>((await __t.IDB.get('rides'))||[]).map(r=>r.id+':'+r.name));
module.exports=[
 {name:'storeNow devuelve true solo después de que IndexedDB confirmó (lectura directa del disco)',run:async(p,t)=>{
   const r=await p.evaluate(async()=>{const ok=await __t.storeNow([{id:'a',name:'A',done:false}]);const d=await __t.IDB.get('rides');return [ok,d.map(x=>x.id)]});t.eq(r,[true,['a']])}},
 {name:'store devuelve una promesa que se cumple al confirmar (y `if(store(x))` sigue funcionando)',run:async(p,t)=>{
   const r=await p.evaluate(async()=>{const pr=__t.store([{id:'b',name:'B'}]);const mem=__t.load().map(x=>x.id);const truthy=!!pr;const ok=await pr;const d=(await __t.IDB.get('rides')).map(x=>x.id);return {mem,truthy,ok,d}});
   t.eq(r,{mem:['b'],truthy:true,ok:true,d:['b']})}},
 {name:'escrituras seguidas quedan en el orden pedido (la última gana)',run:async(p,t)=>{
   const r=await p.evaluate(async()=>{const a=[];for(let i=0;i<8;i++)a.push(__t.store([{id:'x',name:'v'+i}]));const res=await Promise.all(a);return [res.every(Boolean),(await __t.IDB.get('rides'))[0].name,__t.load()[0].name]});t.eq(r,[true,'v7','v7'])}},
 {name:'falla de IndexedDB: storeNow devuelve false, avisa y no cambia la memoria',run:async(p,t)=>{await p.evaluate(()=>__t.storeNow([{id:'a',name:'A'}]));await failIDB(p);
   const r=await p.evaluate(async()=>{const ok=await __t.storeNow([{id:'a',name:'A'},{id:'n',name:'Nueva'}]);return {ok,mem:__t.load().map(x=>x.id)}});
   t.eq(r,{ok:false,mem:['a']});t.ok(/No se pudo guardar: el teléfono no tiene espacio/.test(await p.textContent('#toast')),'aviso');t.eq(await disk(p),['a:A'],0,'disco sin cambios')}},
 {name:'falla con store: los cambios quedan en memoria, se avisa y se guardan al reintentar',run:async(p,t)=>{await p.evaluate(()=>__t.storeNow([{id:'a',name:'A'}]));await failIDB(p);
   const ok=await p.evaluate(()=>__t.store([{id:'a',name:'A2'}]));t.eq(ok,false,0,'devuelve false');t.eq(await p.evaluate(()=>__t.load()[0].name),'A2',0,'memoria conserva el cambio');
   t.ok(/se volverá a intentar/.test(await p.textContent('#toast')),'aviso');t.eq(await disk(p),['a:A'],0,'disco aún sin el cambio');
   await okIDB(p);t.eq(await p.evaluate(()=>__t.storeRetry()),true,0,'reintento');t.eq(await disk(p),['a:A2'],0,'guardado al reintentar')}},
 {name:'guardar una ruta (Guardar y programar) con IndexedDB fallando: no dice «guardada» ni abre «Programar»',run:async(p,t)=>{
   await p.evaluate(()=>{__t.showTab('plan');__t.track=[[-33.40,-70.6,500],[-33.41,-70.6,510],[-33.42,-70.6,520]];__t.samples=[];document.querySelector('#fName').value='Ruta prueba'});
   /* #rsSave (visible con una ruta calculada, que necesita BRouter) llama a #bSave: se llama ese mismo manejador */
   await failIDB(p);await p.evaluate(()=>document.querySelector('#bSave').click());await p.waitForTimeout(500);
   t.ok(await p.isHidden('#mProg'),'no abre «Programar» como si se hubiera guardado');t.ok(/No se pudo guardar/.test(await p.textContent('#toast')),'avisa el error');t.eq(await disk(p),[],0,'nada en disco');
   await okIDB(p);await p.evaluate(()=>document.querySelector('#bSave').click());await p.waitForTimeout(500);t.ok(await p.isVisible('#mProg'),'con IndexedDB bien, sigue el flujo normal');t.eq((await disk(p)).length,1,0,'guardada')}},
 {name:'descripción de una salida con IndexedDB fallando: no dice «Descripción guardada»',run:async(p,t)=>{await p.evaluate(()=>__t.storeNow([{id:'r1',name:'Ruta',date:'',time:'',sport:'ruta',done:false,km:2,up:0,wps:[],track:[[-33.4,-70.6,500],[-33.41,-70.6,500],[-33.42,-70.6,500]],seg:[],samples:[{d:0,lat:-33.4,lng:-70.6,e:500},{d:1100,lat:-33.41,lng:-70.6,e:500},{d:2200,lat:-33.42,lng:-70.6,e:500}]}]));
   await p.evaluate(()=>__t.viewRide('r1'));await p.waitForTimeout(500);await failIDB(p);await p.click('#rvDesc');await p.fill('#rvDescIn','Nota nueva');await p.evaluate(()=>document.querySelector('#rvDescIn').blur());await p.waitForTimeout(400);
   const tx=await p.textContent('#toast');t.ok(!/Descripción guardada/.test(tx)&&/No se pudo guardar/.test(tx),'aviso: '+tx);t.eq(await p.evaluate(()=>__t.load()[0].notes),'Nota nueva',0,'queda en memoria');
   await okIDB(p);await p.evaluate(()=>__t.storeRetry());t.eq(await p.evaluate(async()=>(await __t.IDB.get('rides'))[0].notes),'Nota nueva',0,'guardada al reintentar')}},
];
