/* BiciCleteam · Device Bridge · USB OTG del BSC200 (etapa 4). Ver docs/BSC200.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html).
   · Usa el complemento nativo propio «BiciUsb» (android/native/BiciUsbPlugin.java): el usuario elige la carpeta del BSC200 con el selector
     del sistema (sirve si Android lo muestra como almacenamiento USB o como MTP) y la app lee y escribe ahí. Sin transferencias USB a bajo nivel.
   · Actividades: los FIT de iGPSPORT/Activities entran por importActs (sin duplicados, con el original guardado), igual que por Bluetooth.
   · Rutas: se escriben en iGPSPORT/Courses (FIT, GPX o TCX, revisadas con dvCheck) y se comprueba que quedaron con el mismo tamaño.
   · En el navegador no hay complemento: queda «Importar archivos» (selector de archivos), que también lee un BSC200 conectado. */
let dvU=null;/* complemento USB: NP.BiciUsb en la app Android; las pruebas ponen uno simulado */
const dvUsbS={dev:null,devs:[],busy:false,err:'',ready:false,evT:0};
const DV_USB_ACT=['iGPSPORT/Activities','iGPSPORT/Activity','Activities','Activity'],DV_USB_CRS=['iGPSPORT/Courses','iGPSPORT/Course','iGPSPORT/Routes','Courses','Course','Routes'];
function dvUsbP(){return dvU||(CAP&&NP&&NP.BiciUsb)||null}
/* qué es lo conectado, según las clases de interfaz USB que Android informa sin pedir permiso */
const dvUsbKind=d=>{const c=(d&&d.classes)||[];return c.includes(8)?'almacenamiento USB':c.includes(6)?'MTP (como una cámara o un teléfono)':c.length?'otro tipo de USB':''};
const dvB64=b=>{let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)};
const dvUnB64=s=>{const t=atob(s||''),b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return b};
async function dvUsbInit(){const P=dvUsbP();if(!P||dvUsbS.ready)return;dvUsbS.ready=true;
  try{await P.addListener('usb',ev=>{dvUsbS.evT=Date.now();dvUsbS.dev=ev&&ev.attached?ev:null;dvLog(ev&&ev.attached?`Cable USB conectado: ${dvUsbKind(ev)||'dispositivo'}${ev.product?' ('+ev.product+')':''}`:'Cable USB desconectado');
    if(!ev||!ev.attached)dvUsbS.err='';if(ev&&ev.attached&&DV.cfg.notify)toast('Dispositivo USB conectado: abre Ajustes › iGPSPORT y archivos FIT › Abrir BSC200');dvRender&&dvRender()})}catch(e){}
  try{const r=await P.devices();dvUsbS.devs=(r&&r.devices)||[];if(!dvUsbS.evT)dvUsbS.dev=dvUsbS.devs[0]||null}catch(e){}/* un aviso que llegó antes manda */dvRender&&dvRender()}
/* el usuario elige la carpeta (la raíz del BSC200 o su carpeta iGPSPORT); queda guardada con su permiso */
async function dvUsbPick(){const P=dvUsbP();if(!P)return toast('El USB funciona en la app Android');
  try{const r=await P.pickFolder();DV.usb={uri:r.uri,name:r.name||'',t:Date.now()};dvSave();const F=await dvUsbFind();
    dvLog(`Carpeta USB elegida: ${r.name||'sin nombre'} · actividades: ${F.act==null?'no encontradas':F.act||'esta carpeta'} · recorridos: ${F.crs==null?'no encontrados':F.crs||'esta carpeta'}`,F.act!=null||F.crs!=null);
    toast(F.act!=null||F.crs!=null?'Carpeta del BSC200 lista':'Esa carpeta no tiene iGPSPORT/Activities ni Courses: elige la raíz del BSC200');return F}
  catch(e){const m=String(e&&e.message||e);if(!/cancel/i.test(m)){dvUsbS.err=m;dvLog('Carpeta USB: '+m,false);toast(m)}return null}
  finally{dvRender&&dvRender()}}
/* busca las carpetas de actividades y recorridos dentro de la elegida (sin distinguir mayúsculas). null = no está; '' = la carpeta elegida */
async function dvUsbFind(){const P=dvUsbP(),u=DV.usb;if(!P||!u)return {act:null,crs:null,root:[]};const nm=(u.name||'').toLowerCase(),out={act:null,crs:null,root:[]};
  if(/^activit(y|ies)$/.test(nm))out.act='';if(/^(courses?|routes)$/.test(nm))out.crs='';
  for(const p of DV_USB_ACT){if(out.act!=null)break;const r=await P.list({uri:u.uri,path:p});if(r&&r.found)out.act=p}
  for(const p of DV_USB_CRS){if(out.crs!=null)break;const r=await P.list({uri:u.uri,path:p});if(r&&r.found)out.crs=p}
  try{const r=await P.list({uri:u.uri,path:''});out.root=((r&&r.files)||[]).filter(f=>f.dir).map(f=>f.name).slice(0,12)}catch(e){}
  u.act=out.act;u.crs=out.crs;u.root=out.root;dvSave();return out}
