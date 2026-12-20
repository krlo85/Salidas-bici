/* BUG-003 · Motor único de métricas (rideMetrics): la misma salida da la misma distancia, desnivel +/−, tiempo en movimiento y km de perfil
   en la cabecera, Rendimiento, Comparador y Análisis altimétrico, sin modificar las salidas guardadas. FIT sintéticos (tests/lib/fit-make.js). */
const {makeFit}=require('../lib/fit-make.js');
const imp=async(p,name,buf)=>{await p.evaluate(()=>{__t.showTab('mine');document.querySelector('#segH').click();document.querySelector('#toast').textContent=''});
  await (await p.$('#actFile')).setInputFiles({name,mimeType:'application/octet-stream',buffer:buf});await p.waitForFunction(()=>/importad|actualizada|Ya estaba/.test(document.querySelector('#toast').textContent),null,{timeout:10000})};
/* cifras de cada pantalla para la salida id (la cabecera se lee del texto de la vista) */
const pantallas=(p,id)=>p.evaluate(async id=>{__t.viewRide(id);await new Promise(r=>setTimeout(r,700));const r=__t.load().find(x=>x.id===id),M=__t.rideMetrics(r);
  const pa=__t.perfActs().acts.find(a=>a.id===id),cm=__t.cmMetrics(r),al=__t.alAnalyze(r),S=__t.rvS;
  const num=s=>+String(s).replace(/[^\d,]/g,'').replace(',','.');const kv={};document.querySelectorAll('#rvK div, #rvs-e .rvk div').forEach(d=>{kv[d.querySelector('small').textContent]=d.querySelector('b').textContent});
  return {M,cab:{dist:Math.round(num(kv['Longitud'])*10)/10,up:num(kv['Desnivel']),asc:num(kv['Ascenso']),dsc:num(kv['Descenso'])},pa:{dist:pa.dist,up:pa.up,dn:pa.dn,mov:pa.mov},
    cm:{dist:cm.dist,up:cm.up,dn:cm.dn,mov:cm.mov},al:{D:Math.round(al.D),up:Math.round(al.up),dn:Math.round(al.dn)},perfil:Math.round(S[S.length-1].d),
    climbsDentro:__t.clForRide(r).every(c=>c.e<=M.dist+1)}},id);
const iguales=(t,x,nombre)=>{const M=x.M;
  t.eq(x.pa,{dist:M.dist,up:M.up,dn:M.dn,mov:M.moving},0,nombre+': Rendimiento = motor');t.eq(x.cm,{dist:M.dist,up:M.up,dn:M.dn,mov:M.moving},0,nombre+': Comparador = motor');
  t.eq(x.al,{D:Math.round(M.dist),up:M.up,dn:M.dn},0,nombre+': Análisis altimétrico = motor');t.eq(x.perfil,Math.round(M.dist),1,nombre+': el perfil termina en la distancia de la salida');
  t.eq(x.cab,{dist:Math.round(M.dist/100)/10,up:M.up,asc:M.up,dsc:M.dn},0,nombre+': cabecera = motor');t.ok(x.climbsDentro,nombre+': subidas dentro de la distancia')};
