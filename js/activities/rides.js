/* BiciCleteam · guardado: IndexedDB/localStorage de salidas, listas y vista de ruta
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- guardado ---------- */
let shWhen=null;
/* modo edición: solo al abrir una ruta guardada (Salidas › Editar); una ruta nueva no muestra «Editando» */
function updEditUI(){const on=!!editId,n=$('#fName').value.trim()||'ruta';document.body.classList.toggle('editing',on);$('#editBar').hidden=!on;$('#ebName').textContent='«'+n+'»';
  $('#planT').textContent=on?'Editando: '+n:'Guardar ruta';$('#bSave').textContent=on?'Guardar cambios':'Guardar y programar';$('#bNew').textContent=on?'Cancelar':'Nueva';$('#sgSal').textContent='Viento y clima';const rs=$('#rsSave');if(rs)rs.textContent=on?'Guardar cambios':'Guardar'}
function saveDraft(){try{updEditUI()}catch(e){}try{localStorage.setItem(LSD,JSON.stringify({wps:imported?[]:wps,sport,name:$('#fName').value,edit:editId}))}catch(e){}}
$('#fName').addEventListener('input',saveDraft);
const normW=w=>Array.isArray(w)?{lat:w[0],lng:w[1],name:''}:w;
function thinIdx(n,max){if(n<=max)return [...Array(n).keys()];const o=[],s=(n-1)/(max-1);for(let i=0;i<max;i++)o.push(Math.round(i*s));return o}
$('#bSave').onclick=async()=>{
  if(track.length<2)return toast('Primero dibuja la ruta');
  const s=stats(),all=load(),prev=all.find(x=>x.id===editId),idx=thinIdx(track.length,3000);
  const r={id:editId||Date.now().toString(36),name:$('#fName').value.trim()||'Salida sin nombre',date:prev?prev.date||'':shWhen?shWhen.d:'',time:prev?prev.time||'':shWhen?shWhen.h:'',spd:+$('#fSpd').value||SPORTS[sport].v,notes:$('#fNotes').value,
    sport,done:prev?!!prev.done:false,wps,imported,
    track:idx.map(i=>track[i].map((v,j)=>v==null?null:j<2?+v.toFixed(5):Math.round(v))),
    seg:seg.length===track.length-1?idx.slice(0,-1).map(i=>seg[i]):[],
    samples:samples.map(p=>({d:Math.round(p.d),lat:+p.lat.toFixed(5),lng:+p.lng.toFixed(5),e:p.e==null?null:Math.round(p.e*10)/10})),km:s.D/1000,up:s.up};
  const i=all.findIndex(x=>x.id===r.id);if(i>=0)all[i]=r;else all.push(r);
  /* storeNow: si falla no queda nada a medias en memoria (la ruta sigue en Planificar y al reintentar no se duplica) */
  if(await storeNow(all)){editId=r.id;$('#planT').textContent='Editando: '+r.name;renderRides();saveDraft();
    /* guardar y programar en un solo paso: se abre el mismo diálogo de Salidas › Programar */
    if(prev){toast('Cambios guardados');resetPlan();showTab('mine')}else if(r.done)toast('Guardada');else openProg(r.id,true)}
};
function resetPlan(){editId=null;routeMode='best';origRoute=null;try{rmCurUpd()}catch(e){}shWhen=null;$('#fDate').value=ymd(new Date(Date.now()+864e5));$('#fTime').value='08:00';wxWhenTx();weather();$('#planT').textContent='Guardar ruta';$('#fName').value='';$('#fNotes').value='';hist=[];run++;wps=[];track=[];seg=[];samples=[];imported=false;drawMarkers();paint();saveDraft()}
$('#bNew').onclick=()=>editId?$('#ebCancel').click():resetPlan();
/* «Ver ruta» de una salida terminada: solo muestra el recorrido; editar crea una ruta nueva a partir de él */
let rvMap=null,rvLy=null,rvId=null,rvClim=[];
/* punto marcado en la ruta (mapa o perfil): bajo cada gráfico, la subida en que está («ver» abre su ficha) y los datos que ese gráfico no muestra
   (antes iba en un globo flotante sobre el mapa que tapaba la ruta). bi = índice en rvS; −1 limpia */
function rvInfo(bi){const S=rvS||[],p=bi>=0?S[bi]:null,gr=p?gradeAtS(S,bi):null,cs=p?(rvClim||[]).find(c=>p.d>=c.s&&p.d<=c.e):null;
  $('#rv').querySelectorAll('.ch').forEach(ch=>{const sv=ch.querySelector('svg[data-k]');if(!sv)return;let box=ch.querySelector('.rvinfo');
    if(!box){box=document.createElement('div');box.className='rvinfo';ch.querySelector('.chh').after(box)}
    if(!p){box.innerHTML='';return}const k=sv.dataset.k,it=[];
    if(k!=='e'){if(p.e!=null)it.push(['Altura',Math.round(p.e)+' m']);if(gr!=null)it.push(['Pendiente',(gr<0?'−':'')+nf(Math.abs(gr),1)+' %'])}
    if(k!=='v'&&p.v!=null)it.push(['Velocidad',nf(p.v,1)+' km/h']);if(k!=='hr'&&p.hr)it.push(['Pulso',Math.round(p.hr)+' ppm']);if(k!=='cad'&&p.cad)it.push(['Cadencia',Math.round(p.cad)+' rpm']);if(k!=='pw'&&p.pw)it.push(['Potencia',Math.round(p.pw)+' W']);
    box.innerHTML=(cs?`<button class="rvclb" data-clpop="${cs.n-1}">⛰ ${esc(clTitle(cs))}: ${CL_N[cs.k]} · ver</button>`:'')+it.map(([a,b])=>`<span>${a} <b>${b}</b></span>`).join('')})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-clpop]');if(b)clOpen(rvId,+b.dataset.clpop)});
