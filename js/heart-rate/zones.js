/* BiciCleteam · zonas cardíacas (módulo 2), fuente única
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ================= entrenamiento: zonas, carga e intervalos ================= */
const PK='salidas-bici-perfil';let prof={hrMax:190,hrRest:60,ftp:0,age:0,kg:0};
/* FC máxima estimada por edad (Tanaka: 208 − 0,7 × edad) si no la ingresaste */
const hrMaxEst=()=>prof.age?Math.round(208-.7*prof.age):0;
try{Object.assign(prof,JSON.parse(localStorage.getItem(PK)||'{}'))}catch(e){}prof.ftp=0;
const ZC=['#9aa3ab','#1a73e8','#2f9e5b','#e0a100','#d7263d','#8e44ad'];
const ZN=['Z1 recuperación','Z2 resistencia','Z3 tempo','Z4 umbral','Z5 máximo','Z6 anaeróbico'];
const EFF=['muy suave','suave, puedes conversar','moderado','fuerte','muy fuerte','a tope'];
/* ===== Zonas cardíacas (módulo 2): fuente única para toda la app — docs/ZONAS.md =====
   Configuración: FC máx., FC en reposo y edad viven en el perfil (`prof`, salidas-bici-perfil); método, umbral,
   zonas personalizadas y alertas en `salidas-bici-zonas`. Ningún otro módulo calcula zonas por su cuenta. */
const HZK='salidas-bici-zonas',HZ_P=[.6,.7,.8,.9];
let hzCfg={method:'max',lthr:0,custom:null,al:{max:0,hiZ:5,hiMin:5,lost:true,sound:false}};
try{const v=JSON.parse(localStorage.getItem(HZK)||'null');if(v)hzCfg={...hzCfg,...v,al:{...hzCfg.al,...(v.al||{})}}}catch(e){}
const hzSave=()=>{try{localStorage.setItem(HZK,JSON.stringify(hzCfg))}catch(e){}};
const HZ_N=['Recuperación','Resistencia aeróbica','Tempo','Umbral','Intensidad máxima'];
const HZ_D=['Recuperar entre días duros y calentar; muy suave, conversación fácil.','La base de la resistencia: salidas largas a ritmo cómodo; puedes conversar.','Ritmo sostenido moderado; conversación en frases cortas.','Cerca del umbral de lactato: esfuerzos de 10 a 60 minutos, muy exigente.','Esfuerzos cortos al máximo: series de pocos minutos, subidas explosivas.'];
/* pulso válido: entre 30 y 230 ppm; una lectura nula o fuera de rango es «sin dato», nunca 0 */
const hrValid=h=>typeof h==='number'&&isFinite(h)&&h>=30&&h<=230;
const hrMaxSrc=()=>!prof.hrMax?'':prof.hrSet===true?'medida':prof.hrSet===false&&prof.age?'estimada':'defecto';
/* límites inferiores de Z2…Z5 en ppm según el método; null si faltan datos o no son coherentes */
function hzBounds(){const M=prof.hrMax,R=prof.hrRest;if(!M)return {b:null,why:'Falta la FC máxima'};
  if(hzCfg.method==='karvonen'){if(!R)return {b:null,why:'Karvonen necesita tu FC en reposo'};if(R>=M-30)return {b:null,why:'La FC en reposo debe ser bastante menor que la máxima'};return {b:HZ_P.map(p=>Math.round(R+p*(M-R)))}}
  if(hzCfg.method==='custom'){const c=hzCfg.custom;if(!Array.isArray(c)||c.length!==4||c.some(v=>!(v>0)))return {b:null,why:'Completa los cuatro límites'};for(let i=1;i<4;i++)if(c[i]<=c[i-1])return {b:null,why:'Cada límite debe ser mayor que el anterior'};if(c[3]>=M)return {b:null,why:'El inicio de Z5 debe ser menor que la FC máxima'};return {b:c.map(Math.round)}}
  return {b:HZ_P.map(p=>Math.round(M*p))}}
/* las 5 zonas con nombre, rango en ppm, % y color */
function hrZones(){const {b}=hzBounds();if(!b)return null;const M=prof.hrMax,R=prof.hrRest||0,kv=hzCfg.method==='karvonen';
  const pc=v=>kv?Math.round((v-R)/(M-R)*100):Math.round(v/M*100);
  return HZ_N.map((n,i)=>{const lo=i?b[i-1]:null,hi=i<4?b[i]-1:M;return {i,n,lo,hi,pLo:lo!=null?pc(lo):null,pHi:i<4?pc(b[i]):100,c:ZC[i],d:HZ_D[i]}})}
