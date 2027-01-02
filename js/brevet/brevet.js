/* BiciCleteam · Modo brevet / salida larga PRO (módulo 9): datos y motor de cálculo
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md y docs/BREVET.md
   Reglas:
   · No graba ni conecta sensores: en vivo lee la grabación de la navegación (nav.rec) y los sensores existentes (sv).
   · Tiempos con el mismo motor de ritmo de la app (paceFor: tu velocidad aprendida por pendiente; phyV: física si faltan datos).
   · Salidas hechas con rideMetrics/rideS (motor único). No copia salidas: guarda solo el id (rideId / routeId).
   · Datos en localStorage «salidas-bici-brevet» (entra solo en el respaldo). Cada cifra lleva su origen: medido, calculado o estimado. */
const BR_K='salidas-bici-brevet';
const BR_DEF=()=>({v:1,list:[],active:null});
function brRead(){try{const x=JSON.parse(localStorage.getItem(BR_K)||'null');if(x&&Array.isArray(x.list))return {...BR_DEF(),...x}}catch(e){}return BR_DEF()}
let BR=brRead();
function brSave(){try{localStorage.setItem(BR_K,JSON.stringify(BR));return true}catch(e){toast('No se pudo guardar el brevet en el teléfono');return false}}
const brId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const brGet=id=>BR.list.find(b=>b.id===id)||null;

/* ---------- catálogos ---------- */
/* reglamento ACP/RM (Audax Club Parisien): velocidades mínima y máxima por tramo (km/h) y tiempos límite oficiales (h) */
const BR_ACP=[[0,200,34,15],[200,400,32,15],[400,600,30,15],[600,1000,28,11.428],[1000,1300,26,13.333]];
const BR_FIN={200:13.5,300:20,400:27,600:40,1000:75};
/* perfiles predefinidos: controles y descansos SUGERIDOS (los reales los define tu organizador) */
const BR_PRE={
  200:{ctl:[70,140,200],rest:[]},300:{ctl:[75,150,225,300],rest:[]},400:{ctl:[100,200,300,400],rest:[]},
  600:{ctl:[100,200,300,400,500,600],rest:[[400,150,true]]},1000:{ctl:[100,200,300,400,500,600,700,800,900,1000],rest:[[400,180,true],[700,180,true]]}};
const BR_LVL={suave:'Suave',moderado:'Moderado',exigente:'Exigente'};
const BR_TER={llano:'Llano',ondulado:'Ondulado',montana:'Montaña'};
const BR_COND={normal:'Normal',calor:'Calor',frio:'Frío',lluvia:'Lluvia',viento:'Viento'};
const BR_CTT={control:'Control',abasto:'Abastecimiento',agua:'Agua'};
/* alimentos: carbohidratos (g) y líquido (ml) por unidad. Valores típicos de etiqueta: ajústalos a los tuyos */
const BR_FOOD={gel:{n:'Gel',cho:25,ml:0},barra:{n:'Barra',cho:40,ml:0},compota:{n:'Compota',cho:20,ml:0},iso:{n:'Isotónica 500 ml',cho:30,ml:500},
  platano:{n:'Plátano',cho:25,ml:0},sandwich:{n:'Sándwich',cho:40,ml:0},gomitas:{n:'Gomitas (porción)',cho:30,ml:0},agua:{n:'Agua (bidón)',cho:0,ml:null}};
const BR_SC={cons:{n:'Conservador',k:.92,a:.07,st:6,nt:.92},real:{n:'Realista',k:1,a:.05,st:4,nt:.95},opt:{n:'Optimista',k:1.05,a:.03,st:2,nt:.97}};
function brNew(o){o=o||{};const km=+o.km||200,nom=BR_FIN[km]?km:null,pre=nom?BR_PRE[nom]:null;
  const B={id:brId(),name:o.name||(nom?`Brevet ${km} km`:`Salida larga ${km} km`),kind:o.kind||(nom?'brevet':'larga'),nom,km,up:+o.up||0,date:o.date||ymd(new Date(Date.now()+7*864e5)),time:o.time||'06:00',
    limitH:o.limitH??(nom?BR_FIN[nom]:null),spd:+o.spd||null,flat:null,stopMax:o.stopMax??null,level:'moderado',terrain:'ondulado',cond:'normal',temp:null,routeId:o.routeId||null,sport:'ruta',
    ctl:(pre?pre.ctl:[]).map(k=>({id:brId(),km:k,name:k===km?'Llegada':'Control (sugerido)',stop:k===km?0:10,type:'control'})),
    rest:(pre?pre.rest:[]).map(([k,m,s])=>({id:brId(),km:k,min:m,sleep:!!s,name:s?'Sueño (sugerido)':'Descanso'})),
    nut:{cho:null,fluid:null,freq:20,drink:15,bottles:2,bottleMl:750,items:['gel','barra','iso'],custom:[]},
    alerts:{sound:true,food:true,drink:true,plan:true,ctl:true},log:[],rideId:null,status:'plan',created:Date.now()};
  return B}

/* ---------- ACP: apertura y cierre de un control (minutos desde la partida) ---------- */
function brAcp(km,nom){let o=0,c=0;for(const [a,b,mx,mn] of BR_ACP){if(km<=a)break;const x=Math.min(km,b)-a;o+=x/mx;c+=x/mn}
  if(km<=60)c=km/20+1;if(nom&&BR_FIN[nom]&&km>=nom)c=BR_FIN[nom];return {open:Math.round(o*60),close:Math.round(c*60)}}