function viewRide(id){const r=load().find(x=>x.id===id);if(!r)return;rvId=id;
  const A=r.act,P=(A&&A.pts&&A.pts.length>1?A.pts:r.track||[]).map(p=>[p[0],p[1]]);if(P.length<2){toast('Esta salida no tiene recorrido');return}
  $('#infw').hidden=true;/* el informe va encima de esta ficha */$('#rv').hidden=false;$('#rv').scrollTop=0;rvBuild(r);terrFix(r);
  if(!rvMap){rvMap=L.map('rvMap',{zoomControl:false,attributionControl:true});rvMap.attributionControl.setPrefix(false);const fb=document.createElement('button');fb.id='rvFull';fb.className='rvic rvfx';fb.setAttribute('aria-label','Mapa a pantalla completa');fb.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';fb.onclick=e=>{e.stopPropagation();rvFull(!$('#rv').classList.contains('full'))};['pointerdown','mousedown','touchstart','dblclick'].forEach(t=>fb.addEventListener(t,e=>e.stopPropagation()));rvMap.getContainer().append(fb)}
  $('#rv').classList.remove('full');
  const ly=layers[baseName];if(rvMap._base!==baseName){if(rvMap._bl)rvMap.removeLayer(rvMap._bl);rvMap._bl=tileLayer(ly._url,{...ly.options});rvMap._bl.addTo(rvMap);rvMap._base=baseName}
  if(rvLy)rvLy.remove();const tl=thinIdx(P.length,1500).map(i=>P[i]);
  rvClim=clForRide(r);const climbLines=rvClim.flatMap(c=>{const sg=(rvS||[]).filter(p=>p.e!=null&&p.d>=c.s&&p.d<=c.e).map(p=>[p.lat,p.lng]);return sg.length>1?[L.polyline(sg,{color:'#C2410C',weight:3.5,opacity:1,lineCap:'round',lineJoin:'round'})]:[]});
  /* trazo fino como la referencia (pedido 2026-12-20): borde blanco + línea naranja de 3 px; inicio y fin con rótulo */
  const pin=(ll,t)=>L.marker(ll,{interactive:false,icon:L.divIcon({className:'rvpin',html:`${t?`<b>${t}</b>`:''}<i></i>`,iconSize:[0,0]})});
  rvLy=L.layerGroup([L.polyline(tl,{color:'#fff',weight:6,opacity:.9,lineCap:'round',lineJoin:'round'}),L.polyline(tl,{color:'#FF5A1F',weight:3,lineCap:'round',lineJoin:'round'}),...climbLines,
    ]).addTo(rvMap);
  /* sentido de circulación: flechas sobre el trazo, y un solo rótulo «INICIO · FIN» cuando en pantalla quedan uno encima del otro (rutas circulares) */
  const dirG=L.layerGroup().addTo(rvLy),pinG=L.layerGroup().addTo(rvLy),Pc=cum(P),A0=P[0],A1=P[P.length-1];
  rvMap._dir=()=>{if(!rvMap._loaded)return;dirArrows(rvMap,P,Pc,dirG,70,8);pinG.clearLayers();const a=rvMap.latLngToContainerPoint(A0),b=rvMap.latLngToContainerPoint(A1);
    if(Math.abs(a.x-b.x)<58&&Math.abs(a.y-b.y)<24)pinG.addLayer(pin(A1,'')).addLayer(pin(A0,'INICIO · FIN'));else pinG.addLayer(pin(A0,'INICIO')).addLayer(pin(A1,'FIN'))};
  if(!rvMap._dirOn){rvMap._dirOn=1;rvMap.on('zoomend moveend',()=>{if(rvMap._dir&&!$('#rv').hidden)rvMap._dir()})}rvMap._dir();
  const cm=L.circleMarker(P[0],{radius:7,color:'#fff',weight:3,fillColor:'#3fb6ff',fillOpacity:1});
  anlScrub=p=>{if(!p||$('#rv').hidden){cm.remove();if($('#rv').hidden)rvInfo(-1);return}/* al sacar el ratón del gráfico la línea de datos queda, para poder tocar «ver» */const S=rvS||[];let lo=0,hi=S.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(S[m].d<p.d)lo=m;else hi=m}const bi=S.length?(p.d-S[lo].d<=S[hi].d-p.d?lo:hi):-1;if(bi>=0&&rvMap._show)rvMap._show(bi,true);else cm.setLatLng([p.lat,p.lng]).addTo(rvMap)};
  /* tocar la ruta en el mapa: altura, pendiente y velocidad en ese punto, y el mismo punto marcado en el perfil */
  /* tocar la ruta en el mapa: altura, pendiente y velocidad en ese punto; arrastrando sobre la ruta el punto azul corre por ella (el mapa no se mueve) */
  const pick=(c,far)=>{const S=rvS;if(!S||!S.length)return null;let bi=-1,bd=1e9;
    for(let i=0;i<S.length;i++){const q=rvMap.latLngToContainerPoint([S[i].lat,S[i].lng]),dd=(q.x-c.x)**2+(q.y-c.y)**2;if(dd<bd){bd=dd;bi=i}}
    return bi<0||(!far&&bd>40*40)?null:bi};
  const show=(bi,fromChart)=>{const S=rvS,p=S[bi];
    if(!fromChart){const sv=anlScrub;anlScrub=null;$('#rv').querySelectorAll('svg[data-k]').forEach(el=>{if(el._showD)el._showD(p.d)});anlScrub=sv}cm.setLatLng([p.lat,p.lng]).addTo(rvMap);rvInfo(bi)};
  rvMap._pick=pick;rvMap._show=show;rvMap._cm=cm;
  if(!rvMap._drag){rvMap._drag=1;const box=rvMap.getContainer();let on=false;
    const pt=e=>{const r=box.getBoundingClientRect();return L.point(e.clientX-r.left,e.clientY-r.top)};
    box.addEventListener('pointerdown',e=>{if(e.target.closest('.leaflet-popup,.leaflet-control'))return;const bi=rvMap._pick(pt(e));if(bi==null)return;
      on=true;rvMap.dragging.disable();try{box.setPointerCapture(e.pointerId)}catch(_){}e.stopPropagation();e.preventDefault();rvMap._show(bi)},true);
    box.addEventListener('pointermove',e=>{if(!on)return;e.stopPropagation();e.preventDefault();const bi=rvMap._pick(pt(e),true);if(bi!=null)rvMap._show(bi)},true);
    const end=e=>{if(!on)return;on=false;rvMap.dragging.enable();try{box.releasePointerCapture(e.pointerId)}catch(_){}};
    box.addEventListener('pointerup',end,true);box.addEventListener('pointercancel',end,true);
    rvMap.on('click',e=>{if(rvMap._pick(rvMap.latLngToContainerPoint(e.latlng))==null){rvMap._cm.remove();rvInfo(-1)}})}
  requestAnimationFrame(()=>{rvMap.invalidateSize();rvMap.fitBounds(L.latLngBounds(tl),{padding:[24,24]})})}
