/* N2 (2026-12-22): ruta circular. BRouter simulado: une los puntos en línea recta, con caminos 1,3 veces más largos según el informe */
const E=(p,fn,a)=>p.evaluate(fn,a);
const br=o=>async p=>{p.__n=0;await p.route('https://brouter.de/**',r=>{p.__n++;const H={'access-control-allow-origin':'*'};if(o&&o.fail)return r.fulfill({status:500,headers:H,body:'x'});
  const P=new URL(r.request().url()).searchParams.get('lonlats').split('|').map(x=>x.split(',').map(Number)),c=[];let m=0;const k=111320*Math.cos(33.4*Math.PI/180);
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot((b[0]-a[0])*k,(b[1]-a[1])*110540),n=Math.max(2,Math.round(l/50));m+=l;for(let j=0;j<n;j++)c.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,500])}c.push([...P[P.length-1],500]);
  r.fulfill({status:200,contentType:'application/json',headers:H,body:JSON.stringify({features:[{geometry:{coordinates:c},properties:{'track-length':String(Math.round(m)),'filtered ascend':'100',messages:[]}}]})})})};
const casa=p=>E(p,()=>{localStorage.setItem('salidas-bici-casa',JSON.stringify({lat:-33.4,lng:-70.6}));__t.showTab('plan')});
module.exports=[
 {name:'circular: propone 3 circuitos que parten y vuelven, cerca de los km pedidos',setup:br(),run:async(p,t)=>{const R=await E(p,async()=>(await __t.lpFind([-33.4,-70.6],40,null,'')).map(x=>[x.km,x.rep,__t.hav(x.T[0],x.T[x.T.length-1])]));t.eq(R.length,3);R.forEach(x=>t.ok(Math.abs(x[0]-40)<4&&x[1]<.1&&x[2]<50,JSON.stringify(x)));t.ok(p.__n<=16,'consultas: '+p.__n)}},
 {name:'circular: detecta lo repetido y la calle sin salida',run:async(p,t)=>{const r=await E(p,()=>{const L=(a,b,n=40)=>[...Array(n).keys()].map(i=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]),A=[-33.4,-70.6],B=[-33.4,-70.58],C=[-33.39,-70.58],D=[-33.41,-70.58],Z=[-33.41,-70.6];
    const iv=[...L(A,B),...L(B,A)],sq=[...L(A,B),...L(B,D),...L(D,Z),...L(Z,A)],sp=[...L(A,B),...L(B,C),...L(C,B),...L(B,D),...L(D,Z),...L(Z,A)];return {iv:__t.lpRepeat(iv),sq:__t.lpRepeat(sq),s:__t.lpSpur(sp,C),no:__t.lpSpur(sq,D)}});
   t.ok(r.iv>.4&&r.sq<.05,JSON.stringify(r));t.ok(r.s&&Math.abs(r.s[0]+33.4)<.0006,'vuelve a la entrada: '+r.s);t.eq(r.no,null)}},
 {name:'circular: desde Planificar se elige uno y queda como ruta editable',setup:br(),run:async(p,t)=>{await casa(p);await E(p,()=>document.querySelector('#bLoopA').click());t.ok(/tu casa/.test(await p.textContent('#lpS')));await p.fill('#lpKm','30');await p.click('#lpGo');await p.waitForSelector('[data-lp]',{timeout:15000});const n=p.__n;await p.click('[data-lp="0"]');await p.waitForTimeout(800);
   const r=await E(p,()=>({w:__t.wps.length,ig:__t.wps[0].lat===__t.wps[4].lat,km:__t.stats().D/1000,m:document.querySelector('#mLoop').hidden}));t.eq([r.w,r.ig,r.m],[5,true,true]);t.ok(Math.abs(r.km-30)<4,r.km+' km');t.eq(p.__n,n,0,'no vuelve a pedir la ruta ya calculada')}},
 {name:'circular: sin servicio avisa y se puede reintentar',setup:br({fail:true}),run:async(p,t)=>{await casa(p);await E(p,()=>document.querySelector('#bLoopA').click());await p.click('#lpGo');await p.waitForFunction(()=>/No encontré/.test(document.querySelector('#lpS').textContent));t.ok(await p.isEnabled('#lpGo'),'botón activo')}},
];