/* ---------- perfil de altura: de la ruta guardada o estimado con distancia, desnivel y terreno ---------- */
function brRoute(B){const r=B.routeId&&load().find(x=>x.id===B.routeId);return r||null}
function brProfile(B){const r=brRoute(B),D=(+B.km||0)*1000;let pts=null,src='estimado',ll=null;
  if(r){const S=(r.samples||[]).filter(p=>p.d!=null);
    if(S.length>10&&S.filter(p=>p.e!=null).length>S.length*.8)pts=S.map(p=>[p.d,p.e]);
    else if(r.track&&r.track.length>10&&r.track.filter(p=>p[2]!=null).length>r.track.length*.8){let d=0;pts=r.track.map((p,i)=>{if(i)d+=hav(r.track[i-1],p);return [d,p[2]]})}
    const t=r.track&&r.track[0];if(t)ll=[t[0],t[1]];if(pts){src='ruta';pts=pts.filter(p=>p[1]!=null)}}
  const n=Math.max(2,Math.round(D/100))+1,P=[];
  if(pts&&pts.length>1){const Dr=pts[pts.length-1][0]||1,k=D>0?D/Dr:1,H=grSm(pts.map(([d,e])=>({d,e}))),R=[];let j=0;
    for(let i=0;i<n;i++){const d=i/(n-1)*Dr;while(j<pts.length-2&&pts[j+1][0]<d)j++;const a=pts[j],b=pts[j+1],f=Math.max(0,Math.min(1,(d-a[0])/((b[0]-a[0])||1)));P.push([d*k,a[1]+(b[1]-a[1])*f]);R.push({d,e:P[i][1],es:H[j].es+(H[j+1].es-H[j].es)*f})}
    for(let it=0;it<2;it++)for(let i=1;i<P.length-1;i++)P[i][1]=(P[i-1][1]+P[i][1]+P[i+1][1])/3;
    P.forEach((p,i)=>p.push(gradeAtS(R,i)??0))}/* p[2]: pendiente con el criterio único de la app (elevation/grade.js) */
  else{const wl={llano:20,ondulado:8,montana:25}[B.terrain]||8,N=Math.max(1,Math.round(D/1000/wl)),A=(+B.up||0)/(2*N);
    for(let i=0;i<n;i++){const d=i/(n-1)*D;P.push([d,500+A*(1-Math.cos(2*Math.PI*N*d/(D||1)))])}const R=P.map(([d,e])=>({d,e}));P.forEach((p,i)=>p.push(gradeAtS(R,i)??0))}
  let up=0,dn=0;for(let i=1;i<P.length;i++){const x=P[i][1]-P[i-1][1];if(x>0)up+=x;else dn-=x}
  return {P,src,ll,up,dn,route:r}}

/* ---------- ritmo: tu velocidad aprendida por pendiente (medida) o física con la velocidad en plano ---------- */
function brPace(B){const sp=PHY[B.sport]?B.sport:'ruta',m=paceFor(sp)||paceFor('*'),mf=m&&m.v[3]?m.v[3]*3.6:null;
  const flat=+B.flat>=5?+B.flat:mf||SPORTS[sp].v;return {m,mf,flat,sp,src:+B.flat>=5?'ingresada':mf?'medida (tus salidas)':'estimada (sin salidas suficientes)'}}
function brV(g,Pc){if(Pc.m&&Pc.mf){const b=GB.findIndex((x,j)=>g>=x&&g<GB[j+1]),v=Pc.m.v[b];if(v!=null)return v*(Pc.flat/Pc.mf)}return phyV(g,Pc.flat,Pc.sp)}
const brFat=(h,a)=>1-a*Math.log(1+h/3);

/* ---------- planificador de tiempos: tramos, escenarios, controles y alertas ---------- */
function brEvents(B){const D=+B.km||0;const E=[...(B.ctl||[]).map(c=>({k:+c.km,min:+c.stop||0,t:'ctl',ref:c})),...(B.rest||[]).map(x=>({k:+x.km,min:+x.min||0,t:x.sleep?'sleep':'rest',ref:x}))].filter(e=>e.k>0&&e.k<=D+.01);
  return E.sort((a,b)=>a.k-b.k)}
