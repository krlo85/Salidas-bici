/* BiciCleteam · Device Bridge: conexión directa con el ciclocomputador iGPSPORT BSC200 (conexión, diagnóstico, rutas y descarga de actividades).
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/BSC200.md y docs/MODULES.md
   · INDEPENDIENTE de los sensores (js/sensors/ble.js): otra conexión, otra cola y otros listeners. No toca sens, BT ni bleInit.
   · Cola propia: una operación GATT a la vez (DV.cfg.maxOps), con tiempo límite y reintentos solo en lecturas.
   · Una sola conexión con el BSC200 (DV_MAXCONN). Nunca se fuerza la desconexión de otra app.
   · El BSC200 se SUELTA al terminar (DV.cfg.release): si BiciCleteam lo retiene, iGPSPORT Ride pierde su conexión. Cada acción lo vuelve a tomar sola (dvEnsure).
   · Estado en 'salidas-bici-dispositivos' (entra solo en el respaldo): dispositivo, ajustes, registro, transferencias y actividades ya revisadas (acts).
   · Las actividades descargadas entran por importActs (mismo motor que los archivos FIT): sin duplicados, con el FIT original guardado. */
const DVK='salidas-bici-dispositivos',DV_MAXCONN=1,DV_TO=8000,DV_DLTO=20000,DV_TRIES=3;
let DV={dev:null,cfg:{reconnect:true,notify:true,auto:true,release:true,fmt:'fit',maxOps:1},log:[],xf:[],acts:{},lastSync:0};
try{const v=JSON.parse(localStorage.getItem(DVK)||'null');if(v)DV={...DV,...v,cfg:{...DV.cfg,...(v.cfg||{})},acts:v.acts||{}}}catch(e){}
const dvSave=()=>{DV.log=DV.log.slice(0,80);DV.xf=DV.xf.slice(0,40);try{localStorage.setItem(DVK,JSON.stringify(DV))}catch(e){}};
/* estado en memoria (no se guarda): idle · buscando · detectado · conectando · conectado · sincronizando · ok · error */
const dvS={st:'idle',msg:'',id:null,name:'',mtu:23,routes:null,acts:null,busy:null,prog:0,want:false,err:'',stop:false};
let dvT=null;/* transporte BLE: Capacitor (Android) o Web Bluetooth; las pruebas ponen uno simulado */
function dvLog(msg,ok){DV.log.unshift({t:Date.now(),ok:ok!==false,msg:String(msg||'').slice(0,200)});dvSave();if(typeof dvRender==='function')dvRender()}
function dvSet(st,msg){dvS.st=st;if(msg!=null)dvS.msg=msg;if(st==='error'){dvS.err=dvS.msg;DV.lastErr={t:Date.now(),msg:dvS.msg};dvSave()}if(typeof dvRender==='function')dvRender()}
const dvHex=v=>{if(v&&v.buffer)return new Uint8Array(v.buffer,v.byteOffset||0,v.byteLength);const h=String(v||'').replace(/[^0-9a-f]/gi,''),a=new Uint8Array(h.length>>1);for(let i=0;i<a.length;i++)a[i]=parseInt(h.substr(i*2,2),16);return a};
const dvToHex=b=>Array.from(b,x=>(x<16?'0':'')+x.toString(16)).join('');
/* ---------- transportes ---------- */
const DV_SVCS=Object.values(BSC_G).map(g=>g.svc);
function dvCapT(){const B=NP.BluetoothLe,L={};let ini=null;
  return {kind:'BLE (Android)',known:()=>true,/* se puede volver a conectar por su id, sin elegirlo otra vez */
    init:()=>ini||(ini=B.initialize({androidNeverForLocation:true}).catch(e=>{ini=null;throw e})),
    /* sin filtro de nombre: no se sabe aún cómo se anuncia el BSC200 real («BSC200…» u otro prefijo); el nombre elegido se valida con bscIs200 */
    pick:async()=>{const d=await B.requestDevice({optionalServices:[...DV_SVCS,BSC_STD.bat[0],BSC_STD.fw[0]]});return {id:d.deviceId,name:d.name||''}},
    connect:async(id,onLost)=>{if(L.d)try{L.d.remove()}catch(e){}L.d=await B.addListener('disconnected|'+id,()=>onLost());await B.connect({deviceId:id,timeout:15000})},
    services:async id=>{const r=await B.getServices({deviceId:id});return (r.services||[]).map(s=>String(s.uuid).toLowerCase())},
    mtu:async id=>{try{return (await B.getMtu({deviceId:id})).value||23}catch(e){return 23}},
    notify:async(id,svc,ch,cb)=>{const k=`notification|${id}|${svc}|${ch}`;if(L[k])try{L[k].remove()}catch(e){}L[k]=await B.addListener(k,ev=>cb(dvHex(ev&&ev.value)));await B.startNotifications({deviceId:id,service:svc,characteristic:ch})},
    write:(id,svc,ch,b,nr)=>(nr?B.writeWithoutResponse:B.write).call(B,{deviceId:id,service:svc,characteristic:ch,value:dvToHex(b),timeout:DV_TO}),
    read:async(id,svc,ch)=>dvHex((await B.read({deviceId:id,service:svc,characteristic:ch,timeout:DV_TO})).value),
    bonded:async id=>{try{return !!(await B.isBonded({deviceId:id})).value}catch(e){return null}},
    bond:id=>B.createBond({deviceId:id,timeout:60000}),
    close:async id=>{Object.keys(L).forEach(k=>{try{L[k].remove()}catch(e){}delete L[k]});try{await B.disconnect({deviceId:id})}catch(e){}}}}
