/* BiciCleteam · Device Bridge · protocolo del iGPSPORT BSC200 (tramas, CRC-8 y protobuf mínimo). Ver docs/BSC200.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   · Implementación PROPIA. Los hechos del protocolo (UUID, cabecera de 20 bytes, números de campo y de operación) se tomaron de la
     documentación y el código público de Gadgetbridge (AGPL-3.0); no se copió su código.
   · Sin estado ni Bluetooth: solo arma y lee bytes. Lo usa js/devices/bridge.js. */
const BSC_U=x=>`6e40000${x[0]}-b5a3-f393-e0a9-e50e24dcca${x[1]}e`;
/* 4 canales tipo UART: cmd = comandos generales · ev = solo notificaciones · act = actividades · rt = rutas */
const BSC_CH={cmd:'9',ev:'8',act:'7',rt:'6'};
const BSC_G={};Object.entries(BSC_CH).forEach(([k,c])=>{BSC_G[k]={svc:BSC_U('1'+c),tx:BSC_U('2'+c),rx:BSC_U('3'+c)}});
const BSC_STD={bat:['0000180f-0000-1000-8000-00805f9b34fb','00002a19-0000-1000-8000-00805f9b34fb'],
  fw:['0000180a-0000-1000-8000-00805f9b34fb','00002a26-0000-1000-8000-00805f9b34fb'],hw:['0000180a-0000-1000-8000-00805f9b34fb','00002a27-0000-1000-8000-00805f9b34fb']};
/* service_type_index y operaciones (valores de los enum del protocolo) */
const BSC_S={FIRMWARE:4,CYCLING:6,ROUTE:7,BLE:10,FACTORY:11,FILEOP:21};
const BSC_OP={BLE_BOND_INFO:1,FW_GET_VERSION:1,FAC_SN_GET:1,FAC_BAT_GET:6,
  RT_LIST_GET:1,RT_LIST_SEND:2,RT_DEL:3,RT_USE:5,RT_NUM_GET:7,FILE_ADD:3,FT_ROUTE:2,
  CY_LIST_GET:1,CY_LIST_SEND:2,CY_FILE_GET:3,CY_FILE_SEND:4};
const BSC_RTTYPE={1:'cnx',2:'gpx',3:'fit',4:'tcx',5:'xml'};
/* CRC-8 Dallas/Maxim: polinomio reflejado 0x8C, valor inicial 0 */
function bscCrc8(b){let r=0;for(let x of b){for(let i=0;i<8;i++){const s=(r^x)&1;r>>=1;if(s)r^=0x8c;x>>=1}}return r}
/* ---------- protobuf mínimo: varint, texto/bytes, mensajes anidados; lee también double y fixed32 ---------- */
function pbVar(out,v){v=Math.max(0,Math.floor(+v||0));while(v>127){out.push((v%128)|128);v=Math.floor(v/128)}out.push(v)}
/* campos: [[número,'v'|'s'|'b'|'m', valor], …]; 'm' = lista de campos de un mensaje anidado */
function pbEnc(F){const o=[];for(const [n,t,v] of F){if(v==null)continue;
  if(t==='v'){pbVar(o,n*8);pbVar(o,v)}
  else{const b=t==='s'?new TextEncoder().encode(String(v)):t==='m'?pbEnc(v):v;pbVar(o,n*8+2);pbVar(o,b.length);for(const x of b)o.push(x)}}
  return Uint8Array.from(o)}
/* devuelve {número:[valores]}: varint → Number, largo → Uint8Array, 64 bits → double, 32 bits → entero sin signo */
function pbDec(b){const r={};let i=0;const vr=()=>{let v=0,m=1,c;do{if(i>=b.length)throw new Error('protobuf truncado');c=b[i++];v+=(c&127)*m;m*=128}while(c&128);return v};
  while(i<b.length){const k=vr(),n=Math.floor(k/8),w=k&7;let v;
    if(w===0)v=vr();else if(w===2){const l=vr();if(i+l>b.length)throw new Error('protobuf truncado');v=b.subarray(i,i+l);i+=l}
    else if(w===1){if(i+8>b.length)throw new Error('protobuf truncado');v=new DataView(b.buffer,b.byteOffset+i,8).getFloat64(0,true);i+=8}
    else if(w===5){if(i+4>b.length)throw new Error('protobuf truncado');v=new DataView(b.buffer,b.byteOffset+i,4).getUint32(0,true);i+=4}
    else throw new Error('protobuf: tipo '+w);(r[n]=r[n]||[]).push(v)}return r}
const pbStr=v=>v?new TextDecoder().decode(v):'';
/* ---------- tramas ---------- */
/* cabecera: [0]=01 · [1] servicio · [2] servicio 2 · [3] FF (comando) o 55 (archivo) · [4] operación · [5,6]=FF · [7,8] largo (big-endian)
   · [9] CRC-8 del protobuf · [10]=01 · [11..18]=FF · [19] CRC-8 de los bytes 0..18 */