/* contenido de la vista, como una actividad de Komoot: quién y cuándo, título, descripción, cifras y secciones */
function rvBuild(r){const A=r.act,done=!!(r.done&&A&&A.pts&&A.pts.length>1),sp=SPORTS[r.sport]?r.sport:'ruta',bici={ruta:'de ruta',gravel:'gravel',mtb:'de montaña'}[sp];
  const S=done?rideS(A.pts,A.dist):(r.samples||[]).filter(p=>p.lat!=null).map(p=>({d:p.d,lat:p.lat,lng:p.lng,e:p.e}));rvS=done?S:grSm(S);
  const D=done?A.dist:(+r.km||0)*1000,MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],dd=r.date?parseYmd(r.date):null;
  const fecha=dd?`${dd.getDate()} de ${MES[dd.getMonth()]} de ${dd.getFullYear()}${r.time?' a las '+r.time:''}`:'Sin fecha';
  $('#rvLead').textContent=done?`Saliste con la bici ${bici}.`:`Ruta planificada en bici ${bici}.`;$('#rvM').textContent=fecha+' · '+(sp==='ruta'?'Ciclismo de ruta':sp==='gravel'?'Gravel':'Bicicleta de montaña');
  $('#rvT').textContent=r.name;rvDescUi(r);
  const raw=done?A.pts.map(p=>p[2]):S.map(p=>p.e);let up=0,dn=0;for(let i=1;i<raw.length;i++){if(raw[i]==null||raw[i-1]==null)continue;const x=raw[i]-raw[i-1];if(x>0)up+=x;else dn-=x}/* motor único (BUG-003): distancia, tiempo en movimiento y desnivel de la cabecera = los de Rendimiento, Comparador y Análisis */
  const M=done?rideMetrics(r):null;if(M){up=M.up;dn=M.dn??dn}else up=+r.up||up;
  const hms=t=>{t=Math.round(t||0);return pad(Math.floor(t/3600))+':'+pad(Math.floor(t%3600/60))+':'+pad(t%60)},k2=(l,v)=>`<div><small>${l}</small><b>${v}</b></div>`;
  $('#rvK').innerHTML=done?k2('Tiempo en movimiento',hms(M.moving))+k2('Longitud',nf(M.dist/1000,1)+' km')+k2('Velocidad media',(M.moving?nf(M.dist/M.moving*3.6,1):'–')+' km/h')+k2('Desnivel',Math.round(up).toLocaleString('es-CL')+' m')
    :k2('Duración estimada',fmtH(hours(D,up,sp,r.spd)))+k2('Longitud',nf(D/1000,1)+' km')+k2('Desnivel',Math.round(up).toLocaleString('es-CL')+' m')+k2('Dificultad',difficulty(D,up,sp)[0]);
  /* secciones */
  const has=k=>S.filter(p=>p[k]!=null).length>1,vals=k=>S.map(p=>p[k]).filter(v=>v!=null),avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1),ph=done?ridePhotos(r):[];
  const sec=(id,t,inner)=>`<section class="rvsec" id="rvs-${id}"><button class="rvsh2" data-full="${id}"><span>${t}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>${inner}</section>`;
  const chart=k=>`<div class="ch rvch" data-full="${k}"><div class="chh"><b></b><small></small></div><div class="fig2"><svg data-k="${k}"></svg></div></div>`;
  const tabs=[['ruta','Ruta']],out=[];
  if(done&&mcHas(S)){tabs.push(['mc','Gráfico']);out.push(sec('mc','Gráfico combinado',mcChips(S)+`<div class="ch rvch mcch" data-full="mc"><div class="chh"><b></b><small></small></div><div class="fig2"><svg data-k="mc"></svg></div></div>`))}
  if(has('e')){tabs.push(['e','Desnivel +']);out.push(sec('e','Desnivel +',chart('e')+`<div class="rvk rvk2">${k2('Ascenso',Math.round(up).toLocaleString('es-CL')+' m')}${k2('Descenso',Math.round(dn).toLocaleString('es-CL')+' m')}</div><button class="rvadd" id="alOpenB">${ic('climb')} Análisis altimétrico completo</button>`))}
  if(has('v')){const v=vals('v');tabs.push(['v','Velocidad']);out.push(sec('v','Velocidad',chart('v')+`<div class="rvk rvk2">${k2('Media',nf((M?M.dist:D)/((M?M.moving:A.moving)||1)*3.6,1)+' km/h')}${k2('Máxima',nf(A.vmax||Math.max(...v),1)+' km/h')}</div>`))}
  /* frecuencia cardíaca y cadencia siempre en las salidas hechas (con aviso si no hay sensor); potencia solo si hay datos */
  [['hr','Frecuencia cardíaca','ppm','FC'],['cad','Cadencia','rpm','Cadencia'],['pw','Potencia','W','Potencia']].forEach(([k,n,u,tn])=>{
    if(has(k)){const v=vals(k).filter(x=>k==='hr'||x>0);let extra='';if(k==='hr'){try{const Z=zoneTimes(A.pts);if(Z.zh)extra=zoneBars(Z.zh,'Tiempo en zonas de pulso',Z.none);else extra='<p class="note">Configura tu FC máxima en Ajustes → Perfil del ciclista para ver el tiempo en cada zona.</p>'}catch(e){}if(done)extra+=dcBtn(r,S)}
      tabs.push([k,tn]);out.push(sec(k,n,chart(k)+`<div class="rvk rvk2">${k2('Promedio',Math.round(avg(v))+' '+u)}${k2('Máximo',Math.round(Math.max(...v))+' '+u)}</div>`+extra))}
    else if(done&&k!=='pw'){tabs.push([k,tn]);out.push(`<section class="rvsec" id="rvs-${k}"><h3 class="rvsh2 st">${n}</h3><div class="rvnone">${k==='hr'?'♥':'⟳'}<p>Esta salida no tiene datos de ${n.toLowerCase()}.<small>Conecta un ${k==='hr'?'pulsómetro (banda o reloj)':'sensor de cadencia'} en Ajustes → Configuración → Sensores Bluetooth antes de salir y aparecerá aquí su perfil.</small></p></div></section>`)}});
  /* clima de la ruta planificada con fecha (el mismo resumen de «Programar salida») */
  if(!done&&r.date){tabs.push(['wx','Clima']);const dd=parseYmd(r.date);out.push(`<section class="rvsec" id="rvs-wx"><h3 class="rvsh2 st">Clima · ${dd.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})}${r.time?' · '+esc(r.time):''}</h3><div id="rvWx"><p class="note">Consultando el clima…</p></div><button class="lnkb" id="rvWxP">Cambiar fecha u hora</button></section>`)}
  {const cl=clForRide(r);if(cl.length){tabs.push(['cl','Subidas']);out.push(`<section class="rvsec" id="rvs-cl"><h3 class="rvsh2 st">Subidas (${cl.length})</h3><ul class="clrv">${cl.map((c,i)=>`<li><button data-clrv="${i}"><span class="cn" style="background:${CL_C[c.k]}">${c.n}</span><span><b>${esc(clName(c))}</b><small>${clKm(c)} · +${Math.round(c.gain)} m · máx. ${Math.round(c.max)} %${c.t?' · '+(c.est?'~':'')+fmtDur(c.t):''}${c.vam?' · '+(c.est?'~':'')+c.vam+' m/h':''}</small></span></button></li>`).join('')}</ul>${done?'<button class="rvadd" id="clAllB">Ver todas tus subidas y récords</button>':''}</section>`);
    /* nombres de OpenStreetMap: al llegar, se ponen en la lista */clNamesFor(cl,()=>{if(rvId!==r.id)return;document.querySelectorAll('#rvs-cl [data-clrv]').forEach(b=>{const c=cl[+b.dataset.clrv];if(c)b.querySelector('b').textContent=clName(c)})})}}
  if(done){tabs.push(['f','Fotos']);out.push(`<section class="rvsec" id="rvs-f"><h3 class="rvsh2 st">Fotos</h3>${ph.length?`<div class="rvph2">${ph.map(p=>`<button data-pid="${esc(p.id)}" aria-label="Ver foto"></button>`).join('')}</div>`:'<p class="note" style="margin:0 0 8px">Aún no hay fotos de esta salida.</p>'}<button class="rvadd" id="rvPhIn">${ic('camera')} Añadir fotos</button></section>`);
    out.push(`<section class="rvsec"><button class="rvsh2" id="rvAnl"><span>Análisis completo</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button><p class="note" style="margin:0">Parciales por kilómetro, zonas de pulso y planificado vs. real.</p>${r.act&&r.act.pts&&r.act.pts.length>2?`<button class="rvadd" data-sgnew="${esc(r.id)}">Crear un tramo de esta salida</button>`:''}</section>`)}
  $('#rvTabs').innerHTML=tabs.map(([k,n],i)=>`<button role="tab" data-sec="${k}" aria-selected="${i===0}">${n}</button>`).join('');
  $('#rvBody').innerHTML=out.join('');$('#rvNote').textContent='';
  requestAnimationFrame(()=>$('#rvBody').querySelectorAll('svg[data-k]').forEach(el=>{const k=el.dataset.k;if(k==='mc')mcChart(el,S,true);else{const c=RVCH.find(x=>x[0]===k);anlChart(el,S,k,c[2],c[3],c[4])}
    /* doble toque en un gráfico abre el mapa a pantalla completa con ese gráfico; un toque o deslizar no lo abre (pedido del usuario, 2026-12-20) */
    el.onpointermove=null;el.onpointerleave=null;el.onpointerdown=null;el.style.touchAction='auto';dblTap(el,()=>{rvK=k;rvFull(true)},'Toca dos veces el gráfico para ver el detalle')}));
  $('#rvBody').querySelectorAll('.rvph2 [data-pid]').forEach(async b=>{const u=await photoSrc(b.dataset.pid);if(u)b.style.backgroundImage=`url(${u})`;b.onclick=()=>openPhoto(b.dataset.pid)});
  const th=$('#rvThumb');th.hidden=!ph.length;$('#rvPhAdd').hidden=!done;if(ph.length){photoSrc(ph[0].id).then(u=>{if(u)th.style.backgroundImage=`url(${u})`});th.onclick=()=>$('#rvs-f').scrollIntoView({behavior:'smooth'})}
  const pin=$('#rvPhIn');if(pin)pin.onclick=()=>$('#rvPh').click();const an=$('#rvAnl');if(an)an.onclick=()=>openAnalysis(r.id);
  $('#rvInf').hidden=!done;$('#rvEdit').hidden=done;$('.rvbar').hidden=done;$('#rvPh').hidden=!done;if(!done&&r.date)rvWxFill(r)}
