/* Pruebas unitarias · Device Bridge iGPSPORT BSC200 (js/devices/*). Ver docs/BSC200.md
   · Las tramas se comparan con paquetes REALES publicados en el código de Gadgetbridge (byte a byte).
   · La conexión, las rutas y los envíos usan un BSC200 SIMULADO que responde según el protocolo documentado: prueban la lógica de la app,
     no reemplazan la prueba con el dispositivo físico. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
/* BSC200 simulado: une los trozos por canal, responde batería, serie, lista de rutas (en trozos de 20 bytes) y confirma rutas nuevas */
const mock=p=>E(p,()=>{const M=window.__M={w:[],frames:[],files:[],routes:[{id:11,type:2,name:'Vuelta corta'},{id:12,type:3,name:'Cerro'},{id:13,type:3,name:'Costa'}],max:2,cutAfter:0,writes:0,ids:[],lost:null,cb:{},buf:{},name:'BSC200 4F2A',rejectConnect:0,silent:false};
  const G=__t.BSC_G,chanOf=svc=>Object.keys(G).find(k=>G[k].svc===svc),pbEnc=__t.pbEnc,F=__t.bscFrame,pbDec=__t.pbDec;
  const send=(chan,f,n)=>{const cb=M.cb[chan];if(!cb)return;n=n||f.length;for(let i=0;i<f.length;i+=n){const part=f.slice(i,i+n);setTimeout(()=>cb(part),2)}};
  const reply=(chan,f)=>{M.frames.push({chan,f});if(M.silent)return;const o=__t.bscParse(f);
    if(f[3]===0xaa){const pl=new DataView(f.buffer,f.byteOffset+20,4).getUint32(0),pb=pbDec(f.subarray(24,24+pl)),data=f.slice(24+pl);
      M.files.push({pb,data,name:new TextDecoder().decode(pb[6][0]),ext:new TextDecoder().decode(pb[7][0])});M.routes.push({id:pb[5][0],type:3,name:new TextDecoder().decode(pb[6][0])});
      const r=new Uint8Array(20).fill(0xff);r[0]=2;r[1]=21;r[4]=3;r[7]=0;send(chan,r);return}
    if(o.main===11&&o.op===6)send(chan,F(11,0xff,6,pbEnc([[1,'v',11],[2,'v',6],[6,'m',[[1,'v',4010],[2,'v',87]]]])));
    else if(o.main===11&&o.op===1)send(chan,F(11,0xff,1,pbEnc([[1,'v',11],[2,'v',1],[3,'m',[[1,'s','SN-TEST-001']]]])));
    else if(o.main===7&&o.op===7)send(chan,F(7,0xff,7,pbEnc([[1,'v',7],[2,'v',7],[12,'m',[[1,'v',M.routes.length],[2,'v',M.max]]]])));
    else if(o.main===7&&o.op===1){const l=pbDec(o.msg[12][0]),a=l[3]?l[3][0]:0,b=l[4][0];
      send(chan,F(7,0xff,2,pbEnc([[1,'v',7],[2,'v',2],...M.routes.slice(a,b+1).map(r=>[5,'m',[[1,'v',r.id],[2,'v',r.type],[3,'s',r.name],[4,'v',12345],[7,'v',2]]])])),20)}
    else if(o.main===7&&o.op===3){M.routes=M.routes.filter(r=>r.id!==pbDec(o.msg[5][0])[1][0]);const r=new Uint8Array(20).fill(0xff);r[0]=2;r[1]=7;r[4]=3;r[7]=0;send(chan,r)}};
  /* une los trozos de cada canal en tramas completas (comando: 20 + largo; archivo: 24 + protobuf + tamaño del archivo) */
  const feed=(chan,b)=>{let a=M.buf[chan];a=a?Uint8Array.from([...a,...b]):b.slice();
    for(;;){if(a.length<20)break;let need;if(a[3]===0xaa){if(a.length<24)break;const pl=new DataView(a.buffer,a.byteOffset+20,4).getUint32(0);if(a.length<24+pl)break;need=24+pl+pbDec(a.subarray(24,24+pl))[4][0]}
      else need=20+((a[7]<<8)|a[8]);if(a.length<need)break;reply(chan,a.slice(0,need));a=a.slice(need)}M.buf[chan]=a.length?a:null};
  M.t={kind:'BLE simulado',init:async()=>{},pick:async()=>({id:'MOCK-1',name:M.name}),
    connect:async(id,onLost)=>{if(M.rejectConnect>0){M.rejectConnect--;throw new Error('rechazo simulado')}M.lost=onLost;M.ids.push(id);M.buf={}},
    services:async()=>Object.values(G).map(g=>g.svc).concat(['0000180f-0000-1000-8000-00805f9b34fb']),mtu:async()=>247,
    notify:async(id,svc,ch,cb)=>{M.cb[chanOf(svc)]=cb},
    write:async(id,svc,ch,b)=>{M.writes++;M.w.push({chan:chanOf(svc),n:b.length});if(M.cutAfter&&M.writes===M.cutAfter){setTimeout(()=>M.lost(),0);throw new Error('desconectado')}await new Promise(r=>setTimeout(r,1));feed(chanOf(svc),Uint8Array.from(b))},
    read:async(id,svc,ch)=>ch.endsWith('2a19-0000-1000-8000-00805f9b34fb')?Uint8Array.of(77):new TextEncoder().encode('V1.23\0'),
    bonded:async()=>true,bond:async()=>{},close:async()=>{}};
  __t.dvT=M.t});
