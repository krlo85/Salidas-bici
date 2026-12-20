/* BiciCleteam · Entrenador, parte 2: planificador inteligente, seguimiento del plan y adaptación propuesta. Docs: docs/ENTRENADOR.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   Criterios (docs/ENTRENADOR.md §Planificador):
   · Volumen inicial = tus horas reales de las últimas 4 semanas (o una referencia por nivel, marcada como estimada).
   · Subidas de volumen ≤ 10 % por semana; descarga cada 4.ª semana; nunca más horas que tu disponibilidad.
   · Alta intensidad (Z4–Z5) solo con zonas cardíacas o FTP, nivel no inicial, sin fatiga ni síntomas; sin datos, «tempo» por sensaciones.
   · El plan se crea o cambia SOLO cuando el usuario lo pide: las adaptaciones son propuestas que él aplica o descarta. */
const CO_KINDS={week:['Plan semanal',1],month:['Plan mensual',4],w8:['Plan de 8 semanas',8],w12:['Plan de 12 semanas',12],date:['Hasta la fecha objetivo',0]};
const CO_BLK={ada:'Adaptación',des:'Desarrollo',con:'Construcción',cons:'Consolidación',dl:'Descarga',esp:'Preparación específica',rec:'Recuperación'};
const CO_BLK_D={ada:'Volver a crear el hábito y adaptar el cuerpo con volumen moderado y sin intensidad.',des:'Base aeróbica: más volumen suave y una sesión moderada.',
  con:'Más carga específica según tu objetivo, con progresión gradual.',cons:'Mantener lo ganado y afinar la calidad de las sesiones clave.',dl:'Semana más liviana para asimilar el trabajo: menos volumen, sin sesiones duras.',
  esp:'Sesiones parecidas a tu objetivo (duración, terreno, ritmo, alimentación).',rec:'Recuperar después del objetivo o de una molestia: solo salidas suaves y descanso.'};
/* tipos de sesión: nombre, zona (0…4), intensidad, objetivo */
const CO_ST={
  res:{n:'Resistencia aeróbica',z:1,int:'Baja',obj:'Construir la base aeróbica: el motor de todo lo demás.'},
  largo:{n:'Salida larga',z:1,int:'Baja–moderada',obj:'Resistencia de fondo: tolerar horas sobre la bici, comer y beber en marcha.'},
  rec:{n:'Recuperación activa',z:0,int:'Muy baja',obj:'Recuperar sin sumar fatiga: piernas sueltas.'},
  tempo:{n:'Tempo',z:2,int:'Moderada',obj:'Sostener un ritmo firme por más tiempo (velocidad de crucero).'},
  umbral:{n:'Umbral',z:3,int:'Alta',obj:'Subir el umbral: el ritmo que puedes mantener cerca de una hora.'},
  vo2:{n:'Intervalos VO2 máx.',z:4,int:'Muy alta',obj:'Potencia aeróbica máxima para cambios de ritmo y subidas cortas.'},
  subidas:{n:'Subidas',z:3,int:'Alta',obj:'Mejorar la capacidad de ascenso a ritmo sostenido.'},
  fuerza:{n:'Fuerza-resistencia',z:2,int:'Moderada',obj:'Resistencia muscular: pedalear con fuerza a cadencia baja.'},
  b2b:{n:'Fondo consecutivo',z:1,int:'Baja',obj:'Pedalear con las piernas cansadas del día anterior, como en un brevet.'},
  evento:{n:'Objetivo',z:1,int:'Según el evento',obj:'Tu día objetivo: ritmo controlado, comer y beber desde el inicio.'},
  descanso:{n:'Descanso',z:null,int:'—',obj:'Recuperación completa.'}};
