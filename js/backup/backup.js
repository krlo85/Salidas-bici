/* BiciCleteam · respaldo en archivo y Google Drive (módulo 1)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- respaldo integral (AUD-03): el mismo contenido para el archivo y para Google Drive ----
   Formato v2 (los de v1 se siguen leyendo; una app antigua que abra un v2 recupera igual las salidas y ajustes, porque `data` no cambia):
   { app:'salidas-bici', v:2, fecha, appv,
     data:  { 'salidas-bici-v1': JSON de las salidas, y cada clave 'salidas-bici-…' de localStorage (perfil, zonas, rendimiento,
              ciclocomputador, unidades, metas, carga, pantallas, preferencias…) salvo las de BK_SKIP },
     fotos: { idx: índice de fotos de IndexedDB ('photos': id, lat, lng, t, rid = salida a la que pertenece…),
              b:   [{id, type, b64}] imágenes 'photo:<id>' en base64 },
     cuenta:{ salidas, fotos, claves },  sum:{ alg, v } verificación de data+fotos (detecta archivos cortados o modificados) }
   No van: secretos y sesiones (Strava, Drive, grupo y «en vivo»), cachés que se recalculan (puertos, subidas, teselas)
   ni la grabación en curso (se protege aparte y no es una salida terminada). */
/* (literales: Drive, grupo y «en vivo» se declaran en archivos que cargan después) */
/* versión de la app que creó el respaldo (la publicación reemplaza el marcador; una sola vez por línea) */
const BK_APPV='__APPV__';
const BK_V=2,BK_SKIP=new Set([COLC,SVK,'salidas-bici-drive',...['ultimo','equipo','suma','pendiente','borradas','borrar','llegaron','sync','sync-ultimo','sincuenta'].map(k=>'salidas-bici-drive-'+k),'salidas-bici-envivo','salidas-bici-grupo','salidas-bici-autorespaldo-ultimo','salidas-bici-cuestas','salidas-bici-sensores','salidas-bici-borradas-desde-respaldo','salidas-bici-igpsport-token']);/* el token de iGPSPORT nunca va al respaldo */
/* claves que se restauran solo si no existen (son de este teléfono, no una preferencia que el usuario quiera traer) */
const BK_LOCAL=new Set([LSD,'salidas-bici-simular']);
/* compatibilidad: lista de claves que restauraba el formato anterior (se conserva para quien la use) */
const BK_KEYS=['salidas-bici-beber','salidas-bici-precomer','salidas-bici-casa','salidas-bici-sos','salidas-bici-comer','salidas-bici-capa','salidas-bici-pantallas','salidas-bici-tonos','salidas-bici-dia','salidas-bici-cpro','salidas-bici-trafico','salidas-bici-perfil','salidas-bici-ritmo','salidas-bici-metas','salidas-bici-nombre','salidas-bici-carga','salidas-bici-ascensos-nombres'];
const bkTick=()=>new Promise(r=>setTimeout(r,0));
const blobB64=b=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>ko(r.error);r.readAsDataURL(b)});
function b64Blob(s,type){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:type||'image/jpeg'})}
/* verificación del contenido (data + fotos): SHA-256 si el navegador la tiene (https y app Android), si no FNV-1a de 32 bits */
const bkTxt=o=>JSON.stringify(o.incompleto?[o.data,o.fotos||null,o.incompleto]:[o.data,o.fotos||null]);
function bkFnv(t){let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16)}
async function bkSha(t){try{if(!(window.crypto&&crypto.subtle))return null;const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){return null}}
async function bkSum(o){const t=bkTxt(o),h=await bkSha(t);return h?{alg:'SHA-256',v:h}:{alg:'FNV1a',v:bkFnv(t)}}
/* arma el respaldo; con fotos:false deja solo el índice (p. ej. para un respaldo liviano). onProg(hechas,total) para mostrar avance */
async function buildBackup(opt={}){const o={app:'salidas-bici',v:BK_V,fecha:new Date().toISOString(),appv:BK_APPV.startsWith('__')?'':BK_APPV,data:{}};
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('salidas-bici')&&!BK_SKIP.has(k))o.data[k]=localStorage.getItem(k)}}catch(e){}
  o.data[LS]=JSON.stringify(RIDES);
  const idx=PHOTOS.slice(),b=[];
  if(opt.fotos!==false)for(let i=0;i<idx.length;i++){const bl=await photoBlob(idx[i].id);if(bl)b.push({id:idx[i].id,type:bl.type||'image/jpeg',b64:await blobB64(bl)});if(opt.onProg)opt.onProg(i+1,idx.length);await bkTick()}
  o.fotos={idx,b};o.cuenta={salidas:RIDES.length,fotos:b.length,claves:Object.keys(o.data).length-1};
  /* almacenamiento degradado (BUG-002): faltan las salidas que no se pueden leer; queda marcado (va dentro de la verificación) */
  if(typeof storeDeg!=='undefined'&&storeDeg)o.incompleto='almacenamiento sin responder: faltan las salidas guardadas antes';
  o.sum=await bkSum(o);return o}
