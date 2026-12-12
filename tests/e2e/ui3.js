const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const mkF=require('fs').readFileSync(require('path').join(__dirname,'tr.js'),'utf8').match(/const mkF=`([\s\S]*?)`;/)[1];
for(const [n,vw] of [['horizontal',{width:844,height:390}],['tablet',{width:820,height:1180}],['escritorio',{width:1440,height:900}],['chico',{width:340,height:640}]]){
 const p=await b.newPage({viewport:vw});p.on('pageerror',e=>errs.push(n+': '+e.message));await p.addInitScript(()=>localStorage.setItem('salidas-bici-tema','oscuro'));
 await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1000);
 await p.evaluate(async(f)=>{const mk=eval(f);const L=[];for(let i=0;i<12;i++)L.push(mk('h'+i,i*3,70,{rpe:5,hr:140}));await __t.storeNow(L);__t.showTab('home')},mkF);await p.waitForTimeout(700);
 const ov=await p.evaluate(()=>{const o=[];for(const t of ['home','mine','set']){__t.showTab(t);if(document.documentElement.scrollWidth>innerWidth+1)o.push(t+':'+document.documentElement.scrollWidth)}__t.showTab('home');return o});
 console.log(n,'desborde horizontal:',ov.length?ov.join(','):'ninguno');await p.waitForTimeout(300);await p.screenshot({path:OUT+`ui-${n}.png`});await p.close()}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
