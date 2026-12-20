/* BiciCleteam · Entrenador (Planificador de entrenamiento + Entrenador inteligente, una sola experiencia)
   Parte 1: datos del entrenador, perfil deportivo y análisis del ciclista. Docs: docs/ENTRENADOR.md
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md

   Reglas del módulo:
   · No hay una base deportiva propia: las salidas se leen SIEMPRE de perfActs()/load() (las mismas que Historial, Rendimiento,
     iGPSPORT, FIT/GPX). Edad, peso, FC máx. y FC en reposo viven en `prof` (salidas-bici-perfil) y el método y el umbral de
     zonas en `hzCfg` (salidas-bici-zonas): se leen y escriben ahí, no se copian.
   · En `salidas-bici-entrenador` (una clave de preferencias, va en el respaldo) solo se guarda lo que no existe en otro
     lugar: datos deportivos nuevos (estatura, experiencia, disponibilidad, objetivos, FTP), el objetivo con fecha, el plan
     (sesiones programadas y su seguimiento), los reportes de sensaciones, las propuestas y la conversación.
   · Nunca se inventa un dato: cada valor fisiológico lleva su origen (medido / estimado / por defecto / sin dato). */
const CO_K='salidas-bici-entrenador',CO_V=1;
const CO_DEF=()=>({v:CO_V,prof:{},goal:null,plan:null,reports:[],props:[],chat:[],ai:{mode:'local',url:''},rev:''});
function coRead(){try{const v=JSON.parse(localStorage.getItem(CO_K)||'null');if(v&&typeof v==='object'&&!Array.isArray(v)){const d=CO_DEF();
    return {...d,...v,prof:v.prof&&typeof v.prof==='object'?v.prof:{},ai:{...d.ai,...(v.ai||{})},plan:v.plan&&Array.isArray(v.plan.ses)?v.plan:null,
      reports:Array.isArray(v.reports)?v.reports:[],props:Array.isArray(v.props)?v.props:[],chat:Array.isArray(v.chat)?v.chat:[]}}}catch(e){}return CO_DEF()}
let co=coRead();
const coSave=()=>{co.chat=co.chat.slice(-80);co.reports=co.reports.slice(-80);co.props=co.props.slice(-40);try{localStorage.setItem(CO_K,JSON.stringify(co));return true}catch(e){return false}};
const coId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- catálogos ---------- */
const CO_EXP={a:'Menos de 1 año',b:'1 a 3 años',c:'3 a 5 años',d:'Más de 5 años'};
const CO_LVL={ini:'Inicial',int:'Intermedio',ava:'Avanzado',com:'Competitivo'};
const CO_TYPE={ruta:'Ruta',gravel:'Gravel',mtb:'MTB',larga:'Larga distancia / randonneur',indoor:'Indoor (rodillo)'};
const CO_GOALS={aer:'Mejorar resistencia aeróbica',vel:'Aumentar velocidad media',sub:'Mejorar capacidad de ascenso',pot:'Aumentar potencia',
  musc:'Mejorar resistencia muscular',larga:'Preparar recorridos de larga distancia',b200:'Preparar brevet de 200 km',b300:'Preparar brevet de 300 km',
  b400:'Preparar brevet de 400 km',b600:'Preparar brevet de 600 km',b1000:'Preparar brevet de 1000 km',gen:'Mejorar condición física general'};
const CO_BREVET={b200:200,b300:300,b400:400,b600:600,b1000:1000};
const CO_DAYS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],CO_D3=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
/* horas semanales de referencia por nivel (solo cuando no hay historial: se marca como estimado) y techo por nivel */
const CO_LVH={ini:[3,6],int:[5,9],ava:[7,12],com:[9,16]};
/* síntomas de alarma: ante cualquiera, el entrenador no recomienda entrenar */
const CO_SYM={pecho:'Dolor u opresión en el pecho',mareo:'Mareo, desmayo o visión borrosa',palp:'Palpitaciones o latidos irregulares',aire:'Falta de aire desproporcionada',
  fiebre:'Fiebre o malestar general',lesion:'Dolor agudo, hinchazón o dolor que empeora al pedalear'};
const CO_ALARM=['pecho','mareo','palp','aire','fiebre'];
const CO_MED='Esto es una orientación deportiva, no una indicación médica ni un diagnóstico.';