/* zona de una lectura (0…4) o null si no hay lectura válida o configuración */
const hrZone=hr=>{if(!hrValid(hr))return null;const {b}=hzBounds();if(!b)return null;let z=0;for(let i=0;i<4;i++)if(hr>=b[i])z=i+1;return z};
/* tiempo en cada zona de una serie de puntos [lat,lng,ele,t,hr,…]: tramos de hasta 15 s; los que no tienen pulso válido
   van a «sin datos» (no cuentan en la distribución); las pausas largas no cuentan */
function hrTimes(P){const z=[0,0,0,0,0];let none=0,s=0,n=0,mx=0;if(!P||P.length<2)return {z,none:0,tot:0,avg:null,max:null,any:false};
  for(let i=1;i<P.length;i++){const dt=(P[i][3]||0)-(P[i-1][3]||0);if(dt<=0||dt>15)continue;const h=P[i][4],k=hrZone(h);
    if(hrValid(h)){s+=h*dt;n+=dt;if(h>mx)mx=h;if(k!=null)z[k]+=dt;else none+=dt}else none+=dt}
  const tot=z.reduce((a,b)=>a+b,0);return {z,none,tot,avg:n?Math.round(s/n):null,max:mx||null,any:n>0}}
/* suma de varias salidas hechas (para Rendimiento, comparador, carga…) */
function hrAgg(rides){const o={z:[0,0,0,0,0],none:0,tot:0,s:0,n:0,max:0,with:0,without:0};
  rides.forEach(r=>{const P=r.act&&r.act.pts;const t=hrTimes(P);if(!t.any){o.without++;return}o.with++;t.z.forEach((v,i)=>o.z[i]+=v);o.none+=t.none;o.tot+=t.tot;o.s+=(t.avg||0)*(t.tot+t.none);o.n+=t.tot+t.none;if(t.max>o.max)o.max=t.max});
  o.avg=o.n?Math.round(o.s/o.n):null;return o}
const pwZone=()=>null;
function renderProfile(){
  $('#pfMax').value=prof.hrSet===false?'':prof.hrMax||'';$('#pfRest').value=prof.hrRest||'';$('#pfAge').value=prof.age||'';$('#pfKg').value=prof.kg||'';$('#pfMax').placeholder=hrMaxEst()?hrMaxEst()+' (estimada)':'190';
  const m=prof.hrMax,f=prof.ftp,hb=[0,.6,.7,.8,.9,1],pb=[0,.56,.76,.91,1.06,1.21];
  $('#pfZones').innerHTML=hzTable(true)+`<button id="hzOpenP" style="width:100%;margin-top:8px">${ic('timer')} Zonas cardíacas: métodos, alertas y análisis</button>`;
}
['#pfMax','#pfRest','#pfAge','#pfKg'].forEach(id=>$(id).addEventListener('change',()=>{const own=+$('#pfMax').value||0,age=+$('#pfAge').value||0;prof={age,kg:+$('#pfKg').value||0,hrSet:!!own,hrMax:own||(age?Math.round(208-.7*age):0),hrRest:+$('#pfRest').value||0,ftp:0};try{localStorage.setItem(PK,JSON.stringify(prof))}catch(e){}renderProfile();if(showForm)renderPerf()}));
function zoneLive(){
  const hz=hrZone(sv('hr')),pz=pwZone(pw3()??sv('pw'));
  const set=(id,z)=>{const el=$(id);if(!el)return;el.textContent=z==null?'':'Z'+(z+1);el.style.background=z==null?'':ZC[z];el.style.color=z!=null&&[0,2,3].includes(z)?'#0b0d10':'#fff';el.hidden=z==null};
  set('#nHrZ',hz);
}
function zoneTimes(P){const t=hrTimes(P);return {zh:t.tot?t.z:null,zp:null,none:t.none}}
function zoneBars(arr,title,none){const T=arr.reduce((a,b)=>a+b,0)||1,Z=hrZones();
  return `<h3>${title}</h3><div class="bar" style="height:14px">${arr.map((v,i)=>v?`<i style="width:${v/T*100}%;background:${ZC[i]}"></i>`:'').join('')}</div><ul class="leg">${arr.map((v,i)=>`<li><span style="background:${ZC[i]}"></span><div class="lgn">Z${i+1} ${HZ_N[i].toLowerCase()}</div><small>${Z?(Z[i].lo!=null?Z[i].lo+'–'+Z[i].hi:'<'+(Z[i].hi+1)):''}</small><b>${fmtDur(v)}</b><em>${Math.round(v/T*100)} %</em></li>`).join('')}${none>=60?`<li class="hznone"><span style="background:repeating-linear-gradient(45deg,#8886 0 3px,transparent 3px 6px)"></span><div class="lgn">Sin datos de pulso</div><small></small><b>${fmtDur(none)}</b><em>–</em></li>`:''}</ul>`}

