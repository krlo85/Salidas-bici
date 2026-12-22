/* BiciCleteam · GPX, curso FIT, mapas sin señal y búsqueda de lugares
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- GPX ---------- */
$('#bExp').onclick=()=>{
  if(track.length<2)return toast('No hay ruta para exportar');
  const c=cum(track),name=$('#fName').value.trim()||'Salida en bici';
  const eAt=d=>{if(!samples.length||samples[0].e==null)return null;const i=samples.findIndex(p=>p.d>=d);if(i<=0)return samples[Math.max(0,i)].e;const a=samples[i-1],b=samples[i];return a.e+(b.e-a.e)*(d-a.d)/Math.max(1,b.d-a.d)};
  shareGpx(name,track.map((p,i)=>[p[0],p[1],p[2]??eAt(c[i])]),false,routePOIs());
};
$('#bTcx').onclick=()=>{const f=editorRoute('tcx');if(!f)return toast('No hay ruta para exportar');shareText(fileName(f.name)+'.tcx',f.text,'application/vnd.garmin.tcx+xml',f.name,false)};
/* ---- curso FIT (formato nativo de Garmin, Wahoo e iGPSPORT): ruta + avisos de giro, cimas, agua y curvas ---- */
const FIT_CRC=[0x0000,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
function fitCrc(bytes,crc=0){for(const b of bytes){let t=FIT_CRC[crc&15];crc=(crc>>4)&0x0FFF;crc=crc^t^FIT_CRC[b&15];t=FIT_CRC[crc&15];crc=(crc>>4)&0x0FFF;crc=crc^t^FIT_CRC[(b>>4)&15]}return crc}
/* tf (opcional): distancia en m → hora en ms de cada punto (el modo brevet usa su plan); sin tf, la hora de salida y el ritmo del editor */
function routeFit(name,pts,c,pois,tf){
  const out=[],u8=v=>out.push(v&255),u16=v=>{u8(v);u8(v>>8)},u32=v=>{u16(v&0xffff);u16(v>>>16)},s32=v=>u32(v>>>0);
  const str=(s,n)=>{const b=new TextEncoder().encode(s);let k=Math.min(b.length,n-1);while(k>0&&(b[k]&0xC0)===0x80)k--;for(let i=0;i<n;i++)u8(i<k?b[i]:0)};
  const SZ={0:1,2:1,0x84:2,0x85:4,0x86:4,7:16};
  const def=(loc,glob,fields)=>{u8(0x40|loc);u8(0);u8(0);u16(glob);u8(fields.length);fields.forEach(([n,t,s])=>{u8(n);u8(s||SZ[t]);u8(t)})};
  const semi=d=>Math.round(d*2147483648/180),FT=ms=>Math.round(ms/1000)-631065600;
  const dep=$('#fDate').value?parseYmd($('#fDate').value):new Date(),[H,M]=($('#fTime').value||'08:00').split(':').map(Number);dep.setHours(H,M,0,0);
  const T=tf?d=>FT(tf(d)):d=>FT(dep.getTime()+Math.round(secAt(d))*1000),D=c[c.length-1],t0=T(0),t1=T(D);
  const PT={Generic:0,Summit:1,Water:3,Danger:5,Left:6,Right:7,Straight:8};
  def(0,0,[[0,0],[1,0x84],[2,0x84],[4,0x86]]);u8(0);u8(6);u16(255);u16(0);u32(t0);
  def(1,31,[[4,0],[5,7]]);u8(1);u8(2);str(name,16);
  def(2,19,[[253,0x86],[2,0x86],[3,0x85],[4,0x85],[5,0x85],[6,0x85],[7,0x86],[8,0x86],[9,0x86]]);u8(2);
  const p0=pts[0],p1=pts[pts.length-1];u32(t1);u32(t0);s32(semi(p0[0]));s32(semi(p0[1]));s32(semi(p1[0]));s32(semi(p1[1]));u32((t1-t0)*1000);u32((t1-t0)*1000);u32(Math.round(D*100));
  def(3,21,[[253,0x86],[0,0],[1,0]]);u8(3);u32(t0);u8(0);u8(0);
  def(4,20,[[253,0x86],[0,0x85],[1,0x85],[2,0x84],[5,0x86]]);
  pts.forEach((p,i)=>{u8(4);u32(T(c[i]));s32(semi(p[0]));s32(semi(p[1]));u16(p[2]==null?0xffff:Math.max(0,Math.min(65534,Math.round((p[2]+500)*5))));u32(Math.round(c[i]*100))});
  def(5,32,[[1,0x86],[2,0x85],[3,0x85],[4,0x86],[5,0],[6,7]]);
  pois.forEach(o=>{u8(5);u32(T(o.d));s32(semi(o.lat));s32(semi(o.lng));u32(Math.round(o.d*100));u8(PT[o.ty]??0);str(o.nm,16)});
  u8(3);u32(t1);u8(0);u8(4);
  const data=Uint8Array.from(out),hd=new Uint8Array(14),dv=new DataView(hd.buffer);
  hd[0]=14;hd[1]=0x20;dv.setUint16(2,2132,true);dv.setUint32(4,data.length,true);hd.set([46,70,73,84],8);dv.setUint16(12,fitCrc(hd.subarray(0,12)),true);
  const crc=fitCrc(data,fitCrc(hd)),f=new Uint8Array(14+data.length+2);f.set(hd);f.set(data,14);f[f.length-2]=crc&255;f[f.length-1]=crc>>8;return f}
async function shareBin(fn,bytes,mime,title){
  if(CAP){try{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
      const w=await NP.Filesystem.writeFile({path:fn,data:btoa(s),directory:'CACHE'});await NP.Share.share({title,files:[w.uri],dialogTitle:'Enviar '+fn})}
    catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('No se pudo compartir el archivo')}return}
  const dl=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:mime}));a.download=fn;document.body.append(a);a.click();a.remove()};
  try{const f=new File([bytes],fn,{type:mime});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title}).catch(err=>{if(err&&err.name!=='AbortError')dl()});return}}catch(e){}
  dl()}
