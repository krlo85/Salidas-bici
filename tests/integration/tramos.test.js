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
 {name:'tramos: partida y llegada tocando el mapa, arrastrando y con ajuste fino; luego se edita y se recalculan los tiempos',run:async(p,t)=>{p.on('dialog',d=>d.accept());const OUT=require('path').join(__dirname,'..','out')+'/';
   await E(p,async D=>{await __t.storeNow(D);__t.sgOpen()},[R('a','2026-05-01',line(5)),R('b','2026-06-01',line(10))]);await p.click('[data-sg=new]');await p.selectOption('#sgR','a');await p.waitForTimeout(300);
   /* píxel de la pantalla que corresponde a d metros del recorrido, con un desvío de dedo de 12 px */
   const px=(d,dy=0)=>E(p,([d,dy])=>{const c=__t.sgAtD(__t.sgNew.S,d),q=__t.sgMap.latLngToContainerPoint([c.lat,c.lng]),b=document.querySelector('#sgM').getBoundingClientRect();return [b.x+q.x,b.y+q.y+dy]},[d,dy]);
   const st=()=>E(p,()=>[__t.sgNew.a,__t.sgNew.z,__t.sgNew.act]);
   await E(p,()=>document.querySelector('#sgM').scrollIntoView({block:'center'}));
   await p.mouse.click(...await px(1000,12));let s=await st();t.ok(Math.abs(s[0]-1000)<12&&s[2]==='z','tocar pone la partida y pasa a la llegada: '+s);await p.waitForTimeout(350);
   await p.mouse.click(...await px(2000,12));s=await st();t.ok(Math.abs(s[1]-2000)<12,'tocar pone la llegada: '+s);await p.waitForTimeout(350);
   await p.click('[data-sgact=a]');await p.waitForTimeout(200);await p.evaluate(()=>__t.sgMap.fitBounds([[-33.4,-70.6],[-33.4,-70.568]],{animate:false}));await p.mouse.click(...await px(2000));t.ok((await st())[2]==='z','tocar el círculo L lo elige');await p.waitForTimeout(350);
   await p.mouse.click(...await px(1500,-90));t.eq(await st(),s,0,'lejos del recorrido no mueve nada');
   /* arrastrar la llegada, con el dedo saliéndose de la línea: queda sobre el recorrido */
   const A=await px(2000),Z=await px(2400,18);await p.mouse.move(...A);await p.mouse.down();await p.mouse.move((A[0]+Z[0])/2,Z[1],{steps:4});await p.mouse.move(...Z,{steps:4});await p.mouse.up();s=await st();t.ok(Math.abs(s[1]-2400)<15,'arrastrar: '+s);
   t.ok(await E(p,()=>Math.abs(__t.sgNew.m.z.getLatLng().lat+33.4)<1e-6),'el punto queda sobre la línea');
   /* ajuste fino */const z0=s[1];await p.click('[data-sgnu="-50"]');await p.click('[data-sgnu="10"]');s=await st();t.eq(s[1],z0-40,.01,'−50 y +10');
   await p.click('[data-sgact=a]');await p.click('[data-sgnu="10"]');t.ok(await E(p,()=>__t.sgMap.getZoom()>=16),'elegir un punto acerca el mapa');await p.screenshot({path:OUT+'tramo-crear.png'});
   t.ok(await E(p,()=>document.querySelector('#sgw .sbox').scrollWidth<=document.querySelector('#sgw .sbox').clientWidth+1),'sin desborde');
   await p.fill('#sgN','Mi recta');await p.click('[data-sg=save]');await p.waitForSelector('[data-sg=edit]');
   /* editar: abre donde estaba; cambiar solo el nombre no toca el trazado */
   const g0=await E(p,()=>JSON.stringify([__t.sgList[0].p,__t.sgList[0].len,__t.sgList[0].id]));const est=await E(p,()=>__t.sgNew===null);t.ok(est,'sin edición abierta');
   await p.click('[data-sg=edit]');await p.waitForSelector('#sgN');t.eq(await p.inputValue('#sgN'),'Mi recta');const e0=await st();t.ok(Math.abs(e0[0]-s[0]-10)<3&&Math.abs(e0[1]-s[1])<3,'abre en su lugar: '+e0+' / '+s);
   await p.fill('#sgN','Recta corta');await p.click('[data-sg=save]');await p.waitForSelector('[data-sg=edit]');t.eq(await p.textContent('#sgT'),'Recta corta');t.eq(await E(p,()=>JSON.stringify([__t.sgList[0].p,__t.sgList[0].len,__t.sgList[0].id])),g0);
   /* acortar 500 m: mismo tramo, tiempos nuevos en todas las salidas */
   const T=()=>E(p,async()=>(await __t.sgAll(__t.sgList[0])).map(x=>Math.round(x.t)));const t0=await T();
   await p.click('[data-sg=edit]');await p.click('[data-sgact=z]');for(let i=0;i<10;i++)await p.click('[data-sgnu="-50"]');await p.click('[data-sg=save]');await p.waitForSelector('[data-sg=edit]');
   const t1=await T();t.ok(t1.length===2&&Math.abs(t0[0]-t1[0]-50)<=4&&Math.abs(t0[1]-t1[1]-100)<=6,'tiempos: '+t0+' → '+t1);t.eq(await E(p,()=>[__t.sgList.length,JSON.parse(localStorage.getItem('salidas-bici-tramos')).length]),[1,1]);
   /* cancelar no cambia nada */const g1=await E(p,()=>localStorage.getItem('salidas-bici-tramos'));await p.click('[data-sg=edit]');await p.click('[data-sgnu="50"]');await p.click('[data-sg=back]');await p.waitForSelector('[data-sg=edit]');t.eq(await E(p,()=>localStorage.getItem('salidas-bici-tramos')),g1)}},
 {name:'tramos: en una calle de ida y vuelta, tocar elige la pasada que corresponde',run:async(p,t)=>{const a=line(5),b=line(5,{rev:true,t0:a[a.length-1][3]+5});await E(p,async D=>{await __t.storeNow(D);__t.sgCreate('v')},[R('v','2026-05-01',[...a,...b])]);
   const r=await E(p,()=>{const N=__t.sgNew,ll=d=>{const c=__t.sgAtD(N.S,d);return L.latLng(c.lat,c.lng)},o=[];__t.sgSet('z',2500);__t.sgPut('a',ll(1000));o.push(N.a);__t.sgPut('z',ll(2000));o.push(N.z);__t.sgSet('z',5800);__t.sgSet('a',3500);__t.sgPut('z',ll(1000));o.push(N.z,N.a<N.z);return o});
   t.ok(Math.abs(r[0]-1000)<5&&Math.abs(r[1]-2000)<5&&Math.abs(r[2]-5000)<30&&r[3],JSON.stringify(r))}},
];