/* ---------- perfil deportivo ---------- */
/* perfil unido: lo del entrenador + lo compartido (prof, hzCfg), con el origen de cada dato */
function coAth(){const P=co.prof||{},src=hrMaxSrc();
  return {age:prof.age||0,kg:prof.kg||0,height:+P.height||0,exp:P.exp||'',lvl:P.lvl||'',types:Array.isArray(P.types)?P.types:[],
    days:Array.isArray(P.days)?P.days.filter(d=>d>=0&&d<=6):[],hrs:+P.hrs||0,long:+P.long||0,longDay:P.longDay!=null&&P.longDay!==''?+P.longDay:null,
    rest:Array.isArray(P.rest)?P.rest:[],g1:P.g1||'',g2:Array.isArray(P.g2)?P.g2:[],
    hrMax:prof.hrMax||0,hrMaxSrc:src==='medida'?'medido':src==='estimada'?'estimado':src==='defecto'?'por defecto':'sin dato',
    hrRest:prof.hrRest||0,hrRestSrc:prof.hrRest?'medido':'sin dato',lthr:+hzCfg.lthr||0,lthrSrc:+hzCfg.lthr?'medido':'sin dato',
    ftp:+P.ftp||0,ftpSrc:+P.ftp?(P.ftpSrc||'medido'):'sin dato',zones:hrZones(),zMethod:hzCfg.method}}
const coReady=()=>{const a=coAth();return !!(a.lvl&&a.days.length&&a.hrs)};
/* guarda el perfil: lo compartido va a su dueño (prof / hzCfg) con la misma regla que la pantalla Perfil */
function coSetProf(o){const P=co.prof=co.prof||{};
  ['height','exp','lvl','types','days','hrs','long','longDay','rest','g1','g2','ftp'].forEach(k=>{if(o[k]!==undefined)P[k]=o[k]});
  if(o.ftp!==undefined)P.ftpSrc=o.ftp?'medido':'';
  if(o.age!==undefined||o.kg!==undefined||o.hrMax!==undefined||o.hrRest!==undefined){
    const age=o.age!==undefined?+o.age||0:prof.age||0,own=o.hrMax!==undefined?+o.hrMax||0:(prof.hrSet?prof.hrMax:0);
    prof={...prof,age,kg:o.kg!==undefined?+o.kg||0:prof.kg||0,hrSet:!!own,hrMax:own||(age?Math.round(208-.7*age):0),hrRest:o.hrRest!==undefined?+o.hrRest||0:prof.hrRest||0,ftp:0};
    try{localStorage.setItem(PK,JSON.stringify(prof))}catch(e){}}
  if(o.lthr!==undefined){hzCfg.lthr=+o.lthr||0;hzSave()}
  return coSave()}
/* zona cardíaca (0…4) como texto con ppm si hay zonas configuradas; si no, por sensaciones (RPE) */
const CO_RPE=['2–3','3–4','5–6','7–8','9'];
function coHz(i,i2){const Z=hrZones(),b=i2!=null&&i2!==i?i2:null;
  if(!Z)return `Z${i+1}${b!=null?'–Z'+(b+1):''} por sensaciones (RPE ${CO_RPE[i]}${b!=null?' a '+CO_RPE[b]:''})`;
  const lo=Z[i].lo!=null?Z[i].lo:Math.round(Z[i].hi*.85),hi=Z[b!=null?b:i].hi;return `Z${i+1}${b!=null?'–Z'+(b+1):''} · ${lo}–${hi} ppm`}
/* zonas de potencia (Coggan, % FTP) solo con FTP ingresado */
const CO_PZ=[[0,.55],[.56,.75],[.76,.9],[.91,1.05],[1.06,1.2],[1.21,1.5]];
function coPz(i){const f=coAth().ftp;if(!f)return '';const [a,b]=CO_PZ[i];return `Z${i+1} potencia · ${Math.round(f*a)}–${Math.round(f*b)} W`}

