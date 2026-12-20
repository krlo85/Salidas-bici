/* BiciCleteam · capa de datos de salidas (repositorio único de las salidas)
   IndexedDB 'bicicleteam' v1, almacén 'kv' (claves: rides, photos, photo:<id>, subidas, rec:meta y rec:c:<n> = grabación en curso,
   conflict:<id>:<huella> = versiones distintas de una salida, raw:<id> = archivo original de una salida importada (act-import), ls-orig:<huella> / ls-ilegible:<huella> = copias del localStorage original);
   si IndexedDB no abre (3 intentos): modo degradado en localStorage (LS) con aviso, y al recuperarlo se UNE (lsMerge), nunca se borra.
   Contrato: initDB() al arrancar · load() copia en memoria ·
     storeNow(lista) guarda y devuelve una promesa true/false que se cumple SOLO cuando IndexedDB confirmó la transacción
       (si falla, la memoria no cambia: el que llama conserva sus datos y puede reintentar);
     store(lista) actualiza la memoria al instante y devuelve la misma promesa true/false (antes devolvía true sin esperar).
       Si falla, la lista queda en memoria marcada como pendiente y se reintenta en la próxima escritura o al pasar la app a segundo plano.
   Las escrituras van en cola: se confirman en el orden en que se pidieron (dos guardados seguidos no se pisan al revés).
   Ningún otro módulo abre IndexedDB: todos usan IDB, load, store o storeNow. Ver docs/ARCHITECTURE.md */
const IDB={p:null,db:null,
  /* apertura con reintentos (BUG-002): 3 intentos (0 · 0,3 · 1,2 s), 5 s de espera cada uno. Si fallan todos no queda guardada la promesa
     rechazada (antes un fallo dejaba IndexedDB inutilizable toda la sesión): el siguiente uso vuelve a intentar */
  open(){if(this.db)return Promise.resolve(this.db);return this.p||(this.p=(async()=>{let last;
    for(const w of [0,300,1200]){if(w)await new Promise(r=>setTimeout(r,w));
      try{const d=await this.open1();d.onversionchange=()=>{try{d.close()}catch(e){}this.reset()};d.onclose=()=>this.reset();this.db=d;return d}catch(e){last=e}}
    this.p=null;throw last||new Error('IndexedDB no responde')})())},
  open1(){return new Promise((ok,ko)=>{let r;try{r=indexedDB.open('bicicleteam',1)}catch(e){return ko(e)}const t=setTimeout(()=>ko(new Error('IndexedDB no responde')),5000);
    r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{clearTimeout(t);ok(r.result)};r.onerror=()=>{clearTimeout(t);ko(r.error||new Error('IndexedDB'))}})},
  reset(){this.db=null;this.p=null},
  /* transacción sobre la base abierta; si el navegador la cerró (InvalidStateError) se reabre una vez */
  async trx(mode){let d=await this.open();try{return mode?this.tx(d):d.transaction('kv')}catch(e){this.reset();d=await this.open();return mode?this.tx(d):d.transaction('kv')}},
  async get(k){const t=await this.trx();return new Promise((ok,ko)=>{const q=t.objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)})},
  /* transacción 'strict' donde el navegador lo permite: oncomplete = escrito en disco, no solo en caché */
  tx(d){try{return d.transaction('kv','readwrite',{durability:'strict'})}catch(e){return d.transaction('kv','readwrite')}},
  async set(k,v){const t=await this.trx(1);return new Promise((ok,ko)=>{t.objectStore('kv').put(v,k);t.oncomplete=()=>ok(true);t.onerror=t.onabort=()=>ko(t.error||new Error('idb'))})},
  /* varias claves en UNA transacción (todo o nada): put = [[clave,valor]…], del = [clave…] */
  async setMany(put,del){const t=await this.trx(1);return new Promise((ok,ko)=>{const st=t.objectStore('kv');(put||[]).forEach(([k,v])=>st.put(v,k));(del||[]).forEach(k=>st.delete(k));t.oncomplete=()=>ok(true);t.onerror=t.onabort=()=>ko(t.error||new Error('idb'))})},
  /* claves que empiezan por un prefijo (p. ej. 'photo:', 'rec:c:') */
  async keys(pre){const t=await this.trx();return new Promise((ok,ko)=>{const q=t.objectStore('kv').getAllKeys(IDBKeyRange.bound(pre,pre+'\uffff'));q.onsuccess=()=>ok(q.result.map(String));q.onerror=()=>ko(q.error)})}};
