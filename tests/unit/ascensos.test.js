/* Pruebas unitarias · Módulo 3 Performance: análisis de ascensos (js/climbs/climbs.js, sección Módulo 3) e identidad visual (colores por métrica).
   Datos sintéticos con resultados conocidos: subidas reales, repechos, pendientes variables, bajadas, ruido de GPS,
   errores de altura, datos incompletos (sin FC, cadencia ni potencia) y recorridos ligeramente distintos. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
/* en la página: arma puntos de salida [lat,lng,alt,t,hr,cad,pw] desde tramos [largo m, pendiente %, vel m/s, hr, cad, pw] */
const MK=`window.__mk=(tr,o={})=>{let r=o.seed||1;const rnd=()=>{r=(r*9301+49297)%233280;return r/233280};const pts=[];let la=-33.40+(o.dLat||0),e=o.e0||600,t=1.7e9,step=o.step||20;
  tr.forEach(([L,g,v,hr,cad,pw])=>{for(let x=0;x<L;x+=step){la+=step/111320;e+=g/100*step;t+=step/v;pts.push([+la.toFixed(6),-70.6,Math.round((e+(rnd()-.5)*(o.noise||0))*10)/10,Math.round(t),hr??undefined,cad??undefined,pw??undefined])}});
  if(o.spike)pts[o.spike][2]+=60;let dist=0;for(let i=1;i<pts.length;i++)dist+=__t.hav(pts[i-1],pts[i]);
  const rid=o.id||'x',ride={id:rid,name:'Prueba',date:o.date||'2026-12-01',done:true,act:{pts,dist}};const S=__t.rideS(pts,dist);
  return {ride,S,cl:__t.clDetect(S,true,ride).map(c=>({...c,rid,date:ride.date,rname:'Prueba'}))}};`;
