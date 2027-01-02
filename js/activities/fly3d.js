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
    return {pts:track,name:$('#fName').value.trim()||'Salida en bici',prof:hasE?samples.map(p=>({d:p.d,e:p.e})):null,end:[['Distancia',nf((n?samples[n-1].d:0)/1000,1)+' km'],['Desnivel',Math.round(stats().up)+' m']],
      info:d=>hasE?{el:eAtD(d),gr:gradeAt(d)}:{},photos:routePhotos()}}
  const r=load().find(x=>x.id===rid),A=r&&r.act;if(!A||!A.pts||A.pts.length<2)return null;const P=A.pts,cd=cum(P);
  /* altura, velocidad, pendiente y km salen de la misma serie que la ficha de la salida */
  const S=rideS(P,A.dist),at=d=>{let lo=0,hi=cd.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(cd[m]<=d)lo=m;else hi=m}return lo};
  const hasE=S.filter(p=>p.e!=null).length>S.length*.6,hasHr=P.some(p=>p[4]);
  const prof=hasE?thinIdx(P.length,500).map(i=>({d:cd[i],e:S[i].e})).filter(x=>x.e!=null):null;
  const eAt=i=>{for(let k=i;k>=0;k--)if(S[k].e!=null)return S[k].e;return null};
  return {pts:P.map(p=>[p[0],p[1]]),name:r.name,prof,ride:true,end:[['Distancia',nf(A.dist/1000,1)+' km'],['En movimiento',fmtDur(A.moving)],['Desnivel',actUp(A)+' m']],
    info:d=>{const i=at(d),t=new Date(P[i][3]*1000);return {km:S[i].d,el:eAt(i),gr:gradeAtS(S,i),spd:S[i].v,hr:hasHr?P[i][4]:null,clock:pad(t.getHours())+':'+pad(t.getMinutes())}},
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
        route:{type:'geojson',data:gj,lineMetrics:true,tolerance:.2}},
      layers:[{id:'sat',type:'raster',source:'sat',paint:{'raster-saturation':-.1,'raster-contrast':.08,'raster-fade-duration':0}},
        {id:'rc',type:'line',source:'route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#0b0d10','line-width':11,'line-opacity':.55}},
        {id:'rl',type:'line',source:'route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-width':6,'line-gradient':flyGrad(0)}}],
      terrain:{source:'dem',exaggeration:1.4},
      sky:{'sky-color':'#16243a','horizon-color':'#f4a261','fog-color':'#c9d6e3','sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.4}},
    bounds:[[Math.min(...F.P.map(p=>p[1])),Math.min(...F.P.map(p=>p[0]))],[Math.max(...F.P.map(p=>p[1])),Math.max(...F.P.map(p=>p[0]))]],fitBoundsOptions:{padding:120}});
  const zoom=Math.max(12.6,Math.min(14.8,14.4-Math.log2(Math.max(1,F.D/10000))*.55));
  /* duración: unos 20 s para rutas cortas, hasta 50 s para las largas */
  fly={map,F,zoom,T:Math.max(20,Math.min(50,17+F.D/1000*.55)),name:SRC.name,src:SRC,raf:0,rec:null,playing:false};
  fly.photos=[];for(const p of SRC.photos){try{const b=await photoBlob(p.id);if(b)fly.photos.push({...p,bm:await createImageBitmap(b)})}catch(e){}}
  fly.comp=$('#flyCv');fly.comp.width=FLY_W;fly.comp.height=FLY_H;fly.ctx=fly.comp.getContext('2d');
  map.on('error',()=>{});
  await new Promise(r=>map.once('load',r));if(!fly||fly.map!==map)return;
  /* la altura de la cámara la pone flyPlan, suavizada: si se pega al terreno, el cuadro salta con cada relieve */
  map.setCenterClampedToGround(false);flyPlan();
  /* precarga: recorre la ruta para bajar imagen y relieve antes de reproducir, así el video no se congela */
  const N=Math.min(44,Math.max(16,Math.round(F.D/1500))),alt=[];
  for(let i=0;i<=N;i++){if(!fly||fly.map!==map)return;map.jumpTo(flyCam(fly.T*i/N));
    await Promise.race([new Promise(r=>map.once('idle',r)),new Promise(r=>setTimeout(r,2500))]);if(!fly||fly.map!==map)return;
    const c=flyCam(fly.T*i/N).on;alt.push(map.queryTerrainElevation([c[1],c[0]]));
    flyMsg(`Preparando el vuelo… ${Math.round(i/N*100)} %`);flyFrame(0,true)}
  flyAlt(alt);
  flyMsg('');$('#flyPlay').disabled=$('#flyRec').disabled=false;flyPlay();
}
function flyMsg(t){const m=$('#flyMsg');m.textContent=t;m.hidden=!t}
const flyGrad=k=>['step',['line-progress'],'#ff6a00',Math.max(.0001,Math.min(.9999,k)),'#ffffffd9'];
/* suaviza una serie (campana de ±3s cuadros) */
function flySm(a,s){const K=Math.ceil(s*3),w=[];for(let k=-K;k<=K;k++)w.push(Math.exp(-k*k/(2*s*s)));
  return a.map((_,i)=>{let t=0,n=0;for(let k=-K;k<=K;k++){const x=a[Math.max(0,Math.min(a.length-1,i+k))]*w[k+K];t+=x;n+=w[k+K]}return t/n})}
