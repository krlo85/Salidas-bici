/* BiciCleteam · Device Bridge · pantalla «Conectividad de dispositivos»: rutas al BSC200 (desde Planificar y el modo brevet) y actividades desde el BSC200.
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/BSC200.md y docs/MODULES.md */
const DV_ST={idle:['Sin conexión',''],buscando:['Buscando','dvwait'],detectado:['Detectado','dvwait'],conectando:['Conectando','dvwait'],conectado:['Conectado','dvon'],
  sincronizando:['Enviando','dvwait'],ok:['Completada','dvon'],error:['Error','dvbad']};
const dvAgo=t=>{if(!t)return '—';const m=Math.round((Date.now()-t)/60000);return m<1?'recién':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:new Date(t).toLocaleDateString('es-CL',{day:'numeric',month:'short'})};
const dvOpenSheet=()=>{$('#dvw').hidden=false;dvRender()};
function dvHtml(){const d=DV.dev,[sl0,sc]=DV_ST[dvS.st]||DV_ST.idle,sl=dvS.st==='sincronizando'&&dvS.busy&&dvS.busy.kind==='act'?'Descargando':sl0,A=dvS.acts,all=load(),on=!!dvS.id,t=dvT||(CAP&&NP&&NP.BluetoothLe?{kind:'BLE (Android)'}:navigator.bluetooth?{kind:'Web Bluetooth'}:null);
  const can=(on||!!(d&&t))&&!dvS.busy&&!dvEnsP,/* sin conexión pero ya conocido: la acción conecta sola */lastOk=DV.xf.find(x=>x.st==='ok'),R=dvS.routes;
  return `<div class="card dvcard"><div class="dvtop"><div><small>Ciclocomputador</small><h3>iGPSPORT BSC200</h3><p class="note">${d?esc(d.name||'BSC200')+(d.sn?' · serie '+esc(d.sn):''):'Todavía no conectado'}</p></div>
    <span class="dvpill ${sc}" id="dvPill">${sl}</span></div>
    ${dvS.msg?`<p class="note" id="dvMsg">${esc(dvS.msg)}</p>`:''}
    ${dvS.busy?`<div class="dvbar" role="progressbar" aria-valuenow="${Math.round(dvS.prog*100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.round(dvS.prog*100)}%"></i></div>`:''}
    <div class="dvkpi"><div><small>Batería</small><b>${d&&d.bat!=null?d.bat+' %':'—'}</b>${d&&d.batT?`<span>${dvAgo(d.batT)}</span>`:''}</div>
      <div><small>Última conexión</small><b>${d&&d.lastConn?dvAgo(d.lastConn):'—'}</b></div><div><small>Última sincronización</small><b>${DV.lastSync?dvAgo(DV.lastSync):'—'}</b></div><div><small>Última transferencia</small><b>${lastOk?dvAgo(lastOk.t):'—'}</b></div></div>
    <div class="row">${on?'<button data-dv="off">Desconectar</button>':`<button class="pri" data-dv="on"${t?'':' disabled'}>Conectar</button>`}
      ${on&&d&&d.bonded===false&&CAP?'<button data-dv="bond">Vincular con el teléfono</button>':''}${dvS.busy&&dvS.busy.kind==='act'?'<button data-dv="stop">Detener</button>':''}</div></div>
  <div class="card"><h3>Transferencia</h3>
    <div class="dvact"><button class="dvmain" data-dv="sync"${can?'':' disabled'}><b>Sincronizar ahora</b><small>Descarga las actividades nuevas del BSC200 (FIT original)</small></button>
      <button data-dv="acts"${can?'':' disabled'}><b>Actividades en el BSC200</b><small>Ver cuáles ya están en BiciCleteam y descargar una</small></button>
      <button data-dv="send"${can?'':' disabled'}><b>Enviar recorrido</b><small>Una ruta guardada, revisada antes de enviar · formato: ${DV_FMT[dvFmt()]}</small></button>
      <button data-dv="list"${can?'':' disabled'}><b>Recorridos en el BSC200</b><small>Ver, activar o borrar los que tiene guardados</small></button>
      <button data-dv="imp"><b>Importar archivos</b><small>FIT del BSC200 por cable USB (OTG) o desde Archivos</small></button></div>
    ${A?`<h4 class="sub">Actividades en el BSC200 (${A.length})</h4>${A.length?`<ul class="dvlist" id="dvActs">${A.slice(0,40).map((a,i)=>{const k=dvActKnown(a,all),x=DV.acts[a.ts],r=k&&k.id&&all.find(y=>y.id===k.id);
      return `<li><div><b>${esc(dvActDate(a))}</b><small>${a.size?Math.ceil(a.size/1024)+' kB · ':''}${r?'En BiciCleteam: '+esc(r.name):k&&k.st==='skip'?'Omitida: '+esc(k.msg||''):x&&x.st==='err'?'Falló: '+esc(x.msg||''):'Nueva'}</small></div>${r?`<button data-dv="ride:${esc(r.id)}">Ver</button>`:`<button data-dv="get:${i}"${can?'':' disabled'}>Descargar</button>`}</li>`}).join('')}</ul>${A.length>40?`<p class="note">Se muestran las 40 más recientes.</p>`:''}`:'<p class="note">El BSC200 no tiene actividades guardadas.</p>'}`:''}
    ${R?`<h4 class="sub">En el BSC200 (${R.length})</h4>${R.length?`<ul class="dvlist">${R.map((r,i)=>`<li><div><b>${esc(r.name||'Sin nombre')}</b><small>${(r.ext||'').toUpperCase()}${r.dist?' · '+fmtKm(r.dist):''}${r.status===1?' · en uso':''}</small></div><button data-dv="use:${i}">Usar</button><button data-dv="del:${i}">Borrar</button></li>`).join('')}</ul>`:'<p class="note">No tiene rutas guardadas.</p>'}`:''}
    <p class="note">Las actividades descargadas entran a tu historial, Performance, ascensos, comparador, zonas y modo brevet, sin duplicarse y guardando el FIT original.</p></div>
  ${dvUsbHtml()}
  <div class="card"><h3>Conexión</h3><dl class="dvdl">
    <dt>Bluetooth BLE</dt><dd>${t?esc(t.kind)+(on?' · conectado, MTU '+dvS.mtu:''):'No disponible en este navegador'}</dd>
    <dt>USB OTG</dt><dd>${dvUsbP()?(dvUsbS.dev?'Cable conectado: '+esc(dvUsbKind(dvUsbS.dev)||'dispositivo USB'):'Sin cable conectado')+(DV.usb?' · carpeta '+esc(DV.usb.name||'elegida'):''):'Solo en la app Android; aquí usa «Importar archivos»'}</dd>
    <dt>Permisos</dt><dd>${CAP?'Android pide «Dispositivos cercanos» la primera vez que conectas.':'El navegador pide elegir el dispositivo cada vez.'}${d&&d.bonded!=null?' · '+(d.bonded?'vinculado':'sin vincular'):''}</dd>
    <dt>Último error</dt><dd>${DV.lastErr?esc(DV.lastErr.msg)+' · '+dvAgo(DV.lastErr.t):'Ninguno'}</dd></dl>
    <h4 class="sub">Historial de transferencias</h4>${DV.xf.length?`<ul class="dvlog">${DV.xf.slice(0,10).map(x=>`<li class="${x.st==='ok'?'ok':x.st==='error'?'bad':''}"><b>${esc(x.name)}.${esc(x.ext)}</b>${x.via==='usb'?' · USB':''} · ${Math.ceil(x.size/1024)} kB · ${x.st==='ok'?'completada':x.st==='error'?'falló':'en curso'} · ${dvAgo(x.t)}${x.msg?`<small>${esc(x.msg)}</small>`:''}${x.st==='error'&&x.src&&(can||x.src.via==='usb')&&!dvS.busy?`<button data-dv="retry:${x.id}">Reintentar</button>`:''}</li>`).join('')}</ul>`:'<p class="note">Sin transferencias.</p>'}
    <h4 class="sub">Registro</h4>${DV.log.length?`<ul class="dvlog">${DV.log.slice(0,12).map(l=>`<li class="${l.ok?'':'bad'}">${esc(l.msg)} · ${dvAgo(l.t)}</li>`).join('')}</ul>`:'<p class="note">Sin eventos.</p>'}</div>
  <div class="card"><h3>Configuración</h3>
    <label class="dvsw"><input type="checkbox" data-dvcfg="release"${DV.cfg.release?' checked':''}> Soltar el BSC200 al terminar, para que iGPSPORT Ride pueda usarlo</label>
    <label class="dvsw"><input type="checkbox" data-dvcfg="reconnect"${DV.cfg.reconnect?' checked':''}> Reconectar solo si se corta la conexión</label>
    <label class="dvsw"><input type="checkbox" data-dvcfg="auto"${DV.cfg.auto?' checked':''}> Sincronizar actividades al conectar</label>
    <label class="dvsw"><input type="checkbox" data-dvcfg="notify"${DV.cfg.notify?' checked':''}> Avisar al terminar una transferencia</label>
    <p class="note">Las actividades importadas nunca se duplican y siempre se guarda el archivo FIT original. Si una descarga se corta, se retoma en la próxima sincronización.
    La conexión con el BSC200 es aparte de tus sensores de pulso, cadencia y potencia: no los desconecta.</p></div>`}
