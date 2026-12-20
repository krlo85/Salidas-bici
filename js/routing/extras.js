/* BiciCleteam · extras de ruta: aire/UV, viento, agua, POI, curvas, fantasma, avisos
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ================= funciones extra ================= */
/* ---- utilidades ---- */
const b64u=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const rnd=n=>b64u(crypto.getRandomValues(new Uint8Array(n)));
/* librerías externas con su huella (SRI): si el CDN entrega otro archivo, no se ejecuta */
const SRI={'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js':'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k','https://cdn.jsdelivr.net/npm/mqtt@5.17.0/dist/mqtt.min.js':'sha384-lZUG9jmSBWAyKNozVczkWRUdfxVgKyhOKY1Do0G71s6q+DxHIsq+JAHZNGb9nFoO'};
const scripts={};function loadScript(u){return scripts[u]||(scripts[u]=new Promise((ok,ko)=>{const s=document.createElement('script');s.src=u;if(SRI[u]){s.integrity=SRI[u];s.crossOrigin='anonymous'}s.onload=ok;s.onerror=()=>{delete scripts[u];ko(new Error('script'))};document.head.append(s)}))}
let tcKey='',tcArr=[];
function tcum(){const k=track.length+':'+(track[0]||[]).slice(0,2).join()+':'+(track[track.length-1]||[]).slice(0,2).join();if(k!==tcKey){tcKey=k;tcArr=cum(track)}return tcArr}
function projRange(P,lo,hi,c){const cl=Math.cos(P[0]*Math.PI/180),M=111320;let best={off:1e9,k:0,d:0};
  for(let k=lo;k<hi;k++){const a=track[k],b=track[k+1],ax=(a[1]-P[1])*M*cl,ay=(a[0]-P[0])*M,dx=(b[1]-a[1])*M*cl,dy=(b[0]-a[0])*M,L2=dx*dx+dy*dy||1e-9;
    const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L2)),o=Math.hypot(ax+t*dx,ay+t*dy);if(o<best.off)best={off:o,k,d:c[k]+t*(c[k+1]-c[k])}}
  return best}
const projTrack=P=>track.length<2?null:projRange(P,0,track.length-1,tcum());
function trackAt(d){const c=tcum(),n=track.length,D=c[n-1];d=Math.max(0,Math.min(D,d));let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(c[m]<=d)lo=m;else hi=m}const f=(d-c[lo])/((c[hi]-c[lo])||1);return [track[lo][0]+(track[hi][0]-track[lo][0])*f,track[lo][1]+(track[hi][1]-track[lo][1])*f]}
const mmss=s=>{s=Math.round(Math.abs(s));return Math.floor(s/60)+':'+pad(s%60)};

