/* BiciCleteam · importar salidas grabadas en un ciclocomputador (iGPSPORT BC200, Garmin, Wahoo…) — módulo 14
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   El usuario exporta la actividad desde la app del ciclocomputador (FIT, o GPX con horas) y la importa en Salidas › Cronología › Importar.
   El mismo botón acepta RUTAS (GPX sin horas, o curso FIT) y las guarda en Planificadas, sin fecha (routeRide).
   · fitRead: lector FIT propio (sin dependencias): encabezado, CRC (fitCrc de integrations/files), definiciones, campos de desarrollador,
     marcas de tiempo comprimidas y archivos encadenados. Solo toma file_id (0), session (18) y record (20).
   · La salida importada tiene la misma forma que una grabada en la app (act.pts = [lat, lng, alt, t, pulso, cadencia, potencia]) y entra a
     Rendimiento, zonas, carga, subidas y comparador sin cambios. Desnivel: el total del equipo (session.total_ascent) si viene; si no, con alturas limpias de barómetro umbral 0,4 m
     (impCleanAlt), y con alturas de GPS gpsGain, como en una salida grabada.
   · Sin duplicados: el mismo archivo (act.srcId) o la misma salida grabada con el teléfono (rideDup: inicio ±2 min y distancia ±5 %,
     el mismo criterio que la importación de Strava) no se vuelve a crear. */
const FIT_EPOCH=631065600;/* 1989-12-31T00:00:00Z en segundos Unix */
/* versión del cálculo de salidas importadas: si sube, reimportar el mismo archivo ACTUALIZA la salida en vez de decir «ya estaba»
   (2: tiempo en movimiento con puntos espaciados y alturas 0 iniciales ignoradas; 3: desnivel de alturas de barómetro) */
const IMP_V=4;/* 4: desnivel − del mismo origen que el + (total_descent del FIT, barómetro o GPS) (BUG-003) */
/* alturas limpias (barómetro del ciclocomputador): la altura cambia de dirección (sube/baja) en ≤ 25 % de los pasos; el ruido del GPS lo hace
   en 30–65 % (medido con la salida real del BC200 cada 10, 30, 60 y 120 s: barómetro 13–21 %; con ±2–4 m de ruido 30–64 %). Con datos
   limpios, el cálculo para GPS (suavizado + umbral de 3 m) borra subidas reales (1.152 m frente a 1.359 m del equipo y de Strava); sumando
   desde 0,5 m sobre los datos tal cual da 1.339 m (puntos cada 10 s) */
function impCleanAlt(P){let n=0,c=0,ps=0;for(let i=1;i<P.length;i++){const a=P[i-1][2],b=P[i][2];if(a==null||b==null)continue;const d=b-a;if(Math.abs(d)<0.05)continue;const sg=d>0?1:-1;if(ps){c++;if(sg!==ps)n++}ps=sg}
  return c>=20&&n/c<=0.25}
