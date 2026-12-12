/* BiciCleteam · mapa Leaflet, tipo de bici, paradas, Mi casa y ubicación
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- mapa ---------- */
const map=L.map('map',{zoomControl:false}).setView([-33.44,-70.62],12);
/* teselas guardadas para usar sin señal: primero se busca en la caché del teléfono y, si no está, se pide a internet */
const TCACHE='bicicleteam-teselas',tKey=u=>u.replace(/\/\/[abc]\./,'//a.');
const CachedTiles=L.TileLayer.extend({createTile(c,done){
  const img=document.createElement('img'),url=this.getTileUrl(c);img.alt='';img.setAttribute('role','presentation');
  L.DomEvent.on(img,'load',L.Util.bind(this._tileOnLoad,this,done,img));L.DomEvent.on(img,'error',L.Util.bind(this._tileOnError,this,done,img));
  if(!('caches' in window)){img.src=url;return img}
  caches.open(TCACHE).then(ca=>ca.match(tKey(url))).then(r=>r&&r.blob()).then(b=>{if(b&&b.size){const o=URL.createObjectURL(b);img.addEventListener('load',()=>URL.revokeObjectURL(o),{once:true});img.src=o}else img.src=url}).catch(()=>{img.src=url});
  return img}});
const tileLayer=(u,o)=>new CachedTiles(u,o);
const layers={
 'Oscuro':tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,keepBuffer:1,className:'tdark',attribution:'© OpenStreetMap'}),
 'Calles':tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,keepBuffer:1,attribution:'© OpenStreetMap'}),
 'Ciclovías':tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',{maxZoom:20,attribution:'© OpenStreetMap · CyclOSM'}),
 'Topográfico':tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'© OpenStreetMap · SRTM · © OpenTopoMap'}),
 'Satélite':tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'© Esri'})};
let baseName='Oscuro';try{const v=localStorage.getItem('salidas-bici-capa');if(layers[v])baseName=v}catch(e){}
/* ---- mapas vectoriales OpenFreeMap (nítidos en cualquier pantalla, sin clave) para «Calles» y «Oscuro» ----
   Se dibujan con MapLibre (vendor/maplibre, el mismo del vuelo 3D) mediante maplibre-gl-leaflet (vendor/maplibre-gl-leaflet).
   Respaldo automático: sin señal, si MapLibre no carga o si el estilo no responde en 9 s, se usa el mapa en imágenes de siempre
   (layers[n]), que es también el que guardan los «mapas sin señal». */
const OFM='https://tiles.openfreemap.org/styles/',VEC={'Calles':'liberty','Oscuro':'dark'},OFM_ATTR='© <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © OpenMapTiles © OpenStreetMap';
const vecLib=()=>flyLib().then(()=>L.maplibreGL?0:loadScript('vendor/maplibre-gl-leaflet/leaflet-maplibre-gl.js')).then(vecGuard);
/* blindaje del complemento: con el mapa oculto (tamaño 0, p. ej. en Salidas) MapLibre falla al recalcular y el error cortaba la acción en curso
   (editar, compartir, importar GPX). Sus eventos se ignoran mientras el mapa no se ve y cualquier error queda contenido. */
function vecGuard(){const P=L.MaplibreGL&&L.MaplibreGL.prototype;if(!P||P._bct)return;P._bct=1;const ge=P.getEvents;
  P.getEvents=function(){const ev=ge.call(this);for(const k in ev){const f=ev[k];ev[k]=function(...a){try{const s=this._map&&this._map.getSize();if(s&&(!s.x||!s.y))return;return f.apply(this,a)}catch(e){try{console.warn('mapa vectorial:',e.message)}catch(_){}}}}return ev};
  for(const k of ['_update','_resize','_transformGL']){const f=P[k];if(typeof f==='function')P[k]=function(...a){try{const s=this._map&&this._map.getSize();if(s&&(!s.x||!s.y))return;return f.apply(this,a)}catch(e){try{console.warn('mapa vectorial:',e.message)}catch(_){}}}}}
