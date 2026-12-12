const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
await p.evaluate(()=>{const pts=[],t0=Date.now()/1000-400;for(let i=0;i<300;i++){const t=i/299;pts.push([-33.43+t*0.006+0.002*Math.sin(t*9),-70.65+t*0.015,(i<30?555:565+8*Math.sin(t*6))+(Math.random()-.5)*5,t0+i*1.2])}
__t.store([{id:'t1',name:'Salida 12/12',date:'2026-12-12',time:'08:54',sport:'ruta',spd:25,notes:'',done:true,wps:[],imported:true,track:pts.map(q=>[q[0],q[1],q[2]]),seg:[],samples:[],km:2.09,up:37,act:{pts,dist:2090,moving:290,up:37}}]);__t.renderRides()});
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#segH');await p.waitForTimeout(500);
await p.evaluate(()=>document.querySelector('.tlc').scrollIntoView());await p.waitForTimeout(300);await p.screenshot({path:OUT+'m0.png'});
await p.click('.tlmore');await p.waitForTimeout(300);await p.screenshot({path:OUT+'m1.png'});
await p.click('.tlpop button');await p.waitForTimeout(200);await p.keyboard.press('Control+A');await p.keyboard.type('Vuelta corta');await p.keyboard.press('Enter');await p.waitForTimeout(400);
console.log('name',await p.evaluate(()=>__t.load()[0].name),await p.textContent('.tlc .t'),'rv open?',!(await p.evaluate(()=>document.querySelector('#rv').hidden)));
await p.click('.tlmore');await p.waitForTimeout(200);await p.click('.tlpop button:has-text("Análisis")');await p.waitForTimeout(400);console.log('anl open',await p.evaluate(()=>!document.querySelector('#anl').hidden));
await b.close()})();