function brStart(B){const d=parseYmd(B.date||ymd(new Date())),[h,m]=(B.time||'06:00').split(':').map(Number);d.setHours(h||0,m||0,0,0);return d}
function brPlan(B,sc){sc=BR_SC[sc]?sc:'real';const S=BR_SC[sc],Pr=brProfile(B),Pc=brPace(B),P=Pr.P,D=(+B.km||0),E=brEvents(B),t0=brStart(B);
  const L=D<=150?10:D<=400?20:25,cut=new Set();for(let k=L;k<D-1e-6;k+=L)cut.add(+k.toFixed(3));E.forEach(e=>{if(e.k<D-1e-6)cut.add(+e.k.toFixed(3))});
  const bounds=[0,...[...cut].sort((a,b)=>a-b),D];
  const sunC={},night=t=>{if(!Pr.ll)return false;const day=ymd(t);if(!(day in sunC))sunC[day]=sunTimes(parseYmd(day),Pr.ll[0],Pr.ll[1]);const s=sunC[day];return !!s&&(t<s.rise||t>s.set)};
  let mov=0,el=0,ei=0,stops=0,short=0,nightS=0;const cumK=[[0,0,0]],segs=[];let si=0,seg=null;
  const open=i=>({a:bounds[i],b:bounds[i+1],up:0,dn:0,mov:0,el0:el,e0:null});seg=open(0);
  for(let i=1;i<P.length;i++){const dk=(P[i][0]-P[i-1][0])/1000,km=P[i][0]/1000;if(dk<=0)continue;const g=Math.max(-20,Math.min(20,(P[i-1][2]+P[i][2])/2));
    const nt=night(new Date(t0.getTime()+el*1000));let v=brV(g,Pc)*S.k*brFat(mov/3600,S.a)*(nt?S.nt:1);v=Math.max(1,v);
    const dt=dk*1000/v;mov+=dt;el+=dt*(1+S.st/60);short+=dt*S.st/60;if(nt)nightS+=dt;const x=P[i][1]-P[i-1][1];if(x>0)seg.up+=x;else seg.dn-=x;seg.mov+=dt;if(seg.e0==null)seg.e0=P[i-1][1];
    while(si<bounds.length-1&&km>=bounds[si+1]-1e-6){seg.el=el-seg.el0;seg.arr=el;seg.e1=P[i][1];
      /* detenciones planificadas en este kilómetro */
      while(ei<E.length&&E[ei].k<=bounds[si+1]+1e-6){el+=E[ei].min*60;stops+=E[ei].min*60;ei++}
      seg.dep=el;segs.push(seg);si++;if(si<bounds.length-1)seg=open(si);else break}
    if(i%5===0||i===P.length-1)cumK.push([km,mov,el])}
  segs.forEach(s=>{s.dist=s.b-s.a;s.v=s.mov>0?s.dist/(s.mov/3600):0;s.g=s.dist>0?((s.e1??s.e0)-s.e0)/(s.dist*1000)*100:0;const upk=s.up/Math.max(.1,s.dist);
    s.lvl=upk>=15||s.g>=4?'alta':upk>=6||s.g>=1.5?'media':'baja';s.eta=new Date(t0.getTime()+s.arr*1000);s.late=s.b>D*.6;
    s.eff=s.lvl==='alta'?'Subida: cadencia ágil y no más allá de Z3 (pulso de tempo); lo que gastes aquí falta al final':s.lvl==='media'?'Ondulado: Z2 constante, sube sin cambiar de ritmo':'Llano: Z2 (resistencia), ritmo cómodo para comer y beber';
    if(s.late&&s.lvl!=='baja')s.eff+='. Ya llevas más de la mitad: regula, no recuperes tiempo en subida'});
  const total=el,lim=+B.limitH>0?B.limitH*3600:null,end=new Date(t0.getTime()+total*1000);
  const longStop=km=>E.filter(e=>e.k<=km&&e.min>=20).sort((a,b)=>b.min-a.min)[0];
  const at=km=>{let j=0;while(j<cumK.length-2&&cumK[j+1][0]<km)j++;const a=cumK[j],b=cumK[j+1]||a,f=b[0]>a[0]?Math.max(0,Math.min(1,(km-a[0])/(b[0]-a[0]))):0;return {mov:a[1]+(b[1]-a[1])*f,el:a[2]+(b[2]-a[2])*f}};
  /* tabla de controles: llegada, salida, detención, acumulado, restante y apertura/cierre ACP */
  const ctl=(B.ctl||[]).filter(c=>+c.km>0&&+c.km<=D+.01).slice().sort((a,b)=>a.km-b.km).map(c=>{const sg=segs.find(s=>Math.abs(s.b-c.km)<1e-3);const arr=sg?sg.arr:at(+c.km).el,stop=(+c.stop||0)*60;
    const acp=B.kind==='brevet'?brAcp(+c.km,B.nom):null;return {c,km:+c.km,arr,dep:arr+stop,stop,left:D-c.km,acp,late:acp?arr>acp.close*60:false,early:acp?arr<acp.open*60:false}});
  const alerts=[];if(lim&&total>lim){const ls=longStop(D);alerts.push({lv:'x',t:`En el escenario ${S.n.toLowerCase()} terminarías ${brDur(total-lim)} después del tiempo límite (${brDur(lim)}).`+(ls?` Acorta la detención del km ${nf(ls.k,0)} (${ls.min} min).`:'')})}
  else if(lim&&lim-total<30*60)alerts.push({lv:'w',t:`Margen muy justo: ${brDur(lim-total)} antes del límite.`});
  ctl.forEach((r,i)=>{if(r.late){const prev=longStop(r.km-.01);
    alerts.push({lv:'x',t:`Llegarías al km ${nf(r.km,0)} después de su cierre (${brClock(t0,r.acp.close*60)}).`+(prev?` Acorta la detención del km ${nf(prev.k,0)} (${prev.min} min).`:'')})}
    else if(r.early)alerts.push({lv:'w',t:`Llegarías al km ${nf(r.km,0)} antes de que abra (${brClock(t0,r.acp.open*60)}): tendrías que esperar.`})});
  const stopsAll=stops+short;if(+B.stopMax>0&&stopsAll>B.stopMax*60)alerts.push({lv:'w',t:`Detenciones previstas ${brDur(stopsAll)}: más que tu máximo (${brDur(B.stopMax*60)}).`});
  const req=+B.spd>0?D/(+B.spd):null;if(req&&mov/3600>req*1.03)alerts.push({lv:'w',t:`Tu velocidad objetivo (${nf(+B.spd,1)} km/h en movimiento) es más alta que la de este escenario (${nf(D/(mov/3600),1)} km/h).`});
  return {sc,n:S.n,segs,ctl,mov,el:total,stops,short,total,t0,end,lim,margin:lim?lim-total:null,at,alerts,Pc,Pr,nightS,avg:mov>0?D/(mov/3600):0}}