async function rvWxFill(r){const box=$('#rvWx');if(!box)return;const P=$('#rvWxP');if(P)P.onclick=()=>openProg(r.id);
  const days=Math.round((parseYmd(r.date)-parseYmd(ymd(new Date())))/864e5);
  if(days<0){box.innerHTML='<p class="note">Esa fecha ya pasó.</p>';return}if(days>15){box.innerHTML=`<p class="note">El pronóstico llega hasta 16 días: el clima aparece desde el ${(()=>{const d=new Date(parseYmd(r.date).getTime()-15*864e5);return d.getDate()+'/'+(d.getMonth()+1)})()}.</p>`;return}
  if(!r.track||!r.track.length){box.innerHTML='<p class="note">La ruta no tiene recorrido para consultar el clima.</p>';return}
  try{const F=await pgForecast(r);if(!F)throw 0;if(rvId!==r.id)return;const sp=SPORTS[r.sport]?r.sport:'ruta',W=wxPlanHtml(F,r.date,r.time||'08:00',Math.max(.5,hours((+r.km||0)*1000,+r.up||0,sp,r.spd)),r.track);
    box.innerHTML=W?W.h:'<p class="note">No hay pronóstico para esa hora.</p>'}catch(e){box.innerHTML='<p class="note">No se pudo consultar el clima (¿sin conexión?).</p>'}}
$('#rvBody').addEventListener('click',e=>{if(e.target.closest('#alOpenB')){alOpen(rvId);return}const cb=e.target.closest('[data-clrv]');if(cb){clOpen(rvId,+cb.dataset.clrv);return}if(e.target.closest('#clAllB')){clHist();return}const h=e.target.closest('button.rvsh2[data-full]');if(h){rvK=h.dataset.full;rvFull(true)}});
$('#rvTabs').addEventListener('click',e=>{const b=e.target.closest('[data-sec]');if(!b)return;$('#rvTabs').querySelectorAll('[data-sec]').forEach(x=>x.setAttribute('aria-selected',String(x===b)));
  if(b.dataset.sec==='ruta')$('#rv').scrollTo({top:0,behavior:'smooth'});else{const t=$('#rvs-'+b.dataset.sec);if(t)t.scrollIntoView({behavior:'smooth'})}});
function rvDescUi(r){const n=(r.notes||'').trim(),b=$('#rvDesc');b.textContent=n||'Añadir una descripción';b.classList.toggle('has',!!n);b.hidden=false;$('#rvDescIn').hidden=true}
$('#rvDesc').onclick=()=>{const r=load().find(x=>x.id===rvId);const t=$('#rvDescIn');t.value=(r&&r.notes)||'';$('#rvDesc').hidden=true;t.hidden=false;t.focus()};
$('#rvDescIn').addEventListener('blur',async()=>{const t=$('#rvDescIn'),all=load(),i=all.findIndex(x=>x.id===rvId);if(i<0)return;const v=t.value.trim();if(v!==(all[i].notes||'')){all[i]={...all[i],notes:v};const ok=await store(all);renderRides();if(ok)toast('Descripción guardada')}rvDescUi(all[i])});
$('#rvPhAdd').onclick=()=>$('#rvPh').click();
$('#rvShare').onclick=()=>{const r=load().find(x=>x.id===rvId);if(!r)return;if(r.done&&r.act&&r.act.pts)shareGpx(r.name,r.act.pts);else{$('#rv').hidden=true;shareRide(r.id)}};
/* mapa a pantalla completa con panel de gráficos abajo (como Komoot): desnivel, velocidad, pulso… */
const RVCH=[['e','Desnivel','m',0],['v','Perfil de velocidad','km/h',1],['hr','Frecuencia cardíaca','ppm',0],['cad','Cadencia','rpm',0],['pw','Potencia','W',0]].map(([k,n,u,d])=>[k,n,MCK[k],u,d]);
let rvK='e';
function rvKeys(){const S=rvS||[],r=load().find(x=>x.id===rvId),done=!!(r&&r.done&&r.act);return (done&&mcHas(S)?[['mc','Gráfico combinado','','',0]]:[]).concat(RVCH.filter(([k])=>S.filter(p=>p[k]!=null).length>1||(done&&(k==='hr'||k==='cad'))))}
function rvDraw(){const S=rvS||[],ks=rvKeys();if(!ks.length){$('#rvPan').hidden=true;return}$('#rvPan').hidden=false;if(!ks.some(c=>c[0]===rvK))rvK=ks[0][0];
  const sel=$('#rvSel');sel.innerHTML=ks.map(([k,n])=>`<option value="${k}"${k===rvK?' selected':''}>${n}</option>`).join('');$('#rvPrev').disabled=$('#rvNext').disabled=ks.length<2;
  const [k,n,c,u,dec]=ks.find(x=>x[0]===rvK),r=load().find(x=>x.id===rvId)||{},A=r.act,D=S[S.length-1].d||0;
  /* salida hecha: tiempo, distancia y desnivel del motor único (BUG-003); ruta planificada: estimación, como antes */
  const M=r.done?rideMetrics(r):null,km=M?M.dist:(A&&A.dist?A.dist:D);
  const up=M?M.up:A?A.up:Math.round(+r.up||0),tm=M?fmtDur(M.moving):A?fmtDur(A.moving):fmtH(hours(D,+r.up||0,SPORTS[r.sport]?r.sport:'ruta',r.spd)),vals=S.map(p=>p[k]).filter(v=>v!=null),avg=vals.reduce((a,b)=>a+b,0)/vals.length;
  /* fila de 4 datos como la referencia: valor grande, unidad chica y etiqueta debajo */
  const st=(v,un,lb)=>`<div><b class="num">${v}${un?` <small>${un}</small>`:''}</b><span>${lb}</span></div>`,mx=vals.length?Math.max(...vals):null;
  $('#rvPT').textContent=r.name||'Salida';
  const sec=M?M.moving:A?A.moving:hours(D,+r.up||0,SPORTS[r.sport]?r.sport:'ruta',r.spd)*3600,mi=Math.round(sec/60),hm=String(Math.floor(mi/60)).padStart(2,'0')+':'+String(mi%60).padStart(2,'0');
  $('#rvSum').innerHTML=st(nf(km/1000,1),'km','Distancia')+st(hm,'h','Tiempo')+(k==='e'?st('+'+up,'m','Desnivel')+st((g=>g==null?'–':nf(g,1))(alAnalyze(r).gUp),'%','Pendiente media'):st(vals.length?nf(avg,dec):'–',u,n+' prom.')+st(mx!=null?nf(mx,dec):'–',u,'Máxima'));
  const el=$('#rvChart');el.setAttribute('data-k',k);el.closest('.ch').hidden=false;el.closest('.ch').querySelector('b').textContent='';
  const nd=$('#rvNoData');if(nd)nd.remove();$('#rvPGpx').hidden=!(r.act&&r.act.pts&&r.act.pts.length>1);
  /* gráfico combinado: desnivel de fondo y las líneas encendidas; deslizar marca el punto en el mapa */
  const mcb=$('#rvMcB');if(mcb)mcb.remove();
  if(k==='mc'){$('#rvSum').innerHTML=st(nf(km/1000,1),'km','Distancia')+st(hm,'h','Tiempo')+st('+'+up,'m','Desnivel')+st(sec?nf(km/sec*3.6,1):'–','km/h','Vel. media');
    el.closest('.ch').insertAdjacentHTML('beforebegin',`<div id="rvMcB">${mcChips(S)}</div>`);mcChart(el,S);$('#rv').style.setProperty('--rvph',$('#rvPan').offsetHeight+'px');return}
  if(!vals.length){el.closest('.ch').hidden=true;$('#rvSum').innerHTML=st(nf(km/1000,1),'km','Distancia')+st(tm,'','Tiempo');el.closest('.ch').insertAdjacentHTML('afterend',`<div class="rvnone" id="rvNoData">${k==='hr'?'♥':'⟳'}<p>Sin datos de ${n.toLowerCase()} en esta salida.<small>Conecta un ${k==='hr'?'pulsómetro':'sensor de cadencia'} en Ajustes → Configuración → Sensores Bluetooth.</small></p></div>`);$('#rv').style.setProperty('--rvph',$('#rvPan').offsetHeight+'px');return}
  anlChart(el,S,k,c,u,dec,k==='e'?{gray:true,climbs:findClimbsIn(S.filter(p=>p.e!=null).map(p=>({...p,sg:p.sg||0}))),name:()=>'Subida'}:null);
  /* desnivel en gris detrás de los otros gráficos */
  if(k!=='e'){const E=S.filter(p=>p.e!=null);if(E.length>1){const W=el.clientWidth,H=el.clientHeight,L0=40,R0=8,T0=8,B0=20,es=E.map(p=>p.e),lo=Math.min(...es),hi=Math.max(...es)+1;
    const ln=E.map((p,i)=>(i?'L':'M')+(L0+(W-L0-R0)*p.d/(D||1)).toFixed(1)+','+(T0+(H-T0-B0)*(1-(p.e-lo)/(hi-lo))).toFixed(1)).join('');el.insertAdjacentHTML('afterbegin',`<path d="${ln}" fill="none" stroke="#9aa3ae" stroke-opacity=".7" stroke-width="1.6"/>`)}}
  $('#rv').style.setProperty('--rvph',$('#rvPan').offsetHeight+'px')}
