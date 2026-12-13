/* Respaldo automático después de cada salida: en la app Android (puente nativo simulado) se guarda solo en Documentos/BiciCleteam,
   quedan los 5 últimos y se abre «Compartir» con ese archivo; en la web aparece «Enviar respaldo a Drive». Contexto aislado. */
const nativo=p=>p.addInitScript(()=>{const files={},calls=window.__nat={write:[],del:[],share:[]};
  const noop=new Proxy({},{get:()=>async()=>({})});
  const FS={async writeFile(o){if(window.__noDocs&&o.directory==='DOCUMENTS')throw new Error('sin permiso');calls.write.push(o.directory+':'+o.path);files[o.directory+':'+o.path]=o.data;return {uri:'file:///'+o.directory+'/'+o.path}},
    async readdir(o){const pre=o.directory+':'+o.path+'/';return {files:Object.keys(files).filter(k=>k.startsWith(pre)).map(k=>({name:k.slice(pre.length)}))}},
    async deleteFile(o){calls.del.push(o.path);delete files[o.directory+':'+o.path]}};
  window.__files=files;
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({Filesystem:FS,Share:{async share(o){calls.share.push(o)}},BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})}});
const start=async p=>{await p.click('.bnav #bGo');await p.waitForTimeout(400);const go=await p.$('#goCc');if(go&&await go.isVisible()){await go.click();await p.waitForTimeout(300)}
  await p.waitForFunction(()=>__t.nav&&__t.nav.rec,null,{timeout:5000})};
const ride=async(p,n=80)=>{await start(p);await p.evaluate(n=>{for(let i=0;i<n;i++){window.__off+=1000;window.__lat=(window.__lat??-33.43)+6/111195;__t.onPos(window.__lat,-70.65,6,0,false,500)}},n);
  await p.evaluate(()=>{try{__t.ccClose()}catch(e){}__t.stopNav()});await p.waitForTimeout(300);await p.click('#mSave');await p.waitForTimeout(1500)};
module.exports=[
 {name:'Android: al guardar una salida se guarda solo un respaldo en Documentos/BiciCleteam con la salida incluida y se abre Compartir',setup:nativo,run:async(p,t)=>{
   await ride(p);const r=await p.evaluate(()=>{const k=Object.keys(window.__files).filter(x=>x.startsWith('DOCUMENTS:BiciCleteam/'));const o=JSON.parse(window.__files[k[0]]||'{}');
     return {k,v:o.v,rides:JSON.parse((o.data||{})['salidas-bici-v1']||'[]').length,share:window.__nat.share.map(s=>s.files[0])}});
   t.eq(r.k.length,1,0,'un archivo en Documentos/BiciCleteam');t.ok(/respaldo-bicicleteam-\d{8}-\d{6}\.json$/.test(r.k[0]),'nombre con fecha: '+r.k[0]);t.eq(r.v,2,0,'respaldo v2');t.eq(r.rides,1,0,'incluye la salida recién guardada');
   t.eq(r.share,['file:///DOCUMENTS/BiciCleteam/'+r.k[0].split('/').pop()],0,'Compartir con ese archivo');t.ok(await p.isVisible('#mDone'),'sigue la ventana «Salida guardada»');
   await p.evaluate(()=>{__t.showTab('set')});t.ok(/Documentos\/BiciCleteam/.test(await p.textContent('#abkInfo')),'Ajustes muestra el último: '+await p.textContent('#abkInfo'))}},
 {name:'Android: quedan solo los 5 respaldos más nuevos',setup:nativo,run:async(p,t)=>{
   await p.evaluate(()=>{for(let i=1;i<=6;i++)window.__files['DOCUMENTS:BiciCleteam/respaldo-bicicleteam-2026010'+i+'-080000.json']='{}';window.__files['DOCUMENTS:BiciCleteam/otro.txt']='x'});
   await ride(p);const k=await p.evaluate(()=>Object.keys(window.__files).filter(x=>x.startsWith('DOCUMENTS:BiciCleteam/')).map(x=>x.split('/').pop()).sort());
   t.eq(k.filter(x=>/^respaldo/.test(x)).length,5,0,'5 respaldos');t.ok(!k.includes('respaldo-bicicleteam-20260101-080000.json')&&!k.includes('respaldo-bicicleteam-20260102-080000.json'),'se borraron los más viejos');t.ok(k.includes('otro.txt'),'no toca otros archivos')}},
 {name:'Android: sin permiso en Documentos va a la carpeta de la app y avisa',setup:async p=>{await nativo(p);await p.addInitScript(()=>{window.__noDocs=true})},run:async(p,t)=>{
   await ride(p);const r=await p.evaluate(()=>Object.keys(window.__files).filter(x=>x.startsWith('EXTERNAL:')).length);t.eq(r,1,0,'guardado en la carpeta de la app');
   await p.evaluate(()=>__t.showTab('set'));t.ok(/carpeta de la app/.test(await p.textContent('#abkInfo')),'lo indica en Ajustes')}},
 {name:'Android: con los dos interruptores apagados no hace nada',setup:nativo,run:async(p,t)=>{await p.evaluate(()=>__t.showTab('set'));await p.click('#rowBk summary');await p.waitForTimeout(200);
   await p.click('#abkOn');await p.click('#abkSh');t.eq(await p.evaluate(()=>localStorage.getItem('salidas-bici-autorespaldo')),'{"on":false,"share":false}',0,'ajuste guardado');
   await p.evaluate(()=>__t.showTab('home'));await ride(p);t.eq(await p.evaluate(()=>[window.__nat.write.filter(x=>/BiciCleteam/.test(x)).length,window.__nat.share.length]),[0,0])}},
 {name:'web: «Enviar respaldo a Drive» aparece en «Salida guardada» y entrega el respaldo con la salida',run:async(p,t)=>{
   await ride(p);t.ok(await p.isVisible('#mdBk'),'botón visible');const dl=p.waitForEvent('download',{timeout:5000});await p.click('#mdBk');const d=await dl;
   t.ok(/respaldo-bicicleteam-\d{8}-\d{6}\.json$/.test(d.suggestedFilename()),'archivo: '+d.suggestedFilename());
   const o=JSON.parse(require('fs').readFileSync(await d.path(),'utf8'));t.eq(JSON.parse(o.data['salidas-bici-v1']).length,1,0,'incluye la salida')}},
];