/* maxZoom/minZoom como el mapa de imágenes: sin ellos, con el mapa oculto Leaflet calculaba un zoom infinito y la vista quedaba en NaN */
const VecLayer=L.Layer.extend({options:{minZoom:0,maxZoom:19},initialize(n){this.n=n},beforeAdd(m){m._addZoomLimit(this)},
  _fallback(m){if(this._m!==m||this._fb)return;clearTimeout(this._tm);this._dropGL(m);const ly=layers[this.n];this._fb=tileLayer(ly._url,{...ly.options});this._fb.addTo(m);this._fb.bringToBack()},
  _dropGL(m){if(!this._gl)return;try{m.removeLayer(this._gl)}catch(e){}this._gl=null;this._attr(m,false)},
  /* la capa vectorial existe solo mientras el mapa se ve: con el mapa oculto (tamaño 0, p. ej. en Inicio o Salidas) el complemento
     de MapLibre deja la vista de Leaflet inválida y cortaba acciones como editar, compartir o importar una ruta */
  _sync(m){if(this._m!==m||this._fb||!L.maplibreGL)return;const s=m.getSize(),vis=s.x>0&&s.y>0;
    if(!vis){this._dropGL(m);return}if(this._gl)return;
    try{this._gl=L.maplibreGL({style:OFM+VEC[this.n],interactive:false}).addTo(m);this._attr(m,true);const gm=this._gl.getMaplibreMap();
      if(!this._ok){this._tm=setTimeout(()=>this._fallback(m),9000);gm.once('load',()=>{this._ok=true;clearTimeout(this._tm)});gm.on('error',()=>{if(!gm.isStyleLoaded()&&!this._ok)this._fallback(m)})}}
    catch(e){this._fallback(m)}},
  onAdd(m){this._m=m;if(navigator.onLine===false||!window.WebGLRenderingContext){this._fallback(m);return}
    this._sz=()=>{const z=m.getSize();clearTimeout(this._st);if(!(z.x>0&&z.y>0))this._dropGL(m);else this._st=setTimeout(()=>this._sync(m),150)};m.on('resize',this._sz);vecLib().then(()=>this._sync(m)).catch(()=>this._fallback(m))},
  _attr(m,on){const a=m.attributionControl;if(!a||!!this._at===on)return;this._at=on;on?a.addAttribution(OFM_ATTR):a.removeAttribution(OFM_ATTR)},
  onRemove(m){clearTimeout(this._tm);clearTimeout(this._st);if(this._sz)m.off('resize',this._sz);this._dropGL(m);if(this._fb)m.removeLayer(this._fb);this._fb=null;this._m=null},
  bringToBack(){if(this._fb)this._fb.bringToBack();return this}});
/* capa base nueva para cualquier mapa (principal, vista de salida, comparador, perfil, subidas) */
function baseLayer(n){const ly=layers[n]||layers.Calles;return VEC[n]?new VecLayer(n):tileLayer(ly._url,{...ly.options})}
let mainBase=baseLayer(baseName);setTimeout(()=>mainBase.addTo(map),0);/* después del arranque: usa loadScript (routing/extras) */
/* al perder o recuperar la señal se cambia entre el mapa vectorial y el de imágenes */
const baseRefresh=()=>{if(!VEC[baseName])return;try{map.removeLayer(mainBase)}catch(e){}mainBase=baseLayer(baseName);mainBase.addTo(map);mainBase.bringToBack()};
addEventListener('offline',baseRefresh);addEventListener('online',baseRefresh);
/* modo claro / oscuro */
const THK='salidas-bici-tema',mqLight=matchMedia('(prefers-color-scheme: light)');
function themeApply(){const t=localStorage.getItem(THK)||'auto',light=t==='claro'||(t==='auto'&&mqLight.matches);document.documentElement.classList.toggle('light',light);
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=light?'#f3f4f6':'#0b0d10';
  document.querySelectorAll('#themeSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.t===t)));const s=$('#ssTheme');if(s)s.textContent=(t==='auto'?'Automático · ':'')+(light?'Claro':'Oscuro');
  /* si nunca elegiste un mapa, el mapa acompaña al modo */
  let saved=null;try{saved=localStorage.getItem('salidas-bici-capa')}catch(e){}if(!saved&&typeof setBase==='function')setBase(light?'Calles':'Oscuro',true)}
$('#themeSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;try{localStorage.setItem(THK,b.dataset.t)}catch(x){}themeApply()});
try{mqLight.addEventListener('change',themeApply)}catch(e){}
setTimeout(themeApply,0);
const colLayer=L.layerGroup();
const LDESC={'Oscuro':'Mapa oscuro','Calles':'Calles y lugares','Ciclovías':'Ciclovías y rutas en bici','Topográfico':'Curvas de nivel','Satélite':'Imagen aérea'};
function tileFor(n){const z=13,c=map.getCenter(),x=Math.floor((c.lng+180)/360*2**z),r=c.lat*Math.PI/180,y=Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z);
  return layers[n]._url.replace('{s}','a').replace('{z}',z).replace('{x}',x).replace('{y}',y).replace('{r}','')}
function renderPicker(){$('#lgrid').innerHTML=Object.keys(layers).map(n=>`<button data-l="${n}" aria-pressed="${n===baseName}"><img alt="" loading="lazy"${n==='Oscuro'?' class="tdark"':''} src="${tileFor(n)}" onerror="this.style.visibility='hidden'"><span>${n}</span></button>`).join('');{const sw=$('#swCols');if(sw)sw.checked=map.hasLayer(colLayer)}}
function setBase(n,temp){if(!layers[n]||n===baseName)return;map.removeLayer(mainBase);baseName=n;mainBase=baseLayer(n);mainBase.addTo(map);mainBase.bringToBack();if(!temp)try{localStorage.setItem('salidas-bici-capa',n)}catch(e){}renderPicker()}
$('#bLayers').onclick=e=>{e.stopPropagation();const p=$('#lpick');p.hidden=!p.hidden;if(!p.hidden)renderPicker()};
function cmLegend(){const k=(c,t)=>'<span><i style="background:'+c+'"></i>'+t+'</span>';$('#cmLeg').innerHTML=cmode==='pend'?k(GC(0),'menos de 3 %')+k(GC(4),'3–6 %')+k(GC(7),'6–9 %')+k(GC(10),'9 % o más'):cmode==='surf'?Object.values(SURF).map(s=>k(s.c,s.n)).join(''):cmode==='wind'?k(REL_COL.c,'en contra')+k(REL_COL.f,'a favor')+k(REL_COL.l,'lateral o suave'):'Color normal de la ruta';$('#bLayers').classList.toggle('cm',cmode!=='normal')}
$('#lClose').onclick=()=>$('#lpick').hidden=true;
$('#lgrid').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setBase(b.dataset.l)});
L.DomEvent.disableClickPropagation($('#lpick'));L.DomEvent.disableScrollPropagation($('#lpick'));L.DomEvent.disableClickPropagation($('#bLayers'));
const routeG=L.layerGroup().addTo(map);
const hov=L.circleMarker([0,0],{radius:7,color:'#fff',weight:3,fillColor:'#1b2117',fillOpacity:1});