function rvFull(on){const rv=$('#rv');if(on)rv.scrollTop=0;rv.classList.toggle('full',on);$('#rvFull').setAttribute('aria-label',on?'Salir de pantalla completa':'Mapa a pantalla completa');$('#rvFull').innerHTML=on?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  if(on)rvDraw();else{$('#rvPan').hidden=true;rv.querySelectorAll('#rvBody svg[data-k]').length}
  setTimeout(()=>{rvMap.invalidateSize();if(rvLy){const b=L.latLngBounds([]);rvLy.eachLayer(l=>{if(l.getBounds)b.extend(l.getBounds())});if(b.isValid())rvMap.fitBounds(b,{paddingTopLeft:[24,on?90:24],paddingBottomRight:[24,on?($('#rvPan').offsetHeight||300)+24:24]})}if(on)rvDraw()},60)}
$('#rvSel').onchange=()=>{rvK=$('#rvSel').value;rvDraw()};
$('#rvPGpx').onclick=()=>{const r=load().find(x=>x.id===rvId);if(r&&r.act&&r.act.pts)shareGpx(r.name,r.act.pts)};
const rvStep=d=>{const ks=rvKeys(),i=ks.findIndex(c=>c[0]===rvK);rvK=ks[(i+d+ks.length)%ks.length][0];rvDraw()};$('#rvPrev').onclick=()=>rvStep(-1);$('#rvNext').onclick=()=>rvStep(1);
$('#rvClose').onclick=()=>{rvSaveName();rvFull(false);$('#rv').hidden=true};
/* cambiar el nombre de una salida ya hecha */
async function rvSaveName(){const box=$('.rvn');if(!box.hasAttribute('data-ed'))return;box.removeAttribute('data-ed');const inp=$('#rvIn');inp.hidden=true;
  const v=inp.value.trim(),all=load(),i=all.findIndex(x=>x.id===rvId);if(!v||i<0||all[i].name===v)return;
  all[i]={...all[i],name:v};$('#rvT').textContent=v;const ok=await store(all);renderRides();if(ok)toast('Nombre guardado')}
$('#rvRen').onclick=()=>{const inp=$('#rvIn');inp.value=$('#rvT').textContent;$('.rvn').setAttribute('data-ed','');inp.hidden=false;inp.focus();inp.select()};
$('#rvIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();rvSaveName()}if(e.key==='Escape'){$('#rvIn').value='';$('.rvn').removeAttribute('data-ed');$('#rvIn').hidden=true}});
$('#rvIn').addEventListener('blur',rvSaveName);
/* «Navegar» de la vista de la ruta se quitó (2026-12-20, pedido del usuario: en el teléfono no funcionaba); queda «Simular navegación» en ⋯
   y la navegación real desde el botón central Navegar → «Navegar la ruta» */
$('#rvBack').onclick=()=>{if($('#rv').classList.contains('full')){rvFull(false);return}$('#rvClose').click()};
$('#rvPh').onclick=()=>{photoRide=rvId;$('#phRideFile').click()};
/* menú ⋯ de la vista: cambiar nombre, editar, compartir, GPX, borrar */
$('#rvMore').onclick=e=>{e.stopPropagation();const btn=$('#rvMore'),open=btn.getAttribute('aria-expanded')==='true';tlMenuClose();if(open)return;const r=load().find(x=>x.id===rvId);if(!r)return;
  tlPop.innerHTML='';const add=(lbl,fn,cls)=>{const b=document.createElement('button');b.setAttribute('role','menuitem');if(cls)b.className=cls;b.innerHTML=lbl;b.onclick=ev=>{ev.stopPropagation();tlMenuClose();fn()};tlPop.append(b)};
  add(ic('edit')+' Cambiar nombre',()=>$('#rvRen').click());
  if(r.done){add(favLbl(r),()=>rideFav(r.id));add('⇄ Comparar con otras salidas',()=>cmOpen(r.id));add('💪 Esfuerzo percibido',()=>esOpen(r.id));add(ic('swap')+' Editar como ruta nueva',()=>$('#rvEdit').click());if(r.act){add(ic('film')+' Ver en 3D',()=>{$('#rv').hidden=true;flyFit();openFly(r.id)});add(ic('download')+' Descargar GPX',()=>shareGpx(r.name,r.act.pts))}if(r.track&&r.track.length>1)add(ic('play')+' Simular navegación',()=>{$('#rv').hidden=true;simRide(r.id)})}
  else{add(ic('calendar')+' '+(r.date?'Cambiar fecha':'Programar'),()=>{$('#rv').hidden=true;openProg(r.id)});add(ic('share')+' Compartir',()=>{$('#rv').hidden=true;shareRide(r.id)});add(ic('play')+' Simular navegación',()=>{$('#rv').hidden=true;simRide(r.id)})}
  /* Modo brevet: preparar una salida larga con esta ruta, o ver el informe si la salida está unida a un brevet */
  if(typeof brFromRoute==='function'){const bl=r.done&&BR.list.find(b=>b.rideId===r.id);if(bl)add('🏁 Informe de brevet',()=>{$('#rv').hidden=true;brOpen('rep',bl.id)});else if(r.track&&r.track.length>1)add('🏁 Preparar brevet o salida larga',()=>{$('#rv').hidden=true;brFromRoute(r.id)})}
  tlPop.append(document.createElement('hr'));add(r.done?'Borrar salida':'Borrar ruta',()=>delRide(r.id),'del');
  tlPop.hidden=false;btn.setAttribute('aria-expanded','true');const rc=btn.getBoundingClientRect(),w=tlPop.offsetWidth;tlPop.style.left=Math.max(8,rc.right-w)+'px';tlPop.style.top=(rc.bottom+4)+'px'};
$('#rvEdit').onclick=()=>{const r=load().find(x=>x.id===rvId);$('#rv').hidden=true;if(!r)return;
  if(!r.done){openRide(rvId);setTimeout(()=>{map.invalidateSize();if(track.length>1)map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]})},250);return}
  openRide(rvId);editId=null;$('#fName').value='Nueva desde '+r.name;$('#fDate').value=ymd(new Date(Date.now()+864e5));$('#fNotes').value='';saveDraft();
  toast('Ruta nueva a partir de «'+r.name+'». Guárdala con «Guardar»; la salida terminada no cambia.');
  setTimeout(()=>{map.invalidateSize();if(track.length>1)map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]})},250)};