function dvWebT(){let dev=null,srv=null;const C={},H={};
  const ch=async(svc,c)=>C[svc+c]||(C[svc+c]=await (await srv.getPrimaryService(svc)).getCharacteristic(c));
  return {kind:'Web Bluetooth',known:id=>!!dev&&dev.id===id,init:async()=>{},
    pick:async()=>{dev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:[...DV_SVCS,'battery_service','device_information']});return {id:dev.id,name:dev.name||''}},
    connect:async(id,onLost)=>{dev.removeEventListener('gattserverdisconnected',H.l||(()=>{}));H.l=()=>onLost();dev.addEventListener('gattserverdisconnected',H.l);srv=await dev.gatt.connect();Object.keys(C).forEach(k=>delete C[k])},
    services:async()=>{const out=[];for(const s of DV_SVCS){try{await srv.getPrimaryService(s);out.push(s)}catch(e){}}return out},
    mtu:async()=>203,/* Chrome negocia la MTU y no la informa: trozos de 200 bytes */
    notify:async(id,svc,c,cb)=>{const x=await ch(svc,c);x.addEventListener('characteristicvaluechanged',e=>cb(dvHex(e.target.value)));await x.startNotifications()},
    write:async(id,svc,c,b,nr)=>{const x=await ch(svc,c);return nr&&x.writeValueWithoutResponse?x.writeValueWithoutResponse(b):(x.writeValueWithResponse||x.writeValue).call(x,b)},
    read:async(id,svc,c)=>dvHex(await (await ch(svc,c)).readValue()),bonded:async()=>null,bond:async()=>{throw new Error('No disponible en el navegador')},
    close:async()=>{try{dev&&dev.gatt.connected&&dev.gatt.disconnect()}catch(e){}}}}
function dvTransport(){if(dvT)return dvT;if(CAP&&NP&&NP.BluetoothLe)return dvT=dvCapT();if(navigator.bluetooth)return dvT=dvWebT();return null}
/* ---------- cola propia de operaciones GATT ---------- */
let dvQn=0;const dvQw=[];
function dvQ(fn){return new Promise((ok,ko)=>{const run=async()=>{dvQn++;try{ok(await fn())}catch(e){ko(e)}finally{dvQn--;dvRelArm();const n=dvQw.shift();if(n)n()}};
  if(dvQn<Math.max(1,DV.cfg.maxOps|0||1))run();else dvQw.push(run)})}