const CO_HARD=['umbral','vo2','subidas'],CO_DOWN={vo2:'umbral',umbral:'tempo',subidas:'tempo',fuerza:'res',tempo:'res',largo:'res',b2b:'res',res:'rec'};
const r5=m=>Math.max(0,Math.round(m/5)*5);
/* lunes de la semana de una fecha */
const coMon=d=>addD(d,-((d.getDay()+6)%7));
/* fecha de inicio: esta semana si quedan ≥ 3 días (hoy incluido), si no el próximo lunes */
function coStart(){const T=parseYmd(ymd(new Date())),m=coMon(T),left=7-((T.getDay()+6)%7);return left>=3?m:addD(m,7)}
/* evalúa el tiempo disponible para un objetivo con fecha */
function coGoalEval(g,A){A=A||coAnalyze();if(!g||!g.type)return null;const T=parseYmd(ymd(new Date())),ev=[],km=CO_BREVET[g.type]||0;
  const wl=g.date?Math.floor((parseYmd(g.date)-T)/864e5/7):null;if(g.date&&wl<0)return {v:'pasada',t:'La fecha objetivo ya pasó: elige una fecha nueva.',ev,wl};
  let need=8,t;const ath=coAth(),v0=A.vMed||((SPORTS[ath.types[0]]||SPORTS.ruta).v*.8);
  if(km){const tgt=km<=200?km*.75:km<=300?km*.65:km<=400?km*.6:km<=600?km*.5:300,L=Math.max(A.long8,20);
    need=Math.max(4,Math.ceil(Math.log(Math.max(1,tgt/L))/Math.log(1.1))+Math.ceil(Math.log(Math.max(1,tgt/L))/Math.log(1.1)/3)+2);
    ev.push(`Salida más larga en 8 semanas: ${A.long8?kmT(A.long8):'ninguna'}; para ${km} km conviene llegar a ~${Math.round(tgt)} km en entrenamiento.`);
    const hNeed=tgt/v0;ev.push(`A tu ritmo habitual (${nf(v0,1)} km/h${A.vMed?'':', estimado'}) eso son ~${nf(hNeed,1)} h.`);
    if(ath.long&&ath.long<hNeed*.85)ev.push(`Tu día largo disponible (${hT(ath.long)}) no alcanza: el plan tope será ~${Math.round(ath.long*v0)} km. Considera un día largo de más horas.`)}
  else ev.push('Para un objetivo de rendimiento general se recomiendan al menos 8 semanas.');
  if(wl==null)return {v:'sinfecha',t:`Recomendado: unas ${need} semanas de preparación.`,ev,need,wl};
  ev.push(`Semanas disponibles hasta el ${g.date}: ${wl}. Recomendadas según tus datos: ${need}.`);
  const v=wl>=need?'ok':wl>=need*.6?'justo':'corto';
  t=v==='ok'?'Hay tiempo suficiente para prepararte de forma gradual.':v==='justo'?'El tiempo es justo: el plan prioriza lo esencial (salida larga y regularidad) sin acelerar la progresión.':'El tiempo es corto para tus datos actuales: el plan no subirá la carga más de lo seguro; considera una fecha posterior o un objetivo menor.';
  return {v,t,ev,need,wl}}