function bscHead(main,sub,mode,op){const h=new Uint8Array(20).fill(0xff);h[0]=1;h[1]=main;h[2]=sub;h[3]=mode;h[4]=op;h[10]=1;return h}
function bscFrame(main,sub,op,pb,file){pb=pb||new Uint8Array(0);const h=bscHead(main,sub,file?0x55:0xff,op);
  h[7]=(pb.length>>8)&255;h[8]=pb.length&255;h[9]=bscCrc8(pb);h[19]=bscCrc8(h.subarray(0,19));const f=new Uint8Array(20+pb.length);f.set(h);f.set(pb,20);return f}
/* envío de archivo: cabecera con [3]=AA y largo/CRC en 0 · 4 bytes con el largo del protobuf · protobuf · bytes del archivo */
function bscFileFrame(main,sub,op,pb,data){const h=bscHead(main,sub,0xaa,op);h[7]=0;h[8]=0;h[9]=0;h[19]=bscCrc8(h.subarray(0,19));
  const f=new Uint8Array(24+pb.length+data.length);f.set(h);new DataView(f.buffer).setUint32(20,pb.length);f.set(pb,24);f.set(data,24+pb.length);return f}
function bscHeadOk(f){return f.length>=20&&bscCrc8(f.subarray(0,19))===f[19]}
/* lee una trama completa: tipo 1 = datos (con protobuf) · 2 = resultado de una operación · 3 = pedido del dispositivo */
function bscParse(f){const o={type:f[0],main:f[1],sub:f[2],mode:f[3],op:f[4],raw:f};
  if(f[0]===2){o.result=f[7];return o}
  if(f[0]===1&&f[3]===0xff){o.len=(f[7]<<8)|f[8];o.pb=f.subarray(20,20+o.len);o.crcOk=bscCrc8(o.pb)===f[9];try{o.msg=pbDec(o.pb)}catch(e){o.err=e.message}}
  return o}
/* une las notificaciones de un canal: una trama larga llega en varios paquetes (MTU) */
function bscAsm(){let buf=null,need=0;return function push(p){p=p instanceof Uint8Array?p:new Uint8Array(p);
  if(buf){const n=new Uint8Array(buf.length+p.length);n.set(buf);n.set(p,buf.length);buf=n;if(buf.length<need)return [];const f=buf.subarray(0,need);buf=null;return [f]}
  if(p.length>=20&&p[0]===1&&p[3]===0xff){need=20+((p[7]<<8)|p[8]);if(p.length<need){buf=p.slice();return []}return [p.subarray(0,need)]}
  return [p]}}
/* ---------- mensajes ---------- */
const BSC_M={
  bond:()=>bscFrame(BSC_S.BLE,0xff,BSC_OP.BLE_BOND_INFO,pbEnc([[1,'v',BSC_S.BLE],[2,'v',BSC_OP.BLE_BOND_INFO]])),
  fw:()=>bscFrame(BSC_S.FIRMWARE,0xff,BSC_OP.FW_GET_VERSION,pbEnc([[1,'v',BSC_S.FIRMWARE],[2,'v',BSC_OP.FW_GET_VERSION]])),
  bat:()=>bscFrame(BSC_S.FACTORY,0xff,BSC_OP.FAC_BAT_GET,pbEnc([[1,'v',BSC_S.FACTORY],[2,'v',BSC_OP.FAC_BAT_GET]])),
  sn:()=>bscFrame(BSC_S.FACTORY,0xff,BSC_OP.FAC_SN_GET,pbEnc([[1,'v',BSC_S.FACTORY],[2,'v',BSC_OP.FAC_SN_GET]])),
  rtNum:()=>bscFrame(BSC_S.ROUTE,0xff,BSC_OP.RT_NUM_GET,pbEnc([[1,'v',BSC_S.ROUTE],[2,'v',BSC_OP.RT_NUM_GET]])),
  rtList:(a,b)=>bscFrame(BSC_S.ROUTE,0xff,BSC_OP.RT_LIST_GET,pbEnc([[1,'v',BSC_S.ROUTE],[2,'v',BSC_OP.RT_LIST_GET],[12,'m',[[3,'v',a],[4,'v',b]]]])),
  rtInfo:r=>[[1,'v',r.id],[2,'v',r.type],[3,'s',r.name]],
  rtUse:r=>bscFrame(BSC_S.ROUTE,0xff,BSC_OP.RT_USE,pbEnc([[1,'v',BSC_S.ROUTE],[2,'v',BSC_OP.RT_USE],[5,'m',BSC_M.rtInfo(r)]])),
  rtDel:r=>bscFrame(BSC_S.ROUTE,0xff,BSC_OP.RT_DEL,pbEnc([[1,'v',BSC_S.ROUTE],[2,'v',BSC_OP.RT_DEL],[5,'m',BSC_M.rtInfo(r)]])),
  /* ruta nueva: general_file_operation{servicio 21, ADD, tipo ruta, tamaño, id, nombre sin extensión, extensión} + archivo */
  /* actividades (canal 3): lista y pedido de un archivo, con [3]=55 como en la app oficial; el BSC200 identifica cada actividad por su hora de inicio (FIT) */
  cyList:()=>bscFrame(BSC_S.CYCLING,0xff,BSC_OP.CY_LIST_GET,pbEnc([[1,'v',BSC_S.CYCLING],[2,'v',BSC_OP.CY_LIST_GET]]),true),
  cyGet:ts=>bscFrame(BSC_S.CYCLING,0xff,BSC_OP.CY_FILE_GET,pbEnc([[1,'v',BSC_S.CYCLING],[2,'v',BSC_OP.CY_FILE_GET],[3,'m',[[1,'v',ts]]]]),true),
  rtUp:(name,ext,data,id)=>bscFileFrame(BSC_S.FILEOP,0xff,BSC_OP.FILE_ADD,pbEnc([[1,'v',BSC_S.FILEOP],[2,'v',BSC_OP.FILE_ADD],[3,'v',BSC_OP.FT_ROUTE],[4,'v',data.length],[5,'v',id],[6,'s',name],[7,'s',ext]]),data)};