/* ---- 2 · calidad del aire / UV · 8 · viento a la vuelta ---- */
let wxData=null;
const pmCat=v=>v==null?['–','var(--mute)']:v<50?['Buena','#2f9e5b']:v<80?['Regular','#d9a400']:v<110?['Alerta','#ef7d1a']:v<170?['Preemergencia','#d7263d']:['Emergencia','#7d0f1e'];
const uvCat=v=>v==null?'–':v<3?'bajo':v<6?'moderado':v<8?'alto':v<11?'muy alto':'extremo';
function windStats(from,a,b,rev){
  if(track.length<2)return null;const c=tcum(),D=c[c.length-1]||1;let h=0,t=0,x=0;const r=Math.PI/180;
  for(let k=0;k<track.length-1;k++){
    const f0=(rev?D-c[k+1]:c[k])/D,f1=(rev?D-c[k]:c[k+1])/D;if(f1<a||f0>b)continue;
    const L=c[k+1]-c[k];if(L<1)continue;let br=bearing(track[k],track[k+1]);if(rev)br=(br+180)%360;
    const rel=Math.cos((from-br)*r);if(rel>0.5)h+=L;else if(rel<-0.5)t+=L;else x+=L}
  const T=h+t+x||1;return {h:Math.round(h/T*100),t:Math.round(t/T*100),c:Math.round(x/T*100)}
}
const isLoop=()=>track.length>1&&hav(track[0],track[track.length-1])<600;
function returnWindTip(dir,spd){
  if(track.length<2)return '';
  if(spd<8)return `<p class="note">Viento suave (${Math.round(spd)} km/h): no influye mucho en el sentido de la ruta.</p>`;
  const cur=windStats(dir,.5,1,false);if(!cur)return '';
  let t=`<p class="note">En la segunda mitad (la vuelta): <b>${cur.t} %</b> a favor · ${cur.h} % en contra.</p>`;
  if(isLoop()){const rv=windStats(dir,.5,1,true);
    if((rv.t-rv.h)-(cur.t-cur.h)>15)t+=`<div class="tip">Si haces el circuito <b>al revés</b>, a la vuelta tendrás ${rv.t} % de viento a favor (ahora ${cur.t} %). <button data-act="rev">Invertir ruta</button></div>`;
    else if(cur.t>=cur.h)t+='<div class="tip ok">Buen sentido: tendrás el viento más a favor a la vuelta, cuando estés más cansado.</div>'}
  return t;
}
$('#wx').addEventListener('click',e=>{const b=e.target.closest('button[data-act=rev]');if(b){$('#bRev').click();toast('Ruta invertida')}});
let wxRoute=null;
const REL_COL={c:'#d7263d',f:'#2f9e5b',l:'#9aa3ab'},REL_TX={c:'en contra',f:'a favor',l:'lateral'};
function etaFn(){return d=>secAt(d)/3600}
const r0=v=>v==null?'–':Math.round(v);
const relWind=(from,br,ws)=>{if(ws==null||from==null||ws<8)return 'l';const r=Math.cos((from-br)*Math.PI/180);return r>0.5?'c':r<-0.5?'f':'l'};
const hmT=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const pcts=o=>{const T=o.c+o.f+o.l||1;return {c:Math.round(o.c/T*100),f:Math.round(o.f/T*100),l:Math.round(o.l/T*100)}};
async function weather(){
  const box=$('#wx'),date=$('#fDate').value,time=$('#fTime').value||'08:00';
  const st=track[0]||(wps[0]&&[wps[0].lat,wps[0].lng]);
  if(!st){box.className='note';box.textContent='Marca el inicio y elige fecha y hora.';wxKey='';wxData=null;wxRoute=null;return}
  if(!date){box.className='note';box.textContent='Elige una fecha.';return}
  const k=[st[0].toFixed(3),st[1].toFixed(3),date,time,track.length,samples.length,sport,$('#fSpd').value].join('|');if(k===wxKey)return;wxKey=k;
  const days=Math.round((parseYmd(date)-parseYmd(ymd(new Date())))/864e5);
  box.className='note';wxData=null;wxRoute=null;
  if(days<0){box.textContent='Esta fecha ya pasó.';return}
  if(days>15){box.textContent='El pronóstico está disponible hasta 16 días antes. Vuelve a mirar más cerca de la fecha.';return}
  box.textContent='Cargando el clima de la ruta…';
  try{
    const [H,M]=time.split(':').map(Number),dep=parseYmd(date);dep.setHours(H,M,0,0);
    const route=track.length>1&&samples.length>1,c=route?tcum():[0],D=route?c[c.length-1]:0,eta=etaFn();
    const n=route?Math.min(13,Math.max(2,Math.ceil(D/Math.max(2500,D/12))+1)):1;
    const pts=[...Array(n).keys()].map(i=>{const d=n>1?D*i/(n-1):0;return {d,P:route?trackAt(d):st,t:new Date(dep.getTime()+(route?eta(d):0)*36e5),br:route?bearing(trackAt(Math.max(0,d-150)),trackAt(Math.min(D,d+150))):0}});
    const endDate=ymd(pts[pts.length-1].t),la=pts.map(p=>p.P[0].toFixed(3)).join(','),lo=pts.map(p=>p.P[1].toFixed(3)).join(',');
    const [fw,aq]=await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=temperature_2m,precipitation_probability,wind_speed_10m,wind_direction_10m,uv_index&timezone=auto&start_date=${date}&end_date=${endDate}`).then(r=>r.json()),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&hourly=pm2_5&timezone=auto&start_date=${date}&end_date=${endDate}`).then(r=>r.ok?r.json():null).catch(()=>null)]);
    if(k!==wxKey)return;
    const F=Array.isArray(fw)?fw:[fw],A=aq?(Array.isArray(aq)?aq:[aq]):[];
    const hk=t=>{const x=new Date(t.getTime()+30*60000);return `${ymd(x)}T${pad(x.getHours())}:00`};
    const at=(i,t)=>{const h=F[Math.min(i,F.length-1)].hourly,j=h.time.indexOf(hk(t)),a=A[i]&&A[i].hourly,ja=a?a.time.indexOf(hk(t)):-1;
      /* si no hay pronóstico para esa hora, sin dato (antes se usaba la primera hora del día sin avisar) */
      if(j<0)return {T:null,R:null,W:null,dir:null,uv:null,pm:a&&ja>=0?a.pm2_5[ja]:null};
      return {T:h.temperature_2m[j],R:h.precipitation_probability[j],W:h.wind_speed_10m[j],dir:h.wind_direction_10m[j],uv:h.uv_index?h.uv_index[j]:null,pm:a&&ja>=0?a.pm2_5[ja]:null}};
    pts.forEach((p,i)=>{Object.assign(p,at(i,p.t));p.rel=relWind(p.dir,p.br,p.W)});
    const p0=pts[0];wxData={T:p0.T,dir:p0.dir,ws:p0.W,uv:p0.uv,pm:p0.pm,rain:p0.R};
    const near=d=>{let b=0;for(let i=1;i<pts.length;i++)if(Math.abs(pts[i].d-d)<Math.abs(pts[b].d-d))b=i;return b};
    let segCol=[],all={c:0,f:0,l:0},half={c:0,f:0,l:0},rev={c:0,f:0,l:0},revTip='';
    if(route){
      for(let q=0;q<track.length-1;q++){const L=c[q+1]-c[q],dm=(c[q]+c[q+1])/2,p=pts[near(dm)],br=bearing(track[q],track[q+1]);
        const r=L<0.5?'l':relWind(p.dir,br,p.W);segCol.push(REL_COL[r]);all[r]+=L;if(dm>D/2)half[r]+=L;
        if(isLoop()){const dp=D-dm;if(dp>D/2){const x=at(near(dm),new Date(dep.getTime()+eta(dp)*36e5));rev[relWind(x.dir,(br+180)%360,x.W)]+=L}}}
      if(isLoop()){const a=pcts(half),b=pcts(rev);
        if((b.f-b.c)-(a.f-a.c)>15)revTip=`<div class="tip">Si haces el circuito <b>al revés</b>, a la vuelta tendrás ${b.f} % de viento a favor (ahora ${a.f} %). <button data-act="rev">Invertir ruta</button></div>`;
        else if(a.f>=a.c&&a.f>=20)revTip='<div class="tip ok">Buen sentido: tendrás el viento más a favor a la vuelta, cuando estés más cansado.</div>'}
    }
    wxRoute=route?{pts,segCol}:null;
    const dir=p0.dir==null?'':['N','NE','E','SE','S','SO','O','NO'][Math.round(p0.dir/45)%8],[pl,pc]=pmCat(p0.pm);
    let h=`<div class="wx"><div><small>Temp.</small><span class="num">${r0(p0.T)}°</span></div><div><small>Lluvia</small><span class="num">${p0.R??'–'}%</span></div><div><small>Viento ${dir}</small><span class="num">${r0(p0.W)}<small> km/h</small></span></div>
      <div><small>Aire · PM2,5</small><span class="num" style="color:${pc}">${p0.pm==null?'–':Math.round(p0.pm)}<small> µg/m³</small></span><small style="color:${pc};font-weight:700">${pl}</small></div><div><small>Índice UV</small><span class="num">${p0.uv==null?'–':Math.round(p0.uv)}</span><small>${uvCat(p0.uv)}</small></div><div><small>Luz</small><span class="num" id="wxSun">–</span><small>puesta de sol</small></div></div>
      <p class="note">Al partir, a las ${esc(time)} · Open-Meteo</p>`;
    if(route){
      const A_=pcts(all),R_=pcts(half),Tmax=pts.reduce((m,p)=>(p.T??-99)>(m.T??-99)?p:m),Rmax=pts.reduce((m,p)=>(p.R??0)>(m.R??0)?p:m),pms=pts.filter(p=>p.pm!=null),PMx=pms.length?pms.reduce((m,p)=>p.pm>m.pm?p:m):null,UVx=pts.reduce((m,p)=>(p.uv??0)>(m.uv??0)?p:m);
      h+=`<h4 class="wh">Clima en la ruta</h4><p class="note" style="margin-top:0">Según la hora en que pasarás por cada punto (llegada aprox. ${hmT(pts[pts.length-1].t)}).</p>
        <div class="wroute">${pts.map(p=>{const[al,ac]=pmCat(p.pm);return `<div><b>km ${nf(p.d/1000,0)}</b><small>${hmT(p.t)}</small><span class="num">${r0(p.T)}°</span><small>lluvia ${p.R??'–'} %</small><small style="color:${REL_COL[p.rel]};font-weight:700">${r0(p.W)} km/h ${p.W==null?'':p.W<8?'suave':REL_TX[p.rel]}</small><small style="color:${ac}">aire: ${al.toLowerCase()}</small></div>`}).join('')}</div>
        <p class="note"><b>Viento:</b> en contra en ${A_.c} % del recorrido y a favor en ${A_.f} %. <b>A la vuelta</b> (segunda mitad): ${R_.f} % a favor · ${R_.c} % en contra. Toca <b>Viento</b> en el mapa para ver la ruta coloreada.</p>${revTip}
        <p class="note">Máxima ${r0(Tmax.T)}° (km ${nf(Tmax.d/1000,0)}, ${hmT(Tmax.t)}) · lluvia hasta ${Rmax.R??0} %${UVx.uv>=8?` · UV ${Math.round(UVx.uv)} a las ${hmT(UVx.t)}: usa bloqueador`:''}.${PMx?` Aire: peor ${pmCat(PMx.pm)[0].toLowerCase()} (${Math.round(PMx.pm)} µg/m³ en el km ${nf(PMx.d/1000,0)}).`:''}${PMx&&PMx.pm>=80?' <b>Considera otra hora o día.</b>':''}</p>`;
    }else if(p0.W!=null)h+=returnWindTip(p0.dir,p0.W);
    h+='<p class="note" style="font-size:12px">Aire: referencia de episodios críticos en Chile (PM2,5): 80 alerta · 110 preemergencia · 170 emergencia.</p>';
    box.className='';box.innerHTML=h;
    if(cmode==='wind')renderRoute();sunInfo();planFood();
  }catch(e){box.className='note';box.textContent='No se pudo cargar el pronóstico.';wxKey=''}
}