/* alturas exactamente 0 en una salida que va más arriba son «sin dato» del equipo (antes de tener altura): se dejan vacías */
function impZeroAlt(P){const es=P.map(p=>p[2]).filter(v=>v!=null).sort((a,b)=>a-b);if(!es.length)return;const med=es[es.length>>1];if(med>50)P.forEach(p=>{if(p[2]===0)p[2]=null})}
class ImpErr extends Error{}
/* ---- lector FIT ---- */
function fitRead(buf){const b=buf instanceof Uint8Array?buf:new Uint8Array(buf),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const out={files:[],records:[],sessions:[],laps:[]};let p=0;
  while(p<b.length){/* archivos encadenados: uno tras otro */
    if(b.length-p<12)break;const hs=b[p];if(hs!==12&&hs!==14)throw new ImpErr('no es un archivo FIT');
    if(String.fromCharCode(b[p+8],b[p+9],b[p+10],b[p+11])!=='.FIT')throw new ImpErr('no es un archivo FIT');
    const size=v.getUint32(p+4,true),end=p+hs+size;if(end+2>b.length)throw new ImpErr('el archivo FIT está incompleto (cortado)');
    if(fitCrc(b.subarray(p,end+2))!==0)throw new ImpErr('el archivo FIT está dañado (la verificación no coincide)');
    const defs={};let q=p+hs,lastTs=null;
    while(q<end){const h=b[q++];let loc,ts=null;
      if(h&0x80){loc=(h>>5)&3;const off=h&0x1f;if(lastTs!=null){ts=lastTs+((off-(lastTs&0x1f))&0x1f);lastTs=ts}}
      else if(h&0x40){loc=h&0x0f;const le=b[q+1]===0,gl=le?v.getUint16(q+2,true):v.getUint16(q+2,false),nf=b[q+4];q+=5;const f=[];let sz=0;
        for(let i=0;i<nf;i++){f.push({n:b[q],s:b[q+1],t:b[q+2]&0x1f,bt:b[q+2]});sz+=b[q+1];q+=3}
        if(h&0x20){const nd=b[q++];for(let i=0;i<nd;i++){sz+=b[q+1];q+=3}}
        defs[loc]={le,gl,f,sz};continue}
      else loc=h&0x0f;
      const d=defs[loc];if(!d)throw new ImpErr('el archivo FIT está dañado (mensaje sin definición)');
      if(q+d.sz>end)throw new ImpErr('el archivo FIT está incompleto');
      const want=d.gl===0||d.gl===18||d.gl===19||d.gl===20;let m=want?{}:null,o=q;
      for(const f of d.f){const val=want||f.n===253?fitVal(v,o,f,d.le):undefined;if(want&&val!=null)m[f.n]=val;if(f.n===253&&val!=null)lastTs=val;o+=f.s}
      q+=d.sz;if(!want)continue;if(ts!=null&&m[253]==null)m[253]=ts;
      (d.gl===20?out.records:d.gl===18?out.sessions:d.gl===19?out.laps:out.files).push(m)}
    p=end+2}
  return out}
/* un campo numérico; null si trae el valor «no válido» de su tipo (o es texto/arreglo que no usamos) */
function fitVal(v,o,f,le){const t=f.bt;
  switch(t){case 0x00:case 0x02:case 0x0a:case 0x0d:{if(f.s!==1)return null;const x=v.getUint8(o);return x===(t===0x0a?0:0xff)?null:x}
    case 0x01:{if(f.s!==1)return null;const x=v.getInt8(o);return x===0x7f?null:x}
    case 0x83:{if(f.s!==2)return null;const x=v.getInt16(o,le);return x===0x7fff?null:x}
    case 0x84:case 0x8b:{if(f.s!==2)return null;const x=v.getUint16(o,le);return x===(t===0x8b?0:0xffff)?null:x}
    case 0x85:{if(f.s!==4)return null;const x=v.getInt32(o,le);return x===0x7fffffff?null:x}
    case 0x86:case 0x8c:{if(f.s!==4)return null;const x=v.getUint32(o,le);return x===(t===0x8c?0:0xffffffff)?null:x}
    case 0x88:{if(f.s!==4)return null;const x=v.getFloat32(o,le);return isFinite(x)?x:null}
    case 0x89:{if(f.s!==8)return null;const x=v.getFloat64(o,le);return isFinite(x)?x:null}}
  return null}
