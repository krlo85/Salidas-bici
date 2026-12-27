/* BiciCleteam · Cronología y miniaturas
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- Cronología y Resumen (como el perfil de Komoot) ---- */
const MESL=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const actOf=r=>{const A=r.act||{};return {km:A.dist!=null?A.dist/1000:+r.km||0,up:A.up!=null?actUp(A):+r.up||0,mov:A.moving||0,spd:A.moving?A.dist/A.moving*3.6:0,pts:A.pts&&A.pts.length>1?A.pts:(r.track||[])}};
/* mini mapa de la salida: la línea del recorrido en SVG, sin pedir teselas */
function trackSvg(pts,w,h,col,extra){if(!pts||pts.length<2)return '';const idx=thinIdx(pts.length,220),P=idx.map(i=>pts[i]);
  const la0=P.reduce((s,p)=>s+p[0],0)/P.length,k=Math.cos(la0*Math.PI/180),xs=P.map(p=>p[1]*k),ys=P.map(p=>-p[0]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),pad=10,hb=extra?38:0,s=Math.min((w-2*pad)/Math.max(1e-9,x1-x0),(h-hb-2*pad)/Math.max(1e-9,y1-y0));
  const ox=(w-(x1-x0)*s)/2,oy=(h-hb-(y1-y0)*s)/2,d=xs.map((x,i)=>(i?'L':'M')+((x-x0)*s+ox).toFixed(1)+','+((ys[i]-y0)*s+oy).toFixed(1)).join('');
  const e=d.split('L').pop().replace('M','').split(',');
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="#0b0d10" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" opacity=".7"/><path d="${d}" fill="none" stroke="${col||'#ff6a00'}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${d.slice(1).split('L')[0].split(',')[0]}" cy="${d.slice(1).split('L')[0].split(',')[1]}" r="4" fill="#2f9e5b" stroke="#fff" stroke-width="1.5"/><circle cx="${e[0]}" cy="${e[1]}" r="4" fill="#d7263d" stroke="#fff" stroke-width="1.5"/>${extra||''}</svg>`}
/* mini mapa real de la salida: teselas + ruta, en un canvas (se dibuja al aparecer en pantalla y queda en memoria).
   pB: franja libre en px, abajo si es positiva y arriba si es negativa (fecha y menú de la tarjeta del Historial) */
const miniC={};
async function miniMap(pts,W,H,pB,many,light){const S=2,cv=document.createElement('canvas');cv.width=W*S;cv.height=H*S;const c=cv.getContext('2d'),L_=many?pts.map(t=>thinIdx(t.length,400).map(i=>t[i])):[thinIdx(pts.length,600).map(i=>pts[i])],P=L_.flat();
  const pad=Math.min(14,Math.round(W*.1)),aW=W-2*pad,aH=H-Math.abs(pB)-2*pad;let z=17,b;for(;z>=3;z--){const q=P.map(p=>wPx(p[0],p[1],z));b={x0:Math.min(...q.map(v=>v[0])),x1:Math.max(...q.map(v=>v[0])),y0:Math.min(...q.map(v=>v[1])),y1:Math.max(...q.map(v=>v[1]))};if(b.x1-b.x0<=aW&&b.y1-b.y0<=aH)break}
  /* acerca hasta 2,5× sobre el zoom elegido para que la ruta llene el recuadro */
  const f=Math.min(2.5,aW/Math.max(1,b.x1-b.x0),aH/Math.max(1,b.y1-b.y0)),k=S*f,cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2+pB/2/f,toC=(x,y)=>[W*S/2+(x-cx)*k,H*S/2+(y-cy)*k];
  c.fillStyle='#eef0ea';c.fillRect(0,0,W*S,H*S);const tx0=Math.floor((cx-W/2/f)/256),tx1=Math.floor((cx+W/2/f)/256),ty0=Math.floor((cy-H/2/f)/256),ty1=Math.floor((cy+H/2/f)/256),jobs=[];
  for(let x=tx0;x<=tx1;x++)for(let y=ty0;y<=ty1;y++)jobs.push(cardTile(z,x,y).then(im=>({im,x,y})));
  /* miniaturas siempre con el mapa claro, también en tema oscuro: sin mapa oscuro invertido (pedido del usuario, 2026-12-20) */c.filter='none';for(const {im,x,y} of await Promise.all(jobs)){if(!im)continue;const [px,py]=toC(x*256,y*256);c.drawImage(im,px,py,256*k+1,256*k+1)}c.filter='none';
  /* «Tu mapa»: zonas recorridas en azul con borde blanco, para que no se confundan con las calles naranjas del mapa (pedido del usuario,
     2026-12-22); donde pasan varias salidas el azul se ve más intenso */
  if(many){const QQ=L_.map(t=>t.map(p=>toC(...wPx(p[0],p[1],z)))),pl=(Q,w,col,a)=>{c.globalAlpha=a;c.beginPath();Q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineWidth=w;c.strokeStyle=col;c.lineJoin=c.lineCap='round';c.stroke()};
    QQ.forEach(Q=>pl(Q,10,'#ffffff',.9));QQ.forEach(Q=>pl(Q,6,'#1559d6',.55));c.globalAlpha=1;return cv.toDataURL('image/jpeg',.85)}
  const Q=P.map(p=>toC(...wPx(p[0],p[1],z))),ln=(w,col)=>{c.beginPath();Q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineWidth=w;c.strokeStyle=col;c.lineJoin=c.lineCap='round';c.stroke()};ln(light?8:9,light?'#ffffff':'#0b0d10');ln(5,'#ff6a00');
  const dot=(p,col)=>{c.beginPath();c.arc(p[0],p[1],7,0,7);c.fillStyle=col;c.fill();c.lineWidth=3;c.strokeStyle='#fff';c.stroke()};dot(Q[Q.length-1],'#d7263d');dot(Q[0],'#2f9e5b');
  return cv.toDataURL('image/jpeg',.82)}
const miniIO='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;const el=e.target;miniIO.unobserve(el);const id=el.dataset.mm,r=load().find(x=>x.id===id);if(!r)return;
  const W=el.classList.contains('prt')?96:Math.max(240,Math.round(el.clientWidth)||320),H=el.clientHeight||170,th=el.classList.contains('prt'),lt=th||document.documentElement.classList.contains('light'),key=id+':'+W+(th?'L'+(r.track||[]).length:lt?'l':'d');try{const u=miniC[key]||(miniC[key]=await miniMap(actOf(r).pts,W,H,th?0:-28,false,lt));const im=el.querySelector('img');im.src=u;im.hidden=false;el.querySelector('.trk')&&el.querySelector('.trk').remove()}catch(err){}}),{rootMargin:'200px'}):null;
