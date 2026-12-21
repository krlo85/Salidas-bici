/* BiciCleteam · ciclocomputador (módulo 10): solo lee la grabación de navigation/nav
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ===== Modo ciclocomputador (módulo 10) =====
   Una pantalla de datos grande y oscura encima de la navegación. No graba nada por su cuenta:
   lee nav.rec (el mismo registro de la navegación), nav.vb (últimas velocidades del GPS) y los sensores (sv).
   Se refresca una vez por segundo solo mientras está abierta. Preferencias en localStorage «salidas-bici-ciclocomputador». */
const CCK='salidas-bici-ciclocomputador';
/* «En vivo»: el orden de la referencia «Ciclismo en vivo» (velocidad, potencia, pulso, cadencia, desnivel); predeterminado */
const CC_PROF={vivo:{n:'En vivo',f:['v:xl','pw','hr','cad','up']},
  basico:{n:'Básico',f:['v:xl','done','tt','t','avg','clock']},
  entreno:{n:'Entrenamiento',f:['v:xl','hr','hrz','cad','pw','pw3','avg','t']},
  montana:{n:'Montaña',f:['g:xl','v','alt','up','dn','done','tt','vmax']},
  brevet:{n:'Brevet',f:['v:xl','brDif','brEta','brCtl','brEat','hr']},
  completo:{n:'Completo',f:['v:xl','avg','done','tt','up','g','hr','cad','pw','vmax','alt','t','stop','dn','hrz','hra','hrm','cada','cadm','pwa','pwm','clock','bat']},
  custom:{n:'Personalizado',f:null}};
let ccCfg={prof:'vivo',custom:['v:xl','avg','done','tt','up','g','hr','cad','pw','vmax','alt','t'],cols:0,size:'n',auto:false,aV:0,aZ:0};
try{Object.assign(ccCfg,JSON.parse(localStorage.getItem(CCK)||'{}'))}catch(e){}
ccCfg.custom=(ccCfg.custom||[]).filter(x=>FIELDS[x.split(':')[0]]);if(!CC_PROF[ccCfg.prof])ccCfg.prof='vivo';
const ccSave=()=>{try{localStorage.setItem(CCK,JSON.stringify(ccCfg))}catch(e){}ccSum()};
const ccList=()=>(ccCfg.prof==='custom'?ccCfg.custom:CC_PROF[ccCfg.prof].f).map(x=>{const[k,z]=x.split(':');return {k,xl:z==='xl'}}).filter(x=>FIELDS[x.k]);
let ccT=null,ccAl={};
/* nombres como en la referencia, solo en el ciclocomputador */
const CCN={hr:'Frec. cardíaca',up:'Desnivel'};
function ccOpen(){if(!nav)return;{const b=$('#nCcB'),r=b&&b.getBoundingClientRect();if(r&&r.height)$('#ccMapR').style.top=Math.round(r.top)+'px'}$('#cc').hidden=false;document.body.classList.add('ccon');$('#nMoreBox').hidden=true;ccBuild();ccTick();clearInterval(ccT);ccT=setInterval(ccTick,1000);wake()}
function ccClose(){$('#cc').hidden=true;document.body.classList.remove('ccon');ccLock(false);clearInterval(ccT);ccT=null;$('#mCcEnd').hidden=true;if(nav)setTimeout(()=>map.invalidateSize(),60)}
function ccBuild(){const L=ccList(),g=$('#ccG');$('#cc').classList.toggle('sun',ccCfg.sun==='s');g.className='ccg'+(ccCfg.cols?' c'+ccCfg.cols:'')+(ccCfg.size==='g'?' big':'');
  g.innerHTML=L.map(x=>`<div class="cct${x.xl?' xl':''}" data-k="${x.k}"><small>${CCN[x.k]||FIELDS[x.k].n}</small><span class="num"></span></div>`).join('');$('#ccProf').textContent=CC_PROF[ccCfg.prof].n+' ▾'}