/* ---- de FIT a puntos de salida ---- */
const SC=180/2147483648;
function fitToAct(F){
  const pts=[],spd=[];
  for(const r of F.records){const ts=r[253];if(ts==null)continue;const la=r[0],lo=r[1];if(la==null||lo==null)continue;const lat=la*SC,lng=lo*SC;
    if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||(lat===0&&lng===0))continue;
    const alt=r[78]!=null?r[78]/5-500:r[2]!=null?r[2]/5-500:null,sp=r[73]!=null?r[73]/1000:r[6]!=null?r[6]/1000:null;
    pts.push([+lat.toFixed(6),+lng.toFixed(6),alt==null?null:Math.round(alt*10)/10,ts+FIT_EPOCH,r[3]??null,r[4]??null,r[7]??null]);spd.push(sp)}
  const S=F.sessions[0]||{},fid=F.files.find(x=>x[0]===4)||F.files[0]||{};
  /* curso (file_id.type 6): es una ruta, no una salida */
  if(F.files.some(x=>x[0]===6))return {route:true,pts:pts.map(p=>[p[0],p[1],p[2]]),name:''};
  const sub=S[6],sport=S[5]==null||S[5]===2?(sub===8||sub===9?'mtb':sub===11||sub===46?'gravel':'ruta'):null;
  return {pts,spd,sport,cycling:S[5]==null||S[5]===2,dev:{man:fid[1]??null,prod:fid[2]??null},srcId:'fit:'+(fid[3]??'')+':'+(fid[4]??(pts[0]?pts[0][3]:'')),
    sess:{dist:S[9]!=null?S[9]/100:null,timer:S[8]!=null?S[8]/1000:null,elapsed:S[7]!=null?S[7]/1000:null,asc:S[22]??null,desc:S[23]??null},ext:fitExt(F,S)}}
/* datos del equipo que no caben en los puntos (iGPSPORT, 2026-12-20): calorías, potencia normalizada, cadencia máx., temperatura y vueltas.
   Solo lo que trae el archivo (nada estimado); el archivo original queda guardado aparte (impRaw) con todas sus series */
function fitExt(F,S){const o={};if(S[11]!=null)o.kcal=S[11];if(S[34]!=null)o.np=S[34];if(S[19]!=null)o.cadMax=S[19];
  const tp=F.records.map(r=>r[13]).filter(v=>v!=null);if(S[57]!=null)o.tempAvg=S[57];else if(tp.length)o.tempAvg=Math.round(tp.reduce((a,b)=>a+b,0)/tp.length);
  if(S[58]!=null)o.tempMax=S[58];else if(tp.length)o.tempMax=Math.max(...tp);
  const L=F.laps.filter(l=>l[2]!=null||l[253]!=null).map(l=>{const x={start:((l[2]??l[253])+FIT_EPOCH)*1000};
    [['elapsed',7,1000],['moving',8,1000],['dist',9,100],['kcal',11,1],['hrAvg',15,1],['hrMax',16,1],['cadAvg',17,1],['cadMax',18,1],['pwAvg',19,1],['pwMax',20,1],['up',21,1],['dn',22,1]]
      .forEach(([k,f,d])=>{if(l[f]!=null)x[k]=Math.round(l[f]/d)});return x});
  if(L.length>1)o.laps=L;return o}
