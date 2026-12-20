/* El perfil de la subida (vista de subida #cPro y mini perfil) solo aparece cuando la subida empieza (pedido del usuario, 2026-12-20):
   ni bajando ni en plano antes de ella. Ruta: 2 km bajando al 5 %, 400 m planos y luego 2 km subiendo al 6 %. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>{if(!c)throw new Error('Falla: '+m);console.log('✓',m)};
try{
await p.addInitScript(()=>localStorage.setItem('salidas-bici-tema','claro'));
await p.goto('http://localhost:8765/_test.html');await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
const step=0.0005,dm=55.6;/* ~55,6 m por punto hacia el norte */
await p.evaluate(async([step,dm])=>{const tr=[],sm=[];for(let i=0;i<=80;i++){const x=i*dm,e=x<=2000?800-x*0.05:x<=2400?700:700+(x-2400)*0.06;tr.push([-33.43+i*step,-70.65,e]);sm.push({d:x,lat:tr[i][0],lng:tr[i][1],e})}
  await __t.storeNow([{id:'r1',name:'Bajada y subida',date:'',time:'',sport:'ruta',spd:25,done:false,km:4.4,up:120,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[80][0],lng:tr[80][1],name:''}],imported:true,track:tr,seg:[],samples:sm}])},[step,dm]);
await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(600);
await p.evaluate(()=>{__t.openRide('r1')});await p.waitForTimeout(600);
ok(await p.evaluate(()=>__t.climbs.length>=1),'la ruta tiene una subida después de la bajada');
await p.evaluate(()=>__t.startNav(false));await p.waitForTimeout(400);
const at=async m=>{await p.evaluate(([m,step,dm])=>{const k=m/dm;for(let j=0;j<4;j++)__t.onPos(-33.43+(k-0.6+j*0.2)*step,-70.65,6,null,true)},[m,step,dm]);await p.waitForTimeout(250);
  return p.evaluate(()=>({cpro:!document.querySelector('#cPro').hidden,mini:__t.nav.miniK,g:__t.nav.g,l1:document.querySelector('#nL1').textContent}))};
const a=await at(1750);ok(!a.cpro&&/^-\|/.test(a.mini),'bajando antes de la subida: sin perfil (pendiente '+Math.round(a.g)+' %)');
await p.screenshot({path:OUT+'bajada1.png'});
const f=await at(2300);ok(!f.cpro&&/^-\|/.test(f.mini)&&/subida|Próxima|cerca/i.test(f.l1),'en plano a 100 m de la subida: sin perfil, con el aviso arriba («'+f.l1+'»)');
const c=await at(3000);ok(c.cpro&&!/^-\|/.test(c.mini),'al empezar la subida aparece el perfil');
await p.screenshot({path:OUT+'bajada2.png'});
await p.evaluate(()=>__t.stopNav());
}catch(e){console.log('Error',e.message)}
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