/* revisa el archivo ANTES de tocar nada; lanza un Error con un mensaje para el usuario */
class BkErr extends Error{}
async function bkCheck(o){
  if(!o||typeof o!=='object'||o.app!=='salidas-bici'||!o.data||typeof o.data!=='object')throw new BkErr('El archivo no es un respaldo de BiciCleteam.');
  const v=+o.v||1;if(v>BK_V)throw new BkErr('El respaldo es de una versión más nueva de la app: actualiza BiciCleteam e inténtalo de nuevo.');
  let rides;try{rides=JSON.parse(o.data[LS]||'[]')}catch(e){throw new BkErr('El respaldo está dañado: las salidas no se pueden leer.')}
  if(!Array.isArray(rides)||rides.some(r=>!r||typeof r!=='object'||typeof r.id!=='string'||!r.id))throw new BkErr('El respaldo está dañado: hay salidas sin identificador.');
  if(Object.entries(o.data).some(([k,x])=>typeof k!=='string'||!k.startsWith('salidas-bici')||typeof x!=='string'))throw new BkErr('El respaldo está dañado: hay ajustes con un formato desconocido.');
  const F=o.fotos||{idx:[],b:[]};
  if(v>=2){if(!o.sum||!o.sum.v)throw new BkErr('El respaldo está incompleto: le falta la verificación.');
    const t=bkTxt(o),mine=o.sum.alg==='FNV1a'?bkFnv(t):o.sum.alg==='SHA-256'?await bkSha(t):undefined;
    if(mine===undefined)throw new BkErr('El respaldo usa una verificación desconocida: actualiza BiciCleteam.');
    if(mine===null)console.warn('respaldo: este navegador no calcula SHA-256; se revisa solo la estructura');
    else if(mine!==o.sum.v)throw new BkErr('El respaldo está dañado o incompleto (la verificación no coincide). No se restauró nada.');
    if(!Array.isArray(F.idx)||!Array.isArray(F.b)||F.idx.some(p=>!p||typeof p.id!=='string'||!isFinite(p.lat)||!isFinite(p.lng))||F.b.some(x=>!x||typeof x.id!=='string'||typeof x.b64!=='string'))throw new BkErr('El respaldo está dañado: las fotos no tienen el formato esperado.')}
  return {v,rides,fotos:F}}
/* qué cambiaría: para avisar antes de restaurar */
function bkPlan(o,c){const cur=load(),ids=new Set(cur.map(r=>r.id)),nuevas=c.rides.filter(r=>!ids.has(r.id));
  const conflict=c.rides.filter(r=>ids.has(r.id)&&JSON.stringify({...r,esf:0})!==JSON.stringify({...cur.find(x=>x.id===r.id),esf:0})).length;
  const pIds=new Set(PHOTOS.map(p=>p.id)),bIds=new Set(c.fotos.b.map(x=>x.id)),fotos=c.fotos.idx.filter(p=>!pIds.has(p.id)&&bIds.has(p.id));
  const keys=Object.keys(o.data).filter(k=>k!==LS&&k!==COLK&&!BK_SKIP.has(k)),dif=[],add=[];
  keys.forEach(k=>{let x=null;try{x=localStorage.getItem(k)}catch(e){}if(x==null)add.push(k);else if(x!==o.data[k]&&!BK_LOCAL.has(k))dif.push(k)});
  return {nuevas,conflict,fotos,add,dif,total:c.rides.length}}
/* restaura: salidas que faltan (las que ya están no se tocan, salvo sumar el registro de esfuerzo más reciente), fotos que faltan
   con su relación a la salida (rid), puertos superados (se suman) y ajustes (los que faltan siempre; los distintos solo con replaceKeys).
   Devuelve el número de salidas nuevas (como antes) y deja el detalle en bkLast. Lanza BkErr si el archivo no sirve (sin tocar nada). */