/* ---- GPX con horas (actividad, no ruta) ---- */
function gpxToAct(text){const x=new DOMParser().parseFromString(text,'application/xml');if(x.querySelector('parsererror'))throw new ImpErr('el GPX no se puede leer');
  let tp=[...x.getElementsByTagName('trkpt')];if(!tp.length)tp=[...x.getElementsByTagName('rtept')];const pts=[];const num=(el,n)=>{const e=el.getElementsByTagNameNS('*',n)[0];const v=e?parseFloat(e.textContent):NaN;return isFinite(v)?v:null};
  for(const el of tp){const lat=parseFloat(el.getAttribute('lat')),lng=parseFloat(el.getAttribute('lon')),te=el.getElementsByTagName('time')[0];if(!isFinite(lat)||!isFinite(lng))continue;
    const t=te?Date.parse(te.textContent):NaN;if(!isFinite(t))continue;const e=el.getElementsByTagName('ele')[0];
    pts.push([+lat.toFixed(6),+lng.toFixed(6),e&&isFinite(parseFloat(e.textContent))?Math.round(parseFloat(e.textContent)*10)/10:null,Math.round(t/1000),num(el,'hr')??num(el,'heartrate')??num(el,'HeartRateBpm'),num(el,'cad')??num(el,'cadence')??num(el,'Cadence'),num(el,'power')??num(el,'PowerInWatts')??num(el,'watts')])}
  const nm=x.querySelector('trk > name, rte > name, metadata > name');
  /* sin horas: es una ruta (planificada), no una salida */
  if(!pts.length&&tp.length){const R=tp.map(el=>{const e=el.getElementsByTagName('ele')[0],v=e?parseFloat(e.textContent):NaN;return [+el.getAttribute('lat'),+el.getAttribute('lon'),isFinite(v)?Math.round(v*10)/10:null]}).filter(p=>isFinite(p[0])&&isFinite(p[1]));
    return {route:true,pts:R,name:nm?nm.textContent.trim():''}}
return {pts,spd:pts.map(()=>null),sport:null,cycling:true,dev:null,srcId:null,name:nm?nm.textContent.trim():'',sess:{}}}
/* misma salida: inicio ±2 min y distancia ±5 % (criterio común con Strava) */
function rideDup(all,startMs,dist){return all.find(r=>r.done&&r.act&&r.act.start&&Math.abs(r.act.start-startMs)<=120000&&Math.abs((r.act.dist||0)-dist)<=Math.max(r.act.dist||0,dist)*.05)}
/* arma la salida (misma forma que una grabada con la app) */
function actRide(A,fname){const P0=A.pts.slice().sort((a,b)=>a[3]-b[3]);const P=[];for(const p of P0){const q=P[P.length-1];if(q&&q[3]===p[3])continue;P.push(p)}/* sin horas repetidas */
  if(P.length<2)throw new ImpErr('el archivo no trae recorrido GPS (¿salida en rodillo?): por ahora no se importa');
  impZeroAlt(P);
  let dist=0,mov=0,vmax=0;const hr=[],cd=[],pw=[];
  /* en movimiento: tramo con velocidad media ≥ 3,6 km/h. Los equipos graban cada 1–60 s (grabación inteligente): no se descartan los tramos
     largos como en la grabación del teléfono (1 s); una detención con pausa automática queda como tramo largo y lento, y no cuenta */
  for(let i=1;i<P.length;i++){const st=hav(P[i-1],P[i]),dt=P[i][3]-P[i-1][3];if(st<Math.max(250,dt*30))dist+=st;
    if(dt>0&&dt<=900&&st/dt>=1&&st/dt<30)mov+=dt;if(A.spd[i]!=null&&A.spd[i]<30&&A.spd[i]>vmax)vmax=A.spd[i]}
  if(!vmax)for(let i=3;i<P.length;i++){const dt=P[i][3]-P[i-3][3];if(dt>0&&dt<=20){let s=0;for(let j=i-2;j<=i;j++)s+=hav(P[j-1],P[j]);const v=s/dt;if(v<30&&v>vmax)vmax=v}}
  P.forEach((p,i)=>{if(p[4])hr.push(p[4]);const mv=i&&(A.spd[i]!=null?A.spd[i]>=0.8:true);if(mv&&p[5])cd.push(p[5]);if(mv&&p[6]!=null)pw.push(p[6])});
  const S=A.sess,D=S.dist!=null&&S.dist>0?S.dist:dist,M=S.timer!=null&&S.timer>0?Math.min(S.timer,P[P.length-1][3]-P[0][3]):mov,avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;
  const pts=P.length>2500?thinIdx(P.length,2500).map(i=>P[i]):P,start=P[0][3]*1000,d=new Date(start);
  const act={dist:Math.round(D),moving:Math.round(M),elapsed:Math.round(S.elapsed!=null?S.elapsed:P[P.length-1][3]-P[0][3]),up:Math.round(S.asc||0),max:Math.round(vmax*36)/10,start,
    hrAvg:avg(hr),hrMax:hr.length?Math.max(...hr):null,cadAvg:avg(cd),pwAvg:avg(pw),pwMax:pw.length?Math.max(...pw):null,pts,upv:2,src:'archivo',impV:IMP_V,srcFile:fname||'',...(A.srcId?{srcId:A.srcId}:{}),...(A.dev?{dev:A.dev}:{})};
  /* desnivel: el que midió el equipo (barómetro, datos limpios; el suavizado pensado para el GPS del teléfono lo subestima), como en la
     importación de Strava; si el archivo no lo trae, se calcula como en una salida grabada (gpsGain) */
  /* desnivel − del MISMO origen que el + (BUG-003): total_descent del equipo, o el mismo cálculo (barómetro / GPS). Sin él, el motor lo deduce */
  if(S.asc!=null&&S.asc>0){act.upSrc='equipo';if(S.desc!=null&&S.desc>=0){act.dn=Math.round(S.desc);act.dnSrc='equipo'}}
  else if(impCleanAlt(P)&&P.filter(p=>p[2]!=null).length>=P.length*.6){const g=gainOf(P.map(p=>p[2]),0.4);act.up=Math.round(g.up);act.dn=Math.round(g.dn);act.upSrc=act.dnSrc='barómetro'}/* todos los puntos, antes de reducirlos a 2.500 */
  else{const g=gpsGain(pts);if(g){act.up=Math.round(g.up);act.dn=Math.round(g.dn);act.dnSrc='calculado'}act.upSrc='calculado'}
  if(A.ext)Object.assign(act,A.ext);
  if(!act.cadMax&&cd.length)act.cadMax=Math.max(...cd);
  const sp=A.sport&&SPORTS[A.sport]?A.sport:'ruta';
  return {id:'imp-'+Date.now().toString(36)+rnd(3),name:A.name||('Salida '+d.getDate()+'/'+(d.getMonth()+1)),date:ymd(d),time:pad(d.getHours())+':'+pad(d.getMinutes()),
    spd:SPORTS[sp].v,notes:'',sport:sp,done:true,wps:[],imported:true,src:'archivo',track:pts.map(p=>[p[0],p[1],p[2]]),seg:[],samples:[],km:act.dist/1000,up:act.up,act}}