function rideDate(r){return r.date?parseYmd(r.date):null}
/* fotos tomadas durante la salida (por hora) */
function ridePhotos(r){const A=r.act;if(!A||!A.pts||A.pts.length<2||!PHOTOS.length)return [];const t0=A.pts[0][3],t1=A.pts[A.pts.length-1][3];return PHOTOS.filter(p=>p.rid===r.id||(!p.rid&&p.t>=t0-60&&p.t<=t1+60))}
/* ---- tarjeta del Historial (opción A elegida por el usuario, 2026-12-23) ---- */
/* de dónde vino la salida (solo si el dato lo dice) */
function tlFrom(r){const A=r.act||{},v=A.via||'';return /^bsc200/.test(v)?'BSC200':/^igpsport/.test(v)||(A.dev&&A.dev.man===115)?'iGPSPORT':r.src==='strava'?'Strava':''}
const tlI=(d,c)=>`<svg viewBox="0 0 24 24" aria-hidden="true" style="color:${c}"><path d="${d}"/></svg>`;
/* datos secundarios: solo los que la salida trae. Detenido, pulso y cadencia salen de perfActs/perfDer (los mismos de Rendimiento) */
function tlExtras(r,p){const A=r.act;if(!A)return '';const q=p||perfDer(r),stop=p&&p.hasEl?p.el-p.mov:0,o=[];
  if(stop>=60)o.push(`<span title="Tiempo detenido">${tlI('M9 6v12M15 6v12','var(--mute)')}${fmtDur(stop)}<b class="vh"> detenido</b></span>`);
  if(q.hrAvg)o.push(`<span class="hrc" title="Pulso medio">${tlI('M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z',MC.hr)}${Math.round(q.hrAvg)} ppm<b class="vh"> de pulso medio</b></span>`);
  if(q.cadAvg)o.push(`<span title="Cadencia media">${tlI('M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',MC.cad)}${Math.round(q.cadAvg)} rpm<b class="vh"> de cadencia media</b></span>`);
  if(A.tempAvg!=null)o.push(`<span title="Temperatura media">${tlI('M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z',MC.pw)}${Math.round(A.tempAvg)} °C<b class="vh"> de temperatura media</b></span>`);
  return o.join('')}
/* frase de la subida principal (la de más desnivel, mín. 40 m) y su comparación con la vez anterior: mismas subidas y mismo criterio de
   «mismo segmento» del módulo de subidas (clAll, clSame). Se calcula cuando la lista está a la vista y queda en memoria (tlCb) */
