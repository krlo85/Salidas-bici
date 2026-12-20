/* BiciCleteam · Entrenador, parte 3: entrenador conversacional. Docs: docs/ENTRENADOR.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   Arquitectura desacoplada del proveedor de IA:
   · coAI(nombre, {n, gen, ask(pregunta, contexto, historial) → {txt}}) registra un proveedor. Vienen dos:
     - «local»: reglas deportivas locales (siempre disponible, sin conexión). Sus respuestas se rotulan como
       «Recomendación automatizada», nunca como IA generativa.
     - «endpoint»: un servicio de IA configurable (URL propia, p. ej. un Worker como igpsport-worker que guarda la clave
       del proveedor). La app NUNCA guarda claves: solo la URL. Recibe {system, context, messages} y devuelve {text}.
   · Cada respuesta parte del análisis local (datos reales y su respaldo); el proveedor generativo solo la redacta
     con ese contexto. Ante síntomas de alarma responde siempre la regla local de seguridad.
   · Si el servicio falla o no hay conexión, responde la regla local y lo dice. */
const CO_AI={};
function coAI(k,p){if(!k||!p||typeof p.ask!=='function')return false;CO_AI[k]=p;return true}
const coNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const CO_HELP=['¿Qué entrenamiento tengo mañana?','Hoy me siento cansado, ¿qué me recomiendas?','¿Estoy mejorando?','¿Estoy preparado para hacer 150 km?','¿Cómo puedo mejorar mis subidas?','Analiza mi última semana','Quiero preparar un brevet de 200 km','¿Qué debilidad debería trabajar?'];
const sesTxt=s=>`${s.ti} · ${s.min?fmtDur(s.min*60):''}${s.km?` · ${s.kmEst?'~':''}${s.km} km`:''} · ${s.hz||''}${s.env==='in'?' · rodillo':''}`;
/* respuesta por reglas deportivas locales: {txt, ev (datos que la respaldan), acts (botones), k (tema)} */
function coAnswer(q){const n=coNorm(q),A=coAnalyze(),P=co.plan,t=ymd(new Date()),RM=coRides(A),ath=coAth(),acts=[];let txt='',ev=[],k='';
  const num=(n.match(/(\d{2,4})\s*(km|k\b|kilometros)?/)||[])[1];
  /* 1. seguridad primero */
  if(/(dolor|opresion|presion|aprieta).{0,20}pecho|desmay|mareo|palpitac|arritm|falta de aire|no puedo respirar|me ahogo|fiebre/.test(n)){k='alarma';
    txt='Lo que describes puede ser un síntoma de alarma. No entrenes. Consulta a un profesional de la salud; si tienes dolor en el pecho, te desmayaste o te falta el aire de forma intensa, llama ahora al 131 (SAMU). '+CO_MED;
    acts.push({a:'rep:alarm',l:'Registrar síntomas'});return {txt,ev,acts,k}}
  if(/enferm|resfri|gripe|covid|molestia|lesion|me duele|dolor|tendin|rodilla|espalda/.test(n)){k='molestia';const R=coRecov(A);
    txt='Con una molestia o enfermedad, lo prioritario es recuperarte: no entrenes con dolor ni con fiebre. Si es una molestia leve sin dolor al pedalear, solo salidas muy suaves (Z1). Si persiste más de unos días o empeora, consulta a un profesional. '+CO_MED;
    ev=R.ev;acts.push({a:'rep:molestia',l:'Registrar molestia'},{a:'rep:enfermedad',l:'Registrar enfermedad'});return {txt,ev,acts,k}}
  /* 2. sensaciones */
  if(/cansad|fatig|agotad|sin energia|sin fuerza|piernas pesadas|dormi mal|reventado|muerto/.test(n)){k='fatiga';const R=coRecov(A),nx=coNext();
    txt=`Gracias por avisar. Con cansancio, la recomendación es no sumar intensidad hoy: descanso o una salida muy suave de 30–45 min en ${coHz(0)}. ${R.v==='no'?'Tus datos también muestran señales de fatiga.':R.v==='si'?'Tus datos de carga no muestran fatiga acumulada: puede ser algo puntual (sueño, estrés, alimentación); obsérvalo.':''}`;
    if(nx&&nx.date<=ymd(addD(parseYmd(t),1))&&(CO_HARD.includes(nx.ty)||nx.ty==='largo'))txt+=` Tu próxima sesión es exigente (${nx.ti}, ${coDate(nx.date)}): registra tu fatiga y te propondré cambiarla.`;
    ev=R.ev;acts.push({a:'rep:fatiga',l:'Registrar fatiga de hoy'});return {txt,ev,acts,k}}
  /* 3. objetivos: «quiero preparar un brevet de 200» */
  if(/brevet|randonn|\bbrm\b/.test(n)){k='brevet';const b=[200,300,400,600,1000].find(x=>+num===x),g=b?'b'+b:co.goal&&CO_BREVET[co.goal.type]?co.goal.type:null;
    if(/quiero|preparar|prepararme|entrenar para|voy a hacer|inscrib/.test(n)&&b){const E=coGoalEval({type:'b'+b,date:co.goal&&co.goal.type==='b'+b?co.goal.date:null},A),R=coReadyFor(b,A);
      txt=`Buen objetivo: brevet de ${b} km. ${R.t} ${E?E.t:''} Elige la fecha en Objetivos y crea el plan «Hasta la fecha objetivo»: salida larga progresiva, fondo consecutivo y práctica de alimentación.`;
      ev=R.ev.concat(E?E.ev:[]);acts.push({a:'goal:b'+b,l:`Fijar objetivo brevet ${b} km`});return {txt,ev,acts,k}}
    if(g){const km=CO_BREVET[g],R=coReadyFor(km,A),E=coGoalEval(co.goal&&co.goal.type===g?co.goal:{type:g},A);txt=`Preparación para el brevet de ${km} km: ${R.t}${E&&E.wl!=null?' '+E.t:''}`;ev=R.ev.concat(E?E.ev:[]);
      if(P){const W=coWeek(ymd(coMon(parseYmd(t))),A);if(W.pc!=null)ev.push(`Cumplimiento del plan esta semana: ${coPct(W.pc)}.`)}return {txt,ev,acts:co.goal?[]:[{a:'goal:'+g,l:'Fijar como objetivo'}],k}}
    const R=coReadyFor(200,A);txt=`No tienes un brevet como objetivo. Tomando el primero (200 km) como referencia: ${R.t} Dime la distancia (200, 300, 400, 600 o 1000 km) o fíjala en Objetivos para preparar el plan.`;
    return {txt,ev:R.ev,acts:[{a:'goal:b200',l:'Fijar brevet 200 km'},{a:'tab:goal',l:'Ir a Objetivos'}],k}}
  /* 4. ¿preparado para N km? */
  if(/(preparado|listo|capaz|puedo hacer|aguanto|me da para|lograr).{0,40}\d/.test(n)&&num){k='listo';const R=coReadyFor(+num,A);return {txt:R.t,ev:R.ev,acts,k}}
  /* 5. qué toca mañana / hoy */
  if(/manana|hoy|que (entreno|entrenamiento|sesion|toca|hago)|proxim|siguiente/.test(n)&&!/semana/.test(n)){k='sesion';
    if(!P)return {txt:'Aún no tienes un plan. Completa tu perfil y crea uno en «Plan»: lo armo con tus datos reales y tu disponibilidad.',ev:[],acts:[{a:'tab:plan',l:'Crear plan'}],k};
    const day=/manana/.test(n)?ymd(addD(parseYmd(t),1)):/hoy/.test(n)?t:null,L=day?P.ses.filter(s=>s.date===day&&!s.x):[coNext()].filter(Boolean),R=coRecov(A);
    if(!L.length)txt=day?`${day===t?'Hoy':'Mañana'} no tienes sesión: es día de descanso.${coNext()?' La próxima es '+coDate(coNext().date)+': '+sesTxt(coNext())+'.':''}`:'No quedan sesiones pendientes en tu plan.';
    else{const s=L[0];txt=`${day===t?'Hoy':day?'Mañana':coDate(s.date)}: ${sesTxt(s)}. ${s.obj} Calentamiento: ${s.warm} Bloque principal: ${s.main}`;
      if(R.v==='no'||R.v==='alarma')txt+=` Ojo: ${R.t}`;else if(R.v==='parcial'&&CO_HARD.includes(s.ty))txt+=' Tu recuperación es parcial: si no te sientes bien, cámbiala por una salida suave.';acts.push({a:'ses:'+s.id,l:'Ver sesión'})}
    ev=R.ev;return {txt,ev,acts,k}}
  /* 6. ¿entreno demasiado? */
  if(/demasiado|sobreentren|mucho|exceso|me estoy pasando|pasando de/.test(n)){k='carga';const X=A.tr;
    if(!X)return {txt:'No pude calcular tu carga.',ev:[],acts,k};
    txt=X.level==='fatiga'?'Sí, hay señales de fatiga acumulada: conviene bajar la carga unos días.':X.level==='atencion'?'Hay una señal de atención: no aumentes la carga esta semana y observa tus sensaciones.':X.level==='estable'?'No: tu carga reciente está en línea con lo habitual.':X.level==='nodata'?'No hay salidas recientes, así que no: retoma de forma gradual.':'No hay datos suficientes para responder con seguridad: anota el esfuerzo percibido (RPE) de tus salidas.';
    ev=X.sig.map(s=>s.t).concat(X.info);if(X.ac.ratio!=null)ev.push(`Carga aguda ${Math.round(X.ac.acute)} UA / crónica ${Math.round(X.ac.chronic)} UA por semana (relación ${nf(X.ac.ratio,2)}).`);ev.push(`Últimos 7 días: ${hT(A.w1.h)} y ${A.w1.n} salidas; los 7 anteriores: ${hT(A.p1.h)}.`);
    return {txt,ev,acts:[{a:'tr',l:'Ver carga y fatiga'}],k}}
  /* 7. recuperado */
  if(/recuperad|descansad|recupere/.test(n)){k='recup';const R=coRecov(A);return {txt:R.t,ev:R.ev,acts:R.v==='no'?[{a:'rep:fatiga',l:'Registrar fatiga'}]:[],k}}
  /* 8. subidas */
  if(/subida|subir|ascen|cuesta|escalar|montana|puerto|desnivel/.test(n)){k='subidas';
    if(A.clb){ev.push(`${A.clb.n} subidas medidas en 120 días: VAM media ${Math.round(A.clb.avg)} m/h, mejor ${A.clb.best} m/h${A.clb.ch!=null?`, tendencia ${A.clb.ch>=0?'+':''}${Math.round(A.clb.ch)} %`:''}.`)}
    if(A.upKm!=null)ev.push(`Desnivel de las últimas 4 semanas: ${Math.round(A.w4.up)} m (${nf(A.upKm,1)} m/km).`);if(ath.kg)ev.push(`Peso: ${ath.kg} kg (dato ingresado).`);
    txt=`Para mejorar en subida: 1) una sesión semanal de subidas (${coHz(3)}, repeticiones de 4–6 min) si tienes zonas y no hay fatiga; si no, subidas largas a ritmo tempo (${coHz(2)}); 2) salidas largas con desnivel en Z2; 3) cadencia ágil (75–90 rpm) y ritmo constante, sin arrancar fuerte.`;
    if(A.upKm!=null&&A.upKm<5)txt+=' Tus datos muestran pocas subidas recientes: empieza sumando desnivel de forma gradual.';
    if(!hrZones())txt+=' Configura tus zonas cardíacas para poder programar subidas a umbral con seguridad.';
    return {txt,ev,acts:[{a:'goal:sub',l:'Fijar objetivo: subidas'}],k}}
  /* 9. velocidad en plano */
  if(/velocidad|plano|rapido|mas rapido|ritmo/.test(n)){k='vel';if(A.w4.v)ev.push(`Velocidad media 4 semanas: ${nf(A.w4.v,1)} km/h${A.p4.v?` (antes ${nf(A.p4.v,1)} km/h)`:''}.`);if(A.iz)ev.push(`Intensidad 28 días: ${coPct(A.iz.low)} Z1–Z2, ${coPct(A.iz.mid)} Z3, ${coPct(A.iz.high)} Z4–Z5.`);
    txt=`Para ir más rápido en plano: base aeróbica (la mayoría del tiempo en Z2), una sesión semanal de tempo (${coHz(2)}) o umbral si tienes datos, posición más aerodinámica (codos flexionados, manos abajo en tramos largos) y presión de neumáticos adecuada. La velocidad también depende del viento y del recorrido.`;return {txt,ev,acts:[{a:'goal:vel',l:'Fijar objetivo: velocidad'}],k}}
  /* 10. potencia */
  if(/potencia|ftp|vatio|watt/.test(n)){k='pot';const pw=A.S.filter(a=>a.pwAvg);ev.push(pw.length?`${pw.length} salidas con potencia; media de las últimas 4 semanas: ${A.w4.pw||'–'} W.`:'Ninguna salida con potenciómetro.');ev.push(ath.ftp?`FTP ingresado: ${ath.ftp} W (medido).`:'Sin FTP: no se calculan zonas de potencia.');
    txt=ath.ftp?'Con tu FTP las sesiones de umbral e intervalos incluyen rangos de vatios. Para subirlo: 1–2 sesiones semanales de umbral (Z4) con base aeróbica suficiente, y repetir la prueba de FTP cada 6–8 semanas.':'Para trabajar potencia con precisión hace falta un potenciómetro y tu FTP (prueba de 20 min × 0,95). Sin eso, el plan usa pulso o sensaciones.';return {txt,ev,acts:[{a:'tab:prof',l:'Editar perfil'}],k}}
  /* 11. resistencia */
  if(/resistencia|fondo|aguante|aerobic/.test(n)){k='resis';const w=A.weeks.slice(-8);ev.push(`Salida más larga en 8 semanas: ${A.long8?kmT(A.long8):'ninguna'} (histórica ${A.longAll?kmT(A.longAll):'–'}).`,`Horas por semana (últimas 8): ${w.map(x=>nf(x.h,1)).join(' · ')}.`);if(A.eff)ev.push(`Velocidad por pulsación: ${A.eff.ch>=0?'+':''}${Math.round(A.eff.ch)} %.`);
    const L4=coMean(w.slice(-4).map(x=>x.long)),L0=coMean(w.slice(0,4).map(x=>x.long));txt=L4>L0*1.05||(A.eff&&A.eff.ch>=3)?'Sí, tu resistencia mejora: tus salidas largas crecieron o eres más eficiente con el mismo pulso.':L4<L0*.85?'Tus salidas largas se acortaron en el último mes: para mejorar la resistencia mantén una salida larga semanal en Z2.':'Tu resistencia se mantiene. Para mejorarla: una salida larga semanal en Z2, aumentando ≤ 10 % por semana.';return {txt,ev,acts,k}}
  /* 12. pérdida de rendimiento */
  if(/perdiendo|empeor|bajando|peor|estancad|no mejoro/.test(n)){k='baja';const Tn=coTrend(A),X=A.tr;txt=Tn.v==='baja'?`Tus datos confirman una baja (${Tn.dn.join(', ')}). Causas habituales: fatiga acumulada, poco descanso, menos regularidad, calor o recorridos distintos.`:'Tus datos no muestran una baja clara de rendimiento.';
    ev=Tn.ev.slice();if(X&&X.sig.length)ev.push('Señales de carga: '+X.sig.map(s=>s.t).join(' '));ev.push(`Semanas con salidas (8): ${A.cons}.`);if(A.rep.last)ev.push(`Último reporte: ${A.rep.last.kind} (${A.rep.last.date}).`);
    txt+=' Si además duermes mal, te cuesta subir el pulso o te sientes desmotivado, prioriza unos días suaves.';return {txt,ev,acts,k}}
  /* 13. ¿estoy mejorando? */
  if(/mejorando|progres|evolucion|avanzando|voy bien/.test(n)){k='tend';const Tn=coTrend(A);return {txt:Tn.t,ev:Tn.ev,acts:[{a:'tab:prog',l:'Ver progreso'}],k}}
  /* 14. debilidad */
  if(/debil|punto debil|trabajar|mejorar primero|fortaleza|que me falta/.test(n)){k='debil';const W=coSW(A);
    if(!W.w.length)return {txt:'No encuentro una debilidad clara en tus datos: mantén la regularidad y progresa de a poco.',ev:W.s.map(x=>x.t+': '+x.ev.join(' ')),acts,k};
    const w=W.w[0];txt=`La debilidad que más conviene trabajar: ${w.t.toLowerCase()}. ${w.fix||''}`;ev=W.w.map(x=>x.t+': '+x.ev.join(' ')).concat(W.s.map(x=>'Fortaleza — '+x.t+': '+x.ev.join(' ')));return {txt,ev,acts,k}}
  /* 15. análisis de la semana */
  if(/semana|analiza|resumen|balance/.test(n)){k='semana';const a=ymd(coMon(parseYmd(t))),last=/ultima|pasada|anterior/.test(n)?ymd(addD(parseYmd(a),-7)):a,W=coWeek(last,A),S=A.S.filter(x=>x.date>=last&&x.date<ymd(addD(parseYmd(last),7))),s=coSum(S);
    txt=`Semana del ${coDate(last)}: ${s.n} salida${s.n===1?'':'s'}, ${kmT(s.km)}, ${hT(s.h)} y ${Math.round(s.up)} m de desnivel.`;
    if(P&&W.pl.length)txt+=` Plan: ${W.done.length} de ${W.pl.length} sesiones (${fmtDur(W.doMin*60)} de ${fmtDur(W.plMin*60)} planificadas).`;
    if(A.tr)txt+=` Estado de carga: ${TR_LV[A.tr.level][0].toLowerCase()}.`;
    ev=S.map(a=>`${coDate(a.date)} · ${a.name}: ${kmT(a.dist/1000)}, ${fmtDur(a.mov)}${a.hrAvg?', '+a.hrAvg+' ppm':''}${a.up?', ↑'+Math.round(a.up)+' m':''}`);if(!ev.length)ev.push('Sin salidas registradas esa semana.');return {txt,ev,acts,k}}
  /* 16. ayuda / saludo */
  k='ayuda';const nx=coNext(),R=coRecov(A);txt=`${/hola|buen/.test(n)?'¡Hola! ':''}Soy tu entrenador: analizo tus salidas reales, tu plan y lo que me cuentas. ${nx?'Tu próxima sesión: '+coDate(nx.date)+' · '+sesTxt(nx)+'. ':''}${R.t} Puedes preguntarme, por ejemplo: «${CO_HELP[0]}», «${CO_HELP[2]}» o «${CO_HELP[4]}».`;
  return {txt,ev:R.ev,acts,k}}