/* ---- pantalla «Zonas cardíacas» ---- */
function hzTable(compact){const Z=hrZones(),{why}=hzBounds();if(!Z)return `<p class="note hzwarn">${esc(why)}.${/FC (máxima|en reposo)/.test(why)?` Ingresa tu FC máxima${hzCfg.method==='karvonen'?' y en reposo':''} para ver tus zonas.`:' Corrige los límites de las zonas personalizadas.'}</p>`;
  const kv=hzCfg.method==='karvonen';return `<table class="tb hzt"><thead><tr><th>Zona</th><th>Pulso (ppm)</th><th>${kv?'% reserva':'% FC máx.'}</th></tr></thead><tbody>${Z.map(z=>`<tr><td><span class="zdot" style="background:${z.c}"></span>Z${z.i+1} ${z.n}${compact?'':`<small>${z.d}</small>`}</td><td>${z.lo==null?'< '+(z.hi+1):z.lo+'–'+z.hi}</td><td>${z.pLo==null?'< '+z.pHi:z.pLo+'–'+z.pHi} %</td></tr>`).join('')}</tbody></table>`}
let hzF={p:'30',a:'',b:'',rid:''},hzSel=new Set();
function hzOpen(){$('#hzw').hidden=false;$('#hzw').scrollTop=0;hzRender()}
function hzRender(){const src=hrMaxSrc(),m=hzCfg.method,c=hzCfg.custom||hzBounds().b||[0,0,0,0];
  const opt=(v,n)=>`<option value="${v}"${String(hzCfg.al.hiZ)===String(v)?' selected':''}>${n}</option>`;
  $('#hzB').innerHTML=`<p class="note hzdis">ⓘ Las zonas son una guía orientativa para entrenar, no un instrumento de diagnóstico médico. Ante síntomas, consulta a un profesional de la salud.</p>
  <div class="card"><h3>Tus datos</h3>
    <div class="row"><div><label for="hzMax">FC máxima (ppm)</label><input id="hzMax" type="number" inputmode="numeric" min="120" max="230" value="${prof.hrSet===true?prof.hrMax||'':''}" placeholder="${prof.hrMax?prof.hrMax+(hrMaxSrc()==='estimada'?' estimada':' por defecto'):'medida'}"></div><div><label for="hzRest">FC en reposo (ppm)</label><input id="hzRest" type="number" inputmode="numeric" min="30" max="100" value="${prof.hrRest||''}"></div><div><label for="hzLt">FC umbral (opcional)</label><input id="hzLt" type="number" inputmode="numeric" min="100" max="220" value="${hzCfg.lthr||''}"></div></div>
    <p class="note">${src==='medida'?'FC máxima <b>medida</b> (ingresada por ti).':src==='defecto'?`FC máxima <b>por defecto</b> (${prof.hrMax} ppm, no es tuya): ingresa la tuya para que las zonas sirvan.`:src==='estimada'?`FC máxima <b>estimada por la edad</b> (${prof.hrMax} ppm, fórmula de Tanaka). La edad no la determina con precisión: si conoces la tuya (por ejemplo, de una prueba o tu mayor valor en una subida a tope), ingrésala.`:'Sin FC máxima: ingrésala (o tu edad en el perfil para una estimación).'}${hzCfg.lthr&&prof.hrMax?` Tu umbral (${hzCfg.lthr} ppm) está en Z${(hrZone(hzCfg.lthr)??-1)+1}.`:''}</p>
    <h4 class="sub">Método de cálculo</h4>
    <label class="hzm"><input type="radio" name="hzM" value="max"${m==='max'?' checked':''}><span><b>% de FC máxima</b><small>Z2 desde 60 %, Z3 70 %, Z4 80 %, Z5 90 % de tu FC máxima. Simple; solo necesita la máxima.</small></span></label>
    <label class="hzm"><input type="radio" name="hzM" value="karvonen"${m==='karvonen'?' checked':''}><span><b>Karvonen (reserva cardíaca)</b><small>FC = reposo + % × (máxima − reposo), con 60/70/80/90 %. Considera tu forma física porque usa también el pulso en reposo.</small></span></label>
    <label class="hzm"><input type="radio" name="hzM" value="custom"${m==='custom'?' checked':''}><span><b>Personalizadas</b><small>Tú defines dónde empieza cada zona (por ejemplo, las de una prueba de laboratorio o de tu entrenador).</small></span></label>
    ${m==='custom'?`<div class="row hzcu">${[2,3,4,5].map((z,i)=>`<div><label>Z${z} desde</label><input type="number" inputmode="numeric" data-hzc="${i}" value="${c[i]||''}"></div>`).join('')}</div>`:''}
  </div>
  <div class="card"><h3>Tus zonas</h3>${hzTable(false)}</div>
  <div class="card"><h3>Avisos en ruta</h3>
    <div class="row"><div><label for="hzAm">Avisar sobre (ppm)</label><input id="hzAm" type="number" inputmode="numeric" min="0" max="230" value="${hzCfg.al.max||''}" placeholder="Sin aviso"></div><div><label for="hzAz">Intensidad alta desde</label><select id="hzAz" class="sel" style="width:100%">${opt(0,'Sin aviso')}${opt(4,'Z4 umbral')}${opt(5,'Z5 máximo')}</select></div><div><label for="hzAt">durante (min)</label><input id="hzAt" type="number" inputmode="numeric" min="1" max="60" value="${hzCfg.al.hiMin}"></div></div>
    <label class="lsw"><span>Avisar si se pierde la lectura del pulsómetro<small>Tras 20 s sin datos de un pulsómetro conectado</small></span><input type="checkbox" id="hzAl"${hzCfg.al.lost?' checked':''}></label>
    <label class="lsw"><span>Con sonido y vibración<small>Si no, el aviso es solo visual</small></span><input type="checkbox" id="hzAs"${hzCfg.al.sound?' checked':''}></label>
    <p class="note">Cada aviso se repite como máximo cada 2 minutos (intensidad alta: cada 10) para no distraerte.</p></div>
  <div class="card"><h3>Análisis</h3><div class="pchips hzfl">${[['act','Una salida'],['week','Semana'],['month','Mes'],['30','30 días'],['90','90 días'],['custom','Rango']].map(([k,n])=>`<button data-hzp="${k}" aria-pressed="${hzF.p===k}">${n}</button>`).join('')}</div>
    ${hzF.p==='act'?`<select id="hzRid" class="sel" style="width:100%;margin-top:8px">${hzRides().map(r=>`<option value="${esc(r.id)}"${r.id===hzF.rid?' selected':''}>${esc(r.name)} · ${(r.date||'').split('-').reverse().join('/')}</option>`).join('')||'<option>Sin salidas con pulso</option>'}</select>`:''}
    ${hzF.p==='custom'?`<div class="row"><div><label for="hzA">Desde</label><input type="date" id="hzA" value="${hzF.a}"></div><div><label for="hzBb">Hasta</label><input type="date" id="hzBb" value="${hzF.b}"></div></div>`:''}
    <div id="hzAn"></div></div>
  <div class="card"><h3>Comparar intensidad entre salidas</h3><p class="note" style="margin-top:0">Marca hasta 6 salidas con pulso.</p><ul class="hzcl">${hzRides().slice(0,30).map(r=>`<li><label><input type="checkbox" data-hzs="${esc(r.id)}"${hzSel.has(r.id)?' checked':''}><span>${esc(r.name)} <small>${(r.date||'').split('-').reverse().join('/')}</small></span></label></li>`).join('')||'<li class="note">Aún no hay salidas con pulso.</li>'}</ul><div id="hzCmp"></div></div>`;
  hzAnalyze();hzCompare()}