/* respuestas → datos */
const BSC_R={
  bat:m=>{const b=m[6]&&pbDec(m[6][0]);return b&&b[2]?b[2][0]:null},
  sn:m=>{const s=m[3]&&pbDec(m[3][0]);return s&&s[1]?pbStr(s[1][0]):''},
  fw:m=>{const d=m[3]&&pbDec(m[3][0]);return d?{mcu:d[1]?d[1][0]:null,ble:d[2]?d[2][0]:null}:null},
  rtNum:m=>{const l=m[12]&&pbDec(m[12][0]);return {num:l&&l[1]?l[1][0]:0,max:l&&l[2]?l[2][0]:0}},
  cyList:m=>(m[3]||[]).map(x=>{const r=pbDec(x);return {ts:r[1]?r[1][0]:0,size:r[2]?r[2][0]:0}}).filter(a=>a.ts>0),
  rtList:m=>(m[5]||[]).map(x=>{const r=pbDec(x);return {id:r[1]?r[1][0]:0,type:r[2]?r[2][0]:0,ext:BSC_RTTYPE[r[2]?r[2][0]:0]||'',name:pbStr(r[3]&&r[3][0]),
    dist:r[4]?r[4][0]:null,lon:r[5]?r[5][0]:null,lat:r[6]?r[6][0]:null,status:r[7]?r[7][0]:null}})};
/* hora FIT (segundos desde 1989-12-31 UTC) → milisegundos */
const bscTsMs=ts=>(ts+631065600)*1000;
/* descarga de un archivo (canal 3): 1.ª notificación con cabecera [0]=01 [3]=55 servicio 6 op. 4, luego 4 bytes con el largo del protobuf,
   file_download{1:tamaño, 2:tipo, 3:id, 4:nombre} y los bytes del archivo, que siguen llegando en notificaciones sin cabecera hasta completar el total */
function bscDl(){let buf=null,len=0,pbN=-1,total=0,info=null;
  const grow=p=>{if(len+p.length>buf.length){const n=new Uint8Array(Math.max(buf.length*2,len+p.length));n.set(buf.subarray(0,len));buf=n}buf.set(p,len);len+=p.length};
  return {start:p=>p.length>=20&&p[0]===1&&p[3]===0x55&&p[1]===BSC_S.CYCLING&&p[4]===BSC_OP.CY_FILE_SEND,
    active:()=>!!buf,
    push(p){p=p instanceof Uint8Array?p:new Uint8Array(p);if(!buf){buf=new Uint8Array(Math.max(4096,p.length));len=0}grow(p);
      if(pbN<0&&len>=24)pbN=new DataView(buf.buffer,20,4).getUint32(0);
      if(!total&&pbN>=0&&len>=24+pbN){const d=pbDec(buf.subarray(24,24+pbN));info={size:d[1]?d[1][0]:0,type:d[2]?d[2][0]:0,name:d[4]?pbStr(d[4][0]):''};total=24+pbN+info.size}
      return {done:!!total&&len>=total,prog:total?Math.min(1,len/total):0,info,len,total}},
    data:()=>buf.slice(24+pbN,total)}}
/* nombre que reconoce el perfil BSC200 (no BSC200S, BSC300, etc.) */
const bscIs200=n=>/BSC200(?!S)/i.test(String(n||''));