let RIDES=[],useIDB=false;
/* ---- almacenamiento con problemas (BUG-002) ----
   Si IndexedDB no abre, la app trabaja en «modo degradado»: lo nuevo se guarda en localStorage (LS), se muestra un aviso, el respaldo
   automático queda en pausa y se reintenta abrir IndexedDB (a los 15 s, 30 s, 1 min y luego cada 2 min, al volver a la app o con «Reintentar»).
   Al recuperar IndexedDB (al arrancar o durante la sesión) las salidas de LS se UNEN a las de IndexedDB (lsMerge): nunca se borran.
   Antes, initDB borraba LS en cuanto IndexedDB respondía y se perdían las salidas guardadas en una sesión con fallo. */
let storeDeg=null;/* null = normal · {why, since} = sin IndexedDB */
const onStoreRecover=[];/* lo que hay que recargar cuando vuelve IndexedDB (fotos, subidas, lista, grabación interrumpida) */
const strHash=t=>{let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16)};
/* lee LS sin tocarlo: {raw, list, bad} */
function lsRead(){let raw=null;try{raw=localStorage.getItem(LS)}catch(e){}if(raw==null)return {raw:null,list:[],bad:false};
  try{const v=JSON.parse(raw);if(Array.isArray(v)&&v.every(r=>r&&typeof r==='object'&&typeof r.id==='string'))return {raw,list:v,bad:false}}catch(e){}return {raw,list:[],bad:true}}
let lsMergeLast=null;/* resumen de la última unión, para el aviso y las pruebas */
/* une LS a las salidas de IndexedDB y devuelve la lista unida. Reglas:
   · salida solo en LS → se agrega; igual en ambos → nada; distinta → queda la de IndexedDB y la de LS se guarda aparte en
     'conflict:<id>:<huella>' (no se pierde ninguna versión; la huella hace que repetir la unión no duplique nada);
   · se guarda una copia del LS original en 'ls-orig:<huella>' (dato original, nunca se borra);
   · todo va en UNA transacción; después se RELEE IndexedDB y solo si están todas las salidas y las versiones aparte se borra LS;
   · LS ilegible: se copia a 'ls-ilegible:<huella>' y no se borra. */
async function lsMerge(base,L){const h=strHash(L.raw);
  if(L.bad){await IDB.set('ls-ilegible:'+h,{at:Date.now(),raw:L.raw});lsMergeLast={bad:true};return base}
  const byId=new Map(base.map(r=>[r.id,r])),out=base.slice(),add=[],conf=[];
  for(const r of L.list){const x=byId.get(r.id);if(!x){out.push(r);byId.set(r.id,r);add.push(r.id)}else if(JSON.stringify(x)!==JSON.stringify(r))conf.push({id:r.id,key:'conflict:'+r.id+':'+strHash(JSON.stringify(r)),ride:r})}
  await IDB.setMany([['rides',out],['ls-orig:'+h,{at:Date.now(),raw:L.raw}],...conf.map(c=>[c.key,{id:c.id,at:Date.now(),from:'localStorage',ride:c.ride}])]);
  /* verificación: releer y comparar antes de borrar LS */
  const chk=await IDB.get('rides'),m=new Map((Array.isArray(chk)?chk:[]).map(r=>[r.id,JSON.stringify(r)]));let ok=Array.isArray(chk)&&chk.length===out.length;
  for(const r of L.list){if(!m.has(r.id)){ok=false;break}if(!conf.some(c=>c.id===r.id)&&m.get(r.id)!==JSON.stringify(r)){ok=false;break}}
  for(const c of conf)if(ok&&!(await IDB.get(c.key)))ok=false;
  if(ok&&!(await IDB.get('ls-orig:'+h)))ok=false;
  if(ok){try{localStorage.removeItem(LS)}catch(e){}}
  lsMergeLast={add:add.length,conf:conf.length,removed:ok};
  if(add.length||conf.length)setTimeout(()=>toast(`Se unieron ${add.length} ${add.length===1?'salida guardada':'salidas guardadas'} mientras el almacenamiento fallaba${conf.length?` · ${conf.length} ${conf.length===1?'versión distinta quedó guardada':'versiones distintas quedaron guardadas'} aparte`:''}`),1200);
  return Array.isArray(chk)?chk:out}
/* abre IndexedDB, une LS y deja la app en modo normal; lanza si IndexedDB no responde */
async function idbAdopt(){if(!window.indexedDB)throw new Error('Este navegador no tiene IndexedDB');
  const idb=await IDB.get('rides'),base=Array.isArray(idb)?idb:[],L=lsRead();let list=base;
  if(L.raw!=null)list=await lsMerge(base,L);else if(idb==null)await IDB.set('rides',[]);
  if(!useIDB)storeGen++;useIDB=true;RIDES=list;storeDeg=null;stWarn();return list}