/* ruta planificada a partir de puntos [lat, lng, alt]: misma forma que «Guardar ruta» (sin fecha); si trae altura, perfil y subida,
   si no, la altura se calcula al abrirla en Planificar (openRide → buildSamples) */
function routeRide(R,fname){const P=R.pts.filter((p,i)=>!i||p[0]!==R.pts[i-1][0]||p[1]!==R.pts[i-1][1]).map(p=>p.slice());if(P.length<2)throw new ImpErr('el archivo no trae puntos de ruta');impZeroAlt(P);
  const idx=thinIdx(P.length,3000),T=idx.map(i=>[+P[i][0].toFixed(5),+P[i][1].toFixed(5),P[i][2]==null?null:Math.round(P[i][2])]);
  let d=0;const smp=[];for(let i=0;i<T.length;i++){if(i)d+=hav(T[i-1],T[i]);smp.push({d:Math.round(d),lat:T[i][0],lng:T[i][1],e:T[i][2]})}
  const conE=smp.every(p=>p.e!=null),up=conE?Math.round(gainOf(smp.map(p=>p.e),GAIN_TH).up):0,nm=R.name||String(fname||'').replace(/\.[^.]+$/,'')||'Ruta importada';
  return {id:Date.now().toString(36)+rnd(3),name:nm,date:'',time:'',spd:SPORTS.ruta.v,notes:'',sport:'ruta',done:false,wps:[],imported:true,
    track:T,seg:[],samples:conE?smp:[],km:d/1000,up}}