const dvWait=(p,ms,msg)=>Promise.race([p,new Promise((_,ko)=>setTimeout(()=>ko(new Error(msg||'El BSC200 no respondió a tiempo')),ms))]);
async function dvTry(fn,n){let e;for(let i=0;i<=(n||0);i++){try{return await fn()}catch(x){e=x;if(!dvS.id)break;await new Promise(r=>setTimeout(r,400*(i+1)))}}throw e}
/* respuestas: cada trama completa se entrega a quien la espera */
const dvWaiters=[];
function dvExpect(pred,ms,msg){let w;const p=new Promise((ok,ko)=>{w={pred,ok,ko};dvWaiters.push(w);setTimeout(()=>{const i=dvWaiters.indexOf(w);if(i>=0){dvWaiters.splice(i,1);ko(new Error(msg||'El BSC200 no respondió a tiempo'))}},ms)});
  p.catch(()=>{});/* si el envío falla antes, nadie espera esta respuesta: no es un error sin manejar */return p}
function dvOnFrame(f){const o=bscParse(f);
  for(let i=0;i<dvWaiters.length;i++){const w=dvWaiters[i];if(w.pred(o)){dvWaiters.splice(i,1);w.ok(o);return}}
  if(o.type===3)return;/* pedidos del dispositivo (clima, estado): no se responden en esta etapa */}
/* envía una trama por el TX de un canal, en trozos de la MTU (una escritura a la vez) */
/* la trama entera ocupa la cola: ninguna otra operación se mete entre sus trozos */
function dvSend(chan,bytes,onProg){const g=BSC_G[chan],n=Math.max(20,dvS.mtu-3);
  return dvQ(async()=>{for(let i=0;i<bytes.length;i+=n){if(!dvS.id)throw new Error('Se perdió la conexión con el BSC200');const p=bytes.subarray(i,Math.min(bytes.length,i+n));
    await dvWait(dvT.write(dvS.id,g.svc,g.tx,p,false),DV_TO+2000,'No se pudo escribir en el BSC200');if(onProg)onProg(Math.min(1,(i+n)/bytes.length))}})}
/* pedido con respuesta de datos (tipo 1) del mismo servicio y operación */
async function dvAsk(chan,frame,main,op,ms){return dvTry(async()=>{const w=dvExpect(o=>o.type===1&&o.main===main&&o.op===op,ms||DV_TO);await dvSend(chan,frame);return w},1)}
/* ---------- conexión ---------- */
async function dvSetup(){const t=dvT,id=dvS.id;
  const sv=await dvWait(t.services(id),DV_TO,'No se pudieron leer los servicios del BSC200');
  if(!sv.includes(BSC_G.cmd.svc)||!sv.includes(BSC_G.rt.svc)){throw new Error('El dispositivo no tiene los servicios del BSC200: puede ser otro modelo o firmware')}
  dvS.mtu=await t.mtu(id);
  for(const k of Object.keys(BSC_G)){const g=BSC_G[k];if(!sv.includes(g.svc))continue;const asm=bscAsm();
    await dvQ(()=>dvWait(t.notify(id,g.svc,g.rx,b=>{if(k==='act'&&dvDlFeed(b))return;asm(b).forEach(dvOnFrame)}),DV_TO))}
  const d=DV.dev&&DV.dev.id===id?DV.dev:{id,name:dvS.name};d.name=dvS.name||d.name;d.lastConn=Date.now();d.services=sv.length;DV.dev=d;dvSave()}
/* datos del dispositivo: lecturas estándar y comandos del protocolo; ninguno es obligatorio */
async function dvInfo(){const t=dvT,id=dvS.id,d=DV.dev;if(!d)return;
  try{const b=await dvQ(()=>dvWait(t.read(id,BSC_STD.bat[0],BSC_STD.bat[1]),DV_TO));if(b.length)d.bat=b[0],d.batT=Date.now()}catch(e){}
  try{const b=await dvQ(()=>dvWait(t.read(id,BSC_STD.fw[0],BSC_STD.fw[1]),DV_TO));const s=new TextDecoder().decode(b).replace(/\0/g,'').trim();if(s)d.fw=s}catch(e){}
  try{await dvSend('cmd',BSC_M.bond())}catch(e){}
  try{const o=await dvAsk('cmd',BSC_M.bat(),BSC_S.FACTORY,BSC_OP.FAC_BAT_GET,5000);const v=BSC_R.bat(o.msg||{});if(v!=null){d.bat=v;d.batT=Date.now()}}catch(e){}
  try{const o=await dvAsk('cmd',BSC_M.sn(),BSC_S.FACTORY,BSC_OP.FAC_SN_GET,5000);const s=BSC_R.sn(o.msg||{});if(s)d.sn=s}catch(e){}
  dvSave();dvRender&&dvRender()}
