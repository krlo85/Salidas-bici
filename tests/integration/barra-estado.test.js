/* La barra de estado del teléfono (safe-area superior) no debe tapar el icono ni el engranaje en ninguna pestaña. En Inicio faltaba ese espacio. */
module.exports=[{name:'barra de estado: el icono, el título y el engranaje quedan debajo de ella en Inicio, Historial, Performance y Ajustes',run:async(page,t)=>{
  await page.setViewportSize({width:390,height:844});
  const r=await page.evaluate(async()=>{document.documentElement.style.setProperty('--safe-area-inset-top','44px');const o=[];
    const go=async(n,f)=>{f();scrollTo(0,0);await new Promise(r=>setTimeout(r,250));for(const s of ['.top svg','.top .brand','#bSet']){const e=document.querySelector(s),b=e.getBoundingClientRect();if(b.width)o.push({n,s,y:Math.round(b.top)})}};
    for(const x of ['home','mine','set'])await go(x,()=>__t.showTab(x));
    await go('perf',()=>document.querySelector('#bPerf').click());return o});
  t.ok(r.filter(x=>x.n==='home').length===3,'Inicio sin encabezado: '+JSON.stringify(r));
  const bad=r.filter(x=>x.y<44);t.ok(!bad.length,'tapados: '+JSON.stringify(bad));}}];