/* ---- fuentes de agua en la ruta ---- */
/* Overpass: prueba varios servidores con 12 s de espera cada uno */
const OVERPASS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function overpass(q,ms=12000){let last=new Error('overpass');
  for(const u of OVERPASS){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);
    try{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q),signal:ac.signal});if(r.ok)return await r.json();last=new Error('http '+r.status)}
    catch(e){last=e}finally{clearTimeout(t)}}
  throw last}
let water=[],waterKey='',waterSt='';const waterLayer=L.layerGroup().addTo(map);
async function routeWater(){
  if(track.length<2){water=[];waterSt='';waterLayer.clearLayers();return}
  tcum();const k=tcKey||track.length;if(k===waterKey)return;waterKey=k;water=[];waterSt='load';waterLayer.clearLayers();planFood();
  try{const b=L.latLngBounds(track.map(p=>[p[0],p[1]])).pad(.02);
    const q=`[out:json][timeout:25];node["amenity"="drinking_water"](${b.getSouth().toFixed(4)},${b.getWest().toFixed(4)},${b.getNorth().toFixed(4)},${b.getEast().toFixed(4)});out body 500;`;
    const j=await overpass(q);if(k!==waterKey)return;waterSt='ok';
    water=(j.elements||[]).map(n=>{const pr=projTrack([n.lat,n.lon]);return pr&&pr.off<=60?{d:pr.d,lat:n.lat,lng:n.lon,name:(n.tags&&n.tags.name)||''}:null}).filter(Boolean).sort((a,b)=>a.d-b.d);
    water=water.filter((w,i)=>!i||w.d-water[i-1].d>150);
    waterLayer.clearLayers();water.forEach(w=>L.marker([w.lat,w.lng],{icon:L.divIcon({className:'',html:'<div class="wd"></div>',iconSize:[18,18],iconAnchor:[9,18]}),title:'Agua potable'}).bindPopup(`<b>Agua potable</b><br><small>km ${nf(w.d/1000,1)} de la ruta${w.name?' · '+esc(w.name):''}</small>`).addTo(waterLayer));
    planFood();
  }catch(e){if(k===waterKey){waterSt='err';planFood()}}
}
/* ---- 7 · puntos de interés en la ruta (como los Highlights de Komoot): cafés, talleres de bici y miradores de OpenStreetMap ---- */
const POIT={cafe:{e:ic('coffee'),n:'Cafés',one:'Café',off:80},bike:{e:ic('wrench'),n:'Talleres y bombines',one:'Taller de bici',off:120},view:{e:ic('eye'),n:'Miradores',one:'Mirador',off:200}};
let pois=[],poiKey='',poiSt='';const poiLayer=L.layerGroup();
const poiOn=()=>localStorage.getItem('salidas-bici-poi')!=='0';
async function routePOI(){
  if(track.length<2){pois=[];poiSt='';poiLayer.clearLayers();renderPOI();return}
  tcum();const k=tcKey||track.length;if(k===poiKey)return;poiKey=k;pois=[];poiSt='load';poiLayer.clearLayers();renderPOI();
  try{const pts=thinIdx(track.length,180).map(i=>track[i][0].toFixed(5)+','+track[i][1].toFixed(5)).join(',');
    const q=`[out:json][timeout:30];(nwr["amenity"="cafe"](around:80,${pts});nwr["shop"="bicycle"](around:120,${pts});nwr["amenity"="bicycle_repair_station"](around:120,${pts});nwr["tourism"="viewpoint"](around:200,${pts}););out center 400;`;
    const j=await overpass(q,25000);if(k!==poiKey)return;poiSt='ok';
    const o=[];for(const n of j.elements||[]){const la=n.lat??(n.center&&n.center.lat),lo=n.lon??(n.center&&n.center.lon),t=n.tags||{};if(la==null)continue;
      const ty=t.amenity==='cafe'?'cafe':t.tourism==='viewpoint'?'view':'bike',pr=projTrack([la,lo]);if(!pr||pr.off>POIT[ty].off)continue;
      o.push({ty,d:pr.d,lat:la,lng:lo,name:t.name||'',rep:t.amenity==='bicycle_repair_station'})}
    o.sort((a,b)=>a.d-b.d);pois=o.filter((p,i)=>!o.slice(0,i).some(q=>q.ty===p.ty&&Math.abs(q.d-p.d)<150));
    drawPOI();renderPOI();
  }catch(e){if(k===poiKey){poiSt='err';renderPOI()}}}