/* sesión con su estructura (calentamiento, bloque principal, recuperación y enfriamiento) */
function coSes(ty,min,date,o){o=o||{};const D=CO_ST[ty],ath=coAth(),A=o.A||{},Z=hrZones(),dataOK=!!(Z||ath.ftp),env=o.env||'out';
  const s={id:coId(),date,ty,ti:D.n,obj:D.obj,min:r5(min),int:D.int,env,st:'pend',mod:false,w:o.w||0};
  if(ty==='descanso'){s.min=0;s.hz='';s.desc='Día sin bicicleta. Dormir bien, comer e hidratarse también es entrenamiento.';s.warm=s.main=s.rec=s.cool='—';return s}
  const z=D.z,warm=ty==='rec'?5:ty==='res'||ty==='largo'||ty==='b2b'||ty==='evento'?10:15,cool=ty==='rec'?5:10,main=Math.max(10,s.min-warm-cool);
  s.hz=ty==='tempo'||ty==='fuerza'?coHz(2):ty==='umbral'||ty==='subidas'?coHz(3):ty==='vo2'?coHz(4):coHz(z);
  s.pz=ath.ftp?coPz(ty==='vo2'?4:ty==='umbral'||ty==='subidas'?3:ty==='tempo'||ty==='fuerza'?2:z):'';
  s.warm=`${warm} min suaves (${coHz(0)}), subiendo poco a poco${['umbral','vo2','subidas'].includes(ty)?'; termina con 2–3 aceleraciones de 20 s':''}.`;
  s.cool=`${cool} min muy suaves, cadencia ágil.`;
  const rep=(blk,rest,mx)=>Math.max(2,Math.min(mx,Math.floor(main/(blk+rest))));
  if(ty==='res'){s.main=`${main} min continuos en ${coHz(1)}. Debes poder conversar.`;s.rec='No aplica (esfuerzo continuo y suave).'}
  else if(ty==='rec'){s.main=`${main} min en ${coHz(0)}, terreno plano, sin forzar.`;s.rec='No aplica.'}
  else if(ty==='largo'||ty==='b2b'){s.main=`${main} min en ${coHz(1)}, sin picos en las subidas. Come cada 30–45 min y bebe a menudo.`;s.rec='Detente lo justo: paradas cortas.'}
  else if(ty==='evento'){s.main=`Tu objetivo${o.km?' de '+o.km+' km':''}: empieza más lento de lo que crees, mantén ${coHz(1,2)}, come y bebe desde la primera hora.`;s.rec='Paradas breves y planificadas.'}
  else if(ty==='tempo'){const n=rep(12,5,4);s.main=`${n} × 12 min en ${coHz(2)}${dataOK?'':' (ritmo firme pero controlado)'}.`;s.rec=`5 min suaves entre repeticiones (${coHz(1)}).`}
  else if(ty==='fuerza'){const n=rep(6,4,5);s.main=`${n} × 6 min a cadencia baja (55–65 rpm) en ${coHz(2)}, sentado y con el tronco quieto. Sin dolor de rodilla.`;s.rec='4 min suaves a cadencia normal entre repeticiones.'}
  else if(ty==='umbral'){const n=rep(10,5,4);s.main=`${n} × 10 min en ${coHz(3)}${s.pz?' ('+s.pz+')':''}.`;s.rec='5 min suaves entre repeticiones.'}
  else if(ty==='subidas'){const n=rep(5,5,6);s.main=`${n} × 5 min subiendo en ${coHz(3)}${s.pz?' ('+s.pz+')':''}, sentado, ritmo constante.`;s.rec='Baja suave (≈ 5 min) entre repeticiones.'}
  else if(ty==='vo2'){const n=rep(3,3,6);s.main=`${n} × 3 min en ${coHz(4)}${s.pz?' ('+s.pz+')':''}.`;s.rec='3 min muy suaves entre repeticiones.'}
  const v=A.vMed||((SPORTS[(ath.types.find(t=>SPORTS[t]))||'ruta']||SPORTS.ruta).v*.8),f={rec:.85,res:.95,largo:.93,b2b:.9,tempo:1,fuerza:.85,umbral:.95,subidas:.8,vo2:.9,evento:.9}[ty]||.9;
  if(o.km){s.km=o.km;s.kmEst=false}else if(env==='out'&&s.min){s.km=Math.round(s.min/60*v*f);s.kmEst=true}
  s.desc=`${D.obj} ${env==='in'?'En rodillo (indoor).':'Al aire libre.'} Intensidad: ${D.int.toLowerCase()}.`;
  return s}
