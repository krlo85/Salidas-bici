/* BiciCleteam · respaldo en archivo y Google Drive (módulo 1)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- respaldo: el mismo contenido para el archivo y para Google Drive ---- */
function buildBackup(){const o={app:'salidas-bici',v:1,fecha:new Date().toISOString(),data:{}};
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('salidas-bici')&&k!==COLC&&k!==GDK&&k!==SVK)o.data[k]=localStorage.getItem(k)}}catch(e){}
  o.data[LS]=JSON.stringify(RIDES);return o}
const BK_KEYS=['salidas-bici-beber','salidas-bici-precomer','salidas-bici-casa','salidas-bici-sos','salidas-bici-comer','salidas-bici-capa','salidas-bici-pantallas','salidas-bici-tonos','salidas-bici-dia','salidas-bici-cpro','salidas-bici-trafico','salidas-bici-perfil','salidas-bici-ritmo','salidas-bici-metas','salidas-bici-nombre','salidas-bici-carga'];
function importBackup(o){if(!o||o.app!=='salidas-bici'||!o.data)throw new Error('formato');
  const cur=load(),inc=JSON.parse(o.data[LS]||'[]'),ids=new Set(cur.map(r=>r.id));let n=0;inc.forEach(r=>{if(!ids.has(r.id)){cur.push(r);n++}else if(r.esf){const i=cur.findIndex(x=>x.id===r.id);if(!cur[i].esf||(r.esf.t||0)>(cur[i].esf.t||0))cur[i]={...cur[i],esf:r.esf}}});store(cur);
  const cd=JSON.parse(o.data[COLK]||'{}');Object.entries(cd).forEach(([id,v])=>{if(!colDone[id])colDone[id]=v;else{const rs=new Set(colDone[id].asc.map(a=>a.rid+a.date));(v.asc||[]).forEach(a=>{if(!rs.has(a.rid+a.date))colDone[id].asc.push(a)})}});saveDone();
  BK_KEYS.forEach(k=>{try{if(o.data[k]!=null&&localStorage.getItem(k)==null)localStorage.setItem(k,o.data[k])}catch(x){}});
  renderRides();return n}

/* ---- respaldo automático en Google Drive (carpeta privada de la app, sin servidor propio) ----
   Necesita un “ID de cliente OAuth” de Google Cloud (gratis): ver docs/DRIVE.md. El ID de cliente no es secreto. */
const GDRIVE_CLIENT_ID='';
const GDK='salidas-bici-drive',GD_FILE='bicicleteam-respaldo.json';
let gd={token:null,exp:0,tc:null,timer:null};
const gdOn=()=>{try{return localStorage.getItem(GDK)==='1'}catch(e){return false}};
const gdOk=()=>gd.token&&Date.now()<gd.exp-60000;
function gdInfo(t){const el=$('#gdInfo');if(el)el.textContent=t}
/* estado de cada fila de Configuración, para saber cómo está sin abrirla */
async function setStatus(){
  const set=(id,t)=>{const el=$(id);if(el)el.textContent=t};
  const nm=$('#sosName').value.trim(),tel=$('#sosTel').value.trim();set('#ssSos',nm||tel?'Contacto: '+(nm||tel):'Sin contacto de emergencia');
  try{const n='caches' in window?(await (await caches.open(TCACHE)).keys()).length:0;set('#ssOff',n?n+' teselas guardadas':'Nada guardado')}catch(e){set('#ssOff','')}
  const s=stGet();set('#ssSt',CAP||!stOk()?'Subida con archivo GPX':s?'Conectado'+(s.athlete&&s.athlete.firstname?' · '+s.athlete.firstname:''):'No conectado');
  let last='';try{last=localStorage.getItem(GDK+'-ultimo')||''}catch(e){}
  set('#ssBk',gdOn()&&last?'Drive · '+new Date(last).toLocaleDateString('es-CL'):'Exportar o importar tus salidas');set('#ssApk','Descargar el APK')}
['#sosName','#sosTel'].forEach(s=>$(s).addEventListener('change',setStatus));
function gdRender(){const box=$('#gdBox');if(!box)return;
  if(CAP){box.innerHTML='<p class="note" style="margin-top:0">Google no permite iniciar sesión dentro de la app Android. Usa el respaldo en Drive desde la web (Chrome) o “Exportar respaldo” aquí abajo.</p>';return}
  if(!GDRIVE_CLIENT_ID){box.innerHTML='<p class="note" style="margin-top:0">Falta configurar la conexión con Google (ID de cliente). Los pasos están en docs/DRIVE.md del repositorio.</p>';return}
  const on=gdOn();let last='';try{last=localStorage.getItem(GDK+'-ultimo')||''}catch(e){}
  box.innerHTML=`<p class="note" style="margin-top:0" id="gdInfo">${on?(last?'Último respaldo: '+esc(new Date(last).toLocaleString('es-CL')):'Conectado, aún sin respaldo')+(gdOk()?'':' · toca “Respaldar ahora” si la sesión de Google venció'):'Guarda tus salidas en tu Google Drive, en una carpeta privada que solo usa la app.'}</p>
    <div class="row">${on?'<button class="pri" id="gdNow">Respaldar ahora</button><button id="gdGet">Recuperar de Drive</button>':'<button class="pri" id="gdCon">Conectar Google Drive</button>'}</div>${on?'<button id="gdOff" style="width:100%;margin-top:8px">Desconectar</button>':''}`}