function ccTick(){if(!nav||$('#cc').hidden)return;const r=nav.rec,now=Date.now();
  $('#ccG').querySelectorAll('.cct').forEach(t=>{const F=FIELDS[t.dataset.k];let v='–';try{v=F.f()}catch(e){}const n=t.querySelector('.num');if(n.innerHTML!==v)n.innerHTML=v;const c=F.c?F.c():'';n.style.color=c||''});
  const st=r.hold?['❚❚ EN PAUSA','p']:r.paused&&r.pts.length?['● DETENIDO','s']:['● CICLISMO EN VIVO','r'];const re=$('#ccRec');re.textContent=st[0];re.className='ccrec '+st[1];
  const pb=$('#ccPause');pb.classList.toggle('on',!!r.hold);pb.querySelector('span').textContent=r.hold?'Reanudar':'Pausa';pb.setAttribute('aria-label',r.hold?'Reanudar la grabación':'Pausar la grabación');
  /* señal GPS: sin posición hace más de 15 s → aviso (sin alarma sonora) */
  const age=nav.fixT?(now-nav.fixT)/1000:null,gp=$('#ccGps'),msg=$('#ccMsg');
  if(age==null){gp.textContent='GPS …';gp.className='ccgps w';msg.hidden=false;msg.textContent='Buscando señal GPS…'}
  else if(age>15){gp.textContent='Sin GPS';gp.className='ccgps x';msg.hidden=false;msg.textContent=`Sin señal GPS hace ${Math.round(age)} s: la distancia se retoma cuando vuelva`}
  else{gp.textContent='GPS';gp.className='ccgps';msg.hidden=true}
  ccSubs();ccProUpd();if(typeof brCcTick==='function')brCcTick();
  {const sn=['hr','cad','pw'].filter(k=>sens.dev&&sens.dev[k]).map(k=>({hr:'FC',cad:'Cad.',pw:'Pot.'})[k]);if(!gp.classList.contains('x')&&!gp.classList.contains('w')&&sn.length)gp.textContent='GPS • '+sn.join(' • ')}
  $('#ccBat').textContent=batLv!=null?'🔋 '+batLv+' %':'';const d=new Date();$('#ccClk').textContent=pad(d.getHours())+':'+pad(d.getMinutes());
  /* alertas visuales (vibración corta, como máximo una por minuto cada una) */
  const al=(k,on,txt)=>{const t=$('#ccG').querySelector(`.cct[data-k="${k}"]`);if(t)t.classList.toggle('alrt',on);if(on&&(!ccAl[k]||now-ccAl[k]>60000)){ccAl[k]=now;vib([120,80,120]);toast(txt)}};
  const v=spdNow();if(ccCfg.aV>0)al('v',v!=null&&uSpd(v)>ccCfg.aV,`Velocidad sobre ${ccCfg.aV} ${uSU()}`);
  {const T=$('#ccG');['hr','hrz'].forEach(k=>{const t=T.querySelector(`.cct[data-k="${k}"]`);if(t)t.classList.toggle('alrt',!!hzSt.on)})}}
/* referencia «Ciclismo en vivo» (2026-12-20): línea inferior de cada dato (media/máx., zona con barra, promedio) y perfil de
   altura con la posición actual. Solo lee los mismos datos de la grabación y los sensores; no calcula nada nuevo. */
function ccSubs(){const G=$('#ccG'),F=k=>{try{return FIELDS[k].f()}catch(e){return '–'}},put=(k,l,r,bar,col)=>{const t=G.querySelector(`.cct[data-k="${k}"]`);if(!t)return;
    let s=t.querySelector('.ccs');if(!s){s=document.createElement('div');s.className='ccs';t.append(s)}
    const h=(bar!=null?`<i class="ccbar"><i style="width:${Math.max(0,Math.min(100,bar))}%;background:${col||'var(--orange)'}"></i></i>`:'')+`<span>${l||''}</span><span>${r||''}</span>`;if(s.innerHTML!==h)s.innerHTML=h};
  const sm=x=>String(x).replace(/<small[^>]*>/g,' ').replace(/<\/small>/g,'');
  put('v','Media <b>'+sm(F('avg'))+'</b>','Máx <b>'+sm(F('vmax'))+'</b>');
  {const v=sv('hr'),z=v!=null?hrZone(v):null;put('hr',z!=null?`Z${z+1} • ${['RECUPERACIÓN','RESISTENCIA','TEMPO','UMBRAL','MÁXIMO'][z]}`:'',nav.rec.hrM?'Máx '+nav.rec.hrM+' ppm':'',v!=null&&prof.hrMax?v/prof.hrMax*100:null,z!=null?ZC[z]:null)}
  put('cad','',nav.rec.cdN?'Prom. '+Math.round(nav.rec.cdS/nav.rec.cdN)+' rpm':'');put('pw','',nav.rec.pwN?'Prom. '+Math.round(nav.rec.pwS/nav.rec.pwN)+' W':'');
  put('up',nav.g!=null?'Pendiente '+Math.round(nav.g)+' %':'','')}
