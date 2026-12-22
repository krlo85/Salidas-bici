/* BiciCleteam · fotos georreferenciadas y cámara en navegación
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- fotos georreferenciadas (como Komoot): se toman en la salida o se agregan desde la galería, quedan en la ruta y salen en el vuelo 3D ---- */
let PHOTOS=[];const photoURL={};
IDB.del=async function(k){const d=await this.open();return new Promise((ok,ko)=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=()=>ok(true);t.onerror=()=>ko(t.error)})};
async function photosLoad(){try{PHOTOS=(useIDB&&await IDB.get('photos'))||[]}catch(e){PHOTOS=[]}drawPhotos()}
const photosSave=()=>useIDB?IDB.set('photos',PHOTOS):Promise.resolve();
async function photoBlob(id){try{return await IDB.get('photo:'+id)}catch(e){return null}}
async function photoSrc(id){if(photoURL[id])return photoURL[id];const b=await photoBlob(id);return b?(photoURL[id]=URL.createObjectURL(b)):''}
/* lee del JPEG la ubicación GPS y la hora en que se tomó (EXIF) */
function exifInfo(buf){
  const v=new DataView(buf);if(v.getUint16(0)!==0xFFD8)return {};let o=2;
  while(o<v.byteLength-4){const m=v.getUint16(o),L=v.getUint16(o+2);if(m===0xFFE1&&v.getUint32(o+4)===0x45786966){
      const T=o+10,le=v.getUint16(T)===0x4949,u16=p=>v.getUint16(T+p,le),u32=p=>v.getUint32(T+p,le);
      const ifd=(p)=>{const n=u16(p),r={};for(let i=0;i<n;i++){const e=p+2+i*12;r[u16(e)]={ty:u16(e+2),n:u32(e+4),off:e+8}}return r};
      const rat=(e,k)=>{const p=u32(e.off)+k*8;return u32(p)/(u32(p+4)||1)},str=e=>{let s='';const p=e.n>4?u32(e.off):e.off;for(let i=0;i<e.n-1;i++)s+=String.fromCharCode(v.getUint8(T+p+i));return s};
      const I0=ifd(u32(4)),out={};
      if(I0[0x8825]){const G=ifd(u32(I0[0x8825].off));if(G[2]&&G[4]){const dms=e=>rat(e,0)+rat(e,1)/60+rat(e,2)/3600;
          out.lat=dms(G[2])*(G[1]&&str(G[1])==='S'?-1:1);out.lng=dms(G[4])*(G[3]&&str(G[3])==='W'?-1:1)}}
      if(I0[0x8769]){const E=ifd(u32(I0[0x8769].off)),dt=E[0x9003]||E[0x9004];if(dt){const s=str(dt).match(/(\d+):(\d+):(\d+) (\d+):(\d+):(\d+)/);if(s)out.t=new Date(+s[1],s[2]-1,+s[3],+s[4],+s[5],+s[6]).getTime()/1000}}
      return out}
    if(m===0xFFDA)break;o+=2+L}
  return {}}
/* si la foto no trae GPS, la ubica por la hora en una salida grabada */
function placeByTime(t){
  for(const r of load()){const P=r.act&&r.act.pts;if(!P||P.length<2||t<P[0][3]-60||t>P[P.length-1][3]+60)continue;
    let best=P[0];for(const p of P)if(Math.abs(p[3]-t)<Math.abs(best[3]-t))best=p;return {lat:best[0],lng:best[1]}}
  return null}
/* achica la foto (máx. 1600 px) para no llenar el teléfono */
async function shrinkPhoto(file){
  const bm=await createImageBitmap(file),s=Math.min(1,1600/Math.max(bm.width,bm.height)),cv=document.createElement('canvas');
  cv.width=Math.round(bm.width*s);cv.height=Math.round(bm.height*s);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);bm.close&&bm.close();
  return {blob:await new Promise(r=>cv.toBlob(r,'image/jpeg',.82)),w:cv.width,h:cv.height}}