/* curso FIT de la ruta abierta en Planificar (lo usan «Enviar FIT» y el envío directo al BSC200, js/devices) */
function editorFit(){if(track.length<2)return null;const name=$('#fName').value.trim()||'Salida en bici',c=cum(track),idx=thinIdx(track.length,3000);
  return {name,bytes:routeFit(name,idx.map(i=>[track[i][0],track[i][1],track[i][2]??eAtD(c[i])]),idx.map(i=>c[i]),routePOIs())}}
/* la ruta de Planificar en el formato pedido (los mismos generadores de «Compartir»): {name, ext, bytes, text?, pts (puntos enviados), dist (m)} */
function editorRoute(fmt){if(track.length<2)return null;const name=$('#fName').value.trim()||'Salida en bici',c=cum(track);
  if(fmt==='gpx'){const P=track.map((p,i)=>[p[0],p[1],p[2]??eAtD(c[i])]),text=gpxText(name,P,routePOIs());return {name,ext:'gpx',text,bytes:new TextEncoder().encode(text),pts:P,dist:c[c.length-1]}}
  const idx=thinIdx(track.length,3000),P=idx.map(i=>[track[i][0],track[i][1],track[i][2]??eAtD(c[i])]),C=idx.map(i=>c[i]);
  if(fmt==='tcx'){const text=routeTcx(name,P,C,routePOIs());return {name,ext:'tcx',text,bytes:new TextEncoder().encode(text),pts:P,dist:C[C.length-1]}}
  return {name,ext:'fit',bytes:routeFit(name,P,C,routePOIs()),pts:P,dist:C[C.length-1]}}
$('#bFit').onclick=()=>{const f=editorFit();if(!f)return toast('No hay ruta para exportar');shareBin(fileName(f.name)+'.fit',f.bytes,'application/vnd.ant.fit',f.name)};
/* giros, subidas, cimas, agua y curvas de la ruta, para exportarlos al ciclocomputador */
function routePOIs(){
  if(track.length<2)return [];findTurns();const o=[];
  turns.forEach(t=>{const p=trackAt(t.d),R_=/derecha/.test(t.txt),U=/U$/.test(t.txt);o.push({d:t.d,lat:p[0],lng:p[1],ty:U?'Generic':R_?'Right':'Left',sym:'Navaid, White',nm:U?'Vuelta U':R_?'Derecha':'Izquierda',txt:t.txt})});
  climbs.forEach((k,i)=>{const a=trackAt(k.s),b=trackAt(k.e);
    o.push({d:k.s,lat:a[0],lng:a[1],ty:'Generic',sym:'Summit',nm:'Subida '+(i+1),txt:`${cName(k)}: ${fmtKm(k.len)} al ${nf(k.avg,1)} %, +${Math.round(k.gain)} m`});
    o.push({d:k.e,lat:b[0],lng:b[1],ty:'Summit',sym:'Summit',nm:'Cima '+(i+1),txt:k.col?k.col.name:'Cima de la subida '+(i+1)})});
  water.forEach(w=>o.push({d:w.d,lat:w.lat,lng:w.lng,ty:'Water',sym:'Drinking Water',nm:'Agua',txt:w.name||'Agua potable'}));
  pois.forEach(p=>o.push({d:p.d,lat:p.lat,lng:p.lng,ty:'Generic',sym:p.ty==='cafe'?'Restaurant':p.ty==='view'?'Scenic Area':'Bike Trail',nm:POIT[p.ty].one,txt:p.name||POIT[p.ty].one}));
  descCurves.forEach(cv=>{const p=trackAt(cv.d);o.push({d:cv.d,lat:p[0],lng:p[1],ty:'Danger',sym:'Danger Area',nm:'Curva',txt:`Curva cerrada a la ${cv.side}, bajando al ${Math.round(cv.g)} %`})});
  return o.sort((a,b)=>a.d-b.d)}
