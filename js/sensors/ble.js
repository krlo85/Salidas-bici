/* BiciCleteam · sensores Bluetooth (pulso, cadencia, potencia)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- sensores Bluetooth ---------- */
const sens={hr:null,cad:null,pw:null,pw3:[],dev:{}},cadSt={};
const BT={hr:{svc:'heart_rate',ch:'heart_rate_measurement',n:'Pulsómetro',u:'ppm'},cad:{svc:'cycling_speed_and_cadence',ch:'csc_measurement',n:'Cadencia',u:'rpm'},pw:{svc:'cycling_power',ch:'cycling_power_measurement',n:'Potencia',u:'W'}};
function sv(k){const v=sens[k],t=sens[k+'T']||0;return v!=null&&Date.now()-t<5000?v:null}
function pw3(){const n=Date.now(),a=sens.pw3.filter(x=>n-x[0]<=3000);return a.length?Math.round(a.reduce((s,x)=>s+x[1],0)/a.length):null}
async function attach(k){const dev=sens.dev[k],srv=await dev.gatt.connect(),s=await srv.getPrimaryService(BT[k].svc),c=await s.getCharacteristic(BT[k].ch);
  c.addEventListener('characteristicvaluechanged',e=>parseBT(k,e.target.value));await c.startNotifications()}
const U16=x=>`0000${x}-0000-1000-8000-00805f9b34fb`,BTU={hr:[U16('180d'),U16('2a37')],cad:[U16('1816'),U16('2a5b')],pw:[U16('1818'),U16('2a63')]};
let bleInit=null;
function hexDV(v){if(v&&v.buffer)return new DataView(v.buffer,v.byteOffset||0,v.byteLength);const h=String(v||'').replace(/[^0-9a-f]/gi,''),a=new Uint8Array(h.length>>1);for(let i=0;i<a.length;i++)a[i]=parseInt(h.substr(i*2,2),16);return new DataView(a.buffer)}
async function bleAttach(k){const B=NP.BluetoothLe,o=sens.dev[k],[sv,ch]=BTU[k];
  await B.connect({deviceId:o.id,timeout:15000});
  if(o.h)try{o.h.remove()}catch(e){}
  o.h=await B.addListener(`notification|${o.id}|${sv}|${ch}`,ev=>parseBT(k,hexDV(ev&&ev.value)));
  await B.startNotifications({deviceId:o.id,service:sv,characteristic:ch})}