async function addPhoto(file,pos,extra){
  if(!useIDB){toast('Este navegador no permite guardar fotos');return false}
  let info={};try{info=exifInfo(await file.slice(0,262144).arrayBuffer())}catch(e){}
  let at=pos||(info.lat!=null?{lat:info.lat,lng:info.lng}:null),how=pos?'gps':info.lat!=null?'exif':'';
  if(!at&&info.t){at=placeByTime(info.t);if(at)how='hora'}
  if(!at)return false;
  const {blob,w,h}=await shrinkPhoto(file),id=Date.now().toString(36)+rnd(4);
  await IDB.set('photo:'+id,blob);PHOTOS.push({id,lat:+at.lat.toFixed(6),lng:+at.lng.toFixed(6),t:(extra&&extra.t)||info.t||Math.round(Date.now()/1000),w,h,how:extra&&extra.rid?'hora':how,...(extra&&extra.rid?{rid:extra.rid}:{})});await photosSave();return true}
/* fotos que quedan sobre la ruta actual, ordenadas por km */
function routePhotos(){if(track.length<2)return [];const c=tcum();return PHOTOS.map(p=>{const pr=projTrack([p.lat,p.lng]);return pr&&pr.off<=120?{...p,d:pr.d}:null}).filter(Boolean).sort((a,b)=>a.d-b.d)}
const photoG=L.layerGroup().addTo(map);
async function drawPhotos(){photoG.clearLayers();if(document.body.classList.contains('nav'))return;
  for(const p of routePhotos()){const src=await photoSrc(p.id);if(!src)continue;
    L.marker([p.lat,p.lng],{zIndexOffset:500,icon:L.divIcon({className:'',iconSize:[46,46],iconAnchor:[23,23],html:`<div class="phm" style="background-image:url(${src})"></div>`})})
      .on('click',e=>{L.DomEvent.stopPropagation(e);openPhoto(p.id)}).addTo(photoG)}
  const n=routePhotos().length;$('#phCount').textContent=n?`${n} foto${n>1?'s':''} en esta ruta`:''}
let phOpen=null;
async function openPhoto(id){const p=PHOTOS.find(x=>x.id===id);if(!p)return;phOpen=id;$('#phImg').src=await photoSrc(id);
  const r=routePhotos().find(x=>x.id===id),dt=new Date(p.t*1000);
  $('#phTxt').textContent=(r?'km '+nf(r.d/1000,1)+' · ':'')+dt.toLocaleDateString('es-CL',{day:'numeric',month:'short'})+' '+pad(dt.getHours())+':'+pad(dt.getMinutes())+(p.how==='hora'?' · ubicada por la hora de la salida':'');
  $('#mPhoto').hidden=false}
$('#phClose').onclick=()=>$('#mPhoto').hidden=true;
$('#phDel').onclick=async()=>{if(!phOpen||!confirm('¿Borrar esta foto? No se puede deshacer.'))return;
  PHOTOS=PHOTOS.filter(x=>x.id!==phOpen);await photosSave();try{await IDB.del('photo:'+phOpen)}catch(e){}if(photoURL[phOpen]){URL.revokeObjectURL(photoURL[phOpen]);delete photoURL[phOpen]}
  $('#mPhoto').hidden=true;drawPhotos();toast('Foto borrada')};
/* desde la galería: usan su GPS o la hora para ubicarse */
$('#bPhotos').onclick=()=>$('#phFile').click();
$('#phFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;let ok=0,no=0;toast('Agregando fotos…');
  for(const f of fs){try{(await addPhoto(f))?ok++:no++}catch(err){no++}}
  drawPhotos();const on=routePhotos().length;
  toast((ok?`${ok} foto${ok>1?'s':''} agregada${ok>1?'s':''}`:'No se agregaron fotos')+(no?` · ${no} sin ubicación (activa la ubicación en la cámara)`:'')+(ok&&!on?' · ninguna cae sobre esta ruta':''))};
/* en la navegación: foto con la cámara, ubicada donde vas */

$('#camFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  const p=nav&&nav.last?{lat:nav.last.p[0],lng:nav.last.p[1]}:null;
  try{(await addPhoto(f,p))?toast('📷 Foto guardada en la ruta'):toast('La foto no tiene ubicación')}catch(err){toast('No se pudo guardar la foto')}};