const fileName=n=>n.replace(/[^\p{L}\p{N} _.-]/gu,'').trim()||'ruta';
/* TCX tipo Course: Garmin, iGPSPORT, Wahoo y otros muestran los CoursePoint como avisos de giro */
function routeTcx(name,pts,c,pois){
  const dep=$('#fDate').value?parseYmd($('#fDate').value):new Date(),[H,M]=($('#fTime').value||'08:00').split(':').map(Number);dep.setHours(H,M,0,0);
  const T=d=>new Date(dep.getTime()+Math.round(secAt(d))*1000).toISOString().replace(/\.\d+Z$/,'Z');
  const pos=(la,lo)=>`<Position><LatitudeDegrees>${(+la).toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${(+lo).toFixed(6)}</LongitudeDegrees></Position>`;
  const D=c[c.length-1],p0=pts[0],p1=pts[pts.length-1];
  const tp=pts.map((p,i)=>`<Trackpoint><Time>${T(c[i])}</Time>${pos(p[0],p[1])}${p[2]!=null?`<AltitudeMeters>${(+p[2]).toFixed(1)}</AltitudeMeters>`:''}<DistanceMeters>${c[i].toFixed(1)}</DistanceMeters></Trackpoint>`).join('\n');
  const cp=pois.map(o=>`<CoursePoint><Name>${esc(o.nm.slice(0,10))}</Name><Time>${T(o.d)}</Time>${pos(o.lat,o.lng)}<PointType>${o.ty}</PointType><Notes>${esc(o.txt)}</Notes></CoursePoint>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">\n<Courses><Course><Name>${esc(name.slice(0,15))}</Name>\n<Lap><TotalTimeSeconds>${Math.round(secAt(D))}</TotalTimeSeconds><DistanceMeters>${D.toFixed(1)}</DistanceMeters><BeginPosition><LatitudeDegrees>${(+p0[0]).toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${(+p0[1]).toFixed(6)}</LongitudeDegrees></BeginPosition><EndPosition><LatitudeDegrees>${(+p1[0]).toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${(+p1[1]).toFixed(6)}</LongitudeDegrees></EndPosition><Intensity>Active</Intensity></Lap>\n<Track>\n${tp}\n</Track>\n${cp}\n</Course></Courses>\n</TrainingCenterDatabase>`}
$('#bImp').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value='';
  try{
    const doc=new DOMParser().parseFromString(await f.text(),'application/xml');
    let n=[...doc.getElementsByTagName('trkpt')];if(!n.length)n=[...doc.getElementsByTagName('rtept')];
    const pts=n.map(x=>{const el=x.getElementsByTagName('ele')[0];return [+x.getAttribute('lat'),+x.getAttribute('lon'),el?+el.textContent:null]}).filter(p=>isFinite(p[0])&&isFinite(p[1]));
    if(pts.length<2)return toast('El archivo no trae puntos de ruta');
    detachEdit();const nm=doc.getElementsByTagName('name')[0];if(nm&&!$('#fName').value)$('#fName').value=nm.textContent.trim();
    hist.push(wps.slice());wps=[];imported=true;track=pts;seg=[];drawMarkers();saveDraft();
    map.fitBounds(L.latLngBounds(pts.map(p=>[p[0],p[1]])),{padding:[30,30]});
    await buildSamples(++run);toast('Ruta importada');
  }catch(err){toast('No se pudo leer el GPX')}
};