/* genera un plan nuevo (no lo guarda: lo guarda quien lo pide, después de confirmarlo) */
function coPlan(kind,goal){const ath=coAth(),A=coAnalyze(),why=[];if(!coReady())return {err:'Completa tu perfil deportivo: nivel, días disponibles y horas por sesión.'};
  goal=goal||co.goal||null;const T=parseYmd(ymd(new Date())),st=coStart();let N=(CO_KINDS[kind]||CO_KINDS.w8)[1];
  if(kind==='date'){if(!goal||!goal.date)return {err:'Elige primero un objetivo con fecha.'};const gd=parseYmd(goal.date);if(gd<T)return {err:'La fecha objetivo ya pasó.'};N=Math.max(1,Math.min(30,Math.floor((coMon(gd)-st)/864e5/7)+1))}
  const rp=A.rep;if(rp.alarm)return {err:'Reportaste síntomas de alarma: no se generan entrenamientos. Consulta a un profesional de la salud y, cuando te den el alta, registra «Me siento bien».'};
  /* días de entrenamiento (sin los de descanso preferidos), de lunes a domingo */
  const days=[1,2,3,4,5,6,0].filter(d=>ath.days.includes(d)&&!ath.rest.includes(d));if(!days.length)return {err:'No quedan días para entrenar: revisa días disponibles y de descanso.'};
  const longDay=days.includes(ath.longDay)?ath.longDay:days.includes(6)?6:days.includes(0)?0:days[days.length-1];
  const sesMax=ath.hrs*60,longMax=Math.max(sesMax,(ath.long||ath.hrs)*60),avail=days.reduce((s,d)=>s+(d===longDay?longMax:sesMax),0);
  /* volumen inicial: lo que realmente entrenaste (4 semanas); sin historial reciente, referencia por nivel (estimado) */
  const lv=CO_LVH[ath.lvl]||CO_LVH.int,ret=A.daysSince==null||A.daysSince>14;let base=A.w4.h/4*60,baseSrc='medido';
  if(ret||base<30){base=lv[0]*60*.6;baseSrc='estimado';why.push(`Sin historial reciente: se parte de ${hT(base/60)} por semana (referencia para nivel ${CO_LVL[ath.lvl]||''}, estimada).`)}
  else why.push(`Volumen inicial: tus ${hT(base/60)} por semana reales de las últimas 4 semanas.`);
  const cap=Math.min(avail,lv[1]*60*(CO_BREVET[goal&&goal.type]?1.3:1));if(base>cap){base=cap;why.push(`Limitado a tu disponibilidad: ${hT(cap/60)} por semana.`)}
  const fat=A.tr&&A.tr.level==='fatiga'||rp.fat>=4||rp.sick;if(fat)why.push('Hay señales de fatiga o una molestia reportada: el plan empieza con recuperación.');
  const Z=hrZones(),dataOK=!!(Z||ath.ftp),canHard=ath.lvl!=='ini'&&dataOK&&!fat;
  if(!dataOK)why.push('Sin zonas cardíacas ni FTP: no se programa alta intensidad (solo tempo por sensaciones).');else if(ath.lvl==='ini')why.push('Nivel inicial: sin sesiones de alta intensidad.');
  /* bloques */
  const ev=goal&&goal.date&&kind==='date',B=[];let ada=ret||ath.lvl==='ini'?(N>=6?2:N>=2?1:0):0;
  if(fat)B.push('rec');
  for(let i=B.length;i<N;i++){if(ada>0){B.push('ada');ada--;continue}
    if(ev&&i===N-1){B.push('dl');continue}if(ev&&N>=6&&i>=N-3){B.push('esp');continue}
    const k=i-B.filter(b=>b==='ada'||b==='rec').length;if(N>=4&&k%4===3){B.push('dl');continue}
    const fr=i/Math.max(1,N);B.push(N===1?'des':fr<.4?'des':fr<.75?'con':'cons')}
  /* volumen semanal: ≤ +8 % sobre la última semana de carga; descarga −35 %; preparación específica estable */
  const g1=(goal&&goal.type)||ath.g1||'gen',km=CO_BREVET[g1]||0,brev=!!km||g1==='larga';let H=base,lastLoad=base,longPrev=Math.max(60,A.long8&&A.vMed?A.long8/A.vMed*60:base*.35);
  const weeks=[],ses=[],indoor=ath.types.includes('indoor'),onlyIn=indoor&&ath.types.length===1;
  B.forEach((b,i)=>{const a=addD(st,i*7);let w,wy;
    if(b==='rec'){w=lastLoad*.45;wy='Recuperación: −55 % para asimilar y descansar.'}
    else if(b==='dl'){w=lastLoad*(ev&&i===N-1?.55:.65);wy=ev&&i===N-1?'Semana del objetivo: volumen bajo para llegar fresco.':'Descarga: −35 % para asimilar el trabajo.'}
    else if(b==='ada'){w=Math.min(lastLoad,base);wy='Adaptación: volumen moderado, sin intensidad.';lastLoad=w}
    else{const prev=lastLoad,pv=weeks[weeks.length-1];w=!pv?base:pv.b==='rec'?prev*.85:pv.b==='dl'||pv.b==='ada'||b==='esp'?prev:prev*1.08;w=Math.min(w,cap);
      wy=!pv?'Semana inicial con tu volumen actual.':pv.b==='rec'?'Vuelta gradual después de la recuperación.':pv.b==='dl'?'Después de la descarga se retoma el volumen anterior.':w>prev+1?`+${Math.round((w/prev-1)*100)} % sobre la última semana de carga (máximo 10 %).`:w<prev-1?'Limitado por tu disponibilidad.':'Se mantiene el volumen.';lastLoad=w}
    H=r5(w);weeks.push({n:i+1,a:ymd(a),b,H,why:wy});
    /* sesiones de la semana */
    const L=days.map(d=>({d,date:ymd(addD(a,(d+6)%7))})).filter(x=>parseYmd(x.date)>=T),k=L.length;if(!k)return;
    const isEv=ev&&b==='dl'&&i===N-1,evDate=isEv?goal.date:null;
    let nHard=b==='ada'||b==='dl'||b==='rec'?0:b==='des'||b==='esp'?1:b==='con'?(k>=4?2:1):ath.lvl==='int'?1:2;nHard=Math.max(0,Math.min(nHard,k-2,ath.lvl==='ini'?1:2));
    const hardTy=n=>{const sub=g1==='sub',pot=g1==='pot',vel=g1==='vel',mus=g1==='musc';
      if(!canHard)return mus?'fuerza':'tempo';if(b==='des')return mus?'fuerza':sub?'subidas':'tempo';
      if(pot&&n===0&&['ava','com'].includes(ath.lvl)&&b!=='esp')return 'vo2';if(sub)return n===0?'subidas':'umbral';if(mus)return n===0?'fuerza':'umbral';if(vel||pot)return n===0?'umbral':'tempo';return n===0?'tempo':'umbral'};
    const plan=[];let rest=H;
    /* salida larga en el día largo */
    const lg=isEv?null:L.find(x=>x.d===longDay)||L[L.length-1],lgD=k=>lg?ymd(addD(parseYmd(lg.date),k)):'';
    if(isEv){}else{const share=b==='rec'?.4:brev?(b==='esp'?.5:.42):.33,want=k===1?H:H*share;
      let m=b==='rec'||b==='dl'||k===1?Math.min(want,longMax):Math.min(longMax,H*(brev?.55:.4),Math.max(Math.min(want,90),longPrev*(b==='ada'?1:1.1)));if(b!=='rec'&&b!=='dl'&&b!=='ada')longPrev=Math.max(longPrev,m);plan.push({x:lg,ty:b==='rec'?'res':'largo',m});rest-=m}
    const others=L.filter(x=>x!==lg&&x.date!==evDate);
    /* fondo consecutivo en preparación específica de un brevet (día siguiente a la larga, si está disponible) */
    if(b==='esp'&&km&&lg&&ath.lvl!=='ini'){const nx=others.find(x=>x.date===lgD(1));if(nx){const m=Math.min(sesMax*1.5,longMax,H*.25);plan.push({x:nx,ty:'b2b',m});rest-=m;others.splice(others.indexOf(nx),1)}}
    /* sesiones exigentes separadas de la larga (no el día anterior) */
    const pick=others.filter(x=>x.date!==lgD(-1)).concat(others.filter(x=>x.date===lgD(-1)));
    for(let h=0;h<nHard&&pick.length;h++){const x=pick.shift();others.splice(others.indexOf(x),1);const m=Math.min(sesMax,75);plan.push({x,ty:hardTy(h),m});rest-=m}
    /* recuperación el día después de la larga si hay ≥ 5 días */
    if(k>=5&&lg){const nx=others.find(x=>x.date===lgD(1));if(nx){const m=Math.min(45,sesMax);plan.push({x:nx,ty:'rec',m});rest-=m;others.splice(others.indexOf(nx),1)}}
    others.forEach((x,j)=>{const m=Math.max(30,Math.min(sesMax,rest/(others.length-j)));plan.push({x,ty:b==='rec'?'rec':'res',m});rest-=m});
    if(isEv)ses.push(coSes('evento',km?km/((A.vMed||20)*.9)*60:240,evDate,{A,km,w:i+1}));
    plan.sort((p,q)=>p.x.date.localeCompare(q.x.date)).forEach(p=>{const env=onlyIn||(indoor&&['tempo','umbral','vo2','fuerza','rec'].includes(p.ty))?'in':'out';ses.push(coSes(p.ty,p.m,p.x.date,{A,env,w:i+1}))})});
  if(ev){const rd=addD(coMon(parseYmd(goal.date)),7);weeks.push({n:weeks.length+1,a:ymd(rd),b:'rec',H:r5(lastLoad*.35),why:'Después del objetivo: solo recuperación.'});
    days.slice(0,Math.min(3,days.length)).forEach(d=>ses.push(coSes(d===longDay?'res':'rec',Math.min(sesMax,60),ymd(addD(rd,(d+6)%7)),{A,w:weeks.length})))}
  if(km&&ath.long&&A.vMed&&ath.long*A.vMed<km*.6)why.push(`Tu día largo (${hT(ath.long)}) limita la salida larga a ~${Math.round(ath.long*A.vMed)} km.`);
  ses.sort((x,y)=>x.date.localeCompare(y.date));
  return {id:coId(),made:new Date().toISOString(),kind,goal,start:ymd(st),end:ses.length?ses[ses.length-1].date:ymd(addD(st,N*7-1)),base:{min:r5(base),src:baseSrc},avail:r5(avail),weeks,ses,why,dataOK,canHard}}
