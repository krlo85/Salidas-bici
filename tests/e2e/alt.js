const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
await p.evaluate(async()=>{
  const mk=(id,name,date,tr,step,o={})=>{let r=11;const rnd=()=>{r=(r*9301+49297)%233280;return r/233280};const pts=[];let la=-33.40,e=600,t=Date.parse(date+'T12:00:00Z')/1000;
    tr.forEach(([L,g,v])=>{for(let x=0;x<L;x+=step){la+=step/111320;e+=g/100*step;t+=step/v;pts.push([+la.toFixed(6),-70.6,Math.round((e+(rnd()-.5)*4)*10)/10,Math.round(t),null,null,null])}});
    if(o.spikes)[200,450].forEach(i=>{pts[i][2]+=80});if(o.gap){const a=Math.floor(pts.length*.4),z=Math.floor(pts.length*.55);for(let i=a;i<z;i++)pts[i][2]=null}if(o.noE)pts.forEach(q=>q[2]=null);
    let dist=0;for(let i=1;i<pts.length;i++)dist+=Math.abs(pts[i][0]-pts[i-1][0])*111320;
    return {id,name,date,time:'09:00',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km:dist/1000,up:0,act:{dist,moving:pts[pts.length-1][3]-pts[0][3],elapsed:0,up:0,start:pts[0][3]*1000,pts,upv:2}}};
  const T=[[3000,0,8],[2000,4,5],[1500,10,3],[1000,14,2.2],[3000,-6,12],[2000,0,8]];
  const T2=[[2000,0,8],[3000,5,4.5],[2000,-5,11],[3000,3,6]];
  const big=[];for(let k=0;k<10;k++)big.push([4000,k%2?-4:4,6]);
  await __t.storeNow([mk('P','Perfil conocido','2026-12-01',T,20,{spikes:true}),mk('Q','Otra salida','2026-12-03',T2,20),mk('G','Con hueco','2026-12-04',T,20,{gap:true}),mk('N','Sin altura','2026-12-05',T,20,{noE:true}),mk('BIG','Larga 20.000 puntos','2026-12-06',big,2)])});
await p.reload();await p.waitForTimeout(1200);
// 3-6: cifras y clasificación
const A=await p.evaluate(()=>{const A=__t.alAnalyze(__t.load().find(r=>r.id==='P'));const km=v=>(v/1000).toFixed(2);return {up:Math.round(A.up),dn:Math.round(A.dn),min:Math.round(A.min),max:Math.round(A.max),avg:Math.round(A.avgE),gUp:A.gUp.toFixed(1),gDn:A.gDn.toFixed(1),gmx:A.gmx.toFixed(1),gmn:A.gmn.toFixed(1),asc:km(A.asc),dsc:km(A.dsc),byK:A.byK.map(km).join('/'),spikes:A.src.S.spikes,
  sect:A.sect.map(t=>['desc','plano','suave','mod','exig','muy'][t.k]+':'+km(t.s)+'-'+km(t.e)+'('+(t.avg!=null?t.avg.toFixed(1):'')+'%,'+(t.dur||'')+'s)').join(' '),climbs:A.climbs.map(c=>Math.round(c.len)+'m+'+Math.round(c.gain)).join(','),desc:A.desc.map(d=>Math.round(d.len)+'m-'+Math.round(d.drop)+' '+d.avg.toFixed(1)+'% máx'+d.max.toFixed(1)+' '+d.dur+'s').join(',')}});
