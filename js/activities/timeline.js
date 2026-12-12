/* BiciCleteam · Cronología y miniaturas
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- Cronología y Resumen (como el perfil de Komoot) ---- */
const MESL=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const actOf=r=>{const A=r.act||{};return {km:A.dist!=null?A.dist/1000:+r.km||0,up:A.up!=null?A.up:+r.up||0,mov:A.moving||0,spd:A.moving?A.dist/A.moving*3.6:0,pts:A.pts&&A.pts.length>1?A.pts:(r.track||[])}};
/* mini mapa de la salida: la línea del recorrido en SVG, sin pedir teselas */
function trackSvg(pts,w,h,col,extra){if(!pts||pts.length<2)return '';const idx=thinIdx(pts.length,220),P=idx.map(i=>pts[i]);
  const la0=P.reduce((s,p)=>s+p[0],0)/P.length,k=Math.cos(la0*Math.PI/180),xs=P.map(p=>p[1]*k),ys=P.map(p=>-p[0]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),pad=10,hb=extra?38:0,s=Math.min((w-2*pad)/Math.max(1e-9,x1-x0),(h-hb-2*pad)/Math.max(1e-9,y1-y0));
  const ox=(w-(x1-x0)*s)/2,oy=(h-hb-(y1-y0)*s)/2,d=xs.map((x,i)=>(i?'L':'M')+((x-x0)*s+ox).toFixed(1)+','+((ys[i]-y0)*s+oy).toFixed(1)).join('');
  const e=d.split('L').pop().replace('M','').split(',');
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="#0b0d10" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" opacity=".7"/><path d="${d}" fill="none" stroke="${col||'#ff6a00'}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${d.slice(1).split('L')[0].split(',')[0]}" cy="${d.slice(1).split('L')[0].split(',')[1]}" r="4" fill="#2f9e5b" stroke="#fff" stroke-width="1.5"/><circle cx="${e[0]}" cy="${e[1]}" r="4" fill="#d7263d" stroke="#fff" stroke-width="1.5"/>${extra||''}</svg>`}
/* perfil de elevación semitransparente sobre el mini mapa */
function profOverlay(pts,samp,w,h,ph){let E=[];
  if(pts&&pts.length>1&&pts.filter(p=>p[2]!=null).length>pts.length*.6){let d=0;E=pts.map((p,i)=>{if(i)d+=hav(pts[i-1],p);return [d,p[2]]}).filter(x=>x[1]!=null)}
  else if(samp&&samp.length>1&&samp.every(p=>p.e!=null))E=samp.map(p=>[p.d,p.e]);
  if(E.length<2)return '';const D0=E[E.length-1][0]||1,hw=Math.max(D0/30,60),Q=[];let j0=0;
  /* altura del GPS suavizada: promedio ponderado en una ventana móvil por distancia (≈1/15 de la salida, mín. 120 m), para que el perfil no se vea quebrado */
  for(let k=0;k<=90;k++){const x=k/90*D0;while(j0<E.length&&E[j0][0]<x-hw)j0++;let sw=0,se=0;for(let j=j0;j<E.length&&E[j][0]<=x+hw;j++){const wt=1-Math.abs(E[j][0]-x)/hw;if(wt>0){sw+=wt;se+=wt*E[j][1]}}if(sw)Q.push([x,se/sw])}
  if(Q.length<2)return '';const D=D0,es=Q.map(q=>q[1]),lo=Math.min(...es),rg=Math.max(30,Math.max(...es)-lo),top=h-ph;
  const P=Q.map(q=>[q[0]/D*w,h-4-(q[1]-lo)/rg*(ph-8)]);let line='M'+P[0][0].toFixed(1)+','+P[0][1].toFixed(1);
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],mx=(a[0]+b[0])/2;line+='C'+mx.toFixed(1)+','+a[1].toFixed(1)+' '+mx.toFixed(1)+','+b[1].toFixed(1)+' '+b[0].toFixed(1)+','+b[1].toFixed(1)}
  return '<defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient></defs><path class="pf" d="'+line+'L'+w+','+h+'L0,'+h+'Z" fill="url(#pg)"/><path class="pl" d="'+line+'" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>'}
/* mini mapa real de la salida: teselas oscuras + ruta, en un canvas (se dibuja al aparecer en pantalla y queda en memoria) */
const miniC={};
/* fondo de las miniaturas con el mismo mapa vectorial (OpenFreeMap): un solo MapLibre oculto, una miniatura a la vez.
   Devuelve false si no se puede (sin señal, sin WebGL, sin respuesta en 8 s) y entonces se usa el mapa en imágenes de siempre. */