function brDur(s){s=Math.max(0,Math.round(s/60));const h=Math.floor(s/60),m=s%60;return h?`${h} h ${pad(m)} min`:`${m} min`}
function brClock(t0,s){const d=new Date(t0.getTime()+s*1000),days=Math.floor((parseYmd(ymd(d))-parseYmd(ymd(t0)))/864e5);return hmT(d)+(days>0?` (+${days} d)`:'')}
/* descanso y sueño: cómo cambia la llegada con distintas estrategias (escenario realista) */
function brSleepScen(B){const base={...B,rest:(B.rest||[]).filter(r=>!r.sleep)},mid=Math.round((+B.km||0)*.6/10)*10,mk=(n,rest)=>{const p=brPlan({...base,rest},'real');return {n,total:p.total,margin:p.margin,end:p.end}};
  const out=[mk('Sin dormir',base.rest)];if((B.rest||[]).some(r=>r.sleep))out.push(mk('Tu plan de sueño',B.rest));
  out.push(mk(`Siesta de 30 min (km ${mid})`,[...base.rest,{km:mid,min:30,sleep:true}]),mk(`Dormir 90 min (km ${mid})`,[...base.rest,{km:mid,min:90,sleep:true}]),mk(`Dormir 3 h (km ${mid})`,[...base.rest,{km:mid,min:180,sleep:true}]));return out}

/* ---------- alimentación e hidratación (recomendaciones ajustables, no indicaciones médicas) ---------- */
function brKg(){return typeof prof==='object'&&prof.kg>=30&&prof.kg<=200?+prof.kg:null}
function brExp(){try{const A=perfActs().acts.filter(a=>a.ok);return A.reduce((m,a)=>Math.max(m,a.mov/3600),0)}catch(e){return 0}}
function brNut(B,p){p=p||brPlan(B,'real');const N=B.nut||{},sleepS=brEvents(B).filter(e=>e.t==='sleep').reduce((a,e)=>a+e.min*60,0),awH=Math.max(0,(p.total-sleepS)/3600),movH=p.mov/3600;
  const T=B.temp!=null&&B.temp!==''?{v:+B.temp,src:'ingresada'}:{v:{calor:30,frio:8}[B.cond]??20,src:'estimada por la condición'};
  let cho=movH<1.5?30:movH<2.5?45:{suave:50,moderado:60,exigente:70}[B.level]||60,choSrc='calculada (duración e intensidad)';const exp=brExp(),notes=[];
  if(cho>60&&exp<4){cho=60;notes.push('Tu salida más larga registrada dura menos de 4 h: parte con 60 g/h y entrena el estómago antes de subir.')}
  if(+N.cho>0&&+N.cho<cho){cho=+N.cho;choSrc='tu tolerancia'}else if(+N.cho>0){choSrc='calculada (dentro de tu tolerancia)'}
  const tf=T.v<10?400:T.v<20?500:T.v<25?600:T.v<30?750:900,kg=brKg(),wf=kg?Math.max(.85,Math.min(1.2,kg/70)):1;
  let ml=Math.round(tf*wf*(B.level==='exigente'?1.1:1)/10)*10,mlSrc=kg?'estimada (temperatura y peso)':'estimada (temperatura; sin peso en el Perfil)';if(+N.fluid>0){ml=+N.fluid;mlSrc='ingresada por ti'}
  const naL=T.v>=25||B.cond==='calor'||B.level==='exigente'?700:500,na=Math.round(ml*naL/1000);
  const cap=(+N.bottles||0)*(+N.bottleMl||0),autH=ml>0?cap/ml:0,freq=+N.freq||20,per=Math.round(cho*freq/60);
  const totCho=Math.round(cho*awH),totMl=Math.round(ml*awH/100)*100,items=(N.items||[]).map(k=>brFoodOf(B,k)).filter(x=>x&&x.cho>0);
  const mix=items.length?items.map(f=>({f,n:Math.ceil(totCho/items.length/f.cho)})):[];
  /* tramos entre puntos de relleno (controles, abastecimientos, agua y descansos) */
  const pts=[{km:0,el:0,n:'Partida'},...brEvents(B).map(e=>({km:e.k,el:p.at(e.k).el,n:e.ref.name||BR_CTT[e.ref.type]||'Descanso'}))].filter((x,i,a)=>i===0||x.km>a[i-1].km+.01);
  if(pts[pts.length-1].km<(+B.km||0)-.01)pts.push({km:+B.km,el:p.total,n:'Llegada'});
  const legs=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],h=Math.max(0,(b.el-a.el)/3600);
    legs.push({a,b,h,cho:Math.round(cho*h),ml:Math.round(ml*h/50)*50,refill:cap>0&&ml*h>cap,need:cap>0?Math.ceil(ml*h/cap*10)/10:null})}
  const alerts=legs.filter(l=>l.refill).map(l=>({lv:'w',t:`Entre el km ${nf(l.a.km,0)} y el ${nf(l.b.km,0)} pasan ${brDur(l.h*3600)} y tus bidones alcanzan ${brDur(autH*3600)}: busca dónde rellenar.`}));
  if(cap<=0)alerts.push({lv:'w',t:'Indica cuántos bidones llevas para calcular dónde rellenar.'});
  return {cho,choSrc,ml,mlSrc,na,naL,T,freq,per,totCho,totMl,awH,cap,autH,mix,legs,alerts,notes,drink:+N.drink||15}}