/* soltar la conexión: DV_IDLE ms después de la última operación, o apenas se sale de la app, si no hay nada en curso */
let dvIdle=15000,dvRelT=null,dvRelP=null,dvSkipAuto=false;
const dvFree=()=>DV.cfg.release&&dvS.id&&!dvS.busy&&!dvQn&&!dvQw.length&&!dvWaiters.length&&!dvDl&&dvS.st!=='conectando';
function dvRelArm(){clearTimeout(dvRelT);if(DV.cfg.release&&dvS.id)dvRelT=setTimeout(()=>{if(dvFree())dvRelease();else dvRelArm()},dvIdle)}
function dvRelease(){const id=dvS.id;if(!id)return dvRelP;clearTimeout(dvRelT);dvS.want=false;dvS.id=null;const bad=dvS.st==='error',m=dvS.msg;
  dvRelP=Promise.resolve(dvT.close(id)).catch(()=>{}).then(()=>{dvRelP=null});
  if(!bad)dvSet('idle',(m&&m!=='Conectado'?m+' · ':'')+'BSC200 libre para iGPSPORT Ride');dvLog('Conexión liberada para otras apps');return dvRelP}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dvFree())dvRelease()});
/* conecta si hace falta para una acción: primero con el BSC200 ya conocido, sin volver a elegirlo; si no responde, se elige de la lista */
let dvEnsP=null;
function dvEnsure(){if(dvEnsP)return dvEnsP;if(dvS.id)return Promise.resolve(true);
  return dvEnsP=(async()=>{dvSkipAuto=true;/* la acción pedida no compite con la sincronización automática */
    const t=dvTransport(),d=DV.dev;
    if(t&&d&&t.known&&t.known(d.id)){try{await t.init();dvS.name=d.name;await dvOpen(d.id,false);return true}
      catch(e){dvS.id=null;dvS.want=false;try{await t.close(d.id)}catch(_){}dvLog('Conexión directa: '+(e&&e.message||e),false)}}
    await dvConnect();return !!dvS.id&&dvS.st==='conectado'})().finally(()=>{dvEnsP=null;dvSkipAuto=false})}
async function dvConnect(){if(dvS.id&&/conect|sincron/.test(dvS.st))return;const t=dvTransport();
  if(!t)return dvSet('error','Este navegador no permite Bluetooth. Usa la app Android o Chrome.');
  if(DV_MAXCONN<1)return;
  try{dvSet('buscando','Buscando el BSC200: enciéndelo y acércalo al teléfono');await t.init();
    const d=await t.pick();dvS.name=d.name;dvSet('detectado',`Detectado: ${d.name||'sin nombre'}`);
    if(!bscIs200(d.name))throw new Error(`«${d.name||'sin nombre'}» no es un BSC200. Elige el que se llama BSC200 (esta integración solo está hecha para ese modelo).`);
    await dvOpen(d.id,false)}
  catch(e){const m=String(e&&e.message||e||'');dvS.id=null;if(/cancel/i.test(m)){dvSet('idle','');return}dvSet('error',m||'No se pudo conectar');dvLog('Conexión: '+(m||'error'),false)}}
async function dvOpen(id,re){const t=dvT,skip=dvSkipAuto;if(dvRelP)await dvRelP;dvS.id=id;dvS.want=true;dvSet('conectando',re?'Reconectando con el BSC200…':'Conectando con el BSC200…');
  await dvWait(t.connect(id,()=>dvLost(id)),20000,'El BSC200 no aceptó la conexión. Si iGPSPORT Ride está conectado a él, ciérralo e intenta otra vez.');
  await dvSetup();dvSet('conectado','Conectado');dvLog(re?'Reconectado':'Conectado'+(dvS.name?' a '+dvS.name:''));
  if(t.bonded){const b=await t.bonded(id);if(DV.dev)DV.dev.bonded=b}
  dvInfo().then(()=>{dvRelArm();if(!skip&&DV.cfg.auto&&dvS.id===id&&!dvS.busy)dvSync(false)})}