function drawPOI(){poiLayer.clearLayers();if(!poiOn()){map.removeLayer(poiLayer);return}poiLayer.addTo(map);
  pois.forEach(p=>L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',html:`<div class="poim">${POIT[p.ty].e}</div>`,iconSize:[30,30],iconAnchor:[15,15]}),title:POIT[p.ty].one})
    .bindPopup(`<b>${POIT[p.ty].e} ${esc(p.name||(p.rep?'Bombín y herramientas':POIT[p.ty].one))}</b><br><small>km ${nf(p.d/1000,1)} de la ruta</small>`).addTo(poiLayer))}
function renderPOI(){const el=$('#poiBox');if(!el)return;
  if(track.length<2){el.innerHTML='';return}
  if(poiSt==='load'){el.innerHTML='<p class="note">Buscando cafés, talleres y miradores en la ruta…</p>';return}
  if(poiSt==='err'){el.innerHTML='<p class="note">No se pudieron buscar los puntos de interés. <button class="lnk" data-act="poi">Reintentar</button></p>';return}
  const g=Object.keys(POIT).map(ty=>{const L_=pois.filter(p=>p.ty===ty);return L_.length?`<li><details class="poid"><summary><b>${POIT[ty].e} ${POIT[ty].n}</b><em>${L_.length}</em></summary><span>${L_.map(p=>`<button class="poik" data-d="${p.d}" title="${esc(p.name)}">km ${nf(p.d/1000,1)}${p.name?` · ${esc(p.name.slice(0,22))}`:''}</button>`).join('')}</span></details></li>`:''}).join('');
  el.innerHTML=`<h4 class="sub" style="margin:14px 0 6px">En la ruta</h4>${g?`<ul class="poil">${g}</ul>`:'<p class="note">No hay cafés, talleres ni miradores registrados en OpenStreetMap cerca de esta ruta.</p>'}
    <label class="lsw"><span>Mostrar en el mapa</span><input type="checkbox" id="poiShow"${poiOn()?' checked':''}></label>`;
  $('#poiShow').onchange=e=>{try{localStorage.setItem('salidas-bici-poi',e.target.checked?'1':'0')}catch(err){}drawPOI()}}