let bkLast=null;
async function importBackup(o,opt={}){const c=await bkCheck(o),P=bkPlan(o,c);
  /* 1. fotos (antes que las salidas: si falta espacio, las salidas quedan como estaban) */
  let nf2=0;if(P.fotos.length){if(!useIDB)throw new BkErr('Este navegador no permite guardar fotos: no se restauró nada.');
    const byId=new Map(c.fotos.b.map(x=>[x.id,x]));
    /* se decodifican todas antes de escribir: una foto dañada no deja la restauración a medias */
    const blobs=P.fotos.map(p=>{const x=byId.get(p.id);try{return b64Blob(x.b64,x.type)}catch(e){throw new BkErr('El respaldo está dañado: una foto no se puede leer. No se restauró nada.')}});
    try{for(let i=0;i<P.fotos.length;i++){const p=P.fotos[i];await IDB.setMany([['photo:'+p.id,blobs[i]]]);PHOTOS.push({...p});nf2++;if(opt.onProg)opt.onProg(nf2,P.fotos.length);await bkTick()}}
    catch(e){throw new BkErr(`No se pudieron guardar las fotos (${storeWhy(e)}): se restauraron ${nf2} de ${P.fotos.length} y ninguna salida. Libera espacio y vuelve a restaurar (no se duplica nada).`)}
    finally{if(nf2)try{await photosSave()}catch(e){console.warn('índice de fotos',e)}}}
  /* 2. salidas */
  const cur=load();let n=0,esf=0;const ids=new Set(cur.map(r=>r.id));
  c.rides.forEach(r=>{if(!ids.has(r.id)){cur.push(r);ids.add(r.id);n++}else if(r.esf){const i=cur.findIndex(x=>x.id===r.id);if(!cur[i].esf||(r.esf.t||0)>(cur[i].esf.t||0)){cur[i]={...cur[i],esf:r.esf};esf++}}});
  if((n||esf)&&!await storeNow(cur))throw new BkErr('No se pudo guardar en el teléfono (¿sin espacio?): las salidas no se restauraron.'+(nf2?` Sí se restauraron ${nf2} fotos.`:''));
  /* 3. puertos superados y ajustes */
  try{const cd=JSON.parse(o.data[COLK]||'{}');Object.entries(cd).forEach(([id,v])=>{if(!colDone[id])colDone[id]=v;else{const rs=new Set(colDone[id].asc.map(a=>a.rid+a.date));(v.asc||[]).forEach(a=>{if(!rs.has(a.rid+a.date))colDone[id].asc.push(a)})}});saveDone()}catch(e){}
  let nk=0;[...P.add,...(opt.replaceKeys?P.dif:[])].forEach(k=>{try{localStorage.setItem(k,o.data[k]);nk++}catch(x){}});
  bkLast={salidas:n,esfuerzo:esf,fotos:nf2,claves:nk,conflictos:P.conflict,mantenidas:opt.replaceKeys?0:P.dif.length,v:c.v};
  renderRides();try{drawPhotos()}catch(e){}return n}
/* texto del resultado para el usuario */
function bkMsg(r){const p=[];p.push(r.salidas?`${r.salidas} ${r.salidas===1?'salida nueva':'salidas nuevas'}`:'sin salidas nuevas');if(r.fotos)p.push(`${r.fotos} ${r.fotos===1?'foto':'fotos'}`);if(r.claves)p.push(`${r.claves} ajustes`);
  let t='Respaldo restaurado: '+p.join(', ')+'.';if(r.mantenidas)t+=` Se conservaron ${r.mantenidas} ajustes tuyos.`;if(r.claves&&r.mantenidas===0)t+=' Algunos ajustes se aplican al volver a abrir la app.';return t}
/* restauración con aviso: resumen y, si hay ajustes distintos a los actuales, se pregunta si reemplazarlos */
async function bkRestoreUi(o){const c=await bkCheck(o),P=bkPlan(o,c);
  const fecha=o.fecha?new Date(o.fecha).toLocaleString('es-CL'):'fecha desconocida';
  if(!confirm(`${o.incompleto?'⚠ RESPALDO INCOMPLETO: se hizo con el almacenamiento sin responder y no trae todas tus salidas.\n\n':''}Respaldo del ${fecha} (formato v${c.v}).\n\n• ${P.total} salidas: ${P.nuevas.length} nuevas; las que ya tienes no se modifican${P.conflict?` (${P.conflict} distintas a las tuyas se conservan como están)`:''}.\n• ${P.fotos.length} fotos nuevas${c.v<2?' (este respaldo antiguo no trae fotos)':''}.\n• ${P.add.length} ajustes que no tienes.\n\n¿Restaurar?`))return null;
  let rep=false;if(P.dif.length)rep=confirm(`El respaldo trae ${P.dif.length} ajustes distintos a los actuales (perfil, zonas, pantallas, unidades…).\n\nAceptar: reemplazar los tuyos por los del respaldo.\nCancelar: conservar los tuyos.`);
  toast('Restaurando…');await importBackup(o,{replaceKeys:rep,onProg:(i,n)=>{if(i%10===0)toast(`Restaurando fotos: ${i} de ${n}`)}});return bkLast}

/* ---- respaldo automático después de cada salida (sin iniciar sesión) ----
   1) App Android: UN solo archivo, Documentos/BiciCleteam/respaldo-bicicleteam.json, que se reemplaza en cada salida (siempre es el más
      reciente: no hay que elegir entre varios al restaurar). Se escribe primero una copia temporal y recién completa reemplaza al anterior,
      así un corte a mitad de escritura no deja el único respaldo dañado. Sobrevive si se borran los datos o se reinstala la app.
      Si el teléfono no deja escribir en Documentos, va a la carpeta de la app (Android/data/…), que se borra al desinstalar: se avisa.
   2) «Compartir» con ese mismo archivo para guardarlo en Drive (o donde quieras): en Android se abre solo; en la web, con el botón
      «Enviar respaldo a Drive» de la ventana «Salida guardada» (el navegador exige un toque). Nunca bloquea ni cambia la salida guardada. */