function brFoodOf(B,k){if(BR_FOOD[k])return {id:k,...BR_FOOD[k],ml:k==='agua'?+((B.nut||{}).bottleMl)||750:BR_FOOD[k].ml};const c=((B.nut||{}).custom||[]).find(x=>x.id===k);return c?{id:c.id,n:c.n,cho:+c.cho||0,ml:+c.ml||0,own:true}:null}

/* ---------- fatiga estimada (no es una medición fisiológica) ---------- */
function brFatigue(pts,p,B,win){const S=pts&&pts.length>30?rideS(pts):null;if(!S)return null;const n=S.length,t0=S[0].t,tN=S[n-1].t,H=(tN-t0)/3600;if(H<.5)return {score:null,lv:'—',ev:['Aún no hay suficiente tiempo de actividad para estimarla.'],H};
  win=win||Math.min(3600,(tN-t0)/4);const A=S.filter(x=>x.t-t0>=600&&x.t-t0<=600+win),Z=S.filter(x=>tN-x.t<=win);
  const ix=new Map(S.map((x,i)=>[x,i])),flatOf=W=>W.filter(x=>{if(!(x.v>8))return false;const g=gradeAtS(S,ix.get(x));return g!=null&&Math.abs(g)<2.5});
  const avg=(W,f)=>{const v=W.map(f).filter(x=>x!=null&&x>0);return v.length>20?v.reduce((a,b)=>a+b,0)/v.length:null};
  const fa=flatOf(A),fz=flatOf(Z),ph=W=>W.filter(x=>hrValid(x.hr)).map(x=>({o:x.v,h:x.hr,w:1})),pa=ph(fa),pz=ph(fz),dr=pa.length>20&&pz.length>20?dcDrift(pa,pz):null,drift=dr?dr.pct:null;/* misma fórmula que la ficha de la salida (decoupling.js) */
  const c1=avg(A,x=>x.cad),c2=avg(Z,x=>x.cad),cdrop=c1&&c2?(c1-c2)/c1*100:null,v1=avg(fa,x=>x.v),v2=avg(fz,x=>x.v),vdrop=v1&&v2?(v1-v2)/v1*100:null;
  const lim=(B&&+B.limitH>0?B.limitH:p?p.total/3600:H*2)||1;let sc=Math.min(45,H/lim*45),ev=[`${nf(H,1)} h de actividad (${Math.round(H/lim*100)} % del tiempo ${B&&+B.limitH>0?'límite':'previsto'}).`];
  if(drift!=null){sc+=Math.max(0,drift)*1.5;ev.push(`Pulso para la misma velocidad en plano: ${drift>0?'+':''}${nf(drift,1)} % de desacople (más pulso por km/h = más fatiga).`)}else ev.push('Sin pulso: no se mide el desacople pulso/velocidad.');
  if(cdrop!=null){sc+=Math.max(0,cdrop)*1.2;ev.push(`Cadencia ${cdrop>0?'baja':'sube'} ${nf(Math.abs(cdrop),1)} % (${Math.round(c1)} → ${Math.round(c2)} rpm).`)}else ev.push('Sin sensor de cadencia.');
  if(vdrop!=null){sc+=Math.max(0,vdrop-5);ev.push(`Velocidad en plano ${vdrop>0?'cae':'sube'} ${nf(Math.abs(vdrop),1)} % (${nf(v1,1)} → ${nf(v2,1)} km/h).`)}
  sc=Math.round(Math.max(0,Math.min(100,sc)));const lv=sc<35?'Baja':sc<65?'Moderada':'Alta';
  const rec=lv==='Alta'?'Detente 15–20 min: come, bebe y estira. Si tienes sueño o te cuesta mantener la línea, duerme 20 min antes de seguir.':lv==='Moderada'?'Baja un poco el ritmo y aprovecha el próximo control para comer algo sólido (5–10 min).':'Vas bien: mantén el ritmo y la alimentación.';
  return {score:sc,lv,ev,rec,H,drift,cdrop,vdrop}}