const hzRides=()=>load().filter(r=>r.done&&r.act&&r.act.pts&&r.act.pts.some(p=>hrValid(p[4]))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
function hzRange(){const T=parseYmd(ymd(new Date())),n=hzF.p;if(n==='week'){const a=addD(T,-((T.getDay()+6)%7));return [ymd(a),ymd(addD(a,7))]}if(n==='month')return [ymd(new Date(T.getFullYear(),T.getMonth(),1)),ymd(new Date(T.getFullYear(),T.getMonth()+1,1))];
  if(n==='custom'&&hzF.a&&hzF.b)return [hzF.a,ymd(addD(parseYmd(hzF.b),1))];const d=n==='90'?90:30;return [ymd(addD(T,-d+1)),ymd(addD(T,1))]}
function hzBarHtml(z,none){const T=z.reduce((a,b)=>a+b,0);if(!T)return '<p class="note">Sin tiempo con pulso en este período.</p>';
  return `<div class="hzbar">${z.map((v,i)=>v?`<i style="width:${v/T*100}%;background:${ZC[i]}" title="Z${i+1}"></i>`:'').join('')}</div><ul class="hzl">${z.map((v,i)=>`<li><span class="zdot" style="background:${ZC[i]}"></span><span>Z${i+1} ${HZ_N[i]}</span><i style="--w:${v/T*100}%;--c:${ZC[i]}"></i><b>${fmtDur(v)}</b><em>${Math.round(v/T*100)} %</em></li>`).join('')}</ul>${none>=60?`<p class="note">Además, ${fmtDur(none)} sin datos de pulso (no cuentan en la distribución).</p>`:''}`}
function hzAnalyze(){const box=$('#hzAn');if(!box)return;if(!hrZones()){box.innerHTML='<p class="note">Configura tus zonas para ver el análisis.</p>';return}
  let R;if(hzF.p==='act'){const id=hzF.rid||(hzRides()[0]||{}).id;R=load().filter(r=>r.id===id)}else{const [a,b]=hzRange();R=load().filter(r=>r.done&&r.date>=a&&r.date<b)}
  const A=hrAgg(R);let ev='';
  /* evolución: % del tiempo en cada zona, semana a semana (12 semanas o las del período) */
  if(hzF.p!=='act'){const T=parseYmd(ymd(new Date())),w0=addD(T,-((T.getDay()+6)%7)),W=[...Array(12)].map((_,i)=>addD(w0,-7*(11-i)));
    const rows=W.map(w=>{const a=ymd(w),b=ymd(addD(w,7)),g=hrAgg(load().filter(r=>r.done&&r.date>=a&&r.date<b));return {l:w.getDate()+'/'+(w.getMonth()+1),z:g.z,t:g.z.reduce((x,y)=>x+y,0)}});
    ev=`<h4 class="sub">Evolución semanal (% del tiempo con pulso)</h4><div class="hzev">${rows.map(r=>`<div title="${r.l}: ${fmtDur(r.t)}"><span>${r.t?r.z.map((v,i)=>v?`<i style="height:${v/r.t*100}%;background:${ZC[i]}"></i>`:'').join(''):''}</span><small>${r.l}</small></div>`).join('')}</div>`}
  box.innerHTML=`<div class="kpis hzk"><div><small>Pulso promedio</small><b>${A.avg?A.avg+' ppm':'–'}</b></div><div><small>Pulso máximo</small><b>${A.max?A.max+' ppm':'–'}</b></div><div><small>Salidas con pulso</small><b>${A.with}${A.without?` <small>de ${A.with+A.without}</small>`:''}</b></div></div>${hzBarHtml(A.z,A.none)}${ev}`}
function hzCompare(){const box=$('#hzCmp');if(!box)return;const R=[...hzSel].map(id=>load().find(r=>r.id===id)).filter(Boolean);if(R.length<1){box.innerHTML='';return}
  box.innerHTML=R.map(r=>{const t=hrTimes(r.act.pts),T=t.tot||1;return `<div class="hzc"><div class="hzch"><b>${esc(r.name)}</b><small>${(r.date||'').split('-').reverse().join('/')} · ${t.avg?t.avg+' ppm prom. · '+t.max+' máx.':'sin pulso'}</small></div><div class="hzbar">${t.z.map((v,i)=>v?`<i style="width:${v/T*100}%;background:${ZC[i]}" title="Z${i+1} ${Math.round(v/T*100)} %"></i>`:'').join('')}</div><small class="hzpc">${t.z.map((v,i)=>`Z${i+1} ${Math.round(v/T*100)} %`).join(' · ')}</small></div>`}).join('')}
$('#pkBack').onclick=()=>{$('#pkw').hidden=true};$('#pkw').addEventListener('click',e=>{const b=e.target.closest('[data-tl]');if(b){/* la ficha de la salida queda debajo de esta hoja: hay que cerrarla */$('#pkw').hidden=true;viewRide(b.dataset.tl)}});
$('#hzwBack').onclick=()=>{$('#hzw').hidden=true;renderProfile()};
$('#hzw').addEventListener('click',e=>{const b=e.target.closest('[data-hzp]');if(b){hzF.p=b.dataset.hzp;hzRender()}});
$('#hzw').addEventListener('change',e=>{const t=e.target,v=+t.value||0;
  if(t.id==='hzMax'||t.id==='hzRest'){const own=+$('#hzMax').value||0;prof={...prof,hrSet:!!own,hrMax:own||(prof.age?Math.round(208-.7*prof.age):0),hrRest:+$('#hzRest').value||0};try{localStorage.setItem(PK,JSON.stringify(prof))}catch(_){}hzRender();renderProfile();return}
  if(t.id==='hzLt')hzCfg.lthr=v;else if(t.name==='hzM'){hzCfg.method=t.value;if(t.value==='custom'&&!hzCfg.custom){const b=HZ_P.map(p=>Math.round((prof.hrMax||190)*p));hzCfg.custom=b}}
  else if(t.dataset.hzc!=null){hzCfg.custom=hzCfg.custom||[0,0,0,0];hzCfg.custom[+t.dataset.hzc]=v}
  else if(t.id==='hzAm')hzCfg.al.max=v;else if(t.id==='hzAz')hzCfg.al.hiZ=v;else if(t.id==='hzAt')hzCfg.al.hiMin=Math.max(1,v||5);else if(t.id==='hzAl')hzCfg.al.lost=t.checked;else if(t.id==='hzAs')hzCfg.al.sound=t.checked;
  else if(t.id==='hzRid'){hzF.rid=t.value;hzAnalyze();return}else if(t.id==='hzA'||t.id==='hzBb'){hzF.a=$('#hzA').value;hzF.b=$('#hzBb').value;hzAnalyze();return}
  else if(t.dataset.hzs){if(t.checked){if(hzSel.size>=6){t.checked=false;return toast('Hasta 6 salidas')}hzSel.add(t.dataset.hzs)}else hzSel.delete(t.dataset.hzs);hzCompare();return}else return;
  hzSave();if(t.dataset.hzc!=null||t.name==='hzM')hzRender();else if(t.id==='hzLt')hzRender();renderProfile()});
document.addEventListener('click',e=>{if(e.target.closest('#hzOpenP,#pHz'))hzOpen()});
/* ---- avisos en ruta (los usa la navegación y el ciclocomputador); visuales, con sonido opcional y frecuencia limitada ---- */
let hzSt={hiT:0,lostT:0,at:{},on:false};
function hzLive(){if(!nav)return;const h=sv('hr'),z=hrZone(h),now=Date.now(),A=hzCfg.al;let on=false;
  const fire=(k,txt,gap)=>{if(hzSt.at[k]&&now-hzSt.at[k]<gap)return;hzSt.at[k]=now;toast(txt);const n=$('#navTop');if(n){n.classList.remove('flash');void n.offsetWidth;n.classList.add('flash')}if(A.sound){cue('off')}};
  if(A.max>0&&hrValid(h)&&h>A.max){on=true;fire('max',`Pulso ${h} ppm: sobre tu límite de ${A.max}`,12e4)}
  if(A.hiZ>0&&z!=null&&z+1>=A.hiZ){if(!hzSt.hiT)hzSt.hiT=now;if(now-hzSt.hiT>=A.hiMin*6e4){on=true;fire('hi',`Llevas ${Math.round((now-hzSt.hiT)/6e4)} min en Z${z+1}: considera bajar la intensidad`,6e5)}}else hzSt.hiT=0;
  if(A.lost&&sens.dev&&sens.dev.hr){if(h==null){if(!hzSt.lostT)hzSt.lostT=now;/* con la conexión cortada avisa una vez; ya se está reconectando */if(now-hzSt.lostT>=2e4&&!(sens.dev.hr.off&&hzSt.at.lost>hzSt.lostT))fire('lost','Se perdió la lectura del pulsómetro',12e4)}else hzSt.lostT=0}
  hzSt.on=on}

