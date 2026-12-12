/* BiciCleteam · capa de datos de salidas (repositorio único de las salidas)
   IndexedDB 'bicicleteam' v1, almacén 'kv' (claves: rides, photos, photo:<id>, subidas); respaldo en localStorage (LS) si no hay IndexedDB.
   Contrato: initDB() al arrancar · load() copia en memoria · storeNow(lista) guarda y devuelve true/false · store(lista) guarda sin esperar.
   Ningún otro módulo abre IndexedDB: todos usan IDB, load, store o storeNow. Ver docs/ARCHITECTURE.md */
/* las salidas se guardan en IndexedDB (cientos de MB) y no en localStorage (5 MB); en memoria queda una copia para leer sin esperar */
const IDB={p:null,open(){return this.p||(this.p=new Promise((ok,ko)=>{const r=indexedDB.open('bicicleteam',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}))},
  async get(k){const d=await this.open();return new Promise((ok,ko)=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)})},
  async set(k,v){const d=await this.open();return new Promise((ok,ko)=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>ok(true);t.onerror=t.onabort=()=>ko(t.error||new Error('idb'))})}};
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
/* guarda y avisa si falló; devuelve una promesa con true/false */
async function storeNow(a){
  try{if(useIDB)await IDB.set('rides',a);else localStorage.setItem(LS,JSON.stringify(a));RIDES=a;if(typeof gdSoon==='function')gdSoon();return true}
  catch(e){toast('No se pudo guardar: el teléfono no tiene espacio para la app');return false}}
const store=a=>{RIDES=a;storeNow(a);return true};