async function dvDisconnect(){const id=dvS.id;clearTimeout(dvRelT);dvS.want=false;dvS.id=null;dvS.routes=null;dvS.stop=true;dvWaiters.splice(0).forEach(w=>w.ko(new Error('Desconectado')));dvDlAbort('Desconectado');
  if(id&&dvT)await dvT.close(id);dvSet('idle','Desconectado');dvLog('Desconectado por el usuario')}
/* pérdida de la conexión: lo que estaba en curso queda como fallido (se puede reintentar) y se reconecta si está activado */
async function dvLost(id){if(dvS.id!==id)return;const idle=dvFree();dvS.id=null;clearTimeout(dvRelT);
  /* se cortó sin nada en curso: probablemente lo tomó iGPSPORT Ride. No se le quita; la próxima acción se conecta sola */
  if(idle){dvS.want=false;dvSet('idle','El BSC200 se desconectó: se conecta solo al sincronizar o enviar');dvLog('Conexión cortada sin transferencias en curso');return}
  dvWaiters.splice(0).forEach(w=>w.ko(new Error('Se perdió la conexión con el BSC200')));dvDlAbort('Se perdió la conexión con el BSC200');const x=DV.xf.find(x=>x.st==='curso');if(x){x.st='error';x.msg='Se cortó la conexión durante el envío';dvSave()}
  dvS.busy=null;dvSet('error','Se perdió la conexión con el BSC200');dvLog('Se perdió la conexión',false);
  if(!dvS.want||!DV.cfg.reconnect)return;
  for(let i=1;i<=3;i++){await new Promise(r=>setTimeout(r,2000*Math.pow(2,i-1)));if(!dvS.want||dvS.id)return;try{await dvOpen(id,true);return}catch(e){dvS.id=null}}
  dvSet('error','No se pudo reconectar: toca «Conectar»');dvS.want=false}
async function dvBond(){if(!dvS.id||!dvT)return;try{await dvT.bond(dvS.id);if(DV.dev)DV.dev.bonded=true;dvSave();dvLog('Vinculado con el teléfono');toast('BSC200 vinculado')}
  catch(e){dvLog('Vinculación: '+(e&&e.message||e),false);toast('No se pudo vincular: '+(e&&e.message||e))}}
/* ---------- rutas en el BSC200 ---------- */
async function dvRouteList(){if(!dvS.id)throw new Error('Conecta el BSC200');const o=await dvAsk('rt',BSC_M.rtNum(),BSC_S.ROUTE,BSC_OP.RT_NUM_GET);const {num,max}=BSC_R.rtNum(o.msg||{});const L=[];
  const step=Math.max(1,max||num||1);
  for(let a=0;a<num;a+=step){const b=Math.min(num-1,a+step-1);const r=await dvAsk('rt',BSC_M.rtList(a,b),BSC_S.ROUTE,BSC_OP.RT_LIST_SEND);L.push(...BSC_R.rtList(r.msg||{}))}
  dvS.routes=L;dvRender&&dvRender();return L}
async function dvRouteUse(r){await dvSend('rt',BSC_M.rtUse(r));dvLog(`Ruta «${r.name}» activada en el BSC200`)}
async function dvRouteDel(r){const w=dvExpect(o=>o.type===2&&o.main===BSC_S.ROUTE&&o.op===BSC_OP.RT_DEL,DV_TO);await dvSend('rt',BSC_M.rtDel(r));await w.catch(()=>{});dvLog(`Ruta «${r.name}» borrada del BSC200`);await dvRouteList()}
/* revisa una ruta antes de enviarla (etapa 3): geometría, coordenadas, distancia y que el archivo armado se lea bien.
   f = {ext, bytes, text?, pts: [[lat, lng, ele]], dist (m)} · devuelve {ok, errs, info} */
