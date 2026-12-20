/* BiciCleteam · pantalla de Inicio
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Inicio (rediseño): resumen de tu actividad y accesos a cada módulo. Solo lee datos de las funciones existentes ===== */
function renderHome(){const box=$('#homeB');if(!box)return;let H='';
  const S=(()=>{try{return perfActs().acts.filter(a=>a.ok)}catch(e){return []}})(),T=parseYmd(ymd(new Date())),d28=ymd(addD(T,-27)),p28=ymd(addD(T,-55)),hr=new Date().getHours();
  const cur=perfSum(S.filter(a=>a.date>=d28)),prv=perfSum(S.filter(a=>a.date>=p28&&a.date<d28)),dl=(c,p,f)=>p?`<span class="hdl ${c>=p?'up':'dn'}">${c>=p?'▲':'▼'} ${Math.round(Math.abs(c-p)/p*100)} %</span>`:c?'<span class="hdl">nuevo</span>':'';
  const nm=(()=>{try{return localStorage.getItem('salidas-bici-nombre')||''}catch(e){return ''}})();
  H+=`<header class="hhead"><div><small>${T.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})}</small><h2>${hr<12?'Buenos días':hr<20?'Buenas tardes':'Buenas noches'}${nm?', '+esc(nm.split(' ')[0]):''}</h2></div>
    <button class="hgo" data-h="go">${I_GO} Grabar salida</button></header>`;
  if(!S.length)H+=`<div class="card hempty"><div class="hei">🚴</div><h3>Empieza tu historial</h3><p class="note">Graba tu primera salida con <b>Grabar salida</b>, o importa un GPX desde Planificar. Aquí verás tu última salida, tu evolución y tu estado de carga.</p></div>`;
  else{const a=S[S.length-1],r=load().find(x=>x.id===a.id)||{},A=actOf(r),d=parseYmd(a.date),hrA=a.hrAvg;
    H+=`<div class="card hlast" data-h="ride:${esc(a.id)}" role="button" tabindex="0"><div class="hlt"><small>Última salida · ${d.toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'})}</small><h3>${esc(a.name)}</h3>
      <div class="hst"><span><b>${nf(a.dist/1000,1)}</b> km</span><span><b>${fmtDur(a.mov)}</b></span><span><b>${a.mov?nf(a.dist/a.mov*3.6,1):'–'}</b> km/h</span><span><b>${Math.round(a.up)}</b> m ↑</span>${hrA?`<span><b>${Math.round(hrA)}</b> ppm</span>`:''}</div></div>
      <div class="hmap" data-hm="${esc(a.id)}">${trackSvg(A.pts,110,110,null,'')}</div></div>`}
  if(S.length){H+=`<div class="card"><div class="hsec"><h3>Últimas 4 semanas</h3><small>frente a las 4 anteriores</small></div><div class="hkp">
      <div><small>Distancia</small><b>${nf(cur.km,cur.km<100?1:0)} <i>km</i></b>${dl(cur.km,prv.km)}</div><div><small>Tiempo</small><b>${fmtHrs(cur.mov)}</b>${dl(cur.mov,prv.mov)}</div>
      <div><small>Vel. media</small><b>${cur.v!=null?nf(cur.v,1):'–'} <i>km/h</i></b>${cur.v!=null&&prv.v!=null?dl(cur.v,prv.v):''}</div><div><small>Desnivel</small><b>${Math.round(cur.up).toLocaleString('es-CL')} <i>m</i></b>${dl(cur.up,prv.up)}</div></div>
      <div class="hsec" style="margin-top:12px"><small>km por semana</small></div><div class="pcfig" id="hW"></div></div>`;
    /* Entrenador: próxima sesión del plan (si hay) */
    try{const nx=coNext();if(nx)H+=`<div class="card hnext" data-h="coach" role="button" tabindex="0"><small>Entrenador · próxima sesión</small><h3>${esc(nx.ti)}</h3><p class="note" style="margin:0">${esc(coDate(nx.date))}${nx.min?' · '+fmtDur(nx.min*60):''}${nx.km?' · '+(nx.kmEst?'~':'')+nx.km+' km':''} · ${esc(nx.hz||'')}</p></div>`}catch(e){}
    try{const X=trState(),lv=TR_LV[X.level];H+=`<div class="card trst hcar" style="--lv:${lv[1]}" data-h="tr" role="button" tabindex="0"><h3><i class="trdot"></i>Carga y fatiga: ${lv[0]}</h3><p class="note" style="margin:0">${esc(X.sig[0]?X.sig[0].t:X.recs[0])}</p></div>`}catch(e){}}
  {const nx=load().filter(r=>!r.done&&r.date&&r.date>=ymd(T)).sort((x,y)=>(x.date+(x.time||'')).localeCompare(y.date+(y.time||'')))[0];
   if(nx){const d=parseYmd(nx.date);H+=`<div class="card hnext" data-h="plan:${esc(nx.id)}" role="button" tabindex="0"><small>Próxima salida</small><h3>${esc(nx.name)}</h3><p class="note" style="margin:0">${d.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})}${nx.time?' · '+esc(nx.time):''} · ${nf(+nx.km||0,1)} km · ↑${Math.round(+nx.up||0)} m</p></div>`}}
  const Q=[['go','Grabar','<path d="M12 3l7 17-7-4-7 4z"/>'],['plan','Planificar','<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'],['hist','Historial','<path d="M4 6h16M4 12h16M4 18h10"/>'],['perf','Rendimiento','<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>'],
    ['climb','Subidas','<path d="M3 19l6-8 4 4 8-10"/><path d="M15 5h6v6"/>'],['alt','Perfil altimétrico','<path d="M2 19l5-7 4 4 5-8 6 11z"/>'],['hz','Zonas cardíacas','<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'],['cmp','Comparar salidas','<path d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4"/>'],
    ['coach','Entrenador','<circle cx="12" cy="7" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/><path d="M16 11l2 2 4-4"/>'],['tr','Carga y fatiga','<path d="M3 12h4l3-7 4 14 3-7h4"/>'],['food','Comer y beber','<path d="M8 3v8a3 3 0 0 0 6 0V3M11 3v18M18 3c-2 2-2 6 0 8v10"/>'],['set','Ajustes','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>']];
  H+=`<div class="card"><div class="hsec"><h3>Accesos</h3></div><div class="hq">${Q.map(([k,n,ic])=>`<button data-h="${k}"><span><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg></span>${n}</button>`).join('')}</div></div>`;
  {let last='';try{last=localStorage.getItem(GDK+'-ultimo')||''}catch(e){}const bk=gdOn()&&last?'Respaldo en Drive: '+new Date(last).toLocaleDateString('es-CL'):gdOn()?'Respaldo en Drive activado, aún sin copia':'Sin respaldo automático · actívalo en Ajustes → Respaldo';
   const sv=stOk()&&stGet()?'Strava conectado':'Strava: subida manual con GPX';
   H+=`<div class="card hsync" data-h="set" role="button" tabindex="0"><div class="hsec"><h3>Sincronización</h3></div><p><i class="sdot ${gdOn()&&last?'ok':'off'}"></i>${bk}</p><p><i class="sdot ${stOk()&&stGet()?'ok':'off'}"></i>${sv}</p><p class="note" style="margin:4px 0 0">${load().filter(r=>r.done).length} salidas guardadas en este teléfono</p></div>`}
  box.innerHTML=H;
  /* miniatura de la última salida con el mapa de fondo (mismo miniMap que Historial); si no carga, queda el trazo solo */
  {const hm=box.querySelector('.hmap[data-hm]');if(hm){const r=load().find(x=>x.id===hm.dataset.hm),pts=r?actOf(r).pts:[];if(pts&&pts.length>1){const w=Math.round(hm.clientWidth)||110,key='home:'+hm.dataset.hm+':'+w+':'+pts.length;
    (miniC[key]?Promise.resolve(miniC[key]):miniMap(pts,w,w,0,false,true).then(u=>miniC[key]=u)).then(u=>{if(!u||!hm.isConnected)return;hm.innerHTML='<img alt="Mapa de la última salida" src="'+u+'">'}).catch(()=>{})}}}
  if(S.length)requestAnimationFrame(()=>{const W_=weeksIn(ymd(addD(T,-7*7)),ymd(addD(T,1)));perfCol($('#hW'),W_.map(w=>{const e=ymd(addD(parseYmd(w),7)),k=S.filter(a=>a.date>=w&&a.date<e).reduce((x,a)=>x+a.dist/1000,0),d=parseYmd(w);return {l:d.getDate()+'/'+(d.getMonth()+1),v:k,now:ymd(T)>=w&&ymd(T)<e,tip:`Semana del ${d.getDate()}/${d.getMonth()+1}: ${nf(k,1)} km`}}),'km',1)})}