/* acepta el plan generado (el usuario lo confirmó) */
function coAccept(P){if(!P||P.err)return false;co.plan=P;co.props=co.props.filter(p=>p.st!=='pend');co.rev='';return coSave()}

/* ---------- seguimiento: estado de cada sesión con las salidas reales ---------- */
/* salidas reales por fecha (perfActs: incluye iGPSPORT, FIT/GPX y grabadas) */
function coRides(A){const M={};(A?A.S:(()=>{try{return perfActs().acts.filter(a=>a.ok)}catch(e){return []}})()).forEach(a=>(M[a.date]=M[a.date]||[]).push(a));return M}
/* estado: done (marcada o detectada con una salida real ese día), skip (omitida), miss (vencida sin hacer), pend, rest (descanso) */
function coSt(s,RM,today){today=today||ymd(new Date());if(s.ty==='descanso')return 'rest';if(s.st==='done')return 'done';if(s.st==='skip')return 'skip';
  if(!s.x&&RM&&RM[s.date]&&RM[s.date].length)return 'det';return s.date<today?'miss':'pend'}
/* minutos reales de una sesión hecha: los registrados o los de la salida de ese día */
function coDoneMin(s,RM){if(s.done&&s.done.min)return +s.done.min;const L=RM&&RM[s.date];return L&&L.length?Math.round(L.reduce((x,a)=>x+a.mov,0)/60):0}
/* cumplimiento de una semana (lunes a domingo) */
function coWeek(a,A){const P=co.plan;A=A||coAnalyze();const RM=coRides(A),e=ymd(addD(parseYmd(a),7)),today=ymd(new Date());
  const L=P?P.ses.filter(s=>s.date>=a&&s.date<e):[],pl=L.filter(s=>s.ty!=='descanso'&&!s.x),due=pl.filter(s=>s.date<=today);
  const done=pl.filter(s=>['done','det'].includes(coSt(s,RM,today))),miss=pl.filter(s=>['miss','skip'].includes(coSt(s,RM,today)));
  const plMin=pl.reduce((x,s)=>x+s.min,0),doMin=A.S.filter(x=>x.date>=a&&x.date<e).reduce((x,y)=>x+y.mov/60,0)+L.filter(s=>s.x&&s.done).reduce((x,s)=>x+(+s.done.min||0),0);
  const used=new Set(L.map(s=>s.date)),extra=A.S.filter(x=>x.date>=a&&x.date<e&&!used.has(x.date)).concat(L.filter(s=>s.x));
  return {a,L,pl,due,done,miss,extra,plMin,doMin:Math.round(doMin),pc:due.length?done.filter(s=>s.date<=today).length/due.length:null,pcAll:pl.length?done.length/pl.length:null}}