const DV_MAXB=4e6;
function dvCheck(f){const e=[],P=(f&&f.pts)||[];
  if(P.length<2)e.push('la ruta tiene menos de 2 puntos');
  const bad=P.filter(p=>!(isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180)||(p[0]===0&&p[1]===0)).length;if(bad)e.push(`${bad} puntos con coordenadas no válidas`);
  let d=0,jump=0;for(let i=1;i<P.length;i++){const s=hav(P[i-1],P[i]);d+=s;if(s>5000)jump++}
  if(P.length>1&&d<100)e.push('la ruta mide menos de 100 m');if(d>2.5e6)e.push('la ruta mide más de 2.500 km');if(jump)e.push(`${jump} saltos de más de 5 km entre puntos seguidos`);
  if(f&&f.dist&&d&&Math.abs(d-f.dist)>Math.max(50,f.dist*.05))e.push('la distancia del archivo no coincide con la de la ruta');
  const b=f&&f.bytes;if(!b||!b.length)e.push('el archivo está vacío');else if(b.length>DV_MAXB)e.push(`el archivo pesa ${Math.round(b.length/1048576)} MB`);
  else if(f.ext==='fit'){if(String.fromCharCode(b[8],b[9],b[10],b[11])!=='.FIT'||fitCrc(b.subarray(0,b.length-2),0)!==(b[b.length-2]|b[b.length-1]<<8))e.push('el curso FIT no pasa su verificación')}
  else{const x=new DOMParser().parseFromString(f.text||new TextDecoder().decode(b),'application/xml'),n=x.getElementsByTagName(f.ext==='gpx'?'trkpt':'Trackpoint').length;
    if(x.getElementsByTagName('parsererror').length)e.push('el '+f.ext.toUpperCase()+' está mal formado');else if(n!==P.length)e.push(`el ${f.ext.toUpperCase()} trae ${n} puntos de ${P.length}`)}
  return {ok:!e.length,errs:e,info:{pts:P.length,km:d/1000}}}
/* envía un archivo de ruta (FIT de curso, GPX o TCX). src: de dónde salió, para reintentar */
/* chk (opcional): resultado de dvCheck; si la ruta no pasa la revisión, no se envía nada */
async function dvUpload(name,ext,bytes,src,chk){if(!dvS.id)throw new Error('Conecta el BSC200');if(dvS.busy)throw new Error('Ya hay una transferencia en curso');
  const nm=fileName(name).slice(0,40),id=1+Math.floor(Math.random()*0x7ffffffe),x={id:'x'+Date.now(),t:Date.now(),kind:'ruta',name:nm,ext,size:bytes.length,st:'curso',src:src||null};
  if(chk&&!chk.ok){x.st='error';x.msg='No se envió: '+chk.errs.join('; ');DV.xf.unshift(x);dvSave();dvSet('error',x.msg);dvLog('Ruta «'+nm+'» no enviada: '+chk.errs.join('; '),false);if(DV.cfg.notify)toast(x.msg);throw new Error(x.msg)}
  if(chk)x.chk=`${chk.info.pts} puntos · ${nf(chk.info.km,1)} km`;
  DV.xf.unshift(x);dvSave();dvS.busy=x;dvS.prog=0;dvSet('sincronizando',`Enviando «${nm}» (${Math.ceil(bytes.length/1024)} kB)`);
  try{const w=dvExpect(o=>o.type===2&&o.main===BSC_S.FILEOP&&o.op===BSC_OP.FILE_ADD,120000+bytes.length,'El BSC200 no confirmó la ruta');
    await dvSend('rt',BSC_M.rtUp(nm,ext,bytes,id),p=>{dvS.prog=p;dvRender&&dvRender()});
    const o=await w;if(o.result!==0)throw new Error('El BSC200 rechazó la ruta (código '+o.result+')');
    x.st='ok';x.msg='El BSC200 confirmó la ruta'+(x.chk?' ('+x.chk+')':'');
    try{const L=await dvRouteList(),r=L.find(r=>r.name===nm);if(r)x.msg+=' · aparece en su lista de rutas'+(r.ext&&r.ext!==ext?` (como ${r.ext.toUpperCase()})`:'');else x.msg+=' · todavía no aparece en su lista'}catch(e){}
    dvSave();dvS.busy=null;dvSet('ok','Transferencia completada: '+nm);dvLog(`Ruta enviada: ${nm} (${ext.toUpperCase()}, ${Math.ceil(bytes.length/1024)} kB)`);
    if(DV.cfg.notify){toast('Ruta enviada al BSC200');try{vib&&vib([60,60,60])}catch(e){}}return x}
  catch(e){x.st='error';x.msg=String(e&&e.message||e);dvSave();dvS.busy=null;if(dvS.id)dvSet('error',x.msg);dvLog('Envío de ruta: '+x.msg,false);if(DV.cfg.notify)toast('No se pudo enviar la ruta: '+x.msg);throw e}}
