const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::|ERR_/.test(m.text()))errs.push('console: '+m.text())});
await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro')});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
await p.evaluate(async()=>{await __t.storeNow([{id:'pr',name:'Ruta guardada',date:'',time:'',sport:'ruta',done:false,km:5,up:10,wps:[],track:[[-33.4,-70.6,500],[-33.41,-70.61,505]],samples:[]}])});await p.reload();await p.waitForTimeout(1200);
const tile=k=>p.evaluate(k=>{const t=document.querySelector(`#ccG .cct[data-k="${k}"] .num`);return t?t.textContent:null},k);
const feed=(n,stepM,alt0,dAlt)=>p.evaluate(([n,stepM,alt0,dAlt])=>{for(let i=0;i<n;i++){window.__off+=1000;const N=window.__n=(window.__n||0)+1;__t.onPos(-33.43+N*stepM/111320,-70.65,stepM,0,false,alt0+i*dAlt)}},[n,stepM,alt0,dAlt]);
// 1. inicio
await p.click('#bGo');await p.waitForTimeout(300);
/* «Ciclocomputador» repetía «Comenzar a grabar» (pedido del usuario, 2026-12-20): el menú Navegar ya no lo muestra */
if(await p.isVisible('#goCc'))errs.push('Navegar sigue mostrando «Ciclocomputador» (repite «Comenzar a grabar»)');else console.log('✓ Navegar sin la opción repetida «Ciclocomputador»');
await p.click('#goFree');await p.waitForTimeout(600);if(!(await p.isVisible('#cc')))await p.click('#nCcB');await p.waitForTimeout(300);
console.log('1 inicio: cc visible',await p.isVisible('#cc'),'| estado',await p.textContent('#ccRec'),'| gps',await p.textContent('#ccGps'),'| msg',await p.textContent('#ccMsg'));
await p.screenshot({path:OUT+'cc0.png'});
// 2-4,7. 60 s a 5 m/s subiendo 0,3 m/s
await feed(60,5,500,0.3);await p.waitForTimeout(1200);
const r1=await p.evaluate(()=>{const r=__t.nav.rec;return {dist:Math.round(r.dist),mov:Math.round(r.moving),up:Math.round(r.up),dn:Math.round(r.dn||0),pts:r.pts.length}});
console.log('2-4,7 tras 60 s:',JSON.stringify(r1),'| vel',await tile('v'),'| prom',await tile('avg'),'| dist',await tile('done'),'| total',await tile('tt'),'| mov',await tile('t'),'| alt',await tile('alt'),'| subida',await tile('up'),'| pend',await tile('g'),'| vmax',await tile('vmax'));
// 8. sensores
console.log('8 sensores: hr',await tile('hr'),'| cad',await tile('cad'),'| pw',await tile('pw'),'| hrprom',await tile('hra'),'| bat',await tile('bat'));
await p.screenshot({path:OUT+'cc1.png'});
// 5. pausa y reanudación
await p.click('#ccPause');await p.waitForTimeout(300);const st=await p.textContent('#ccRec');await feed(10,5,518,0);
const r2=await p.evaluate(()=>{const r=__t.nav.rec;return {dist:Math.round(r.dist),mov:Math.round(r.moving),pts:r.pts.length}});
await p.click('#ccPause');await feed(10,5,518,-0.5);const r3=await p.evaluate(()=>{const r=__t.nav.rec;return {dist:Math.round(r.dist),mov:Math.round(r.moving),pts:r.pts.length,dn:Math.round(r.dn||0)}});
console.log('5 pausa:',st,'| en pausa',JSON.stringify(r2),'| tras reanudar 10 s',JSON.stringify(r3),'| detenido',await tile('stop'));
// 12. GPS intermitente
await p.evaluate(()=>{window.__off+=20000});await p.waitForTimeout(1200);console.log('12 sin GPS:',await p.textContent('#ccGps'),'|',await p.textContent('#ccMsg'),'| vel',await tile('v'));
await feed(3,5,513,0);await p.waitForTimeout(1100);console.log('12 vuelve GPS:',await p.textContent('#ccGps'),'| msg oculto',await p.isHidden('#ccMsg'));
// 9. perfiles
const profs=[];for(let i=0;i<4;i++){await p.click('#ccProf');await p.waitForTimeout(150);profs.push(await p.textContent('#ccProf')+'('+await p.evaluate(()=>document.querySelectorAll('#ccG .cct').length)+')')}console.log('9 perfiles:',profs.join(' → '));
// bloqueo
await p.click('#ccLock');await p.waitForTimeout(200);const top=await p.evaluate(()=>{const r=document.querySelector('#ccEnd').getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('#ccLockL')!=null});
const bb=await p.$('#ccLockL');const box=await bb.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+200);await p.mouse.down();await p.waitForTimeout(1700);await p.mouse.up();await p.waitForTimeout(200);
console.log('bloqueo: tapa los botones',top,'| desbloqueado tras mantener',await p.isHidden('#ccLockL'));
await p.screenshot({path:OUT+'cc2.png'});
// 6. terminar con confirmación y guardar
await p.click('#ccEnd');await p.waitForTimeout(200);const conf=await p.isVisible('#mCcEnd');await p.click('#ccEndNo');const still=!!(await p.evaluate(()=>__t.nav));
await p.click('#ccEnd');await p.click('#ccEndOk');await p.waitForTimeout(400);const ask=await p.isVisible('#mAct');await p.click('#mSave');await p.waitForTimeout(800);
const saved=await p.evaluate(()=>{const r=__t.load().find(x=>x.done);return r&&{name:r.name,dist:r.act.dist,moving:r.act.moving,elapsed:r.act.elapsed,up:r.act.up,pts:r.act.pts.length}});
console.log('6 terminar: pide confirmación',conf,'| «Seguir» no termina',still,'| pregunta guardar',ask,'| guardada',JSON.stringify(saved));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