let segRaw=[],wps=[],track=[],seg=[],samples=[],imported=false,sport='ruta',cmode='normal',editId=null,hist=[],run=0,src='',markers=[];
const okProf={};

const hav=(a,b)=>{const R=6371000,r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,x=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
const cum=pts=>{const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+hav(pts[i-1],pts[i]));return c};
const letter=i=>i<26?String.fromCharCode(65+i):String(i+1);
const nf=(v,n)=>v.toFixed(n).replace('.',',');
const fmtKm=m=>m<1000?Math.round(m)+' m':nf(m/1000,m<10000?2:1)+' km';
const fmtH=h=>h<1?Math.max(1,Math.round(h*60))+' min':Math.floor(h)+' h '+pad(Math.round(h%1*60))+' min';

/* ---------- tipo de bici ---------- */
/* velocidad en plano de cada tipo: la tuya (aprendida de tus salidas grabadas de ese tipo) o la de referencia */
const spSpeed=k=>{const m=paceOn?paceFor(k):null;return m?{v:Math.round(m.v[3]*3.6),own:true}:{v:SPORTS[k].v,own:false}};
function renderSports(){if(typeof lowRowUpd==='function')lowRowUpd();
  const S=Object.keys(SPORTS).map(k=>[k,spSpeed(k)]);
  $('#sports').innerHTML=S.map(([k,x])=>`<button data-s="${k}" aria-pressed="${k===sport}" aria-label="${SPORTS[k].n}, ${x.v} kilómetros por hora en plano${x.own?' según tus salidas':''}">${BIKE}<b>${SPORTS[k].n}</b><small>${x.v} km/h${x.own?' ●':''}</small></button>`).join('');
  $('#spNote').textContent=S.some(([,x])=>x.own)?'● Velocidad en plano según tus salidas grabadas; el tipo cambia los caminos que elige la ruta.':'Velocidad de referencia en plano: cuando grabes salidas, se usa la tuya. El tipo cambia los caminos que elige la ruta.'}
let lowTr=false;try{lowTr=localStorage.getItem('salidas-bici-trafico')==='1'}catch(e){}
$('#lowTr').checked=lowTr;
$('#lowTr').onchange=e=>{lowTr=e.target.checked;try{localStorage.setItem('salidas-bici-trafico',lowTr?'1':'0')}catch(x){}if(!imported&&wps.length>1){recompute();toast(lowTr?'Recalculando por calles con menos tráfico…':'Recalculando la ruta más directa…')}};
const lowRowUpd=()=>{$('#lowRow').hidden=sport!=='ruta'};
$('#sports').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.dataset.s===sport)return;sport=b.dataset.s;$('#fSpd').value=spSpeed(sport).v;buildPace();renderPace();renderSports();if(!imported)recompute();else paint()});