/* ---------- análisis del ciclista (solo con salidas reales) ---------- */
const coMean=L=>L.length?L.reduce((a,b)=>a+b,0)/L.length:null;
function coSum(L){const o={n:L.length,km:0,h:0,up:0,long:0,v:null,hr:null,pw:null,cad:null};let mv=0,d=0,hs=0,hn=0,ps=0,pn=0,cs=0,cn=0;
  L.forEach(a=>{o.km+=a.dist/1000;o.h+=a.mov/3600;o.up+=a.up||0;o.long=Math.max(o.long,a.dist/1000);mv+=a.mov;d+=a.dist;
    if(a.hrAvg){hs+=a.hrAvg*a.mov;hn+=a.mov}if(a.pwAvg){ps+=a.pwAvg*a.mov;pn+=a.mov}if(a.cadAvg){cs+=a.cadAvg*a.mov;cn+=a.mov}});
  o.v=mv?d/mv*3.6:null;o.hr=hn?Math.round(hs/hn):null;o.pw=pn?Math.round(ps/pn):null;o.cad=cn?Math.round(cs/cn):null;return o}
function coAnalyze(){const S=(()=>{try{return perfActs().acts.filter(a=>a.ok)}catch(e){return []}})(),T=parseYmd(ymd(new Date())),day=k=>ymd(addD(T,k));
  const inR=(a,b)=>S.filter(x=>x.date>=a&&x.date<b),R=id=>load().find(x=>x.id===id);
  const w4=coSum(inR(day(-27),day(1))),p4=coSum(inR(day(-55),day(-27))),w1=coSum(inR(day(-6),day(1))),p1=coSum(inR(day(-13),day(-6)));
  const weeks=weeksIn(day(-7*11),day(1)).map(w=>{const e=ymd(addD(parseYmd(w),7));return {w,...coSum(S.filter(a=>a.date>=w&&a.date<e))}});
  const last=S[S.length-1]||null,daysSince=last?Math.round((T-parseYmd(last.date))/864e5):null;
  const long8=Math.max(0,...inR(day(-55),day(1)).map(a=>a.dist/1000)),longAll=Math.max(0,...S.map(a=>a.dist/1000));
  const cons=weeks.slice(-8).filter(w=>w.n>0).length;
  let tr=null;try{tr=trState()}catch(e){}
  /* intensidad de los últimos 28 días con las zonas del módulo 2 */
  let iz=null;try{const L=inR(day(-27),day(1)).map(a=>R(a.id)).filter(Boolean),h=hrZones()?hrAgg(L):null;if(h&&h.tot>=600)iz={z:h.z,tot:h.tot,with:h.with,without:h.without,low:(h.z[0]+h.z[1])/h.tot,mid:h.z[2]/h.tot,high:(h.z[3]+h.z[4])/h.tot}}catch(e){}
  /* eficiencia: km/h por pulsación (depende también del recorrido y del clima: solo apoya) */
  let eff=null;{const H=S.filter(a=>a.hrAvg&&a.mov>=600).map(a=>({d:a.date,e:a.dist/a.mov*3.6/a.hrAvg}));if(H.length>=6){const u=coMean(H.slice(-3).map(x=>x.e)),p=coMean(H.slice(-8,-3).map(x=>x.e));eff={u,p,ch:(u-p)/p*100,n:H.length}}}
  /* subidas: VAM medida (no estimada) de los últimos 120 días, primera mitad frente a la segunda */
  let clb=null;try{const L=inR(day(-119),day(1)),C=[];L.forEach(a=>{const r=R(a.id);if(!r||!r.act||!r.act.pts||r.act.pts.length<3)return;clForRide(r).forEach(c=>{if(c.vam&&!c.est&&c.gain>=30)C.push({d:a.date,vam:c.vam,gain:c.gain,len:c.len})})});
    if(C.length){const h=Math.floor(C.length/2),a1=coMean(C.slice(0,h).map(c=>c.vam)),a2=coMean(C.slice(h).map(c=>c.vam));clb={n:C.length,best:Math.max(...C.map(c=>c.vam)),avg:coMean(C.map(c=>c.vam)),ch:C.length>=4&&a1?(a2-a1)/a1*100:null}}}catch(e){}
  /* calidad de los datos disponibles */
  const r28=inR(day(-27),day(1)),q={n:S.length,hr:S.length?S.filter(a=>a.hrAvg).length/S.length:0,pw:S.filter(a=>a.pwAvg).length,cad:S.filter(a=>a.cadAvg).length,
    rpe:r28.length?r28.filter(a=>{const r=R(a.id);return r&&r.esf&&r.esf.rpe}).length/r28.length:0,igp:S.filter(a=>/igpsport|fit/i.test(a.src||'')).length};
  const upKm=w4.km?w4.up/w4.km:null;
  const vs=S.slice(-10).filter(a=>a.mov>=900).map(a=>a.dist/a.mov*3.6).sort((x,y)=>x-y),vMed=vs.length?vs[Math.floor(vs.length/2)]:null;
  return {S,T,w4,p4,w1,p1,weeks,last,daysSince,long8,longAll,cons,tr,iz,eff,clb,q,upKm,vMed,rep:coRep()}}
