/* Informe de la salida (2026-12-24): reúne resultados ya calculados y los compara solo con salidas anteriores */
const E=(p,fn,a)=>p.evaluate(fn,a),K=111320*Math.cos(33.4*Math.PI/180),OUT=require('path').join(__dirname,'..','out')+'/';
/* km en línea recta a v m/s con una subida de 2 km al 6 % desde el km 4; un punto cada 4 s */
const R=(id,date,km,v,{hr=140,lat=-33.4,esf}={})=>{const t0=Date.parse(date+'T12:00:00Z')/1000,o=[],e=d=>500+Math.max(0,Math.min(2000,d-4000))*.06-Math.max(0,Math.min(2000,d-8000))*.06;let i=0;for(let d=0;d<=km*1000;d+=v*4,i++)o.push([lat,-70.6+d/K,e(d),t0+i*4,hr,null,null]);
  return {id,name:'Salida '+id,date,time:'08:00',done:true,sport:'ruta',km,wps:[],track:[],seg:[],samples:[],...(esf?{esf}:{}),act:{dist:km*1000,moving:(i-1)*4,elapsed:(i-1)*4,up:120,start:t0*1000,max:v*3.6+2,hrAvg:hr,hrMax:hr,pts:o}}};
const L=()=>[R('a','2026-05-01',20,6),R('b','2026-05-08',20,6.5),R('c','2026-05-15',30,6,{lat:-33.5}),R('d','2026-05-22',20,7),R('e','2026-05-29',40,8)];
const SG=()=>({id:'s1',n:'Recta',len:1000,p:[...Array(20).keys()].map(i=>[-33.4,-70.6+(1000+i*1000/19)/K])});
const get=(p,L,id)=>E(p,async([L,s,id])=>{localStorage.setItem('salidas-bici-tramos',JSON.stringify([s]));await __t.storeNow(L);const o=await __t.infData(__t.load().find(r=>r.id===id),()=>true,()=>{});
  return {recs:o.recs.map(x=>[x.R.k,x.still]),avg:o.avg&&[o.avg.n,Math.round(o.avg.dist/1000)],route:o.route&&[o.route.n,o.route.best.id,o.route.last.id],segs:o.segs.map(x=>[Math.round(x.t),x.p&&Math.round(x.p)]),cls:o.cls.map(x=>[x.n,x.p&&x.c.t<x.p]),tx:__t.infConclude(o).join(' ')}},[L,SG(),id]);
module.exports=[
 {name:'informe: compara una salida antigua solo con las anteriores',run:async(p,t)=>{
   const d=await get(p,L(),'d');t.eq(d.avg,[3,23]);t.eq(d.route,[2,'b','b']);t.eq(d.recs,[['spd',false],['vmax',false]],0,'era récord y la e lo superó después');
   t.ok(d.segs.length===1&&Math.abs(d.segs[0][0]-143)<=3&&Math.abs(d.segs[0][1]-154)<=3,'tramo: '+JSON.stringify(d.segs));t.eq(d.cls,[[2,true]]);
   t.ok(/2 récords personales/.test(d.tx)&&/mejor tiempo en este recorrido/.test(d.tx)&&/Recta/.test(d.tx),d.tx);t.ok(!/descansar/.test(d.tx),'sin consejos de recuperación en una antigua');
   const a=await get(p,L(),'a');t.eq([a.recs,a.avg,a.route],[[],null,null]);t.ok(/pocas salidas/.test(a.tx),a.tx);
   const e=await get(p,L(),'e');t.ok(/más exigente/.test(e.tx),e.tx);t.eq(e.recs.find(x=>x[0]==='dist'),['dist',true])}},
 {name:'informe: aconseja descanso solo en la última salida reciente y exigente',run:async(p,t)=>{
   const h=await E(p,()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
   const x=await get(p,[...L(),R('z',h,45,6,{esf:{rpe:9}})],'z');t.ok(/9 sobre 10/.test(x.tx)&&/conviene descansar/.test(x.tx),x.tx)}},
 {name:'informe: se abre desde la ficha, se anota el esfuerzo y vuelve; salidas sin pulso no fallan; no cambia los datos',run:async(p,t)=>{
   const D=L();D[3].name='<i>Cuarta</i>';D.push(R('n','2026-06-05',10,6,{hr:null}));const at=(p,s)=>E(p,s=>!!document.elementFromPoint(195,500).closest(s),s);
   await E(p,async([D,s])=>{localStorage.setItem('salidas-bici-tramos',JSON.stringify([s]));await __t.storeNow(D);window._a=JSON.stringify(__t.load().map(r=>r.act));__t.viewRide('d')},[D,SG()]);await p.waitForTimeout(400);
   await p.click('#rvInf');await p.waitForSelector('#infC');t.ok(await at(p,'#infw'),'encima de la ficha');t.ok((await p.textContent('#infS0')).startsWith('<i>Cuarta</i>'));
   for(const s of ['#infR','#infP','#infS','#infU','#infH','#infE'])t.eq(await p.locator(s).count(),1,0,s);
   t.ok(await E(p,()=>{const b=document.querySelector('#infw .sbox');return b.scrollWidth<=b.clientWidth+1&&[...b.querySelectorAll('.card em,.card td,.card button,.card b')].every(x=>x.getBoundingClientRect().right<=x.closest('.card').getBoundingClientRect().right-14&&(x.tagName!=='BUTTON'||x.scrollWidth<=x.clientWidth+1))}),'sin desborde ni textos cortados');t.ok(!/undefined|NaN|null/.test(await p.textContent('#infB')),'sin valores rotos');
   await p.setViewportSize({width:390,height:2300});await p.screenshot({path:OUT+'informe.png'});await p.setViewportSize({width:390,height:844});
   await p.click('[data-infes]');await p.waitForTimeout(150);await p.click('#esB [data-esv="rpe:6"]');await p.click('#esOk');await p.waitForFunction(()=>/6 de 10/.test(document.querySelector('#infE')?.textContent||''));
   await p.click('#infS [data-infsg]');await p.waitForTimeout(300);t.ok(await at(p,'#sgw'),'abre el tramo');await p.click('#sgwBack');await p.waitForTimeout(100);await p.click('#sgwBack');t.ok(await at(p,'#infw'),'vuelve al informe');
   await p.click('#infP [data-tl=b]');await p.waitForTimeout(400);t.eq(await p.textContent('#rvT'),'Salida b');t.ok(await at(p,'#rv'),'la otra salida a la vista');
   await E(p,()=>__t.viewRide('n'));await p.waitForTimeout(300);await p.click('#rvInf');await p.waitForSelector('#infC');t.ok(/no tiene pulso/.test(await p.textContent('#infH')));t.ok(!/undefined|NaN|null/.test(await p.textContent('#infB')));
   await p.click('#infBack');t.ok(await at(p,'#rv'));t.ok(await E(p,()=>window._a===JSON.stringify(__t.load().map(r=>r.act))),'datos grabados intactos')}},
];