const tlCb=new Map();let tlCbSig='',tlCbBusy=false;
const tlMin=t=>t<600?Math.floor(t/60)+' min'+(t%60?' '+Math.round(t%60)+' s':''):fmtDur(Math.round(t/60)*60);
function tlPhrase(c,prev){const nm=clNm(c),h=`${nm?esc(nm)+' en ':'Subiste en '}${tlMin(c.t)}`;let l=`${fmtKm(c.len)} al ${nf(c.avg,1)}\u00a0%`,good=false;
  if(prev.length){const u=prev[prev.length-1],best=Math.min(...prev.map(x=>x.t)),df=c.t-u.t,ad=Math.abs(df);good=df<=-15;
    l=ad<15?'Casi igual que antes':tlMin(ad<60?ad:Math.round(ad/60)*60)+(df<0?' menos':' más')+' que antes';
    if(prev.length>1&&c.t<=best-1){l='Tu mejor tiempo de '+(prev.length+1)+' subidas';good=true}}
  return `<div class="tlcl${good?' ok':''}">${ic('climb')}<span><b>${h}</b> <small>${l}</small></span></div>`}
async function tlClimbs(){const R=load().filter(r=>r.done&&r.act&&r.act.pts&&r.act.pts.length>2),sig=clSig()+'|'+R.map(r=>r.id+':'+r.act.pts.length+':'+Math.round(r.act.dist||0)).join();
  if(sig===tlCbSig||tlCbBusy)return;tlCbBusy=true;
  try{const all=await clAll(),T={},by={};R.forEach(r=>T[r.id]=r.act.start||(r.act.pts[0][3]||0)*1000);all.forEach(c=>(by[c.rid]=by[c.rid]||[]).push(c));
    const main=R.map(r=>(by[r.id]||[]).filter(c=>c.t&&c.gain>=40).sort((x,y)=>y.gain-x.gain)[0]).filter(Boolean);tlCb.clear();let k=0;
    for(const c of main){const prev=all.filter(x=>x.rid!==c.rid&&x.t&&T[x.rid]<T[c.rid]&&clSame(x,c)).sort((x,y)=>T[x.rid]-T[y.rid]);tlCb.set(c.rid,tlPhrase(c,prev));if(++k%20===0)await new Promise(ok=>setTimeout(ok,0))}
    tlCbSig=sig;document.querySelectorAll('#rides .tlcb').forEach(el=>{el.innerHTML=tlCb.get(el.dataset.cb)||''})}
  catch(e){console.warn('subidas del Historial',e)}finally{tlCbBusy=false}}