/* ---------- actividades del BSC200 (etapa 2) ---------- */
/* descarga en curso: todas las notificaciones del canal 3 van al armador hasta completar el archivo (como hace la app oficial) */
let dvDl=null;
function dvDlFeed(b){const X=dvDl;if(!X)return false;if(!X.dl.active()&&!X.dl.start(b))return false;
  const r=X.dl.push(b);X.touch();if(X.onProg)X.onProg(r.prog);if(r.done){dvDl=null;X.ok({data:X.dl.data(),info:r.info})}return true}
function dvDlAbort(msg){const X=dvDl;dvDl=null;if(X)X.ko(new Error(msg))}
function dvActGet(a,onProg){return new Promise((ok,ko)=>{let tm;
  const X={dl:bscDl(),onProg,ok:v=>{clearTimeout(tm);ok(v)},ko:e=>{clearTimeout(tm);ko(e)},
    touch:()=>{clearTimeout(tm);tm=setTimeout(()=>{if(dvDl===X){dvDl=null;X.ko(new Error('El BSC200 dejó de enviar la actividad'))}},DV_DLTO)}};
  dvDl=X;X.touch();dvSend('act',BSC_M.cyGet(a.ts)).catch(e=>{if(dvDl===X)dvDl=null;X.ko(e)})})}
async function dvActList(){if(!dvS.id)throw new Error('Conecta el BSC200');const o=await dvAsk('act',BSC_M.cyList(),BSC_S.CYCLING,BSC_OP.CY_LIST_SEND,15000);
  const L=BSC_R.cyList(o.msg||{}).sort((a,b)=>b.ts-a.ts);dvS.acts=L;dvRender&&dvRender();return L}
