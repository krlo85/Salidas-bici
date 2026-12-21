/* Perfil de desnivel de una salida con un corte del GPS (reporte del usuario 2026-12-20, captura de «Lo Vasquez 2026»):
   el relleno gris salía como triángulos diagonales sobre el gráfico porque los tramos se cerraban contra el suelo como uno solo.
   Ahora cada tramo se rellena hasta el suelo por separado. Camino real: vista de la salida → título «Desnivel» (pantalla completa). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.evaluate(async()=>{const pts=[];let la=-33.40,e=500,t=Date.parse('2026-12-01T12:00:00Z')/1000;
  /* alto y plano 30 km · corte del GPS (salto de 3 km sin puntos) · bajada 8 km · plano 30 km · subida 6 km al 5 % */
  const run=(L,g)=>{for(let x=0;x<L;x+=40){la+=40/111320;e+=g/100*40;t+=40/7;pts.push([+la.toFixed(6),-70.6,Math.round(e*10)/10,Math.round(t)])}};
  run(30000,0);la+=3000/111320;t+=20;run(8000,-4);run(30000,0);run(6000,5);
  let dist=0;for(let i=1;i<pts.length;i++)dist+=(pts[i][0]-pts[i-1][0])*111320;
  await __t.storeNow([{id:'A',name:'Con corte',date:'2026-12-01',time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:dist/1000,up:0,act:{dist,moving:pts[pts.length-1][3]-pts[0][3],elapsed:0,up:300,start:pts[0][3]*1000,pts,upv:2}}])});
await p.reload();await p.waitForTimeout(1200);
await p.evaluate(()=>__t.viewRide('A'));await p.waitForTimeout(1200);
ok(new Set((await p.evaluate(()=>__t.rvS.map(q=>q.sg)))).size>=2,'la salida tiene un corte del GPS');
await p.click('#rvs-e button.rvsh2');await p.waitForTimeout(700);
const r=await p.evaluate(()=>{const s=document.querySelector('#rvChart'),H=s.clientHeight,bot=H-20;
  const f=[...s.querySelectorAll('path')].find(e=>e.getAttribute('fill')==='var(--mute)');if(!f)return {err:'sin relleno gris'};
  const sub=f.getAttribute('d').split('M').filter(Boolean);
  return {n:sub.length,bad:sub.filter(q=>{const n=q.replace(/Z$/,'').split('L').map(c=>c.split(',').map(Number));const a=n[0],z=n[n.length-1],y=n[n.length-2];
    /* cada tramo: termina bajando al suelo y vuelve al suelo bajo su primer punto, y se cierra */
    return !/Z$/.test(q)||Math.abs(z[1]-bot)>.6||Math.abs(y[1]-bot)>.6||Math.abs(z[0]-a[0])>.6}).length}});
ok(!r.err,r.err||'hay relleno gris');ok(r.n>=2,'el relleno tiene un tramo por cada lado del corte ('+r.n+')');
ok(r.bad===0,'cada tramo se cierra contra el suelo bajo sí mismo, sin triángulos diagonales ('+r.bad+' mal cerrados)');
await p.locator('#rvPan').screenshot({path:OUT+'perfil-corte.png'});
/* lo mismo en «Perfil de velocidad» (segunda captura del usuario: triángulos azules) */
await p.selectOption('#rvSel','v');await p.waitForTimeout(500);
const v=await p.evaluate(()=>{const s=document.querySelector('#rvChart'),bot=s.clientHeight-20;
  const f=[...s.querySelectorAll('path')].find(e=>e.getAttribute('opacity')==='.1');if(!f)return {err:'sin relleno'};
  const sub=f.getAttribute('d').split('M').filter(Boolean);
  return {n:sub.length,bad:sub.filter(q=>{const n=q.replace(/Z$/,'').split('L').map(c=>c.split(',').map(Number));const a=n[0],z=n[n.length-1],y=n[n.length-2];
    return !/Z$/.test(q)||Math.abs(z[1]-bot)>.6||Math.abs(y[1]-bot)>.6||Math.abs(z[0]-a[0])>.6}).length}});
ok(!v.err&&v.n>=2&&v.bad===0,'velocidad: '+v.n+' tramos, '+v.bad+' mal cerrados');
await p.locator('#rvPan').screenshot({path:OUT+'perfil-corte-v.png'});
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
