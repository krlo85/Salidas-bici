/* BiciCleteam · vuelo 3D (MapLibre, carga diferida)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- 15 · vuelo 3D de la ruta (como Relive o el 3D de Strava): imagen satelital sobre el relieve, se puede grabar como video ---- */
const FLY_W=720,FLY_H=1280;let fly=null;
function flyLib(){
  if(window.maplibregl)return Promise.resolve();
  if(!document.querySelector('link[data-ml]')){const l=document.createElement('link');l.rel='stylesheet';l.href='vendor/maplibre/maplibre-gl.css';l.dataset.ml=1;document.head.append(l)}
  return loadScript('vendor/maplibre/maplibre-gl.js')}
function flyPath(src){src=src||track;
  const idx=thinIdx(src.length,4000),P=idx.map(i=>src[i]),c=cum(P);return {P,c,D:c[c.length-1]}}
/* datos para el vuelo: de la ruta planificada o de una salida terminada (con su velocidad, pulso y hora reales) */
function flySource(rid){
  if(!rid){const n=samples.length,hasE=n>1&&samples.every(p=>p.e!=null);
    return {pts:track,name:$('#fName').value.trim()||'Salida en bici',prof:hasE?samples.map(p=>({d:p.d,e:p.e})):null,
      info:d=>hasE?{el:eAtD(d),gr:gradeAvg(d,150)}:{},photos:routePhotos()}}
  const r=load().find(x=>x.id===rid),A=r&&r.act;if(!A||!A.pts||A.pts.length<2)return null;const P=A.pts,cd=cum(P);
  /* velocidad suavizada (±15 s) en cada punto */
  const v=P.map((p,i)=>{let a=i,b=i;while(a>0&&p[3]-P[a-1][3]<=15)a--;while(b<P.length-1&&P[b+1][3]-p[3]<=15)b++;if(a===b){a=Math.max(0,i-1);b=Math.min(P.length-1,i+1)}const dt=P[b][3]-P[a][3];return dt>0?(cd[b]-cd[a])/dt*3.6:0});
  const at=d=>{let lo=0,hi=cd.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(cd[m]<=d)lo=m;else hi=m}return lo};
  const hasE=P.filter(p=>p[2]!=null).length>P.length*.6,hasHr=P.some(p=>p[4]);
  const prof=hasE?thinIdx(P.length,500).map(i=>({d:cd[i],e:P[i][2]})).filter(x=>x.e!=null):null;
  const eAt=d=>{const i=at(d);for(let k=i;k>=0;k--)if(P[k][2]!=null)return P[k][2];return null};
  return {pts:P.map(p=>[p[0],p[1]]),name:r.name,prof,ride:true,
    info:d=>{const i=at(d),t=new Date(P[i][3]*1000),e0=eAt(Math.max(0,d-150)),e1=eAt(d+150);
      return {el:eAt(d),gr:e0!=null&&e1!=null?(e1-e0)/300*100:null,spd:v[i],hr:hasHr?P[i][4]:null,clock:pad(t.getHours())+':'+pad(t.getMinutes())}},
    photos:ridePhotos(r).map(p=>{let bi=0;P.forEach((q,i)=>{if(Math.abs(q[3]-p.t)<Math.abs(P[bi][3]-p.t))bi=i});return {...p,d:cd[bi]}}).sort((a,b)=>a.d-b.d)}}
function flyPt(F,d){const c=F.c,P=F.P;d=Math.max(0,Math.min(F.D,d));let lo=0,hi=c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(c[m]<=d)lo=m;else hi=m}
  const t=c[hi]>c[lo]?(d-c[lo])/(c[hi]-c[lo]):0;return [P[lo][0]+(P[hi][0]-P[lo][0])*t,P[lo][1]+(P[hi][1]-P[lo][1])*t]}