/* simular la navegación de una ruta planificada sin moverse (a 10×): abre la ruta, empieza a navegar y arranca la simulación.
   No graba nada (la simulación no agrega puntos) y se detiene con «Más → Parar simulación» o «Terminar». */
function simRide(id){const r=load().find(x=>x.id===id);if(!r||!r.track||r.track.length<2)return toast('Esta ruta no tiene recorrido para simular');
  if(nav)return toast('Termina la navegación actual para simular otra ruta');
  /* el audio se habilita aquí, dentro del toque (el teléfono no deja sonar tonos iniciados después, desde un temporizador).
     Una salida ya hecha se simula como en «Navegar» desde su vista: sin quedar en edición (no se modifica la salida) */
  audioOn();openRide(id);if(r.done){editId=null;saveDraft()}setTimeout(()=>{try{startNav(false)}catch(e){console.warn('simRide',e);toast('Navegación: '+(e&&e.message||e))}if(nav)nav.fromSim=true;if(nav&&!nav.free&&!nav.sim){$('#nSim').hidden=false;toggleSim()}},150)}
function openRide(id){
  const r=load().find(x=>x.id===id);if(!r)return;
  editId=r.id;$('#planT').textContent='Editando: '+r.name;
  $('#fName').value=r.name;$('#fDate').value=r.date||ymd(new Date(Date.now()+864e5));$('#fTime').value=r.time||'08:00';wxWhenTx();$('#fNotes').value=r.notes||'';
  sport=SPORTS[r.sport]?r.sport:'ruta';$('#fSpd').value=r.spd||SPORTS[sport].v;renderSports();
  run++;hist=[];wps=(r.wps||[]).map(normW);imported=!!r.imported;track=(r.track||[]).map(p=>[p[0],p[1],p[2]??null]);seg=r.seg||[];segRaw=[];samples=r.samples||[];
  drawMarkers();paint();showTab('plan');if(!samples.length&&track.length>1)buildSamples(++run);
  /* Módulo 4: si el mapa estaba oculto (se abre desde Salidas o Inicio), Leaflet no conoce su tamaño y encuadraba con zoom 20;
     se vuelve a medir y encuadrar cuando la pestaña Planificar ya está visible */
  if(track.length){const fb=()=>{map.invalidateSize({pan:false});map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]})};fb();setTimeout(fb,120)}
  scrollTo({top:0,behavior:'smooth'});saveDraft();
}
/* borrar una salida o ruta: pide confirmación, guarda y actualiza todas las pantallas que muestran datos (cifras, metas, carga, rendimiento) */
async function delRide(id){const r=load().find(x=>x.id===id);if(!r)return false;
  const msg=r.done?`¿Borrar la salida «${r.name}»?\n\nSe quitan su recorrido, sus datos y el esfuerzo anotado, y dejan de contar en tus estadísticas, metas y carga. No se puede deshacer (salvo desde un respaldo).`:`¿Borrar la ruta planificada «${r.name}»?\n\nNo se puede deshacer.`;
  if(!confirm(msg))return false;
  const ok=await storeNow(load().filter(x=>x.id!==id));if(!ok)return false;bkDeleted();gdDel(id);terrDel(r);
  if(editId===id){editId=null;$('#planT').textContent='Guardar ruta';try{updEditUI()}catch(e){}}
  try{if(typeof CLC==='object'&&CLC&&CLC[id]){delete CLC[id];if(useIDB)IDB.set('subidas',CLC).catch(()=>{})}}catch(e){}
  if(rvId===id)$('#rv').hidden=true;tlMenuClose&&tlMenuClose();
  renderRides();try{buildPace();renderPace();checkGoals()}catch(e){}
  try{if(curTab==='home')renderHome();if(curTab==='mine'&&document.body.dataset.seg==='prog')renderPerf();if(!$('#trw').hidden)trRender()}catch(e){}
  toast(r.done?'Salida borrada':'Ruta borrada');return true}