const init=p=>p.evaluate(MK);
module.exports=[
 {name:'ascensos: ruido de GPS en llano y bajadas no crean subidas',run:async(p,t)=>{await init(p);
   const r=await E(p,()=>[__mk([[10000,0,8,120]],{noise:8,seed:3}).cl.length,__mk([[6000,-6,12,110]],{noise:4}).cl.length,__mk([[3000,0,8],[5000,-5,11],[3000,0,8]],{noise:6,seed:9}).cl.length]);
   t.eq(r,[0,0,0])}},
 {name:'ascensos: repecho corto frente a subida continua; pendientes variables quedan en una sola subida',run:async(p,t)=>{await init(p);
   const r=await E(p,()=>{const a=__mk([[3000,0,8],[600,7,4],[3000,0,8]]).cl,b=__mk([[2000,0,8],[4000,6,4],[2000,0,8]]).cl,c=__mk([[2000,0,8],[2000,4,5],[1000,9,3],[2000,4,5],[2000,0,8]]).cl;
     return {a:a.map(__t.clType),b:b.map(__t.clType),c:c.length,cl:c[0]&&Math.round(c[0].len),cmax:c[0]&&c[0].max}});
   t.eq(r.a,['Repecho'],0,'600 m al 7 %');t.eq(r.b,['Subida continua'],0,'4 km al 6 %');t.eq(r.c,1,0,'4–9–4 % es una sola subida');t.eq(r.cl,5000,600,'largo');t.ok(r.cmax>=8,'pendiente máxima ≥ 8 %: '+r.cmax)}},
 {name:'ascensos: calidad de la altura (densidad, saltos) y tramo estimado',run:async(p,t)=>{await init(p);
   const r=await E(p,()=>{const a=__mk([[1000,0,8],[3000,6,4],[1000,0,8]]),b=__mk([[1000,0,8],[3000,6,4],[1000,0,8]],{step:90}),c=a.cl[0];
     const seg=(m,c)=>{const E=m.S.filter(q=>q.e!=null),s=E.filter(q=>q.d>=c.s-1&&q.d<=c.e+1),d0=s[0].d;return s.map(q=>({...q,d:q.d-d0}))};
     const sp=seg(a,c).map(x=>({...x}));sp[20].e+=40;
     return {ok:__t.clQual(seg(a,c),c).k,ralo:__t.clQual(seg(b,b.cl[0]),b.cl[0]).k,salto:__t.clQual(sp,c).k,est:__t.clQual(null,{meas:false}).n}});
   t.eq(r.ok,3,0,'un punto cada 20 m: alta');t.ok(r.ralo<3,'un punto cada 90 m no es alta: '+r.ralo);t.ok(r.salto<3,'un salto de 40 m baja la calidad: '+r.salto);t.eq(r.est,'Estimada')}},
 {name:'ascensos: esfuerzo con FC, cadencia y potencia; W/kg solo con peso; sin sensores queda «sin datos»',run:async(p,t)=>{await init(p);
   const r=await E(p,()=>{const seg=m=>{const c=m.cl[0],E=m.S.filter(q=>q.e!=null),s=E.filter(q=>q.d>=c.s-1&&q.d<=c.e+1),d0=s[0].d;return [s.map((q,i)=>({...q,d:q.d-d0,g:__t.gradeAtS(s,i)})),c]};
     const [S1,c1]=seg(__mk([[1000,0,4,120,80,230],[2000,6,4,150,80,230],[2000,6,4,160,80,230],[1000,0,4,120,80,230]]));
     const [S2,c2]=seg(__mk([[1000,0,8],[4000,6,4],[1000,0,8]]));
     __t.prof.kg=0;const a=__t.clEffort(S1,c1);__t.prof.kg=70;const b=__t.clEffort(S1,c1);const n=__t.clEffort(S2,c2);__t.prof.kg=0;
     return {hr:a.hr,hrd:a.hrH&&a.hrH.b-a.hrH.a,cad:a.cad,pw:a.pw,wkg0:a.wkg,wkg:b.wkg,reg:a.reg,third:a.third.reduce((x,y)=>x+y,0),n:[n.hr,n.cad,n.pw,n.wkg,n.hrH]}});
   t.eq(r.hr,155,3,'FC media');t.eq(r.hrd,10,3,'FC sube ~10 ppm de la 1.ª a la 2.ª mitad');t.eq(r.cad,80,2,'cadencia');t.eq(r.pw,230,3,'potencia media');
   t.eq(r.wkg0,null,0,'sin peso no hay W/kg');t.eq(r.wkg,230/70,.06,'W/kg con 70 kg');t.ok(r.reg>=90,'velocidad constante: regularidad alta '+r.reg);t.eq(r.third,1,1e-6,'los tercios suman 100 %');
   t.eq(r.n,[null,null,null,null,null],0,'sin sensores: nada inventado')}},
 {name:'ascensos: velocidad frente a pendiente (más pendiente, menos velocidad)',run:async(p,t)=>{await init(p);
   const r=await E(p,()=>{const m=__mk([[1000,0,8],[1500,3,6],[1500,7,3.5],[1500,10,2.5],[1000,0,8]]),c=m.cl[0],E=m.S.filter(q=>q.e!=null),s=E.filter(q=>q.d>=c.s-1&&q.d<=c.e+1),d0=s[0].d;
     const e=__t.clEffort(s.map((q,i)=>({...q,d:q.d-d0,g:__t.gradeAtS(s,i)})),c);return {slope:e.slope,r:e.r}});
   t.ok(r.slope<-1,'pierde más de 1 km/h por cada 1 %: '+r.slope);t.ok(r.r<-.7,'correlación negativa fuerte: '+r.r)}},
 {name:'ascensos: recorridos ligeramente distintos son el mismo ascenso; récord y sectores; sin récord si no es comparable',run:async(p,t)=>{await init(p);
   const r=await E(p,()=>{const A=__mk([[2000,0,8],[4000,6,4],[2000,0,8]],{id:'A',date:'2026-11-01'}),B=__mk([[2060,0,8],[3940,6,4.4],[2000,0,8]],{id:'B',date:'2026-12-01',seed:5}),
       C=__mk([[2000,0,8],[2000,9,3],[2000,0,8]],{id:'C',date:'2026-12-05',dLat:.02});
     const a=A.cl[0],b=B.cl[0],c=C.cl[0],hi={k:3},lo={k:1};
     const seg=(m,c)=>{const E=m.S.filter(q=>q.e!=null),s=E.filter(q=>q.d>=c.s-1&&q.d<=c.e+1),d0=s[0].d;return s.map((q,i)=>({...q,d:q.d-d0,g:__t.gradeAtS(s,i)}))};
     const sa=__t.clSectors(seg(A,a)),sb=__t.clSectors(seg(B,b));
     return {same:__t.clSame(a,b),cmp:__t.clComparable(a,b,hi,hi),low:__t.clComparable(a,b,hi,lo),dif:__t.clComparable(a,c,hi,hi),
       rec:(__t.clRecord([a,b],new Map([[a,hi],[b,hi]]))||{}).rid,recLow:__t.clRecord([a,b],new Map([[a,hi],[b,lo]])),one:__t.clRecord([a],new Map([[a,hi]])),
       sumA:sa.reduce((x,y)=>x+y,0),tA:a.t,faster:sb.every((v,i)=>v<sa[i])}});
   t.ok(r.same,'inicio a ~60 m y largo −1,5 %: mismo segmento');t.ok(r.cmp,'comparables');t.ok(!r.low,'altura baja: no comparables');t.ok(!r.dif,'otra subida: no comparable');
   t.eq(r.rec,'B',0,'récord = intento más rápido');t.eq(r.recLow,null,0,'sin récord si los datos no son comparables');t.eq(r.one,null,0,'un solo intento: sin récord');
   t.eq(r.sumA,r.tA,2,'los sectores suman el tiempo en movimiento');t.ok(r.faster,'el intento más rápido gana en cada sector')}},
 {name:'ascensos: evolución mensual y anual con el mejor tiempo',run:async(p,t)=>{
   const r=await E(p,()=>__t.clEvoBy([{t:300,date:'2026-01-03'},{t:280,date:'2026-01-20'},{t:290,date:'2026-02-02'},{t:null,date:'2026-02-05'},{t:270,date:'2025-12-30'}],'m').map(x=>[x.k,x.best,x.n]));
   t.eq(r,[['2025-12',270,1],['2026-01',280,2],['2026-02',290,1]])}},
 {name:'ascensos: nombre propio con prioridad y tolerancia de 150 m; se puede quitar',run:async(p,t)=>{
   const r=await E(p,()=>{const c={a:[-33.40,-70.60],b:[-33.43,-70.60],n:1},near={a:[-33.4005,-70.6005],b:[-33.4305,-70.6],n:2},far={a:[-33.45,-70.6],b:[-33.48,-70.6],n:3};
     __t.clSetName(c,'  Cerro San Cristóbal ');const x=[__t.clNm(c),__t.clNm(near),__t.clTitle(far),JSON.parse(localStorage.getItem('salidas-bici-ascensos-nombres')).length];__t.clSetName(near,'');return x.concat([__t.clCustom(c)])});
   t.eq(r,['Cerro San Cristóbal','Cerro San Cristóbal','Subida 3',1,null])}},
 {name:'identidad: colores oficiales por métrica iguales en JS (MC) y CSS (--m-*), en claro y oscuro',run:async(p,t)=>{
   const r=await E(p,()=>{const v=()=>{const s=getComputedStyle(document.documentElement);return ['spd','hr','alt','cad','pw','grade','dist','time'].map(k=>s.getPropertyValue('--m-'+k).trim().toUpperCase())};
     const a=v();document.documentElement.classList.toggle('light');const b=v();document.documentElement.classList.toggle('light');return {a,b,mc:Object.values(__t.MC).map(x=>x.toUpperCase()),mk:__t.MCK}});
   t.eq(r.mc,['#2585E8','#E53945','#269B69','#9B6AD6','#E99528','#16A6A0','#64748B','#A1A1AA'],0,'paleta oficial');t.eq(r.a,r.mc,0,'CSS oscuro = JS');t.eq(r.b,r.mc,0,'CSS claro = JS');
   t.eq([r.mk.e,r.mk.v,r.mk.hr,r.mk.cad,r.mk.pw,r.mk.g],['#269B69','#2585E8','#E53945','#9B6AD6','#E99528','#16A6A0'],0,'serie → color')}},
];