function dvRender(){const ss=$('#ssDev');if(ss)ss.textContent=dvS.id?'BSC200 conectado':DV.dev?'BSC200 · '+(DV_ST[dvS.st]||DV_ST.idle)[0].toLowerCase():'iGPSPORT BSC200';
  const bs=$('#brBscSt');if(bs)bs.innerHTML=dvBrSt();
  const w=$('#dvw');if(!w||w.hidden)return;const y=w.scrollTop;$('#dvB').innerHTML=dvHtml();w.scrollTop=y}
/* ---------- rutas: elegir, armar el curso FIT y enviar ---------- */
/* abre la ruta en Planificar (giros, subidas, agua y curvas salen de ahí) y espera a que esté lista */
const dvSameTrack=r=>{const T=r.track||[],n=T.length;return n>1&&track.length===n&&track[0][0]===T[0][0]&&track[0][1]===T[0][1]&&track[n-1][0]===T[n-1][0]&&track[n-1][1]===T[n-1][1]};
async function dvLoadRoute(id){const r=load().find(x=>x.id===id);if(!r)return false;if(dvSameTrack(r)&&samples.length)return true;
  openRide(id);if(r.done){editId=null;saveDraft()}/* una salida hecha usada como ruta no queda en edición (igual que brGo) */
  for(let i=0;i<40;i++){await new Promise(q=>setTimeout(q,150));if(track.length>1&&samples.length)break}return dvSameTrack(r)}
