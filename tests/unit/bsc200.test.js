/* Pruebas unitarias · Device Bridge iGPSPORT BSC200 (js/devices/*). Ver docs/BSC200.md
   · Las tramas se comparan con paquetes REALES publicados en el código de Gadgetbridge (byte a byte).
   · La conexión, las rutas y los envíos usan un BSC200 SIMULADO que responde según el protocolo documentado: prueban la lógica de la app,
     no reemplazan la prueba con el dispositivo físico. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
const {makeFit,EPOCH}=require('../lib/fit-make.js');
/* BSC200 simulado: une los trozos por canal, responde batería, serie, lista de rutas (en trozos de 20 bytes) y confirma rutas nuevas */
const mock=p=>E(p,()=>{const M=window.__M={w:[],frames:[],files:[],routes:[{id:11,type:2,name:'Vuelta corta'},{id:12,type:3,name:'Cerro'},{id:13,type:3,name:'Costa'}],max:2,cutAfter:0,writes:0,ids:[],lost:null,cb:{},buf:{},name:'BSC200 4F2A',rejectConnect:0,silent:false,acts:[],gets:[],dlCut:0};
  __t.DV.cfg.auto=false;/* la sincronización al conectar se prueba aparte */__t.DV.cfg.release=false;/* soltar al terminar también */
  const G=__t.BSC_G,chanOf=svc=>Object.keys(G).find(k=>G[k].svc===svc),pbEnc=__t.pbEnc,F=__t.bscFrame,pbDec=__t.pbDec;
  const send=(chan,f,n)=>{const cb=M.cb[chan];if(!cb)return;n=n||f.length;for(let i=0;i<f.length;i+=n){const part=f.slice(i,i+n);setTimeout(()=>cb(part),2)}};
  const reply=(chan,f)=>{M.frames.push({chan,f});if(M.silent)return;const o=__t.bscParse(f);
    if(f[3]===0xaa){const pl=new DataView(f.buffer,f.byteOffset+20,4).getUint32(0),pb=pbDec(f.subarray(24,24+pl)),data=f.slice(24+pl);
      M.files.push({pb,data,name:new TextDecoder().decode(pb[6][0]),ext:new TextDecoder().decode(pb[7][0])});M.routes.push({id:pb[5][0],type:{gpx:2,fit:3,tcx:4}[new TextDecoder().decode(pb[7][0])]||3,name:new TextDecoder().decode(pb[6][0])});
      const r=new Uint8Array(20).fill(0xff);r[0]=2;r[1]=21;r[4]=3;r[7]=0;send(chan,r);return}
    if(o.main===11&&o.op===6)send(chan,F(11,0xff,6,pbEnc([[1,'v',11],[2,'v',6],[6,'m',[[1,'v',4010],[2,'v',87]]]])));
    else if(o.main===11&&o.op===1)send(chan,F(11,0xff,1,pbEnc([[1,'v',11],[2,'v',1],[3,'m',[[1,'s','SN-TEST-001']]]])));
    else if(o.main===7&&o.op===7)send(chan,F(7,0xff,7,pbEnc([[1,'v',7],[2,'v',7],[12,'m',[[1,'v',M.routes.length],[2,'v',M.max]]]])));
    else if(o.main===7&&o.op===1){const l=pbDec(o.msg[12][0]),a=l[3]?l[3][0]:0,b=l[4][0];
      send(chan,F(7,0xff,2,pbEnc([[1,'v',7],[2,'v',2],...M.routes.slice(a,b+1).map(r=>[5,'m',[[1,'v',r.id],[2,'v',r.type],[3,'s',r.name],[4,'v',12345],[7,'v',2]]])])),20)}
    /* actividades (canal 3, [3]=55): lista en trozos de 20 bytes; archivo = cabecera 55/op 4 + largo + file_download + FIT, en trozos de 244 */
    else if(o.main===6&&f[3]===0x55){const pb=pbDec(f.subarray(20,20+((f[7]<<8)|f[8])));
      if(o.op===1)send(chan,F(6,0xff,2,pbEnc([[1,'v',6],[2,'v',2],...M.acts.map(a=>[3,'m',[[1,'v',a.ts],[2,'v',a.data.length]]])])),20);
      else if(o.op===3){const ts=pbDec(pb[3][0])[1][0],a=M.acts.find(x=>x.ts===ts);M.gets.push(ts);
        const info=pbEnc([[1,'v',a.data.length],[2,'v',3],[3,'v',ts],[4,'s',ts+'.fit']]),h=__t.bscHead(6,0xff,0x55,4);h[19]=__t.bscCrc8(h.subarray(0,19));
        const all=new Uint8Array(24+info.length+a.data.length);all.set(h);new DataView(all.buffer).setUint32(20,info.length);all.set(info,24);all.set(a.data,24+info.length);
        if(M.dlCut){M.dlCut=0;send(chan,all.slice(0,all.length>>1),244);setTimeout(()=>M.lost(),60);return}send(chan,all,244)}}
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
/* actividades FIT de prueba (generadas, sin datos reales): {s: inicio Unix, d: bytes} */
const fits=()=>[{s:1796000000,n:600,hr:140},{s:1796100000,n:900,hr:150},{s:1796200000,n:300,hr:130}].map(o=>({s:o.s,d:Array.from(makeFit({start:o.s,n:o.n,hr:o.hr}))}));
const putActs=(p,F)=>E(p,F=>{__M.acts=F.map(x=>({ts:x.s-631065600,data:Uint8Array.from(x.d)}))},F);
module.exports.push(
 {name:'BSC200: descarga solo las actividades nuevas, completas, al historial y con el FIT original',run:async(p,t)=>{await mock(p);const F=fits();await putActs(p,F);
   const r=await E(p,async F=>{/* la 3.ª ya estaba (importada antes desde iGPSPORT): no se descarga */
     await __t.importActs([new File([Uint8Array.from(F[2].d)],'ig.fit')],{auto:true,meta:()=>({igps:'999',via:'igpsport'})});
     await __t.dvConnect();const R1=await __t.dvSync(true),gets1=__M.gets.slice(),list=__t.dvS.acts.map(a=>a.ts);
     const B=__t.load().filter(r=>r.act&&r.act.via==='bsc200').sort((a,b)=>a.act.start-b.act.start),raw=await __t.impRawGet(B[0].id);
     const R2=await __t.dvSync(true);
     return {n1:R1.nuevas.length,gets1,gets2:__M.gets.length,n2:R2.nuevas.length,list,bsc:B.map(r=>r.act.bsc),start:B.map(r=>r.act.start),dist:B.map(r=>r.act.dist),
       raw:raw?Array.from(raw).every((v,i)=>v===F[0].d[i])&&raw.length===F[0].d.length:false,total:__t.load().filter(r=>r.act).length,
       st:__t.dvS.st,msg:__t.dvS.msg,acts:__t.DV.acts,xf:__t.DV.xf.slice(0,2).map(x=>[x.kind,x.st]),ls:!!JSON.parse(localStorage.getItem('salidas-bici-dispositivos')).acts,last:__t.DV.lastSync>0}},F);
   const ts=F.map(x=>x.s-EPOCH);
   t.eq(r.list,[ts[2],ts[1],ts[0]],0,'lista del BSC200, más reciente primero');t.eq(r.gets1,[ts[0],ts[1]],0,'descarga solo las 2 que faltan, de la más antigua a la más nueva');
   t.eq(r.n1,2,0,'2 salidas nuevas');t.eq(r.bsc,[String(ts[0]),String(ts[1])],0,'cada salida recuerda su actividad del BSC200');
   t.eq(r.start,[F[0].s*1000,F[1].s*1000],0,'hora de inicio del FIT');t.eq(r.dist,[3594,5394],0,'distancia del FIT (599 × 6 m y 899 × 6 m)');
   t.ok(r.raw,'FIT original guardado byte a byte');t.eq(r.total,3,0,'sin duplicar la que ya estaba');t.eq(r.acts[ts[2]].st,'dup',0,'la de iGPSPORT se reconoce por la hora');
   t.eq(r.gets2,2,0,'la 2.ª sincronización no vuelve a descargar');t.eq(r.n2,0,0,'ni importa nada');t.ok(/Sin actividades nuevas/.test(r.msg),r.msg);
   t.eq(r.xf,[['actividad','ok'],['actividad','ok']],0,'historial de transferencias');t.ok(r.ls&&r.last,'estado guardado en el teléfono')}},
 {name:'BSC200: si la descarga se corta no importa nada a medias y se retoma al reconectar (sincronización al conectar)',run:async(p,t)=>{await mock(p);const F=fits();await putActs(p,[F[0]]);
   const r=await E(p,async()=>{__t.DV.cfg.reconnect=false;await __t.dvConnect();__M.dlCut=1;const R=await __t.dvSync(true);const ts=__M.acts[0].ts;
     const a={err:R.errores.length,st:__t.DV.acts[ts].st,msg:__t.DV.acts[ts].msg,rides:__t.load().filter(r=>r.act).length,conn:__t.dvS.id,xf:__t.DV.xf[0].st};
     __t.DV.cfg.auto=true;await __t.dvConnect();const t0=Date.now();for(let i=0;i<300&&!(__t.DV.acts[ts].st==='ok'&&!__t.dvS.busy);i++)await new Promise(r=>setTimeout(r,50));
     return {a,b:{st:__t.DV.acts[ts].st,msg:__t.DV.acts[ts].msg,ms:Date.now()-t0,rides:__t.load().filter(r=>r.act).length,gets:__M.gets.length}}});
   t.eq(r.a.rides,0,0,'nada importado a medias');t.eq(r.a.st,'err',0,'queda pendiente');t.ok(/conexión/.test(r.a.msg),r.a.msg);t.eq(r.a.conn,null,0,'desconectado');t.eq(r.a.xf,'error',0,'historial: falló');
   t.eq(r.b.st,'ok',0,'al reconectar se sincroniza sola ('+r.b.ms+' ms'+(r.b.msg?', '+r.b.msg:'')+')');t.eq(r.b.rides,1,0,'una salida');t.eq(r.b.gets,2,0,'segundo intento')}},
 {name:'BSC200: tramas de actividades (lista y pedido) y armado de la descarga',run:async(p,t)=>{
   const r=await E(p,()=>{const hx=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join(''),L=__t.BSC_M.cyList(),G=__t.BSC_M.cyGet(1092299406);
     const D=__t.bscDl(),info=__t.pbEnc([[1,'v',5],[2,'v',3]]),h=__t.bscHead(6,0xff,0x55,4),all=new Uint8Array(24+info.length+5);all.set(h);new DataView(all.buffer).setUint32(20,info.length);all.set(info,24);all.set([1,2,3,4,5],24+info.length);
     const st=D.start(all.subarray(0,20)),a=D.push(all.subarray(0,10)),b=D.push(all.subarray(10));
     return {L:hx(L),G:hx(G.subarray(0,5)),Gpb:__t.pbDec(G.subarray(20)),Gts:__t.pbDec(__t.pbDec(G.subarray(20))[3][0])[1][0],st,a:a.done,b:[b.done,b.prog,b.info.size],data:Array.from(D.data()),ms:__t.bscTsMs(1092299406)}});
   t.eq(r.L.slice(0,10),'0106ff5501',0,'lista: servicio 6, [3]=55, op. 1');t.eq(r.L.slice(14,18),'0004',0,'largo del protobuf');t.eq(r.L.slice(40),'08061001',0,'cycling_data_msg{6, LIST_GET}');
   t.eq(r.G,'0106ff5503',0,'pedido: op. 3 (FILE_GET)');t.eq(r.Gts,1092299406,0,'hora de la actividad');t.ok(r.st,'reconoce la 1.ª notificación');t.eq(r.a,false,0,'espera el resto');
   t.eq(r.b,[true,1,5],0,'completa');t.eq(r.data,[1,2,3,4,5],0,'solo los bytes del archivo');t.eq(r.ms,Date.UTC(2024,7,11,8,30,6),0,'hora FIT → fecha')}});
module.exports.push(
 {name:'BSC200 etapa 3: revisa la ruta antes de enviar (puntos, coordenadas, distancia, archivo) y no envía una mala',run:async(p,t)=>{await mock(p);await route(p);await connect(p);
   const r=await E(p,async()=>{__t.openRide('R30');await new Promise(r=>setTimeout(r,800));
     const out={};for(const k of ['fit','gpx','tcx']){const f=__t.editorRoute(k),c=__t.dvCheck(f);out[k]={ok:c.ok,errs:c.errs,pts:c.info.pts,km:Math.round(c.info.km*10)/10,ext:f.ext}}
     const f=__t.editorRoute('fit'),bad=(o)=>__t.dvCheck({...f,...o}).errs;
     const crc=f.bytes.slice();crc[40]^=0xff;const gx=__t.editorRoute('gpx');
     out.bad={one:bad({pts:[f.pts[0]]}),coord:bad({pts:f.pts.map((p,i)=>i===5?[95,10,0]:p)}),zero:bad({pts:f.pts.map((p,i)=>i===7?[0,0,0]:p)}),jump:bad({pts:f.pts.map((p,i)=>i===9?[p[0]+.2,p[1],p[2]]:p)}),
       dist:bad({dist:f.dist*1.2}),crc:bad({bytes:crc}),gpx:(()=>{const tx=gx.text.replace('</trkseg>','');return __t.dvCheck({...gx,text:tx,bytes:new TextEncoder().encode(tx)}).errs})(),empty:bad({bytes:new Uint8Array(0)})};
     const n0=__M.files.length,w0=__M.w.length;let e='';try{await __t.dvUpload(f.name,'fit',f.bytes,null,__t.dvCheck({...f,pts:[f.pts[0]]}))}catch(x){e=x.message}
     out.sent={files:__M.files.length-n0,writes:__M.w.length-w0,e,xf:[__t.DV.xf[0].st,__t.DV.xf[0].msg]};return out});
   for(const k of ['fit','gpx','tcx']){t.ok(r[k].ok,k+' válida: '+r[k].errs.join('; '));t.eq(r[k].ext,k,0,'extensión '+k);t.ok(Math.abs(r[k].km-30)<.5,k+': 30 km ('+r[k].km+')')}
   t.eq(r.gpx.pts>r.fit.pts||r.gpx.pts===r.fit.pts,true,0,'GPX con todos los puntos');
   const B=r.bad;t.ok(/menos de 2 puntos/.test(B.one),'una sola posición');t.ok(/coordenadas no válidas/.test(B.coord),'latitud 95');t.ok(/coordenadas no válidas/.test(B.zero),'punto 0,0');
   t.ok(/saltos de más de 5 km/.test(B.jump),'salto de 22 km');t.ok(/no coincide/.test(B.dist),'distancia distinta');t.ok(/no pasa su verificación/.test(B.crc),'FIT con un byte cambiado');
   t.ok(/mal formado|puntos de/.test(B.gpx),'GPX roto: '+B.gpx);t.ok(/vacío/.test(B.empty),'archivo vacío');
   t.eq(r.sent.files,0,0,'una ruta mala no llega al BSC200');t.eq(r.sent.writes,0,0,'ni se escribe nada');t.ok(/No se envió/.test(r.sent.e),r.sent.e);t.eq(r.sent.xf[0],'error',0,'queda en el historial')}},
 {name:'BSC200 etapa 3: envía la ruta en GPX y en TCX y comprueba que aparece en su lista',run:async(p,t)=>{await mock(p);await route(p);await connect(p);
   const r=await E(p,async()=>{const o=[];for(const k of ['gpx','tcx']){__t.DV.cfg.fmt=k;await __t.dvSendRoute('R30');const F=__M.files[__M.files.length-1],x=__t.DV.xf[0],txt=new TextDecoder().decode(F.data);
       const doc=new DOMParser().parseFromString(txt,'application/xml');o.push({ext:F.ext,st:x.st,msg:x.msg,pts:doc.getElementsByTagName(k==='gpx'?'trkpt':'Trackpoint').length,ok:!doc.getElementsByTagName('parsererror').length,same:F.data.length===x.size})}
     return o});
   for(const x of r){t.eq(x.st,'ok',0,x.ext+' confirmado');t.ok(x.ok&&x.pts>100,x.ext+' bien formado ('+x.pts+' puntos)');t.ok(x.same,x.ext+' llega completo');t.ok(/\d+ puntos · 30,\d km/.test(x.msg)&&/aparece en su lista/.test(x.msg),x.msg)}
   t.eq(r.map(x=>x.ext),['gpx','tcx'],0,'extensión que recibe el BSC200')}});
/* BSC200 por cable USB (etapa 4) SIMULADO: el complemento BiciUsb con una carpeta en memoria (iGPSPORT/Activities y Courses).
   Prueba la lógica de la app; el complemento nativo se compila aparte (workflow «Comprobar APK») y falta la prueba física. */
const usbMock=(p,F,tree)=>E(p,({F,tree})=>{const fs=tree==='otra'?{DCIM:{},Music:{}}:{iGPSPORT:{Activities:{},Courses:{}}};
  if(tree!=='otra')F.forEach((x,i)=>fs.iGPSPORT.Activities[`act${i}.fit`]=Uint8Array.from(x.d));
  const U=window.__U={fs,cut:null,ev:null,writes:0,reads:0},isF=v=>v instanceof Uint8Array;
  const at=(path,mk)=>{let n=fs;for(const s of String(path||'').split('/').filter(Boolean)){const k=Object.keys(n).find(x=>x.toLowerCase()===s.toLowerCase()&&!isF(n[x]));if(!k){if(!mk)return null;n[s]={};n=n[s]}else n=n[k]}return n};
  __t.dvU={addListener:async(e,cb)=>{U.ev=cb;return {remove(){}}},devices:async()=>({devices:[]}),pickFolder:async()=>({uri:'content://simulado/tree',name:'BSC200'}),
    list:async({path})=>{const n=at(path);if(!n)return {found:false,files:[]};return {found:true,files:Object.entries(n).map(([k,v])=>({uri:(path?path+'/':'')+k,name:k,dir:!isF(v),size:isF(v)?v.length:0,mtime:0}))}},
    read:async({uri})=>{U.reads++;if(U.cut==='read'){U.cut=null;throw new Error('No se pudo leer el archivo: USB desconectado')}const q=uri.split('/'),nm=q.pop(),n=at(q.join('/'));return {data:__t.dvB64(n[nm]),size:n[nm].length}},
    write:async({path,name,data})=>{U.writes++;if(U.cut==='write'){U.cut=null;throw new Error('No se pudo escribir en el ciclocomputador: USB desconectado')}const n=at(path,true);n[name]=__t.dvUnB64(data);return {name,size:n[name].length,uri:path+'/'+name}}};
  __t.dvUsbS.ready=false},{F,tree});
module.exports.push(
 {name:'BSC200 por USB: elige la carpeta, importa solo las actividades nuevas, sin duplicar y con el FIT original; avisa el cable',run:async(p,t)=>{const F=fits();await usbMock(p,F.slice(0,2));
   const r=await E(p,async F=>{/* el aviso del cable llega antes de que termine la lectura inicial de dispositivos: no se pierde */const ini=__t.dvUsbInit();__U.ev({attached:true,vendorId:1234,productId:1,classes:[8]});await ini;const dev=__t.dvUsbKind(__t.dvUsbS.dev);
     const pick=await __t.dvUsbPick(),R1=await __t.dvUsbImport(),reads1=__U.reads,B=__t.load().filter(r=>r.act&&r.act.via==='bsc200-usb').sort((a,b)=>a.act.start-b.act.start);
     const raw=await __t.impRawGet(B[0].id),R2=await __t.dvUsbImport();__U.ev({attached:false});
     return {dev,pick,n1:R1.nuevas.length,reads1,reads2:__U.reads,n2:R2.nuevas.length,start:B.map(r=>r.act.start),raw:!!raw&&raw.length===F[0].d.length&&Array.from(raw).every((v,i)=>v===F[0].d[i]),
       saved:JSON.parse(localStorage.getItem('salidas-bici-dispositivos')).usb,devAfter:__t.dvUsbS.dev,log:__t.DV.log.slice(0,6).map(l=>l.msg).join(' | '),msg:__t.dvS.msg}},F);
   t.eq(r.dev,'almacenamiento USB',0,'reconoce el cable como almacenamiento');t.eq([r.pick.act,r.pick.crs],['iGPSPORT/Activities','iGPSPORT/Courses'],0,'encuentra las carpetas');
   t.eq(r.n1,2,0,'2 salidas importadas');t.eq(r.start,[F[0].s*1000,F[1].s*1000],0,'horas del FIT');t.ok(r.raw,'FIT original guardado byte a byte');
   t.eq(r.reads2,r.reads1,0,'la 2.ª vez no vuelve a leer');t.eq(r.n2,0,0,'ni duplica');t.ok(/Sin actividades nuevas/.test(r.msg),r.msg);
   t.eq(r.saved.uri,'content://simulado/tree',0,'la carpeta queda guardada');t.eq(r.devAfter,null,0,'al desconectar el cable lo registra');t.ok(/Cable USB desconectado/.test(r.log),'registro')}},
 {name:'BSC200 por USB: copia la ruta a Courses y la verifica; si se desconecta el cable no deja nada a medias y se puede reintentar',run:async(p,t)=>{await usbMock(p,[]);await route(p);
   const r=await E(p,async()=>{await __t.dvUsbPick();__t.openRide('R30');await new Promise(r=>setTimeout(r,800));const f=__t.editorRoute('gpx');__U.cut='write';let e='';
     try{await __t.dvUsbSend(f,{k:'route',id:'R30'})}catch(x){e=x.message}const a={e,xf:[__t.DV.xf[0].st,__t.DV.xf[0].via,__t.DV.xf[0].src],files:Object.keys(__U.fs.iGPSPORT.Courses)};
     const x=await __t.dvUsbSend(f,{k:'route',id:'R30'}),w=__U.fs.iGPSPORT.Courses['Vuelta al cerro.gpx'];
     /* una ruta mala no se copia */let e2='';try{await __t.dvUsbSend({...f,pts:[f.pts[0]]},null)}catch(y){e2=y.message}
     return {a,x:[x.st,x.msg],same:!!w&&w.length===f.bytes.length&&w.every((v,i)=>v===f.bytes[i]),files:Object.keys(__U.fs.iGPSPORT.Courses),e2,writes:__U.writes}});
   t.ok(/desconectado/.test(r.a.e),'el corte se informa: '+r.a.e);t.eq(r.a.xf[0],'error',0,'queda fallido');t.eq(r.a.xf[1],'usb',0,'marcado como USB');t.eq(r.a.xf[2],{k:'route',id:'R30',via:'usb'},0,'para reintentar por USB');
   t.eq(r.a.files,[],0,'no queda un archivo a medias');t.eq(r.x[0],'ok',0,'el reintento funciona');t.ok(/verificada/.test(r.x[1])&&/iGPSPORT\/Courses/.test(r.x[1]),r.x[1]);
   t.ok(r.same,'el GPX queda idéntico en el BSC200');t.eq(r.files,['Vuelta al cerro.gpx'],0,'un solo archivo');t.ok(/No se envió/.test(r.e2),'ruta mala: '+r.e2);t.eq(r.writes,2,0,'la ruta mala no se escribió')}},
 {name:'BSC200 por USB: si se corta la lectura para sin importar a medias; si la carpeta no es del BSC200 lo dice',run:async(p,t)=>{const F=fits();await usbMock(p,F.slice(0,2));
   const r=await E(p,async()=>{await __t.dvUsbPick();__U.cut='read';const R=await __t.dvUsbImport();const a={err:R.errores.length,rides:__t.load().filter(r=>r.act).length,st:__t.dvS.st};
     const R2=await __t.dvUsbImport();return {a,n2:R2.nuevas.length}});
   t.eq(r.a.rides,0,0,'nada importado a medias');t.eq(r.a.err,1,0,'informa el error');t.eq(r.a.st,'error',0,'estado de error');t.eq(r.n2,2,0,'la próxima vez importa las 2');
   await usbMock(p,[],'otra');const o=await E(p,async()=>{const f=await __t.dvUsbPick();await __t.dvUsbImport();return {f,msg:__t.dvS.msg}});
   t.eq([o.f.act,o.f.crs],[null,null],0,'sin carpetas del BSC200');t.ok(/No se encontró la carpeta de actividades/.test(o.msg)&&/DCIM, Music/.test(o.msg),o.msg)}});
/* lo usa también la prueba de pantalla tests/e2e/bsc200.js */
module.exports.mock=mock;module.exports.route=route;module.exports.fits=fits;module.exports.putActs=putActs;module.exports.usbMock=usbMock;
/* pedido del usuario (2026-12-29): al conectar el BSC200 a BiciCleteam, iGPSPORT Ride perdía la conexión */
const rel=p=>E(p,()=>{__M.closed=0;__M.picks=0;const c=__M.t.close,k=__M.t.pick;__M.t.close=async id=>{__M.closed++;return c(id)};__M.t.pick=()=>{__M.picks++;return k()};__M.t.known=()=>true;__t.DV.cfg.release=true;__t.dvIdle=400});
const wait=(p,ms)=>p.waitForTimeout(ms);
module.exports.push(
 {name:'BSC200: se suelta solo al terminar, y la acción siguiente se conecta sin volver a elegirlo',run:async(p,t)=>{await mock(p);await rel(p);const F=fits();await putActs(p,F.slice(0,2));
   await E(p,()=>{__t.DV.cfg.auto=true;__t.dvOpenSheet()});await p.click('[data-dv=on]');
   await p.waitForFunction(()=>__M.closed===1,null,{timeout:15000});
   const a=await E(p,()=>({id:__t.dvS.id,st:__t.dvS.st,msg:__t.dvS.msg,n:__t.load().filter(r=>r.act).length}));
   t.eq(a.id,null,0,'suelto');t.eq(a.st,'idle',0,'sin error');t.eq(a.n,2,0,'antes de soltar terminó de sincronizar');t.ok(/libre para iGPSPORT/.test(a.msg),a.msg);
   await wait(p,2500);t.eq(await E(p,()=>__M.ids.length),1,0,'no lo vuelve a tomar solo');
   t.ok(await p.isEnabled('[data-dv=list]'),'los botones siguen disponibles');await p.click('[data-dv=list]');
   await p.waitForFunction(()=>__t.dvS.routes&&__t.dvS.routes.length===3,null,{timeout:8000});t.eq(await E(p,()=>__M.picks),1,0,'sin elegirlo otra vez');
   await p.waitForFunction(()=>__M.closed===2,null,{timeout:8000});t.eq(await E(p,()=>__M.ids.length),2,0,'se conectó para la acción y lo soltó')}},
 {name:'BSC200: no se suelta en medio de un envío, aunque se salga de la app; al quedar libre sí',run:async(p,t)=>{await mock(p);await route(p);await rel(p);
   const r=await E(p,async()=>{const hide=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))};
     __t.dvIdle=60;const w=__M.t.write;__M.t.write=async(...a)=>{await new Promise(r=>setTimeout(r,90));return w(...a)};
     await __t.dvConnect();const up=__t.dvSendRoute('R30');for(let i=0;i<200&&!__t.dvS.busy;i++)await new Promise(r=>setTimeout(r,50));hide(true);await up;const mid=__M.files.length,x=__t.DV.xf[0].st;
     hide(false);await __t.dvEnsure();__t.dvIdle=60000;__t.dvRelArm();for(let i=0;i<100&&!__t.dvFree();i++)await new Promise(r=>setTimeout(r,50));const c0=__M.closed;hide(true);await new Promise(r=>setTimeout(r,30));return {mid,x,d:__M.closed-c0,id:__t.dvS.id}});
   t.eq(r.mid,1,0,'la ruta llegó entera');t.eq(r.x,'ok',0,'envío completado');t.eq(r.d,1,0,'al salir de la app se suelta de inmediato');t.eq(r.id,null,0,'libre')}},
 {name:'BSC200: si otra app lo toma sin nada en curso, no se lo quita; con la opción apagada queda como antes',run:async(p,t)=>{await mock(p);await rel(p);
   const r=await E(p,async()=>{__t.dvIdle=60000;await __t.dvConnect();for(let i=0;i<100&&!(__t.DV.dev.sn&&__t.dvFree());i++)await new Promise(r=>setTimeout(r,50));__M.lost();await new Promise(r=>setTimeout(r,2600));const a={ids:__M.ids.length,st:__t.dvS.st};
     __t.DV.cfg.release=false;__t.dvIdle=60;await __t.dvConnect();await new Promise(r=>setTimeout(r,800));const b={id:__t.dvS.id};__M.lost();await new Promise(r=>setTimeout(r,2600));return {a,b,ids:__M.ids.length}});
   t.eq(r.a.ids,1,0,'no reconecta');t.eq(r.a.st,'idle',0,'no lo marca como error');t.eq(r.b.id,'MOCK-1',0,'apagada: sigue conectado');t.eq(r.ids,3,0,'apagada: reconecta')}},
 {name:'BSC200: si el conocido no responde, deja elegirlo de la lista',run:async(p,t)=>{await mock(p);await rel(p);
   const r=await E(p,async()=>{__t.DV.dev={id:'VIEJO',name:'BSC200 1'};__M.rejectConnect=1;const ok=await __t.dvEnsure();return {ok,picks:__M.picks,id:__t.dvS.id}});
   t.ok(r.ok,'conecta');t.eq(r.picks,1,0,'pide elegir una vez');t.eq(r.id,'MOCK-1',0,'el elegido')}});
