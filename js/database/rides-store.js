/* BiciCleteam · capa de datos de salidas (repositorio único de las salidas)
   IndexedDB 'bicicleteam' v1, almacén 'kv' (claves: rides, photos, photo:<id>, subidas, rec:meta y rec:c:<n> = grabación en curso);
   respaldo en localStorage (LS) si no hay IndexedDB.
   Contrato: initDB() al arrancar · load() copia en memoria ·
     storeNow(lista) guarda y devuelve una promesa true/false que se cumple SOLO cuando IndexedDB confirmó la transacción
       (si falla, la memoria no cambia: el que llama conserva sus datos y puede reintentar);
     store(lista) actualiza la memoria al instante y devuelve la misma promesa true/false (antes devolvía true sin esperar).
       Si falla, la lista queda en memoria marcada como pendiente y se reintenta en la próxima escritura o al pasar la app a segundo plano.
   Las escrituras van en cola: se confirman en el orden en que se pidieron (dos guardados seguidos no se pisan al revés).
   Ningún otro módulo abre IndexedDB: todos usan IDB, load, store o storeNow. Ver docs/ARCHITECTURE.md */
const IDB={p:null,open(){return this.p||(this.p=new Promise((ok,ko)=>{const r=indexedDB.open('bicicleteam',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}))},
  async get(k){const d=await this.open();return new Promise((ok,ko)=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)})},
  /* transacción 'strict' donde el navegador lo permite: oncomplete = escrito en disco, no solo en caché */
  tx(d){try{return d.transaction('kv','readwrite',{durability:'strict'})}catch(e){return d.transaction('kv','readwrite')}},
  async set(k,v){const d=await this.open();return new Promise((ok,ko)=>{const t=this.tx(d);t.objectStore('kv').put(v,k);t.oncomplete=()=>ok(true);t.onerror=t.onabort=()=>ko(t.error||new Error('idb'))})},
  /* varias claves en UNA transacción (todo o nada): put = [[clave,valor]…], del = [clave…] */
  async setMany(put,del){const d=await this.open();return new Promise((ok,ko)=>{const t=this.tx(d),st=t.objectStore('kv');(put||[]).forEach(([k,v])=>st.put(v,k));(del||[]).forEach(k=>st.delete(k));t.oncomplete=()=>ok(true);t.onerror=t.onabort=()=>ko(t.error||new Error('idb'))})},
  /* claves que empiezan por un prefijo (p. ej. 'photo:', 'rec:c:') */
  async keys(pre){const d=await this.open();return new Promise((ok,ko)=>{const q=d.transaction('kv').objectStore('kv').getAllKeys(IDBKeyRange.bound(pre,pre+'\uffff'));q.onsuccess=()=>ok(q.result.map(String));q.onerror=()=>ko(q.error)})}};
let RIDES=[],useIDB=false;
async function initDB(){
  let old=[];try{old=JSON.parse(localStorage.getItem(LS))||[]}catch(e){}
  try{if(!window.indexedDB)throw 0;let a=await IDB.get('rides');
    if(a==null){a=old;await IDB.set('rides',a)}
    useIDB=true;RIDES=Array.isArray(a)?a:[];
    if(localStorage.getItem(LS)!=null)try{localStorage.removeItem(LS)}catch(e){}
  }catch(e){useIDB=false;RIDES=old}
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
}
const load=()=>RIDES.slice();
/* motivo legible de un error de almacenamiento */
const storeWhy=e=>e&&(e.name==='QuotaExceededError'||/quota|space|espacio/i.test(String(e.message||e)))?'el teléfono no tiene espacio para la app':'el almacenamiento del teléfono no respondió';
let storeQ=Promise.resolve(),storeDirty=false,storeErr=null;
/* escritura en cola; devuelve true/false cuando terminó (nunca lanza) */
function storeWrite(a){const p=storeQ.then(async()=>{if(useIDB)await IDB.set('rides',a);else localStorage.setItem(LS,JSON.stringify(a));return true});
  storeQ=p.catch(()=>{});return p.then(()=>{storeErr=null;if(typeof gdSoon==='function')gdSoon();return true},e=>{storeErr=e;console.warn('guardar salidas',e);return false})}
/* guarda y espera la confirmación; solo entonces cambia la memoria. Si falla avisa y devuelve false (la memoria queda como estaba) */
async function storeNow(a){const ok=await storeWrite(a);
  if(ok){RIDES=a;storeDirty=false}/* `a` sale de load(), que ya incluye lo pendiente: al confirmarse queda todo guardado */else toast('No se pudo guardar: '+storeWhy(storeErr));return ok}
/* compatibilidad: actualiza la memoria al instante (la interfaz lee load() en seguida) y devuelve la promesa de confirmación.
   `if(store(x))` sigue funcionando (una promesa es verdadera); para avisar «guardado» hay que esperar: `if(await store(x))` */
function store(a){RIDES=a;return storeWrite(a).then(ok=>{if(ok){if(RIDES===a)storeDirty=false}else{storeDirty=true;toast('No se pudo guardar: '+storeWhy(storeErr)+'. Tus cambios siguen en la app; se volverá a intentar.')}return ok})}
/* reintento de lo pendiente: al pasar la app a segundo plano o cerrarla */
function storeRetry(){if(storeDirty)return store(RIDES);return Promise.resolve(true)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')storeRetry()});
