/* Sensores Bluetooth que se reconectan y se recuerdan, y aviso de batería restringida (Performance 2027, etapa A) */
const android=(p,o={})=>p.addInitScript(o=>{
  const noop=new Proxy({},{get:()=>async()=>({})}),L={},B=window.__ble={con:[],dis:[],scan:0,fail:0,seen:o.seen!==false,
    emit(ev,x){[...(L[ev]||[])].forEach(f=>f(x))},n:ev=>(L[ev]||[]).length};
  if(o.mem)localStorage.setItem('salidas-bici-sensores',JSON.stringify(o.mem));if(o.visto)localStorage.setItem('salidas-bici-aviso-bateria','1');
  const BluetoothLe={initialize:async()=>{},requestDevice:async()=>({deviceId:'AA',name:'Banda'}),
    addListener:async(ev,f)=>{(L[ev]=L[ev]||[]).push(f);return {remove(){L[ev]=L[ev].filter(x=>x!==f)}}},
    connect:async({deviceId})=>{B.con.push(deviceId);if(B.fail>0){B.fail--;throw new Error('timeout')}},
    startNotifications:async()=>{},disconnect:async({deviceId})=>{B.dis.push(deviceId)},
    requestLEScan:async()=>{B.scan++;if(B.seen)setTimeout(()=>B.emit('onScanResult',{device:{deviceId:'AA'}}),20)},stopLEScan:async()=>{}};
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({BluetoothLe,BiciBattery:{get:async()=>({level:80,charging:false}),background:async()=>window.__bg||{optimized:false,restricted:false,saver:false,gpsOff:false}},
    BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{},openSettings:async()=>{}}},{get:(t,k)=>t[k]||noop})}},o);
const pulso=p=>p.evaluate(()=>{__ble.emit('notification|AA|0000180d-0000-1000-8000-00805f9b34fb|00002a37-0000-1000-8000-00805f9b34fb',{value:'0096'});return __t.sv('hr')});
const espera=(p,f)=>p.waitForFunction(f,null,{timeout:8000});
module.exports=[
 {name:'sensores: si se corta, sigue intentando después del quinto intento y vuelve a medir',setup:p=>android(p),run:async(p,t)=>{
   await p.evaluate(async()=>{__t.sensGap=()=>15;window.__say=[];__t.say=x=>__say.push(x);await __t.connectSensor('hr')});
   t.ok(await pulso(p)===150,'mide 150 ppm');
   /* dos avisos de corte seguidos: un solo ciclo de reintentos; fallan 8 (antes se rendía al quinto) */
   const R=await p.evaluate(async()=>{__t.startNav(true);__ble.con=[];__ble.fail=8;__ble.emit('disconnected|AA');__ble.emit('disconnected|AA');return {sv:__t.sv('hr'),txt:document.querySelector('#sv-hr').textContent,on:__t.sensOn('hr')}});
   t.ok(R.sv==null&&!R.on,'sin lecturas inventadas mientras está cortado');t.ok(/reconectando/.test(R.txt),'dice «reconectando»: '+R.txt);
   await espera(p,()=>__t.sensOn('hr'));
   t.ok(await p.evaluate(()=>__ble.con.length)===9,'9 conexiones, un solo ciclo');t.ok(await pulso(p)===150,'vuelve a medir');
   const S=await p.evaluate(()=>__say.filter(x=>/sensor de/.test(x)));t.ok(S.length===2&&/Sigo intentando/.test(S[0])&&/Recuperé/.test(S[1]),'un aviso al perder y uno al volver: '+S.join(' | '))}},
 {name:'sensores: el guardado se conecta solo al empezar la salida, no al abrir la app, y «Desconectar» lo olvida',setup:p=>android(p,{mem:{hr:{id:'AA',name:'Banda'}},visto:1}),run:async(p,t)=>{
   t.ok(await p.evaluate(()=>__ble.con.length+__ble.scan)===0,'al abrir la app no toca el sensor');
   t.ok(/se conecta al empezar/.test(await p.evaluate(()=>document.querySelector('#sv-hr').textContent)),'lo muestra guardado');
   await p.evaluate(()=>__t.startNav(true));await espera(p,()=>__t.sensOn('hr')&&__ble.n('notification|AA|0000180d-0000-1000-8000-00805f9b34fb|00002a37-0000-1000-8000-00805f9b34fb')===1);t.ok(await pulso(p)===150,'mide');
   await p.evaluate(()=>__t.disconnectSensor('hr'));
   t.ok(await p.evaluate(()=>!__t.sensMem().hr&&__ble.dis.includes('AA')&&!__ble.n('disconnected|AA')),'olvidado y suelto');
   t.ok(await p.evaluate(()=>__t.BK_SKIP.has('salidas-bici-sensores')),'no va al respaldo')}},
 {name:'sensores: si otro equipo tiene tomada la banda (no se anuncia), no intenta quitársela',setup:p=>android(p,{mem:{hr:{id:'AA',name:'Banda'}},visto:1,seen:false}),run:async(p,t)=>{
   await p.evaluate(()=>__t.startNav(true));await espera(p,()=>__ble.scan>0);await p.waitForTimeout(300);
   t.ok(await p.evaluate(()=>__ble.con.length)===0,'no se conecta a ciegas');
   await p.evaluate(()=>__t.connectSensor('hr'));await espera(p,()=>__t.sensOn('hr'));t.ok(true,'a mano sí conecta')}},
 {name:'batería: avisa en cada salida solo si Android restringe la app',setup:p=>android(p,{visto:1}),run:async(p,t)=>{
   await p.evaluate(()=>__t.startNav(true));await p.waitForTimeout(250);t.ok(!await p.isVisible('#mBat'),'bien configurada: no molesta');
   await p.evaluate(async()=>{window.__bg={optimized:true,restricted:true,saver:false,gpsOff:false};await __t.batCheck()});
   await p.waitForSelector('#mBat:not([hidden]) #batSt:not([hidden])');t.ok(/restringida/.test(await p.textContent('#batSt')),'explica el problema');
   await p.evaluate(()=>{window.__bg={optimized:false,restricted:false,saver:false,gpsOff:false};document.dispatchEvent(new Event('visibilitychange'))});
   await p.waitForFunction(()=>/bien configurada/.test(document.querySelector('#batSt').textContent),null,{timeout:3000});t.ok(true,'al volver de Ajustes se actualiza')}},
];