const dvActDate=a=>new Date(bscTsMs(a.ts)).toLocaleString('es-CL',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const dvActFile=a=>{const d=new Date(bscTsMs(a.ts)),z=n=>String(n).padStart(2,'0');return `BSC200 ${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}.fit`};
/* ¿ya está en BiciCleteam? por lo descargado antes o por una salida que empieza a la misma hora (±2 min, p. ej. importada desde iGPSPORT) */
function dvActKnown(a,all){const x=DV.acts[a.ts];if(x&&(x.st==='ok'||x.st==='dup'||x.st==='skip')&&(!x.id||all.some(r=>r.id===x.id)))return x;
  const ms=bscTsMs(a.ts),r=all.find(r=>r.act&&(r.act.bsc===String(a.ts)||(r.act.start&&Math.abs(r.act.start-ms)<=120000)));
  if(r)return DV.acts[a.ts]={st:'dup',id:r.id,t:Date.now()};return null}
/* una actividad: descarga el FIT original, comprueba que llegó entero y lo pasa por el importador común */
async function dvActOne(a,onProg){const t0=Date.now(),{data,info}=await dvActGet(a,onProg);
  if(info&&info.size&&data.length!==info.size)throw new Error('La actividad llegó incompleta');
  if(data.length<14||String.fromCharCode(data[8],data[9],data[10],data[11])!=='.FIT')throw new Error('El BSC200 no envió un archivo FIT');
  const nm=dvActFile(a),R=await importActs([new File([data],nm)],{auto:true,meta:()=>({via:'bsc200',bsc:String(a.ts)})});
  const r=R.nuevas[0]||R.actualizadas[0]||(R.repetidas[0]&&R.repetidas[0].r),prev=DV.acts[a.ts]||{};
  const x={id:'x'+Date.now(),t:Date.now(),kind:'actividad',name:nm.replace(/\.fit$/,''),ext:'fit',size:data.length,src:{k:'act',ts:a.ts}};
  if(r){DV.acts[a.ts]={st:R.nuevas.length?'ok':'dup',id:r.id,t:Date.now(),size:data.length};x.st='ok';x.msg=(R.nuevas.length?'Importada: ':'Ya estaba: ')+r.name+` · ${Math.round((Date.now()-t0)/1000)} s`}
  else if(R.omitidas.length){DV.acts[a.ts]={st:'skip',t:Date.now(),msg:R.omitidas[0].m};x.st='ok';x.msg='Omitida: '+R.omitidas[0].m}
  else{const m=R.errores[0]?R.errores[0].m:'no se pudo importar';DV.acts[a.ts]={st:'err',t:Date.now(),msg:m,n:(prev.n||0)+1};x.st='error';x.msg=m}
  DV.xf.unshift(x);dvSave();return R}
/* sincroniza: lista las actividades del BSC200 y descarga solo las que no están en BiciCleteam (o las elegidas en «only») */
async function dvSync(manual,only){if(!dvS.id){if(manual)toast('Conecta el BSC200');return null}if(dvS.busy){if(manual)toast('Ya hay una transferencia en curso');return null}
  const tot={nuevas:[],repetidas:[],actualizadas:[],rutas:[],errores:[],omitidas:[]};let todo=[],done=0;
  dvS.stop=false;dvS.busy={name:'actividades',kind:'act'};dvS.prog=0;dvSet('sincronizando','Buscando actividades en el BSC200…');
  try{const L=only||await dvActList(),all=load();
    todo=only?L:L.filter(a=>{const k=dvActKnown(a,all),x=DV.acts[a.ts];return !k&&!(x&&x.st==='err'&&(x.n||0)>=DV_TRIES)}).sort((a,b)=>a.ts-b.ts);
    for(let i=0;i<todo.length;i++){if(dvS.stop||!dvS.id)break;const a=todo[i];dvS.busy={name:dvActDate(a),kind:'act'};
      dvSet('sincronizando',`Descargando actividad ${i+1} de ${todo.length}: ${dvActDate(a)}`);
      try{const R=await dvActOne(a,p=>{dvS.prog=(i+p)/todo.length;dvRender&&dvRender()});['nuevas','repetidas','actualizadas','omitidas','errores'].forEach(k=>tot[k].push(...R[k]))}
      catch(e){const prev=DV.acts[a.ts]||{};DV.acts[a.ts]={st:'err',t:Date.now(),msg:e.message,n:(prev.n||0)+1};
        DV.xf.unshift({id:'x'+Date.now(),t:Date.now(),kind:'actividad',name:dvActFile(a).replace(/\.fit$/,''),ext:'fit',size:a.size||0,st:'error',msg:e.message,src:{k:'act',ts:a.ts}});
        tot.errores.push({f:dvActDate(a),m:e.message});if(!dvS.id)break}
      done++;dvSave()}
    DV.lastSync=Date.now();dvSave();
    const m=!todo.length?'Sin actividades nuevas en el BSC200':(dvS.stop&&done<todo.length?`Detenida (${done} de ${todo.length}) · `:'')+importMsg(tot);
    dvLog((manual?'Sincronización: ':'Sincronización automática: ')+m,!tot.errores.length);dvS.busy=null;
    if(dvS.id)dvSet(tot.errores.length?'error':'ok',m);
    if(manual||tot.nuevas.length){toast('BSC200: '+m);if(DV.cfg.notify&&tot.nuevas.length)try{vib&&vib([60,60,60])}catch(e){}}
    return tot}
  catch(e){const m='No se pudo sincronizar: '+(e&&e.message||e);dvLog(m,false);dvS.busy=null;if(dvS.id)dvSet('error',m);if(manual)toast(m);return null}
  finally{dvS.busy=null;dvS.prog=0;dvSave();dvRelArm();dvRender&&dvRender()}}
