const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))errs.push('console: '+m.text())});
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro');localStorage.setItem('salidas-bici-perfil',JSON.stringify({kg:72,hrMax:190,hrRest:55}))});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
// 0. historial vacío
await p.evaluate(async()=>{await __t.storeNow([]);__t.cmOpen()});await p.waitForTimeout(200);console.log('vacío:',(await p.textContent('#cmB')).trim().slice(0,60));
await p.click('#cmwBack');
const res=await p.evaluate(async()=>{
  const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  // recorrido: ida por una recta de ~10 km con una subida en el medio; dt 5 s
  const mk=(id,daysAgo,{vel=25,hr=null,cad=null,pw=null,route=0,km=10,noEl=false,old=false,name}={})=>{const d=new Date();d.setDate(d.getDate()-daysAgo);d.setHours(8,0,0,0);const t0=d.getTime()/1000,step=vel/3.6*5,n=Math.round(km*1000/step),pts=[];
    for(let i=0;i<=n;i++){const f=i/n,lat=-33.40+(route?0.03:0)+f*0.09*km/10,lng=-70.60+(route?0.04:0),e=noEl?null:560+(f>.4&&f<.6?(f-.4)*1000:f>=.6?200:0),wob=Math.sin(i/7)*2;
      pts.push([lat,lng,e,t0+i*5,hr==null?null:hr+Math.round(Math.sin(i/9)*4),cad==null?null:cad+Math.round(Math.sin(i/5)*3),pw==null?null:pw+Math.round(Math.sin(i/4)*20)])}
    const dist=n*step,act={pts,dist,moving:n*5,up:noEl?0:200,max:vel*1.3};if(!old){act.elapsed=n*5+300;act.start=d.getTime();act.upv=2}
    return {id,name:name||('Salida '+id),date:ymd(d),time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km,up:act.up,act}};
  const L=[mk('a',20,{vel:24,hr:150,cad:85,pw:180,name:'Vuelta A (ref)'}),mk('b',2,{vel:26,hr:146,cad:88,pw:195,name:'Vuelta B'}),
    mk('c',5,{vel:30,route:1,km:20,name:'Otra ruta sin pulso'}),mk('d',40,{vel:22,old:true,noEl:true,name:'Antigua sin altura'}),
    {id:'p1',name:'Planificada',date:ymd(new Date()),time:'09:00',sport:'ruta',done:false,km:30,up:100,wps:[],track:[],samples:[]}];
  await __t.storeNow(L);
  const s1=__t.cmSim(L[0],L[1]),s2=__t.cmSim(L[0],L[2]);
  const M=['a','b','c','d'].map(id=>__t.cmMetrics(__t.load().find(r=>r.id===id)));
  return {simAB:s1,simAC:s2,M:M.map(m=>({n:m.r.name,dist:Math.round(m.dist),v:m.v&&+m.v.toFixed(1),el:m.el,hr:m.hr,cad:m.cad,pw:m.pw,altMax:m.altMax,dn:m.dn,kcal:m.kcal,load:m.load&&m.load.v,zones:m.zones&&m.zones.map(Math.round),reg:m.reg&&+m.reg.toFixed(1),climbs:m.climbs}))}});
