const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const mkF=require('fs').readFileSync(require('path').join(__dirname,'tr.js'),'utf8').match(/const mkF=`([\s\S]*?)`;/)[1];
for(const [theme,vw,tag] of [['claro',{width:390,height:844},'m-l'],['oscuro',{width:390,height:844},'m-d'],['claro',{width:1280,height:820},'d-l']]){
 const p=await b.newPage({viewport:vw});p.on('pageerror',e=>errs.push(tag+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))errs.push(tag+' console: '+m.text())});
 await p.addInitScript(t=>{localStorage.setItem('salidas-bici-tema',t);localStorage.setItem('salidas-bici-nombre','Carlos')},theme);
 await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
 await p.evaluate(async(f)=>{const mk=eval(f);const L=[];let k=0;for(let w=8;w>=0;w--)for(const dd of [1,3,5]){const da=w*7+dd;if(da<0)continue;L.push(mk('h'+(k++),da,60+k*2,{rpe:5,hr:k%2?140:null}))}L.push({id:'pl',name:'Vuelta al cerro',date:new Date(Date.now()+2*864e5).toISOString().slice(0,10),time:'08:00',sport:'ruta',done:false,km:45,up:600,wps:[],track:[],samples:[]});await __t.storeNow(L);__t.renderRides();__t.showTab('home')},mkF);
 await p.waitForTimeout(800);console.log(tag,'tab inicial:',await p.evaluate(()=>document.body.dataset.tab));
 await p.screenshot({path:OUT+`ui-home-${tag}.png`});if(tag==='m-l'){await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(200);await p.screenshot({path:OUT+'ui-home2.png'})}
 if(tag!=='d-l'){
  // accesos rápidos
  for(const k of ['hz','cmp','tr','climb']){await p.evaluate(()=>scrollTo(0,0));await p.click(`.hq [data-h="${k}"]`);await p.waitForTimeout(400);const open=await p.evaluate(()=>[...document.querySelectorAll('.sheet:not([hidden])')].map(x=>x.id).join(','));console.log(tag,'acceso',k,'→',open);await p.evaluate(()=>document.querySelectorAll('.sheet').forEach(x=>x.hidden=true))}
  await p.click('.hq [data-h="hist"]');await p.waitForTimeout(500);console.log(tag,'historial:',await p.evaluate(()=>document.body.dataset.tab+' tlHead '+!document.querySelector('#tlHead').hidden+' tarjetas '+document.querySelectorAll('.tlc').length+' badges '+document.querySelectorAll('.tlbadge').length+' pulso '+document.querySelectorAll('.hrc').length));
  await p.screenshot({path:OUT+`ui-hist-${tag}.png`});
  await p.selectOption('#tlSp','star');await p.waitForTimeout(300);console.log(tag,'destacadas:',await p.evaluate(()=>document.querySelectorAll('.tlc').length));await p.selectOption('#tlSp','');await p.fill('#tlQ','Sh1');await p.waitForTimeout(300);console.log(tag,'buscar Sh1:',await p.evaluate(()=>[...document.querySelectorAll('.tlc .t')].map(x=>x.textContent).join(',')));await p.fill('#tlQ','');
  await p.click('.hq'?'.bnav [data-tab=set]':'');await p.waitForTimeout(400);console.log(tag,'ajustes:',await p.evaluate(()=>document.body.dataset.tab));await p.screenshot({path:OUT+`ui-set-${tag}.png`});
  await p.click('.bnav [data-tab=plan]');await p.waitForTimeout(500);await p.screenshot({path:OUT+`ui-plan-${tag}.png`});
  await p.click('.bnav [data-tab=home]');await p.waitForTimeout(400);await p.click('[data-h="food"]');await p.waitForTimeout(500);console.log(tag,'comer y beber:',await p.evaluate(()=>document.body.dataset.tab+' '+document.querySelector('#cNavS').classList.contains('open')));
  // modal
  await p.evaluate(()=>{__t.lastSavedRide='h0';document.querySelector('#mDone').hidden=false});await p.waitForTimeout(300);await p.screenshot({path:OUT+`ui-modal-${tag}.png`});await p.click('#mdClose');
 }
 await p.close()}
// ciclocomputador en modo sol
{const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push('cc: '+e.message));await p.addInitScript(()=>localStorage.setItem('salidas-bici-tema','claro'));await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
 await p.evaluate(()=>{__t.ccCfg.sun='s'});const has=await p.evaluate(()=>typeof __t.nav);console.log('nav',has);
 await p.evaluate(()=>{const c=document.querySelector('#cc');c.hidden=false;c.classList.add('sun')});await p.waitForTimeout(200);
 const st=await p.evaluate(()=>{const c=getComputedStyle(document.querySelector('#cc'));return c.backgroundColor+' '+c.color});console.log('cc sol:',st);await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