/* contexto compacto para un proveedor generativo (solo datos agregados; sin recorridos ni datos personales identificables) */
function coCtx(local){const A=coAnalyze(),a=coAth(),nx=co.plan?co.plan.ses.filter(s=>s.date>=ymd(new Date())).slice(0,7):[];
  return {perfil:{edad:a.age||null,peso:a.kg||null,estatura:a.height||null,nivel:CO_LVL[a.lvl]||null,experiencia:CO_EXP[a.exp]||null,tipos:a.types,dias:a.days.map(d=>CO_DAYS[d]),horasSesion:a.hrs,
      fcMax:a.hrMax?{v:a.hrMax,origen:a.hrMaxSrc}:null,fcReposo:a.hrRest||null,umbral:a.lthr||null,ftp:a.ftp?{v:a.ftp,origen:a.ftpSrc}:null,objetivo:CO_GOALS[a.g1]||null},
    objetivo:co.goal?{tipo:CO_GOALS[co.goal.type]||co.goal.type,fecha:co.goal.date||null}:null,
    datos:{salidas:A.S.length,ultimas4sem:{km:Math.round(A.w4.km),h:+A.w4.h.toFixed(1),desnivel:Math.round(A.w4.up),vel:A.w4.v&&+A.w4.v.toFixed(1)},anteriores4sem:{km:Math.round(A.p4.km),h:+A.p4.h.toFixed(1)},
      salidaMasLarga8sem:Math.round(A.long8),diasDesdeUltima:A.daysSince,carga:A.tr?{estado:TR_LV[A.tr.level][0],senales:A.tr.sig.map(s=>s.t)}:null,intensidad28d:A.iz?{z12:+A.iz.low.toFixed(2),z3:+A.iz.mid.toFixed(2),z45:+A.iz.high.toFixed(2)}:null,
      reporte:A.rep.last?{tipo:A.rep.last.kind,nivel:A.rep.last.lvl,fecha:A.rep.last.date}:null},
    plan:nx.map(s=>({fecha:s.date,sesion:s.ti,min:s.min,zona:s.hz})),analisisLocal:local?{respuesta:local.txt,datos:local.ev}:null}}