let showDone=false;
function totals(done){
  const now=new Date(),ym=ymd(now).slice(0,7),y=ym.slice(0,4);
  const sum=f=>{const L=done.filter(r=>(r.date||'').startsWith(f));let km=0,up=0,t=0;L.forEach(r=>{const A=r.act;km+=A?A.dist/1000:+r.km||0;up+=A?actUp(A):+r.up||0;t+=A?A.moving:hours((+r.km||0)*1000,+r.up||0,SPORTS[r.sport]?r.sport:'ruta',r.spd)*3600});return {n:L.length,km,up,t}};
  const line=(lab,o)=>`<div><b>${lab}</b> · ${o.n} ${o.n===1?'salida':'salidas'} · ${nf(o.km,0)} km · ↑${Math.round(o.up).toLocaleString('es-CL')} m · ${fmtDur(o.t)}</div>`;
  return `<li class="sum">${line('Este mes',sum(ym))}${line('Este año',sum(y))}</li>`;
}
const PL_S=['#plSp','#plKm','#plUp','#plDf'],PL_B=['#plDt','#plNd','#plNear'];
const plOn=()=>[...PL_S.filter(k=>$(k).value),...PL_B.filter(k=>$(k).getAttribute('aria-pressed')==='true')];
function plUi(n,tx){const i=$('#plFn');i.hidden=!n;i.textContent=n||'';$('#plFb').setAttribute('aria-label',n?`Filtros: ${n} ${n===1?'puesto':'puestos'}`:'Filtros');PL_S.forEach(k=>$(k).classList.toggle('on',!!$(k).value));$('#plCnt').hidden=!tx;$('#plCnt span').textContent=tx}
$('#plFb').onclick=()=>{const p=$('#plPan');p.hidden=!p.hidden;$('#plFb').setAttribute('aria-expanded',String(!p.hidden))};
$('#plClr').onclick=()=>{PL_S.forEach(k=>$(k).value='');PL_B.forEach(k=>$(k).setAttribute('aria-pressed','false'));$('#plQ').value='';renderRides()};
function renderRides(){
  const all=load(),today=ymd(new Date()),ul=$('#rides');
  const pend=all.filter(r=>!r.done),done=all.filter(r=>r.done);
  $('#cnt').textContent=pend.length?pend.length:'';if(showDone){renderTimeline();return}
  const list=showDone?done.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)):pend.sort((a,b)=>((a.date||'9')+a.time).localeCompare((b.date||'9')+b.time));
  if(!list.length){plUi(plOn().length,'');ul.innerHTML=`<li class="none">${showDone?'Aún no tienes salidas hechas: se agregan solas al terminar una ruta o grabar una salida.':'No tienes salidas planificadas. Dibuja una ruta, ponle fecha y guárdala.'}</li>`;return}
  const mes=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],dia=['dom','lun','mar','mié','jue','vie','sáb'];
  const nextId=(pend.find(r=>(r.date||'')>=today)||{}).id;
  /* rutas guardadas: buscador, filtros y fila con miniatura del mapa (como Komoot) */
  const q=($('#plQ').value||'').trim().toLowerCase(),fs=$('#plSp').value,fd=$('#plDt').getAttribute('aria-pressed')==='true',fn=$('#plNd').getAttribute('aria-pressed')==='true';
  /* Módulo 4: filtros por distancia, desnivel y dificultad (la misma `difficulty` de Planificar) y orden por cercanía del inicio de la ruta
     al centro del mapa. Solo se filtra lo que la ruta guarda (km, up); no hay catálogo externo de rutas. */
  const rg=(id,v)=>{const o=($(id)&&$(id).value)||'';if(!o)return true;const [a,b]=o.split('-').map(Number);return v>=a&&v<b},fdf=($('#plDf')&&$('#plDf').value)||'';
  let shown=list.filter(r=>(!q||(r.name||'').toLowerCase().includes(q))&&(!fs||(SPORTS[r.sport]?r.sport:'ruta')===fs)&&(!fd||r.date)&&(!fn||!r.date)
    &&rg('#plKm',+r.km||0)&&rg('#plUp',+r.up||0)&&(!fdf||(difficulty((+r.km||0)*1000,+r.up||0,SPORTS[r.sport]?r.sport:'ruta')[1]||'f')===fdf));
  if($('#plNear')&&$('#plNear').getAttribute('aria-pressed')==='true'){const c=map.getCenter(),c0=[c.lat,c.lng],st=r=>{const t=r.track&&r.track[0]||(r.wps&&r.wps[0]&&[r.wps[0].lat,r.wps[0].lng]);return t?hav(c0,t):1e12};shown=shown.map(r=>[st(r),r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])}
  /* filtros plegados: el botón dice cuántos hay puestos; el conteo aparece solo al buscar o filtrar */
  const nf_=plOn().length;plUi(nf_,q||nf_?`${shown.length} de ${list.length} ${list.length===1?'ruta':'rutas'}`:'');
  if(!shown.length){ul.innerHTML='<li class="none">Ninguna ruta coincide con la búsqueda.</li>';return}
  const bike='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="16" r="3.2"/><circle cx="18" cy="16" r="3.2"/><path d="M6 16l4-7h5l3 7M10 9l3 7h-7M14 6h2.5"/></svg>';
  ul.innerHTML=shown.map(r=>{const d=r.date?parseYmd(r.date):null,sp=SPORTS[r.sport]?r.sport:'ruta',D=(+r.km||0)*1000,h=hours(D,+r.up||0,sp,r.spd),df=difficulty(D,+r.up||0,sp);
    const when=d?`${d.getDate()} de ${['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' de '+d.getFullYear():''}${r.time?' · '+esc(r.time):''}`:'Sin fecha';
    return `<li class="pr${r.id===nextId?' next':''}" data-card="${esc(r.id)}"><div class="prt tlmap" data-mm="${esc(r.id)}"><img alt="" hidden><div class="trk">${trackSvg(actOf(r).pts,96,96,null,'')}</div><span class="prs" title="${SPORTS[sp].n}">${bike}</span></div>
    <div class="prb"><button class="tlmore" data-menu="${esc(r.id)}" aria-label="Opciones de la ruta" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button>
    <span class="prd ${df[1]}">${df[0]}</span><div class="t">${esc(r.name)}</div><div class="m"><span class="nw">${fmtH(h)}</span> · <span class="nw">${nf(D/1000,1)} km</span> · <span class="nw">↗ ${Math.round(r.up||0).toLocaleString('es-CL')} m</span></div><div class="m">${d&&r.id===nextId?'<b class="prn">Próxima</b> · ':''}${when}</div>${r.notes?`<div class="m nt">${ic('edit')} ${esc(r.notes)}</div>`:''}
    <div class="a tla" hidden><button data-p="${esc(r.id)}">${ic('calendar')} ${r.date?'Cambiar fecha':'Programar'}</button><button data-cal="${esc(r.id)}">${ic('calendar')} Agregar al calendario</button><button data-o="${esc(r.id)}">${ic('edit')} Editar ruta</button><button data-sh="${esc(r.id)}">${ic('share')} Compartir</button><button data-x="${esc(r.id)}">Borrar</button></div></div></li>`}).join('');
  ul.querySelectorAll('.tlmap[data-mm]').forEach(el=>{const rr=load().find(x=>x.id===el.dataset.mm),u=miniC[el.dataset.mm+':96L'+((rr&&rr.track)||[]).length];if(u){const im=el.querySelector('img');im.src=u;im.hidden=false;const t=el.querySelector('.trk');if(t)t.remove()}else if(miniIO)miniIO.observe(el)});
  if(showDone)ul.insertAdjacentHTML('afterbegin',totals(done));
}
/* menú ⋮ de una salida terminada: reúne las acciones (usa los mismos botones de la tarjeta, ocultos) */
const tlPop=document.createElement('div');tlPop.className='tlpop';tlPop.setAttribute('role','menu');tlPop.hidden=true;document.body.append(tlPop);
function tlMenuClose(){if(tlPop.hidden)return;tlPop.hidden=true;document.querySelectorAll('.tlmore[aria-expanded=true]').forEach(b=>b.setAttribute('aria-expanded','false'))}
function tlMenu(btn){const open=btn.getAttribute('aria-expanded')==='true';tlMenuClose();if(open)return;const card=btn.closest('.tlc,.pr'),id=btn.dataset.menu;
  tlPop.innerHTML='';const add=(lbl,fn,cls)=>{const b=document.createElement('button');b.setAttribute('role','menuitem');if(cls)b.className=cls;b.innerHTML=lbl;b.onclick=e=>{e.stopPropagation();tlMenuClose();fn()};tlPop.append(b)};
  add(ic('edit')+' Cambiar nombre',()=>tlRename(card,id));
  if(card.classList.contains('pr'))add('⧉ Duplicar ruta',()=>dupRide(id));
  if(!card.classList.contains('pr')){add(favLbl(load().find(x=>x.id===id)),()=>rideFav(id));add('⇄ Comparar con otras salidas',()=>cmOpen(id));add('💪 Esfuerzo percibido',()=>esOpen(id))}
  card.querySelectorAll('.tla button').forEach(o=>{if(o.dataset.x){const rr=load().find(x=>x.id===id);if(card.classList.contains('pr')||(rr&&rr.track&&rr.track.length>1))add(ic('play')+' Simular navegación',()=>simRide(id));tlPop.append(document.createElement('hr'));add(card.classList.contains('pr')?'Borrar ruta':'Borrar salida',()=>delRide(o.dataset.x),'del')}else add(o.dataset.pf?ic('camera')+' Agregar fotos':o.dataset.g?ic('download')+' Descargar GPX':o.dataset.a?ic('climb')+' Análisis':o.dataset.s?ic('upload')+' '+o.textContent:o.innerHTML,()=>o.click(),o.className)});
  tlPop.hidden=false;btn.setAttribute('aria-expanded','true');const r=btn.getBoundingClientRect(),h=tlPop.offsetHeight,w=tlPop.offsetWidth;
  tlPop.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';tlPop.style.top=(r.bottom+4+h>innerHeight-80?Math.max(8,r.top-h-4):r.bottom+4)+'px';tlPop.querySelector('button').focus()}
document.addEventListener('click',e=>{if(!tlPop.hidden&&!tlPop.contains(e.target))tlMenuClose()});
document.addEventListener('scroll',tlMenuClose,true);addEventListener('resize',tlMenuClose);document.addEventListener('keydown',e=>{if(e.key==='Escape')tlMenuClose()});
/* Módulo 4: duplicar una ruta planificada (copia sin fecha, con id nuevo; la original no se toca) */
function dupRide(id){const all=load(),r=all.find(x=>x.id===id);if(!r||r.done)return;const c=JSON.parse(JSON.stringify(r));c.id=Date.now().toString(36)+rnd(3);c.name=(r.name||'Ruta')+' (copia)';c.date='';c.time='';
  all.push(c);storeNow(all).then(ok=>{if(ok!==false)toast('Ruta duplicada: «'+c.name+'»');renderRides()})}
/* favorita: campo opcional `fav` de la salida (las que no lo traen siguen igual); viaja en el respaldo y en Drive como el nombre */
const favLbl=r=>r&&r.fav?'☆ Quitar de favoritas':'⭐ Marcar como favorita';
async function rideFav(id){const all=load(),i=all.findIndex(x=>x.id===id);if(i<0)return;const {fav,...r}=all[i];all[i]=fav?r:{...r,fav:true};
  if(await storeNow(all)===false)return toast('No se pudo guardar');toast(fav?'Ya no es favorita':'Marcada como favorita: está en «Destacadas»');renderRides()}
function tlRename(card,id){const t=card.querySelector('.t');if(!t||t.querySelector('input'))return;const old=t.textContent,inp=document.createElement('input');inp.value=old;inp.maxLength=80;inp.setAttribute('aria-label','Nombre de la salida');inp.enterKeyHint='done';
  t.textContent='';t.append(inp);inp.focus();inp.select();let done=false;
  const fin=ok=>{if(done)return;done=true;const v=inp.value.trim();if(ok&&v&&v!==old){const all=load(),i=all.findIndex(x=>x.id===id);if(i>=0){all[i]={...all[i],name:v};store(all).then(k=>{if(k)toast('Nombre guardado')});if(editId===id){$('#fName').value=v;saveDraft()}}}renderRides()};
  inp.addEventListener('click',e=>e.stopPropagation());inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();fin(true)}if(e.key==='Escape')fin(false)});inp.addEventListener('blur',()=>fin(true))}