const ABK='salidas-bici-autorespaldo',ABK_DIR='BiciCleteam',ABK_FN='respaldo-bicicleteam.json',ABK_TMP='respaldo-bicicleteam.tmp';
let abk={on:true,share:true};try{Object.assign(abk,JSON.parse(localStorage.getItem(ABK)||'{}'))}catch(e){}
const abkSave=()=>{try{localStorage.setItem(ABK,JSON.stringify(abk))}catch(e){}};
let abkLast=null;/* {fn, txt, uri} del último respaldo, para el botón de la web */
function abkInfo(){const el=$('#abkInfo');if(!el)return;let u=null;try{u=JSON.parse(localStorage.getItem(ABK+'-ultimo')||'null')}catch(e){}
  el.textContent=!CAP&&abk.on?'En la web no se puede guardar solo en el teléfono: al guardar una salida usa «Enviar respaldo a Drive».':u?`Último automático: ${new Date(u.t).toLocaleString('es-CL')} · ${u.where==='docs'?'Documentos/BiciCleteam/'+ABK_FN:'carpeta de la app (se borra si la desinstalas)'}`:''}
/* escribe el archivo único (temporal → definitivo); devuelve {uri, where} o null */
async function abkPhone(txt,fn=ABK_FN){const FS=NP&&NP.Filesystem;if(!FS)return null;
  for(const [dir,where] of [['DOCUMENTS','docs'],['EXTERNAL','app']]){
    const P=n=>({path:ABK_DIR+'/'+n,directory:dir});
    try{await FS.writeFile({...P(ABK_TMP),data:txt,encoding:'utf8',recursive:true});
      try{await FS.rename({from:ABK_DIR+'/'+ABK_TMP,to:ABK_DIR+'/'+fn,directory:dir,toDirectory:dir})}
      catch(e){/* si el renombrado no reemplaza un archivo existente: se borra el anterior (la copia nueva ya está completa) y se renombra */
        try{await FS.deleteFile(P(fn))}catch(x){}await FS.rename({from:ABK_DIR+'/'+ABK_TMP,to:ABK_DIR+'/'+fn,directory:dir,toDirectory:dir})}
      const u=await FS.getUri(P(fn)).catch(()=>null);return {uri:u&&u.uri?u.uri:'',where}}
    catch(e){console.warn('respaldo en '+dir,e)}}
  return null}
async function abkShare(){const a=abkLast;if(!a)return;
  if(CAP&&a.uri){try{await NP.Share.share({title:'Respaldo BiciCleteam',files:[a.uri],dialogTitle:'Guarda el respaldo en Drive'});return}catch(e){if(/cancel/i.test(String(e&&e.message)))return;console.warn('compartir respaldo',e)}}/* si no se puede compartir desde Documentos, se comparte una copia desde la caché */
  await shareText(a.fn,a.txt,'application/json','Respaldo BiciCleteam',false)}
/* se llama cuando IndexedDB ya confirmó la salida */
/* borrados confirmados desde el último respaldo automático: explican que el nuevo traiga menos salidas */
const BDK='salidas-bici-borradas-desde-respaldo',ABK_REV='respaldo-bicicleteam-revisar.json';
function bkDeleted(){try{localStorage.setItem(BDK,String((+localStorage.getItem(BDK)||0)+1))}catch(e){}if(gdOn())gdSet('-borradas',String((+gdGet('-borradas')||0)+1))}
/* ¿reemplazar el respaldo íntegro anterior por este? No si el almacenamiento está degradado ni si trae menos salidas que el anterior
   más de lo que explican los borrados (BUG-002: un respaldo incompleto no reemplaza al bueno) */
function abkCheck(o){if(o.incompleto)return 'pausa';let u=null;try{u=JSON.parse(localStorage.getItem(ABK+'-ultimo')||'null')}catch(e){}
  const del=+(localStorage.getItem(BDK)||0)||0;return u&&u.n!=null&&o.cuenta.salidas<u.n-del?'menos':'ok'}