/* plan de la cámara: se calcula entero antes de empezar, a 30 cuadros por segundo. Velocidad constante con salida y llegada suaves, y centro
   y rumbo suavizados hacia adelante y hacia atrás: las curvas y el ruido del GPS no sacuden la imagen. Como depende solo del tiempo, lo que
   se ve y lo que se graba es idéntico en cualquier teléfono */
const FLY_FPS=30;
function flyPlan(){const {F,T,map}=fly,n=Math.ceil(T*FLY_FPS)+1,t0=2,run=T-t0-3,ra=Math.min(2.5,run/4),v=F.D/(run-ra),
  dAt=t=>{t=Math.max(0,Math.min(run,t-t0));return t<ra?v*t*t/2/ra:t>run-ra?F.D-v*(run-t)**2/2/ra:v*(t-ra/2)};
  const d=[],la=[],lo=[],qa=[],qo=[];for(let i=0;i<n;i++){const x=dAt(i/FLY_FPS),p=flyPt(F,x),q=flyPt(F,Math.min(F.D,x+v*3));d.push(x);la.push(p[0]);lo.push(p[1]);qa.push(q[0]);qo.push(q[1])}
  const s=FLY_FPS,a=flySm(la,s*.7),o=flySm(lo,s*.7),a2=flySm(qa,s),o2=flySm(qo,s);
  /* rumbo continuo (sin saltos en 360°); donde no se avanza se mantiene */
  let b=null;const br=a.map((_,i)=>{if(hav([a[i],o[i]],[a2[i],o2[i]])<v*.8)return b;const x=bearing([a[i],o[i]],[a2[i],o2[i]]);return b=b==null?x:b+angD(((b%360)+360)%360,x)});
  const first=br.find(x=>x!=null)??0,bs=flySm(br.map(x=>x??first),s*1.5);
  const bb=[[Math.min(...F.P.map(p=>p[1])),Math.min(...F.P.map(p=>p[0]))],[Math.max(...F.P.map(p=>p[1])),Math.max(...F.P.map(p=>p[0]))]];
  const gen=g=>{const c=map.cameraForBounds(bb,{padding:{top:230,bottom:400,left:90,right:90},bearing:g});if(!c)return null;const l=maplibregl.LngLat.convert(c.center);return {c:[l.lng,l.lat],z:Math.min(fly.zoom-.4,c.zoom)}};
  fly.plan={n,d,a,o,b:bs,h:null,g0:gen(bs[0]),g1:gen(bs[n-1]+25)};
  /* fotos: se detiene al pasar por cada una */
  fly.pz=fly.photos.map(p=>({p,at:Math.max(0,d.findIndex(x=>x>=p.d))/FLY_FPS}));fly.len=T+fly.pz.length*PH_T}
/* altura del suelo bajo la cámara, medida en la precarga */
function flyAlt(L){const P=fly.plan,ok=L.find(x=>x!=null);if(ok==null)return;let u=ok;const V=L.map(x=>u=x??u),m=V.length-1;
  P.h=flySm(P.d.map((_,i)=>{const x=i/(P.n-1)*m,k=Math.min(m-1,Math.floor(x));return V[k]+(V[k+1]-V[k])*(x-k)}),FLY_FPS*.8)}
