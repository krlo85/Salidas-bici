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
async function bleConnect(k){const B=NP.BluetoothLe;
  try{bleInit=bleInit||B.initialize({androidNeverForLocation:true});await bleInit;
    const d=await B.requestDevice({services:[BTU[k][0]]});const o={id:d.deviceId,name:d.name||'',native:true};sens.dev[k]=o;
    o.dh=await B.addListener('disconnected|'+o.id,()=>bleLost(k,o));
    await bleAttach(k);renderSensors();toast(`${BT[k].n} conectado`)}
  catch(e){bleInit=null;const m=String(e&&e.message||'');if(!/cancel/i.test(m))toast('No se pudo conectar el sensor'+(m?': '+m:''));delete sens.dev[k];renderSensors()}
}
async function bleLost(k,o){
  sens[k]=null;renderSensors();
  for(let i=1;i<=5;i++){await new Promise(r=>setTimeout(r,2000*i));if(sens.dev[k]!==o)return;try{await bleAttach(k);renderSensors();return}catch(e){}}
  if(sens.dev[k]===o){delete sens.dev[k];renderSensors();toast(`Se perdió la conexión: ${BT[k].n.toLowerCase()}`);if(nav)say(`Se perdió el sensor de ${BT[k].n.toLowerCase()}`)}
}
async function connectSensor(k){
  if(CAP)return bleConnect(k);
  if(!navigator.bluetooth)return toast('Este navegador no permite Bluetooth. Usa Chrome en Android.');
  try{const dev=await navigator.bluetooth.requestDevice({filters:[{services:[BT[k].svc]}]});
    sens.dev[k]=dev;dev.addEventListener('gattserverdisconnected',()=>reconnectBT(k,dev));await attach(k);renderSensors();toast(`${BT[k].n} conectado`)}
  catch(e){if(!e||e.name!=='NotFoundError')toast('No se pudo conectar el sensor');delete sens.dev[k];renderSensors()}
}
async function reconnectBT(k,dev){
  sens[k]=null;renderSensors();
  for(let i=1;i<=5;i++){await new Promise(r=>setTimeout(r,2000*i));if(sens.dev[k]!==dev)return;try{await attach(k);renderSensors();return}catch(e){}}
  if(sens.dev[k]===dev){delete sens.dev[k];renderSensors();toast(`Se perdió la conexión: ${BT[k].n.toLowerCase()}`);if(nav)say(`Se perdió el sensor de ${BT[k].n.toLowerCase()}`)}
}
function disconnectSensor(k){const d=sens.dev[k];delete sens.dev[k];sens[k]=null;
  if(d&&d.native){try{d.h&&d.h.remove();d.dh&&d.dh.remove()}catch(e){}NP.BluetoothLe.disconnect({deviceId:d.id}).catch(()=>{})}else try{d&&d.gatt.connected&&d.gatt.disconnect()}catch(e){}renderSensors()}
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
function renderSensors(){
  const ok=CAP||!!navigator.bluetooth;
  $('#sensList').innerHTML=Object.entries(BT).map(([k,b])=>{const on=!!sens.dev[k];
    return `<div class="sens"><div><b>${b.n}</b><small id="sv-${k}">${on?(sens.dev[k].name?esc(sens.dev[k].name)+' · ':'')+'conectado':'No conectado'}</small></div><button data-k="${k}" class="${on?'':'pri'}" ${ok?'':'disabled'}>${on?'Desconectar':'Conectar'}</button></div>`}).join('');
  {const on=Object.keys(sens.dev).map(k=>BT[k].n);const el=$('#ssSens');if(el)el.textContent=on.length?on.join(', ')+(on.length>1?' conectados':' conectado'):(ok?'Ninguno conectado':'No disponible en este navegador')}
  $('#sensNote').textContent=ok?'Conéctalos antes de navegar; quedan conectados mientras la app esté abierta. Se graban con la actividad.':'Este navegador no permite Bluetooth: funciona en Chrome para Android (no en iPhone).';
}
function liveSensors(){
  Object.keys(BT).forEach(k=>{const el=$('#sv-'+k);if(!el||!sens.dev[k])return;const v=sv(k);el.textContent=(sens.dev[k].name?sens.dev[k].name+' · ':'')+(v==null?'conectado':v+' '+BT[k].u)});
  if(nav)renderFields();
}
$('#sensList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;if(sens.dev[k])disconnectSensor(k);else connectSensor(k)});
setInterval(()=>{if(Object.keys(sens.dev).length)liveSensors()},2000);