/* ---------- preparación (reglas locales; listo para el futuro Entrenador IA) ---------- */
function brReady(B){const D=+B.km||0,T=Date.now(),A=(()=>{try{return perfActs().acts.filter(a=>a.ok)}catch(e){return []}})(),ago=d=>T-d*864e5;
  const L16=A.filter(a=>a.t0>=ago(112)),L8=A.filter(a=>a.t0>=ago(56)),lng=L16.reduce((m,a)=>Math.max(m,a.dist/1000),0),lngH=L16.reduce((m,a)=>Math.max(m,a.mov/3600),0),wk=L8.reduce((s,a)=>s+a.dist/1000,0)/8,up8=L8.reduce((s,a)=>s+(a.up||0),0);
  const needL=Math.min(D*.6,300),needW=Math.min(D*.3,250),ev=[`Salida más larga (16 semanas): ${nf(lng,0)} km en ${nf(lngH,1)} h · referencia ${nf(needL,0)} km.`,`Volumen medio (8 semanas): ${nf(wk,0)} km/semana · referencia ${nf(needW,0)} km.`,`Desnivel acumulado (8 semanas): ${Math.round(up8)} m.`];
  if(!A.length)return {v:'sin',t:'Sin salidas registradas: no se puede evaluar tu preparación.',ev:['Graba o importa tus salidas (iGPSPORT, FIT o GPX).'],rec:[]};
  const v=lng>=needL&&wk>=needW?'si':lng>=needL*.75&&wk>=needW*.75?'cerca':'no';
  const rec=[];if(lng<needL)rec.push(`Antes del evento, haz al menos una salida de ${nf(needL,0)} km con la comida y el equipo del brevet.`);if(wk<needW)rec.push(`Sube tu volumen de a poco (no más de 10 % por semana) hacia ${nf(needW,0)} km/semana.`);
  rec.push('Ritmo: los primeros 50 km no vayas más rápido que el escenario realista; el tiempo se gana en los controles cortos, no en las subidas.');if(D>=400)rec.push('Planifica dónde dormir antes de salir y prueba la siesta de 20 min en un entrenamiento largo.');
  return {v,t:{si:'Tu historial respalda esta distancia.',cerca:'Estás cerca: tu historial casi alcanza lo recomendado.',no:'Tu historial todavía está lejos de esta distancia.'}[v],ev,rec}}
/* contexto agregado para un servicio de IA futuro (no hay ninguno conectado: la app usa las reglas locales de arriba) */
function brCoachCtx(B){const p=brPlan(B,'real'),n=brNut(B,p);return {brevet:{km:B.km,up:B.up,limitH:B.limitH,kind:B.kind},plan:{h:+(p.total/3600).toFixed(2),mov:+(p.mov/3600).toFixed(2),avg:+p.avg.toFixed(1),margin:p.margin},nut:{cho:n.cho,ml:n.ml},ready:brReady(B),provider:null}}

/* ---------- en vivo: lee la navegación; los registros (comida, bebida, controles) quedan en el teléfono al instante ---------- */
const brLive=()=>{const B=BR.active&&brGet(BR.active);return B&&B.status==='live'&&typeof nav!=='undefined'&&nav?B:null};
let brLP=null,brLPk='';
function brLivePlan(B){const k=B.id+':'+JSON.stringify([B.km,B.ctl,B.rest,B.date,B.time,B.flat,B.level,B.routeId]);if(k!==brLPk){brLPk=k;brLP=brPlan({...B,date:ymd(new Date(nav.rec.startT)),time:hmT(new Date(nav.rec.startT))},'real')}return brLP}
function brNow(B){const r=nav.rec,p=brLivePlan(B),km=(nav.free?r.dist:nav.d)/1000,now=Date.now(),el=(now-r.startT)/1000,a=p.at(km);
  const k=km>=5&&a.mov>0?Math.max(.6,Math.min(1.6,r.moving/a.mov)):1,remMov=Math.max(0,p.mov-a.mov)*k,remStop=Math.max(0,(p.total-p.mov)-(a.el-a.mov)),eta=new Date(now+(remMov+remStop)*1000);
  const diff=el-a.el,nx=p.ctl.find(c=>c.km>km+.2)||null,nb=nx?p.at(nx.km):null,nxEta=nx?new Date(now+((nb.mov-a.mov)*k+Math.max(0,(nb.el-nb.mov)-(a.el-a.mov)))*1000):null;
  const seg=p.segs.find(s=>km<s.b)||p.segs[p.segs.length-1],nseg=p.segs[p.segs.indexOf(seg)+1]||null,L=B.log||[];
  const lastF=[...L].reverse().find(x=>x.type==='food'),lastD=[...L].reverse().find(x=>x.type==='drink'),N=brNut(B,p);
  const cho=L.filter(x=>x.type==='food'||x.type==='drink').reduce((s,x)=>s+(+x.cho||0),0),ml=L.filter(x=>x.type==='drink'||x.type==='food').reduce((s,x)=>s+(+x.ml||0),0);
  const fBase=lastF?lastF.t:r.startT,dBase=lastD?lastD.t:r.startT;
  return {B,p,km,el,diff,eta,nx,nxEta,nxClose:nx&&nx.acp?new Date(r.startT+nx.acp.close*60000):null,seg,nseg,cho,ml,choGoal:Math.round(N.cho*el/3600),mlGoal:Math.round(N.ml*el/3600),N,
    nextF:new Date(fBase+N.freq*60000),nextD:new Date(dBase+N.drink*60000),sinceF:(now-fBase)/1000,pct:Math.min(100,km/(+B.km||1)*100),left:Math.max(0,(+B.km||0)-km)}}
function brLog(type,o){const B=BR.active&&brGet(BR.active);if(!B)return null;const km=typeof nav!=='undefined'&&nav?(nav.free?nav.rec.dist:nav.d)/1000:null;
  const e={t:Date.now(),type,km:km!=null?Math.round(km*10)/10:null,...o};B.log=B.log||[];B.log.push(e);brSave();return e}