/* misma ruta: planificada, distancia ±2 % e inicio y final a menos de 100 m */
function routeDup(all,r){const a=r.track,A0=a[0],A1=a[a.length-1];return all.find(x=>!x.done&&x.track&&x.track.length>1&&Math.abs((+x.km||0)-r.km)<=Math.max(+x.km||0,r.km)*.02&&hav(x.track[0],A0)<100&&hav(x.track[x.track.length-1],A1)<100)}
/* lee un archivo (FIT o GPX) y devuelve la salida armada */
async function actFromFile(f,b0){const buf=b0||new Uint8Array(await f.arrayBuffer());
  if(buf.length>=12&&String.fromCharCode(buf[8],buf[9],buf[10],buf[11])==='.FIT'){const A=fitToAct(fitRead(buf));if(A.route)return {A,r:routeRide(A,f.name)};if(!A.cycling)A.notBike=true;return {A,r:actRide(A,f.name)}}
  const txt=new TextDecoder().decode(buf.subarray(0,Math.min(buf.length,4096)));
  if(/<gpx[\s>]/i.test(txt)){const A=gpxToAct(new TextDecoder().decode(buf));return {A,r:A.route?routeRide(A,f.name):actRide(A,f.name)}}
  if(/<TrainingCenterDatabase/i.test(txt))throw new ImpErr('los archivos TCX aún no se importan: exporta la salida en FIT o GPX');
  throw new ImpErr('no es un archivo FIT ni GPX')}