/* cámara en el instante t (s): vista general, vuelo por la ruta y vista final con toda la ruta */
function flyCam(t){const P=fly.plan,x=Math.max(0,Math.min(P.n-1,t*FLY_FPS)),i=Math.min(P.n-2,Math.floor(x)),f=x-i,L=q=>q[i]+(q[i+1]-q[i])*f,ss=k=>{k=Math.max(0,Math.min(1,k));return k*k*k*(k*(6*k-15)+10)};
  const on=[L(P.a),L(P.o)],c={center:[on[1],on[0]],zoom:fly.zoom,pitch:60,bearing:L(P.b)},far=(g,u,pi,tw)=>{if(!g||u<=0)return;const dz=fly.zoom-g.z,w=u*2**(-(1-u)*dz);
    c.center=[c.center[0]+(g.c[0]-c.center[0])*w,c.center[1]+(g.c[1]-c.center[1])*w];c.zoom-=dz*u;c.pitch+=(pi-c.pitch)*u;c.bearing+=tw*u};
  far(P.g0,1-ss(t/3.6),15,0);far(P.g1,ss((t-fly.T+3.8)/3.3),25,25);
  return {...c,...(P.h?{elevation:L(P.h)}:{}),bearing:((c.bearing%360)+360)%360,d:L(P.d),on}}
/* instante s del video → instante del vuelo y foto que se está mostrando */
function flyAt(s){let off=0;for(const z of fly.pz){const a=z.at+off;if(s<a)break;if(s<a+PH_T)return {t:z.at,ph:{t:s-a,p:z.p}};off+=PH_T}return {t:Math.min(fly.T,s-off),ph:null}}
/* dibuja el instante s completo */
function flyDraw(s){const {t,ph}=flyAt(s),cam=flyCam(t),m=fly.map;m.jumpTo({center:cam.center,zoom:cam.zoom,pitch:cam.pitch,bearing:cam.bearing,...(cam.elevation!=null?{elevation:cam.elevation}:{})});
  /* repintar la línea obliga a rehacer el terreno entero: se hace 2 veces por segundo y el tramo que falta se dibuja encima (flyFrame) */
  const q=Math.floor(t*2)/2;if(fly.qd!==q){fly.qd=q;m.setPaintProperty('rl','line-gradient',flyGrad(flyCam(q).d/fly.F.D))}
  m.redraw();fly.now=t;flyFrame(cam.d);if(ph)flyPhoto(ph)}