console.log('3 desnivel: +'+A.up+' / −'+A.dn+' (esperado +80+150+140=370 / −180) | picos descartados',A.spikes,'| alt',A.min,'–',A.max,'prom',A.avg);
console.log('  pendiente media sub/baj',A.gUp,A.gDn,'| máx',A.gmx,A.gmn,'(esperado ≈14 / −6) | km subiendo',A.asc,'(esperado 4,5) bajando',A.dsc,'(3,0)');
console.log('6 distribución km (desc/plano/suave/mod/exig/muy):',A.byK,'(esperado 3 / 5 / 2 / 0 / 1,5 / 1, con bordes suavizados)');
console.log('6 tramos:',A.sect);
console.log('4 subidas:',A.climbs,'| 5 bajadas:',A.desc,'(esperado ≈3.000 m, −180 m, −6 %, ≈250 s)');
// 9 elevación incompleta
const G=await p.evaluate(()=>{const A=__t.alAnalyze(__t.load().find(r=>r.id==='G')),N=__t.alAnalyze(__t.load().find(r=>r.id==='N'));const nulls=A.R.filter(x=>x.e==null).length*25;return {gap:A.gapD,nullsKm:nulls,sinAltura:A.sect.filter(t=>t.k<0).map(t=>Math.round(t.len)).join(','),none:!!N.none,orig:__t.load().find(r=>r.id==='G').act.pts.filter(q=>q[2]==null).length}});
console.log('9 hueco: '+G.gap+' m sin altura, tramos «sin datos»: '+G.sinAltura+' m | puntos originales sin altura siguen igual: '+G.orig+' | salida sin altura → aviso:',G.none);
// 10 rendimiento
const perf=await p.evaluate(()=>{const r=__t.load().find(x=>x.id==='BIG');const t0=performance.now();const A=__t.alAnalyze(r);const t1=performance.now();__t.alAnalyze(r);const t2=performance.now();return {pts:r.act.pts.length,ms:Math.round(t1-t0),cache:Math.round(t2-t1),R:A.R.length}});
console.log('10 miles de puntos:',perf.pts,'puntos → análisis',perf.ms,'ms, segunda vez (caché)',perf.cache,'ms, serie',perf.R,'puntos cada 25 m');
// 1 ruta planificada
await p.evaluate(()=>{const S=[];let e=500;for(let d=0;d<=15000;d+=30){if(d>4000&&d<9000)e+=.07*30;else if(d>10000&&d<13000)e-=.05*30;S.push({d,e,lat:-33.4+d/111320,lng:-70.6})}__t.samples=S});
await p.evaluate(()=>document.querySelector('#bAlt').click());await p.waitForTimeout(1200);
console.log('1 ruta planificada:',await p.textContent('#alS'),'|',await p.textContent('.almeas'),'| subidas',await p.evaluate(()=>__t.alCur.A.climbs.map(c=>c.est?'estimada ~'+c.vam+' m/h':'').join(',')),'| bajadas',await p.evaluate(()=>__t.alCur.A.desc.length));
await p.click('#alwBack');
// 2,7,8 actividad histórica, puntos y mapa
await p.evaluate(()=>__t.alOpen('P'));await p.waitForTimeout(1500);await p.screenshot({path:OUT+'al1.png'});
const fig=await p.$('#alFig');const bb=await fig.boundingBox();await p.mouse.move(bb.x+42+(bb.width-50)*(7000/12500),bb.y+100);await p.waitForTimeout(200);
console.log('7 punto del perfil:',await p.textContent('#alRd'),'| 8 marcador en el mapa:',await p.evaluate(()=>{const m=document.querySelectorAll('#alM path.leaflet-interactive');return m.length}),'capas');
const mk=await p.evaluate(()=>{const R=__t.alCur.A.R,pt=R[Math.round(3500/25)];return [pt.lat,pt.lng]});
const pos=await p.evaluate(([la,ln])=>{const m=document.querySelector('#alM');return null},mk);
await p.evaluate(([la,ln])=>{const map=window.__alMapRef},mk);
// tocar el mapa en el km 3,5 (punto calculado en pantalla)
const xy=await p.evaluate(([la,ln])=>{const el=document.querySelector('#alM'),r=el.getBoundingClientRect();const lf=[...document.querySelectorAll('#alM .leaflet-interactive')];return {r:[r.x,r.y,r.width,r.height]}},mk);
await p.evaluate(()=>{document.querySelector('#alM').scrollIntoView({block:'center'})});await p.waitForTimeout(300);
const pt=await p.evaluate(()=>{const R=__t.alCur.A.R,q=R[140],el=document.querySelector('#alM');const path=[...el.querySelectorAll('path.leaflet-interactive')];const svg=el.querySelector('svg');const m=svg.getScreenCTM();/* proyección vía Leaflet */return null});
const cp=await p.evaluate(()=>{const R=__t.alCur.A.R,q=R[140],c=__t.alMap.latLngToContainerPoint([q.lat,q.lng]),r=document.querySelector('#alM').getBoundingClientRect();return [r.x+c.x,r.y+c.y,q.d]});
await p.mouse.click(cp[0]+2,cp[1]);await p.waitForTimeout(300);console.log('8 tocar el mapa en el km',(cp[2]/1000).toFixed(2),'→ perfil:',await p.textContent('#alRd'),'| cursor visible',await p.evaluate(()=>document.querySelector('#alFig .alcur').getAttribute('visibility')));
await p.screenshot({path:OUT+'al2.png'});
// seleccionar tramo
await p.evaluate(()=>document.querySelector('#alFig').scrollIntoView({block:'center'}));await p.click('#alSelB');const bb2=await (await p.$('#alFig')).boundingBox();
await p.mouse.click(bb2.x+42+(bb2.width-50)*(5000/12500),bb2.y+100);await p.mouse.click(bb2.x+42+(bb2.width-50)*(6500/12500),bb2.y+100);await p.waitForTimeout(400);
console.log('tramo elegido:',await p.evaluate(()=>document.querySelector('.alselc').innerText.replace(/\n/g,' ')));
await p.click('[data-alt="d"]');await p.waitForTimeout(200);await p.click('[data-als]');await p.waitForTimeout(300);console.log('bajada tocada → tramo:',await p.evaluate(()=>document.querySelector('.alselc b').textContent));
await p.click('[data-alt="c"]');await p.waitForTimeout(200);await p.click('[data-alc="0"]');await p.waitForTimeout(800);console.log('subida tocada → ficha módulo 4:',await p.textContent('#clT'));await p.click('#clBack');
// 11 comparación
await p.selectOption('#alCmpS','Q');await p.waitForTimeout(500);console.log('11 comparar:',await p.evaluate(()=>[...document.querySelectorAll('#alCmpR tr')].map(r=>r.innerText.replace(/\t/g,' ')).slice(1,4).join(' / ')),'| líneas',await p.evaluate(()=>[...document.querySelectorAll('#alFig path')].filter(x=>x.getAttribute('fill')==='none').length),'| barras de diferencia',await p.evaluate(()=>[...document.querySelectorAll('.aldif i')].filter(i=>parseFloat(i.style.height)>0).length));
await p.check('#alNormC');await p.waitForTimeout(400);console.log('   normalizada:',await p.evaluate(()=>document.querySelector('#alCmpR h4').textContent),'| eje',await p.evaluate(()=>[...document.querySelectorAll('#alFig text')].map(t=>t.textContent).filter(t=>/%/.test(t)).join(',')));
await p.evaluate(()=>document.querySelector('#alFig').scrollIntoView({block:'start'}));await p.waitForTimeout(200);await p.screenshot({path:OUT+'al3.png'});
await p.click('#alwBack');await p.evaluate(()=>__t.alOpen('N'));await p.waitForTimeout(400);console.log('9 sin altura (pantalla):',await p.textContent('#alB'));
await p.click('#alwBack');await p.evaluate(()=>__t.viewRide('P'));await p.waitForTimeout(1000);await p.evaluate(()=>document.querySelector('#alOpenB').click());await p.waitForTimeout(800);console.log('entrada desde la vista de la salida:',await p.isVisible('#alw'));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