/* ---------- paradas ---------- */
function drawMarkers(){
  markers.forEach(m=>m.remove());markers=[];
  wps.forEach((w,i)=>{
    const cls=i===0?'s':(i===wps.length-1?'f':'');
    const m=L.marker([w.lat,w.lng],{draggable:true,icon:L.divIcon({className:'',html:`<div class="wp ${cls}">${letter(i)}</div>`,iconSize:[28,28],iconAnchor:[14,14]})}).addTo(map);
    m.on('dragend',()=>{const ll=m.getLatLng();const n=wps.map((q,j)=>j===i?{lat:ll.lat,lng:ll.lng,name:''}:q);setWps(n);nameWp(n[i])});
    m.bindPopup(()=>{const d=document.createElement('div');const b=document.createElement('button');b.textContent='Quitar esta parada';b.onclick=()=>{map.closePopup();setWps(wps.filter((_,j)=>j!==i))};d.append(b);return d});
    if(curTab!=='plan'&&m.dragging)m.dragging.disable();
    markers.push(m);
  });
  const h=$('#hint');h.style.display=imported?'none':'';
  h.textContent=wps.length===0?'Toca el mapa para poner el inicio':wps.length===1?'Ahora toca el destino':'Toca el mapa para agregar otro destino · arrastra la línea para cambiar de calle';
  if(wps.length>=2)setTimeout(()=>h.style.display='none',3000);
  renderWps();
}
function renderWps(){
  const ul=$('#wpl');
  if(imported){ul.innerHTML='<li class="empty">Ruta importada desde GPX. Usa “Limpiar” para dibujar una nueva.</li>';return}
  if(!wps.length){ul.innerHTML='<li class="empty">Toca el mapa o busca un lugar para poner el inicio.</li>';return}
  ul.innerHTML=wps.map((w,i)=>{const cls=i===0?'s':(i===wps.length-1?'f':'');
    const lab=i===0?'Inicio':i===wps.length-1?'Destino':'Parada';
    const nm=w.name?esc(w.name):`<span style="color:var(--mute)">${w.lat.toFixed(4)}, ${w.lng.toFixed(4)}</span>`;
    return `<li><div class="wp ${cls}">${letter(i)}</div><div class="nm"><small>${lab}</small>${nm}</div><div class="ac"><button data-u="${i}" aria-label="Subir" ${i?'':'disabled'}>↑</button><button data-d="${i}" aria-label="Bajar" ${i<wps.length-1?'':'disabled'}>↓</button><button data-x="${i}" aria-label="Quitar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div></li>`}).join('');
}
$('#wpl').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const n=wps.slice();
  if(b.dataset.x!=null){n.splice(+b.dataset.x,1);setWps(n)}
  else if(b.dataset.u!=null){const i=+b.dataset.u;[n[i-1],n[i]]=[n[i],n[i-1]];setWps(n)}
  else if(b.dataset.d!=null){const i=+b.dataset.d;[n[i+1],n[i]]=[n[i],n[i+1]];setWps(n)}
});
/* si el mapa queda sin puntos, lo que dibujes después es una ruta NUEVA (antes seguía "Editando" y al guardar reemplazaba la anterior) */
let lastEdit=null;
function detachEdit(){if(!editId)return;lastEdit={id:editId,name:$('#fName').value};editId=null;$('#planT').textContent='Guardar ruta';$('#fName').value='';saveDraft()}
function setWps(n,noHist){if(!noHist){hist.push(wps.slice());if(hist.length>60)hist.shift()}wps=n;imported=false;if(!n.length)detachEdit();drawMarkers();recompute()}

