/* Desacoplamiento cardíaco (2026-12-24). Salidas sintéticas con resultado conocido, sin ruido */
const E=(p,fn,a)=>p.evaluate(fn,a),K=111320*Math.cos(33.4*Math.PI/180),OUT=require('path').join(__dirname,'..','out')+'/';
/* min minutos, un punto cada 2 s; f = avance 0–1. v m/s, hr, pw, e(f,d) altura */
const R=(id,date,min,{v=()=>7,hr=()=>140,pw,e=()=>500,stop}={})=>{const t0=Date.parse(date+'T12:00:00Z')/1000,o=[],n=min*30;let d=0,t=t0;for(let i=0;i<=n;i++){const f=i/n;if(i){d+=v(f)*2;t+=2}
    if(stop&&i===Math.round(n*stop))for(let k=0;k<300;k++){t+=2;o.push([-33.4,-70.6+d/K,e(f,d),t,95])}o.push([-33.4,-70.6+d/K,e(f,d),t,hr(f)==null?null:Math.round(hr(f)),null,pw?Math.round(pw(f)):null])}
  const H=o.map(q=>q[4]).filter(x=>x);return {id,name:'Salida '+id,date,time:'08:00',done:true,sport:'ruta',km:d/1000,wps:[],track:[],seg:[],samples:[],act:{dist:d,moving:min*60,elapsed:t-t0,up:0,start:t0*1000,max:26,hrAvg:H.length?140:null,hrMax:H.length?160:null,pts:o}}};
const mitad=(a,b)=>f=>f<.55?a:b;/* con 10 min fuera de 100, la mitad comparada cae en 0,55 */
const calc=(p,L)=>E(p,L=>L.map(r=>{const x=__t.dcRide(r);return x.ok?[x.by,+x.pct.toFixed(1),x.low.length]:x.why}),L);
module.exports=[
 {name:'desacoplamiento: cálculo exacto con velocidad y con potencia',run:async(p,t)=>{
   const r=await calc(p,[R('a','2026-01-01',100),R('b','2026-01-02',100,{hr:mitad(140,154)}),R('c','2026-01-03',100,{hr:mitad(150,140)}),R('w','2026-01-04',100,{pw:mitad(200,190),hr:mitad(140,147)})]);
   t.eq(r[0],['v',0,0],0,'parejo');t.eq(r[1][1],9.1,.15,'140→154 a igual velocidad = 9,1 %');t.eq(r[2][1],-7.1,.15,'baja el pulso');t.eq([r[3][0],r[3][2]],['pw',0]);t.eq(r[3][1],9.5,.15,'(200/140 → 190/147) = 9,5 %')}},
 {name:'desacoplamiento: calentamiento, pausas, bajadas y pulso inválido no alteran el resultado',run:async(p,t)=>{
   const r=await calc(p,[R('cal','2026-01-01',100,{hr:f=>f<.09?100:140}),R('par','2026-01-02',100,{stop:.7}),
     /* la segunda mitad trae una bajada rápida con pulso bajo */R('baj','2026-01-03',100,{v:f=>f>.7&&f<.8?14:7,hr:f=>f>.7&&f<.809?105:140,e:(f,d)=>f<=.7?500:f<.8?500-(f-.7)*8400:-340}),
     R('mal','2026-01-04',100,{hr:f=>Math.floor(f*1000)%50===0?250:140})]);
   r.forEach((x,i)=>t.ok(Array.isArray(x)&&Math.abs(x[1])<.6,['calentamiento','pausa','bajada','pulso 250'][i]+': '+x))}},
 {name:'desacoplamiento: sin datos suficientes explica por qué y no da un número; los dudosos se marcan',run:async(p,t)=>{
   const r=await calc(p,[R('s','2026-01-01',100,{hr:()=>null}),R('k','2026-01-02',35),R('cerro','2026-01-03',100,{e:(f,d)=>500+d*.06}),R('ne','2026-01-04',100,{e:()=>null}),
     R('rit','2026-01-05',100,{v:mitad(6,8),hr:mitad(130,155)}),R('fal','2026-01-06',100,{e:(f,d)=>f<.55?500+d*.01:731-(d-23100)*.01})]);
   t.ok(/pulso/.test(r[0])&&/40 minutos/.test(r[1])&&/subidas/.test(r[2])&&/altura/.test(r[3]),JSON.stringify(r.slice(0,4)));t.ok(r[4][2]>0,'cambio de ritmo: '+r[4]);t.ok(r[5][2]>0,'ida subiendo y vuelta bajando: '+r[5])}},
 {name:'desacoplamiento: se abre desde la salida y desde Performance, compara con otras y vuelve a la salida',run:async(p,t)=>{
   const L=[R('a','2026-12-01',100),R('b','2026-12-08',100,{hr:mitad(140,154)}),R('c','2026-12-15',100,{hr:mitad(145,140)}),R('w','2026-12-16',100,{pw:()=>200,hr:mitad(140,146)}),R('x','2026-12-17',30)];L[1].name='<i>Larga</i>';
   await E(p,async L=>{await __t.storeNow(L);__t.viewRide('b')},L);await p.waitForTimeout(500);const B=p.locator('#rvBody [data-dc=b]');t.ok(/\+9,1 % · Moderado/.test(await B.textContent()),await B.textContent());
   await B.click();await p.waitForFunction(()=>document.querySelector('#dcH .pkl'));t.ok(await E(p,()=>!!document.elementFromPoint(195,300).closest('#pkw')),'la hoja queda encima');t.ok((await p.textContent('#pkS')).startsWith('<i>Larga</i>'));
   t.ok(/140 ppm\s*154 ppm/.test(await p.textContent('#pkB .tb')),await p.textContent('#pkB .tb'));t.eq(await p.locator('#dcH li').count(),2,0,'solo las de velocidad');t.eq(await p.locator('#dcB svg').count(),1);
   t.ok(await E(p,()=>document.querySelector('#pkw .sbox').scrollWidth<=document.querySelector('#pkw .sbox').clientWidth+1),'sin desborde');await p.screenshot({path:OUT+'desacople.png',fullPage:false});
   await p.click('#dcH [data-dc=c]');await p.waitForTimeout(150);t.ok((await p.textContent('#pkS')).includes('Salida c'),'pasa a otra');await p.click('#pkB .pri[data-tl]');await p.waitForTimeout(500);
   t.eq(await p.textContent('#rvT'),'Salida c');t.ok(await E(p,()=>!!document.elementFromPoint(195,600).closest('#rv')),'la salida a la vista');
   await E(p,()=>__t.viewRide('x'));await p.waitForTimeout(300);t.ok(/40 minutos/.test(await p.textContent('#rvs-hr')),'corta: dice por qué');await p.click('#rvBack');
   await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(200);if(!await p.isVisible('.psec[data-psec=hr]'))await p.click('#bPerf');await p.click('[data-pf=all]');/* todo el período: con el predeterminado (el año) fallaba al cambiar de año */await p.waitForTimeout(200);
   await p.click('.psec[data-psec=hr] > summary');await p.waitForFunction(()=>document.querySelectorAll('#pDC li').length>=4);t.ok(/Con potencia/.test(await p.textContent('#pDC'))&&/Con velocidad en plano/.test(await p.textContent('#pDC')),'separadas');t.eq(await p.locator('#dcGv svg').count(),1);
   await p.locator('#pDC').scrollIntoViewIfNeeded();await p.screenshot({path:OUT+'desacople-perf.png'});await p.click('#pDC [data-dc=a]');t.ok(await p.isVisible('#pkw'))}},
];
