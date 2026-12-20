/* Genera archivos FIT de actividad para las pruebas (sin datos reales): file_id, records y session, con opciones para probar
   campos de desarrollador, definición big-endian, valores «no válidos» y CRC. */
const T=[0x0000,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
const crc=(bytes,c=0)=>{for(const b of bytes){let t=T[c&15];c=(c>>4)&0x0FFF;c=c^t^T[b&15];t=T[c&15];c=(c>>4)&0x0FFF;c=c^t^T[(b>>4)&15]}return c};
const EPOCH=631065600,SC=2147483648/180;
/* o: {start (s Unix), n, step (m al norte), dt (s), hr, cad, pw, alt0, grade, sport, sub, noGps, devField, bigEndian, session:{…},
   temp (°C por punto), sx:{kcal, np, tempAvg, cadMax} (campos extra de session), laps:n (vueltas iguales)} */
function makeFit(o={}){const out=[];const u8=v=>out.push(v&255),u16=(v,be)=>be?(u8(v>>8),u8(v)):(u8(v),u8(v>>8)),u32=(v,be)=>be?(u16(v>>>16,1),u16(v&0xffff,1)):(u16(v&0xffff),u16(v>>>16)),s32=(v,be)=>u32(v>>>0,be);
  const be=!!o.bigEndian,start=o.start||1796000000,ts0=start-EPOCH,n=o.n||600,dt=o.dt||1,step=o.step??6;
  /* file_id: local 0 */
  out.push(0x40,0,0);u16(0);out.push(5, 0,1,0x00, 1,2,0x84, 2,2,0x84, 3,4,0x8c, 4,4,0x86);
  out.push(0x00,o.type??4);u16(115);u16(200);u32(12345);u32(ts0);
  /* record: local 1 */
  const fl=[[253,4,0x86],[0,4,0x85],[1,4,0x85],[2,2,0x84],[3,1,0x02],[4,1,0x02],[5,4,0x86],[6,2,0x84],[7,2,0x84]];if(o.temp!=null)fl.push([13,1,0x01]);
  out.push(0x40|1|(o.devField?0x20:0),0,be?1:0);be?u16(20,1):u16(20);out.push(fl.length);fl.forEach(f=>out.push(...f));if(o.devField)out.push(1, 0,3,0);
  let lat=o.lat0??-33.4,lng=o.lng0??-70.6,alt=o.alt0??500,dist=0;const recs=[];
  for(let i=0;i<n;i++){const ts=ts0+i*dt;lat+=step/111195;dist+=i?step:0;alt+=(o.grade||0)/100*(i?step:0);const sp=step/dt;
    const hr=typeof o.hr==='function'?o.hr(i):o.hr,cad=o.cad,pw=typeof o.pw==='function'?o.pw(i):o.pw;
    out.push(1);u32(ts,be);
    if(o.noGps){s32(0x7fffffff,be);s32(0x7fffffff,be)}else{s32(Math.round(lat*SC),be);s32(Math.round(lng*SC),be)}
    u16(Math.round((alt+500)*5),be);u8(hr==null?0xff:hr);u8(cad==null?0xff:cad);u32(Math.round(dist*100),be);u16(Math.round(sp*1000),be);u16(pw==null?0xffff:pw,be);if(o.temp!=null)u8(o.temp);
    if(o.devField)out.push(7,8,9);recs.push({ts,lat,lng})}
  /* session: local 3 */
  const S={dist:dist,timer:(n-1)*dt,elapsed:(n-1)*dt,asc:o.asc??null,desc:o.desc??null,...(o.session||{})};
  /* o.sx: campos extra de session: calorías (11), potencia normalizada (34), temperatura media (57), cadencia máx. (19) */
  const X=o.sx;out.push(0x40|3,0,0);u16(18);out.push(X?11:7, 5,1,0x00, 6,1,0x00, 7,4,0x86, 8,4,0x86, 9,4,0x86, 22,2,0x84, 23,2,0x84);if(X)out.push(11,2,0x84, 34,2,0x84, 57,1,0x01, 19,1,0x02);
  out.push(3,o.sport??2,o.sub??7);u32(Math.round(S.elapsed*1000));u32(Math.round(S.timer*1000));u32(Math.round(S.dist*100));u16(S.asc==null?0xffff:S.asc);u16(S.desc==null?0xffff:S.desc);
  if(X){u16(X.kcal??0xffff);u16(X.np??0xffff);u8(X.tempAvg??0x7f);u8(X.cadMax??0xff)}
  if(o.laps){/* vueltas: local 4, mensaje lap (19) */
    out.push(0x40|4,0,0);u16(19);out.push(7, 253,4,0x86, 2,4,0x86, 7,4,0x86, 8,4,0x86, 9,4,0x86, 15,1,0x02, 21,2,0x84);
    const per=Math.floor((n-1)/o.laps);for(let k=0;k<o.laps;k++){const a=k*per,b=k===o.laps-1?n-1:(k+1)*per;out.push(4);u32(ts0+b*dt);u32(ts0+a*dt);u32((b-a)*dt*1000);u32((b-a)*dt*1000);u32(Math.round((b-a)*step*100));u8(130+k);u16(10*(k+1))}}
  const data=Buffer.from(out),h=Buffer.alloc(14);h[0]=14;h[1]=0x10;h.writeUInt16LE(2132,2);h.writeUInt32LE(data.length,4);h.write('.FIT',8,'ascii');h.writeUInt16LE(crc(h.subarray(0,12)),12);
  const body=Buffer.concat([h,data]),c=Buffer.alloc(2);c.writeUInt16LE(crc(body));return Buffer.concat([body,c])}
/* versión con marcas de tiempo comprimidas: record local 2 sin el campo 253 */
function makeFitCompressed(o={}){const out=[];const u8=v=>out.push(v&255),u16=v=>(u8(v),u8(v>>8)),u32=v=>(u16(v&0xffff),u16(v>>>16)),s32=v=>u32(v>>>0);
  const start=o.start||1796000000,ts0=start-EPOCH,n=o.n||200,step=6;
  out.push(0x40,0,0);u16(0);out.push(2, 0,1,0x00, 4,4,0x86);out.push(0,4);u32(ts0);
  out.push(0x40|1,0,0);u16(20);out.push(4, 253,4,0x86, 0,4,0x85, 1,4,0x85, 3,1,0x02);
  out.push(0x40|2,0,0);u16(20);out.push(3, 0,4,0x85, 1,4,0x85, 3,1,0x02);
  let lat=-33.4;for(let i=0;i<n;i++){const ts=ts0+i;lat+=step/111195;
    if(i%5===0){out.push(1);u32(ts)}else out.push(0x80|(2<<5)|(ts&0x1f));
    s32(Math.round(lat*SC));s32(Math.round(-70.6*SC));u8(130)}
  const data=Buffer.from(out),h=Buffer.alloc(12);h[0]=12;h[1]=0x10;h.writeUInt16LE(2132,2);h.writeUInt32LE(data.length,4);h.write('.FIT',8,'ascii');
  const body=Buffer.concat([h,data]),c=Buffer.alloc(2);c.writeUInt16LE(crc(body));return Buffer.concat([body,c])}
module.exports={makeFit,makeFitCompressed,EPOCH};