/* fotos en el vuelo 3D: al pasar por cada una, la cámara se detiene y la muestra */
const PH_T=3.4;
function flyPhoto(pz){
  const c=fly.ctx,W=FLY_W,H=FLY_H,k=pz.t,a=Math.max(0,Math.min(1,k/.45,(PH_T-k)/.45)),im=pz.p.bm;if(!im)return;
  c.save();c.globalAlpha=a;c.fillStyle='#000000a0';c.fillRect(0,0,W,H);
  const s=Math.min(600/im.width,720/im.height)*(.9+.1*a),w=im.width*s,h=im.height*s,x=(W-w)/2,y=(H-h)/2-40;
  c.fillStyle='#fff';c.beginPath();c.roundRect(x-10,y-10,w+20,h+20,18);c.fill();c.drawImage(im,x,y,w,h);
  c.fillStyle='#fff';c.font='700 34px Satoshi,sans-serif';c.textAlign='center';c.textBaseline='alphabetic';
  c.fillText('Foto · km '+nf(pz.p.d/1000,1),W/2,y+h+62);c.restore()}
/* ---- fotos de una salida terminada: se ubican por la hora en que se tomaron (o por su GPS) ---- */
let photoRide=null;
function rideAtTime(r,t){const P=r.act&&r.act.pts;if(!P||P.length<2||t==null)return null;if(t<P[0][3]-600||t>P[P.length-1][3]+600)return null;
  let i=0;while(i<P.length-1&&P[i+1][3]<=t)i++;const a=P[i],b=P[Math.min(i+1,P.length-1)],k=b[3]>a[3]?Math.max(0,Math.min(1,(t-a[3])/(b[3]-a[3]))):0;return {lat:a[0]+(b[0]-a[0])*k,lng:a[1]+(b[1]-a[1])*k}}
async function addRidePhotos(rid,files){
  const r=load().find(x=>x.id===rid);if(!r||!r.act)return;let ok=0,no=0;toast('Agregando fotos…');
  for(const f of files){try{let info={};try{info=exifInfo(await f.slice(0,262144).arrayBuffer())}catch(e){}
      let pos=rideAtTime(r,info.t),t=info.t;
      if(!pos&&info.lat!=null){pos={lat:info.lat,lng:info.lng};const P=r.act.pts;let bi=0;P.forEach((q,i)=>{if(hav(q,[info.lat,info.lng])<hav(P[bi],[info.lat,info.lng]))bi=i});t=P[bi][3]}
      if(!pos){no++;continue}(await addPhoto(f,pos,{rid,t}))?ok++:no++}catch(e){no++}}
  renderRides();toast((ok?`📷 ${ok} foto${ok>1?'s':''} agregada${ok>1?'s':''} a la salida`:'No se agregaron fotos')+(no?` · ${no} no son de esta salida (ni por hora ni por GPS)`:''))}
$('#phRideFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(fs.length&&photoRide)await addRidePhotos(photoRide,fs);photoRide=null};

/* ---- panel de cámara dentro de la navegación: foto sin salir de la app, la navegación sigue detrás ---- */
let camStream=null;
async function camOpen(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return $('#camFile').click();
  try{camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false})}
  catch(e){camStream=null;toast(e&&e.name==='NotAllowedError'?'Permite la cámara para BiciCleteam (o usa la cámara del teléfono)':'Se abre la cámara del teléfono');return $('#camFile').click()}
  const v=$('#camVid');v.srcObject=camStream;await v.play().catch(()=>{});$('#camPanel').hidden=false}
function camClose(){$('#camPanel').hidden=true;if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}$('#camVid').srcObject=null}
async function camShoot(){
  const v=$('#camVid');if(!v.videoWidth)return;const cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;cv.getContext('2d').drawImage(v,0,0);
  const fl=$('#camFlash');fl.classList.remove('on');void fl.offsetWidth;fl.classList.add('on');try{navigator.vibrate&&navigator.vibrate(40)}catch(e){}
  const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9)),f=new File([blob],'foto.jpg',{type:'image/jpeg'});
  const p=nav&&nav.last?{lat:nav.last.p[0],lng:nav.last.p[1]}:null;if(!p)return toast('Todavía no hay señal GPS para ubicar la foto');
  try{if(await addPhoto(f,p)){const n=PHOTOS.filter(x=>nav&&nav.rec&&x.t>=nav.rec.startT/1000).length;$('#camCount').textContent=n?n+' en esta salida':'';toast('📷 Foto guardada'+(nav&&!nav.free?' · km '+nf(nav.d/1000,1):''))}}catch(e){toast('No se pudo guardar la foto')}}
