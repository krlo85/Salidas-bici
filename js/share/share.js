/* BiciCleteam · compartir ruta por link/QR y tarjeta de imagen
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- 7 · compartir ruta por link / QR ---- */
async function packStr(str){if(window.CompressionStream){const buf=await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();return 'z'+b64u(new Uint8Array(buf))}return 'j'+b64u(new TextEncoder().encode(str))}
async function unpackStr(s){const b=unb64u(s.slice(1));if(s[0]==='z'){const buf=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();return new TextDecoder().decode(buf)}return new TextDecoder().decode(b)}
let share=null;
/* link de una ruta guardada, sin abrirla (mismo formato que buildLink) */
async function rideLink(r){const T=r.track||[],o={v:1,n:r.name||'Salida',s:r.sport,d:r.date||'',h:r.time||'',o:(r.notes||'').slice(0,300)},W=(r.wps||[]).map(normW);
  if(!r.imported&&W.length)o.w=W.map(w=>[+w.lat.toFixed(5),+w.lng.toFixed(5),(w.name||'').slice(0,40)]);else o.t=thinIdx(T.length,350).map(i=>[+T[i][0].toFixed(5),+T[i][1].toFixed(5)]);
  return (CAP?WEB_URL:location.origin+location.pathname)+'#r='+await packStr(JSON.stringify(o))}