let vsMap=null,vsQ=Promise.resolve();
function vecSnap(c,cx,cy,z,Wc,Hc,k,light){const job=vsQ.then(async()=>{if(navigator.onLine===false||!window.WebGLRenderingContext)return false;await flyLib();
  const n=256*2**z,lng=cx/n*360-180,lat=Math.atan(Math.sinh(Math.PI*(1-2*cy/n)))*180/Math.PI,st=OFM+(light?'liberty':'dark');
  let box=$('#vsBox');if(!box){box=document.createElement('div');box.id='vsBox';box.style.cssText='position:fixed;left:-10000px;top:0;pointer-events:none';document.body.append(box)}
  box.style.width=Math.round(Wc)+'px';box.style.height=Math.round(Hc)+'px';
  if(!vsMap||vsMap._st!==st||vsMap._pr!==k){if(vsMap)try{vsMap.remove()}catch(e){}vsMap=new maplibregl.Map({container:box,style:st,interactive:false,attributionControl:false,preserveDrawingBuffer:true,pixelRatio:k,fadeDuration:0,center:[lng,lat],zoom:z-1});vsMap._st=st;vsMap._pr=k}
  else{vsMap.resize();vsMap.jumpTo({center:[lng,lat],zoom:z-1})}
  const ok=await new Promise(res=>{const t=setTimeout(()=>res(false),8000);const done=()=>{clearTimeout(t);res(true)};if(vsMap.loaded()&&vsMap.areTilesLoaded())setTimeout(()=>vsMap.loaded()?done():vsMap.once('idle',done),50);else vsMap.once('idle',done);vsMap.once('error',()=>{if(!vsMap.isStyleLoaded()){clearTimeout(t);res(false)}})});
  if(!ok)return false;try{c.drawImage(vsMap.getCanvas(),0,0,c.canvas.width,c.canvas.height);return true}catch(e){return false}}).catch(()=>false);vsQ=job.then(()=>{},()=>{});return job}
async function miniMap(pts,W,H,pB,many,light){const S=2,cv=document.createElement('canvas');cv.width=W*S;cv.height=H*S;const c=cv.getContext('2d'),L_=many?pts.map(t=>thinIdx(t.length,400).map(i=>t[i])):[thinIdx(pts.length,600).map(i=>pts[i])],P=L_.flat();
  const pad=Math.min(14,Math.round(W*.1)),aW=W-2*pad,aH=H-pB-2*pad;let z=17,b;for(;z>=3;z--){const q=P.map(p=>wPx(p[0],p[1],z));b={x0:Math.min(...q.map(v=>v[0])),x1:Math.max(...q.map(v=>v[0])),y0:Math.min(...q.map(v=>v[1])),y1:Math.max(...q.map(v=>v[1]))};if(b.x1-b.x0<=aW&&b.y1-b.y0<=aH)break}
  /* acerca hasta 2,5× sobre el zoom elegido para que la ruta llene el recuadro */
  const f=Math.min(2.5,aW/Math.max(1,b.x1-b.x0),aH/Math.max(1,b.y1-b.y0)),k=S*f,cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2+pB/2/f,toC=(x,y)=>[W*S/2+(x-cx)*k,H*S/2+(y-cy)*k];
  c.fillStyle=light?'#eef0ea':'#1b1f25';c.fillRect(0,0,W*S,H*S);
  if(!await vecSnap(c,cx,cy,z,W/f,H/f,k,light)){const tx0=Math.floor((cx-W/2/f)/256),tx1=Math.floor((cx+W/2/f)/256),ty0=Math.floor((cy-H/2/f)/256),ty1=Math.floor((cy+H/2/f)/256),jobs=[];
  for(let x=tx0;x<=tx1;x++)for(let y=ty0;y<=ty1;y++)jobs.push(cardTile(z,x,y).then(im=>({im,x,y})));
  c.filter=light?'saturate(.9)':'invert(1) hue-rotate(180deg) brightness(.85) contrast(.9) saturate(.6)';for(const {im,x,y} of await Promise.all(jobs)){if(!im)continue;const [px,py]=toC(x*256,y*256);c.drawImage(im,px,py,256*k+1,256*k+1)}c.filter='none'}
  if(many){c.globalAlpha=.6;L_.forEach(t=>{const Q=t.map(p=>toC(...wPx(p[0],p[1],z)));c.beginPath();Q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineWidth=5;c.strokeStyle='#ff6a00';c.lineJoin=c.lineCap='round';c.stroke()});c.globalAlpha=1;return cv.toDataURL('image/jpeg',.85)}
  const Q=P.map(p=>toC(...wPx(p[0],p[1],z))),ln=(w,col)=>{c.beginPath();Q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineWidth=w;c.strokeStyle=col;c.lineJoin=c.lineCap='round';c.stroke()};ln(light?8:9,light?'#ffffff':'#0b0d10');ln(5,'#ff6a00');
  const dot=(p,col)=>{c.beginPath();c.arc(p[0],p[1],7,0,7);c.fillStyle=col;c.fill();c.lineWidth=3;c.strokeStyle='#fff';c.stroke()};dot(Q[Q.length-1],'#d7263d');dot(Q[0],'#2f9e5b');
  return cv.toDataURL('image/jpeg',.82)}