/* nombres de las paradas (OpenStreetMap, máx. 1 consulta por segundo) */
const rq=[];let rbusy=false;
function nameWp(w){if(w&&!w.name){rq.push(w);pump()}}
async function pump(){
  if(rbusy)return;const w=rq.shift();if(!w)return;rbusy=true;
  try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&accept-language=es&lat=${w.lat}&lon=${w.lng}`);const j=await r.json(),a=j.address||{};
    const road=a.road||a.cycleway||a.path||a.pedestrian||a.footway||a.track||'',area=a.suburb||a.neighbourhood||a.town||a.city||a.village||a.county||'';
    w.name=[road,area].filter(Boolean).join(', ')||(j.display_name||'').split(',').slice(0,2).join(',');renderWps();saveDraft();
  }catch(e){}
  setTimeout(()=>{rbusy=false;pump()},1100);
}

/* inicio y destino se ponen con un toque; con la ruta ya armada, un toque pregunta antes de agregar (evita paradas por accidente al mover el mapa) y mantener presionado agrega directo */
const addAt=ll=>{const w={lat:ll.lat,lng:ll.lng,name:''};setWps([...wps,w]);nameWp(w)};
const canAdd=()=>{if(Date.now()<noClickUntil)return false;if(!$('#lpick').hidden){$('#lpick').hidden=true;return false}if(nav||curTab!=='plan')return false;if(imported){toast('Ruta importada: usa “Limpiar” para dibujar una nueva');return false}return true};
map.on('click',e=>{if(homePick&&curTab==='plan'&&!nav){homePick=false;homeSet(e.latlng.lat,e.latlng.lng);return}if(!canAdd())return;if(wps.length<2)return addAt(e.latlng);
  const d=document.createElement('div');d.className='cpop';const b=document.createElement('button');b.className='pri';b.textContent='+ Agregar destino aquí';b.onclick=()=>{map.closePopup();addAt(e.latlng)};d.append(b);
  L.popup({closeButton:false,offset:[0,-2],className:'addpop'}).setLatLng(e.latlng).setContent(d).openOn(map)});
map.on('contextmenu',e=>{if(canAdd())addAt(e.latlng)});
$('#bUndo').onclick=()=>{if(!hist.length)return toast('Nada que deshacer');const was0=!wps.length;wps=hist.pop();
  if(was0&&wps.length&&lastEdit&&!editId&&load().some(r=>r.id===lastEdit.id)){editId=lastEdit.id;$('#fName').value=lastEdit.name;$('#planT').textContent='Editando: '+(lastEdit.name||'ruta');lastEdit=null;saveDraft()}imported=false;drawMarkers();recompute()};
$('#bRev').onclick=()=>{if(imported){track.reverse();seg.reverse();buildSamples(++run);return}if(wps.length<2)return;setWps(wps.slice().reverse())};
$('#bLoop').onclick=()=>{if(wps.length<2)return toast('Marca al menos dos puntos');setWps([...wps,{...wps[0]}])};
$('#bRevMap').onclick=()=>{if(track.length<2)return toast('Primero arma la ruta');$('#bRev').click();toast('Ruta invertida: las flechas muestran el nuevo sentido')};
/* ---- Mi casa: un toque para agregar el retorno a casa (o empezar en casa) ---- */
const HOMEK='salidas-bici-casa';let homePick=false;const homeLayer=L.layerGroup().addTo(map);
const homeGet=()=>{try{const h=JSON.parse(localStorage.getItem(HOMEK)||'null');return h&&isFinite(h.lat)&&isFinite(h.lng)?h:null}catch(e){return null}};
function homeDraw(){homeLayer.clearLayers();const h=homeGet();
  if(h)L.marker([h.lat,h.lng],{interactive:false,keyboard:false,zIndexOffset:-100,icon:L.divIcon({className:'',iconSize:[26,26],iconAnchor:[13,13],html:'<div class="homem">'+ic('home')+'</div>'})}).addTo(homeLayer);
  const st=$('#ssHome');if(st)st.textContent=h?'Guardada · el botón Casa del mapa agrega el retorno':'Sin guardar';const d=$('#hmDel');if(d)d.hidden=!h}
function homeSet(lat,lng){const h={lat:+lat.toFixed(6),lng:+lng.toFixed(6),name:''};try{localStorage.setItem(HOMEK,JSON.stringify(h))}catch(e){}homeDraw();toast('🏠 Casa guardada: ahora el botón Casa agrega el retorno')}
function homeUseGps(){if(!navigator.geolocation)return toast('Ubicación no disponible');toast('Buscando tu ubicación…');
  navigator.geolocation.getCurrentPosition(p=>{homeSet(p.coords.latitude,p.coords.longitude);$('#mHome').hidden=true},e=>toast(e.code===1?'Activa el permiso de ubicación para BiciCleteam':'No se pudo obtener tu ubicación'),{enableHighAccuracy:true,timeout:15000,maximumAge:0})}
function homePickStart(){homePick=true;$('#mHome').hidden=true;showTab('plan');toast('Toca el mapa donde está tu casa')}
let homeLong=false;
$('#bHome').onclick=()=>{if(homeLong){homeLong=false;return}
  const h=homeGet();if(!h){$('#mHome').hidden=false;return}
  const w={lat:h.lat,lng:h.lng,name:'Casa'},last=wps[wps.length-1];
  if(!wps.length){setWps([w]);toast('🏠 Inicio en tu casa: toca el mapa para el destino');return}
  if(last&&hav([last.lat,last.lng],[h.lat,h.lng])<40)return toast('La ruta ya termina en tu casa');
  setWps([...wps,w]);toast('🏠 Retorno a casa agregado')};
/* mantener presionado el botón Casa: cambiarla */
{let t=null;const b=$('#bHome');b.addEventListener('pointerdown',()=>{t=setTimeout(()=>{t=null;homeLong=true;$('#mHome').hidden=false},700)});['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>{if(t){clearTimeout(t);t=null}}))}
$('#hmGps').onclick=$('#hmGps2').onclick=homeUseGps;$('#hmMap').onclick=$('#hmMap2').onclick=homePickStart;$('#hmClose').onclick=()=>$('#mHome').hidden=true;
$('#hmDel').onclick=()=>{try{localStorage.removeItem(HOMEK)}catch(e){}homeDraw();toast('Casa borrada')};
homeDraw();
/* herramientas del mapa en un panel que se despliega con ☰; se recuerda si quedó abierto */
let toolsT=null;
function toolsSet(on){clearTimeout(toolsT);if(on)toolsT=setTimeout(()=>toolsSet(false),8000);$('#tools').classList.toggle('open',on);const b=$('#bTools');b.setAttribute('aria-expanded',String(on));b.setAttribute('aria-label',on?'Ocultar las herramientas del mapa':'Mostrar las herramientas del mapa');b.querySelector('i').innerHTML=ic(on?'collapse':'menu');try{localStorage.setItem('salidas-bici-herramientas',on?'1':'0')}catch(e){}}
$('#bTools').onclick=()=>toolsSet(!$('#tools').classList.contains('open'));toolsSet(false);
/* usar una herramienta reinicia el tiempo para ocultarse */
$('#tools').addEventListener('click',e=>{if(e.target.closest('button')&&e.target.closest('button').id!=='bTools'&&$('#tools').classList.contains('open')){clearTimeout(toolsT);toolsT=setTimeout(()=>toolsSet(false),8000)}});
L.DomEvent&&L.DomEvent.disableClickPropagation($('#tools'));
/* ---- ⚙ cambiar la ruta en vivo durante la navegación: desde donde vas, con otro criterio ---- */
/* íconos de línea para cada criterio (mismo estilo que el resto de la app) */
const RICON={best:['#ff7a1a','<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8 6.8 19.5l1-5.8-4.2-4.1 5.8-.8z"/>'],
  flat:['#3b9ae1','<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>'],
  quiet:['#2fa36b','<path d="M12 21v-6"/><path d="M12 15c-4 0-6-2.5-6-6a6 6 0 0 1 12 0c0 3.5-2 6-6 6z"/>'],
  scenic:['#9b6bd6','<path d="M2.5 19l6-9 4 6 3-4 6 7z"/><circle cx="17" cy="6" r="2.2"/>'],
  short:['#e0a100','<path d="M4 12h14"/><path d="M14 7l5 5-5 5"/><path d="M4 7v10"/>'],
  tech:['#c0623a','<circle cx="6" cy="16" r="3.2"/><circle cx="18" cy="16" r="3.2"/><path d="M6 16l4-7h5l3 7M10 9l3 7h-7"/><path d="M14 6h2.5"/>']};
const rIco=k=>`<span class="rico" style="--c:${RICON[k][0]}"><svg aria-hidden="true"><use href="#i-${k}"/></svg></span>`;
const RMODES={best:{n:'Mejor ruta',e:'⭐',d:'La recomendada para tu tipo de bici'},flat:{n:'Menos desnivel',e:'📉',d:'La alternativa con menos metros de subida'},
  quiet:{n:'Tranquila',e:'🌳',d:'Calles con poco tráfico y ciclovías'},scenic:{n:'Panorámica',e:'🏞️',d:'Rutas ciclistas y caminos con vista, aunque sea más larga'},
  short:{n:'Más corta',e:'📏',d:'La menor distancia, aunque suba más'},tech:{n:'Técnica',e:'🪨',d:'Tierra, ripio y senderos'}};
const rmProfiles=m=>m==='quiet'?['fastbike-verylowtraffic','fastbike-lowtraffic','safety']:m==='scenic'?['trekking']:m==='short'?['shortest']:m==='tech'?['mtb','gravel']:(lowTr&&sport==='ruta'?['fastbike-lowtraffic','safety',...SPORTS[sport].p]:SPORTS[sport].p);
let routeMode='best';
async function brouterTry(ll,p,alt){try{const r=await fetch(`https://brouter.de/brouter?lonlats=${ll}&profile=${p}&alternativeidx=${alt||0}&format=geojson`);if(!r.ok)return null;const j=await r.json(),f=j.features&&j.features[0];if(!f)return null;
  return {f,km:+f.properties['track-length']/1000,up:+f.properties['filtered ascend']||0,p}}catch(e){return null}}