const CO_SYS='Eres el entrenador de ciclismo de BiciCleteam. Responde en español de Chile, breve y claro. Usa SOLO los datos del contexto; no inventes actividades, métricas ni resultados; si falta un dato, dilo. Distingue datos medidos de estimados. No diagnostiques enfermedades: ante síntomas recomienda consultar a un profesional. No prescribas alta intensidad sin zonas o FTP. Justifica las recomendaciones de carga y evita aumentos bruscos. No modifiques el plan: solo propón.';
coAI('local',{n:'Reglas deportivas locales',gen:false,ask:async q=>coAnswer(q)});
coAI('endpoint',{n:'Servicio de IA configurable',gen:true,ask:async(q,ctx,hist)=>{const u=(co.ai.url||'').trim();if(!/^https:\/\//.test(u))throw new Error('Falta la dirección (https) del servicio de IA');
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),25000);
  try{const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({system:CO_SYS,context:ctx,messages:hist.concat([{role:'user',content:q}])}),signal:ac.signal});
    if(!r.ok)throw new Error('El servicio respondió '+r.status);const j=await r.json(),txt=String(j.text||j.answer||'').trim();if(!txt)throw new Error('Respuesta vacía');return {txt:txt.slice(0,4000)}}finally{clearTimeout(to)}}});
/* pregunta al entrenador: guarda la conversación y responde con el proveedor elegido (o las reglas locales) */
async function coAsk(q){q=String(q||'').trim().slice(0,500);if(!q)return null;co.chat.push({r:'u',t:Date.now(),txt:q});
  const loc=coAnswer(q),m=co.ai.mode;let out={...loc,src:'local'};
  if(m!=='local'&&CO_AI[m]&&CO_AI[m].gen&&loc.k!=='alarma'&&loc.k!=='molestia'){
    try{const hist=co.chat.slice(-9,-1).map(c=>({role:c.r==='u'?'user':'assistant',content:c.txt}));const r=await CO_AI[m].ask(q,coCtx(loc),hist);out={...loc,txt:r.txt,src:'ia',prov:CO_AI[m].n}}
    catch(e){out={...loc,src:'local',err:'No se pudo usar el servicio de IA ('+e.message+'): respuesta automatizada por reglas locales.'}}}
  const msg={r:'c',t:Date.now(),txt:out.txt,ev:out.ev||[],acts:out.acts||[],src:out.src,prov:out.prov||'',err:out.err||'',k:out.k};co.chat.push(msg);coSave();return msg}