const connect=p=>E(p,async()=>{await __t.dvConnect();for(let i=0;i<60&&!(__t.DV.dev&&__t.DV.dev.sn);i++)await new Promise(r=>setTimeout(r,50));return {st:__t.dvS.st,dev:__t.DV.dev,mtu:__t.dvS.mtu}});
/* ruta guardada realista: 30 km con una subida de 3 km al 6 % */
const route=p=>E(p,async()=>{const S=[];for(let d=0;d<=30000;d+=50){const e=d<12000?600:d<15000?600+(d-12000)*.06:780-(d-15000)*.012;S.push({d,e:Math.max(600,e),lat:-33.45+d/111320,lng:-70.66+Math.sin(d/4000)*.01})}
  await __t.storeNow([{id:'R30',name:'Vuelta al cerro',date:'2026-12-27',time:'07:30',done:false,sport:'ruta',track:S.filter((x,i)=>i%4===0).map(x=>[x.lat,x.lng,x.e]),samples:S,wps:[],seg:[],km:30,up:180}])});
module.exports=[
 {name:'BSC200: tramas idénticas a paquetes reales publicados (Gadgetbridge) y CRC-8',run:async(p,t)=>{
   const r=await E(p,()=>{const hx=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
     const pb=__t.pbEnc([[1,'v',21],[2,'v',3],[3,'v',2],[4,'v',2887],[5,'v',0x112b66],[6,'s','test akadem'],[7,'s','cnx']]),ff=__t.bscFileFrame(21,0xff,3,pb,new Uint8Array(0));
     return {cmd:hx(__t.bscFrame(12,0x14,2,__t.pbEnc([[1,'v',12],[2,'v',20],[3,'v',2]]))),fileHead:hx(ff.subarray(0,28)),fileTail:hx(ff.subarray(29)),
       crc:__t.bscCrc8(Uint8Array.of(8,12,16,20,24,2)),rt:__t.BSC_G.rt,cmdU:__t.BSC_G.cmd.tx,dec:(()=>{const d=__t.pbDec(pb);return [d[1][0],d[4][0],new TextDecoder().decode(d[6][0])]})(),
       is:['BSC200','iGPSPORT BSC200 12AB','BSC200S','BSC300'].map(__t.bscIs200)}});
   /* 010C14FF02FFFF00064A01FFFFFFFFFFFFFFFFF0 080C10141802 (comentario de craftData en Gadgetbridge) */
   t.eq(r.cmd,'010c14ff02ffff00064a01fffffffffffffffff0080c10141802',0,'trama de comando');t.eq(r.crc,0x4a,0,'CRC-8 del protobuf');
   /* 0115ffaa03ffff00000001ffffffffffffffff57 0000001f 08151003180220c716 … 320b"test akadem" 3a03"cnx" */
   t.eq(r.fileHead,'0115ffaa03ffff00000001ffffffffffffffff570000001f08151003','cabecera de envío de archivo');t.eq(r.fileTail,'0220c71628e6d644320b7465737420616b6164656d3a03636e78','protobuf del archivo');
   t.eq(r.rt,{svc:'6e400001-b5a3-f393-e0a9-e50e24dcca6e',tx:'6e400002-b5a3-f393-e0a9-e50e24dcca6e',rx:'6e400003-b5a3-f393-e0a9-e50e24dcca6e'},0,'canal de rutas');
   t.eq(r.cmdU,'6e400002-b5a3-f393-e0a9-e50e24dcca9e',0,'TX de comandos');t.eq(r.dec,[21,2887,'test akadem'],0,'protobuf ida y vuelta');t.eq(r.is,[true,true,false,false],0,'solo el perfil BSC200')}},
 {name:'BSC200: une una respuesta que llega en varios paquetes',run:async(p,t)=>{
   const r=await E(p,()=>{const f=__t.bscFrame(7,0xff,2,__t.pbEnc([[1,'v',7],[2,'v',2],[5,'m',[[1,'v',5],[2,'v',3],[3,'s','Ruta larga con nombre']]]])),A=__t.bscAsm(),out=[];
     for(let i=0;i<f.length;i+=20)out.push(...A(f.slice(i,i+20)));const o=__t.bscParse(out[0]);return {n:out.length,len:out[0].length,full:f.length,crc:o.crcOk,list:__t.BSC_R.rtList(o.msg)}});
   t.eq(r.n,1,0,'una trama');t.eq(r.len,r.full,0,'completa');t.ok(r.crc,'CRC del protobuf correcto');t.eq(r.list[0].name,'Ruta larga con nombre',0,'nombre');t.eq(r.list[0].ext,'fit',0,'tipo')}},
 {name:'BSC200: conecta, lee batería y serie, guarda el estado y NO toca los sensores',run:async(p,t)=>{await mock(p);
   const before=await E(p,()=>({sens:Object.keys(__t.sens.dev),bt:JSON.stringify(__t.BT)}));
   const r=await connect(p);t.eq(r.st,'conectado',0,'estado');t.eq(r.mtu,247,0,'MTU');t.eq(r.dev.bat,87,0,'batería por el protocolo (la estándar decía 77)');
   t.eq(r.dev.sn,'SN-TEST-001',0,'serie');t.eq(r.dev.fw,'V1.23',0,'firmware');
   const s=await E(p,()=>({ls:JSON.parse(localStorage.getItem('salidas-bici-dispositivos')),sens:Object.keys(__t.sens.dev),bt:JSON.stringify(__t.BT),ss:document.querySelector('#ssDev').textContent,chans:[...new Set(__M.frames.map(f=>f.chan))]}));
   t.eq(s.ls.dev.name,'BSC200 4F2A',0,'guardado en el teléfono');t.ok(s.ls.log.some(l=>/Conectado/.test(l.msg)),'registro');
   t.eq(s.sens,before.sens,0,'sensores sin cambios');t.eq(s.bt,before.bt,0,'UUID de sensores sin cambios');t.eq(s.ss,'BSC200 conectado',0,'resumen en Ajustes');
   t.eq(s.chans,['cmd'],0,'los comandos van solo por el canal 1')}},
 {name:'BSC200: rechaza otro modelo y avisa si no responde',run:async(p,t)=>{await mock(p);
   const r=await E(p,async()=>{__M.name='BSC300 99';await __t.dvConnect();const a={st:__t.dvS.st,msg:__t.dvS.msg,ids:__M.ids.length};
     __M.name='BSC200 1';await __t.dvConnect();__M.silent=true;let e='';try{await __t.dvRouteList()}catch(x){e=x.message}return {a,e,err:__t.DV.lastErr.msg}});
   t.eq(r.a.st,'error',0,'estado de error');t.ok(/no es un BSC200/.test(r.a.msg),r.a.msg);t.eq(r.a.ids,0,0,'ni siquiera se conecta');t.ok(/no respondió/.test(r.e),'tiempo límite: '+r.e)}},
 {name:'BSC200: lista de rutas en páginas, activar y borrar',run:async(p,t)=>{await mock(p);await connect(p);
   const r=await E(p,async()=>{const L=await __t.dvRouteList();const req=__M.frames.filter(f=>f.chan==='rt').length;await __t.dvRouteUse(L[1]);const use=__t.bscParse(__M.frames[__M.frames.length-1].f);
     await __t.dvRouteDel(L[0]);return {names:L.map(x=>x.name),ext:L.map(x=>x.ext),req,use:[use.main,use.op,__t.BSC_R.rtList(use.msg)[0].id],after:__t.dvS.routes.map(x=>x.name)}});
   t.eq(r.names,['Vuelta corta','Cerro','Costa'],0,'3 rutas');t.eq(r.ext,['gpx','fit','fit'],0,'tipos');t.eq(r.req,3,0,'cantidad + 2 páginas de a 2');
   t.eq(r.use,[7,5,12],0,'activar = ROUTE_PLAN FILE_USE con el id');t.eq(r.after,['Cerro','Costa'],0,'borrada y lista actualizada')}},
 {name:'BSC200: envía la ruta de Planificar como curso FIT completo y verificado',run:async(p,t)=>{await mock(p);await route(p);await connect(p);
   const r=await E(p,async()=>{__t.openRide('R30');await new Promise(r=>setTimeout(r,800));const f=__t.editorFit();const x=await __t.dvUpload(f.name,'fit',f.bytes,{k:'route',id:'R30'});
     const F=__M.files[0],d=F.data,crcOk=__t.fitCrc(d.subarray(0,d.length-2),0)===(d[d.length-2]|d[d.length-1]<<8);
     const rtW=__M.w.filter(w=>w.chan==='rt');return {x,name:F.name,ext:F.ext,size:F.pb[4][0],len:d.length,same:d.length===f.bytes.length&&d.every((v,i)=>v===f.bytes[i]),
       fit:new TextDecoder().decode(d.subarray(8,12)),crcOk,maxW:Math.max(...rtW.map(w=>w.n)),xf:__t.DV.xf[0].st,st:__t.dvS.st}});
   t.eq(r.x.st,'ok',0,'confirmada');t.ok(/aparece en su lista/.test(r.x.msg),r.x.msg);t.eq(r.name,'Vuelta al cerro',0,'nombre sin extensión');t.eq(r.ext,'fit',0,'extensión');
   t.eq(r.size,r.len,0,'tamaño declarado = bytes enviados');t.ok(r.same,'el archivo llega idéntico');t.eq(r.fit,'.FIT',0,'cabecera FIT');t.ok(r.crcOk,'CRC del FIT correcto');
   t.eq(r.maxW,244,0,'trozos de MTU − 3');t.eq(r.st,'ok',0,'estado «Transferencia completada»')}},
 {name:'BSC200: si se corta a mitad del envío queda fallido, reconecta y se puede reintentar',run:async(p,t)=>{await mock(p);await route(p);await connect(p);
   const r=await E(p,async()=>{__t.openRide('R30');await new Promise(r=>setTimeout(r,800));const f=__t.editorFit();__M.cutAfter=__M.writes+5;let e='';
     try{await __t.dvUpload(f.name,'fit',f.bytes,{k:'route',id:'R30'})}catch(x){e=x.message}const x0={...__t.DV.xf[0]};
     for(let i=0;i<80&&__t.dvS.st!=='conectado';i++)await new Promise(r=>setTimeout(r,100));const st=__t.dvS.st,reconn=__M.ids.length;__M.cutAfter=0;
     const x=await __t.dvUpload(f.name,'fit',f.bytes,{k:'route',id:'R30'});return {e,x0,st,reconn,x:x.st,files:__M.files.length}});
   t.ok(r.e,'el envío falla: '+r.e);t.eq(r.x0.st,'error',0,'queda como fallido');t.eq(r.st,'conectado',0,'se reconectó solo');t.eq(r.reconn,2,0,'una reconexión');
   t.eq(r.x,'ok',0,'el reintento se completa');t.eq(r.files,1,0,'el BSC200 recibió un solo archivo completo')}},
 {name:'BSC200: la cola no mezcla otra operación en medio de un envío',run:async(p,t)=>{await mock(p);await route(p);await connect(p);
   const r=await E(p,async()=>{__t.openRide('R30');await new Promise(r=>setTimeout(r,800));const f=__t.editorFit();const n0=__M.frames.length;
     const up=__t.dvUpload(f.name,'fit',f.bytes,null);await new Promise(r=>setTimeout(r,20));const bat=__t.dvAsk('cmd',__t.BSC_M.bat(),11,6);await Promise.all([up,bat]);
     const fr=__M.frames.slice(n0).map(x=>x.chan+':'+x.f[3]);return {fr,files:__M.files.length}});
   t.eq(r.files,1,0,'archivo íntegro');t.ok(r.fr.includes('rt:170')&&r.fr.includes('cmd:255'),'ambas operaciones se hicieron: '+r.fr.join(' '))}},
 {name:'Modo brevet: «Enviar al BSC200» manda la ruta con controles y horas del plan',run:async(p,t)=>{await mock(p);await route(p);await connect(p);
   const r=await E(p,async()=>{__t.prof.kg=70;const B=__t.brNew({km:30,kind:'larga',name:'Fondo 30',routeId:'R30'});B.date='2026-12-27';B.time='07:30';
     B.ctl=[{id:'c1',km:15,name:'Cima',stop:10,type:'control'},{id:'c2',km:30,name:'Llegada',stop:0,type:'control'}];B.rest=[{id:'r1',km:20,min:15,name:'Café',sleep:false}];
     __t.BR.list.push(B);__t.brSave();__t.brCur=B.id;await __t.brBscSend(B);const F=__M.files[0],d=F.data,txt=new TextDecoder('latin1').decode(d);
     const p0=__t.brPlan(B,'real'),FT=ms=>Math.round(ms/1000)-631065600,dv=new DataView(d.buffer,d.byteOffset);
     return {name:F.name,c1:txt.includes('C1 Cima'),lleg:txt.includes('Llegada'),rest:txt.includes('Descanso 15m'),t0:dv.getUint32(14+18+1+1+2+2,true)/* cabecera FIT + definición file_id + tipo, fabricante, producto → time_created */,t0p:FT(p0.t0.getTime()),
       crc:__t.fitCrc(d.subarray(0,d.length-2),0)===(d[d.length-2]|d[d.length-1]<<8),xf:__t.DV.xf[0].src}});
   t.eq(r.name,'Fondo 30',0,'nombre del brevet');t.ok(r.c1&&r.lleg,'controles como puntos del recorrido');t.ok(r.rest,'descanso como punto');
   t.eq(r.t0,r.t0p,0,'la hora del curso es la de salida del plan');t.ok(r.crc,'CRC del FIT correcto');t.eq(r.xf,{k:'brevet',id:r.xf.id},0,'queda para reintentar desde el brevet')}}];
/* lo usa también la prueba de pantalla tests/e2e/bsc200.js */
module.exports.mock=mock;module.exports.route=route;