/* próxima sesión pendiente (hoy o después) */
function coNext(){const P=co.plan;if(!P)return null;const t=ymd(new Date()),RM=coRides();return P.ses.find(s=>s.date>=t&&s.ty!=='descanso'&&coSt(s,RM,t)==='pend')||null}
/* cambios hechos por el usuario en el calendario: dejan registro del original */
function coEdit(id,set){const s=co.plan&&co.plan.ses.find(x=>x.id===id);if(!s)return false;if(!s.orig)s.orig={date:s.date,min:s.min,ty:s.ty};
  if(set.date&&set.date!==s.date){s.date=set.date;co.plan.ses.sort((x,y)=>x.date.localeCompare(y.date))}
  if(set.min!=null){s.min=r5(+set.min);if(s.km&&s.kmEst&&s.orig.min)s.km=Math.round(s.km*s.min/Math.max(1,s.orig.min))}
  if(set.ty&&CO_ST[set.ty]&&set.ty!==s.ty){const n=coSes(set.ty,s.min,s.date,{env:s.env,w:s.w});['ty','ti','obj','int','hz','pz','warm','main','rec','cool','desc','km','kmEst'].forEach(k=>s[k]=n[k])}
  if(set.st){s.st=set.st;if(set.st==='done')s.done={min:+set.dmin||s.min,rpe:+set.rpe||null,note:String(set.note||'').slice(0,200),t:Date.now()};if(set.st==='pend')delete s.done}
  if(set.date||set.min!=null||set.ty)s.mod=true;if(set.why)s.why=set.why;return coSave()}
