/* N5 (2026-12-22): mis tramos. Recorridos sintéticos en una calle recta: 1 punto cada 5 s */
const E=(p,fn,a)=>p.evaluate(fn,a);
/* v m/s; el tramo va del km 1 al 2. off: metros al costado (GPS) */
const line=(v,{off=0,rev=false,t0=1.77e12,L=3000}={})=>{const o=[],k=111320*Math.cos(33.4*Math.PI/180);for(let d=0,t=t0;d<=L;d+=v*5,t+=5)o.push([-33.4+off/110540,-70.6+(rev?L-d:d)/k,500,t]);return o};
const R=(id,date,pts,x={})=>({id,name:id,date,time:'08:00',done:true,sport:'ruta',km:3,act:{dist:0,moving:300,up:0,pts},...x});
const SG=()=>{const k=111320*Math.cos(33.4*Math.PI/180);return {id:'s1',n:'Recta',len:1000,p:[...Array(20).keys()].map(i=>[-33.4,-70.6+(1000+i*1000/19)/k])}};
const run=(p,D)=>E(p,async([D,s])=>{await __t.storeNow(D);return (await __t.sgAll(s)).map(x=>[x.rid,Math.round(x.t)])},[D,SG()]);
module.exports=[
 {name:'tramos: mide el tiempo entre partida y llegada, con ruido del GPS',run:async(p,t)=>{const r=await run(p,[R('a','2026-05-01',line(5)),R('b','2026-06-01',line(10,{off:15}))]);t.eq(r.map(x=>x[0]),['b','a']);t.ok(Math.abs(r[0][1]-100)<=3&&Math.abs(r[1][1]-200)<=3,JSON.stringify(r))}},
 {name:'tramos: no cuenta al revés, por otra calle, incompleto ni con el GPS cortado',run:async(p,t)=>{/* salto imposible del GPS: 500 m en 5 s */const X=q=>(q[1]+70.6)*111320*Math.cos(33.4*Math.PI/180),cut=line(5).filter(q=>X(q)<1300||X(q)>1800).map(q=>X(q)>1500?[...q.slice(0,3),q[3]-100]:q);
   /* desvío: mismo inicio y fin, pero por una calle a 90 m */const des=line(5).map(q=>{const d=(q[1]+70.6)*111320*Math.cos(33.4*Math.PI/180);return d>1150&&d<1850?[q[0]+90/110540,...q.slice(1)]:q});
   t.eq(await run(p,[R('r','2026-05-01',line(5,{rev:true})),R('i','2026-05-02',line(5,{L:1700})),R('c','2026-05-03',cut),R('d','2026-05-04',des)]),[])}},
 {name:'tramos: dos vueltas en la misma salida son dos intentos',run:async(p,t)=>{const a=line(5),z=a[a.length-1][3],b=line(5,{rev:true,t0:z+5}),c=line(10,{t0:b[b.length-1][3]+5});const r=await run(p,[R('v','2026-05-01',[...a,...b,...c])]);t.eq(r.length,2);t.ok(Math.abs(r[0][1]-200)<=4&&Math.abs(r[1][1]-100)<=4,JSON.stringify(r))}},
 {name:'tramos: crear desde una salida, ver intentos, y queda guardado y en el respaldo',run:async(p,t)=>{p.on('dialog',d=>d.accept());await E(p,async D=>{await __t.storeNow(D);__t.sgOpen()},[R('a','2026-05-01',line(5)),R('b','2026-06-01',line(10))]);
   await p.click('[data-sg=new]');await p.selectOption('#sgR','a');await E(p,()=>{for(const [i,v] of [['#sgZ',800],['#sgA',300]]){const e=document.querySelector(i);e.value=v;e.dispatchEvent(new Event('input'))}});t.ok(/1,5\d? km|1,4\d km/.test(await p.textContent('#sgI')),await p.textContent('#sgI'));
   await p.fill('#sgN','<b>Mi recta</b>');await p.click('[data-sg=save]');await p.waitForSelector('.sgk');t.eq(await p.textContent('#sgT'),'<b>Mi recta</b>');t.eq(await p.locator('#sgB [data-sg^=ride]').count(),2);t.ok(/mejor/.test(await p.locator('#sgB [data-sg="ride:b"]').textContent()),'la más rápida');
   t.ok(await E(p,()=>!!localStorage.getItem('salidas-bici-tramos')&&!__t.BK_SKIP.has('salidas-bici-tramos')),'va en el respaldo');await p.click('[data-sg=del]');await p.waitForSelector('[data-sg=new]');t.eq(await E(p,()=>__t.sgList.length),0)}},
];