/* se llama cuando IndexedDB ya confirmó la salida */
async function bkAfterRide(){abkLast=null;const btn=$('#mdBk');if(btn)btn.hidden=true;if(!abk.on&&!abk.share)return;
  if(typeof storeDeg!=='undefined'&&storeDeg){toast('Respaldo automático en pausa: el almacenamiento no responde (tu respaldo anterior queda intacto)');abkInfo();return}
  let o;try{o=await buildBackup()}catch(e){console.warn('respaldo automático',e);toast('No se pudo preparar el respaldo automático');return}
  const chk=abkCheck(o);if(chk==='pausa'){toast('Respaldo automático en pausa: el almacenamiento no responde (tu respaldo anterior queda intacto)');abkInfo();return}
  const txt=JSON.stringify(o);
  if(chk==='menos'){/* se guarda aparte para revisar; el respaldo íntegro no se toca y no se ofrece compartir este */
    if(CAP&&abk.on)await abkPhone(txt,ABK_REV);toast(`El respaldo nuevo tiene menos salidas (${o.cuenta.salidas}) que el anterior: se guardó aparte («${ABK_REV}») y el anterior queda intacto`);abkInfo();return}
  const fn=ABK_FN;abkLast={fn,txt,uri:null};
  if(CAP&&abk.on){const r=await abkPhone(txt);
    if(r){abkLast.uri=r.uri||null;try{localStorage.setItem(ABK+'-ultimo',JSON.stringify({t:Date.now(),where:r.where,fn,n:o.cuenta.salidas,f:o.cuenta.fotos}));localStorage.setItem(BDK,'0')}catch(e){}
      if(r.where!=='docs')toast('Respaldo guardado en la carpeta de la app (se borra si la desinstalas)')}
    else toast('No se pudo guardar el respaldo automático en el teléfono')}
  abkInfo();
  /* con Drive conectado el respaldo ya sube solo: no hace falta abrir «Compartir» */
  if(abk.share&&!(gdOn()&&gdCan())){if(CAP)setTimeout(abkShare,700);else if(btn)btn.hidden=false}}
$('#abkOn').checked=abk.on;$('#abkSh').checked=abk.share;
$('#abkOn').onchange=e=>{abk.on=e.target.checked;abkSave();abkInfo()};$('#abkSh').onchange=e=>{abk.share=e.target.checked;abkSave()};
$('#mdBk').onclick=()=>abkShare();abkInfo();

/* ---- respaldo automático en Google Drive (carpeta privada de la app, sin servidor propio) ----
   App Android: el permiso lo da Google Play Services con el complemento nativo BiciDrive (docs/DRIVE.md); Google reconoce la app por su
   paquete y su firma, sin claves aquí. Web: necesita un “ID de cliente OAuth” (GDRIVE_CLIENT_ID), que no es secreto. */
let GDRIVE_CLIENT_ID='469399561548-ns2d324gjnulj7n2s669hrlsf3rvq0it.apps.googleusercontent.com';
const GDK='salidas-bici-drive',GD_FILE='bicicleteam-respaldo.json',GD_GAP=600000,GD_KEEP=5;
let gdCps=[];/* copias que se están mostrando para elegir */
let gd={token:null,exp:0,tc:null,timer:null,busy:false,at:0};
const gdGet=k=>{try{return localStorage.getItem(GDK+k)}catch(e){return null}},gdSet=(k,v)=>{try{v==null?localStorage.removeItem(GDK+k):localStorage.setItem(GDK+k,v)}catch(e){}};
const gdCan=()=>CAP?!!(NP&&NP.BiciDrive):!!GDRIVE_CLIENT_ID;
const gdOn=()=>gdGet('')==='1';
const gdOk=()=>gd.token&&Date.now()<gd.exp-60000;
/* identifica este equipo: cada uno escribe solo sus propias copias */
function gdDev(){let d=gdGet('-equipo');if(!d){d=rnd(12);gdSet('-equipo',d)}return d}
function gdInfo(t){const el=$('#gdInfo');if(el)el.textContent=t}
/* estado de cada fila de Configuración, para saber cómo está sin abrirla */
async function setStatus(){
  const set=(id,t)=>{const el=$(id);if(el)el.textContent=t};
  const nm=$('#sosName').value.trim(),tel=$('#sosTel').value.trim();set('#ssSos',nm||tel?'Contacto: '+(nm||tel):'Sin contacto de emergencia');
  try{const n='caches' in window?(await (await caches.open(TCACHE)).keys()).length:0;set('#ssOff',n?n+' teselas guardadas':'Nada guardado')}catch(e){set('#ssOff','')}
  const s=stGet();set('#ssSt',CAP||!stOk()?'Subida con archivo GPX':s?'Conectado'+(s.athlete&&s.athlete.firstname?' · '+s.athlete.firstname:''):'No conectado');
  let last='';try{last=localStorage.getItem(GDK+'-ultimo')||''}catch(e){}
  const sl=gdOn()&&(last||gdGet('-sync-ultimo'));set('#ssBk',sl?'Drive · '+new Date(sl).toLocaleDateString('es-CL'):'Exportar o importar tus salidas');set('#ssApk','Descargar el APK')}