/* huella del archivo original (SHA-256; FNV-1a si el navegador no tiene crypto.subtle): reconoce el mismo archivo aunque cambie de nombre */
async function impHash(buf){try{if(window.crypto&&crypto.subtle){const h=await crypto.subtle.digest('SHA-256',buf);return 'sha256:'+[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}}catch(e){}
  let h=0x811c9dc5;for(let i=0;i<buf.length;i++){h^=buf[i];h=Math.imul(h,0x01000193)>>>0}return 'fnv:'+buf.length+':'+h.toString(16)}
/* archivo original de una salida importada (todas sus series, vueltas y sensores, sin reducir a 2.500 puntos): IndexedDB 'raw:<id de la salida>'.
   Si no se puede guardar, la salida queda igual (el resumen y los puntos ya están en la salida) */
const RAW_MAX=15e6;
async function impRaw(id,buf){if(!buf||buf.length>RAW_MAX)return false;try{return await IDB.set('raw:'+id,buf)}catch(e){return false}}
async function impRawGet(id){try{return await IDB.get('raw:'+id)||null}catch(e){return null}}
/* importa uno o varios archivos; devuelve el resumen.
   o.meta(f) → campos extra de la salida (p. ej. {igps:<id de iGPSPORT>, via:'igpsport'}); o.auto: sin preguntas (sincronización en segundo plano:
   lo que no es bicicleta se omite y queda en res.omitidas). Sin duplicados por: id de origen (igps), huella del archivo, srcId del FIT, inicio y distancia */
async function importActs(files,o={}){const res={nuevas:[],rutas:[],repetidas:[],actualizadas:[],errores:[],omitidas:[]};
  for(const f of files){try{const buf=new Uint8Array(await f.arrayBuffer()),M=o.meta?o.meta(f)||{}:{},h=await impHash(buf);
      const {A,r}=await actFromFile(f,buf);const all=load();
      if(!A.route){r.act.fitHash=h;Object.assign(r.act,M);
        /* ya estaba (id de iGPSPORT o mismo archivo), salvo que se haya importado con un cálculo anterior: esa se actualiza más abajo */
        const dupX=(M.igps&&all.find(x=>x.act&&x.act.igps===M.igps))||all.find(x=>x.act&&x.act.fitHash===h);
        if(dupX&&!(dupX.act.src==='archivo'&&(dupX.act.impV||1)<IMP_V)){res.repetidas.push({f:f.name,r:dupX});continue}}
      if(A.route){const same=routeDup(all,r);if(same){res.repetidas.push({f:f.name,r:same});continue}
        if(!await storeNow([...all,r]))throw new ImpErr('no se pudo guardar en el teléfono');res.rutas.push(r);continue}
      const same=(r.act.igps&&all.find(x=>x.act&&x.act.igps===r.act.igps))||(r.act.fitHash&&all.find(x=>x.act&&x.act.fitHash===r.act.fitHash))||(r.act.srcId&&all.find(x=>x.act&&x.act.srcId===r.act.srcId))||rideDup(all,r.act.start,r.act.dist);
      /* importada antes con un cálculo anterior: se actualiza (mismo id; se conservan nombre editado, descripción, esfuerzo y fecha) */
      if(same&&same.act&&same.act.src==='archivo'&&(same.act.impV||1)<IMP_V){const i=all.findIndex(x=>x.id===same.id);
        const upd={...same,act:{...r.act},track:r.track,km:r.km,up:r.up,sport:same.sport||r.sport};const L=all.slice();L[i]=upd;
        if(!await storeNow(L))throw new ImpErr('no se pudo guardar en el teléfono');await impRaw(upd.id,buf);res.actualizadas.push(upd);continue}
      if(same){res.repetidas.push({f:f.name,r:same});continue}
      if(A.notBike&&(o.auto||!confirm(`«${f.name}» no es una salida en bicicleta según el archivo. ¿Importarla igual?`))){if(o.auto)res.omitidas.push({f:f.name,m:'no es una salida en bicicleta'});continue}
      if(!await storeNow([...all,r]))throw new ImpErr('no se pudo guardar en el teléfono');await impRaw(r.id,buf);res.nuevas.push(r)}
    catch(e){res.errores.push({f:f.name,m:e instanceof ImpErr?e.message:'no se pudo leer ('+(e&&e.message||e)+')'})}}
  if(res.nuevas.length||res.rutas.length||res.actualizadas.length){renderRides();try{buildPace();renderPace();checkGoals()}catch(e){}}
  return res}
function importMsg(R){const p=[];if(R.nuevas.length)p.push(R.nuevas.length===1?'Salida importada: '+R.nuevas[0].name:R.nuevas.length+' salidas importadas');
  if(R.actualizadas.length)p.push(R.actualizadas.length===1?`Salida actualizada con el cálculo corregido: «${R.actualizadas[0].name}»`:R.actualizadas.length+' salidas actualizadas con el cálculo corregido');
  if(R.rutas.length)p.push(R.rutas.length===1?'Ruta guardada en Planificadas: '+R.rutas[0].name:R.rutas.length+' rutas guardadas en Planificadas');
  if(R.repetidas.length)p.push(R.repetidas.length===1?`Ya estaba: «${R.repetidas[0].r.name}»${R.repetidas[0].r.date?' ('+R.repetidas[0].r.date.split('-').reverse().slice(0,2).join('/')+')':''}, no se duplicó`:R.repetidas.length+' ya estaban (no se duplicaron)');
  if(R.errores.length)p.push(R.errores.length===1?`«${R.errores[0].f}»: ${R.errores[0].m}`:R.errores.length+' archivos con problemas: '+R.errores.map(e=>`«${e.f}» ${e.m}`).join('; '));
  if(R.omitidas&&R.omitidas.length)p.push(R.omitidas.length+' omitidas (no son de bicicleta)');
  return p.join(' · ')||'No se importó nada'}
$('#tlImp').onclick=$('#plImp').onclick=()=>$('#actFile').click();
$('#actFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;toast('Importando…');
  const R=await importActs(fs);toast(importMsg(R));const one=R.nuevas.length+R.rutas.length+R.actualizadas.length===1&&!R.errores.length?(R.nuevas[0]||R.rutas[0]||R.actualizadas[0]):null;if(one)viewRide(one.id)};