/* importa los FIT de la carpeta de actividades: solo los que no se leyeron antes (nombre + tamaño); el importador evita duplicados igual */
async function dvUsbImport(){const P=dvUsbP();if(!P)return toast('El USB funciona en la app Android');if(!DV.usb)return dvUsbPick();
  if(dvUsbS.busy||dvS.busy)return toast('Ya hay una transferencia en curso');dvUsbS.busy=true;dvUsbS.err='';
  const tot={nuevas:[],repetidas:[],actualizadas:[],rutas:[],errores:[],omitidas:[]};let n=0,cut=false;DV.usbSeen=DV.usbSeen||{};
  dvS.busy={name:'USB',kind:'usb'};dvS.prog=0;dvSet('sincronizando','Buscando actividades en el BSC200 por USB…');
  try{const F=await dvUsbFind();if(F.act==null)throw new Error('No se encontró la carpeta de actividades (iGPSPORT/Activities)'+(F.root.length?'. Carpetas: '+F.root.join(', '):'')+'. Elige la raíz del BSC200');
    const L=((await P.list({uri:DV.usb.uri,path:F.act})).files||[]).filter(f=>!f.dir&&/\.fit$/i.test(f.name)),todo=L.filter(f=>{const s=DV.usbSeen[f.name];return !(s&&s.size===f.size&&s.st!=='err')}).sort((a,b)=>(a.mtime||0)-(b.mtime||0));
    for(const f of todo){dvSet('sincronizando',`Leyendo por USB ${++n} de ${todo.length}: ${f.name}`);dvS.prog=(n-1)/todo.length;
      let b;try{const r=await P.read({uri:f.uri});b=dvUnB64(r.data);if(r.size!=null&&b.length!==r.size)throw new Error('lectura incompleta')}
      catch(e){cut=true;DV.usbSeen[f.name]={size:f.size,st:'err',t:Date.now()};tot.errores.push({f:f.name,m:'no se pudo leer ('+(e&&e.message||e)+')'});break}/* cable desconectado: se para sin dejar nada a medias */
      const R=await importActs([new File([b],f.name)],{auto:true,meta:()=>({via:'bsc200-usb'})});['nuevas','repetidas','actualizadas','omitidas','errores'].forEach(k=>tot[k].push(...R[k]));
      const r=R.nuevas[0]||R.actualizadas[0]||(R.repetidas[0]&&R.repetidas[0].r);DV.usbSeen[f.name]={size:f.size,st:r?'ok':R.omitidas.length?'skip':'err',id:r&&r.id,t:Date.now()};dvSave()}
    const m=!todo.length?(L.length?'Sin actividades nuevas en el BSC200 (USB)':'La carpeta de actividades está vacía'):(cut?'Se cortó la lectura USB · ':'')+importMsg(tot);
    DV.xf.unshift({id:'x'+Date.now(),t:Date.now(),kind:'actividad',via:'usb',name:'Actividades por USB',ext:'fit',size:0,st:tot.errores.length?'error':'ok',msg:m});
    dvLog('USB: '+m,!tot.errores.length);dvS.busy=null;dvSet(tot.errores.length?'error':'ok',m);toast('BSC200 (USB): '+m);return tot}
  catch(e){const m='USB: '+(e&&e.message||e);dvUsbS.err=m;dvLog(m,false);dvS.busy=null;dvSet('error',m);toast(m);return null}
  finally{dvUsbS.busy=false;dvS.busy=null;dvS.prog=0;dvSave();dvRender&&dvRender()}}
/* escribe una ruta en la carpeta de recorridos y comprueba que quedó con el mismo tamaño. f = {name, ext, bytes, pts, dist} */
async function dvUsbSend(f,src){const P=dvUsbP();if(!P)throw new Error('El USB funciona en la app Android');if(!DV.usb&&!await dvUsbPick())throw new Error('Elige la carpeta del BSC200');
  if(dvUsbS.busy||dvS.busy)throw new Error('Ya hay una transferencia en curso');const chk=dvCheck(f),nm=fileName(f.name).slice(0,40)+'.'+f.ext;
  const x={id:'x'+Date.now(),t:Date.now(),kind:'ruta',via:'usb',name:fileName(f.name).slice(0,40),ext:f.ext,size:f.bytes.length,st:'curso',src:src?{...src,via:'usb'}:null};DV.xf.unshift(x);
  dvUsbS.busy=true;dvS.busy={name:nm,kind:'usb'};dvS.prog=0;dvSet('sincronizando',`Copiando «${nm}» al BSC200 por USB`);
  try{if(!chk.ok)throw new Error('No se envió: '+chk.errs.join('; '));const F=await dvUsbFind();
    if(F.crs==null)throw new Error('No se encontró la carpeta de recorridos (iGPSPORT/Courses)'+(F.root.length?'. Carpetas: '+F.root.join(', '):'')+'. Elige la raíz del BSC200');
    const w=await P.write({uri:DV.usb.uri,path:F.crs,name:nm,data:dvB64(f.bytes)});
    const L=((await P.list({uri:DV.usb.uri,path:F.crs})).files||[]).find(y=>y.name.toLowerCase()===((w&&w.name)||nm).toLowerCase());
    if(!L||L.size!==f.bytes.length)throw new Error('La ruta no quedó completa en el BSC200: vuelve a intentarlo');
    x.st='ok';x.msg=`Copiada a ${F.crs||'la carpeta elegida'} (${chk.info.pts} puntos · ${nf(chk.info.km,1)} km) y verificada · desconecta el cable para que el BSC200 la lea`;dvSave();
    dvLog(`Ruta copiada por USB: ${nm} (${Math.ceil(f.bytes.length/1024)} kB)`);dvS.busy=null;dvSet('ok','Copiada por USB: '+nm);if(DV.cfg.notify)toast('Ruta copiada al BSC200 por USB');return x}
  catch(e){x.st='error';x.msg=String(e&&e.message||e);dvSave();dvLog('USB: '+x.msg,false);dvS.busy=null;dvSet('error',x.msg);if(DV.cfg.notify)toast(x.msg);throw e}
  finally{dvUsbS.busy=false;dvS.busy=null;dvS.prog=0;dvRender&&dvRender()}}
