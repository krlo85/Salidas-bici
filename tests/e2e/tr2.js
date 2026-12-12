const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro')});await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
const mkF=require('fs').readFileSync(require('path').join(__dirname,'tr.js'),'utf8').match(/const mkF=`([\s\S]*?)`;/)[1];
let r=await p.evaluate(async(f)=>{const mk=eval(f);await __t.storeNow([mk('a',10,60,{rpe:5}),mk('b',5,60,{rpe:6}),mk('c',2,60,{rpe:5})]);const X=__t.trState('rpe');__t.trOpen();await new Promise(r=>setTimeout(r,400));
  return {lvl:X.level,ac:[X.ac.acute,X.ac.chronic],recs:X.recs,nota:[...document.querySelectorAll('#trB .card')][X.ac?1:1].textContent.slice(0,200)}},mkF);console.log('nuevo con RPE:',JSON.stringify(r));
await p.evaluate(async()=>{await __t.storeNow([]);__t.trOpen()});await p.waitForTimeout(300);console.log('vacío:',await p.textContent('#trB'));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
