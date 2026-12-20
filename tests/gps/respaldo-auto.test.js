/* Respaldo automático después de cada salida: en la app Android (puente nativo simulado) se guarda solo en
   Documentos/BiciCleteam/respaldo-bicicleteam.json (un solo archivo que se reemplaza) y se abre «Compartir» con ese archivo; en la web aparece «Enviar respaldo a Drive». Contexto aislado. */
/* el aviso de batería (primera grabación en Android) se da por visto: estas pruebas son del respaldo, no del aviso (ver tests/gps/cortes.test.js) */
const nativo=p=>p.addInitScript(()=>{localStorage.setItem('salidas-bici-aviso-bateria','1');const files={},calls=window.__nat={write:[],del:[],share:[]};
  const noop=new Proxy({},{get:()=>async()=>({})});
  const FS={async writeFile(o){if(window.__noDocs&&o.directory==='DOCUMENTS')throw new Error('sin permiso');calls.write.push(o.directory+':'+o.path);files[o.directory+':'+o.path]=o.data;return {uri:'file:///'+o.directory+'/'+o.path}},
    async readdir(o){const pre=o.directory+':'+o.path+'/';return {files:Object.keys(files).filter(k=>k.startsWith(pre)).map(k=>({name:k.slice(pre.length)}))}},
    async deleteFile(o){calls.del.push(o.path);delete files[o.directory+':'+o.path]},
    /* como en algunos Android: renombrar no reemplaza un archivo que ya existe */
    async rename(o){const a=o.directory+':'+o.from,b=(o.toDirectory||o.directory)+':'+o.to;if(!(a in files))throw new Error('no existe');if(b in files)throw new Error('ya existe');files[b]=files[a];delete files[a]},
    async getUri(o){return {uri:'file:///'+o.directory+'/'+o.path}}};
  window.__files=files;
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({Filesystem:FS,Share:{async share(o){calls.share.push(o)}},BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})}});
const start=async p=>{await p.click('.bnav #bGo');await p.waitForTimeout(400);const go=await p.$('#goFree');if(go&&await go.isVisible()){await go.click();await p.waitForTimeout(300)}
  await p.waitForFunction(()=>__t.nav&&__t.nav.rec,null,{timeout:5000})};
const ride=async(p,n=80)=>{await start(p);await p.evaluate(n=>{for(let i=0;i<n;i++){window.__off+=1000;window.__lat=(window.__lat??-33.43)+6/111195;__t.onPos(window.__lat,-70.65,6,0,false,500)}},n);
  await p.evaluate(()=>{try{__t.ccClose()}catch(e){}__t.stopNav()});await p.waitForTimeout(300);await p.click('#mSave');await p.waitForTimeout(1500)};
module.exports=[
 {name:'Android: al guardar una salida queda UN respaldo en Documentos/BiciCleteam con la salida incluida y se abre Compartir',setup:nativo,run:async(p,t)=>{
   await ride(p);const r=await p.evaluate(()=>{const k=Object.keys(window.__files).filter(x=>x.startsWith('DOCUMENTS:BiciCleteam/'));const o=JSON.parse(window.__files['DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json']||'{}');
     return {k,v:o.v,rides:JSON.parse((o.data||{})['salidas-bici-v1']||'[]').length,share:window.__nat.share.map(s=>s.files[0])}});
   t.eq(r.k,['DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json'],0,'un solo archivo, sin temporales');t.eq(r.v,2,0,'respaldo v2');t.eq(r.rides,1,0,'incluye la salida recién guardada');
   t.eq(r.share,['file:///DOCUMENTS/BiciCleteam/respaldo-bicicleteam.json'],0,'Compartir con ese archivo');t.ok(await p.isVisible('#mDone'),'sigue la ventana «Salida guardada»');
   await p.evaluate(()=>{__t.showTab('set')});t.ok(/Documentos\/BiciCleteam\/respaldo-bicicleteam\.json/.test(await p.textContent('#abkInfo')),'Ajustes muestra el último: '+await p.textContent('#abkInfo'))}},
 {name:'Android: la segunda salida reemplaza el mismo archivo (sigue habiendo uno, ahora con las dos salidas)',setup:nativo,run:async(p,t)=>{
   await ride(p);await p.click('#mdClose').catch(()=>{});await p.waitForTimeout(200);await ride(p);
   const r=await p.evaluate(()=>{const k=Object.keys(window.__files).filter(x=>x.startsWith('DOCUMENTS:BiciCleteam/'));const o=JSON.parse(window.__files['DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json']);return {k,rides:JSON.parse(o.data['salidas-bici-v1']).length}});
   t.eq(r,{k:['DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json'],rides:2})}},
 {name:'Android: si falla la escritura, el respaldo anterior queda intacto',setup:nativo,run:async(p,t)=>{
   await ride(p);const before=await p.evaluate(()=>window.__files['DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json']);await p.click('#mdClose').catch(()=>{});
   await p.evaluate(()=>{const FS=window.Capacitor.Plugins.Filesystem,w=FS.writeFile;FS.writeFile=async o=>{if(/tmp$/.test(o.path))throw new Error('se cortó');return w(o)}});
   await ride(p);t.eq(await p.evaluate(()=>window.__files['DOCUMENTS:BiciCleteam/respaldo-bicicleteam.json']),before,0,'el archivo anterior no se tocó')}},
 {name:'Android: sin permiso en Documentos va a la carpeta de la app y avisa',setup:async p=>{await nativo(p);await p.addInitScript(()=>{window.__noDocs=true})},run:async(p,t)=>{
   await ride(p);const r=await p.evaluate(()=>Object.keys(window.__files).filter(x=>x.startsWith('EXTERNAL:')).length);t.eq(r,1,0,'guardado en la carpeta de la app');
   await p.evaluate(()=>__t.showTab('set'));t.ok(/carpeta de la app/.test(await p.textContent('#abkInfo')),'lo indica en Ajustes')}},
 {name:'Android: con los dos interruptores apagados no hace nada',setup:nativo,run:async(p,t)=>{await p.evaluate(()=>__t.showTab('set'));await p.click('#rowBk summary');await p.waitForTimeout(200);
   await p.click('#abkOn');await p.click('#abkSh');t.eq(await p.evaluate(()=>localStorage.getItem('salidas-bici-autorespaldo')),'{"on":false,"share":false}',0,'ajuste guardado');
   await p.evaluate(()=>__t.showTab('home'));await ride(p);t.eq(await p.evaluate(()=>[window.__nat.write.filter(x=>/BiciCleteam/.test(x)).length,window.__nat.share.length]),[0,0])}},
 {name:'web: «Enviar respaldo a Drive» aparece en «Salida guardada» y entrega el respaldo con la salida',run:async(p,t)=>{
   await ride(p);t.ok(await p.isVisible('#mdBk'),'botón visible');const dl=p.waitForEvent('download',{timeout:5000});await p.click('#mdBk');const d=await dl;
   t.eq(d.suggestedFilename(),'respaldo-bicicleteam.json',0,'nombre fijo');
   const o=JSON.parse(require('fs').readFileSync(await d.path(),'utf8'));t.eq(JSON.parse(o.data['salidas-bici-v1']).length,1,0,'incluye la salida')}},
];