const I_GO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 17-7-4-7 4z"/></svg>';
$('#homeB').addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(!b)return;const [k,id]=b.dataset.h.split(/:(.*)/);
  const seg=x=>{showTab('mine');$(x).click()};
  if(k==='go')openGo();else if(k==='plan'&&id){viewRide(id)}else if(k==='plan')showTab('plan');else if(k==='ride')viewRide(id);else if(k==='hist')seg('#segH');else if(k==='perf')$('#bPerf').click();
  else if(k==='climb')clHist();else if(k==='hz')hzOpen();else if(k==='cmp')cmOpen();else if(k==='tr')trOpen();else if(k==='coach')coOpen('res');else if(k==='set')showTab('set');
  else if(k==='food'){showTab('set');const t=$('#cNavS');if(t){if(t.classList.contains('fold')&&!t.classList.contains('open'))t.querySelector('.foldh').click();setTimeout(()=>($('#fDrink')||t).scrollIntoView({block:'center',behavior:'smooth'}),120)}}
  else if(k==='alt'){const a=(perfActs().acts.filter(x=>x.ok&&x.hasEl!==undefined)).slice(-1)[0];if(a)alOpen(a.id);else toast('Aún no hay salidas con altura para analizar')}});
$('#homeB').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-h][role=button]')){e.preventDefault();e.target.click()}});