/* formato elegido en «Enviar recorrido» (FIT de curso recomendado: lleva los avisos; GPX y TCX están en la lista del protocolo del BSC200) */
const DV_FMT={fit:'FIT (curso)',gpx:'GPX',tcx:'TCX'},dvFmt=()=>DV_FMT[DV.cfg.fmt]?DV.cfg.fmt:'fit';
async function dvSendEditor(src){const f=editorRoute(dvFmt());if(!f)return toast('No hay ruta para enviar');
  try{await dvUpload(f.name,f.ext,f.bytes,src,dvCheck(f))}catch(e){}}
async function dvSendRoute(id){const r=load().find(x=>x.id===id);if(!r)return;if(!await dvEnsure())return toast(dvS.msg||'Conecta el BSC200');
  if(!await dvLoadRoute(id))return toast('La ruta no tiene recorrido');await dvSendEditor({k:'route',id})}
/* curso FIT del brevet: la ruta con sus avisos + controles y descansos como puntos, con las horas de paso del escenario realista */
async function brCourse(B){const r=brRoute(B);if(!r||!r.track||r.track.length<2)throw new Error('Elige una ruta en «Salida» para enviarla');
  if(!await dvLoadRoute(r.id))throw new Error('La ruta no tiene recorrido');
  const p=brPlan(B,'real'),c=cum(track),D=c[c.length-1]||1,k=(+B.km||D/1000)*1000/D,t0=p.t0.getTime();
  const idx=thinIdx(track.length,3000),tf=d=>t0+p.at(d*k/1000).el*1000;
  const P=routePOIs(),cp=(km,nm)=>{const d=Math.max(0,Math.min(D,km*1000/k)),q=trackAt(d);return {d,lat:q[0],lng:q[1],ty:'Generic',sym:'Flag, Blue',nm:nm.slice(0,15),txt:nm}};
  p.ctl.forEach((x,i)=>P.push(cp(x.km,x.c.name==='Llegada'?'Llegada':`C${i+1} ${x.c.name||'Control'}`)));
  (B.rest||[]).forEach(x=>P.push(cp(+x.km,(x.sleep?'Sueño ':'Descanso ')+(x.min||0)+'m')));P.sort((a,b)=>a.d-b.d);
  const pts=idx.map(i=>[track[i][0],track[i][1],track[i][2]??eAtD(c[i])]);
  return {name:B.name||r.name,ext:'fit',pts,dist:c[idx[idx.length-1]],bytes:routeFit(B.name||r.name,pts,idx.map(i=>c[i]),P,tf)}}