['#sosName','#sosTel'].forEach(s=>$(s).addEventListener('change',setStatus));
function gdRender(){const box=$('#gdBox');if(!box)return;
  if(!gdCan()){box.innerHTML=`<p class="note" style="margin-top:0">${CAP?'Actualiza la app para usar el respaldo en Google Drive.':'La conexión con Drive en la web todavía no está habilitada. Aquí usa “Exportar respaldo”.'}</p>`;return}
  const on=gdOn(),last=gdGet('-ultimo')||'',sl=gdGet('-sync-ultimo')||'',fh=x=>esc(new Date(x).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'}));
  box.innerHTML=`<p class="note" style="margin-top:0" id="gdInfo">${on?[CAP?(last?'Último respaldo: '+fh(last):'Conectado, aún sin respaldo'):'',syOn()?(sl?'Sincronizado: '+fh(sl):'Aún sin sincronizar'):''].filter(Boolean).join('<br>')+(gdGet('-pendiente')?'<br>Hay cambios por enviar':''):CAP?'Guarda tus salidas, fotos y ajustes en tu Google Drive, y ten las mismas salidas en el teléfono y en la web. Usa una carpeta privada: la app no puede ver tus otros archivos.':'Entra con el mismo Gmail que usas en el teléfono y verás aquí tus salidas y rutas. Usa una carpeta privada: la app no puede ver tus otros archivos.'}</p>
    <div class="row" style="margin-top:10px">${on?`<button class="pri" id="gdNow">${syOn()?'Sincronizar ahora':'Respaldar ahora'}</button><button id="gdGet">Ver respaldos</button>`:'<button class="pri" id="gdCon">Conectar Google Drive</button>'}</div>${on?`<label class="lsw" style="margin-top:10px"><span>Sincronizar salidas y rutas<small>Lo que creas, cambias o borras aparece en tus otros equipos con el mismo Gmail. Las fotos y ajustes van solo en el respaldo.</small></span><input type="checkbox" id="gdSync"${syOn()?' checked':''}></label>`:''}${on?'<button id="gdOff" style="width:100%;margin-top:8px">Desconectar</button>':''}<div id="gdHist"></div>`;if(on&&gdCps.length)gdShow(gdCps)}
const gdErr=e=>{const c=String(e&&e.code||''),m=String(e&&e.message||e);
  if(c==='cancel'||/popup_closed|access_denied/.test(m))return 'cancelaste el permiso';if(c==='10'||/28444|developer.?(error|console)/i.test(m))return 'falta registrar la app en Google (ver docs/DRIVE.md)';
  if(c==='7'||/Failed to fetch|NetworkError/i.test(m))return 'sin conexión a internet';return m};
/* ask=false: nunca abre ventanas (respaldo automático) */
function gdToken(ask=true,consent=false){
  if(CAP)return NP.BiciDrive.token({interactive:ask}).then(r=>{if(!r||!r.token)throw new Error('falta tu permiso');gd.token=r.token;gd.exp=Date.now()+50*60000;return gd.token});
  if(!ask)return Promise.reject(new Error('falta tu permiso'));
  return new Promise(async(ok,ko)=>{
  try{await loadScript('https://accounts.google.com/gsi/client')}catch(e){return ko(new Error('No se pudo cargar Google'))}
  gd.tc=gd.tc||google.accounts.oauth2.initTokenClient({client_id:GDRIVE_CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.appdata',callback:()=>{}});
  gd.tc.callback=r=>{if(r.error)return ko(new Error(r.error));gd.token=r.access_token;gd.exp=Date.now()+(+r.expires_in||3600)*1000;ok(gd.token)};
  gd.tc.error_callback=e=>ko(new Error(e&&e.type||'popup'));gd.tc.requestAccessToken({prompt:consent?'consent':''})})}
async function gdFetch(url,opt={},again){const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+gd.token}});
  if(r.status===401){const old=gd.token;gd.token=null;if(CAP&&!again){try{await NP.BiciDrive.clear({token:old})}catch(e){}await gdToken(false);return gdFetch(url,opt,true)}throw new Error('sesión vencida')}
  if(r.status===403){let j=null;try{j=await r.json()}catch(e){}const w=JSON.stringify(j||'');throw new Error(/storageQuota/.test(w)?'tu Google Drive está lleno':/accessNotConfigured|SERVICE_DISABLED/.test(w)?'falta activar Google Drive API (ver docs/DRIVE.md)':'Drive 403')}
  if(!r.ok){if((r.status===429||r.status>=500)&&(opt.tries||0)<3){await new Promise(z=>setTimeout(z,800*2**(opt.tries||0)));return gdFetch(url,{...opt,tries:(opt.tries||0)+1},again)}throw new Error('Drive '+r.status)}return r}
/* ---- historial de respaldos ----
   Una copia por día y por equipo (la de hoy se actualiza; al otro día se crea otra). Quedan las últimas GD_KEEP de este equipo, más la que tenga
   más salidas si ya no está entre ellas. Nunca se toca una copia de otro equipo. Los datos van en el nombre del archivo:
   respaldo~<equipo>~<tel|web>~<día>~<salidas>.json (el formato anterior, GD_FILE, se sigue leyendo). */