let brAl={};
function brAlert(B,key,txt,every){const now=Date.now();if(brAl[key]&&now-brAl[key]<(every||600)*1000)return;brAl[key]=now;vib([120,80,120]);toast(txt);if(B.alerts&&B.alerts.sound){say(txt);try{cue('food')}catch(e){}}}
/* se llama desde la navegación con cada posición (sin temporizador propio) */
function brTick(){const B=brLive();if(!B||nav.rec.hold)return;let X;try{X=brNow(B)}catch(e){return}const A=B.alerts||{};
  if(A.food&&Date.now()>=X.nextF.getTime())brAlert(B,'food',`Brevet: come unos ${X.N.per} g de carbohidratos`,X.N.freq*60);
  if(A.drink&&Date.now()>=X.nextD.getTime())brAlert(B,'drink','Brevet: toma unos sorbos',X.N.drink*60);
  if(A.plan&&X.km>10&&X.diff>20*60)brAlert(B,'plan',`Vas ${Math.round(X.diff/60)} minutos atrás del plan`,1800);
  if(A.ctl&&X.nx&&X.nxClose&&X.nxEta&&X.nxClose-X.nxEta<30*60000)brAlert(B,'ctl',`Ojo: llegarías al control del km ${nf(X.nx.km,0)} con menos de 30 minutos antes de su cierre`,900);
  brCopilot(B,X,A)}
/* Copiloto del brevet (docs/COPILOTO.md, etapa E): lee el plan que ya calcula brNow, no calcula nada nuevo.
   - Próximo control: a 5 km («El control del km 100 está a 5 kilómetros. Llegas a las 13:20 y el control cierra a las 15:40») y al llegar (500 m).
   - Estado cada 25 km: km recorridos, adelanto o atraso respecto del plan y llegada estimada.
   Cada aviso una sola vez por control o tramo (brAl se reinicia al iniciar el brevet). */
function brCopilot(B,X,A){const nx=X.nx;
  if(A.ctl&&nx){const to=nx.km-X.km,fin=nx.km>=(+B.km||0)-.01,Lb=fin?'La llegada':'El control del km '+nf(nx.km,0);
    if(to<=5&&to>1.5)brAlert(B,'c5:'+nx.km,`${Lb} está a ${Math.round(to)} kilómetros. Llegas a las ${hmT(X.nxEta)}${X.nxClose?' y el control cierra a las '+hmT(X.nxClose):''}.`,1e9);
    else if(to<=.5&&!fin)brAlert(B,'c0:'+nx.km,`Llegas al control del km ${nf(nx.km,0)}. El plan tiene ${Math.round(nx.stop/60)} minutos de detención.`,1e9)}
  if(A.plan){const n=Math.floor(X.km/25);if(n>=1&&X.left>2){const d=Math.round(X.diff/60),st=Math.abs(d)<3?'vas según el plan':d>0?`vas ${d} minutos atrás del plan`:`vas ${-d} minutos adelante del plan`;
    brAlert(B,'st:'+n,`Brevet: kilómetro ${n*25} de ${nf(+B.km||0,0)}, ${st}. Llegada estimada ${hmT(X.eta)}.`,1e9)}}}
/* al guardar la salida grabada en vivo queda unida al brevet (solo el id) */
function brSaved(id){const B=BR.active&&brGet(BR.active);if(!B||B.status!=='live')return;B.rideId=id;B.status='done';BR.active=null;brSave();
  /* el perfil «Brevet» del ciclocomputador era solo para esta salida: vuelve el que tenías guardado */
  if(typeof ccCfg==='object'&&ccCfg.prof==='brevet'){let pf='vivo';try{pf=JSON.parse(localStorage.getItem(CCK)||'{}').prof||'vivo'}catch(e){}ccCfg.prof=pf==='brevet'?'vivo':pf}}
function brStartLive(B){B.status='live';BR.active=B.id;B.liveT=Date.now();brAl={};brSave()}