async function brBscSend(B,share){if(!B)return;let f;try{f=await brCourse(B)}catch(e){return toast(e.message)}
  if(share)return shareBin(fileName(f.name)+'.fit',f.bytes,'application/vnd.ant.fit',f.name);
  if(!await dvEnsure())return toast(dvS.msg||'Conecta el BSC200');try{await dvUpload(f.name,'fit',f.bytes,{k:'brevet',id:B.id},dvCheck(f))}catch(e){}brRender()}
function dvBrSt(){if(dvS.busy)return `${dvS.busy.kind==='act'?'Descargando':'Enviando'} «${esc(dvS.busy.name)}»… ${Math.round(dvS.prog*100)} %`;const x=DV.xf.find(x=>x.src&&x.src.k==='brevet'&&typeof brCur!=='undefined'&&x.src.id===brCur);
  return (dvS.id?'BSC200 conectado':'BSC200 sin conectar: se conecta al enviar')+(x?` · último envío: ${x.st==='ok'?'completado':'falló'} ${dvAgo(x.t)}`:'')}
function brBscH(B){const rt=brRoute(B);return `<div class="card"><h3>Ruta al ciclocomputador</h3>${rt?`<p class="note">«${esc(rt.name)}» con sus avisos de giro, los controles y descansos como puntos del recorrido, y las horas de paso del escenario realista.</p>
  <div class="row"><button class="pri" data-br="bsc"${dvS.busy?' disabled':''}>Enviar al BSC200</button><button data-br="bscfit">Compartir FIT</button></div><p class="note" id="brBscSt">${dvBrSt()}</p>`
  :'<p class="note">Elige una ruta en «Salida» para enviarla al BSC200.</p>'}</div>`}