console.log(JSON.stringify(res,null,0));
// abrir desde Rendimiento
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#bPerf');await p.waitForTimeout(1200);await p.click('.psec[data-psec=act] > summary');await p.click('#pCmp');await p.waitForTimeout(300);
console.log('lista:',await p.evaluate(()=>[...document.querySelectorAll('.cmpick b:not(.cmtag)')].map(x=>x.textContent).join(' | ')));
for(const id of ['a','b'])await p.click(`[data-cms="${id}"]`),await p.waitForTimeout(500);
await p.waitForTimeout(800);
console.log('conclusiones:',await p.evaluate(()=>[...document.querySelectorAll('.cmcon li')].map(x=>x.textContent).join(' // ')));
console.log('tabla:',await p.evaluate(()=>[...document.querySelectorAll('.cmt tbody tr')].map(t=>t.querySelector('th').textContent+'='+[...t.querySelectorAll('td')].map(d=>d.textContent).join(' / ')).join('\n  ')));
console.log('graficos:',await p.evaluate(()=>['cmE','cmV','cmH','cmC','cmP'].map(i=>i+':'+(document.getElementById(i)?document.querySelectorAll('#'+i+' path').length:'no')).join(' ')));
await p.screenshot({path:OUT+'cm1.png',fullPage:false});
await p.evaluate(()=>document.querySelector('#cmRes .cmcon').scrollIntoView({block:'start'}));await p.waitForTimeout(200);await p.screenshot({path:OUT+'cm2.png'});
await p.evaluate(()=>document.querySelector('#cmMap').scrollIntoView({block:'start'}));await p.waitForTimeout(300);
const el=await p.$('#cmE');await el.scrollIntoViewIfNeeded();const bb=await el.boundingBox();await p.mouse.move(bb.x+bb.width*.5,bb.y+80);await p.waitForTimeout(200);
console.log('lectura:',await p.textContent('#cmE .cmrd'));await p.screenshot({path:OUT+'cm3.png'});
// añadir C (sin pulso, otra ruta) y D (antigua)
await p.evaluate(()=>document.querySelector('.cmpick').scrollIntoView({block:'start'}));
await p.click('[data-cms="c"]');await p.waitForTimeout(600);await p.click('[data-cms="d"]');await p.waitForTimeout(900);
console.log('4 salidas conclusiones:',await p.evaluate(()=>[...document.querySelectorAll('.cmcon li')].map(x=>x.textContent).join(' // ')));
console.log('4 salidas pulso:',await p.evaluate(()=>[...document.querySelectorAll('.cmt tbody tr')].filter(t=>/Pulso medio|Altura máxima|Tiempo total|Potencia media|Velocidad media|Tiempo en mov/.test(t.querySelector('th').textContent)).map(t=>t.querySelector('th').textContent+'='+[...t.querySelectorAll('td')].map(d=>d.textContent).join(' / ')).join('\n  ')));
console.log('recorridos:',await p.evaluate(()=>document.querySelector('#cmRes .card:nth-child(2) .note').textContent));
// 5º no se permite
await p.evaluate(()=>{const L=__t.load();L.push({...JSON.parse(JSON.stringify(L[0])),id:'e',name:'Quinta'});return __t.storeNow(L)});await p.evaluate(()=>__t.cmOpen());await p.waitForTimeout(400);
await p.click('[data-cms="e"]');await p.waitForTimeout(300);console.log('5ª marcada?',await p.isChecked('[data-cms="e"]'),'sel',await p.evaluate(()=>__t.cmSel.length));
// filtro recorridos parecidos a A
await p.check('[data-cmff="sim"]');await p.waitForTimeout(500);console.log('solo parecidos:',await p.evaluate(()=>[...document.querySelectorAll('.cmpick b:not(.cmtag)')].map(x=>x.textContent).join(' | ')));
// normalizar
await p.uncheck('[data-cmff="sim"]');await p.waitForTimeout(400);await p.check('#cmNorm');await p.waitForTimeout(300);console.log('normalizado eje:',await p.evaluate(()=>[...document.querySelectorAll('#cmE text')].slice(-2).map(t=>t.textContent).join(',')));
// modo oscuro
await p.evaluate(()=>document.documentElement.classList.remove('light'));await p.evaluate(()=>__t.cmOpen());await p.waitForTimeout(800);await p.evaluate(()=>document.querySelector('#cmRes .cmcon').scrollIntoView({block:'start'}));await p.screenshot({path:OUT+'cm4.png'});
// accesos: menú ⋮ de Cronología y ⋯ de la vista
await p.click('#cmwBack');await p.evaluate(()=>document.documentElement.classList.add('light'));
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(200);await p.click('#segH');await p.waitForTimeout(800);
await p.click('.tlmore[data-menu="b"]');await p.waitForTimeout(300);const it=await p.$$eval('.tlpop button',x=>x.map(b=>b.textContent.trim()));console.log('menú ⋮:',it.join(' | '));
await p.click('.tlpop button:has-text("Comparar")');await p.waitForTimeout(500);console.log('desde ⋮ abre con:',await p.evaluate(()=>!document.querySelector('#cmw').hidden&&__t.cmSel.join(',')));await p.click('#cmwBack');
await p.click('.tlc[data-card="b"] .tlmap');await p.waitForTimeout(800);await p.click('#rvMore');await p.waitForTimeout(300);await p.click('text=Comparar con otras salidas');await p.waitForTimeout(500);console.log('desde vista abre con:',await p.evaluate(()=>!document.querySelector('#cmw').hidden&&__t.cmSel.join(',')+' z='+getComputedStyle(document.querySelector('#cmw')).zIndex+' rv='+getComputedStyle(document.querySelector('#rv')).zIndex));await p.screenshot({path:OUT+'cm5.png'});
console.log('datos intactos:',await p.evaluate(()=>__t.load().filter(r=>r.done).map(r=>r.id+':'+r.act.pts.length+':'+Math.round(r.act.dist)).join(' ')));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
