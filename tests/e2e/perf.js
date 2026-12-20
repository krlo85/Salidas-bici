const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))errs.push('console: '+m.text())});
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema',localStorage.getItem('t')||'claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
const res=await p.evaluate(async()=>{
  const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const mk=(id,daysAgo,km,movMin,up,opts={})=>{const d=new Date();d.setDate(d.getDate()-daysAgo);d.setHours(8,30,0,0);const t0=d.getTime()/1000,n=60,pts=[];for(let i=0;i<n;i++){const t=i/(n-1);pts.push([-33.43+t*0.01*km/5,-70.65+t*0.02*km/5,560+up/2*Math.sin(t*3),t0+t*movMin*60])}
    const act={pts,dist:km*1000,moving:movMin*60,elapsed:opts.noEl?undefined:Math.round(movMin*60*1.15),up,max:opts.noMax?undefined:Math.round((km/(movMin/60))*1.6*10)/10,start:opts.noStart?undefined:d.getTime(),upv:2};
    if(opts.badMov)act.moving=0;return {id,name:opts.name||('Salida '+id),date:ymd(d),time:'08:30',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:[],seg:[],samples:[],km,up,act}};
  const L=[mk('a',0,32,75,420),mk('b',2,55,130,900),mk('c',6,20,50,150,{noMax:true}),mk('d',9,80,200,1400),mk('e',16,40,95,300),mk('f',30,100,260,1800),mk('g',45,60,150,700),mk('h',75,25,60,200,{noEl:true}),mk('i',120,120,330,2200),mk('j',200,45,110,500),mk('k',400,70,180,1000),
    mk('x',2,0.05,0,0,{badMov:true,name:'Grabación vacía'})];
  const dup={...JSON.parse(JSON.stringify(L[1])),id:'b2',name:'Salida b (importada otra vez)'};dup.act.start+=30000;L.push(dup);
  L.push({id:'plan1',name:'Planificada',date:ymd(new Date()),time:'09:00',sport:'ruta',done:false,km:500,up:9000,wps:[],track:[],samples:[]});
  await __t.storeNow(L);const A=__t.perfActs();return {n:A.acts.length,bad:A.bad.map(x=>x.r.name+':'+x.why),dup:A.dup.map(x=>x.a.name+' = '+x.of.name)}});
console.log(JSON.stringify(res));
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#bPerf');await p.waitForTimeout(1500);
for(const f of ['week','month','90','year','all']){await p.click(`[data-pf="${f}"]`);await p.waitForTimeout(400);console.log(f,await p.evaluate(()=>[...document.querySelectorAll('.pk')].map(k=>k.querySelector('small').textContent+'='+k.querySelector('b').textContent+(k.querySelector('.pd')?' '+k.querySelector('.pd').textContent:'')).join(' | ')+' || '+(document.querySelector('.pcmp')?.textContent||'')))}
await p.click('[data-pf="month"]');await p.waitForTimeout(500);for(const k of ['dist','spd','act'])await p.click(`.psec[data-psec=${k}] > summary`);await p.waitForTimeout(400);await p.screenshot({path:OUT+'perf1.png',fullPage:false});
await p.evaluate(()=>document.querySelector('#pcW').scrollIntoView({block:'center'}));await p.waitForTimeout(200);const fig=await p.$('#pcW');const bb=await fig.boundingBox();await p.mouse.move(bb.x+bb.width*0.9,bb.y+90);await p.waitForTimeout(200);await p.screenshot({path:OUT+'perf2.png'});
await p.evaluate(()=>document.querySelector('#pcV').scrollIntoView({block:'start'}));await p.waitForTimeout(200);await p.screenshot({path:OUT+'perf3.png'});
await p.evaluate(()=>document.querySelector('#pCal').scrollIntoView({block:'start'}));await p.click('#pCal [data-day].l4, #pCal [data-day].l3');await p.waitForTimeout(200);await p.screenshot({path:OUT+'perf4.png'});
await p.evaluate(()=>document.querySelector('.goals').scrollIntoView({block:'start'}));await p.waitForTimeout(200);await p.screenshot({path:OUT+'perf5.png'});
await p.click('[data-pf="custom"]');await p.waitForTimeout(300);await p.fill('#pfA','2026-11-01');await p.fill('#pfB','2026-11-30');await p.dispatchEvent('#pfB','change');await p.waitForTimeout(400);console.log('custom',await p.textContent('.prng'),await p.evaluate(()=>document.querySelector('.pk b').textContent));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