/* compone el cuadro: mapa 3D + datos encima (lo mismo que se graba en el video) */
function flyFrame(d,prep){
  const c=fly.ctx,W=FLY_W,H=FLY_H,F=fly.F;c.drawImage(fly.map.getCanvas(),0,0,W,H);
  let g=c.createLinearGradient(0,0,0,170);g.addColorStop(0,'#0b0d10d9');g.addColorStop(1,'#0b0d1000');c.fillStyle=g;c.fillRect(0,0,W,170);
  g=c.createLinearGradient(0,H-330,0,H);g.addColorStop(0,'#0b0d1000');g.addColorStop(.35,'#0b0d10cc');g.addColorStop(1,'#0b0d10f2');c.fillStyle=g;c.fillRect(0,H-330,W,330);
  c.textBaseline='alphabetic';c.textAlign='left';c.fillStyle=MC.spd;c.font='800 26px Satoshi,sans-serif';c.fillText('BICICLETEAM',36,58);
  c.fillStyle='#fff';let fs=42;c.font=`800 ${fs}px Satoshi,sans-serif`;while(c.measureText(fly.name).width>W-72&&fs>26){fs-=2;c.font=`800 ${fs}px Satoshi,sans-serif`}c.fillText(fly.name,36,58+fs+6);
  if(prep)return;
  /* el ciclista se dibuja sobre el cuadro, en su punto exacto */
  {const p=flyPt(F,d),q=fly.map.project([p[1],p[0]]),d0=flyCam(Math.floor((fly.now||0)*2)/2).d;
    if(d>d0){c.beginPath();for(let k=0;k<=10;k++){const a=flyPt(F,d0+(d-d0)*k/10),z=fly.map.project([a[1],a[0]]);k?c.lineTo(z.x,z.y):c.moveTo(z.x,z.y)}c.lineWidth=6;c.lineCap=c.lineJoin='round';c.strokeStyle='#ff6a00';c.stroke()}
    c.beginPath();c.arc(q.x,q.y,20,0,7);c.fillStyle='#ff6a0040';c.fill();c.beginPath();c.arc(q.x,q.y,11,0,7);c.fillStyle='#ff6a00';c.fill();c.lineWidth=4;c.strokeStyle='#fff';c.stroke()}
  /* las cifras cambian 4 veces por segundo para que se puedan leer */
  const q4=fly.plan.d[Math.min(fly.plan.n-1,Math.floor((fly.now||0)*4)*FLY_FPS/4|0)]??d,fin=(fly.now||0)>fly.T-2.6;
  const S=fly.src,I=S.info(fin?d:q4)||{},pr=S.prof,hasE=!!(pr&&pr.length>1),el=I.el,gr=I.gr;
  const cells=fin?S.end.slice():[['Recorrido',nf((I.km??q4)/1000,1)+' km']];if(fin);else{if(S.ride)cells.push(['Velocidad',Math.round(I.spd||0)+' km/h']);if(el!=null)cells.push(['Altura',Math.round(el)+' m']);
  if(S.ride&&I.hr)cells.push(['Pulso',I.hr+' ppm']);else if(gr!=null)cells.push(['Pendiente',(gr>=0?'':'−')+nf(Math.abs(gr),1)+' %'])}
  const cw=(W-72)/cells.length;cells.forEach(([l,v],i)=>{const x=36+i*cw;c.fillStyle='#9aa3ab';c.font='600 22px Satoshi,sans-serif';c.fillText(l,x,H-196);c.fillStyle='#fff';let f=cells.length>3?40:50;c.font='700 '+f+'px Satoshi,sans-serif';while(c.measureText(v).width>cw-10&&f>24){f-=2;c.font='700 '+f+'px Satoshi,sans-serif'}c.fillText(v,x,H-148)});
  if(S.ride&&I.clock){c.textAlign='right';c.fillStyle='#fff';c.font='700 34px Satoshi,sans-serif';c.fillText(I.clock,W-36,58);c.textAlign='left'}
  if(hasE&&el!=null){const samples=pr,n=pr.length;const X=36,Y=H-110,w=W-72,h=70,D=samples[n-1].d,es=samples.map(p=>p.e),lo=Math.min(...es),rg=Math.max(40,Math.max(...es)-lo),sx=v=>X+v/D*w,sy=e=>Y+h-(e-lo)/rg*h;
    c.beginPath();c.moveTo(X,Y+h);samples.forEach(p=>c.lineTo(sx(p.d),sy(p.e)));c.lineTo(X+w,Y+h);c.closePath();c.fillStyle='#ffffff26';c.fill();
    c.save();c.beginPath();c.rect(X,Y-4,Math.max(0,sx(d)-X),h+8);c.clip();c.beginPath();c.moveTo(X,Y+h);samples.forEach(p=>c.lineTo(sx(p.d),sy(p.e)));c.lineTo(X+w,Y+h);c.closePath();c.fillStyle='#ff6a00cc';c.fill();c.restore();
    c.beginPath();c.arc(sx(d),sy(el),8,0,7);c.fillStyle='#fff';c.fill()}
  c.fillStyle='#8a939d';c.font='500 16px Satoshi,sans-serif';c.textAlign='right';c.fillText('Imágenes © Esri · Relieve © Mapzen/AWS',W-24,H-18);
}
function flyTick(now){
  if(!fly||!fly.playing)return;fly.vt+=fly.last==null?0:Math.min(.1,(now-fly.last)/1000);fly.last=now;
  flyDraw(Math.min(fly.vt,fly.len));
  if(fly.vt>=fly.len){fly.playing=false;$('#flyPlay').innerHTML=ic('refresh')+' Ver de nuevo';return}
  fly.raf=requestAnimationFrame(flyTick)}
function flyPlay(){if(!fly||fly.job)return;cancelAnimationFrame(fly.raf);fly.vt=0;fly.last=null;fly.playing=true;$('#flyPlay').innerHTML=ic('refresh')+' Reiniciar';fly.raf=requestAnimationFrame(flyTick)}
function closeFly(){$('#fly').hidden=true;fvClose();if(!fly)return;cancelAnimationFrame(fly.raf);fly.playing=false;if(fly.job)fly.job.stop=true;fly.map.remove();fly=null}