const angD=(a,b)=>((b-a+540)%360)-180;
async function openFly(rid){
  const SRC=flySource(rid);if(!SRC||SRC.pts.length<2)return toast(rid?'Esta salida no tiene recorrido grabado':'Primero arma la ruta');
  const ov=$('#fly');ov.hidden=false;flyMsg('Cargando el mapa 3D…');$('#flyPlay').disabled=$('#flyRec').disabled=true;
  try{await flyLib()}catch(e){flyMsg('No se pudo cargar el mapa 3D. Revisa tu conexión.');return}
  const F=flyPath(SRC.pts),gj={type:'Feature',properties:{},geometry:{type:'LineString',coordinates:F.P.map(p=>[p[1],p[0]])}};
  if(fly&&fly.map)fly.map.remove();
  const box=$('#flyMap');box.style.width=FLY_W+'px';box.style.height=FLY_H+'px';
  const map=new maplibregl.Map({container:box,interactive:false,attributionControl:false,pixelRatio:1,fadeDuration:0,
    canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true},preserveDrawingBuffer:true,maxPitch:75,
    style:{version:8,
      sources:{sat:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:18},
        dem:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:13},
        route:{type:'geojson',data:gj,lineMetrics:true},
        me:{type:'geojson',data:{type:'Point',coordinates:gj.geometry.coordinates[0]}}},
      layers:[{id:'sat',type:'raster',source:'sat',paint:{'raster-saturation':-.15,'raster-contrast':.08}},
        {id:'rc',type:'line',source:'route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#0b0d10','line-width':9,'line-opacity':.7}},
        {id:'rl',type:'line',source:'route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-width':5,'line-gradient':['step',['line-progress'],'#ff6a00',0.0001,'#ffffffcc']}},
        {id:'me',type:'circle',source:'me',paint:{'circle-radius':9,'circle-color':'#ff6a00','circle-stroke-color':'#fff','circle-stroke-width':3}}],
      terrain:{source:'dem',exaggeration:1.4},
      sky:{'sky-color':'#16243a','horizon-color':'#f4a261','fog-color':'#c9d6e3','sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.4}},
    bounds:[[Math.min(...F.P.map(p=>p[1])),Math.min(...F.P.map(p=>p[0]))],[Math.max(...F.P.map(p=>p[1])),Math.max(...F.P.map(p=>p[0]))]],fitBoundsOptions:{padding:120}});
  const zoom=Math.max(12.6,Math.min(14.8,14.4-Math.log2(Math.max(1,F.D/10000))*.55));
  /* duración: unos 20 s para rutas cortas, hasta 60 s para las largas */
  fly={map,F,zoom,T:Math.max(22,Math.min(60,16+F.D/1000*.7)),name:SRC.name,src:SRC,raf:0,rec:null,playing:false};
  fly.photos=[];for(const p of SRC.photos){try{const b=await photoBlob(p.id);if(b)fly.photos.push({...p,bm:await createImageBitmap(b)})}catch(e){}}
  fly.comp=$('#flyCv');fly.comp.width=FLY_W;fly.comp.height=FLY_H;fly.ctx=fly.comp.getContext('2d');
  map.on('error',()=>{});
  await new Promise(r=>map.once('load',r));
  /* precarga: recorre la ruta para bajar imagen y relieve antes de reproducir, así el video no se congela */
  const N=Math.min(40,Math.max(12,Math.round(F.D/1500)));
  for(let i=0;i<=N;i++){if($('#fly').hidden)return;const d=F.D*i/N,p=flyPt(F,d),q=flyPt(F,Math.min(F.D,d+600));
    map.jumpTo({center:[p[1],p[0]],zoom,pitch:62,bearing:bearing(p,q)});
    await Promise.race([new Promise(r=>map.once('idle',r)),new Promise(r=>setTimeout(r,2500))]);
    flyMsg(`Preparando el vuelo… ${Math.round(i/N*100)} %`);flyFrame(0,true)}
  flyMsg('');$('#flyPlay').disabled=$('#flyRec').disabled=false;flyPlay();
}
function flyMsg(t){const m=$('#flyMsg');m.textContent=t;m.hidden=!t}
/* posición de la cámara en el instante t (s): vista general, vuelo por la ruta y vista final */
function flyCam(t){
  const F=fly.F,A=2.5,B=3.5,run=fly.T-A-B;
  if(t<A){const p=flyPt(F,0),q=flyPt(F,Math.min(F.D,600)),k=t/A,e=k*k*(3-2*k);
    return {d:0,center:[p[1],p[0]],zoom:fly.zoom-2.2*(1-e),pitch:20+42*e,bearing:bearing(p,q)*e}}
  if(t<A+run){const k=(t-A)/run,d=F.D*(k<.5?2*k*k:1-(-2*k+2)**2/2),p=flyPt(F,d),look=Math.max(500,F.D*.02),q=flyPt(F,Math.min(F.D,d+look));
    let b=bearing(p,q);if(fly.brg==null)fly.brg=b;fly.brg=(fly.brg+angD(fly.brg,b)*.06+360)%360;
    return {d,center:[p[1],p[0]],zoom:fly.zoom,pitch:62,bearing:fly.brg}}
  const k=Math.min(1,(t-A-run)/B),e=k*k*(3-2*k),p=flyPt(F,F.D);
  return {d:F.D,center:[p[1],p[0]],zoom:fly.zoom-2.4*e,pitch:62-12*e,bearing:(fly.brg||0)+40*e}}
