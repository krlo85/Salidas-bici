/* Regresión · ciclocomputador como la referencia «Ciclismo en vivo» (pedido del usuario 2026-12-20): encabezado BiciCleteam
   con «● CICLISMO EN VIVO», píldora de GPS y sensores, velocidad con media y máxima, pulso con zona y barra, perfil de altura
   con la posición actual y «Pausa» en naranjo, en modo claro. Usa los mismos datos de la grabación. Falla con el código anterior. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
const errs=[],ok=(c,m)=>{if(!c)errs.push('Error: '+m);else console.log('✓',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.route(/fontshare|open-meteo|overpass|mail\.ru|tile|arcgis|opentopo|cyclosm|mapbox/,r=>r.abort());
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
await p.evaluate(async()=>{await __t.storeNow([{id:'pr',name:'Ruta guardada',date:'',time:'',sport:'ruta',done:false,km:5,up:10,wps:[],track:[[-33.4,-70.6,500],[-33.41,-70.61,505]],samples:[]}])});await p.reload();await p.waitForTimeout(1200);
await p.click('#bGo');await p.waitForTimeout(300);await p.click('#goFree');await p.waitForTimeout(600);if(!(await p.isVisible('#cc')))await p.click('#nCcB');await p.waitForTimeout(300);
await p.evaluate(()=>{for(let i=0;i<60;i++){window.__off+=1000;__t.onPos(-33.43+i*5/111320,-70.65,5,0,false,500+i*0.3)}
  __t.prof.hrMax=190;setInterval(()=>{__t.sens.hr=150;__t.sens.hrT=Date.now();__t.sens.dev.hr={name:'FC'}},300)});await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const q=s=>document.querySelector(s),cs=e=>getComputedStyle(e);
  return {brand:q('.ccbr b')&&q('.ccbr b').textContent,rec:q('#ccRec').textContent,gps:q('#ccGps').textContent,
    vs:(q('#ccG .cct[data-k="v"] .ccs')||{}).textContent||'',hr:(q('#ccG .cct[data-k="hr"] .ccs')||{}).textContent||'',bar:!!q('#ccG .cct[data-k="hr"] .ccbar>i'),
    pro:!q('#ccPro').hidden&&!!q('#ccPS circle'),bg:cs(q('#cc')).backgroundColor,pause:cs(q('#ccPause')).backgroundColor,tile:cs(q('#ccG .cct')).backgroundColor,order:[...document.querySelectorAll('#ccG .cct')].map(t=>t.dataset.k).join()}});
console.log(JSON.stringify(r));
ok(r.brand==='BiciCleteam'&&/CICLISMO EN VIVO/.test(r.rec),'encabezado: '+r.brand+' · '+r.rec);ok(/GPS • FC/.test(r.gps),'GPS y sensores: '+r.gps);
ok(/Media .+Máx /.test(r.vs),'velocidad con media y máxima: '+r.vs);ok(/^Z\d • /.test(r.hr)&&r.bar,'pulso con zona y barra: '+r.hr);
ok(r.pro,'perfil de altura con la posición actual');ok(r.bg==='rgb(255, 255, 255)'&&r.tile==='rgb(244, 245, 247)','fondo blanco y recuadros grises: '+r.bg+' · '+r.tile);ok(r.order==='v,pw,hr,cad,up','orden de la referencia: '+r.order);ok(r.pause==='rgb(255, 90, 31)','Pausa naranja: '+r.pause);
await p.screenshot({path:OUT+'ref2.png'});
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'OK');await b.close()})();