/* reportes de sensaciones de los últimos 7 días; el más reciente manda («me siento bien» cierra los anteriores) */
function coRep(){const lim=ymd(addD(parseYmd(ymd(new Date())),-7)),L=co.reports.filter(r=>r.date>=lim).sort((a,b)=>a.t-b.t),last=L[L.length-1]||null;
  return {L,last,alarm:!!(last&&last.alarm),sick:!!(last&&(last.kind==='enfermedad'||last.kind==='molestia')),fat:last&&last.kind==='fatiga'?last.lvl||3:0}}
function coReport(o){const sym=(o.sym||[]).filter(s=>CO_SYM[s]),r={id:coId(),t:Date.now(),date:ymd(new Date()),kind:o.kind||'bien',lvl:+o.lvl||0,sym,note:String(o.note||'').slice(0,300),
  alarm:sym.some(s=>CO_ALARM.includes(s))};co.reports.push(r);coSave();return r}
const coPct=v=>Math.round(v*100)+' %',kmT=v=>nf(v,v<100?1:0)+' km',hT=v=>nf(v,1).replace(',0','')+' h';
const coChg=(a,b)=>b?Math.round((a-b)/b*100):null;

/* ---------- conclusiones con sus datos de respaldo ---------- */
/* ¿estoy mejorando? velocidad, eficiencia (velocidad/pulso), VAM y volumen; cada indicio con su dato */
function coTrend(A){A=A||coAnalyze();const ev=[],up=[],dn=[];
  if(A.S.length<4||!A.p4.n)return {v:'insuf',t:'Todavía no hay historial suficiente para medir tu evolución (hacen falta salidas en las últimas 8 semanas).',ev:[`Salidas registradas: ${A.S.length}.`]};
  const dv=A.w4.v&&A.p4.v?(A.w4.v-A.p4.v)/A.p4.v*100:null;
  if(dv!=null){ev.push(`Velocidad media: ${nf(A.w4.v,1)} km/h en las últimas 4 semanas frente a ${nf(A.p4.v,1)} km/h en las 4 anteriores (${dv>=0?'+':''}${Math.round(dv)} %).`);if(dv>=2)up.push('velocidad');else if(dv<=-3)dn.push('velocidad')}
  if(A.eff){ev.push(`Velocidad por pulsación: ${A.eff.ch>=0?'+':''}${Math.round(A.eff.ch)} % en tus 3 últimas salidas con pulso frente a las 5 anteriores.`);if(A.eff.ch>=3)up.push('eficiencia');else if(A.eff.ch<=-5)dn.push('eficiencia')}
  if(A.clb&&A.clb.ch!=null){ev.push(`VAM medida en subidas: ${A.clb.ch>=0?'+':''}${Math.round(A.clb.ch)} % (${A.clb.n} subidas en 120 días).`);if(A.clb.ch>=3)up.push('subidas');else if(A.clb.ch<=-5)dn.push('subidas')}
  const dh=coChg(A.w4.h,A.p4.h);if(dh!=null){ev.push(`Horas: ${hT(A.w4.h)} frente a ${hT(A.p4.h)} (${dh>=0?'+':''}${dh} %).`);if(dh>=10)up.push('volumen');else if(dh<=-25)dn.push('volumen')}
  ev.push('Velocidad y pulso dependen también del recorrido, el viento y el calor: la tendencia es orientativa.');
  const v=up.length>dn.length&&up.length?'mejora':dn.length>up.length?'baja':'estable';
  const t=v==='mejora'?`Sí: hay señales de mejora en ${up.join(', ')}.`:v==='baja'?`Hay una baja en ${dn.join(', ')}. Revisa la carga, el descanso y las sensaciones antes de exigir más.`:'Tu rendimiento se mantiene estable en el último mes.';
  return {v,t,ev,up,dn}}