/* desplegar Terreno y Viento y clima; el resumen se arma con las primeras cifras de la tarjeta */
document.querySelectorAll('.fold').forEach(c=>{const hd=c.querySelector('.foldh'),tg=()=>{const on=!c.classList.contains('open');c.classList.toggle('open',on);hd.setAttribute('aria-expanded',String(on))};hd.onclick=tg;hd.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tg()}};
  const sum=()=>{let t='';if(c.id==='cNavS'){const on=id=>$(id)&&$(id).checked,e=$('#fEat');const dk=$('#fDrink'),p=[dk&&+dk.value?'Beber cada '+dk.value+' min':'Sin recordatorio de beber',e&&+e.value?'comer cada '+e.value:'sin comer'];if(on('#preEat'))p.push('comer antes de subidas');if(on('#toneOn'))p.push('tonos');if(on('#cproOn'))p.push('vista de subida');if(on('#dayOn'))p.push('mapa claro de día');if(on('#simOn'))p.push('Simular');t=p.join(' · ')}else if(c.id==='cPerf'){const v=id=>{const e=$(id);return e?(e.value||e.placeholder):''};const P=(()=>{try{return prof}catch(x){return {}}})();t=(P.age?P.age+' años · ':'')+(P.kg?nf(P.kg,P.kg%1?1:0)+' kg · ':'')+'FC máx. '+String(P.hrMax||v('#pfMax')).replace(' (estimada)','')+' · reposo '+v('#pfRest')+' · '+($('#paceOn')&&$('#paceOn').checked?'ritmo propio activado':'ritmo de referencia')}else if(c.id==='cTer'){const tx=e=>[...e.childNodes].map(n=>(n.textContent||'').trim()).filter(Boolean).join(' ');const li=[...c.querySelectorAll('.leg li')].slice(0,2).map(tx);t=li.join(' · ')}else{const ns=[...c.querySelectorAll('.num')].slice(0,3).map(n=>{const lb=n.parentElement.querySelector('small');return (lb?lb.textContent.trim().replace(/^./,m=>m.toUpperCase()).replace(/^(\S+)(.*)$/,(m,x,y)=>x.charAt(0)+x.slice(1).toLowerCase()+y)+' ':'')+n.textContent.replace(/\s+/g,' ').trim()});t=ns.join(' · ')}const f=c.querySelector('.fsum');if(f.textContent!==t)f.textContent=t};
  new MutationObserver(sum).observe(c,{childList:true,subtree:true,characterData:true});c.addEventListener('input',sum);c.addEventListener('change',sum);sum()});