function ccProUpd(){const el=$('#ccPro');let E=[],cur=null,D=0;
  if(!nav.free&&samples.length>1&&samples.every(p=>p.e!=null)){D=samples[samples.length-1].d;E=samples.map(p=>[p.d,p.e]);cur=[nav.d,eAtD(nav.d)]}
  else{const P=nav.rec.pts.filter(p=>p[2]!=null);if(P.length>1){let d=0;E=P.map((p,i)=>{if(i)d+=hav(P[i-1],p);return [d,p[2]]});D=d;cur=E[E.length-1]}}
  el.hidden=E.length<2;if(el.hidden)return;
  const dk=nav.free?nav.rec.dist:nav.d;$('#ccPD').innerHTML=`${uDst(dk).replace(/<[^>]+>/g,' ')} · ${clockDur(nav.rec.moving)}`;$('#ccPA').innerHTML=cur?`ALT. <b>${Math.round(cur[1])} m</b>`:'';
  const key=E.length+'|'+Math.round(dk/20);if(el._k===key)return;el._k=key;
  const s=$('#ccPS'),W=s.clientWidth||340,H=s.clientHeight||70,es=E.map(p=>p[1]),lo=Math.min(...es)-4,hi=Math.max(...es)+4,x=d=>d/(D||1)*W,y=e=>4+(H-8)*(1-(e-lo)/(hi-lo||1));
  const st=Math.max(1,Math.floor(E.length/300)),pts=E.filter((p,i)=>i%st===0||i===E.length-1),ln=pts.map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join('');
  let o=`<path d="${ln}L${W},${H}L0,${H}Z" fill="var(--mute)" opacity=".16"/><path d="${ln}" fill="none" stroke="var(--mute)" stroke-width="1.6"/>`;
  if(cur){const X=x(cur[0]).toFixed(1);o+=`<line x1="${X}" x2="${X}" y1="0" y2="${H}" stroke="var(--mute)" stroke-dasharray="3 3"/><circle cx="${X}" cy="${y(cur[1]).toFixed(1)}" r="5.5" fill="var(--orange)" stroke="#fff" stroke-width="2"/>`}
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=o}
function ccPause(){if(!nav)return;const r=nav.rec;r.hold=!r.hold;if(!r.hold){r.lastT=Date.now();r.paused=false}vib(60);say(r.hold?'Grabación en pausa':'Grabación reanudada');toast(r.hold?'Grabación en pausa':'Grabación reanudada');ccTick();if(nav)updNav()}
/* bloqueo táctil: una capa encima tapa los toques; se desbloquea manteniendo presionado */
function ccLock(on){$('#ccLockL').hidden=!on;$('#ccLock').setAttribute('aria-pressed',String(!!on))}
holdBtn($('#ccLockL'),()=>ccLock(false),'Mantén presionado para desbloquear',1500);
$('#ccLock').onclick=()=>ccLock(true);$('#ccMap').onclick=ccClose;$('#ccMapR').onclick=ccClose;$('#ccPause').onclick=ccPause;
$('#ccProf').onclick=()=>{const k=Object.keys(CC_PROF).filter(k=>(k!=='custom'||ccCfg.custom.length)&&(k!=='brevet'||ccCfg.prof==='brevet'||(typeof brLive==='function'&&brLive()))),i=k.indexOf(ccCfg.prof);ccCfg.prof=k[(i+1)%k.length];ccSave();ccBuild();ccTick();renderCcCfg()};
$('#ccEnd').onclick=()=>{if(!nav)return;const r=nav.rec;$('#ccEndTx').textContent=`${nf(r.dist/1000,2)} km · ${fmtDur(r.moving)} en movimiento. Después podrás guardar o descartar la salida.`;$('#mCcEnd').hidden=false};
$('#ccEndNo').onclick=()=>$('#mCcEnd').hidden=true;$('#ccEndOk').onclick=()=>{$('#mCcEnd').hidden=true;ccClose();stopNav()};
$('#nCcB').onclick=ccOpen;
$('#goCc').onclick=()=>{$('#mGo').hidden=true;startNav(true);setTimeout(ccOpen,150)};
/* ajustes del ciclocomputador */
function ccSum(){const e=$('#ssCc');if(e)e.textContent=`Perfil ${CC_PROF[ccCfg.prof].n.toLowerCase()} · ${units==='mi'?'millas':'kilómetros'}`}
function renderCcCfg(){const box=$('#ccCfg');if(!box)return;const opt=(o,v)=>o.map(([k,n])=>`<option value="${k}"${String(k)===String(v)?' selected':''}>${n}</option>`).join('');
  const cu=ccCfg.custom.map((x,i)=>{const[k,z]=x.split(':');return `<li><span>${FIELDS[k].n}</span><button data-cs="${i}" aria-pressed="${z==='xl'}" title="Tamaño">${z==='xl'?'Grande':'Normal'}</button><button data-cu="${i}" aria-label="Subir">↑</button><button data-cd="${i}" aria-label="Bajar">↓</button><button data-cx="${i}" aria-label="Quitar">✕</button></li>`}).join('');
  const add=Object.entries(FIELDS).filter(([k])=>!ccCfg.custom.some(x=>x.split(':')[0]===k)).map(([k,F])=>`<option value="${k}">${F.n}</option>`).join('');
  box.innerHTML=`<label for="ccP">Perfil de pantalla</label><select id="ccP" class="sel" style="width:100%">${opt(Object.entries(CC_PROF).map(([k,v])=>[k,v.n]),ccCfg.prof)}</select>
    <p class="note">Básico: velocidad, distancia y tiempo · Entrenamiento: velocidad, pulso, cadencia y potencia · Montaña: pendiente, altura, desnivel y velocidad · Completo: todo. En la pantalla, toca el nombre del perfil para cambiarlo.</p>
    <div class="cccu"${ccCfg.prof==='custom'?'':' hidden'}><h4 class="sub">Tus indicadores (en orden)</h4><ul class="ccul">${cu||'<li class="none">Agrega indicadores abajo.</li>'}</ul><div class="row"><select id="ccAdd" class="sel" style="flex:1 1 160px">${add}</select><button id="ccAddB" style="flex:0 0 auto">Agregar</button></div></div>
    <div class="row" style="margin-top:10px"><div><label for="ccC">Columnas</label><select id="ccC" class="sel" style="width:100%">${opt([[0,'Automático'],[2,'2'],[3,'3'],[4,'4']],ccCfg.cols)}</select></div><div><label for="ccS">Números</label><select id="ccS" class="sel" style="width:100%">${opt([['n','Normales'],['g','Más grandes']],ccCfg.size)}</select></div></div>
    <label for="ccSun" style="margin-top:10px">Contraste</label><select id="ccSun" class="sel" style="width:100%">${opt([['n','Oscuro (noche y sombra)'],['s','Sol directo (fondo blanco, números negros)']],ccCfg.sun||'n')}</select>
    <div class="row"><div><label for="ccU">Unidades</label><select id="ccU" class="sel" style="width:100%">${opt([['km','km, km/h, m'],['mi','millas, mph, pies']],units)}</select></div></div>
    <label class="lsw"><span>Abrir al empezar a navegar o grabar<small>Si no, se abre con el botón naranjo bajo la brújula</small></span><input type="checkbox" id="ccAuto"${ccCfg.auto?' checked':''}></label>
    <h4 class="sub">Alertas visuales</h4><div class="row"><div><label for="ccAV">Velocidad sobre (${uSU()})</label><input id="ccAV" type="number" min="0" max="120" inputmode="numeric" value="${ccCfg.aV||''}" placeholder="Sin alerta"></div></div>
    <p class="note">La alerta de velocidad marca el indicador en rojo y vibra como máximo una vez por minuto. Los avisos de pulso se configuran en Ajustes → Perfil del ciclista → Zonas cardíacas.</p>`;ccSum()}
