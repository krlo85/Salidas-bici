/* Entrenador (planificador + entrenador IA) por el camino real: Inicio → Entrenador → Perfil → Objetivos → plan (vista previa y aceptar)
   → Calendario semana/mes → sesión (cambiar día, completar) → sesión fuera de plan → ¿cómo te sientes? → propuesta (aplicar)
   → conversación (sugerencia y pregunta escrita) → Progreso; Performance muestra la tarjeta del entrenador. Claro y oscuro.
   Falla si hay errores de JavaScript o si un paso no da lo esperado (se listan en ERRORES). */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{if(!c)errs.push('paso: '+m);console.log((c?'✓ ':'✗ ')+m)};
for(const theme of ['claro','oscuro']){const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))errs.push('console: '+m.text())});
  await p.addInitScript(t=>{localStorage.setItem('salidas-bici-tema',t);localStorage.setItem('salidas-bici-perfil',JSON.stringify({kg:72,hrMax:190,hrRest:55,age:40,hrSet:true}))},theme);
  await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
  /* salidas reales (como las importadas de iGPSPORT): 9 semanas, 3 por semana */
  await p.evaluate(async()=>{const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const L=[];let k=0;
    for(let w=8;w>=0;w--)for(const dd of [1,3,5]){const da=w*7+dd;const d=new Date();d.setDate(d.getDate()-da);d.setHours(8,0,0,0);const t0=d.getTime()/1000,min=dd===5?150:60,n=Math.round(min*60/5),pts=[];
      for(let i=0;i<=n;i++){const f=i/n;pts.push([-33.4+f*0.3,-70.6,560+Math.sin(f*6)*80,t0+i*5,135+Math.round(15*Math.sin(i/30)),85,null])}
      L.push({id:'s'+(k++),name:'Salida '+k,date:ymd(d),time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:min*0.42,up:300,act:{pts,dist:min*420,moving:min*60,elapsed:min*60+300,up:300,max:40,start:d.getTime(),src:'igpsport'},esf:{rpe:4,t:1}})}
    await __t.storeNow(L);__t.renderHome()});
  const rides0=await p.evaluate(()=>JSON.stringify(__t.load()));
  await p.click('.bnav [data-tab=home]');await p.waitForTimeout(400);
  await p.click('#homeB .hq [data-h=coach]');await p.waitForTimeout(400);ok(await p.isVisible('#pPane #coB')&&await p.evaluate(()=>document.body.dataset.seg==='prog'&&document.querySelector('[data-ppan=coach]').getAttribute('aria-pressed')==='true'),theme+': Inicio → Accesos → Entrenador abre el panel Entrenador dentro de Performance');
  ok(await p.isVisible('.coob'),'sin perfil: invita a configurarlo');
  const home=await p.textContent('#coB');ok(['Estado del entrenamiento','Próxima sesión','Evolución del rendimiento','Recuperación','Recomendación del entrenador','Calendario','Objetivos'].every(x=>home.includes(x)),'Resumen con estado, próxima sesión, evolución, recuperación, recomendación y accesos');
  /* perfil */
  await p.click('.coob [data-co="tab:prof"]');await p.waitForTimeout(300);
  await p.selectOption('#coLvl','int');await p.selectOption('#coExp','c');await p.fill('#coHt','176');for(const d of [2,4,6,0])await p.click(`#coDays [data-cod="${d}"]`);
  await p.fill('#coHrs','1.5');await p.fill('#coLong','4');await p.selectOption('#coG1','sub');await p.check('[data-coty=ruta]');await p.fill('#coLt','165');
  await p.click('[data-co=psave]');await p.waitForTimeout(300);
  const pf=await p.evaluate(()=>({ready:__t.coReady(),ht:__t.coAth().height,lthr:__t.hzCfg.lthr,hrs:__t.coAth().hrs}));ok(pf.ready&&pf.ht===176&&pf.lthr===165&&pf.hrs===1.5,'perfil guardado (estatura, umbral en zonas, horas decimales): '+JSON.stringify(pf));
  /* objetivo con fecha y plan hasta la fecha */
  await p.click('[data-co="tab:goal"]');await p.waitForTimeout(200);await p.selectOption('#coGT','b200');
  const gd=await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()+63);return d.toISOString().slice(0,10)});await p.fill('#coGD',gd);await p.click('[data-co=gsave]');await p.waitForTimeout(300);
  ok(/Tiempo disponible/.test(await p.textContent('#coB'))&&/Semanas disponibles/.test(await p.textContent('#coB')),'objetivo: evalúa el tiempo disponible con datos');
  await p.click('[data-co=gplan]');await p.waitForTimeout(300);ok(await p.isVisible('#coM')&&/Vista previa/.test(await p.textContent('#coMB')),'vista previa del plan antes de guardarlo');
  ok(await p.evaluate(()=>__t.co.plan===null),'el plan no se guarda sin aceptar');await p.screenshot({path:OUT+`coach-${theme}-preview.png`});
  await p.click('#coMB [data-co=acc]');await p.waitForTimeout(400);const np=await p.evaluate(()=>__t.co.plan&&__t.co.plan.ses.length);ok(np>10,'plan aceptado: '+np+' sesiones');
  await p.screenshot({path:OUT+`coach-${theme}-resumen.png`});
  /* calendario */
  await p.click('[data-co="tab:cal"]');await p.waitForTimeout(300);ok((await p.$$('.coday')).length===7,'vista semanal con 7 días');
  /* las salidas de prueba son de días anteriores: si el plan parte hoy (lunes), están en la semana previa */
  {let fp=/Fuera de plan/.test(await p.textContent('#coB'));
   if(!fp){await p.click('[data-co="caln:-1"]');await p.waitForTimeout(200);fp=/Fuera de plan/.test(await p.textContent('#coB'));await p.click('[data-co="caln:1"]');await p.waitForTimeout(200)}
   ok(fp,'salidas reales en el calendario')}
  await p.click('[data-co="caln:1"]');await p.waitForTimeout(200);const s1=await p.$('#coB .coses[data-co^="ses:"]');ok(!!s1,'semana siguiente con sesiones');
  const sid=(await s1.getAttribute('data-co')).slice(4);await s1.click();await p.waitForTimeout(200);
  {const tx=await p.textContent('#coMB');ok(['Objetivo','Duración estimada','Intensidad','Zona cardíaca','Calentamiento','Bloque principal','Recuperación','Enfriamiento'].every(x=>tx.includes(x)),'detalle de la sesión con su estructura')}
  const nd=await p.evaluate(id=>{const s=__t.co.plan.ses.find(x=>x.id===id);const d=new Date(s.date+'T12:00');d.setDate(d.getDate()+1);return d.toISOString().slice(0,10)},sid);
  await p.fill('#coSD',nd);await p.fill('#coSM','50');await p.click('#coMB [data-co^="smove:"]');await p.waitForTimeout(300);
  const mv=await p.evaluate(id=>{const s=__t.co.plan.ses.find(x=>x.id===id);return [s.date,s.min,s.mod]},sid);ok(mv[0]===nd&&mv[1]===50&&mv[2],'cambiar de día y editar duración: '+mv);
  await p.click(`#coB [data-co="ses:${sid}"]`).catch(async()=>{await p.click('[data-co="caln:1"]');await p.click(`#coB [data-co="ses:${sid}"]`)});await p.waitForTimeout(200);
  await p.fill('#coSDM','55');await p.fill('#coSR','6');await p.click('#coMB [data-co^="sdone:"]');await p.waitForTimeout(300);
  ok(await p.evaluate(id=>__t.co.plan.ses.find(x=>x.id===id).st==='done',sid),'marcar completada');ok(/Completada/.test(await p.textContent('#coB')),'el calendario muestra «Completada»');
  await p.click('[data-co="calv:m"]');await p.waitForTimeout(200);ok((await p.$$('.comonth button')).length>=28,'vista mensual');await p.screenshot({path:OUT+`coach-${theme}-mes.png`});
  await p.click('[data-co=extra]');await p.waitForTimeout(200);await p.selectOption('#coXT','tempo');await p.fill('#coXM','40');await p.click('#coMB [data-co=xsave]');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>__t.co.plan.ses.some(s=>s.x&&s.done&&s.done.min===40)),'sesión fuera de planificación registrada');
  /* sensaciones → propuesta → aplicar */
  await p.click('[data-co="tab:res"]');await p.waitForTimeout(200);await p.click('#coB [data-co=rep]');await p.waitForTimeout(200);await p.click('[data-cork=fatiga]');await p.fill('#coRL','5');await p.click('#coMB [data-co=rsave]');await p.waitForTimeout(400);
  const before=await p.evaluate(()=>JSON.stringify(__t.co.plan.ses.filter(s=>!s.x)));const pok=await p.$('#coB [data-co^="pok:"]');ok(!!pok,'fatiga reportada → propuesta con «Aplicar»');
  ok(await p.evaluate(b=>JSON.stringify(__t.co.plan.ses.filter(s=>!s.x))===b,before),'proponer no cambia el plan');
  if(pok){await pok.click();await p.waitForTimeout(300);ok(await p.evaluate(()=>__t.co.plan.ses.some(s=>s.why)),'al aplicar, las sesiones quedan modificadas con su motivo')}
  /* conversación */
  await p.click('[data-co="tab:chat"]');await p.waitForTimeout(200);await p.click('.cosug button >> nth=2');await p.waitForTimeout(400);
  await p.fill('#coQ','¿Estoy preparado para hacer 150 km?');await p.click('#coForm button[type=submit]');await p.waitForTimeout(400);
  const msgs=await p.$$eval('.comsg.c',x=>x.map(m=>m.textContent));ok(msgs.length>=2&&/Recomendación automatizada/.test(msgs[msgs.length-1])&&/150 km/.test(msgs[msgs.length-1]),'responde con reglas locales rotuladas');
  ok((await p.$$('.comsg.c .coev')).length>=2,'cada respuesta con «Datos que lo respaldan»');await p.screenshot({path:OUT+`coach-${theme}-chat.png`});
  /* progreso */
  await p.click('[data-co="tab:prog"]');await p.waitForTimeout(600);ok(await p.evaluate(()=>['coPH','coPK','coPU','coPHR','coPV'].every(i=>document.querySelector('#'+i+' svg'))),'gráficos de progreso (horas, km, desnivel, pulso, velocidad)');
  ok(/Objetivos alcanzados/.test(await p.textContent('#coB'))&&/Distribución de intensidad/.test(await p.textContent('#coB')),'objetivos alcanzados e intensidad');await p.screenshot({path:OUT+`coach-${theme}-progreso.png`,fullPage:false});
  /* volver: Inicio muestra la próxima sesión; Performance, la tarjeta */
  /* Performance: el selector cambia entre el panel de rendimiento y el del entrenador (paneles distintos) */
  await p.click('.ppan [data-ppan=rend]');await p.waitForTimeout(700);ok(/Panel de rendimiento/.test(await p.textContent('#formBox'))&&!await p.$('#coB'),'Performance → «Rendimiento»: panel de rendimiento sin el entrenador');
  ok(!await p.$('[data-pext=coach]'),'el entrenador ya no es una tarjeta dentro del panel de rendimiento');
  await p.click('.ppan [data-ppan=coach]');await p.waitForTimeout(400);ok(await p.isVisible('#pPane #coB')&&!/Panel de rendimiento/.test(await p.textContent('#formBox')),'Performance → «Entrenador»: panel propio');
  await p.click('.bnav [data-tab=home]');await p.waitForTimeout(400);await p.evaluate(()=>__t.renderHome());ok(!!await p.$('#homeB [data-h=coach].hnext'),'Inicio: tarjeta con la próxima sesión');
  await p.click('#homeB [data-h=coach].hnext');await p.waitForTimeout(400);ok(await p.isVisible('#pPane #coB'),'tarjeta de Inicio → panel Entrenador');
  ok(await p.evaluate(b=>JSON.stringify(__t.load())===b,rides0),'las salidas guardadas no cambiaron');
  await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