$('#rides').addEventListener('keydown',e=>{const c=e.target.closest&&e.target.closest('.tlc[data-card]');if(c&&e.target===c&&(e.key==='Enter'||e.key===' ')){e.preventDefault();viewRide(c.dataset.card)}});
$('#rides').addEventListener('click',e=>{
  const b=e.target.closest('button');if(b&&b.dataset.menu){e.stopPropagation();tlMenu(b);return}if(!b){const c=e.target.closest('[data-card]');if(c&&!e.target.closest('.tlph span,a,input,select'))viewRide(c.dataset.card);return}
  if(b.dataset.p)openProg(b.dataset.p);if(b.dataset.cal){calRide(b.dataset.cal);return}
  if(b.dataset.o)openRide(b.dataset.o);if(b.dataset.vr)viewRide(b.dataset.vr);if(b.dataset.sh){shareRide(b.dataset.sh);return}if(b.dataset.f3){flyFit();openFly(b.dataset.f3)}if(b.dataset.pf){photoRide=b.dataset.pf;$('#phRideFile').click()}
  if(b.dataset.a)openAnalysis(b.dataset.a);
  if(b.dataset.s)toStrava(b.dataset.s);
  if(b.dataset.g){const r=load().find(x=>x.id===b.dataset.g);if(r&&r.act)shareGpx(r.name,r.act.pts)}
  if(b.dataset.x)delRide(b.dataset.x);
});
let curTab='plan',prevTab='plan',needFit=false;
function showTab(t){curTab=t;document.body.dataset.tab=t;markers.forEach(m=>{if(m.dragging)m.dragging[t==='plan'?'enable':'disable']()});document.querySelectorAll('.bnav button[data-tab]').forEach(b=>b.dataset.tab===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));$('#tab-set').hidden=t!=='set';if(t!=='set')prevTab=t;$('#bSet').setAttribute('aria-pressed',String(t==='set'));{const T={home:['Inicio','Tu actividad y tus accesos'],plan:['Rutas','Arma tu ruta y prográmala'],mine:['Historial','Planificadas, cronología y rendimiento'],set:['Ajustes','Navegación, sensores y seguridad']}[t];$('#secT').textContent=T[0];$('#secS').textContent=T[1]}if(t==='set'){renderSensors();offlineInfo();stRender();gdRender();setStatus()}scrollTo(0,0);setTimeout(()=>{map.invalidateSize();if(t==='plan'&&needFit){needFit=false;if(track.length>1)map.fitBounds(L.latLngBounds(track.map(p=>[p[0],p[1]])),{padding:[30,30]})}},60);$('#tab-plan').hidden=t!=='plan';$('#tab-mine').hidden=t!=='mine';$('#tab-home').hidden=t!=='home';if(t==='home')renderHome();if(t==='mine'&&document.body.dataset.seg==='prog')renderPerf();if(t==='plan')drawProfile();setTimeout(mapProfUpd,80)}
$('#bSet').onclick=()=>showTab(curTab==='set'?prevTab:'set');
/* al abrir la app se muestra Inicio, salvo que haya una ruta a medio armar o se esté navegando */
{const link=/^#(r|live)=/.test(location.hash)||/[?&]state=bct-strava/.test(location.search);setTimeout(()=>{if(!link&&curTab==='plan'&&!nav&&!wps.length)showTab('home')},0)}
document.querySelector('.bnav').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='bGo'){openGo();return}
  /* barra de las referencias (2026-12-20): Performance abre el panel; Historial, la lista de salidas */
  if(b.id==='bPerf'){showTab('mine');setSeg('G');bnavMark();return}
  if(b.dataset.tab==='mine'&&document.body.dataset.seg==='prog')setSeg('H');
  showTab(b.dataset.tab);bnavMark()});
function bnavMark(){const m=document.body.dataset.tab==='mine',g=document.body.dataset.seg==='prog',P=$('#bPerf'),H=$('.bnav [data-tab=mine]');
  if(P)P.toggleAttribute('aria-current',m&&g);if(H&&m&&g)H.removeAttribute('aria-current');
  if(m){$('#secT').textContent=g?'Performance':'Historial';$('#secS').textContent=g?'Rendimiento, evolución y subidas':'Planificadas y cronología'}}
$('#tab-plan .subnav').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  document.querySelectorAll('#tab-plan .subnav button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  const el=$('#'+b.dataset.go),side=document.querySelector('.side'),sub=$('#tab-plan .subnav');
  if(innerWidth>900)side.scrollTo({top:el.offsetTop-sub.offsetHeight-8,behavior:'smooth'});else scrollTo({top:el.getBoundingClientRect().top+scrollY-sub.offsetHeight-8,behavior:'smooth'})});