/* devuelve el geojson de la ruta para ese criterio; «menos desnivel» compara alternativas y se queda con la que sube menos */
async function rmRoute(ll,mode){
  if(mode==='flat'){const c=(await Promise.all([0,1,2,3].map(a=>brouterTry(ll,SPORTS[sport].p[0],a)).concat([brouterTry(ll,'trekking'),brouterTry(ll,'safety')]))).filter(Boolean);
    return c.length?c.sort((a,b)=>a.up-b.up||a.km-b.km)[0]:null}
  for(const p of rmProfiles(mode)){const r=await brouterTry(ll,p);if(r)return r}return null}
/* puntos que faltan: tu posición y las paradas que aún no pasas */
function rmRest(){if(!nav||!nav.last)return null;const rest=wps.filter((w,i)=>nav.wpD&&nav.wpD[i]>nav.d+50);if(!rest.length&&wps.length)rest.push(wps[wps.length-1]);
  return [{lat:nav.last.p[0],lng:nav.last.p[1],name:'Mi posición'},...rest]}
let rmPlan=false;
async function openRmodes(plan){plan=plan===true;rmPlan=plan;let pts,leftKm;
  if(plan){if(wps.length<2)return toast('Marca al menos el inicio y el destino');if(imported)return toast('Esta ruta viene de un GPX: no se puede recalcular');pts=wps.slice();leftKm=stats().D/1000;
    $('#rmT').textContent='Opciones de ruta';$('#rmNow').textContent=`Tu ruta: ${nf(leftKm,1)} km · criterio: ${RMODES[routeMode].n}`;$('#rmFoot').textContent='Elige una y la ruta se recalcula con ese criterio, pasando por tus paradas.'}
  else{if(!nav||nav.free||track.length<2)return toast('Disponible cuando navegas una ruta');if(imported)return toast('Esta ruta viene de un GPX: no se puede recalcular');
    pts=rmRest();if(!pts)return toast('Esperando señal GPS…');const D=nav.cum[nav.cum.length-1];leftKm=Math.max(0,(D-nav.d)/1000);if(leftKm<.2)return toast('Ya estás llegando: no hay tramo que recalcular');
    $('#rmT').textContent='Cambiar la ruta desde aquí';$('#rmNow').textContent=`Ahora te faltan ${nf(leftKm,1)} km · criterio: ${RMODES[routeMode].n}`;$('#rmFoot').textContent='Se recalcula desde tu posición hasta el final, pasando por las paradas que te faltan.'}
  $('#rmLowRow').hidden=sport!=='ruta';$('#rmOrig').hidden=!origRoute;$('#rmLow').checked=lowTr;
  const ll=pts.map(w=>w.lng.toFixed(6)+','+w.lat.toFixed(6)).join('|'),box=$('#rmList');
  box.innerHTML=Object.entries(RMODES).map(([k,m])=>`<button class="rmo${k===routeMode?' on':''}" data-m="${k}" disabled>${rIco(k)}<span><b>${m.n}</b><small>${m.d}</small></span><em id="rmr-${k}">calculando…</em></button>`).join('');
  $('#mRm').hidden=false;rmPts=pts;rmRes={};
  await Promise.all(Object.keys(RMODES).map(async k=>{const r=await rmRoute(ll,k),el=$('#rmr-'+k),b=box.querySelector(`[data-m="${k}"]`);if(!el)return;
    if(!r){el.textContent='no disponible';return}rmRes[k]=r;const dk=r.km-leftKm;el.innerHTML=`<b>${nf(r.km,1)} km</b> ↑${Math.round(r.up)} m<br><small>${Math.abs(dk)<.1?'igual':(dk>0?'+':'−')+nf(Math.abs(dk),1)+' km'}</small>`;b.disabled=false}));}