/* sesión hecha fuera de la planificación (p. ej. rodillo sin GPS): queda en el seguimiento del plan, no como salida grabada */
function coExtra(o){if(!co.plan)return false;const ty=CO_ST[o.ty]?o.ty:'res',s=coSes(ty,+o.min||30,o.date||ymd(new Date()),{env:o.env||'in'});s.x=true;s.st='done';s.done={min:+o.min||30,rpe:+o.rpe||null,note:String(o.note||'').slice(0,200),t:Date.now()};s.ti=s.ti+' (fuera de plan)';
  co.plan.ses.push(s);co.plan.ses.sort((x,y)=>x.date.localeCompare(y.date));return coSave()&&s}

/* ---------- adaptación: revisa el plan y PROPONE cambios (nunca los aplica sola) ---------- */
function coReview(A){A=A||coAnalyze();const P=co.plan,out=[];if(!P)return out;const T=parseYmd(ymd(new Date())),t=ymd(T),RM=coRides(A),rp=A.rep;
  const nx=n=>P.ses.filter(s=>s.date>=t&&s.date<ymd(addD(T,n))&&s.ty!=='descanso'&&!s.x&&coSt(s,RM,t)==='pend');
  const add=(kind,title,why,changes)=>out.push({id:kind+':'+t,kind,t:Date.now(),title,why,changes,st:'pend'});
  if(rp.alarm){add('pausa','Pausar el entrenamiento',[`Reportaste: ${rp.last.sym.map(s=>CO_SYM[s]).join(', ')}.`,'Ante síntomas de alarma no se recomienda entrenar. Consulta a un profesional de la salud; ante dolor en el pecho, desmayo o falta de aire intensa, llama al 131 (SAMU).',CO_MED],nx(7).map(s=>({sid:s.id,set:{ty:'descanso',min:0}})));return out}
  if(rp.sick){const L=nx(3);add('recuperacion','Incorporar recuperación',[`Reportaste ${rp.last.kind==='enfermedad'?'que estás enfermo':'una molestia'} el ${rp.last.date}.`,'Se propone descanso o solo salidas muy suaves los próximos 3 días.',CO_MED],L.map(s=>CO_HARD.includes(s.ty)||s.ty==='largo'||rp.last.kind==='enfermedad'?{sid:s.id,set:{ty:'descanso',min:0}}:{sid:s.id,set:{ty:'rec',min:Math.min(45,s.min)}}))}
  const fat=A.tr&&A.tr.level==='fatiga'||rp.fat>=4;
  if(fat&&!rp.sick){const ev=[A.tr&&A.tr.level==='fatiga'?`Carga y fatiga: ${TR_LV.fatiga[0]} (${A.tr.sig.map(s=>s.t).join(' ')})`:'',rp.fat>=4?`Fatiga reportada ${rp.fat}/5 el ${rp.last.date}.`:''].filter(Boolean);
    const h=nx(7).find(s=>CO_HARD.includes(s.ty)||s.ty==='tempo'||s.ty==='fuerza');if(h)add('reemplazar',`Reemplazar «${h.ti}» del ${coDate(h.date)} por recuperación`,ev.concat(['Una sesión exigente con fatiga acumulada suma cansancio sin mejorar el rendimiento.']),[{sid:h.id,set:{ty:'rec',min:Math.min(45,h.min)}}]);
    const L=nx(7).filter(s=>s!==h&&s.min>40);if(L.length)add('volumen','Reducir el volumen de los próximos 7 días (−20 %)',ev,L.map(s=>({sid:s.id,set:{min:s.min*.8}})))}
  else if(A.tr&&A.tr.level==='atencion'){const h=nx(7).find(s=>CO_HARD.includes(s.ty));if(h)add('intensidad',`Bajar la intensidad de «${h.ti}» del ${coDate(h.date)}`,[`Carga y fatiga: ${TR_LV.atencion[0]} — ${A.tr.sig.map(s=>s.t).join(' ')}`,'Se propone una versión menos intensa en vez de suprimirla.'],[{sid:h.id,set:{ty:CO_DOWN[h.ty]||'res'}}])}
  /* sesiones omitidas o vencidas en 7 días */
  const past=P.ses.filter(s=>s.date<t&&s.date>=ymd(addD(T,-7))&&s.ty!=='descanso'&&!s.x),mis=past.filter(s=>['miss','skip'].includes(coSt(s,RM,t)));
  if(mis.length>=2&&!rp.sick&&!rp.alarm){const lg=mis.find(s=>s.ty==='largo'),wk=P.ses.filter(s=>s.date>=t&&s.date<ymd(addD(coMon(T),7))),used=new Set(wk.map(s=>s.date)),free=coAth().days.map(d=>ymd(addD(coMon(T),(d+6)%7))).filter(d=>d>t&&!used.has(d)).sort()[0];
    add('distribucion','Ajustar la distribución de la semana',[`${mis.length} sesiones sin hacer en los últimos 7 días: ${mis.map(s=>s.ti+' ('+coDate(s.date)+')').join(', ')}.`,'No conviene recuperar todo de golpe: se mueve solo la sesión clave a un día libre y no se acumula carga.'],
      lg&&free?[{sid:lg.id,set:{date:free,st:'pend'}}]:[])}
  /* más horas de las planificadas */
  const W=coWeek(ymd(coMon(addD(T,-7))),A);if(W.plMin>60&&W.doMin>W.plMin*1.3&&!fat){const L=nx(7).filter(s=>s.min>40);if(L.length)add('volumen','Reducir el volumen de esta semana (−15 %)',[`La semana pasada hiciste ${fmtDur(W.doMin*60)} frente a ${fmtDur(W.plMin*60)} planificadas (+${Math.round((W.doMin/W.plMin-1)*100)} %).`,'Subidas bruscas de volumen aumentan el riesgo de fatiga y lesiones.'],L.map(s=>({sid:s.id,set:{min:s.min*.85}})))}
  if(!out.length){const w=coWeek(ymd(coMon(T)),A),ev=[];if(w.pc!=null)ev.push(`Cumplimiento de esta semana: ${coPct(w.pc)}.`);if(A.tr)ev.push(`Carga y fatiga: ${TR_LV[A.tr.level][0]}.`);if(rp.last&&rp.last.kind==='bien')ev.push(`Te sientes bien (${rp.last.date}).`);
    add('mantener','Mantener la planificación',ev.length?ev:['No hay señales que justifiquen cambios.'],[])}
  return out}
/* revisión periódica: una vez al día (al abrir el entrenador o al reportar sensaciones); reemplaza solo las propuestas pendientes */
function coReviewRun(force){if(!co.plan)return [];const t=ymd(new Date());if(!force&&co.rev===t)return co.props.filter(p=>p.st==='pend');
  const L=coReview(),dec=new Set(co.props.filter(p=>p.st!=='pend').map(p=>p.id));co.props=co.props.filter(p=>p.st!=='pend').concat(L.filter(p=>!dec.has(p.id)));co.rev=t;coSave();return co.props.filter(p=>p.st==='pend')}
/* el usuario autoriza (aplicar) o descarta una propuesta */
function coDecide(id,ok){const p=co.props.find(x=>x.id===id);if(!p||p.st!=='pend')return false;
  if(ok)p.changes.forEach(c=>{const s=co.plan&&co.plan.ses.find(x=>x.id===c.sid);if(s)coEdit(s.id,{...c.set,why:p.title})});
  p.st=ok?'ok':'no';p.dec=Date.now();return coSave()}
const coDate=d=>{const x=parseYmd(d);return CO_D3[x.getDay()]+' '+x.getDate()+'/'+(x.getMonth()+1)};