/* Ajustes: cada desplegable abierto se cierra solo tras FOLD_MS sin tocarlo.
   Se reinicia con cada toque, cambio o tecla dentro de él, y no se cierra mientras se escribe o se elige en una lista. */
let FOLD_MS=20000;
function autoClose(el,isOpen,close){let t=null;const arm=()=>{clearTimeout(t);if(!isOpen())return;t=setTimeout(()=>{const a=document.activeElement;
    if(!isOpen())return;if(document.hidden||(a&&el.contains(a)&&a.matches('input,select,textarea'))){arm();return}close()},FOLD_MS)};
  ['pointerdown','input','change','keydown','focusin'].forEach(ev=>el.addEventListener(ev,arm,{passive:true,capture:true}));return arm}
document.querySelectorAll('#tab-set details.srow').forEach(d=>{const arm=autoClose(d,()=>d.open,()=>{d.open=false});d.addEventListener('toggle',arm)});
document.querySelectorAll('#tab-set .fold').forEach(c=>{const arm=autoClose(c,()=>c.classList.contains('open'),()=>{c.classList.remove('open');const h=c.querySelector('.foldh');if(h)h.setAttribute('aria-expanded','false')});
  new MutationObserver(arm).observe(c,{attributes:true,attributeFilter:['class']})});