function gdToken(prompt){return new Promise(async(ok,ko)=>{
  try{await loadScript('https://accounts.google.com/gsi/client')}catch(e){return ko(new Error('No se pudo cargar Google'))}
  gd.tc=gd.tc||google.accounts.oauth2.initTokenClient({client_id:GDRIVE_CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.appdata',callback:()=>{}});
  gd.tc.callback=r=>{if(r.error)return ko(new Error(r.error));gd.token=r.access_token;gd.exp=Date.now()+(+r.expires_in||3600)*1000;ok(gd.token)};
  gd.tc.error_callback=e=>ko(new Error(e&&e.type||'popup'));gd.tc.requestAccessToken({prompt})})}
async function gdFetch(url,opt={}){const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+gd.token}});if(r.status===401){gd.token=null;throw new Error('sesión vencida')}if(!r.ok)throw new Error('Drive '+r.status);return r}
async function gdFileId(){const q=encodeURIComponent(`name='${GD_FILE}'`);const j=await (await gdFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`)).json();return j.files&&j.files[0]?j.files[0].id:null}
async function gdBackup(manual){
  if(!gdOn()||!GDRIVE_CLIENT_ID||CAP)return;
  if(!gdOk()){if(!manual){gdInfo('Respaldo pendiente: toca “Respaldar ahora”');return}try{await gdToken('')}catch(e){return toast('No se pudo conectar con Google: '+e.message)}}
  try{const body=JSON.stringify(buildBackup()),id=await gdFileId();
    if(id)await gdFetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body});
    else{const fd=new FormData();fd.append('metadata',new Blob([JSON.stringify({name:GD_FILE,parents:['appDataFolder']})],{type:'application/json'}));fd.append('file',new Blob([body],{type:'application/json'}));
      await gdFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',body:fd})}
    try{localStorage.setItem(GDK+'-ultimo',new Date().toISOString())}catch(e){}gdRender();if(manual)toast('Respaldo guardado en tu Google Drive')}
  catch(e){gdInfo('No se pudo respaldar en Drive ('+e.message+')');if(manual)toast('No se pudo respaldar en Drive')}}
/* respaldo automático: unos segundos después de cada cambio en las salidas */
function gdSoon(){if(!gdOn()||!GDRIVE_CLIENT_ID||CAP)return;clearTimeout(gd.timer);gd.timer=setTimeout(()=>gdBackup(false),8000)}
$('#gdBox').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='gdCon'){try{await gdToken('consent');localStorage.setItem(GDK,'1');gdRender();await gdBackup(true)}catch(x){toast('No se pudo conectar con Google: '+x.message)}}
  if(b.id==='gdNow')gdBackup(true);
  if(b.id==='gdOff'){try{if(gd.token&&window.google)google.accounts.oauth2.revoke(gd.token,()=>{})}catch(x){}gd.token=null;try{localStorage.removeItem(GDK)}catch(x){}gdRender();toast('Google Drive desconectado (el respaldo queda en tu Drive)')}
  if(b.id==='gdGet'){try{if(!gdOk())await gdToken('');const id=await gdFileId();if(!id)return toast('No hay respaldo en tu Drive todavía');
      const n=importBackup(await (await gdFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json());toast(n?`Recuperado de Drive: ${n} ${n===1?'salida nueva':'salidas nuevas'}`:'Recuperado de Drive: no había salidas nuevas')}
    catch(x){toast('No se pudo recuperar de Drive: '+x.message)}}});
gdRender();
$('#bBk').onclick=()=>shareText('respaldo-salidas-bici-'+ymd(new Date())+'.json',JSON.stringify(buildBackup()),'application/json','Respaldo BiciCleteam',false);
$('#bBkIn').onclick=()=>$('#bkFile').click();
$('#bkFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;e.target.value='';
  try{const n=importBackup(JSON.parse(await f.text()));toast(n?`Respaldo importado: ${n} ${n===1?'salida nueva':'salidas nuevas'}`:'Respaldo importado: no había salidas nuevas')}
  catch(err){toast('El archivo no es un respaldo válido')}};