/* compone el cuadro: mapa 3D + datos encima (lo mismo que se graba en el video) */
function flyFrame(d,prep){
  const c=fly.ctx,W=FLY_W,H=FLY_H,F=fly.F;c.drawImage(fly.map.getCanvas(),0,0,W,H);
  let g=c.createLinearGradient(0,0,0,170);g.addColorStop(0,'#0b0d10d9');g.addColorStop(1,'#0b0d1000');c.fillStyle=g;c.fillRect(0,0,W,170);
  g=c.createLinearGradient(0,H-330,0,H);g.addColorStop(0,'#0b0d1000');g.addColorStop(.35,'#0b0d10cc');g.addColorStop(1,'#0b0d10f2');c.fillStyle=g;c.fillRect(0,H-330,W,330);
  c.textBaseline='alphabetic';c.textAlign='left';c.fillStyle='#ff7a1a';c.font='800 26px Satoshi,sans-serif';c.fillText('BICICLETEAM',36,58);
  c.fillStyle='#fff';let fs=42;c.font=`800 ${fs}px Satoshi,sans-serif`;while(c.measureText(fly.name).width>W-72&&fs>26){fs-=2;c.font=`800 ${fs}px Satoshi,sans-serif`}c.fillText(fly.name,36,58+fs+6);
  if(prep)return;
  const S=fly.src,I=S.info(d)||{},pr=S.prof,hasE=!!(pr&&pr.length>1),el=I.el,gr=I.gr;
  const cells=[['Recorrido',nf(d/1000,1)+' km']];if(S.ride)cells.push(['Velocidad',Math.round(I.spd||0)+' km/h']);if(el!=null)cells.push(['Altura',Math.round(el)+' m']);
  if(S.ride&&I.hr)cells.push(['Pulso',I.hr+' ppm']);else if(gr!=null)cells.push(['Pendiente',(gr>=0?'':'−')+nf(Math.abs(gr),1)+' %']);
  const cw=(W-72)/cells.length;cells.forEach(([l,v],i)=>{const x=36+i*cw;c.fillStyle='#9aa3ab';c.font='600 22px Satoshi,sans-serif';c.fillText(l,x,H-196);c.fillStyle='#fff';let f=cells.length>3?40:50;c.font='700 '+f+'px Satoshi,sans-serif';while(c.measureText(v).width>cw-10&&f>24){f-=2;c.font='700 '+f+'px Satoshi,sans-serif'}c.fillText(v,x,H-148)});
  if(S.ride&&I.clock){c.textAlign='right';c.fillStyle='#fff';c.font='700 34px Satoshi,sans-serif';c.fillText(I.clock,W-36,58);c.textAlign='left'}
  if(hasE&&el!=null){const samples=pr,n=pr.length;const X=36,Y=H-110,w=W-72,h=70,D=samples[n-1].d,es=samples.map(p=>p.e),lo=Math.min(...es),rg=Math.max(40,Math.max(...es)-lo),sx=v=>X+v/D*w,sy=e=>Y+h-(e-lo)/rg*h;
    c.beginPath();c.moveTo(X,Y+h);samples.forEach(p=>c.lineTo(sx(p.d),sy(p.e)));c.lineTo(X+w,Y+h);c.closePath();c.fillStyle='#ffffff26';c.fill();
    c.save();c.beginPath();c.rect(X,Y-4,Math.max(0,sx(d)-X),h+8);c.clip();c.beginPath();c.moveTo(X,Y+h);samples.forEach(p=>c.lineTo(sx(p.d),sy(p.e)));c.lineTo(X+w,Y+h);c.closePath();c.fillStyle='#ff6a00cc';c.fill();c.restore();
    c.beginPath();c.arc(sx(d),sy(el),7,0,7);c.fillStyle='#fff';c.fill()}
  c.fillStyle='#8a939d';c.font='500 16px Satoshi,sans-serif';c.textAlign='right';c.fillText('Imágenes © Esri · Relieve © Mapzen/AWS',W-24,H-18);
}
function flyTick(now){
  if(!fly||!fly.playing)return;const dt=fly.last==null?0:Math.min(.1,(now-fly.last)/1000);fly.last=now;
  if(fly.pause){fly.pause.t+=dt;if(fly.pause.t>=PH_T)fly.pause=null}else fly.vt+=dt;
  const t=fly.vt,cam=flyCam(Math.min(t,fly.T)),m=fly.map,nx=fly.photos[fly.pi];if(!fly.pause&&nx&&cam.d>=nx.d){fly.pause={t:0,p:nx};fly.pi++}
  m.jumpTo(cam);const p=flyPt(fly.F,cam.d);m.getSource('me').setData({type:'Point',coordinates:[p[1],p[0]]});
  m.setPaintProperty('rl','line-gradient',['step',['line-progress'],'#ff6a00',Math.max(.0001,Math.min(.9999,cam.d/fly.F.D)),'#ffffffcc']);
  flyFrame(cam.d);if(fly.pause)flyPhoto(fly.pause);
  if(t>=fly.T&&!fly.pause){fly.playing=false;$('#flyPlay').innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-refresh"/></svg> Ver de nuevo';if(fly.rec&&fly.rec.state==='recording')setTimeout(()=>fly.rec.stop(),300);return}
  fly.raf=requestAnimationFrame(flyTick)}
function flyPlay(){if(!fly)return;cancelAnimationFrame(fly.raf);fly.vt=0;fly.last=null;fly.pause=null;fly.pi=0;fly.brg=null;fly.playing=true;$('#flyPlay').innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-refresh"/></svg> Reiniciar';fly.raf=requestAnimationFrame(flyTick)}
function flyMime(){return ['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))}
function flyRecord(){
  const mime=flyMime();if(!mime||!fly.comp.captureStream)return toast('Este navegador no puede grabar video');
  const st=fly.comp.captureStream(30),rec=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:3.2e6}),ch=[];fly.rec=rec;
  rec.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};
  rec.onstop=async()=>{$('#flyRec').disabled=false;$('#flyRec').innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-rec"/></svg> Grabar video';$('#fly').classList.remove('rec');
    const ext=mime.includes('mp4')?'mp4':'webm',blob=new Blob(ch,{type:mime.split(';')[0]});
    await shareFile(blob,fileName(fly.name)+'-3d.'+ext,mime.split(';')[0],share&&share.text||('🚴 '+fly.name+' · '+nf(fly.F.D/1000,1)+' km · ↑'+Math.round(stats().up)+' m · hecho con BiciCleteam'));};
  $('#flyRec').disabled=true;$('#flyRec').textContent='Grabando…';$('#fly').classList.add('rec');rec.start(500);flyPlay()}
function closeFly(){$('#fly').hidden=true;if(!fly)return;cancelAnimationFrame(fly.raf);fly.playing=false;if(fly.rec&&fly.rec.state==='recording'){fly.rec.onstop=null;fly.rec.stop()}fly.map.remove();fly=null}
/* comparte un archivo (imagen o video) con su texto; si no se puede, lo descarga y copia el texto */
async function shareFile(blob,fn,mime,text){
  const bytes=new Uint8Array(await blob.arrayBuffer());
  if(CAP){try{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
      const w=await NP.Filesystem.writeFile({path:fn,data:btoa(s),directory:'CACHE'});await NP.Share.share({title:'Ruta BiciCleteam',text,files:[w.uri],dialogTitle:'Compartir la ruta'})}
    catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('No se pudo compartir el archivo')}return}
  try{const f=new File([bytes],fn,{type:mime});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text});return}}
  catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.append(a);a.click();a.remove();
  if(text)try{await navigator.clipboard.writeText(text);toast('Archivo descargado · el link quedó copiado');return}catch(e){}toast('Archivo descargado')}