$('#nCam').onclick=camOpen;let lastSavedRide=null;$('#mdClose').onclick=()=>$('#mDone').hidden=true;$('#mdPh').onclick=()=>{$('#mDone').hidden=true;photoRide=lastSavedRide;$('#phRideFile').click()};$('#md3d').onclick=()=>{$('#mDone').hidden=true;flyFit();openFly(lastSavedRide)};$('#camShot').onclick=camShoot;$('#camX').onclick=camClose;
$('#flyPlay').onclick=flyPlay;$('#flyRec').onclick=flyRecord;$('#flyX').onclick=closeFly;
function flyFit(){const s=Math.min(innerWidth/720,(innerHeight-76)/1280);$('#flyStage').style.transform='translateY(-38px) scale('+s+')'}
addEventListener('resize',()=>{if(!$('#fly').hidden)flyFit()});
$('#bFly').onclick=$('#shFly').onclick=()=>{$('#mShare').hidden=true;flyFit();openFly()};

$('#shCopy').onclick=async()=>{if(!await shareGo())return;try{await navigator.clipboard.writeText(share.link);toast('Link copiado')}catch(e){$('#shLink').select();toast('Mantén presionado el link para copiarlo')}};
$('#shMore').onclick=async()=>{if(!await shareGo())return;
  try{if(CAP)await NP.Share.share({title:'Ruta BiciCleteam',text:share.text});else if(navigator.share)await navigator.share({title:'Ruta BiciCleteam',text:share.text});else{await navigator.clipboard.writeText(share.text);toast('Texto copiado')}}catch(e){}};
async function readShared(){
  const h=location.hash.slice(1);
  if(h.startsWith('live=')){const [id,k]=h.slice(5).split('.');if(id&&k)openLiveView(id,k);return}
  if(!h.startsWith('r='))return;
  const ps=new URLSearchParams(h),r=ps.get('r'),g=ps.get('g');
  try{history.replaceState(null,'',location.pathname)}catch(e){}
  try{const o=JSON.parse(await unpackStr(r));
    editId=null;$('#fName').value=o.n||'';updEditUI();if(o.d)$('#fDate').value=o.d;if(o.h)$('#fTime').value=o.h;shWhen=o.d?{d:o.d,h:o.h||'08:00'}:null;wxWhenTx();$('#fNotes').value=o.o||'';
    if(SPORTS[o.s]){sport=o.s;$('#fSpd').value=SPORTS[sport].v;renderSports()}
    run++;hist=[];
    if(o.w){wps=o.w.map(a=>({lat:a[0],lng:a[1],name:a[2]||''}));imported=false;drawMarkers();recompute()}
    else if(o.t){wps=[];imported=true;track=o.t.map(p=>[p[0],p[1],null]);seg=[];segRaw=[];drawMarkers();buildSamples(++run)}
    const pts=o.w?o.w:o.t;map.fitBounds(L.latLngBounds(pts.map(p=>[p[0],p[1]])),{padding:[40,40]});showTab('plan');
    const bn=$('#shBanner');bn.hidden=false;
    bn.innerHTML=`<b>Ruta compartida</b><div class="note" style="margin:2px 0 0">${esc(o.n||'Salida')}${o.d?' · '+esc(o.d.split('-').reverse().join('/'))+' '+esc(o.h||''):''}${o.o?' · '+esc(o.o):''}</div>
      ${g?`<div class="row" style="margin-top:10px"><input id="jnName" placeholder="Tu nombre" value="${esc(localStorage.getItem('salidas-bici-nombre')||'')}"><button class="pri" id="jnGo" style="flex:0 0 auto">Unirme al grupo en vivo</button></div>`:''}
      ${o.d?`<button id="bnCal" style="margin-top:10px">${ic('calendar')} Agregar al calendario</button>`:''}
      <button id="bnClose" class="x" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>`;
    $('#bnClose').onclick=()=>bn.hidden=true;
    if(o.d)$('#bnCal').onclick=()=>{const S=stats();if(!S.D)return toast('Espera a que la ruta termine de cargar');calOpen({name:o.n||'Salida en bici',date:o.d,time:o.h,km:S.D/1000,up:S.up,h:planHours(S),notes:o.o,ini:pts[0].slice(0,2)},(CAP?WEB_URL:location.origin+location.pathname)+'#r='+r)};
    if(g){const [gid,gk]=g.split('.');$('#jnGo').onclick=async()=>{const n=$('#jnName').value.trim();if(!n)return toast('Escribe tu nombre');try{localStorage.setItem('salidas-bici-nombre',n)}catch(e){}await joinGroup(gid,gk,n);bn.hidden=true;toast('Te uniste al grupo')}}
  }catch(e){toast('El link de la ruta no es válido')}
}

