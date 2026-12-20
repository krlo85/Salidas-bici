/* Entrenador (planificador + entrenador inteligente): plan seguro y personalizado, análisis con salidas reales, adaptación
   solo propuesta, seguridad y conversación con datos de respaldo. Cada caso corre en una app limpia (sin datos reales). */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
/* salidas hechas de prueba: semanas × días, minutos, pulso opcional, RPE, origen (iGPSPORT/FIT) */
const SEED=`(o)=>{o=o||{};const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const L=[];let k=0;
  for(let w=o.weeks??8;w>=0;w--)for(const dd of o.days||[1,3,5]){const da=w*7+dd+(o.shift||0);if(da<1)continue;const d=new Date();d.setDate(d.getDate()-da);d.setHours(8,0,0,0);
   const t0=d.getTime()/1000,min=dd===5?(o.long||150):60,n=Math.round(min*60/5),pts=[];
   for(let i=0;i<=n;i++){const f=i/n;pts.push([-33.4+f*0.3,-70.6,560+Math.sin(f*6)*80,t0+i*5,o.hr===false?null:135+Math.round(15*Math.sin(i/30)),o.hr===false?null:85,null])}
   L.push({id:'s'+(k++),name:'Salida '+k,date:ymd(d),time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:min*0.42,up:300,
     act:{pts,dist:min*420,moving:min*60,elapsed:min*60+300,up:300,max:40,start:d.getTime(),src:k%2?'igpsport':'fit'},esf:o.rpe===false?undefined:{rpe:dd===3?6:4,t:1}})}
  return L}`;
const PROF={lvl:'int',exp:'c',days:[2,4,6,0],rest:[1],hrs:1.5,long:4,g1:'aer',types:['ruta']};
async function setup(p,o){return E(p,async([seed,o,prof])=>{const mk=eval(seed);await __t.storeNow(mk(o));__t.prof={...__t.prof,hrMax:190,hrRest:55,age:40,hrSet:true};
  __t.co=__t.CO_DEF();__t.coSetProf(o.prof||prof);return __t.load().length},[SEED,o||{},PROF])}