const miniIO='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;const el=e.target;miniIO.unobserve(el);const id=el.dataset.mm,r=load().find(x=>x.id===id);if(!r)return;
  const W=el.classList.contains('prt')?96:Math.max(240,Math.round(el.clientWidth)||320),H=el.clientHeight||170,th=el.classList.contains('prt'),lt=th||document.documentElement.classList.contains('light'),key=id+':'+W+(th?'L'+(r.track||[]).length:lt?'l':'d');try{const u=miniC[key]||(miniC[key]=await miniMap(actOf(r).pts,W,H,th?0:40,false,lt));const im=el.querySelector('img');im.src=u;im.hidden=false;el.querySelector('.trk')&&el.querySelector('.trk').remove()}catch(err){}}),{rootMargin:'200px'}):null;
function rideDate(r){return r.date?parseYmd(r.date):null}
/* fotos tomadas durante la salida (por hora) */
function ridePhotos(r){const A=r.act;if(!A||!A.pts||A.pts.length<2||!PHOTOS.length)return [];const t0=A.pts[0][3],t1=A.pts[A.pts.length-1][3];return PHOTOS.filter(p=>p.rid===r.id||(!p.rid&&p.t>=t0-60&&p.t<=t1+60))}
function renderTimeline(){
  const ul=$('#rides'),all=load().filter(r=>r.done).sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||'')));
  if(!all.length){ul.innerHTML='<li class="none">Tu cronología está vacía: cada salida que termines o grabes aparece aquí, con su mapa y sus datos.</li>';return}
  /* destacadas: récords personales (más larga, más desnivel, más rápida, más larga en tiempo) calculados con perfActs */
  const BD={};try{const S=perfActs().acts.filter(a=>a.ok);const top=(f,n)=>{const x=S.reduce((b,a)=>f(a)>(b?f(b):-1)?a:b,null);if(x&&f(x)>0)(BD[x.id]=BD[x.id]||[]).push(n)};top(a=>a.dist,'🏆 Más larga');top(a=>a.up,'⛰ Más desnivel');top(a=>a.mov>=1200?a.dist/a.mov:0,'⚡ Más rápida');top(a=>a.mov,'⏱ Más tiempo')}catch(e){}
  const q=(($('#tlQ')||{}).value||'').trim().toLowerCase(),fs=($('#tlSp')||{}).value||'';
  const done=all.filter(r=>(!q||(r.name||'').toLowerCase().includes(q))&&(!fs||(fs==='star'?BD[r.id]:(SPORTS[r.sport]?r.sport:'ruta')===fs)));
  if(!done.length){ul.innerHTML='<li class="none">Ninguna salida coincide con la búsqueda.</li>';return}
  const dia=['dom','lun','mar','mié','jue','vie','sáb'];let html='',cur='';
  for(const r of done){const d=rideDate(r),key=d?d.getFullYear()+'-'+d.getMonth():'x';
    if(key!==cur){cur=key;const same=done.filter(x=>{const dd=rideDate(x);return (dd?dd.getFullYear()+'-'+dd.getMonth():'x')===key}),km=same.reduce((s,x)=>s+actOf(x).km,0),up=same.reduce((s,x)=>s+actOf(x).up,0);
      html+=`<li class="tlm"><b>${d?MESL[d.getMonth()].replace(/^./,c=>c.toUpperCase())+' '+d.getFullYear():'Sin fecha'}</b><small>${same.length} ${same.length===1?'salida':'salidas'} · ${nf(km,km<100?1:0)} km · ↑${Math.round(up).toLocaleString('es-CL')} m</small></li>`}
    const a=actOf(r),A=r.act,sp=SPORTS[r.sport]?r.sport:'ruta',ph=ridePhotos(r);
    html+=`<li class="tle"><div class="tlc" data-card="${esc(r.id)}" role="button" tabindex="0" aria-label="Ver la salida ${esc(r.name)}"><div class="tlb tlh"><button class="tlmore" data-menu="${esc(r.id)}" aria-label="Opciones de la salida" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button><small>${d?dia[d.getDay()]+' '+d.getDate()+' '+MESL[d.getMonth()].slice(0,3)+(r.time?' · '+esc(r.time):''):'sin fecha'} · ${SPORTS[sp].n}${(()=>{const h=A&&A.pts?perfDer(r).hrAvg:null;return h?`<span class="hrc" title="Pulso medio">♥ ${Math.round(h)} ppm</span>`:''})()}</small><div class="t">${esc(r.name)}</div>${BD[r.id]?BD[r.id].map(x=>`<span class="tlbadge">${x}</span>`).join(''):''}
      <div class="tlk"><span><i>Distancia</i>${nf(a.km,1)} km</span><span><i>Tiempo</i>${a.mov?fmtDur(a.mov):'–'}</span><span><i>Vel. media</i>${a.spd?nf(a.spd,1)+' km/h':'–'}</span><span><i>Subida</i>${Math.round(a.up)} m</span></div>
      </div><div class="tlmap" data-mm="${esc(r.id)}"><img alt="" hidden>${`<div class="trk">${trackSvg(a.pts,320,170,null,'')}</div>`}<svg class="prof" viewBox="0 0 320 170" preserveAspectRatio="none" aria-hidden="true">${profOverlay(a.pts,r.samples,320,170,52)}</svg>${(()=>{const es=a.pts.map(p=>p[2]).filter(v=>v!=null);return es.length?`<span class="pmax">▲ ${Math.round(Math.max(...es))} m</span>`:''})()}</div><div class="tlb">${ph.length?`<div class="tlph" data-ph="${esc(r.id)}">${ph.slice(0,4).map(p=>`<span data-pid="${esc(p.id)}"></span>`).join('')}${ph.length>4?`<em>+${ph.length-4}</em>`:''}</div>`:''}
      <div class="a tla" hidden>${A?`<button data-f3="${esc(r.id)}"><svg class="ic" aria-hidden="true"><use href="#i-film"/></svg> Ver en 3D</button><button data-pf="${esc(r.id)}"><svg class="ic" aria-hidden="true"><use href="#i-camera"/></svg> Fotos</button><button data-a="${esc(r.id)}">Análisis</button><button data-g="${esc(r.id)}">GPX</button><button data-s="${esc(r.id)}" class="strava">${A.strava?'Ver en Strava':'Subir a Strava'}</button>`:''}<button data-x="${esc(r.id)}" aria-label="Borrar">Borrar</button></div></div></div></li>`}
  ul.innerHTML=html;
  ul.querySelectorAll('.tlmap[data-mm]').forEach(el=>{const u=miniC[el.dataset.mm+':'+Math.max(240,Math.round(el.clientWidth)||320)+(document.documentElement.classList.contains('light')?'l':'d')];if(u){const im=el.querySelector('img');im.src=u;im.hidden=false}else if(miniIO)miniIO.observe(el)});
  ul.querySelectorAll('.tlph span[data-pid]').forEach(async s=>{const u=await photoSrc(s.dataset.pid);if(u)s.style.backgroundImage=`url(${u})`;s.onclick=()=>openPhoto(s.dataset.pid)})}
$('#formBox').addEventListener('click',e=>{const b=e.target.closest('[data-tl]');if(!b)return;viewRide(b.dataset.tl)});
$('#plQ').addEventListener('input',renderRides);$('#tlQ').addEventListener('input',renderRides);$('#tlSp').onchange=renderRides;$('#plSp').onchange=renderRides;
[['#plDt','#plNd'],['#plNd','#plDt']].forEach(([a,b])=>$(a).onclick=()=>{const on=$(a).getAttribute('aria-pressed')!=='true';$(a).setAttribute('aria-pressed',String(on));if(on)$(b).setAttribute('aria-pressed','false');renderRides()});
$('#segP').onclick=()=>setSeg('P');$('#segH').onclick=()=>setSeg('H');$('#segG').onclick=()=>setSeg('G');

renderProfile();