$('#ccCfg').addEventListener('change',e=>{const id=e.target.id;
  if(id==='ccP'){ccCfg.prof=e.target.value}else if(id==='ccC'){ccCfg.cols=+e.target.value}else if(id==='ccS'){ccCfg.size=e.target.value}else if(id==='ccSun'){ccCfg.sun=e.target.value}else if(id==='ccAuto'){ccCfg.auto=e.target.checked}
  else if(id==='ccAV'){ccCfg.aV=Math.max(0,+e.target.value||0)}else if(id==='ccAZ'){ccCfg.aZ=+e.target.value}
  else if(id==='ccU'){units=e.target.value==='mi'?'mi':'km';try{localStorage.setItem(UNK,units)}catch(_){}}else return;
  ccSave();renderCcCfg();if(nav){ccBuild();ccTick();renderFields()}});
$('#ccCfg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const C=ccCfg.custom,i=+(b.dataset.cs??b.dataset.cu??b.dataset.cd??b.dataset.cx);
  if(b.id==='ccAddB'){const k=$('#ccAdd').value;if(k)C.push(k)}
  else if(b.dataset.cs!=null){const[k,z]=C[i].split(':');C[i]=z==='xl'?k:k+':xl'}
  else if(b.dataset.cu!=null&&i>0)[C[i-1],C[i]]=[C[i],C[i-1]];else if(b.dataset.cd!=null&&i<C.length-1)[C[i+1],C[i]]=[C[i],C[i+1]];else if(b.dataset.cx!=null)C.splice(i,1);else return;
  ccSave();renderCcCfg();if(nav){ccBuild();ccTick()}});
renderCcCfg();
