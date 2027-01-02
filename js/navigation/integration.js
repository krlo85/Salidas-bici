/* BiciCleteam · «Integración y copiloto» (docs/COPILOTO.md, etapa D/G): un solo lugar con el estado real de lo que usa el copiloto.
   Solo lee estados que ya existen (nav, sens, dvS/DV, energía, voz); no conecta ni cambia nada por su cuenta.
   Lo que el sistema no informa a la app (audífonos) se dice tal cual, sin suponer. */
const IC_GPS={ok:'Con señal',weak:'Señal débil',lost:'Sin señal',wait:'Buscando señal'};
/* en Android el permiso lo pide el servicio de GPS en segundo plano al navegar; el del navegador interno no es el de la app, así que no se muestra */
async function icGpsPerm(){try{if(CAP)return null;
  if(navigator.permissions){const r=await navigator.permissions.query({name:'geolocation'});return r.state}}catch(e){}return null}
const IC_PERM={granted:'permitida',denied:'denegada',prompt:'se pedirá al navegar','prompt-with-rationale':'se pedirá al navegar'};
async function icData(){const out=[],now=Date.now();
  /* GPS */
  {const perm=await icGpsPerm();let v,s;
    if(nav&&!nav.sim){const age=nav.fixT?(now-nav.fixT)/1000:null,st=!nav.fixT?'wait':age>20?'lost':age>8||(nav.acc!=null&&nav.acc>50)?'weak':'ok';
      v=IC_GPS[st];s=(nav.acc!=null?`precisión ±${Math.round(nav.acc)} m`:'')+(age!=null?`${nav.acc!=null?' · ':''}última posición hace ${Math.round(age)} s`:'')}
    else{v=nav&&nav.sim?'Simulación':'En reposo';s='se enciende al navegar o grabar'}
    out.push({k:'gps',n:'GPS del teléfono',v,s:s+(perm?` · ubicación ${IC_PERM[perm]||perm}`:''),bad:perm==='denied'})}
  /* voz */
  {const c=vzCfg(),m=Object.keys(c.mute||{}).filter(k=>c.mute[k]).map(k=>VZ_CAT[k]),tts=CAP?!!NP.TextToSpeech:'speechSynthesis' in window;
    out.push({k:'voz',n:'Voz del copiloto',v:!tts?'No disponible':nav&&!nav.voice?'Apagada en esta salida':'Lista',s:`volumen ${c.vol} %, giros a ${vzPre()} m`+(m.length?` · sin voz: ${m.join(', ').toLowerCase()}`:' · todas las categorías'),bad:!tts})}
  /* audífonos: Android no le informa a la app qué salida de audio está activa */
  out.push({k:'aud',n:'Audífonos',v:'El teléfono no lo informa',s:'la voz sale por donde el teléfono envíe el audio: audífonos Bluetooth si están conectados, si no el altavoz'});
  /* sensores */
  {const ks=Object.keys(sens.dev),on=ks.filter(sensOn),ok=CAP||!!navigator.bluetooth;
    out.push({k:'sens',n:'Sensores Bluetooth',v:!ok?'No disponible':on.length?on.length+(on.length>1?' conectados':' conectado'):ks.length?'Reconectando':'Ninguno conectado',
      s:ks.map(k=>BT[k].n+(sens.dev[k].off?' reconectando':sv(k)!=null?' transmitiendo':' sin datos recientes')).join(' · ')||'pulso, cadencia y potencia se conectan en «Sensores Bluetooth»'})}
  /* BSC200 */
  {const st=(DV_ST[dvS.st]||[dvS.st])[0],d=DV.dev,b=d&&d.bat!=null?` · batería ${d.bat} %`:'';
    out.push({k:'bsc',n:'Ciclocomputador BSC200',v:st+(dvS.name||d&&d.name?' · '+esc(dvS.name||d.name):''),s:(d?'último uso '+dvAgo(d.lastConn):'nunca conectado')+b+' · graba por su cuenta, no depende del teléfono',bad:dvS.st==='error'})}
  /* sincronización */
  out.push({k:'sync',n:'Sincronización de actividades',v:DV.lastSync?'Última '+dvAgo(DV.lastSync):'Sin sincronizar',s:DV.cfg.auto?'automática al conectar el BSC200':'manual («Sincronizar ahora»)'});
  /* energía */
  {const md=EN_MODES[enMode()]||EN_MODES.normal,a=enAuto();
    out.push({k:'en',n:'Energía',v:md.n+(batLv!=null?` · batería ${batLv} %`:''),s:a!=null?'autonomía medida '+enH(a):'la autonomía se mide al navegar'})}
  /* segundo plano (Android) */
  {const b=await bgState();if(b)out.push({k:'bg',n:'Pantalla apagada',v:b.restricted?'Restringida':b.optimized?'Batería optimizada':'Sin restricciones',s:bgTxt(b),bad:bgBad(b)})}
  /* último error */
  {const e=DV.lastErr;out.push({k:'err',n:'Último error',v:e?dvAgo(e.t):'Ninguno',s:e?esc(e.msg):'sin errores de conexión registrados',bad:!!e&&now-e.t<864e5})}
  return out}
async function icRender(){const el=$('#icStat');if(!el)return;const D=await icData();
  el.innerHTML=D.map(x=>`<div class="icrow${x.bad?' bad':''}" data-ic="${x.k}"><b>${x.n}</b><span>${x.v}</span><small>${x.s}</small></div>`).join('');
  const g=D.find(x=>x.k==='gps'),s=$('#ssIc');if(s)s.textContent=g.v+' · '+D.find(x=>x.k==='en').v}
/* texto de diagnóstico para enviar por WhatsApp o correo; sin ubicación ni datos personales */
async function icText(){const D=await icData(),strip=t=>String(t).replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  return ['BiciCleteam · diagnóstico del copiloto',`Versión ${BK_APPV.startsWith('__')?'pruebas':BK_APPV} · ${CAP?'Android':'web'} · ${new Date().toLocaleString('es-CL')}`,
    ...D.map(x=>`${x.n}: ${strip(x.v)} (${strip(x.s)})`),...(DV.log||[]).slice(0,10).map(l=>'· '+(l.t?new Date(l.t).toLocaleTimeString('es-CL')+' ':'')+strip(l.msg||l.m||''))].join('\n')}
$('#rowIc').addEventListener('toggle',e=>{if(e.currentTarget.open)icRender()});
$('#icRef').onclick=()=>{icRender();toast('Estado actualizado')};
$('#icDev').onclick=()=>dvOpenSheet();
$('#icCopy').onclick=async()=>{const t=await icText();try{await navigator.clipboard.writeText(t);toast('Diagnóstico copiado: pégalo en un mensaje')}catch(e){
  try{if(navigator.share){await navigator.share({title:'Diagnóstico BiciCleteam',text:t});return}}catch(e2){}toast('No se pudo copiar el diagnóstico')}};
icRender();