/* sensores conectados alguna vez en este teléfono: {hr:{id,name}…}. No va al respaldo (el id solo sirve en este equipo) */
const SENK='salidas-bici-sensores';
function sensMem(){try{const o=JSON.parse(localStorage.getItem(SENK)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return {}}}
function sensSave(k,o){const m=sensMem();if(o)m[k]={id:o.id,name:o.name||''};else delete m[k];try{localStorage.setItem(SENK,JSON.stringify(m))}catch(e){}}
const sensOn=k=>!!sens.dev[k]&&!sens.dev[k].off;
function bleStart(){return bleInit||(bleInit=NP.BluetoothLe.initialize({androidNeverForLocation:true}).catch(e=>{bleInit=null;throw e}))}
async function bleLink(k,o){if(!o.dh)o.dh=await NP.BluetoothLe.addListener('disconnected|'+o.id,()=>sensLost(k,o,bleAttach));await bleAttach(k)}
function bleDrop(o){try{o.h&&o.h.remove();o.dh&&o.dh.remove()}catch(e){}o.h=o.dh=null;
  /* un medidor puede dar potencia y cadencia: no cortar el equipo si otro sensor lo sigue usando */
  if(!Object.values(sens.dev).some(x=>x!==o&&x.id===o.id))NP.BluetoothLe.disconnect({deviceId:o.id}).catch(()=>{})}
async function bleConnect(k){const B=NP.BluetoothLe;sensAutoStop();let o=null;
  try{await bleStart();
    const d=await B.requestDevice({services:[BTU[k][0]]});o={id:d.deviceId,name:d.name||'',native:true};sens.dev[k]=o;
    await bleLink(k,o);if(sens.dev[k]!==o)return bleDrop(o);sensSave(k,o);renderSensors();toast(`${BT[k].n} conectado`)}
  catch(e){const m=String(e&&e.message||'');if(!/cancel/i.test(m))toast('No se pudo conectar el sensor'+(m?': '+m:''));if(o){if(sens.dev[k]===o)delete sens.dev[k];bleDrop(o)}renderSensors()}
}
/* Conexión perdida: se reintenta mientras dure la salida (sin salida, 10 min). 5 intentos rápidos, luego cada 30 s y cada 60 s para
   cuidar la batería. Avisa una sola vez al perderlo y una al recuperarlo. Mientras tanto no hay lecturas: no se inventa ni repite el dato. */
function sensGap(i){return i<=5?2000*i:i<=15?30000:60000}
async function sensLost(k,o,at){
  if(sens.dev[k]!==o||o.off)return;/* el sistema puede avisar más de una vez */
  o.off=Date.now();sens[k]=null;if(k!=='hr')delete cadSt[k==='cad'?'c':'p'];renderSensors();
  const n=BT[k].n,min=n.toLowerCase();let said=false;
  for(let i=1;;i++){await new Promise(r=>setTimeout(r,sensGap(i)));if(sens.dev[k]!==o)return;
    try{await at(k);if(sens.dev[k]!==o){if(o.native)bleDrop(o);return}
      o.off=0;renderSensors();if(said){toast(`${n}: conectado otra vez`);if(nav)say(`Recuperé el sensor de ${min}`)}return}catch(e){}
    if(sens.dev[k]!==o)return;
    if(!nav&&Date.now()-o.off>6e5){delete sens.dev[k];if(o.native)bleDrop(o);renderSensors();toast(`Se perdió la conexión: ${min}`);return}
    if(i===5){said=true;toast(`Se perdió la conexión: ${min}. Sigo intentando`);if(nav)say(`Se perdió el sensor de ${min}. Sigo intentando.`)}}
}
/* Al empezar a navegar o grabar (Android): busca los sensores guardados y los conecta sin abrir la lista. Primero escucha si se anuncian:
   una banda ya tomada por otro equipo no se anuncia y no se le quita. A los 5 min deja de buscar. */
let sensAu=null;
function sensAutoStop(){const a=sensAu;sensAu=null;if(a&&a.stop)a.stop()}
function sensMiss(){const m=sensMem();return Object.keys(m).filter(k=>BT[k]&&m[k]&&m[k].id&&!sens.dev[k])}
async function sensSeen(a,ks){const B=NP.BluetoothLe,m=sensMem(),ids=new Set(ks.map(k=>m[k].id)),seen=new Set();let h=null;
  try{await new Promise(async(ok,ko)=>{const t=setTimeout(ok,12000);a.stop=()=>{clearTimeout(t);ok()};
      try{h=await B.addListener('onScanResult',r=>{const id=r&&r.device&&r.device.deviceId;if(ids.has(id)){seen.add(id);if(seen.size===ids.size)a.stop()}});
        await B.requestLEScan({services:ks.map(k=>BTU[k][0])})}catch(e){clearTimeout(t);ko(e)}})}
  finally{a.stop=null;try{h&&h.remove()}catch(e){}try{await B.stopLEScan()}catch(e){}}
  return ks.filter(k=>seen.has(m[k].id))}
async function sensAuto(){if(!CAP||sensAu||!sensMiss().length)return;const a=sensAu={},t0=Date.now(),live=()=>sensAu===a&&nav;
  while(live()&&sensMiss().length&&Date.now()-t0<3e5){
    try{await bleStart();for(const k of live()?await sensSeen(a,sensMiss()):[]){if(!live())break;if(sens.dev[k])continue;
      const m=sensMem()[k];if(!m)continue;const o={id:m.id,name:m.name,native:true};sens.dev[k]=o;
      try{await bleLink(k,o);if(sens.dev[k]!==o)bleDrop(o);else toast(`${BT[k].n} conectado`)}catch(e){if(sens.dev[k]===o&&!o.off){delete sens.dev[k];bleDrop(o)}}
      renderSensors()}}catch(e){}
    if(live()&&sensMiss().length)await new Promise(r=>setTimeout(r,sensGap(6)))}
  if(sensAu!==a)return;sensAu=null;const f=sensMiss();if(nav&&f.length)toast('No encontré: '+f.map(k=>BT[k].n.toLowerCase()).join(', '))}
async function connectSensor(k){
  if(CAP)return bleConnect(k);
  if(!navigator.bluetooth)return toast('Este navegador no permite Bluetooth. Usa Chrome en Android.');
  try{const dev=await navigator.bluetooth.requestDevice({filters:[{services:[BT[k].svc]}]});
    sens.dev[k]=dev;dev.addEventListener('gattserverdisconnected',()=>sensLost(k,dev,attach));await attach(k);renderSensors();toast(`${BT[k].n} conectado`)}
  catch(e){if(!e||e.name!=='NotFoundError')toast('No se pudo conectar el sensor');delete sens.dev[k];renderSensors()}
}
/* «Desconectar» también lo olvida: no se vuelve a conectar solo */
function disconnectSensor(k){const d=sens.dev[k];delete sens.dev[k];sens[k]=null;sensSave(k,null);
  if(d&&d.native)bleDrop(d);else try{d&&d.gatt.connected&&d.gatt.disconnect()}catch(e){}renderSensors()}
function crank(revs,t,now,src){const s=cadSt[src];cadSt[src]={revs,t};if(!s)return;
  const dr=(revs-s.revs+65536)%65536,dt=((t-s.t+65536)%65536)/1024;
  if(dr>0&&dt>0){const c=dr/dt*60;if(c<250){sens.cad=Math.round(c);sens.cadT=now}}else if(now-(sens.cadZ||0)>3000){sens.cad=0;sens.cadT=now;sens.cadZ=now}}
function parseBT(k,v){
  const now=Date.now();
  try{
    if(k==='hr'){const f=v.getUint8(0);sens.hr=f&1?v.getUint16(1,true):v.getUint8(1);sens.hrT=now}
    else if(k==='cad'){const f=v.getUint8(0);let o=1;if(f&1)o+=6;if(f&2)crank(v.getUint16(o,true),v.getUint16(o+2,true),now,'c')}
    else if(k==='pw'){const f=v.getUint16(0,true);sens.pw=Math.max(0,v.getInt16(2,true));sens.pwT=now;sens.pw3.push([now,sens.pw]);sens.pw3=sens.pw3.filter(x=>now-x[0]<=3000);
      let o=4;if(f&1)o+=1;if(f&4)o+=2;if(f&16)o+=6;if((f&32)&&!sens.dev.cad)crank(v.getUint16(o,true),v.getUint16(o+2,true),now,'p')}
  }catch(e){}
  liveSensors();
}
const sensTxt=k=>sens.dev[k].off?'reconectando…':'conectado';
function renderSensors(){
  const ok=CAP||!!navigator.bluetooth,mem=CAP?sensMem():{};
  $('#sensList').innerHTML=Object.entries(BT).map(([k,b])=>{const on=!!sens.dev[k];
    return `<div class="sens"><div><b>${b.n}</b><small id="sv-${k}">${on?(sens.dev[k].name?esc(sens.dev[k].name)+' · ':'')+sensTxt(k):mem[k]?(mem[k].name?esc(mem[k].name)+' · ':'')+'se conecta al empezar la salida':'No conectado'}</small></div>${!on&&mem[k]?`<button data-k="${k}" data-olv="1">Olvidar</button>`:''}<button data-k="${k}" class="${on?'':'pri'}" ${ok?'':'disabled'}>${on?'Desconectar':'Conectar'}</button></div>`}).join('');
  {const on=Object.keys(sens.dev).filter(sensOn).map(k=>BT[k].n);const el=$('#ssSens');if(el)el.textContent=on.length?on.join(', ')+(on.length>1?' conectados':' conectado'):(ok?'Ninguno conectado':'No disponible en este navegador')}
  $('#sensNote').textContent=ok?(CAP?'Conéctalos una vez: después se conectan solos al empezar una salida. ':'Conéctalos antes de navegar. ')+'Si se corta la señal, se reconectan solos. Se graban con la actividad.':'Este navegador no permite Bluetooth: funciona en Chrome para Android (no en iPhone).';
}
function liveSensors(){
  Object.keys(BT).forEach(k=>{const el=$('#sv-'+k);if(!el||!sens.dev[k])return;const v=sv(k);el.textContent=(sens.dev[k].name?sens.dev[k].name+' · ':'')+(v==null?sensTxt(k):v+' '+BT[k].u)});
  if(nav)renderFields();
}
$('#sensList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;if(b.dataset.olv){sensSave(k,null);renderSensors()}else if(sens.dev[k])disconnectSensor(k);else connectSensor(k)});
setInterval(()=>{if(Object.keys(sens.dev).length)liveSensors()},2000);