let rmPts=null,rmRes={};
$('#rmList').addEventListener('click',e=>{const b=e.target.closest('.rmo');if(!b||b.disabled)return;const k=b.dataset.m,r=rmRes[k];if(!r)return;
  rmKeepOrig();
  if(rmPlan){routeMode=k;rmApply=r;$('#mRm').hidden=true;rmCurUpd();recompute();toast(`${RMODES[k].n}: ${nf(r.km,1)} km · ↑${Math.round(r.up)} m`);return}
  if(!nav)return;routeMode=k;rmCurUpd();$('#mRm').hidden=true;nav.rerouting=true;rmApply=r;setWps(rmPts.slice());toast(`Ruta cambiada: ${RMODES[k].n} · ${nf(r.km,1)} km · ↑${Math.round(r.up)} m`);try{say&&say('Ruta cambiada: '+RMODES[k].n)}catch(x){}});
let rmApply=null;
/* ---- botones del mapa al navegar: un botón «Opciones» los despliega y se ocultan solos; la brújula queda siempre a la vista ---- */
let navOptT=null;
const NAVOPT=['#nGoHome','#nRm','#nCam','#nLay'];
function navOptSet(on){document.body.classList.toggle('navopt',on);const b=$('#nOpt');if(b){b.setAttribute('aria-expanded',String(on));b.innerHTML=ic(on?'x':'menu')}
  clearTimeout(navOptT);if(on)navOptT=setTimeout(()=>navOptSet(false),7000);placeNorth()}
$('#nOpt').onclick=()=>navOptSet(!document.body.classList.contains('navopt'));
/* tocar una opción reinicia el tiempo para ocultarse */
NAVOPT.forEach(s=>$(s).addEventListener('click',()=>{if(document.body.classList.contains('navopt')){clearTimeout(navOptT);navOptT=setTimeout(()=>navOptSet(false),7000)}},true));
/* tipo de mapa durante la navegación */
$('#nLay').onclick=()=>{const p=$('#lpick');p.hidden=!p.hidden;if(!p.hidden)renderPicker()};

$('#rmClose').onclick=()=>$('#mRm').hidden=true;$('#nRm').onclick=()=>openRmodes(false);$('#bRm').onclick=()=>openRmodes(true);
function rmCurUpd(){const c=$('#rmCur');if(c)c.innerHTML=rIco(routeMode)+'<span>'+RMODES[routeMode].n+'</span>';const o=$('#rmOrigP');if(o)o.hidden=!origRoute;const o2=$('#rmOrig');if(o2)o2.hidden=!origRoute}
/* «volver a la ruta original»: la ruta tal como estaba antes de cambiar el criterio, en cualquier momento (también navegando) */
let origRoute=null;
function rmKeepOrig(){if(origRoute||track.length<2)return;origRoute={wps:wps.map(w=>({...w})),track:track.map(p=>p.slice()),seg:seg.slice(),segRaw:segRaw.slice(),src,mode:routeMode}}
function rmRestore(){const o=origRoute;if(!o)return;origRoute=null;$('#mRm').hidden=true;routeMode=o.mode;wps=o.wps;track=o.track;seg=o.seg;segRaw=o.segRaw;src=o.src;imported=false;hist.push(wps.slice());
  if(nav)nav.rerouting=true;drawMarkers();buildSamples(++run);rmCurUpd();saveDraft();toast('↩ Volviste a la ruta original');try{nav&&say&&say('Volviste a la ruta original')}catch(e){}}
$('#rmOrig').onclick=rmRestore;$('#rmOrigP').onclick=rmRestore;rmCurUpd();
/* ---- 🏠 volver a casa navegando: compara varias rutas y elige la de menos km sin grandes cuestas ---- */
function rmMaxGrade(f){const C=f.geometry&&f.geometry.coordinates||[];if(C.length<3||C[0][2]==null)return 0;let mx=0,j=0,d=0;const dd=[0];
  for(let i=1;i<C.length;i++){d+=hav([C[i-1][1],C[i-1][0]],[C[i][1],C[i][0]]);dd.push(d)}
  for(let i=0;i<C.length;i++){while(j<C.length-1&&dd[j]-dd[i]<200)j++;const L=dd[j]-dd[i];if(L>=150){const g=(C[j][2]-C[i][2])/L*100;if(g>mx)mx=g}}return mx}