const ymdJS=`d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')`;
module.exports=[
 {name:'plan: respeta días, horas por sesión, disponibilidad y progresión ≤ 10 %',run:async(p,t)=>{await setup(p);
   const r=await E(p,()=>{const P=__t.coPlan('w12');const A=__t.coAth(),days=A.days.filter(d=>!A.rest.includes(d));
     const bad=P.ses.filter(s=>s.ty!=='descanso'&&!days.includes(new Date(s.date+'T12:00').getDay()));
     const over=P.ses.filter(s=>s.ty!=='largo'&&s.ty!=='b2b'&&s.ty!=='evento'&&s.min>A.hrs*60+2),longOver=P.ses.filter(s=>s.min>A.long*60+2);
     const W=P.weeks.map(w=>w.H),inc=W.map((h,i)=>i&&P.weeks[i-1].b!=='dl'&&P.weeks[i-1].b!=='rec'?h/W[i-1]:1);
     const wk=P.weeks.map(w=>P.ses.filter(s=>s.w===w.n).reduce((x,s)=>x+s.min,0));
     return {n:P.weeks.length,bad:bad.length,over:over.length,longOver:longOver.length,maxInc:Math.max(...inc),avail:P.avail,maxWk:Math.max(...wk),blocks:P.weeks.map(w=>w.b).join(','),base:P.base,
       struct:P.ses.filter(s=>s.ty!=='descanso').every(s=>s.obj&&s.warm&&s.main&&s.rec&&s.cool&&s.hz&&s.int&&s.desc&&s.min>0)}});
   t.eq(r.n,12,0,'12 semanas');t.eq(r.bad,0,0,'sesiones fuera de los días disponibles');t.eq(r.over,0,0,'sesiones más largas que las horas por sesión');t.eq(r.longOver,0,0,'salida larga dentro del día largo');
   t.ok(r.maxInc<=1.1001,'aumento semanal máximo '+r.maxInc);t.ok(r.maxWk<=r.avail,'semana ≤ disponibilidad: '+r.maxWk+' / '+r.avail);
   t.ok(/dl/.test(r.blocks)&&/des/.test(r.blocks)&&/con/.test(r.blocks),'bloques: '+r.blocks);t.eq(r.base.src,'medido');t.eq(r.base.min,270,10,'volumen inicial = horas reales 4 semanas');
   t.ok(r.struct,'cada sesión con objetivo, calentamiento, principal, recuperación, enfriamiento, zona e intensidad')}},
 {name:'plan: semanal, mensual, 8 semanas y hasta la fecha objetivo (brevet con fondo consecutivo y objetivo)',run:async(p,t)=>{await setup(p,{prof:{...PROF,g1:'b200'}});
   const r=await E(p,(Y)=>{const ymd=eval(Y),out={};for(const k of ['week','month','w8'])out[k]=__t.coPlan(k).weeks.length;
     const d=new Date();d.setDate(d.getDate()+84);__t.co.goal={type:'b200',date:ymd(d)};const P=__t.coPlan('date');out.date=P.weeks.length;out.ev=P.ses.filter(s=>s.ty==='evento').map(s=>s.date+':'+s.km);out.goal=ymd(d);
     out.b2b=P.ses.filter(s=>s.ty==='b2b').length;out.last=P.weeks.slice(-2).map(w=>w.b);out.esp=P.weeks.filter(w=>w.b==='esp').length;out.E=__t.coGoalEval(__t.co.goal).v;return out},ymdJS);
   t.eq([r.week,r.month,r.w8],[1,4,8]);t.eq(r.ev,[r.goal+':200'],0,'sesión objetivo en la fecha');t.ok(r.b2b>=1,'fondo consecutivo en preparación específica');t.eq(r.last,['dl','rec'],0,'descarga la semana del objetivo y recuperación después');
   t.ok(r.esp>=2,'preparación específica');t.ok(['ok','justo','corto'].includes(r.E),'evaluación del tiempo disponible: '+r.E)}},
 {name:'seguridad: sin zonas ni FTP, o nivel inicial, no hay alta intensidad',run:async(p,t)=>{await setup(p,{prof:{...PROF,g1:'pot'}});
   const r=await E(p,()=>{const hard=P=>P.ses.filter(s=>['umbral','vo2','subidas'].includes(s.ty)).length;const con=hard(__t.coPlan('w12'));
     __t.prof.hrMax=0;__t.prof.hrSet=false;__t.prof.age=0;const sin=__t.coPlan('w12');const s=sin.ses.find(x=>x.ty==='tempo');
     __t.prof.hrMax=190;__t.prof.hrSet=true;__t.coSetProf({lvl:'ini'});const ini=__t.coPlan('w12');
     return {con,sin:hard(sin),dataOK:sin.dataOK,tempoHz:s&&s.hz,ini:hard(ini),iniBlk:ini.weeks[0].b}});
   t.ok(r.con>0,'con zonas y nivel intermedio sí hay sesiones de umbral ('+r.con+')');t.eq(r.sin,0,0,'sin zonas ni FTP: cero sesiones de alta intensidad');t.eq(r.dataOK,false);
   t.ok(/por sensaciones/.test(r.tempoHz||''),'tempo por sensaciones: '+r.tempoHz);t.eq(r.ini,0,0,'nivel inicial sin alta intensidad');t.eq(r.iniBlk,'ada',0,'nivel inicial empieza con adaptación')}},
 {name:'perfil: no inventa valores y marca medido / estimado / sin dato; lo compartido va a su dueño',run:async(p,t)=>{
   const r=await E(p,()=>{__t.co=__t.CO_DEF();__t.prof={hrMax:0,hrRest:0,ftp:0,age:0,kg:0};const a0=__t.coAth();
     __t.coSetProf({age:50,kg:80,lthr:160,ftp:240,height:180,lvl:'ava',days:[1,3,5],hrs:2});const a1=__t.coAth(),P=JSON.parse(localStorage.getItem('salidas-bici-perfil')),Z=JSON.parse(localStorage.getItem('salidas-bici-zonas')||'{}');
     return {s0:[a0.hrMaxSrc,a0.hrRestSrc,a0.lthrSrc,a0.ftpSrc,a0.ftp],s1:[a1.hrMax,a1.hrMaxSrc,a1.lthrSrc,a1.ftp,a1.ftpSrc],prof:[P.age,P.kg,P.hrMax,P.hrSet],lthr:Z.lthr,pz:__t.coPz(3),noDup:!('age' in __t.co.prof)&&!('hrMax' in __t.co.prof)}});
   t.eq(r.s0,['sin dato','sin dato','sin dato','sin dato',0]);t.eq(r.s1,[173,'estimado','medido',240,'medido'],0,'FC máx. estimada por edad (Tanaka), FTP medido');
   t.eq(r.prof,[50,80,173,false],0,'edad, peso y FC en el perfil compartido');t.eq(r.lthr,160,0,'umbral en la configuración de zonas');t.eq(r.pz,'Z4 potencia · 218–252 W');t.ok(r.noDup,'sin copia de los datos compartidos')}},
 {name:'análisis: usa las salidas guardadas (iGPSPORT/FIT incluidas) y responde con datos de respaldo',run:async(p,t)=>{await setup(p);
   const r=await E(p,()=>{const A=__t.coAnalyze(),pa=__t.perfActs().acts.filter(a=>a.ok),T=new Date();T.setHours(0,0,0,0);const lim=new Date(T);lim.setDate(lim.getDate()-27);
     const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),km=pa.filter(a=>a.date>=ymd(lim)).reduce((x,a)=>x+a.dist/1000,0);
     const R=__t.coReadyFor(150,A),S=__t.coSW(A),Tn=__t.coTrend(A),Rc=__t.coRecov(A);
     return {n:A.S.length,pa:pa.length,km:A.w4.km,km2:km,igp:A.q.igp,long8:A.long8,R:[R.v,R.ev.length],S:S.s.length+S.w.length,T:[Tn.v,Tn.ev.length],Rc:[Rc.v,Rc.ev.length],iz:!!A.iz}});
   t.eq(r.n,r.pa,0,'mismas salidas que Rendimiento');t.eq(r.km,r.km2,.01,'km de 4 semanas = suma de las salidas');t.eq(r.igp,r.n,0,'iGPSPORT y FIT alimentan el análisis');t.eq(r.long8,63,.1);
   t.eq(r.R[0],'no',0,'63 km frente a 150 km (42 %)');t.ok(r.R[1]>=2,'readiness con datos');t.ok(r.S>0,'fortalezas/debilidades');t.ok(r.T[1]>=2,'tendencia con datos');t.ok(r.Rc[1]>=1,'recuperación con datos');t.ok(r.iz,'distribución de intensidad con zonas')}},
 {name:'análisis: sin salidas no inventa actividades ni métricas',run:async(p,t)=>{
   const r=await E(p,()=>{__t.co=__t.CO_DEF();const A=__t.coAnalyze();const q=['¿Estoy mejorando?','¿Estoy preparado para hacer 150 km?','Analiza mi última semana','¿Estoy recuperado?'].map(x=>__t.coAnswer(x));
     return {n:A.S.length,T:__t.coTrend(A).v,R:__t.coReadyFor(150,A).v,txt:q.map(x=>x.txt)}});
   t.eq(r.n,0);t.eq(r.T,'insuf');t.eq(r.R,'insuf');t.ok(/0 salidas|Sin salidas/.test(r.txt[2]+r.txt[3]),'dice que no hay salidas: '+r.txt[2])}},
 {name:'adaptación: propone ante fatiga y NO cambia el plan hasta que el usuario lo autoriza',run:async(p,t)=>{await setup(p,{prof:{...PROF,g1:'sub'}});
   const r=await E(p,()=>{__t.coAccept(__t.coPlan('w8'));const before=JSON.stringify(__t.co.plan);__t.coReport({kind:'fatiga',lvl:5});const L=__t.coReviewRun(true);
     const same=JSON.stringify(__t.co.plan)===before,pr=L.find(x=>x.kind==='reemplazar')||L.find(x=>x.changes.length);
     const sid=pr.changes[0].sid,s0=JSON.parse(JSON.stringify(__t.co.plan.ses.find(s=>s.id===sid)));__t.coDecide(pr.id,true);const s1=__t.co.plan.ses.find(s=>s.id===sid);
     const p2=__t.co.props.find(x=>x.st==='pend'&&x.id!==pr.id);let kept=null;if(p2){const b2=JSON.stringify(__t.co.plan);__t.coDecide(p2.id,false);kept=JSON.stringify(__t.co.plan)===b2}
     return {kinds:L.map(x=>x.kind),same,why:pr.why.length,ty0:s0.ty,ty1:s1.ty,mod:s1.mod,orig:s1.orig&&s1.orig.ty,st:pr.id&&__t.co.props.find(x=>x.id===pr.id).st,kept}});
   t.ok(r.kinds.includes('reemplazar')||r.kinds.includes('volumen'),'propuestas: '+r.kinds);t.ok(r.same,'el plan no cambia al proponer');t.ok(r.why>=1,'propuesta explicada');
   t.ok(r.ty1==='rec'||r.ty1!==r.ty0||r.mod,'aplicada al autorizar: '+r.ty0+' → '+r.ty1);t.ok(r.mod&&r.orig,'queda marcada como modificada con el original');t.eq(r.st,'ok');if(r.kept!==null)t.ok(r.kept,'descartar no cambia el plan')}},
 {name:'seguridad: síntomas de alarma → no entrenar, sin plan nuevo, pausa propuesta y aviso médico',run:async(p,t)=>{await setup(p);
   const r=await E(p,()=>{__t.coAccept(__t.coPlan('w8'));__t.coReport({kind:'molestia',sym:['pecho']});const P=__t.coPlan('w8'),L=__t.coReviewRun(true),a=__t.coAnswer('¿Qué entrenamiento tengo mañana?'),b=__t.coAnswer('siento opresión en el pecho al subir'),R=__t.coRecov();
     return {err:!!P.err,kinds:L.map(x=>x.kind),rest:L[0]&&L[0].changes.every(c=>c.set.ty==='descanso'),R:R.v,b:b.k,btxt:b.txt,a:a.txt}});
   t.ok(r.err,'no genera plan con síntomas de alarma');t.eq(r.kinds,['pausa']);t.ok(r.rest,'propone descanso');t.eq(r.R,'alarma');t.eq(r.b,'alarma');t.ok(/131/.test(r.btxt)&&/no es un diagnóstico|no una indicación médica/.test(r.btxt),'deriva a un profesional y no diagnostica')}},
 {name:'calendario: salida real detectada, mover, editar duración, completar, omitir y sesión fuera de plan',run:async(p,t)=>{await setup(p);
   const r=await E(p,(Y)=>{const ymd=eval(Y);__t.coAccept(__t.coPlan('w8'));const P=__t.co.plan,s=P.ses.find(x=>x.ty!=='descanso'),RM={};RM[s.date]=[{mov:3600}];
     const det=__t.coSt(s,RM,'2000-01-01');const nd=new Date(s.date+'T12:00');nd.setDate(nd.getDate()+1);__t.coEdit(s.id,{date:ymd(nd),min:50});const moved=[s.date,s.min,s.mod,s.orig.min];
     __t.coEdit(s.id,{st:'done',dmin:55,rpe:6});const done=[__t.coSt(s,{}),s.done.min,s.done.rpe];const s2=P.ses.find(x=>x.ty!=='descanso'&&x!==s);__t.coEdit(s2.id,{st:'skip'});
     const x=__t.coExtra({date:ymd(new Date()),ty:'tempo',min:40,rpe:5,env:'in'});const W=__t.coWeek(ymd(new Date(new Date().setDate(new Date().getDate()-((new Date().getDay()+6)%7)))));
     return {det,moved,want:ymd(nd),done,skip:__t.coSt(s2,{}),x:[x.x,x.st,x.env,x.done.min],extra:W.extra.some(e=>e.id===x.id),rides:__t.load().length,stored:JSON.parse(localStorage.getItem('salidas-bici-entrenador')).plan.ses.length===P.ses.length}},ymdJS);
   t.eq(r.det,'det',0,'salida del día = realizada');t.eq(r.moved,[r.want,50,true,r.moved[3]]);t.eq(r.done,['done',55,6]);t.eq(r.skip,'skip');t.eq(r.x,[true,'done','in',40]);t.ok(r.extra,'cuenta como fuera de plan en la semana');
   t.ok(r.stored,'guardado en salidas-bici-entrenador')}},
 {name:'conversación: reglas locales rotuladas, contexto y datos; proveedor de IA configurable con respaldo local',
  setup:async p=>{await p.route('https://ia.prueba/ok',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({text:'Respuesta generada con tus datos.'})}));
    await p.route('https://ia.prueba/mal',r=>r.fulfill({status:500,headers:{'access-control-allow-origin':'*'},body:'x'}))},
  run:async(p,t)=>{await setup(p);
   const r=await E(p,async()=>{__t.coAccept(__t.coPlan('w8'));const Q=['¿Qué entrenamiento tengo mañana?','Hoy me siento cansado, ¿qué me recomiendas?','¿Estoy mejorando?','¿Estoy entrenando demasiado?','¿Estoy preparado para hacer 150 km?','¿Cómo puedo mejorar mis subidas?','¿Estoy recuperado de mi última salida?','¿Cómo va mi preparación para un brevet?','¿Qué debilidad debería trabajar?','¿Estoy mejorando mi resistencia?','Analiza mi última semana','¿Por qué estoy perdiendo rendimiento?','¿Cómo puedo mejorar mi velocidad en plano?','Quiero preparar un brevet de 200 km'];
     const loc=[];for(const q of Q){const m=await __t.coAsk(q);loc.push([m.k,m.src,m.ev.length])}
     __t.co.ai={mode:'endpoint',url:'https://ia.prueba/ok'};const ok=await __t.coAsk('¿Estoy mejorando?');__t.co.ai={mode:'endpoint',url:'https://ia.prueba/mal'};const bad=await __t.coAsk('¿Estoy mejorando?');
     __t.co.ai={mode:'endpoint',url:'https://ia.prueba/ok'};const al=await __t.coAsk('me mareo y tengo palpitaciones');const ctx=__t.coCtx(null);
     return {loc,ok:[ok.src,ok.txt,ok.ev.length],bad:[bad.src,!!bad.err],al:al.src,ctxKeys:Object.keys(ctx).join(','),noPts:!JSON.stringify(ctx).includes('pts'),saved:JSON.parse(localStorage.getItem('salidas-bici-entrenador')).chat.length}});
   t.eq(r.loc.map(x=>x[0]),['sesion','fatiga','tend','carga','listo','subidas','recup','brevet','debil','resis','semana','baja','vel','brevet'],0,'cada pregunta en su tema');
   t.ok(r.loc.every(x=>x[1]==='local'),'sin servicio: reglas locales');t.ok(r.loc.filter(x=>!['sesion'].includes(x[0])).every(x=>x[2]>=1),'cada conclusión con datos de respaldo: '+JSON.stringify(r.loc));
   t.eq(r.ok[0],'ia');t.eq(r.ok[1],'Respuesta generada con tus datos.');t.ok(r.ok[2]>=1,'IA también muestra los datos locales que respaldan');
   t.eq(r.bad,['local',true],0,'si falla el servicio responde la regla local y lo dice');t.eq(r.al,'local',0,'síntomas de alarma: siempre la regla de seguridad');
   t.eq(r.ctxKeys,'perfil,objetivo,datos,plan,analisisLocal');t.ok(r.noPts,'el contexto no lleva recorridos');t.ok(r.saved>=30,'conversación guardada')}},
 {name:'integridad: el entrenador no modifica las salidas ni otras preferencias',run:async(p,t)=>{await setup(p);
   const r=await E(p,async()=>{const b=JSON.stringify(__t.load()),carga=localStorage.getItem('salidas-bici-carga'),metas=localStorage.getItem('salidas-bici-metas');
     __t.coAccept(__t.coPlan('w12'));__t.coReport({kind:'fatiga',lvl:4});__t.coReviewRun(true);__t.co.props.filter(x=>x.st==='pend').forEach(x=>__t.coDecide(x.id,true));await __t.coAsk('Analiza mi última semana');
     __t.coExtra({ty:'res',min:30});__t.coOpen('res');for(const tab of ['cal','plan','prog','chat','goal','prof','res']){__t.coTab=tab;__t.coRender()}await new Promise(r=>setTimeout(r,300));
     const bk=await __t.buildBackup();return {same:JSON.stringify(__t.load())===b,carga:localStorage.getItem('salidas-bici-carga')===carga,metas:localStorage.getItem('salidas-bici-metas')===metas,bk:!!bk.data['salidas-bici-entrenador']}});
   t.ok(r.same,'salidas intactas');t.ok(r.carga&&r.metas,'preferencias de otros módulos intactas');t.ok(r.bk,'el entrenador viaja en el respaldo')}},
];