/* ---------- eventos ---------- */
/* tarjeta «Cable USB (OTG)»: carpeta del BSC200, importar actividades y enviar recorridos por cable */
function dvUsbHtml(){const P=dvUsbP(),u=DV.usb,b=dvUsbS.busy||!!dvS.busy,dev=dvUsbS.dev;
  if(!P)return `<div class="card"><h3>Cable USB (OTG)</h3><p class="note">Disponible en la app Android. En el navegador usa «Importar archivos» para leer los FIT del BSC200 conectado por cable.</p></div>`;
  const where=(v,n)=>v==null?'<b>no encontrada</b>':esc(v||n);
  return `<div class="card"><h3>Cable USB (OTG)</h3><dl class="dvdl" id="dvUsb">
    <dt>Dispositivo</dt><dd>${dev?esc(dvUsbKind(dev)||'dispositivo USB')+(dev.product?' · '+esc(dev.product):''):'Sin cable conectado'}</dd>
    <dt>Carpeta</dt><dd>${u?esc(u.name||'elegida')+(u.act!==undefined?` · actividades: ${where(u.act,'esta carpeta')} · recorridos: ${where(u.crs,'esta carpeta')}`:''):'Sin elegir'}</dd></dl>
    <div class="dvact"><button data-dv="usbpick"${b?' disabled':''}><b>${u?'Cambiar carpeta del BSC200':'Elegir carpeta del BSC200'}</b><small>En el selector, toca el BSC200 (o su carpeta iGPSPORT) y «Usar esta carpeta»</small></button>
      <button data-dv="usbimp"${b||!u?' disabled':''}><b>Importar actividades por USB</b><small>Lee iGPSPORT/Activities: solo las nuevas, sin duplicar y con el FIT original</small></button>
      <button data-dv="usbsend"${b||!u?' disabled':''}><b>Enviar recorrido por USB</b><small>Copia la ruta a iGPSPORT/Courses y comprueba que quedó completa · formato: ${DV_FMT[dvFmt()]}</small></button></div>
    <p class="note">Usa un cable o adaptador OTG. Si el BSC200 no aparece en el selector, tu teléfono no lo muestra como almacenamiento: usa Bluetooth. Al terminar, desconecta el cable para que el BSC200 lea las rutas nuevas.</p></div>`}
async function dvUsbSendRoute(id){if(!await dvLoadRoute(id))return toast('La ruta no tiene recorrido');const f=editorRoute(dvFmt());if(!f)return;try{await dvUsbSend(f,{k:'route',id})}catch(e){}}
let dvPickVia='ble';
function dvPickM(via){dvPickVia=via==='usb'?'usb':'ble';const R=load().filter(r=>!r.done&&r.track&&r.track.length>1).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('#dvMB').innerHTML=`<h3>Enviar recorrido al BSC200${dvPickVia==='usb'?' por USB':''}</h3><h4 class="sub">Formato</h4><div class="dvfmt" role="radiogroup">${Object.entries(DV_FMT).map(([k,l])=>`<label><input type="radio" name="dvfmt" value="${k}"${dvFmt()===k?' checked':''}> ${l}${k==='fit'?' · recomendado':''}</label>`).join('')}</div>
  <h4 class="sub">Ruta</h4>${R.length?`<ul class="brpick">${R.map(r=>`<li><button data-dvp="${esc(r.id)}"><b>${esc(r.name)}</b><small>${esc(r.date||'')}${r.km?' · '+nf(+r.km,1)+' km':''}</small></button></li>`).join('')}</ul>`:'<p class="note">No tienes rutas guardadas. Crea una en Planificar.</p>'}
  <p class="note">Se abre en Planificar para incluir los avisos de giro, subidas, agua y curvas (en GPX van como puntos). Antes de enviar se revisan los puntos, las coordenadas, la distancia y el archivo.</p><div class="row"><button data-dvx>Cancelar</button></div>`;$('#dvM').hidden=false}
