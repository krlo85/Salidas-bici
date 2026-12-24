/* Récords personales (2026-12-24): récord anterior, historial, mejores por año y por mes, y máximas imposibles del GPS. Salidas sintéticas */
const E=(p,fn,a)=>p.evaluate(fn,a);
const K=111320*Math.cos(33.4*Math.PI/180);
/* v m/s, 1 punto cada 2 s; fl(i,x) puede mover un punto (salto del GPS) */
const line=(date,v,km,fl)=>{const t0=Date.parse(date+'T12:00:00Z')/1000,o=[];for(let i=0,d=0;d<=km*1000;i++,d+=v*2){let x=-70.6+d/K;if(fl)x=fl(i,x);o.push([-33.4,x,500,t0+i*2])}return o};
const R=(id,date,km,{v=6,up=0,max,fl,...x}={})=>({id,name:'Salida '+id,date,time:'08:00',done:true,sport:'ruta',km,wps:[],track:[],seg:[],samples:[],
  act:{dist:km*1000,moving:Math.round(km*1000/v),elapsed:Math.round(km*1000/v)+600,up,upv:2,max:max??+(v*3.6*1.2).toFixed(1),pts:line(date,v,km,fl)},...x});
const D=()=>[R('a','2025-03-10',20),R('b','2025-08-05',32),R('c','2026-02-01',28),R('d','2026-02-20',45.5),R('e','2026-05-03',12,{v:9})];
const open=async(p,L)=>{await E(p,L=>__t.storeNow(L),L);await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(200);if(!await p.isVisible('.psec[data-psec=rec]'))await p.click('#bPerf');await p.click('.psec[data-psec=rec] > summary');await p.waitForTimeout(200)};
const hist=(p,k,L)=>E(p,async([k,L])=>{await __t.storeNow(L);const A=__t.perfActs().acts,r=__t.RC.find(x=>x.k===k);return __t.rcHist(r,A).map(x=>[x.d,r.m(x.v)])},[k,L]);
module.exports=[
 {name:'récords: historial en orden de fecha, solo cuando se supera la marca',run:async(p,t)=>{
   t.eq(await hist(p,'dist',D()),[['2025-03-10','20,0 km'],['2025-08-05','32,0 km'],['2026-02-20','45,5 km']]);
   t.eq((await hist(p,'spd',D())).map(x=>x[1]),['21,6 km/h','32,4 km/h'],0,'velocidad media');
   t.eq(await hist(p,'mo',D()),[['2025-03-01','20,0 km'],['2025-08-01','32,0 km'],['2026-02-01','73,5 km']],0,'mejor mes suma las salidas');
   /* igual al redondear no es un récord nuevo; incompletas y sin sensor no cuentan */
   t.eq((await hist(p,'dist',[R('x','2026-01-01',20),R('y','2026-01-02',20.02),R('z','2026-01-03',90,{act:{dist:90000,moving:0,pts:[]}})])).length,1);
   t.eq(await hist(p,'pw',D()),[],0,'sin potenciómetro no hay récord de potencia')}},
 {name:'récords: mejor marca por año y por mes',run:async(p,t)=>{
   const r=await E(p,async L=>{await __t.storeNow(L);const A=__t.perfActs().acts,d=__t.RC[0];return [4,7].map(n=>__t.rcBy(d,A,n).map(x=>x.k+':'+x.a.id).join(' '))},D());
   t.eq(r,['2026:d 2025:b','2026-05:e 2026-02:d 2025-08:b 2025-03:a'])}},
 {name:'récords: un salto del GPS no queda como velocidad máxima y el dato guardado no cambia',run:async(p,t)=>{
   const salto=(i,x)=>i===400?x+300/K:x,L=[R('ok','2026-01-01',20,{v:8,max:41}),R('gps','2026-01-02',20,{v:6,max:540,fl:salto}),R('raro','2026-01-03',20,{v:6,max:88,fl:salto}),
     {...R('sinp','2026-01-04',20,{v:6,max:62}),act:{dist:20000,moving:3333,elapsed:3400,up:0,max:62,pts:[]}}];
   const r=await E(p,async L=>{await __t.storeNow(L);const A=__t.perfActs().acts;return {v:A.map(a=>[a.id,Math.round(a.vmax),!!a.vBad]),g:__t.load().map(x=>x.act.max)}},L);
   t.eq(r.v,[['ok',41,false],['gps',22,true],['raro',22,true],['sinp',62,false]]);t.eq(r.g,[41,540,88,62]);
   /* una bajada rápida de verdad (6 → 17 m/s por 30 s) se respeta */
   const baj=R('b','2026-01-05',20,{v:6,max:63});let ex=0;baj.act.pts=baj.act.pts.map((q,i)=>{if(i>300&&i<=315)ex+=22;return [q[0],q[1]+ex/K,q[2],q[3]]});
   t.eq(await E(p,async L=>{await __t.storeNow(L);const a=__t.perfActs().acts[0];return [a.vmax,a.vBad]},[baj]),[63,0])}},
 {name:'récords: en Performance se toca uno y se ve el anterior, el historial, por año y por mes, y la salida',run:async(p,t)=>{
   const L=D();L[3].name='<b>La larga</b>';await open(p,L);
   const card=await p.textContent('[data-rc=dist]');t.ok(/45,5 km/.test(card)&&/Antes: 32,0 km/.test(card)&&card.includes('<b>La larga</b>'),card);
   await p.click('[data-rc=dist]');await p.waitForTimeout(200);t.ok(await p.isVisible('#pkw'),'abre el detalle');t.ok((await p.textContent('#pkS')).startsWith('<b>La larga</b>'),'nombre sin interpretar');
   t.ok(/Récord anterior\s*32,0 km/.test(await p.textContent('#pkB .hkp'))&&/superaste por\s*13,5 km/.test(await p.textContent('#pkB .hkp')),await p.textContent('#pkB .hkp'));
   t.eq(await p.locator('#pkB .pkl li').count(),3);t.ok(await p.locator('#rcG svg').count()===1,'gráfico');
   t.ok(await E(p,()=>document.querySelector('#pkw .sbox').scrollWidth<=document.querySelector('#pkw .sbox').clientWidth+1),'sin desborde');
   await p.screenshot({path:require('path').join(__dirname,'..','out','records.png')});
   await p.click('[data-rct=y]');t.ok(/2026.*45,5 km.*\+13,5 km vs\. 2025/s.test(await p.textContent('#pkB .pkl')),await p.textContent('#pkB .pkl'));
   await p.click('[data-rct=m]');t.eq(await p.locator('#pkB .pkl li').count(),4);await p.screenshot({path:require('path').join(__dirname,'..','out','records-mes.png')});
   await p.click('#pkBack');await p.click('[data-rc=mo]');t.ok(/73,5 km/.test(await p.textContent('#pkB'))&&!(await p.locator('[data-rct=m]').count()),'mejor mes sin «Por mes»');await p.click('#pkBack');
   await p.click('[data-rc=dist]');await p.click('#pkB .pri[data-tl]');await p.waitForTimeout(600);t.eq(await p.textContent('#rvT'),'<b>La larga</b>');t.ok(await E(p,()=>!!document.elementFromPoint(195,600).closest('#rv')),'la salida queda a la vista, no detrás de la hoja')}},
];