/* ---------- planificado vs real e informe post-salida (salida hecha: grabada o importada de iGPSPORT/FIT/GPX) ---------- */
function brReport(B,r){r=r||(B.rideId&&load().find(x=>x.id===B.rideId));if(!r||!r.done||!r.act||!(r.act.pts||[]).length)return null;const A=r.act,M=rideMetrics(r),S=rideS(A.pts,A.dist);if(!M||S.length<2)return null;
  const t0r=S[0].t,dmax=S[S.length-1].d/1000;
  /* hora de paso por un km: si entre dos puntos hubo una parada (salto de tiempo), se pasó al llegar, no a mitad de la parada */
  const tAt=km=>{const d=km*1000;let lo=0,hi=S.length-1;if(d>=S[hi].d)return S[hi].t-t0r;while(hi-lo>1){const m=(lo+hi)>>1;if(S[m].d<d)lo=m;else hi=m}const a=S[lo],b=S[hi],f=(d-a.d)/((b.d-a.d)||1),dt=b.t-a.t;
    return (dt>30?Math.min(b.t,a.t+(d-a.d)/Math.max(1,(a.v||20)/3.6)):a.t+dt*f)-t0r};
  const movB=(a,b)=>{let m=0;for(let i=1;i<S.length;i++){const p=S[i],q=S[i-1];if(q.d<a*1000||p.d>b*1000)continue;const dt=p.t-q.t,ds=p.d-q.d;if(dt>0&&dt<=30&&ds/dt>=.8)m+=dt}return m};
  const start=new Date((A.start||t0r*1000)),p=brPlan({...B,date:ymd(start),time:hmT(start)},'real');
  const segs=p.segs.filter(s=>s.a<dmax-.5).map(s=>{const b=Math.min(s.b,dmax),el=tAt(b)-tAt(s.a),pl=s.arr-s.el0,mv=movB(s.a,b);return {s,b,el,pl,d:el-pl,mv,v:mv>0?(b-s.a)/(mv/3600):null}});
  const ctl=p.ctl.filter(c=>c.km<=dmax+.5).map(c=>({c,real:tAt(c.km),plan:c.arr,close:c.acp?c.acp.close*60:null}));
  const L=B.log||[],N=brNut(B,p),fc=L.filter(x=>x.type==='food'||x.type==='drink'),cho=fc.reduce((s,x)=>s+(+x.cho||0),0),ml=fc.reduce((s,x)=>s+(+x.ml||0),0);
  /* el plan se compara hasta la distancia hecha: una salida incompleta no se mide contra el recorrido entero */
  const pk=p.at(Math.min(dmax,+B.km||dmax)),full=dmax>=(+B.km||0)*.97,okLim=full&&(!(+B.limitH>0)||M.elapsed<=B.limitH*3600);
  const hrs=M.elapsed/3600,stopR=Math.max(0,M.elapsed-M.moving),stopP=pk.el-pk.mov,fat=brFatigue(A.pts,p,B);
  const lost=segs.filter(x=>x.d>5*60).sort((a,b)=>b.d-a.d).slice(0,2),won=segs.filter(x=>x.d<-5*60).sort((a,b)=>a.d-b.d).slice(0,2);
  const C=[],G=[],I=[];
  if(!full)C.push(`Recorriste ${nf(dmax,1)} de ${nf(+B.km||0,0)} km: el informe compara hasta ese punto.`);
  else if(+B.limitH>0)(okLim?G:I).push(okLim?`Terminaste dentro del límite con ${brDur(B.limitH*3600-M.elapsed)} de margen.`:`Terminaste ${brDur(M.elapsed-B.limitH*3600)} después del límite.`);
  if(Math.abs(M.elapsed-pk.el)>15*60)C.push(`Tiempo ${brDur(M.elapsed)} frente a ${brDur(pk.el)} planificado para esa distancia (${M.elapsed>pk.el?'+':'−'}${brDur(Math.abs(M.elapsed-pk.el))}).`);
  if(stopR>stopP+20*60)I.push(`Detenciones: ${brDur(stopR)} reales frente a ${brDur(stopP)} previstas. Es el tiempo más fácil de recuperar.`);else if(stopR<stopP-10*60)G.push(`Detenciones más cortas que lo previsto (${brDur(stopR)} frente a ${brDur(stopP)}).`);
  lost.forEach(x=>I.push(`Perdiste ${brDur(x.d)} entre el km ${nf(x.s.a,0)} y el ${nf(x.b,0)}${x.s.lvl==='alta'?' (tramo de subida)':''}.`));won.forEach(x=>G.push(`Ganaste ${brDur(-x.d)} entre el km ${nf(x.s.a,0)} y el ${nf(x.b,0)}.`));
  if(fat&&fat.drift!=null&&fat.drift>8)I.push(`El pulso subió ${nf(fat.drift,0)} % para la misma velocidad al final: señal de fatiga o de poca comida/agua.`);
  if(fc.length){const pc=N.totCho?cho/Math.round(N.cho*hrs)*100:0;(pc>=80?G:I).push(`Comiste ${cho} g de carbohidratos (${Math.round(pc)} % de lo recomendado para ${nf(hrs,1)} h).`)}else C.push('No hay registros de comida ni bebida: anótalos en vivo para compararlos la próxima vez.');
  return {r,M,S,p,pk,full,okLim,segs,ctl,cho,ml,N,hrs,stopR,stopP,fat,C,G,I,tAt,dmax,hr:{avg:A.hrAvg??null,max:A.hrMax??null},pw:{avg:A.pwAvg??null,max:A.pwMax??null},cad:{avg:A.cadAvg??null},vmax:+A.max||Math.max(0,...S.map(x=>x.v||0))}}

/* datos del perfil «Brevet» del ciclocomputador (se registran aquí, antes de cycling-computer/cc, para que la lista personalizada los conserve) */
const brF=f=>()=>{const B=brLive();if(!B)return '–';try{return f(brNow(B))}catch(e){return '–'}};
Object.assign(FIELDS,{
  brDif:{n:'Brevet: vs. plan',f:brF(X=>{const d=Math.round(X.diff/60);return (d>0?'+':'')+d+`<small>min ${d>0?'atrás':'adelante'}</small>`}),c:()=>{const B=brLive();if(!B)return '';const d=brNow(B).diff/60;return d>10?MC.hr:d<-5?MC.alt:''}},
  brEta:{n:'Brevet: llegada',f:brF(X=>hmT(X.eta))},
  brCtl:{n:'Próximo control',f:brF(X=>X.nx?nf(X.nx.km-X.km,1)+`<small>km · ${hmT(X.nxEta)}</small>`:'–')},
  brEat:{n:'Próxima comida',f:brF(X=>{const m=Math.round((X.nextF-Date.now())/60000);return m<=0?'<b style="color:'+MC.pw+'">Ahora</b>':m+'<small>min</small>'})},
  brCho:{n:'Carbohidratos',f:brF(X=>X.cho+`<small>/ ${X.choGoal} g</small>`)},
  brPct:{n:'Brevet completado',f:brF(X=>Math.round(X.pct)+'<small>%</small>')},
  brSeg:{n:'Vel. objetivo',f:brF(X=>nf(X.seg.v,1)+`<small>${uSU()}</small>`)}});