$('#dvw').addEventListener('click',async e=>{const b=e.target.closest('[data-dv]');if(!b||b.disabled)return;const [k,v]=b.dataset.dv.split(/:(.*)/);
  if(/^(sync|acts|list|use|del|get)$/.test(k)&&!dvS.id&&!await dvEnsure())return toast(dvS.msg||'Conecta el BSC200');
  if(k==='on')dvConnect();else if(k==='off')dvDisconnect();else if(k==='bond')dvBond();
  else if(k==='send')dvPickM();else if(k==='imp')$('#igFile').click();
  else if(k==='usbpick')dvUsbPick();else if(k==='usbimp')dvUsbImport();else if(k==='usbsend')dvPickM('usb');
  else if(k==='list'){try{dvSet('conectado','Leyendo las rutas del BSC200…');await dvRouteList();dvSet('conectado',`${dvS.routes.length} rutas en el BSC200`)}catch(x){dvSet(dvS.id?'conectado':'error',x.message);dvLog('Lista de rutas: '+x.message,false)}}
  else if(k==='use'){const r=dvS.routes[+v];try{await dvRouteUse(r);toast(`«${r.name}» activada en el BSC200`)}catch(x){toast(x.message)}}
  else if(k==='del'){const r=dvS.routes[+v];if(r&&confirm(`¿Borrar «${r.name}» del BSC200? No se borra de BiciCleteam.`)){try{await dvRouteDel(r)}catch(x){toast(x.message)}}}
  else if(k==='sync')dvSync(true);else if(k==='stop'){dvS.stop=true;dvSet('sincronizando','Deteniendo al terminar la actividad en curso…')}
  else if(k==='acts'){try{dvSet('conectado','Leyendo las actividades del BSC200…');const L=await dvActList();dvSet('conectado',`${L.length} actividades en el BSC200`)}catch(x){dvSet(dvS.id?'conectado':'error',x.message);dvLog('Lista de actividades: '+x.message,false)}}
  else if(k==='get'){const a=dvS.acts&&dvS.acts[+v];if(a)dvSync(true,[a])}
  else if(k==='ride'){$('#dvw').hidden=true;viewRide(v)}
  else if(k==='retry'){const x=DV.xf.find(y=>y.id===v);if(!x||!x.src)return;if(x.src.via==='usb'){dvUsbSendRoute(x.src.id);return}if(x.src.k==='act'){if(!await dvEnsure())return toast(dvS.msg||'Conecta el BSC200');const a=(dvS.acts||[]).find(y=>y.ts===x.src.ts)||{ts:x.src.ts,size:x.size};dvSync(true,[a])}else if(x.src.k==='brevet')brBscSend(brGet(x.src.id));else dvSendRoute(x.src.id)}});
$('#dvw').addEventListener('change',e=>{const c=e.target.closest('[data-dvcfg]');if(c){DV.cfg[c.dataset.dvcfg]=c.checked;dvSave();dvRelArm()}});
$('#dvM').addEventListener('change',e=>{if(e.target.name==='dvfmt'){DV.cfg.fmt=e.target.value;dvSave();dvRender()}});
$('#dvM').addEventListener('click',e=>{if(e.target.id==='dvM'||e.target.closest('[data-dvx]')){$('#dvM').hidden=true;return}const b=e.target.closest('[data-dvp]');if(!b)return;$('#dvM').hidden=true;
  const id=b.dataset.dvp;$('#dvw').hidden=true;toast('Abriendo la ruta y enviándola al BSC200…');(dvPickVia==='usb'?dvUsbSendRoute(id):dvSendRoute(id)).then(()=>{$('#dvw').hidden=false;dvRender()})});
$('#dvBack').onclick=()=>{$('#dvw').hidden=true};
$('#bDev').onclick=dvOpenSheet;
$('#bBsc').onclick=async()=>{if(track.length<2)return toast('No hay ruta para enviar');$('#mShare').hidden=true;dvOpenSheet();if(!await dvEnsure())return toast(dvS.msg||'Conecta el BSC200');
  await dvSendEditor(editId?{k:'route',id:editId}:null)};
dvRender();dvUsbInit();