let idbRetryT=null,idbRetryN=0;
function degrade(e){useIDB=false;if(!storeDeg)storeDeg={why:String(e&&e.message||e||'IndexedDB no responde'),since:Date.now()};RIDES=lsRead().list;stWarn();idbRetryLater()}
function idbRetryLater(){clearTimeout(idbRetryT);const w=[15e3,30e3,60e3][idbRetryN]||120e3;idbRetryT=setTimeout(()=>idbRetryNow(),w)}
/* reintento (también desde el aviso): las escrituras pendientes terminan antes de unir (misma cola) */
async function idbRetryNow(){if(!storeDeg)return true;clearTimeout(idbRetryT);idbRetryN++;
  const p=storeQ.then(async()=>{await idbAdopt();return true});storeQ=p.catch(()=>{});
  try{await p}catch(e){console.warn('IndexedDB sigue sin responder',e);stWarn();idbRetryLater();return false}
  idbRetryN=0;for(const f of onStoreRecover)try{await f()}catch(e){console.warn('al recuperar el almacenamiento',e)}
  toast('Almacenamiento recuperado: tus salidas están de vuelta');return true}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&storeDeg)idbRetryNow()});
/* aviso visible mientras el almacenamiento está degradado */
function stWarn(){const el=document.getElementById('stWarn');if(!el)return;el.hidden=!storeDeg;
  if(storeDeg)el.querySelector('span').textContent=`No se pueden leer tus salidas guardadas (el almacenamiento del teléfono no responde). Lo que guardes ahora queda aparte y se unirá solo cuando responda. Respaldo automático en pausa.${idbRetryN?` Intentos: ${idbRetryN}.`:''}`}
async function initDB(){
  try{await idbAdopt()}catch(e){console.warn('IndexedDB',e);degrade(e)}
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
}
const load=()=>RIDES.slice();
/* motivo legible de un error de almacenamiento */
const storeWhy=e=>e&&(e.name==='QuotaExceededError'||/quota|space|espacio/i.test(String(e.message||e)))?'el teléfono no tiene espacio para la app':'el almacenamiento del teléfono no respondió';
let storeQ=Promise.resolve(),storeDirty=false,storeErr=null,storeGen=0;
/* escritura en cola; devuelve true/false cuando terminó (nunca lanza). El destino (IndexedDB o LS) es el que estaba activo al PEDIRLA:
   una lista armada en modo degradado (sin las salidas de IndexedDB) nunca se escribe sobre 'rides'. Si IndexedDB volvió entretanto,
   lo escrito en LS se vuelve a unir (lsLate) */
function storeWrite(a){const idb=useIDB,g=storeGen;const p=storeQ.then(async()=>{if(idb)await IDB.set('rides',a);else localStorage.setItem(LS,JSON.stringify(a));return true});
  storeQ=p.catch(()=>{});return p.then(()=>{storeErr=null;if(g!==storeGen)lsLate();if(typeof gdSoon==='function')gdSoon();return true},e=>{storeErr=e;console.warn('guardar salidas',e);return false})}
function lsLate(){const p=storeQ.then(async()=>{const L=lsRead();if(L.raw==null||!useIDB)return;const base=await IDB.get('rides');RIDES=await lsMerge(Array.isArray(base)?base:[],L);if(typeof renderRides==='function')renderRides()});storeQ=p.catch(e=>console.warn('unir salidas',e))}
/* guarda y espera la confirmación; solo entonces cambia la memoria. Si falla avisa y devuelve false (la memoria queda como estaba) */
async function storeNow(a){const g=storeGen,ok=await storeWrite(a);
  if(ok&&g===storeGen){RIDES=a;storeDirty=false}/* `a` sale de load(), que ya incluye lo pendiente: al confirmarse queda todo guardado */else toast('No se pudo guardar: '+storeWhy(storeErr));return ok}
/* compatibilidad: actualiza la memoria al instante (la interfaz lee load() en seguida) y devuelve la promesa de confirmación.
   `if(store(x))` sigue funcionando (una promesa es verdadera); para avisar «guardado» hay que esperar: `if(await store(x))` */
function store(a){RIDES=a;return storeWrite(a).then(ok=>{if(ok){if(RIDES===a)storeDirty=false}else{storeDirty=true;toast('No se pudo guardar: '+storeWhy(storeErr)+'. Tus cambios siguen en la app; se volverá a intentar.')}return ok})}
/* reintento de lo pendiente: al pasar la app a segundo plano o cerrarla */
function storeRetry(){if(storeDirty)return store(RIDES);return Promise.resolve(true)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')storeRetry()});
