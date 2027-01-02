/* Criterio único de pendientes (js/elevation/grade.js). Reporte del usuario 2027-01-02: 17 % en el Pie Andino, planificado. En un camino de ladera
   el modelo de terreno ondula (aquí ±11 m cada 400 m) y medido en 200 m eso inventa 11 puntos de pendiente. */
const go=(p,f)=>p.evaluate(src=>{const h=eval(src),S=[];for(let d=0;d<=12000;d+=30)S.push({d,lat:-33.3+d/111195,lng:-70.6,e:h(d)});
  const r={id:'pm'+Math.random(),name:'Ruta',done:false,wps:[],track:S.map(s=>[s.lat,s.lng,s.e]),seg:[],samples:S,km:12,up:0},A=__t.alAnalyze(r);__t.samples=S;__t.findClimbs();
  const R=__t.grSm(S),i=100,c=__t.climbs[0];
  return {md:A.gUp,mx:A.gmx,mn:A.gmn,up:A.up,max:A.max,cl:A.climbs.map(c=>c.max),pl:__t.climbs.map(c=>c.max),de:A.desc.map(c=>-c.max),k12:A.byK[5],casa:__t.rmMaxGrade({geometry:{coordinates:S.map(s=>[s.lng,s.lat,s.e])}}),
    pto:[__t.gradeAt(3000),__t.gradeAtS(R,i),A.R[120].g],segs:c?__t.climbSegs(c).map(s=>s.g):[],igual:S.every(s=>s.es===undefined&&s.e===h(s.d))}},'('+f+')');
module.exports=[
 {name:'pendientes: en ladera la máxima no inventa rampas, y es la misma en perfil, subidas, bajadas, Planificar y vuelta a casa',run:async(p,t)=>{
   const a=await go(p,"d=>600+(d<6000?d:12000-d)*.06+11*Math.sin(d/400*2*Math.PI)");
   t.ok(a.mx<10&&a.mx>5.9,'máx. subida '+a.mx);t.ok(a.mn>-10&&a.mn<-5.9,'máx. bajada '+a.mn);t.eq(a.k12,0,0,'nada sobre 12 %');t.eq(a.cl.length,1);t.eq(a.md,6,.5,'media');
   for(const [n,v] of [['subida',a.cl[0]],['Planificar',a.pl[0]],['bajada',a.de[0]],['casa',a.casa]])t.eq(v,a.mx,.4,n);
   t.ok(Math.max(...a.segs)<=a.mx+.5,'tramos de 500 m de la subida: '+a.segs);t.ok(a.igual,'la ruta guardada no cambia')}},
 {name:'pendientes: el mismo punto da la misma cifra en la ruta, en la serie y en el perfil',run:async(p,t)=>{
   const a=await go(p,"d=>600+d*.05+15*Math.sin(d/1500)");t.eq(a.pto[1],a.pto[0],.1,'serie');t.eq(a.pto[2],a.pto[0],.1,'perfil')}},
 {name:'pendientes: la misma cifra planificada, grabada (salida corta), en el brevet y en los tiempos estimados',run:async(p,t)=>{
   const a=await p.evaluate(()=>{const h=d=>600+d*.05+12*Math.sin(d/300),S=[],P=[];for(let d=0;d<=4000;d+=10){const q=[-33.3+d/111195,-70.6,h(d),1.76e9+d/5,null,null,null];P.push(q);if(d%20===0)S.push({d,lat:q[0],lng:q[1],e:q[2]})}
     __t.samples=S;const R=__t.rideS(P),ruta=S.map(s=>__t.gradeAt(s.d)),sal=S.map((s,i)=>__t.gradeAtS(R,i*2));
     const r={id:'bv',name:'x',done:false,wps:[],track:[],seg:[],samples:S,km:4,up:0};__t.RIDES=[r];const B=__t.brProfile({routeId:'bv',km:4}).P.map(x=>[x[2],__t.gradeAt(x[0])]);
     const g=[],pv=__t.paceV;__t.paceV=x=>(g.push(x),5);__t.secKey='';__t.secCumArr();__t.paceV=pv;
     const df=(x,y)=>Math.max(...x.map((v,i)=>i>10&&i<x.length-10?Math.abs(v-y[i]):0));
     return {max:Math.max(...ruta),sal:df(ruta,sal),brevet:Math.max(...B.slice(3,-3).map(([x,y])=>Math.abs(x-y))),t:df(g,g.map((_,i)=>__t.gradeAt(S[i].d+10)))}});
   t.ok(a.max>7,'hay pendiente que medir: '+a.max);t.ok(a.sal<.2,'grabada: '+a.sal);t.ok(a.brevet<.3,'brevet: '+a.brevet);t.ok(a.t<.01,'tiempos: '+a.t)}},
 {name:'pendientes: una rampa real de 600 m al 12 % se conserva; desnivel y altura máxima no cambian',run:async(p,t)=>{
   const a=await go(p,"d=>600+Math.min(d,3000)*.03+Math.max(0,Math.min(d-3000,600))*.12+Math.max(0,d-3600)*.03");
   t.ok(a.mx>11&&a.mx<=12.1,'máx. '+a.mx);t.ok(a.pl[0]>11,'Planificar '+a.pl);t.eq(a.up,414,4,'desnivel');t.eq(a.max,1014,2,'altura máx.')}},
 {name:'pendientes: grabando sin ruta, los últimos 300 m y sin que la mueva un punto malo',run:async(p,t)=>{
   const r=await p.evaluate(()=>{const P=[];for(let i=0;i<=80;i++)P.push([-33.4+i*5/111195,-70.6,500+i*5*.06]);const a=__t.grLast(P);P[80][2]+=6;return {a,b:__t.grLast(P),c:__t.grLast(P.slice(0,50))}});
   t.eq(r.a,6,.1,'rampa del 6 %');t.ok(Math.abs(r.b-6)<1.5,'con un punto 6 m alto: '+r.b);t.eq(r.c,null,0,'menos de 300 m: sin dato')}},
];
