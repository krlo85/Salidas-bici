/* BiciCleteam · Device Bridge: conexión directa con el ciclocomputador iGPSPORT BSC200 (etapa 1: conexión, diagnóstico y envío de rutas).
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/BSC200.md y docs/MODULES.md
   · INDEPENDIENTE de los sensores (js/sensors/ble.js): otra conexión, otra cola y otros listeners. No toca sens, BT ni bleInit.
   · Cola propia: una operación GATT a la vez (DV.cfg.maxOps), con tiempo límite y reintentos solo en lecturas.
   · Una sola conexión con el BSC200 (DV_MAXCONN). Nunca se fuerza la desconexión de otra app.
   · Estado en 'salidas-bici-dispositivos' (entra solo en el respaldo): dispositivo, ajustes, registro y transferencias. */
const DVK='salidas-bici-dispositivos',DV_MAXCONN=1,DV_TO=8000;
let DV={dev:null,cfg:{reconnect:true,notify:true,maxOps:1},log:[],xf:[]};
try{const v=JSON.parse(localStorage.getItem(DVK)||'null');if(v)DV={...DV,...v,cfg:{...DV.cfg,...(v.cfg||{})}}}catch(e){}
const dvSave=()=>{DV.log=DV.log.slice(0,80);DV.xf=DV.xf.slice(0,40);try{localStorage.setItem(DVK,JSON.stringify(DV))}catch(e){}};
/* estado en memoria (no se guarda): idle · buscando · detectado · conectando · conectado · sincronizando · ok · error */
const dvS={st:'idle',msg:'',id:null,name:'',mtu:23,routes:null,busy:null,prog:0,want:false,err:''};
let dvT=null;/* transporte BLE: Capacitor (Android) o Web Bluetooth; las pruebas ponen uno simulado */
function dvLog(msg,ok){DV.log.unshift({t:Date.now(),ok:ok!==false,msg:String(msg||'').slice(0,200)});dvSave();if(typeof dvRender==='function')dvRender()}
function dvSet(st,msg){dvS.st=st;if(msg!=null)dvS.msg=msg;if(st==='error'){dvS.err=dvS.msg;DV.lastErr={t:Date.now(),msg:dvS.msg};dvSave()}if(typeof dvRender==='function')dvRender()}
const dvHex=v=>{if(v&&v.buffer)return new Uint8Array(v.buffer,v.byteOffset||0,v.byteLength);const h=String(v||'').replace(/[^0-9a-f]/gi,''),a=new Uint8Array(h.length>>1);for(let i=0;i<a.length;i++)a[i]=parseInt(h.substr(i*2,2),16);return a};
const dvToHex=b=>Array.from(b,x=>(x<16?'0':'')+x.toString(16)).join('');
/* ---------- transportes ---------- */
const DV_SVCS=Object.values(BSC_G).map(g=>g.svc);
function dvCapT(){const B=NP.BluetoothLe,L={};let ini=null;
  return {kind:'BLE (Android)',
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
  return {kind:'Web Bluetooth',init:async()=>{},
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
function dvQ(fn){return new Promise((ok,ko)=>{const run=async()=>{dvQn++;try{ok(await fn())}catch(e){ko(e)}finally{dvQn--;const n=dvQw.shift();if(n)n()}};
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
    await dvQ(()=>dvWait(t.notify(id,g.svc,g.rx,b=>asm(b).forEach(dvOnFrame)),DV_TO))}
  const d=DV.dev&&DV.dev.id===id?DV.dev:{id,name:dvS.name};d.name=dvS.name||d.name;d.lastConn=Date.now();d.services=sv.length;DV.dev=d;dvSave()}
/* datos del dispositivo: lecturas estándar y comandos del protocolo; ninguno es obligatorio */
async function dvInfo(){const t=dvT,id=dvS.id,d=DV.dev;if(!d)return;
  try{const b=await dvQ(()=>dvWait(t.read(id,BSC_STD.bat[0],BSC_STD.bat[1]),DV_TO));if(b.length)d.bat=b[0],d.batT=Date.now()}catch(e){}
  try{const b=await dvQ(()=>dvWait(t.read(id,BSC_STD.fw[0],BSC_STD.fw[1]),DV_TO));const s=new TextDecoder().decode(b).replace(/\0/g,'').trim();if(s)d.fw=s}catch(e){}
  try{await dvSend('cmd',BSC_M.bond())}catch(e){}
  try{const o=await dvAsk('cmd',BSC_M.bat(),BSC_S.FACTORY,BSC_OP.FAC_BAT_GET,5000);const v=BSC_R.bat(o.msg||{});if(v!=null){d.bat=v;d.batT=Date.now()}}catch(e){}
  try{const o=await dvAsk('cmd',BSC_M.sn(),BSC_S.FACTORY,BSC_OP.FAC_SN_GET,5000);const s=BSC_R.sn(o.msg||{});if(s)d.sn=s}catch(e){}
  dvSave();dvRender&&dvRender()}
async function dvConnect(){if(dvS.id&&/conect|sincron/.test(dvS.st))return;const t=dvTransport();
  if(!t)return dvSet('error','Este navegador no permite Bluetooth. Usa la app Android o Chrome.');
  if(DV_MAXCONN<1)return;
  try{dvSet('buscando','Buscando el BSC200: enciéndelo y acércalo al teléfono');await t.init();
    const d=await t.pick();dvS.name=d.name;dvSet('detectado',`Detectado: ${d.name||'sin nombre'}`);
    if(!bscIs200(d.name))throw new Error(`«${d.name||'sin nombre'}» no es un BSC200. Elige el que se llama BSC200 (esta integración solo está hecha para ese modelo).`);
    await dvOpen(d.id,false)}
  catch(e){const m=String(e&&e.message||e||'');dvS.id=null;if(/cancel/i.test(m)){dvSet('idle','');return}dvSet('error',m||'No se pudo conectar');dvLog('Conexión: '+(m||'error'),false)}}
async function dvOpen(id,re){const t=dvT;dvS.id=id;dvS.want=true;dvSet('conectando',re?'Reconectando con el BSC200…':'Conectando con el BSC200…');
  await dvWait(t.connect(id,()=>dvLost(id)),20000,'El BSC200 no aceptó la conexión. Si iGPSPORT Ride está conectado a él, ciérralo e intenta otra vez.');
  await dvSetup();dvSet('conectado','Conectado');dvLog(re?'Reconectado':'Conectado'+(dvS.name?' a '+dvS.name:''));
  if(t.bonded){const b=await t.bonded(id);if(DV.dev)DV.dev.bonded=b}dvInfo()}
async function dvDisconnect(){const id=dvS.id;dvS.want=false;dvS.id=null;dvS.routes=null;dvWaiters.splice(0).forEach(w=>w.ko(new Error('Desconectado')));
  if(id&&dvT)await dvT.close(id);dvSet('idle','Desconectado');dvLog('Desconectado por el usuario')}
/* pérdida de la conexión: lo que estaba en curso queda como fallido (se puede reintentar) y se reconecta si está activado */
async function dvLost(id){if(dvS.id!==id)return;dvS.id=null;dvWaiters.splice(0).forEach(w=>w.ko(new Error('Se perdió la conexión con el BSC200')));const x=DV.xf.find(x=>x.st==='curso');if(x){x.st='error';x.msg='Se cortó la conexión durante el envío';dvSave()}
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
/* envía un archivo de ruta (FIT de curso, GPX o TCX). src: de dónde salió, para reintentar */
async function dvUpload(name,ext,bytes,src){if(!dvS.id)throw new Error('Conecta el BSC200');if(dvS.busy)throw new Error('Ya hay una transferencia en curso');
  const nm=fileName(name).slice(0,40),id=1+Math.floor(Math.random()*0x7ffffffe),x={id:'x'+Date.now(),t:Date.now(),kind:'ruta',name:nm,ext,size:bytes.length,st:'curso',src:src||null};
  DV.xf.unshift(x);dvSave();dvS.busy=x;dvS.prog=0;dvSet('sincronizando',`Enviando «${nm}» (${Math.ceil(bytes.length/1024)} kB)`);
  try{const w=dvExpect(o=>o.type===2&&o.main===BSC_S.FILEOP&&o.op===BSC_OP.FILE_ADD,120000+bytes.length,'El BSC200 no confirmó la ruta');
    await dvSend('rt',BSC_M.rtUp(nm,ext,bytes,id),p=>{dvS.prog=p;dvRender&&dvRender()});
    const o=await w;if(o.result!==0)throw new Error('El BSC200 rechazó la ruta (código '+o.result+')');
    x.st='ok';x.msg='El BSC200 confirmó la ruta';
    try{const L=await dvRouteList();if(L.some(r=>r.name===nm))x.msg+=' · aparece en su lista de rutas'}catch(e){}
    dvSave();dvS.busy=null;dvSet('ok','Transferencia completada: '+nm);dvLog(`Ruta enviada: ${nm} (${ext.toUpperCase()}, ${Math.ceil(bytes.length/1024)} kB)`);
    if(DV.cfg.notify){toast('Ruta enviada al BSC200');try{vib&&vib([60,60,60])}catch(e){}}return x}
  catch(e){x.st='error';x.msg=String(e&&e.message||e);dvSave();dvS.busy=null;if(dvS.id)dvSet('error',x.msg);dvLog('Envío de ruta: '+x.msg,false);if(DV.cfg.notify)toast('No se pudo enviar la ruta: '+x.msg);throw e}}