/* fortalezas y debilidades a partir de los datos */
function coSW(A){A=A||coAnalyze();const s=[],w=[],a=coAth();
  if(!A.S.length)return {s,w:[{t:'Sin salidas registradas: graba o importa tus salidas (iGPSPORT, FIT o GPX) para que el entrenador pueda analizarte.',ev:[],k:'datos'}]};
  if(A.cons>=6)s.push({t:'Regularidad',ev:[`Entrenaste en ${A.cons} de las últimas 8 semanas.`]});else if(A.cons<=3)w.push({k:'reg',t:'Regularidad',ev:[`Solo ${A.cons} de las últimas 8 semanas con salidas.`],fix:'Fija 2–3 días por semana y protégelos: la constancia rinde más que las salidas sueltas largas.'});
  if(A.long8>=100)s.push({t:'Resistencia de fondo',ev:[`Salida más larga en 8 semanas: ${kmT(A.long8)}.`]});else if(A.long8<50)w.push({k:'fondo',t:'Resistencia de fondo',ev:[`Salida más larga en 8 semanas: ${A.long8?kmT(A.long8):'ninguna'}.`],fix:'Una salida larga semanal en Z2, aumentando su duración ≤ 10 % por semana.'});
  if(A.upKm!=null){if(A.upKm>=12)s.push({t:'Práctica en subidas',ev:[`${Math.round(A.upKm)} m de desnivel por km en 4 semanas.`]});else if(A.upKm<5&&A.w4.km>20)w.push({k:'sub',t:'Poca práctica en subidas',ev:[`${nf(A.upKm,1)} m de desnivel por km en 4 semanas.`],fix:'Incluye una sesión semanal con subidas a ritmo sostenido.'})}
  if(A.clb&&A.clb.ch!=null&&A.clb.ch<=-5)w.push({k:'sub',t:'Rendimiento en subidas a la baja',ev:[`VAM ${Math.round(A.clb.ch)} % frente al período anterior.`],fix:'Revisa la fatiga primero; luego, repeticiones de subida de 4–6 min.'});
  if(A.iz){if(A.iz.low<.6)w.push({k:'int',t:'Poca intensidad suave',ev:[`Solo ${coPct(A.iz.low)} del tiempo con pulso en Z1–Z2 (28 días).`],fix:'Haz más suave la mayoría de las salidas (Z2) y reserva lo exigente para 1–2 sesiones.'});
    else if(A.iz.high<.03&&['vel','pot','sub'].includes(a.g1))w.push({k:'int',t:'Casi sin trabajo de intensidad',ev:[`${coPct(A.iz.high)} del tiempo en Z4–Z5 (28 días).`],fix:'Una sesión semanal de umbral o subidas, si tus sensaciones lo permiten.'});
    else s.push({t:'Distribución de intensidad',ev:[`${coPct(A.iz.low)} en Z1–Z2, ${coPct(A.iz.mid)} en Z3, ${coPct(A.iz.high)} en Z4–Z5 (28 días).`]})}
  else w.push({k:'datos',t:'Sin datos de pulso suficientes',ev:[`${coPct(A.q.hr)} de tus salidas tienen pulso${hrZones()?'':' y faltan tus zonas'}.`],fix:'Graba con pulsómetro (BLE o iGPSPORT) para medir la intensidad; mientras, el plan usa sensaciones (RPE) y evita la alta intensidad.'});
  if(A.eff&&A.eff.ch>=3)s.push({t:'Eficiencia aeróbica',ev:[`+${Math.round(A.eff.ch)} % de velocidad por pulsación.`]});
  return {s,w}}