async function gdList(q){let out=[],pg='';do{const j=await (await gdFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=1000&q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&fields=nextPageToken,files(id,name,modifiedTime,appProperties)${pg?'&pageToken='+encodeURIComponent(pg):''}`)).json();out=out.concat(j.files||[]);pg=j.nextPageToken||''}while(pg);return out}
async function gdCopies(){return (await gdList("name contains 'respaldo~' or name = '"+GD_FILE+"'")).map(f=>{const p=f.name.replace(/\.json$/,'').split('~'),a=f.appProperties||{};
  if(p[0]==='respaldo'&&p.length===5)return {id:f.id,fecha:f.modifiedTime,dev:p[1],tipo:p[2],dia:p[3],n:+p[4]};
  return f.name===GD_FILE?{id:f.id,fecha:f.modifiedTime,dev:a.dev||'',tipo:'tel',dia:ymd(new Date(f.modifiedTime)),n:a.n!=null?+a.n:null}:null}).filter(Boolean).sort((a,b)=>a.fecha<b.fecha?1:-1)}
/* crea o reemplaza un archivo de la carpeta privada. «resumable»: las subidas simples son solo hasta 5 MB y las fotos lo pasan */
async function gdPut(id,name,body){const meta={name};if(!id)meta.parents=['appDataFolder'];
  const r=await gdFetch(`https://www.googleapis.com/upload/drive/v3/files${id?'/'+id:''}?uploadType=resumable`,{method:id?'PATCH':'POST',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(meta)});
  const u=r.headers.get('Location');if(!u)throw new Error('Drive no aceptó la subida');
  await gdFetch(u,{method:'PUT',headers:{'Content-Type':'application/json'},body})}
const gdDelFile=id=>gdFetch('https://www.googleapis.com/drive/v3/files/'+id,{method:'DELETE'});
/* qué copias de este equipo sobran (lista de la más nueva a la más antigua) */
function gdOld(mine){const keep=new Set(mine.slice(0,GD_KEEP).map(f=>f.id));let top=null;mine.forEach(f=>{if(f.n!=null&&(!top||f.n>top.n))top=f});if(top)keep.add(top.id);return mine.filter(f=>!keep.has(f.id))}
async function gdSave(o){const n=o.cuenta.salidas,dia=ymd(new Date()),me=gdDev(),mine=(await gdCopies()).filter(f=>f.dev===me);
  /* la de hoy se reemplaza solo si no se pierde nada: con menos salidas de las que explican los borrados se crea otra aparte */
  const hoy=mine.find(f=>f.dia===dia&&(f.n==null||n>=f.n-(+gdGet('-borradas')||0)));
  await gdPut(hoy&&hoy.id,`respaldo~${me}~${CAP?'tel':'web'}~${dia}~${n}.json`,JSON.stringify(o));
  try{for(const f of gdOld((await gdCopies()).filter(f=>f.dev===me)))await gdDelFile(f.id)}catch(e){console.warn('limpiar respaldos antiguos',e)}}
/* sincroniza (sync.js) y respalda. manual: botón (puede abrir la ventana de Google) · suave: respeta el mínimo entre respaldos.
   En la web solo se sincroniza: el respaldo con fotos lo hace cada teléfono */
async function gdBackup(manual,suave){
  if(!gdOn()||!gdCan())return;
  if(typeof storeDeg!=='undefined'&&storeDeg){if(manual)toast('El almacenamiento del teléfono no responde: tus datos en Drive quedan como estaban');return}
  if(gd.busy){if(manual)toast('Ya se está sincronizando…');else gdSoon(false);return}
  gd.busy=true;let sent=0,S=null;
  try{if(!gdOk())await gdToken(!!manual);
    if(manual)gdInfo(syOn()?'Sincronizando…':'Respaldando…');sent=+gdGet('-pendiente')||0;S=await syRun(manual);
    const falta=suave?gd.at+GD_GAP-Date.now():0;
    if(CAP&&falta>0){if(gdGet('-pendiente')){clearTimeout(gd.timer);gd.timer=setTimeout(()=>gdBackup(false,true),falta)}gdRender();setStatus();return}
    if(CAP){if(manual)gdInfo('Respaldando…');const o=await buildBackup();
      if(manual||!o.sum||gdGet('-suma')!==o.sum.v){await gdSave(o);gd.at=Date.now();gdSet('-ultimo',new Date().toISOString());gdSet('-suma',o.sum.v);gdSet('-borradas',null)}}
    if((+gdGet('-pendiente')||0)===sent)gdSet('-pendiente',null);gdRender();setStatus();if(manual)toast((S?syMsg(S)+(CAP?' · ':''):'')+(CAP?'Respaldo guardado en tu Google Drive':''))}
  catch(e){const m=gdErr(e);gdInfo(`No se pudo conectar con Drive: ${m}.${manual?'':CAP?' Se reintenta solo.':' Toca «Sincronizar ahora».'}`);if(manual)toast('No se pudo completar en Drive: '+m)}
  finally{gd.busy=false}}
async function gdRestore(f){const r=await bkRestoreUi(await (await gdFetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`)).json());
  if(r)toast(bkMsg(r).replace('Respaldo restaurado','Recuperado de Drive'));return r}
/* lista de copias para elegir a cuál volver */
function gdShow(L){gdCps=L;const el=$('#gdHist');if(!el)return;if(!L.length){el.innerHTML='';return}const me=gdDev();
  el.innerHTML=`<h4 class="sub">Elige una copia</h4>${L.map((f,i)=>{const d=new Date(f.fecha);return `<button class="gdc" data-gdc="${i}"><b>${esc(d.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'}))}, ${esc(d.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}))}</b><small>${f.n!=null?f.n+(f.n===1?' salida':' salidas')+' · ':''}${f.dev===me?'este equipo':f.tipo==='web'?'otro navegador':'otro teléfono'}</small></button>`}).join('')}<p class="note">Agrega las salidas y fotos que te falten. Lo que ya tienes no se borra ni se cambia.</p>`}
/* respaldo automático: unos segundos después de cada cambio en las salidas se sincroniza; el respaldo, como mucho cada 10 min. Nunca mientras navegas.
   Lo pendiente queda anotado: se reintenta al volver la conexión y al abrir la app */
function gdSoon(mark=true){if(!gdOn()||!gdCan()||gd.quiet)return;if(mark)gdSet('-pendiente',String(Date.now()));clearTimeout(gd.timer);
  gd.timer=setTimeout(()=>{if(nav)return gdSoon(false);gdBackup(false,true)},nav?60000:8000)}
window.addEventListener('online',()=>{if(gdGet('-pendiente'))gdSoon(false)});
setTimeout(()=>{if(gdGet('-pendiente'))gdSoon(false)},12000);
/* entrar con Google (Ajustes e Inicio): pide el permiso, sincroniza y, en el teléfono, respalda */
async function gdConnect(b){b.disabled=true;try{await gdToken(true,true);const f=CAP&&(await gdCopies()).find(x=>x.dev!==gdDev());gdSet('','1');gdRender();setStatus();
    /* ya había copias de otro equipo o de antes de reinstalar: primero se ofrece recuperar */
    if(f)await gdRestore(f);await gdBackup(true)}catch(x){toast(x instanceof BkErr?x.message:'No se pudo conectar con Google: '+gdErr(x))}finally{b.disabled=false;if(curTab==='home')renderHome()}}
$('#gdBox').addEventListener('change',e=>{if(e.target.id!=='gdSync')return;gdSet('-sync',e.target.checked?null:'0');gdRender();setStatus();if(e.target.checked)gdBackup(true)});
$('#gdBox').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.gdc){b.disabled=true;try{if(!gdOk())await gdToken();if(await gdRestore(gdCps[+b.dataset.gdc]))gdShow([])}catch(x){toast(x instanceof BkErr?x.message:'No se pudo recuperar de Drive: '+gdErr(x))}finally{b.disabled=false}return}
  if(b.id==='gdCon')gdConnect(b);
  if(b.id==='gdNow')gdBackup(true);
  if(b.id==='gdOff'){try{if(CAP){if(gd.token)NP.BiciDrive.clear({token:gd.token}).catch(()=>{})}else if(gd.token&&window.google)google.accounts.oauth2.revoke(gd.token,()=>{})}catch(x){}gd.token=null;gdCps=[];clearTimeout(gd.timer);gdSet('',null);gdSet('-pendiente',null);gdSet('-suma',null);gdRender();setStatus();toast('Google Drive desconectado (el respaldo queda en tu Drive)')}
  if(b.id==='gdGet'){b.disabled=true;try{if(!gdOk())await gdToken();const L=await gdCopies();if(!L.length)return toast('No hay respaldo en tu Drive todavía');gdShow(L)}
    catch(x){toast(x instanceof BkErr?x.message:'No se pudo recuperar de Drive: '+gdErr(x))}finally{b.disabled=false}}});
setTimeout(gdRender);
$('#bBk').onclick=async()=>{const b=$('#bBk');if(b.disabled)return;b.disabled=true;
  try{toast('Preparando el respaldo…');const o=await buildBackup({onProg:(i,n)=>{if(i%10===0)toast(`Respaldo: fotos ${i} de ${n}`)}});
    /* mismo nombre que el automático: siempre «respaldo-bicicleteam.json», el más reciente */
    if(o.incompleto)toast('Atención: el almacenamiento no responde y este respaldo NO tiene tus salidas anteriores (queda marcado como incompleto)');
    await shareText(o.incompleto?'respaldo-bicicleteam-incompleto.json':ABK_FN,JSON.stringify(o),'application/json','Respaldo BiciCleteam',false);
    toast(`Respaldo listo: ${o.cuenta.salidas} salidas, ${o.cuenta.fotos} fotos, ${o.cuenta.claves} ajustes`)}
  catch(e){console.warn('respaldo',e);toast('No se pudo crear el respaldo')}finally{b.disabled=false}};
$('#bBkIn').onclick=()=>$('#bkFile').click();
$('#bkFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;e.target.value='';
  let o;try{o=JSON.parse(await f.text())}catch(err){toast('El archivo no es un respaldo válido (no se puede leer)');return}
  try{const r=await bkRestoreUi(o);if(r)toast(bkMsg(r))}
  catch(err){toast(err instanceof BkErr?err.message:'No se pudo restaurar: '+(err&&err.message||err))}};
