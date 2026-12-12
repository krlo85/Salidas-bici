const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();for(const u of ['_prod.html','_test.html']){const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))errs.push('console: '+m.text())});
const t0=Date.now();await p.goto('http://localhost:8765/'+u,{waitUntil:'load'});const tl=Date.now()-t0;await p.waitForTimeout(1500);
console.log(u,'carga',tl,'ms · pestaña',await p.evaluate(()=>document.body.dataset.tab),'· funciones globales',await p.evaluate(()=>!!document.querySelector('.bnav')+' '+(window.__t?typeof __t.load:'sin acceso de pruebas')),'· errores',JSON.stringify(errs));await p.close()}
await b.close()})();