$('#poiBox').addEventListener('click',e=>{const b=e.target.closest('.poik');if(b){const p=pois.find(x=>x.d==+b.dataset.d);if(p){if(!poiOn()){localStorage.setItem('salidas-bici-poi','1');drawPOI();renderPOI()}map.setView([p.lat,p.lng],16)}return}
  if(e.target.closest('[data-act=poi]')){poiKey='';routePOI()}});
$('#food').addEventListener('click',e=>{if(e.target.closest('button[data-act=water]')){waterKey='';routeWater()}});
function planFood(){
  const el=$('#food');if(!el)return;const S=stats();if(!S.D){el.textContent='';return}
  if(waterSt==='load'){el.textContent='Buscando fuentes de agua potable en la ruta…';return}
  if(waterSt==='err'){el.innerHTML='No se pudo consultar el agua potable: los servidores de OpenStreetMap no respondieron. <button data-act="water" style="min-height:44px;font-size:14px;margin-top:6px">Reintentar</button>';return}
  const gaps=[0,...water.map(w=>w.d),S.D];let gmax=0;for(let i=1;i<gaps.length;i++)gmax=Math.max(gmax,gaps[i]-gaps[i-1]);
  el.innerHTML=water.length?`Agua potable en la ruta: <b>${water.length}</b> ${water.length===1?'fuente':'fuentes'} (${water.slice(0,8).map(w=>'km '+nf(w.d/1000,1)).join(' · ')}${water.length>8?'…':''}). Tramo más largo sin agua: <b>${fmtKm(gmax)}</b>.`:'No hay fuentes de agua potable registradas cerca de la ruta.';
}
/* ---- 5 · curvas cerradas en bajada ---- */
let descCurves=[];
function findDescCurves(){
  descCurves=[];const n=track.length;if(n<3||samples.length<2||samples.some(p=>p.e==null))return;
  const c=tcum(),D=c[n-1],dB=(a,b)=>((b-a+540)%360)-180,cand=[];
  for(let k=1;k<n-1;k++){const d=c[k];if(d<40||d>D-40||c[k]-c[k-1]<0.5)continue;
    const del=dB(bearing(trackAt(d-25),track[k]),bearing(track[k],trackAt(d+25)));if(Math.abs(del)<55)continue;
    const g=gradeAvg(d,60);if(g>-4)continue;cand.push({d,del,g})}
  let i=0;while(i<cand.length){let j=i;while(j+1<cand.length&&cand[j+1].d-cand[j].d<=40)j++;
    const grp_=cand.slice(i,j+1),m=grp_.reduce((a,b)=>Math.abs(b.del)>Math.abs(a.del)?b:a);
    descCurves.push({d:m.d,ang:Math.abs(m.del),side:m.del>0?'derecha':'izquierda',g:Math.abs(Math.min(...grp_.map(x=>x.g)))});i=j+1}
}
function renderCurvNote(){const el=$('#curvNote');if(!el)return;
  el.textContent=descCurves.length?`Bajadas: ${descCurves.length} ${descCurves.length===1?'curva cerrada':'curvas cerradas'} con pendiente fuerte. Al navegar te aviso unos 200 m antes de cada una.`:''}