/* ¿estoy preparado para N km? salida más larga reciente y volumen semanal frente al objetivo */
function coReadyFor(km,A){A=A||coAnalyze();km=+km||0;if(!km)return null;
  if(!A.S.length)return {v:'insuf',t:'Sin salidas registradas no puedo evaluar si estás preparado.',ev:[]};
  const L=A.long8,W=A.w4.km/4,ev=[`Salida más larga en las últimas 8 semanas: ${L?kmT(L):'ninguna'} (${Math.round(L/km*100)} % de ${km} km).`,`Promedio semanal de las últimas 4 semanas: ${kmT(W)}.`];
  if(A.tr)ev.push(`Carga y fatiga: ${TR_LV[A.tr.level][0]}.`);const tgt=km*.8;
  let v,t;if(L>=tgt&&W>=km*.5){v='si';t=`Sí, tus datos muestran base para ${km} km: ya hiciste ${kmT(L)} recientemente. Hazlo a ritmo controlado (Z2), comiendo y bebiendo desde el inicio.`}
  else if(L>=km*.55){const w=Math.max(1,Math.ceil(Math.log(tgt/Math.max(L,1))/Math.log(1.1)));v='cerca';t=`Estás cerca: con ${w} semana${w>1?'s':''} de salidas largas progresivas (≤ 10 % más cada semana) llegarías a ~${Math.round(tgt)} km, una base razonable para ${km} km.`}
  else{const w=Math.max(2,Math.ceil(Math.log(tgt/Math.max(L,20))/Math.log(1.1)));v='no';t=`Aún no: tu salida más larga reciente es ${L?kmT(L):'0 km'}. Para ${km} km conviene llegar antes a ~${Math.round(tgt)} km; calcula unas ${w} semanas de progresión gradual.`}
  if(A.tr&&A.tr.level==='fatiga'){t+=' Además hay señales de fatiga acumulada: primero recupera.';if(v==='si')v='cerca'}
  return {v,t,ev}}
/* ¿estoy recuperado? días desde la última salida, su exigencia, estado de carga y lo que reportaste */
function coRecov(A){A=A||coAnalyze();const ev=[],rp=A.rep;
  if(rp.alarm)return {v:'alarma',t:'Reportaste síntomas de alarma: no entrenes y consulta a un profesional de la salud.',ev:[`Reporte del ${rp.last.date}: ${rp.last.sym.map(s=>CO_SYM[s]).join(', ')}.`]};
  if(rp.sick)return {v:'no',t:rp.last.kind==='enfermedad'?'Reportaste que estás enfermo: descansa hasta sentirte bien y vuelve con salidas suaves.':'Reportaste una molestia: evita cargarla; si persiste o empeora, consulta a un profesional.',ev:[`Reporte del ${rp.last.date}${rp.last.note?': «'+rp.last.note+'»':''}.`]};
  if(!A.last)return {v:'insuf',t:'Sin salidas registradas: no hay carga reciente de la que recuperarse.',ev:[]};
  const r=load().find(x=>x.id===A.last.id),L=trLoad(r),rpe=L.esf&&L.esf.rpe,min=Math.round(A.last.mov/60);
  ev.push(`Última salida: ${A.last.date} (${A.daysSince===0?'hoy':A.daysSince===1?'ayer':'hace '+A.daysSince+' días'}), ${kmT(A.last.dist/1000)} en ${fmtDur(A.last.mov)}${rpe?', RPE '+rpe:''}.`);
  if(A.tr)ev.push(`Carga y fatiga: ${TR_LV[A.tr.level][0]}${A.tr.sig[0]?' — '+A.tr.sig[0].t:''}`);
  if(rp.fat)ev.push(`Fatiga reportada: ${rp.fat}/5 (${rp.last.date}).`);
  const hard=(rpe&&rpe>=7)||min>=180;let v;
  if((A.tr&&A.tr.level==='fatiga')||rp.fat>=4)v='no';else if(A.daysSince>=2||(A.daysSince===1&&!hard)||rp.last&&rp.last.kind==='bien'&&A.daysSince>=1)v='si';else v='parcial';
  const t=v==='si'?'Por tus datos, estás recuperado para entrenar según lo planificado.':v==='parcial'?'Recuperación parcial: tu última salida fue exigente y reciente. Hoy conviene algo suave (Z1–Z2) o descanso.':'Hay señales de fatiga: prioriza descanso o una salida muy suave hasta que mejoren tus sensaciones.';
  if(!rpe)ev.push('Sin RPE de la última salida: anótalo para afinar esta evaluación.');
  return {v,t,ev}}