const tlCbIO='IntersectionObserver' in window?new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){tlCbIO.disconnect();tlClimbs()}}):null;
function tlClimbWatch(ul){const el=ul.querySelector('.tlc');if(!el)return;if(tlCbIO){tlCbIO.disconnect();tlCbIO.observe(el)}else tlClimbs()}
function renderTimeline(){
  const ul=$('#rides'),all=load().filter(r=>r.done).sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||'')));
  if(!all.length){ul.innerHTML='<li class="none">Tu cronología está vacía: cada salida que termines o grabes aparece aquí, con su mapa y sus datos.</li>';return}
  /* destacadas: las favoritas que marca el usuario (rideFav) y los récords personales (más larga, más desnivel, más rápida, más larga en tiempo) calculados con perfActs */
  const BD={},PA={};try{const S=perfActs().acts.filter(a=>a.ok);S.forEach(a=>PA[a.id]=a);const top=(f,n)=>{const x=S.reduce((b,a)=>f(a)>(b?f(b):-1)?a:b,null);if(x&&f(x)>0)(BD[x.id]=BD[x.id]||[]).push(n)};top(a=>a.dist,'🏆 Más larga');top(a=>a.up,'⛰ Más desnivel');top(a=>a.mov>=1200?a.dist/a.mov:0,'⚡ Más rápida');top(a=>a.mov,'⏱ Más tiempo')}catch(e){}
  all.forEach(r=>{if(r.fav)(BD[r.id]=BD[r.id]||[]).unshift('⭐ Favorita')});
  const q=(($('#tlQ')||{}).value||'').trim().toLowerCase(),fs=($('#tlSp')||{}).value||'';
  const done=all.filter(r=>(!q||(r.name||'').toLowerCase().includes(q))&&(!fs||(fs==='star'?BD[r.id]:(SPORTS[r.sport]?r.sport:'ruta')===fs)));
  if(!done.length){ul.innerHTML='<li class="none">Ninguna salida coincide con la búsqueda.</li>';return}
  const dia=['dom','lun','mar','mié','jue','vie','sáb'];let html='',cur='';
  for(const r of done){const d=rideDate(r),key=d?d.getFullYear()+'-'+d.getMonth():'x';
    if(key!==cur){cur=key;const same=done.filter(x=>{const dd=rideDate(x);return (dd?dd.getFullYear()+'-'+dd.getMonth():'x')===key}),km=same.reduce((s,x)=>s+actOf(x).km,0),up=same.reduce((s,x)=>s+actOf(x).up,0);
      html+=`<li class="tlm"><b>${d?MESL[d.getMonth()].replace(/^./,c=>c.toUpperCase())+' '+d.getFullYear():'Sin fecha'}</b><small>${same.length} ${same.length===1?'salida':'salidas'} · ${nf(km,km<100?1:0)} km · ↑${Math.round(up).toLocaleString('es-CL')} m</small></li>`}
    const a=actOf(r),A=r.act,sp=SPORTS[r.sport]?r.sport:'ruta',ph=ridePhotos(r),de=tlFrom(r),x=tlExtras(r,PA[r.id]);
    html+=`<li class="tle"><div class="tlc" data-card="${esc(r.id)}" role="button" tabindex="0" aria-label="Ver la salida ${esc(r.name)}"><div class="tlmap" data-mm="${esc(r.id)}"><div class="trk">${trackSvg(a.pts,320,170,null,'')}</div><img alt="" hidden></div>
      <span class="tldt">${d?dia[d.getDay()]+' '+d.getDate()+' '+MESL[d.getMonth()].slice(0,3)+(r.time?' · '+esc(r.time):''):'sin fecha'}</span><button class="tlmore" data-menu="${esc(r.id)}" aria-label="Opciones de la salida" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>
      <div class="tlb tlh"><div class="tltop"><div class="tlnm"><div class="t">${esc(r.name)}</div></div><small>${SPORTS[sp].n}${de?' · '+de:''}</small></div>
      ${BD[r.id]?`<div class="tlbd">${BD[r.id].map(b=>`<span class="tlbadge">${b}</span>`).join('')}</div>`:''}
      <div class="tl3"><span>${nf(a.km,1)} km<i>distancia</i></span><span>${a.mov?fmtDur(a.mov):'–'}<i>pedaleando</i></span><span>${a.spd?nf(a.spd,1)+' km/h':'–'}<i>promedio</i></span><span>${Math.round(a.up).toLocaleString('es-CL')} m<i>de subida</i></span></div>
      <div class="tlcb" data-cb="${esc(r.id)}">${tlCb.get(r.id)||''}</div>${x?`<div class="tlx">${x}</div>`:''}</div><div class="tlb">${ph.length?`<div class="tlph" data-ph="${esc(r.id)}">${ph.slice(0,4).map(p=>`<span data-pid="${esc(p.id)}"></span>`).join('')}${ph.length>4?`<em>+${ph.length-4}</em>`:''}</div>`:''}
      <div class="a tla" hidden>${A?`<button data-f3="${esc(r.id)}"><svg class="ic" aria-hidden="true"><use href="#i-film"/></svg> Ver en 3D</button><button data-pf="${esc(r.id)}"><svg class="ic" aria-hidden="true"><use href="#i-camera"/></svg> Fotos</button><button data-a="${esc(r.id)}">Análisis</button><button data-g="${esc(r.id)}">GPX</button><button data-s="${esc(r.id)}" class="strava">${A.strava?'Ver en Strava':'Subir a Strava'}</button>`:''}<button data-x="${esc(r.id)}" aria-label="Borrar">Borrar</button></div></div></div></li>`}
  ul.innerHTML=html;tlClimbWatch(ul);
  ul.querySelectorAll('.tlmap[data-mm]').forEach(el=>{const u=miniC[el.dataset.mm+':'+Math.max(240,Math.round(el.clientWidth)||320)+(document.documentElement.classList.contains('light')?'l':'d')];if(u){const im=el.querySelector('img');im.src=u;im.hidden=false}else if(miniIO)miniIO.observe(el)});
  ul.querySelectorAll('.tlph span[data-pid]').forEach(async s=>{const u=await photoSrc(s.dataset.pid);if(u)s.style.backgroundImage=`url(${u})`;s.onclick=()=>openPhoto(s.dataset.pid)})}
$('#formBox').addEventListener('click',e=>{const b=e.target.closest('[data-tl]');if(!b)return;viewRide(b.dataset.tl)});
$('#plQ').addEventListener('input',renderRides);$('#tlQ').addEventListener('input',renderRides);$('#tlSp').onchange=renderRides;$('#plSp').onchange=renderRides;['#plKm','#plUp','#plDf'].forEach(k=>$(k).onchange=renderRides);$('#plNear').onclick=()=>{const b=$('#plNear');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));renderRides()};
[['#plDt','#plNd'],['#plNd','#plDt']].forEach(([a,b])=>$(a).onclick=()=>{const on=$(a).getAttribute('aria-pressed')!=='true';$(a).setAttribute('aria-pressed',String(on));if(on)$(b).setAttribute('aria-pressed','false');renderRides()});
$('#segP').onclick=()=>setSeg('P');$('#segH').onclick=()=>setSeg('H');$('#segG').onclick=()=>setSeg('G');

renderProfile();