/* ---------- mapa sin señal: teselas del corredor de la ruta ---------- */
const OFF_MAX=1500;
function corridorTiles(z0,z1,buf){
  const c=cum(track),D=c[c.length-1],out=new Map();if(!D)return out;
  const r=Math.PI/180,X=(lng,z)=>(lng+180)/360*2**z,Y=(lat,z)=>(1-Math.log(Math.tan(lat*r)+1/Math.cos(lat*r))/Math.PI)/2*2**z;
  for(let d=0;d<=D+1;d+=150){const p=trackAt(Math.min(d,D)),dLat=buf/111320,dLng=buf/(111320*Math.cos(p[0]*r));
    for(let z=z0;z<=z1;z++){const xa=Math.floor(X(p[1]-dLng,z)),xb=Math.floor(X(p[1]+dLng,z)),ya=Math.floor(Y(p[0]+dLat,z)),yb=Math.floor(Y(p[0]-dLat,z));
      for(let x=xa;x<=xb;x++)for(let y=ya;y<=yb;y++)out.set(z+'/'+x+'/'+y,{z,x,y})}}
  return out}
async function offlineSave(){
  if(track.length<2)return toast('Primero arma la ruta');if(!('caches' in window))return toast('Este navegador no permite guardar mapas');
  /* zo: con teselas de 512 px (Mapbox) el zoom 16 del mapa pide la tesela 15 */
  const lay=layers[baseName],zo=lay.options.zoomOffset||0,zmax=Math.min(16,lay.options.maxZoom||16);let z1=zmax,T=corridorTiles(12+zo,z1+zo,500);
  while(T.size>OFF_MAX&&z1>13){z1--;T=corridorTiles(12+zo,z1+zo,500)}
  if(T.size>OFF_MAX)return toast('La ruta es muy larga para guardar su mapa completo');
  const b=$('#bOff');b.disabled=true;const ca=await caches.open(TCACHE),list=[...T.values()];let i=0,ok=0,fail=0;
  const url=t=>(lay._url.replace('{s}','a').replace('{z}',t.z).replace('{x}',t.x).replace('{y}',t.y).replace('{r}',''));
  const work=async()=>{while(i<list.length){const u=url(list[i++]),k=tKey(u);
    try{if(await ca.match(k)){ok++;continue}const r=await fetch(u,{mode:'cors'});if(!r.ok)throw 0;await ca.put(k,r);ok++}catch(e){fail++}
    b.textContent=`Guardando mapa… ${Math.round((ok+fail)/list.length*100)} %`}};
  await Promise.all([work(),work(),work(),work()]);
  b.disabled=false;b.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-download"/></svg> Mapa sin señal';
  toast(fail?`Mapa guardado con ${fail} teselas faltantes: vuelve a intentarlo con señal`:`Mapa “${baseName}” guardado hasta zoom ${z1}: sirve sin señal`);offlineInfo()}
async function offlineInfo(){const el=$('#offInfo');if(!el||!('caches' in window))return;try{const n=(await (await caches.open(TCACHE)).keys()).length;
  const e=navigator.storage&&navigator.storage.estimate?await navigator.storage.estimate():null;
  el.textContent=n?`${n} teselas guardadas${e?` · la app usa ${Math.round(e.usage/1048576)} MB`:''}. Se usan solas cuando no hay señal.`:'Guarda el mapa de una ruta con “⤓ Guardar mapa para usar sin señal” en Planificar.'}catch(e){}}
$('#bOff').onclick=offlineSave;
$('#bOffDel').onclick=async()=>{const b=$('#bOffDel');if(b.textContent!=='¿Seguro? Toca de nuevo'){b.textContent='¿Seguro? Toca de nuevo';setTimeout(()=>{b.textContent='Borrar mapas guardados'},3000);return}
  await caches.delete(TCACHE);b.textContent='Borrar mapas guardados';toast('Mapas guardados borrados');offlineInfo()};

/* ---------- búsqueda ---------- */
$('#fSearch').addEventListener('submit',async e=>{
  e.preventDefault();const q=$('#q').value.trim(),ul=$('#res');if(!q)return;ul.innerHTML='<li class="note">Buscando…</li>';
  try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=es&q='+encodeURIComponent(q));const j=await r.json();
    if(!j.length){ul.innerHTML='<li class="note">Sin resultados.</li>';return}
    ul.innerHTML=j.map((p,i)=>`<li><button data-i="${i}">${esc(p.display_name)}</button></li>`).join('');
    ul.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const p=j[+b.dataset.i];
      const w={lat:+p.lat,lng:+p.lon,name:p.name||p.display_name.split(',')[0]};setWps([...wps,w]);
      map.setView([w.lat,w.lng],Math.max(map.getZoom(),13));ul.innerHTML='';$('#q').value=''};
  }catch(err){ul.innerHTML='<li class="note">No se pudo buscar (¿sin conexión?).</li>'}
});