module.exports=[
 {name:'FIT sintético con totales del equipo: todas las pantallas iguales, con el desnivel − del FIT (total_descent)',run:async(p,t)=>{
   await imp(p,'s.fit',makeFit({start:1797100000,n:2401,step:6,dt:1,hr:140,cad:85,grade:3,asc:400,desc:120}));
   const id=await p.evaluate(()=>__t.load()[0].id),x=await pantallas(p,id);
   t.eq([x.M.dist,x.M.up,x.M.dn,x.M.upSrc,x.M.dnSrc],[14400,400,120,'equipo','equipo'],0,'motor con los totales del equipo');iguales(t,x,'FIT sintético')}},
 {name:'salida grabada con el teléfono (GPS): + y − del mismo cálculo y coherentes con la altura final − inicial',run:async(p,t)=>{
   const id=await p.evaluate(async()=>{const pts=[];let lat=-33.4,e=500,ts=1797200000;const tramo=(n,g)=>{for(let i=0;i<n;i++){lat+=6/111195;e+=g*6/100;ts+=1;pts.push([+lat.toFixed(6),-70.6,+(e+((i*7)%5-2)*0.6).toFixed(1),ts,null,null,null])}};
     tramo(600,0);tramo(900,6);tramo(500,0);tramo(700,-5);tramo(400,0);const P=[];let d=0;for(let i=0;i<pts.length;i++){if(i)d+=__t.hav(pts[i-1],pts[i]);}
     const g=__t.gpsGain(pts);const r={id:'tel',name:'Teléfono',date:'2026-12-01',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:d/1000,up:Math.round(g.up),act:{dist:Math.round(d)-20,moving:3000,elapsed:3100,up:Math.round(g.up),max:30,start:ts*1000,pts,upv:2}};
     await __t.storeNow([r]);return r.id});
   const x=await pantallas(p,id);t.eq([x.M.upSrc,x.M.dnSrc],['gps','gps']);iguales(t,x,'teléfono');
   const net=await p.evaluate(()=>{const S=__t.rideS(__t.load()[0].act.pts),es=S.map(q=>q.e).filter(v=>v!=null);return es[es.length-1]-es[0]});t.eq(x.M.up-x.M.dn,net,8,'subida − bajada ≈ altura final − inicial')}},
 {name:'importación anterior (sin desnivel −) sigue funcionando: bajada deducida y marcada; al reimportar se actualiza sin duplicar',run:async(p,t)=>{
   const fit=makeFit({start:1797300000,n:1801,step:6,dt:1,hr:130,grade:4,asc:300,desc:90});await imp(p,'v.fit',fit);
   await p.evaluate(async()=>{const L=__t.load();const a={...L[0].act,impV:3};delete a.dn;delete a.dnSrc;L[0]={...L[0],name:'Mi nombre',act:a};await __t.storeNow(L)});/* como quedó con la versión anterior */
   let x=await pantallas(p,await p.evaluate(()=>__t.load()[0].id));t.eq(x.M.dnSrc,'derivado',0,'bajada deducida en una importación anterior');iguales(t,x,'importación anterior');
   await imp(p,'v.fit',fit);const r=await p.evaluate(()=>({n:__t.load().length,name:__t.load()[0].name,dn:__t.load()[0].act.dn,v:__t.load()[0].act.impV}));
   t.eq(r,{n:1,name:'Mi nombre',dn:90,v:4},0,'reimportar: desnivel − del FIT, sin duplicar, conservando el nombre')}},
 {name:'salida de Strava (solo desnivel +): bajada deducida y todas las pantallas iguales',run:async(p,t)=>{
   const id=await p.evaluate(async()=>{const pts=[];let lat=-33.4,e=500,ts=1797400000;for(let i=0;i<1500;i++){lat+=6/111195;e+=i<800?0.3:-0.2;ts+=1;pts.push([+lat.toFixed(6),-70.6,+e.toFixed(1),ts,null,null,null])}
     const r={id:'strava-1',name:'De Strava',date:'2026-12-02',time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:9,up:250,src:'strava',act:{dist:8990,moving:1500,elapsed:1600,up:250,start:ts*1000,pts,src:'strava',strava:1,upv:2}};await __t.storeNow([r]);return r.id});
   const x=await pantallas(p,id);t.eq([x.M.upSrc,x.M.dnSrc,x.M.up],['strava','derivado',250]);iguales(t,x,'Strava')}},
 {name:'recalcular no altera ni pierde salidas guardadas (memoria e IndexedDB idénticas antes y después)',run:async(p,t)=>{
   await imp(p,'h.fit',makeFit({start:1797500000,n:1201,step:6,dt:1,grade:2,asc:150,desc:40}));
   const antes=await p.evaluate(async()=>[JSON.stringify(__t.load()),JSON.stringify(await __t.IDB.get('rides'))]);
   await p.evaluate(async()=>{for(const r of __t.load()){__t.rideMetrics(r);__t.alAnalyze(r);__t.cmMetrics(r);__t.clForRide(r)}__t.perfActs();__t.viewRide(__t.load()[0].id);await new Promise(r=>setTimeout(r,600))});
   const desp=await p.evaluate(async()=>[JSON.stringify(__t.load()),JSON.stringify(await __t.IDB.get('rides'))]);t.ok(antes[0]===desp[0],'memoria idéntica');t.ok(antes[1]===desp[1],'IndexedDB idéntica')}},
 {name:'versiones de caché: CL_V 4, IMP_V 4 y MET_V en las claves (las subidas se recalculan con los km escalados)',run:async(p,t)=>{
   t.eq(await p.evaluate(()=>[__t.CL_V,__t.IMP_V,__t.MET_V]),[4,4,1]);
   await imp(p,'c.fit',makeFit({start:1797600000,n:2401,step:6,dt:1,grade:5,asc:700,desc:0}));const r=await p.evaluate(()=>{const r=__t.load()[0],C=__t.clForRide(r);return {d:r.act.dist,e:C.length?C[C.length-1].e:0,sc:__t.rideS(r.act.pts,r.act.dist).scale}});
   t.ok(r.e<=r.d+1&&r.e>r.d-200,'la última subida termina en la distancia de la salida: '+Math.round(r.e)+' / '+r.d);t.ok(Math.abs(r.sc-1)<=0.05,'escala ≤ 5 %: '+r.sc)}},
 {name:'las pantallas consumen el motor: al cambiar lo que entrega rideMetrics (tiempo, distancia, desnivel) cambian cabecera, panel del perfil, Rendimiento y Comparador',run:async(p,t)=>{
   await imp(p,'m.fit',makeFit({start:1797700000,n:1801,step:6,dt:1,hr:140,grade:3,asc:320,desc:100}));const id=await p.evaluate(()=>__t.load()[0].id);
   /* motor alterado: el doble de tiempo en movimiento, 1 km más y otro desnivel; los datos guardados no cambian */
   await p.evaluate(()=>{window.__rm=__t.rideMetrics;__t.rideMetrics=r=>{const m=window.__rm(r);return m&&{...m,moving:m.moving*2,dist:m.dist+1000,up:m.up+111,dn:m.dn+22}}});
   const exp=await p.evaluate(id=>{const r=__t.load().find(x=>x.id===id),m=__t.rideMetrics(r),A=r.act;return {mov:m.moving,dist:m.dist,up:m.up,dn:m.dn,vel:m.dist/m.moving*3.6,guardado:{mov:A.moving,dist:A.dist,up:A.up}}},id);
   t.ok(exp.mov!==exp.guardado.mov&&exp.up!==exp.guardado.up,'el motor alterado difiere de lo guardado');
   const pad=n=>String(n).padStart(2,'0'),hms=x=>pad(Math.floor(x/3600))+':'+pad(Math.floor(x%3600/60))+':'+pad(x%60),nf=(v,d)=>v.toFixed(d).replace('.',',');
   /* cabecera */
   await p.evaluate(id=>__t.viewRide(id),id);await p.waitForTimeout(700);
   const kv=await p.evaluate(()=>{const o={};document.querySelectorAll('#rvK div, #rvs-e .rvk div, #rvs-v .rvk div').forEach(d=>{o[d.querySelector('small').textContent]=d.querySelector('b').textContent});return o});
   t.eq(kv['Tiempo en movimiento'],hms(exp.mov),0,'cabecera: tiempo del motor');t.eq(kv['Velocidad media'],nf(exp.vel,1)+' km/h',0,'cabecera: velocidad media = distancia/tiempo del motor');
   t.eq(kv['Longitud'],nf(exp.dist/1000,1)+' km',0,'cabecera: distancia del motor');t.eq(kv['Desnivel'],exp.up.toLocaleString('es-CL')+' m',0,'cabecera: desnivel +');t.eq(kv['Descenso'],exp.dn.toLocaleString('es-CL')+' m',0,'cabecera: desnivel −');
   /* panel del perfil a pantalla completa */
   await p.evaluate(()=>{__t.rvK='e';__t.rvFull(true)});await p.waitForTimeout(400);
   const sum=await p.evaluate(()=>document.querySelector('#rvSum').innerText);
   const mi=Math.round(exp.mov/60);t.ok(sum.includes(String(Math.floor(mi/60)).padStart(2,'0')+':'+String(mi%60).padStart(2,'0')),'panel: tiempo del motor (hh:mm) ('+sum.replace(/\n/g,' ')+')');t.ok(sum.includes(exp.up+' m'),'panel: desnivel del motor');t.ok(sum.includes(nf(exp.dist/1000,1)+' km'),'panel: distancia del motor');
   /* Rendimiento y Comparador */
   const pc=await p.evaluate(id=>{const a=__t.perfActs().acts.find(x=>x.id===id),c=__t.cmMetrics(__t.load().find(x=>x.id===id));return {pa:{mov:a.mov,dist:a.dist,up:a.up},cm:{mov:c.mov,v:c.v,dist:c.dist,up:c.up,dn:c.dn}}},id);
   t.eq(pc.pa,{mov:exp.mov,dist:exp.dist,up:exp.up},0,'Rendimiento consume el motor');t.eq(pc.cm,{mov:exp.mov,v:exp.vel,dist:exp.dist,up:exp.up,dn:exp.dn},1e-9,'Comparador consume el motor (tiempo y velocidad media)');
   /* restaurar y comprobar que lo guardado no cambió */
   await p.evaluate(()=>{__t.rideMetrics=window.__rm});const g=await p.evaluate(id=>{const A=__t.load().find(x=>x.id===id).act;return {mov:A.moving,dist:A.dist,up:A.up}},id);t.eq(g,exp.guardado,0,'datos guardados intactos')}},
];