/* puntaje: 1 km equivale a ~30 m de subida; cada punto de pendiente sobre 8 % pesa como 1,5 km extra */
const homeScore=r=>r.km+r.up/30+Math.max(0,r.maxG-8)*1.5;
async function goHome(){
  if(!nav)return;const h=homeGet();if(!h){toast('Sin casa guardada: te llevo al punto de partida');return backHome()}
  if(!nav.last)return toast('Esperando señal GPS…');const P=nav.last.p;if(hav(P,[h.lat,h.lng])<150)return toast('🏠 Ya estás en casa');
  const ll=P[1].toFixed(6)+','+P[0].toFixed(6)+'|'+h.lng.toFixed(6)+','+h.lat.toFixed(6);toast('🏠 Buscando la mejor vuelta a casa…');
  const tries=[...SPORTS[sport].p.slice(0,1).flatMap(p=>[0,1,2,3].map(a=>[p,a])),['trekking',0],['safety',0],['shortest',0]];
  if(lowTr&&sport==='ruta')tries.push(['fastbike-lowtraffic',0]);
  const c=(await Promise.all(tries.map(([p,a])=>brouterTry(ll,p,a)))).filter(Boolean);
  if(!c.length)return toast('No se pudo calcular la vuelta a casa');
  c.forEach(r=>r.maxG=rmMaxGrade(r.f));const best=c.sort((a,b)=>homeScore(a)-homeScore(b))[0];
  if(nav.free){nav.forceFree=false;planLayers(true)}else rmKeepOrig();routeMode='best';rmCurUpd();nav.rerouting=true;rmApply=best;
  setWps([{lat:P[0],lng:P[1],name:'Mi posición'},{lat:h.lat,lng:h.lng,name:'Casa'}]);
  const t=`Volviendo a casa: ${nf(best.km,1)} km, subida ${Math.round(best.up)} metros${best.maxG>=8?', máximo '+Math.round(best.maxG)+' por ciento':''}`;
  toast('🏠 '+t);try{say&&say(t)}catch(e){}}
$('#nGoHome').onclick=goHome;

/* «Evitar tráfico» también en el panel: es el mismo ajuste de Planificar */
$('#rmLow').onchange=e=>{lowTr=e.target.checked;$('#lowTr').checked=lowTr;try{localStorage.setItem('salidas-bici-trafico',lowTr?'1':'0')}catch(x){}openRmodes(rmPlan)};
$('#bClear').onclick=()=>{imported=false;setWps([])};
/* ---- Mi ubicación: punto azul con círculo de precisión; afina la lectura hasta ~20 s ---- */
let locDot=null,locAcc=null,locWatch=null,locTimer=null,locBest=null;
function locStop(){if(locWatch!=null)navigator.geolocation.clearWatch(locWatch);locWatch=null;clearTimeout(locTimer);$('#bLoc').classList.remove('busy')}
function locShow(p,first){
  const ll=[p.coords.latitude,p.coords.longitude],acc=Math.round(p.coords.accuracy||0);
  if(!locDot){
    locAcc=L.circle(ll,{radius:acc,color:'#1a73e8',weight:1,opacity:.6,fillColor:'#1a73e8',fillOpacity:.12,interactive:false}).addTo(map);
    locDot=L.marker(ll,{interactive:false,keyboard:false,zIndexOffset:900,icon:L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,11],html:'<div class="locdot"></div>'})}).addTo(map);
  }else{locDot.setLatLng(ll);locAcc.setLatLng(ll).setRadius(acc)}
  /* zoom según la precisión: cerca si es buena, sin pasar de 18 */
  const z=acc<=15?18:acc<=40?17:acc<=120?16:15;
  if(first)map.setView(ll,Math.max(map.getZoom(),z));else if(acc<locBest)map.setView(ll,Math.max(map.getZoom(),z),{animate:true});
  locBest=Math.min(locBest??1e9,acc);
}
$('#bLoc').onclick=()=>{
  if(!navigator.geolocation)return toast('Ubicación no disponible');
  locStop();locBest=null;let first=true,got=false;$('#bLoc').classList.add('busy');
  try{
    locWatch=navigator.geolocation.watchPosition(p=>{
      const acc=p.coords.accuracy||9999;
      /* descarta lecturas mucho peores que la mejor (p. ej. por antena) */
      if(locBest!=null&&acc>locBest*1.5)return;
      got=true;locShow(p,first);first=false;
      if(acc<=20){locStop();toast('Estás aquí · precisión ±'+Math.round(acc)+' m')}
    },e=>{locStop();toast(e.code===1?'Activa el permiso de ubicación para BiciCleteam':'No se pudo obtener tu ubicación')},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
    locTimer=setTimeout(()=>{locStop();if(got)toast('Precisión ±'+locBest+' m'+(locBest>50?' · al aire libre mejora':''));else toast('No se pudo obtener tu ubicación')},20000);
  }catch(e){locStop();toast('Ubicación no disponible')}
};
cmLegend();
document.querySelector('.cmode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cmode=b.dataset.c;
  document.querySelectorAll('.cmode button').forEach(x=>x.setAttribute('aria-pressed',x===b));renderRoute();cmLegend();
  if(cmode==='surf'&&!seg.length&&track.length>1)toast('Esta ruta no trae datos de superficie');
  if(cmode==='wind'&&!wxRoute)toast('Elige fecha y hora de la salida para ver el viento en la ruta');
  if(cmode==='wind'&&wxRoute)toast('Rojo: viento en contra · verde: a favor · gris: lateral o suave')});