/* ---- 6 · compite contra tu récord (fantasma) ---- */
const ghostM=L.circleMarker([0,0],{radius:8,color:'#fff',weight:3,fillColor:'#8a94a6',fillOpacity:.9});
function findGhost(){
  nav.ghost=null;if(nav.free||track.length<2)return;const c=nav.cum,D=c[c.length-1];let best=null;
  for(const r of load()){const A=r.act;if(!A||!A.pts||A.pts.length<20||!A.moving)continue;const P=A.pts;
    if(hav([P[0][0],P[0][1]],track[0])>250||hav([P[P.length-1][0],P[P.length-1][1]],track[track.length-1])>400||Math.abs(A.dist-D)>D*.15)continue;
    if(!best||A.moving<best.A.moving)best={r,A}}
  if(!best)return;
  const P=best.A.pts,gd=[],gt=[];let k=0,t=0,dm=0;
  for(let i=0;i<P.length;i++){
    if(i){const dt=(P[i][3]||0)-(P[i-1][3]||0),ds=hav(P[i-1],P[i]);if(dt>0&&dt<=15&&ds/dt>=0.8)t+=dt}
    const pr=projRange([P[i][0],P[i][1]],Math.max(0,k-20),Math.min(track.length-1,k+300),c);if(pr.off<80){k=pr.k;dm=Math.max(dm,pr.d)}
    gd.push(dm);gt.push(t)}
  nav.ghost={name:best.r.name,date:best.r.date,gd,gt,total:t};
  toast(`Compites contra tu récord en esta ruta: ${fmtDur(t)} (${(best.r.date||'').split('-').reverse().join('/')})`);
}
function ghostTimeAt(d){const g=nav.ghost;for(let i=0;i<g.gd.length;i++)if(g.gd[i]>=d)return g.gt[i];return null}
function ghostDistAt(t){const g=nav.ghost;for(let i=0;i<g.gt.length;i++)if(g.gt[i]>=t)return g.gd[i];return g.gd[g.gd.length-1]}
function ghostDelta(){if(!nav||!nav.ghost||nav.rec.moving<20)return null;const gt=ghostTimeAt(nav.d);return gt==null?null:gt-nav.rec.moving}
function ghostTxt(){const x=ghostDelta();if(x==null)return '';const s=Math.round(Math.abs(x));if(s<10)return '. Vas igual que tu récord';
  const m=Math.floor(s/60),r=s%60,tx=(m?`${m} ${m===1?'minuto':'minutos'}${r?' y ':''}`:'')+(r?`${r} segundos`:'');return `. Vas ${tx} ${x>0?'adelante':'atrás'} de tu récord`}

/* ---- avisos en navegación: curvas y agua ---- */
function checkExtras(){
  const d=nav.d,D=nav.cum[nav.cum.length-1];
  descCurves.forEach((cv,i)=>{const to=cv.d-d,f=nav.cflags[i]||(nav.cflags[i]={});
    if(!f.a&&to<=220&&to>70){f.a=1;say(`Atención: curva ${cv.ang>=110?'muy cerrada':'cerrada'} a la ${cv.side} en ${Math.round(to/10)*10} metros, bajando al ${Math.round(cv.g)} por ciento`);cue('curve');navBus.emit('curve',{cv,i,to,fase:'pre'})}
    else if(!f.b&&to<=80&&to>0){f.a=f.b=1;cue('curve');navBus.emit('curve',{cv,i,to,fase:'near'});try{navigator.vibrate&&navigator.vibrate([200,100,200,100,200])}catch(e){}}});
  water.forEach((w,i)=>{const to=w.d-d;if(nav.wflags[i]||to>300||to<0)return;nav.wflags[i]=1;
    const gap=(water[i+1]?water[i+1].d:D)-w.d;say(`Fuente de agua en ${kmV(to)}${gap>10000?`. Es la última en ${kmV(gap)}`:''}`)});
}
function updExtras(){
  try{placeNorth()}catch(e){}
  const cv=nav.free?null:descCurves.find(c=>c.d-nav.d<=250&&c.d-nav.d>-20),el=$('#nCurve');
  /* al subir, las cifras toman el color de la pendiente (verde, amarillo, naranja, rojo); cerca de una curva peligrosa en bajada, todo se pone rojo y parpadea */
  {const B=document.body,curve=!!(cv&&nav.off<3),hasE=!nav.free&&nav.off<3&&samples.length>1&&samples.every(p=>p.e!=null),g=hasE?gradeAvg(nav.d,60):null;
   B.classList.toggle('curvewarn',curve);const up=!curve&&g!=null&&g>=3;B.classList.toggle('gcol',up);if(up)B.style.setProperty('--gc',GC(g))}
  if(cv&&nav.off<3){el.hidden=false;$('#nCD').textContent=fmtKm(Math.max(0,cv.d-nav.d));$('#nCT').textContent=`Curva ${cv.ang>=110?'muy cerrada':'cerrada'} a la ${cv.side} · bajada ${Math.round(cv.g)} %`}else el.hidden=true;
  const gx=ghostDelta(),gEl=$('#nGhost');
  if(gx!=null){gEl.hidden=false;gEl.className='gchip '+(gx>=0?'ok':'bad');gEl.textContent=Math.abs(gx)<10?'Récord: vas igual':`Récord: ${mmss(gx)} ${gx>0?'adelante':'atrás'}`;
    const p=trackAt(ghostDistAt(nav.rec.moving));ghostM.setLatLng(p).addTo(map)}else{gEl.hidden=true;ghostM.remove()}
  grpNavChip();
}