async function buildLink(){
  const o={v:1,n:$('#fName').value.trim()||'Salida',s:sport,d:$('#fDate').value,h:$('#fTime').value,o:$('#fNotes').value.slice(0,300)};
  if(!imported&&wps.length)o.w=wps.map(w=>[+w.lat.toFixed(5),+w.lng.toFixed(5),(w.name||'').slice(0,40)]);
  else o.t=thinIdx(track.length,350).map(i=>[+track[i][0].toFixed(5),+track[i][1].toFixed(5)]);
  const data=await packStr(JSON.stringify(o));
  const g=$('#shGroup').checked?`&g=${share.gid}.${share.gk}`:'';
  return `${CAP?WEB_URL:location.origin+location.pathname}#r=${data}${g}`;
}
async function renderShare(){
  const link=await buildLink();share.link=link;$('#shLink').value=link;
  const S=stats(),dt=$('#fDate').value?$('#fDate').value.split('-').reverse().join('/'):'',name=$('#fName').value.trim()||'Salida en bici';
  share.text=`🚴 ${name}${dt?` · ${dt} ${$('#fTime').value}`:''}\n${nf(S.D/1000,1)} km · ↑${Math.round(S.up)} m · ${SPORTS[sport].n}${$('#shGroup').checked?'\nSeguimiento en vivo del grupo incluido.':''}\nÁbrela aquí: ${link}`;
  $('#shWa').href='https://wa.me/?text='+encodeURIComponent(share.text);
  const q=$('#shQr');q.innerHTML='<p class="note">Generando QR…</p>';
  try{await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');const qr=qrcode(0,'L');qr.addData(link);qr.make();q.innerHTML=qr.createSvgTag({cellSize:3,margin:2,scalable:true})}
  catch(e){q.innerHTML='<p class="note">La ruta es muy larga para un QR: comparte el link.</p>'}
  $('#shNameRow').hidden=!$('#shGroup').checked;
}
$('#bShare').onclick=async()=>{
  if(track.length<2)return toast('Primero arma la ruta');
  share={gid:grp?grp.id:rnd(9),gk:grp?grp.k:rnd(16)};$('#shName').value=(grp&&grp.name)||localStorage.getItem('salidas-bici-nombre')||'';
  $('#mShare').hidden=false;await renderShare();
};
$('#shGroup').onchange=renderShare;let shareFromList=false;
$('#shClose').onclick=()=>{$('#mShare').hidden=true;if(shareFromList){shareFromList=false;resetPlan();showTab('mine')}};
$('#shOff').onclick=()=>$('#bOff').click();
function shareRide(id){openRide(id);shareFromList=true;setTimeout(()=>$('#bShare').click(),350)}
async function shareGo(){if(!$('#shGroup').checked)return true;const n=$('#shName').value.trim();if(!n){toast('Escribe tu nombre para el grupo');$('#shName').focus();return false}
  try{localStorage.setItem('salidas-bici-nombre',n)}catch(e){}await joinGroup(share.gid,share.gk,n);return true}
$('#shWa').addEventListener('click',async e=>{if(!$('#shGroup').checked)return;if(!$('#shName').value.trim()){e.preventDefault();await shareGo();return}shareGo()});
/* ---- 14 · tarjeta de la ruta para WhatsApp (como las de Strava): mapa, datos y perfil en una imagen ---- */
const CARD_W=1080,CARD_H=1350;
/* teselas para miniaturas y tarjetas: el mapa predeterminado (Mapbox) y, si no carga, OpenStreetMap; sin mapa oscuro invertido */
function cardTile(z,x,y){return new Promise(res=>{const n=2**z;x=((x%n)+n)%n;if(y<0||y>=n)return res(null);
  const urls=[...(MB?[`https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/tiles/256/${z}/${x}/${y}?access_token=${MAPBOX_PK}`]:[]),`https://tile.openstreetmap.org/${z}/${x}/${y}.png`];
  const tryU=k=>{if(k>=urls.length)return res(null);const im=new Image();im.crossOrigin='anonymous';const t=setTimeout(()=>{im.src='';tryU(k+1)},8000);
    im.onload=()=>{clearTimeout(t);res(im)};im.onerror=()=>{clearTimeout(t);tryU(k+1)};im.src=urls[k]};tryU(0)})}
const wPx=(lat,lng,z)=>{const s=256*2**z,r=lat*Math.PI/180;return [(lng+180)/360*s,(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*s]};
async function drawCardMap(ctx,X,Y,W,H,pts){
  const pad=70,pT=250,pB=110,aW=W-2*pad,aH=H-pT-pB;let z=17,b;
  for(;z>=3;z--){const p=pts.map(q=>wPx(q[0],q[1],z));b={x0:Math.min(...p.map(q=>q[0])),x1:Math.max(...p.map(q=>q[0])),y0:Math.min(...p.map(q=>q[1])),y1:Math.max(...p.map(q=>q[1]))};
    if(b.x1-b.x0<=aW/2&&b.y1-b.y0<=aH/2)break}
  /* escala ≥2 para que el mapa se vea nítido; centro en la ruta */
  const k=Math.min(4,aW/Math.max(1,b.x1-b.x0),aH/Math.max(1,b.y1-b.y0)),cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,oy=Y+pT+aH/2;
  const toC=(wx,wy)=>[X+W/2+(wx-cx)*k,oy+(wy-cy)*k];
  ctx.save();ctx.beginPath();ctx.rect(X,Y,W,H);ctx.clip();ctx.fillStyle='#eef0ea';ctx.fillRect(X,Y,W,H);
  const tx0=Math.floor((cx-W/2/k)/256),tx1=Math.floor((cx+W/2/k)/256),ty0=Math.floor((cy-(oy-Y)/k)/256),ty1=Math.floor((cy+(Y+H-oy)/k)/256),jobs=[];
  for(let tx=tx0;tx<=tx1;tx++)for(let ty=ty0;ty<=ty1;ty++)jobs.push(cardTile(z,tx,ty).then(im=>({im,tx,ty})));
  /* sin mapa oscuro (pedido del usuario, 2026-12-20): el mapa va claro, tal cual */
  ctx.filter='none';
  for(const {im,tx,ty} of await Promise.all(jobs)){if(!im)continue;const [px,py]=toC(tx*256,ty*256);ctx.drawImage(im,px,py,256*k+1,256*k+1)}
  ctx.filter='none';
  /* degradados para que el texto se lea sobre el mapa */
  let g=ctx.createLinearGradient(0,Y,0,Y+260);g.addColorStop(0,'#0b0d10f2');g.addColorStop(1,'#0b0d1000');ctx.fillStyle=g;ctx.fillRect(X,Y,W,260);
  g=ctx.createLinearGradient(0,Y+H-160,0,Y+H);g.addColorStop(0,'#0b0d1000');g.addColorStop(1,'#0b0d10');ctx.fillStyle=g;ctx.fillRect(X,Y+H-160,W,160);
  const P=pts.map(q=>toC(...wPx(q[0],q[1],z)));
  const line=(w,c)=>{ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.lineWidth=w;ctx.strokeStyle=c;ctx.lineJoin=ctx.lineCap='round';ctx.stroke()};
  line(17,'#0b0d10');line(9,'#ff6a00');
  const dot=(p,c,t)=>{ctx.beginPath();ctx.arc(p[0],p[1],19,0,7);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.stroke();ctx.fillStyle='#fff';ctx.font='800 20px Satoshi,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,p[0],p[1]+1)};
  const loop=hav(pts[0],pts[pts.length-1])<150;
  if(!loop)dot(P[P.length-1],'#d7263d','B');dot(P[0],'#2f9e5b',loop?'⟲':'A');
  ctx.restore();
}
function drawCardProfile(ctx,X,Y,W,H){
  const n=samples.length;if(n<2||samples.some(p=>p.e==null))return false;
  const D=samples[n-1].d,es=samples.map(p=>p.e),lo=Math.min(...es),hi=Math.max(...es),rg=Math.max(40,hi-lo),bot=Y+H-34;
  const sx=d=>X+d/D*W,sy=e=>bot-(e-lo)/rg*(H-60);
  for(let i=1;i<n;i++){const a=samples[i-1],b=samples[i];ctx.beginPath();ctx.moveTo(sx(a.d),bot);ctx.lineTo(sx(a.d),sy(a.e));ctx.lineTo(sx(b.d)+.6,sy(b.e));ctx.lineTo(sx(b.d)+.6,bot);ctx.closePath();
    ctx.fillStyle=GC(gradeAvg((a.d+b.d)/2,300));ctx.globalAlpha=.85;ctx.fill();ctx.globalAlpha=1}
  ctx.beginPath();samples.forEach((p,i)=>i?ctx.lineTo(sx(p.d),sy(p.e)):ctx.moveTo(sx(p.d),sy(p.e)));ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
  ctx.fillStyle='#9aa3ab';ctx.font='600 24px Satoshi,sans-serif';ctx.textBaseline='alphabetic';
  ctx.textAlign='left';ctx.fillText('0 km',X,Y+H);ctx.textAlign='right';ctx.fillText(fmtKm(D),X+W,Y+H);
  ctx.textAlign='left';ctx.fillText(Math.round(hi)+' m',X,Y+18);ctx.fillText(Math.round(lo)+' m',X,bot-8);
  /* la subida más dura, marcada en la cima */
  const c=climbs.slice().sort((a,b)=>b.score-a.score)[0];
  if(c){const px=sx(c.e),py=sy(c.top);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(px,py-10);ctx.lineTo(px-9,py-24);ctx.lineTo(px+9,py-24);ctx.fill();
    ctx.font='700 24px Satoshi,sans-serif';const t=`${cName(c)} · ${nf(c.len/1000,1)} km al ${nf(c.avg,1)} %`;ctx.textAlign=px>X+W*.6?'right':px<X+W*.4?'left':'center';ctx.fillText(t,Math.min(X+W,Math.max(X,px)),py-32)}
  return true}
async function makeCard(){
  await document.fonts.ready.catch(()=>{});
  const cv=document.createElement('canvas');cv.width=CARD_W;cv.height=CARD_H;const ctx=cv.getContext('2d');
  ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,CARD_W,CARD_H);
  await drawCardMap(ctx,0,0,CARD_W,780,thinIdx(track.length,1500).map(i=>track[i]));
  const S=stats(),name=$('#fName').value.trim()||'Salida en bici',sp=SPORTS[sport];
  /* encabezado: marca y nombre */
  ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle=MC.spd;ctx.font='800 34px Satoshi,sans-serif';ctx.fillText('BICICLETEAM',56,82);
  ctx.fillStyle='#fff';let fs=64;ctx.font=`800 ${fs}px Satoshi,sans-serif`;while(ctx.measureText(name).width>CARD_W-112&&fs>36){fs-=4;ctx.font=`800 ${fs}px Satoshi,sans-serif`}
  ctx.fillText(name,56,82+fs+8);
  const dt=$('#fDate').value;if(dt){const d=new Date(dt+'T12:00');ctx.fillStyle='#c9d0d8';ctx.font='600 32px Satoshi,sans-serif';
    ctx.fillText(d.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,m=>m.toUpperCase())+($('#fTime').value?' · '+$('#fTime').value+' h':''),56,82+fs+58)}
  /* cifras grandes */
  const [dn]=difficulty(S.D,S.up,sport),cells=[['Distancia',fmtKm(S.D)],['Subida','↑ '+Math.round(S.up)+' m'],['Tiempo aprox.',fmtH(planHours(S))],['Dificultad',dn+' · '+sp.n]];
  cells.forEach(([l,v],i)=>{const x=56+(i%2)*500,y=840+Math.floor(i/2)*125;ctx.fillStyle='#9aa3ab';ctx.font='600 28px Satoshi,sans-serif';ctx.fillText(l,x,y);
    ctx.fillStyle='#fff';ctx.font='700 58px Satoshi,sans-serif';ctx.fillText(v,x,y+60)});
  const okP=drawCardProfile(ctx,56,1085,CARD_W-112,200);
  ctx.fillStyle='#6b7480';ctx.font='600 22px Satoshi,sans-serif';ctx.textAlign='right';ctx.fillText('Mapa © OpenStreetMap',CARD_W-40,CARD_H-22);
  if(!okP){ctx.textAlign='left';ctx.fillStyle='#9aa3ab';ctx.font='600 28px Satoshi,sans-serif';ctx.fillText('Perfil de elevación no disponible',56,1200)}
  return new Promise(r=>cv.toBlob(r,'image/png'));
}
let cardBlob=null;
$('#shCard').onclick=async()=>{
  if(track.length<2)return toast('Primero arma la ruta');
  const m=$('#mCard');m.hidden=false;$('#cardImg').hidden=true;$('#cardWait').hidden=false;$('#cardGo').disabled=true;
  try{cardBlob=await makeCard();const u=URL.createObjectURL(cardBlob),im=$('#cardImg');if(im.src)URL.revokeObjectURL(im.src);im.src=u;im.hidden=false;$('#cardGo').disabled=false}
  catch(e){toast('No se pudo crear la imagen');m.hidden=true}
  $('#cardWait').hidden=true};
$('#cardGo').onclick=async()=>{
  if(!cardBlob)return;if(!await shareGo())return;
  const fn=fileName($('#fName').value.trim()||'ruta')+'.png',bytes=new Uint8Array(await cardBlob.arrayBuffer()),text=share&&share.text||'';
  if(CAP){try{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
      const w=await NP.Filesystem.writeFile({path:fn,data:btoa(s),directory:'CACHE'});await NP.Share.share({title:'Ruta BiciCleteam',text,files:[w.uri],dialogTitle:'Compartir la ruta'})}
    catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('No se pudo compartir la imagen')}return}
  try{const f=new File([bytes],fn,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text});return}}
  catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(cardBlob);a.download=fn;document.body.append(a);a.click();a.remove();
  try{await navigator.clipboard.writeText(text);toast('Imagen descargada · el link quedó copiado para pegarlo junto a la imagen')}catch(e){toast('Imagen descargada')}};
$('#cardClose').onclick=()=>$('#mCard').hidden=true;
