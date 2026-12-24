/* Pruebas unitarias · Módulo 9 Modo brevet / salida larga PRO (js/brevet/brevet.js).
   Datos realistas con resultados comprobados a mano: horarios ACP, tiempos por tramo y escenarios, brevet de 200, 300, 600 y 1.000 km,
   ruta con una subida, controles y detenciones, alimentación e hidratación, persistencia, en vivo (con la grabación real) e informe. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
/* en la página: perfil sin salidas ni peso (velocidad base = la del tipo de bici; sin noche porque no hay ruta) */
const base=p=>E(p,()=>{__t.prof.kg=70;window.__B=(o)=>__t.brNew(o)});
module.exports=[
 {name:'brevet: apertura y cierre de controles según el reglamento ACP',run:async(p,t)=>{
   const r=await E(p,()=>[[50,200],[200,200],[300,300],[600,600],[890,1000],[1000,1000]].map(([k,n])=>__t.brAcp(k,n)));
   /* 50 km: abre 50/34 h = 1:28, cierra 50/20+1 = 3:30 (regla de los primeros 60 km) */
   t.eq(r[0],{open:88,close:210},0,'km 50');
   /* 200: 200/34 = 5:53; cierre oficial 13:30 · 300: 200/34+100/32 = 9:00; 20:00 · 600: cierre 40:00 */
   t.eq(r[1],{open:353,close:810},0,'BRM 200');t.eq(r[2],{open:540,close:1200},0,'BRM 300');t.eq(r[3].close,2400,0,'BRM 600');
   /* km 890 de un 1000: abre 200/34+200/32+200/30+290/28 = 29,156 h; cierra 600/15+290/11,428 = 65,376 h */
   t.eq(r[4],{open:1749,close:3923},1,'km 890 del BRM 1000');t.eq(r[5].close,4500,0,'BRM 1000: 75 h')}},
 {name:'brevet: tiempos de un 200 km llano sin ruta cuadran (movimiento + pausas breves + controles = total)',run:async(p,t)=>{await base(p);
   const r=await E(p,()=>{const B=__B({km:200});B.up=0;B.terrain='llano';const P=['cons','real','opt'].map(s=>__t.brPlan(B,s)),x=P[1];
     return {v0:__t.phyV(0,B.flat||__t.SPORTS.ruta.v,'ruta')*3.6,flat:__t.SPORTS.ruta.v,tot:P.map(q=>q.total),mov:x.mov,short:x.short,stops:x.stops,total:x.total,segD:x.segs.reduce((a,s)=>a+s.dist,0),segM:x.segs.reduce((a,s)=>a+s.mov,0),
       n:x.segs.length,ctl:x.ctl.map(c=>[c.km,Math.round(c.dep-c.arr)]),lim:x.lim,margin:x.margin,first:x.segs[0].v,last:x.segs[x.segs.length-1].v}});
   t.eq(r.v0,r.flat,0.05,'en plano la física devuelve la velocidad de referencia');
   t.eq(r.segD,200,0.01,'los tramos suman 200 km');t.eq(r.segM,r.mov,1,'los tramos suman el tiempo en movimiento');
   t.eq(r.short,r.mov*4/60,1,'realista: 4 min de pausa breve por hora');t.eq(r.stops,20*60,0,'dos controles de 10 min (el de llegada es 0)');
   t.eq(r.total,r.mov+r.short+r.stops,1,'total = movimiento + pausas + controles');
   /* sin fatiga serían 8 h; con fatiga (5 % × ln(1+h/3)) el movimiento queda entre 8 y 8,6 h */
   t.ok(r.mov>8*3600&&r.mov<8.6*3600,'movimiento '+(r.mov/3600).toFixed(2)+' h');t.ok(r.first>r.last,'la fatiga baja la velocidad: '+r.first.toFixed(1)+' → '+r.last.toFixed(1));
   t.ok(r.tot[0]>r.tot[1]&&r.tot[1]>r.tot[2],'conservador > realista > optimista');t.eq(r.lim,13.5*3600,0,'límite 13:30');t.eq(r.margin,r.lim-r.total,1,'margen');
   t.eq(r.ctl,[[70,600],[140,600],[200,0]],0,'controles: salida = llegada + detención')}},
 {name:'brevet: 300, 600 y 1.000 km con controles ACP, sueño y alertas',run:async(p,t)=>{await base(p);
   const r=await E(p,()=>[300,600,1000].map(km=>{const B=__B({km});B.up=km*8;const x=__t.brPlan(B,'real'),sl=__t.brSleepScen(B);
     return {km,lim:B.limitH,nc:B.ctl.length,sleep:B.rest.filter(z=>z.sleep).map(z=>[z.km,z.min]),acpOk:x.ctl.every(c=>c.acp&&c.acp.close===__t.brAcp(c.km,km).close),mono:x.ctl.every((c,i,a)=>!i||c.arr>a[i-1].dep-1),
       total:x.total,stops:x.stops,mov:x.mov,margin:x.margin,sl:sl.map(s=>[s.n,Math.round(s.total)]),late:x.ctl.filter(c=>c.late).length}}));
   t.eq(r.map(x=>x.lim),[20,40,75],0,'tiempos límite');t.eq(r.map(x=>x.nc),[4,6,10],0,'controles sugeridos');t.eq(r[1].sleep,[[400,150]],0,'600: sueño en el km 400');t.eq(r[2].sleep,[[400,180],[700,180]],0,'1000: dos sueños');
   r.forEach(x=>{t.ok(x.acpOk,x.km+': cierres ACP en la tabla');t.ok(x.mono,x.km+': horarios crecientes');t.ok(x.margin>0,x.km+': margen positivo ('+(x.margin/3600).toFixed(1)+' h)');t.eq(x.late,0,0,x.km+': sin controles fuera de horario')});
   /* dormir 3 h agrega exactamente 3 h al total respecto de no dormir (mismo ritmo antes y después, salvo la noche que no aplica sin ruta) */
   const s=Object.fromEntries(r[1].sl);t.eq(s['Dormir 3 h (km 360)']-s['Sin dormir'],3*3600,5,'600: dormir 3 h suma 3 h');
   const B=await E(p,()=>{const B=__B({km:200});B.limitH=8;B.ctl[0].stop=90;const x=__t.brPlan(B,'real');return x.alerts.map(a=>a.t)});
   t.ok(B.some(a=>/después del tiempo límite/.test(a)),'alerta de límite: '+B.join(' | '));t.ok(B.some(a=>/Acorta la detención del km 70/.test(a)),'propone acortar la detención larga')}},
 {name:'brevet: ruta con una subida da tramos más lentos y exigencia alta',run:async(p,t)=>{await base(p);
   const r=await E(p,async()=>{const S=[];for(let d=0;d<=100000;d+=100){const e=d<40000?500:d<50000?500+(d-40000)*.06:d<60000?1100-(d-50000)*.06:500;S.push({d,e,lat:-33.4+d/111320,lng:-70.6})}
     await __t.storeNow([{id:'R1',name:'Ruta con subida',date:'',done:false,sport:'ruta',track:S.filter((x,i)=>i%10===0).map(x=>[x.lat,x.lng,x.e]),samples:S,wps:[],seg:[],km:100,up:600}]);
     const B=__B({km:100,routeId:'R1'});const x=__t.brPlan(B,'real'),sg=k=>x.segs.find(s=>s.a<=k&&s.b>k);return {src:x.Pr.src,up:x.Pr.up,flat:sg(20),cl:sg(45),dn:sg(55)}});
   t.eq(r.src,'ruta');t.eq(r.up,600,40,'desnivel de la ruta');t.eq(r.cl.lvl,'alta');t.eq(r.flat.lvl,'baja');t.ok(r.cl.v<r.flat.v*.6,'subida al 6 % más lenta: '+r.cl.v.toFixed(1)+' frente a '+r.flat.v.toFixed(1));
   t.ok(r.dn.v>r.flat.v,'bajada más rápida que el llano')}},
 {name:'brevet: alimentación e hidratación con tolerancia, temperatura, peso y bidones',run:async(p,t)=>{await base(p);
   const r=await E(p,()=>{const B=__B({km:200});B.temp=22;const x=__t.brPlan(B,'real'),n=__t.brNut(B,x);B.nut.cho=45;B.temp=32;B.nut.bottles=1;const m=__t.brNut(B,x);
     return {cho:n.cho,ml:n.ml,na:n.na,per:n.per,tot:n.totCho,aw:n.awH,cap:n.cap,aut:n.autH,ref:n.legs.map(l=>l.refill),cho2:m.cho,src2:m.choSrc,ml2:m.ml,na2:m.na,al2:m.alerts.length,mix:n.mix.map(z=>[z.f.id,z.n])}});
   /* 60 g/h (moderado, > 2,5 h) · 600 ml/h a 22 °C con 70 kg · sodio 500 mg/l → 300 mg/h · cada 20 min 20 g */
   t.eq([r.cho,r.ml,r.na,r.per],[60,600,300,20],0,'recomendación base');t.eq(r.tot,Math.round(60*r.aw),0,'total = g/h × horas');
   /* 2 bidones de 750 ml alcanzan 2,5 h; entre controles (70 km ≈ 3 h) hay que rellenar */
   t.eq(r.cap,1500,0);t.eq(r.aut,2.5,0.001);t.ok(r.ref.some(Boolean),'avisa dónde rellenar');
   t.eq(r.cho2,45,0,'respeta tu tolerancia');t.eq(r.src2,'tu tolerancia');t.eq([r.ml2,r.na2],[900,630],0,'a 32 °C: 900 ml/h y 700 mg/l');t.ok(r.al2>=1,'con 1 bidón hay alertas');
   /* geles (25 g), barras (40 g) e isotónica (30 g) en partes iguales */
   t.eq(r.mix.map(z=>z[0]),['gel','barra','iso']);t.eq(r.mix[0][1],Math.ceil(r.tot/3/25),0,'geles')}},
 {name:'brevet: se guarda en el teléfono, sobrevive a recargar y no toca las salidas',run:async(p,t)=>{await base(p);
   /* la foto de las salidas se toma después de un arranque (la app ya migra salidas antiguas al abrir: upv) */
   await E(p,async()=>{await __t.storeNow([{id:'X1',name:'Salida',date:'2026-12-01',done:true,act:{pts:[[-33.4,-70.6,500,1.7e9],[-33.41,-70.6,500,1.7e9+60]],dist:1112,moving:60}}])});
   await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await base(p);
   await E(p,()=>{localStorage.setItem('t-r',JSON.stringify(__t.load()));
     const B=__B({km:300});B.name='Mi 300';__t.BR.list.push(B);__t.BR.active=null;__t.brSave()});
   await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));
   const r=await E(p,()=>({n:__t.BR.list.length,name:__t.BR.list[0].name,km:__t.BR.list[0].km,raw:!!localStorage.getItem('salidas-bici-brevet'),same:JSON.stringify(__t.load())===localStorage.getItem('t-r')}));
   t.eq([r.n,r.name,r.km,r.raw,r.same],[1,'Mi 300',300,true,true])}},
 {name:'brevet en vivo: lee la grabación, anota comida y control, y se une a la salida guardada',run:async(p,t)=>{await base(p);
   await E(p,()=>{const B=__B({km:100,kind:'larga'});B.ctl=[{id:'c1',km:20,name:'Control 1',stop:10,type:'control'}];__t.BR.list.push(B);__t.brStartLive(B);__t.startNav(true)});
   /* 10 km a 7 m/s, un punto por segundo */
   await E(p,()=>{for(let i=0;i<1430;i++){window.__off+=1000;window.__lat=(window.__lat??-33.43)+7/111195;__t.onPos(window.__lat,-70.65,7,0,false,500)}});
   const r=await E(p,()=>{const B=__t.brLive(),X=__t.brNow(B);__t.brLog('food',{item:'Gel',cho:25});__t.brLog('ctl_in');const Y=__t.brNow(B);
     return {live:!!B,km:X.km,pct:X.pct,nx:X.nx&&X.nx.km,cho:Y.cho,log:B.log.map(x=>x.type),eta:X.eta>Date.now(),fld:__t.FIELDS.brCho.f(),store:JSON.parse(localStorage.getItem('salidas-bici-brevet')).list[0].log.length}});
   t.ok(r.live,'brevet en curso');t.eq(r.km,10,0.3,'km recorridos de la grabación');t.eq(r.pct,10,0.3);t.eq(r.nx,20,0,'próximo control');t.eq(r.cho,25,0,'comida anotada');
   t.eq(r.log,['food','ctl_in']);t.eq(r.store,2,0,'registros guardados al instante');t.ok(r.eta,'llegada estimada futura');t.ok(/25/.test(r.fld),'dato del ciclocomputador: '+r.fld);
   await E(p,()=>{__t.stopNav()});await p.waitForTimeout(200);await E(p,()=>document.querySelector('#mSave').click());await p.waitForTimeout(600);
   const s=await E(p,()=>{const B=__t.BR.list[0],r=__t.load().find(x=>x.id===B.rideId);return {st:B.status,act:__t.BR.active,ride:!!r,km:r&&r.act.dist/1000}});
   t.eq([s.st,s.act,s.ride],['done',null,true],0,'salida unida al brevet');t.eq(s.km,10,0.3);
   /* al terminar se ofrece el informe de la salida, con acceso al del brevet */await p.click('#mdInf');await p.waitForSelector('#infC');t.ok(await p.isVisible('#infB [data-infbr]'),'enlace al informe de brevet')}},
 {name:'brevet: informe planificado vs real con detención larga y deriva del pulso',run:async(p,t)=>{await base(p);
   const r=await E(p,async()=>{const pts=[];let la=-33.4,tt=1.75e9;
     /* 100 km a 7 m/s (25,2 km/h), un punto cada 5 s; parada de 60 min en el km 50; pulso de 130 a 150 ppm a la misma velocidad */
     for(let d=0;d<=100000;d+=35){if(d===50015)tt+=3600;la+=35/111320;tt+=5;pts.push([+la.toFixed(6),-70.6,500,tt,Math.round(130+20*d/100000),85,null])}
     let dist=0;for(let i=1;i<pts.length;i++)dist+=__t.hav(pts[i-1],pts[i]);const el=pts[pts.length-1][3]-pts[0][3];
     await __t.storeNow([{id:'D1',name:'Larga',date:'2026-12-10',time:'07:00',done:true,sport:'ruta',track:[],act:{pts,dist,moving:el-3600,elapsed:el,up:0,start:pts[0][3]*1000,hrAvg:140,hrMax:150}}]);
     const B=__B({km:100,kind:'larga'});B.up=0;B.terrain='llano';B.ctl=[{id:'c',km:50,name:'Café',stop:10,type:'abasto'}];B.rideId='D1';const X=__t.brReport(B);
     const sg=X.segs.find(s=>s.s.a<=45&&s.b>=50);return {stopR:X.stopR,stopP:X.stopP,seg50:sg&&sg.d,real50:X.ctl[0].real,I:X.I.join(' | '),drift:X.fat&&X.fat.drift,M:X.M.dist/1000,gap:X.tAt(100)-X.p.at(100).el}});
   t.eq(r.M,100,0.5,'distancia medida');t.eq(r.stopR,3600,30,'detención real de 60 min');t.ok(r.stopR>r.stopP,'más detenido que lo previsto');
   t.ok(/Detenciones/.test(r.I),'conclusión sobre detenciones: '+r.I);/* la parada ocurre en el km 49,96 (cada paso de 35 m mide 34,96 m con la fórmula de distancia): el paso por el km 50 es después de ella */
   t.eq(r.real50,50000/7+3600,80,'paso por el km 50: 50 km a 7 m/s + 60 min');
   t.ok(r.drift>8,'deriva del pulso detectada: '+(r.drift||0).toFixed(1)+' %')}},
 {name:'brevet: importa los puntos de la ruta como controles en su kilómetro',run:async(p,t)=>{await base(p);
   const r=await E(p,async()=>{const T=[];for(let d=0;d<=100000;d+=500)T.push([-33.4+d/111320,-70.6,500]);
     /* inicio y llegada no son controles; un punto con nombre en el km 40 y uno sin nombre (formato antiguo [lat,lng]) en el km 75 */
     await __t.storeNow([{id:'R2',name:'Ruta con puntos',date:'',done:false,sport:'ruta',track:T,samples:[],wps:[{lat:T[0][0],lng:-70.6,name:'Inicio'},{lat:-33.4+40000/111320,lng:-70.6,name:'Pueblo'},[-33.4+75000/111320,-70.6],{lat:T[T.length-1][0],lng:-70.6,name:'Fin'}],seg:[],km:100,up:0}]);
     const B=__B({km:100,routeId:'R2'});B.ctl=[];const n=__t.brImportWps(B),n2=__t.brImportWps(B);return {n,n2,c:B.ctl.map(c=>[c.km,c.name])}});
   t.eq(r.n,2,0,'dos puntos intermedios');t.eq(r.n2,0,0,'no se duplican al importar otra vez');t.eq(r.c[0][1],'Pueblo');t.eq(r.c[0][0],40,0.1,'km del punto 1');t.eq(r.c[1][0],75,0.1,'km del punto 2')}},
 {name:'brevet: preparación con reglas locales según tu historial',run:async(p,t)=>{await base(p);
   const r=await E(p,async()=>{const L=[],now=Date.now();for(let w=0;w<8;w++){const t0=Math.round((now-(w*7+2)*864e5)/1000),pts=[];let la=-33.4;const km=w===1?130:60;
       for(let d=0;d<=km*1000;d+=100){la+=100/111320;pts.push([+la.toFixed(6),-70.6,500,t0+Math.round(d/7)])}const y=new Date(t0*1000);
       L.push({id:'w'+w,name:'S'+w,date:y.getFullYear()+'-'+String(y.getMonth()+1).padStart(2,'0')+'-'+String(y.getDate()).padStart(2,'0'),done:true,act:{pts,dist:km*1000,moving:Math.round(km*1000/7),elapsed:Math.round(km*1000/7),up:0,start:t0*1000}})}
     await __t.storeNow(L);return ['200','600'].map(k=>__t.brReady(__B({km:+k})))});
   /* 200: referencia 120 km y 60 km/semana; tienes 130 km y (130+7×60)/8 = 68,75 km/semana → «si». 600: 300 km y 180 km/semana → «no» */
   t.eq(r[0].v,'si');t.eq(r[1].v,'no');t.ok(r[1].rec.length>=2,'recomendaciones')}}
];
