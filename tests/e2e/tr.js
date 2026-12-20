const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::/.test(m.text()))errs.push('console: '+m.text())});
await p.addInitScript(()=>{localStorage.setItem('salidas-bici-tema','claro');localStorage.setItem('salidas-bici-perfil',JSON.stringify({kg:72,hrMax:190,hrRest:55}))});
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
const mkF=`(id,daysAgo,min,{rpe=null,hr=null,leg,rec,fat,name,noMov=false}={})=>{const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const d=new Date();d.setDate(d.getDate()-daysAgo);d.setHours(8,0,0,0);const t0=d.getTime()/1000,n=Math.round(min*60/5),pts=[];for(let i=0;i<=n;i++){const f=i/n;pts.push([-33.4+f*0.1,-70.6,560,t0+i*5,hr==null?null:hr,null,null])}
  const r={id,name:name||('S'+id),date:ymd(d),time:'08:00',sport:'ruta',done:true,wps:[],track:[],seg:[],samples:[],km:min*0.4,up:100,act:{pts,dist:min*400,moving:noMov?0:min*60,elapsed:min*60+300,up:100,max:35,start:d.getTime()}};const e={};if(rpe)e.rpe=rpe;if(leg)e.leg=leg;if(rec)e.rec=rec;if(fat)e.fat=fat;if(Object.keys(e).length)r.esf={...e,t:1};return r}`;
// 2. ciclista nuevo: 2 salidas, una sin RPE
let r=await p.evaluate(async(f)=>{const mk=eval(f);await __t.storeNow([mk('n1',3,60,{rpe:5}),mk('n2',1,90)]);const X=__t.trState('rpe');return {lvl:X.level,ac:[X.ac.acute,X.ac.chronic,X.ac.ratio],sig:X.sig.map(s=>s.t),recs:X.recs,L:[__t.trLoad(__t.load()[0]),__t.trLoad(__t.load()[1])].map(x=>[x.rpe,x.hr])}},mkF);
console.log('2 nuevo:',JSON.stringify(r));
// 1. historial amplio: 10 semanas, 3 salidas/sem de 60 min RPE 5; últimos 7 días: 5 salidas de 90 min RPE 7-8, días seguidos, piernas pesadas
r=await p.evaluate(async(f)=>{const mk=eval(f);const L=[];let k=0;for(let w=10;w>=1;w--)for(const dd of [1,3,5]){const da=w*7+dd;L.push(mk('h'+(k++),da,60,{rpe:5,hr:140}))}
  [6,4,3,2,1,0].forEach((da,i)=>L.push(mk('r'+i,da,90,{rpe:i<2?6:8,hr:165,leg:i>3?2:4,rec:i>3?2:4,fat:4})));
  L.push(mk('x1',2,0.5,{rpe:3,noMov:true,name:'Incompleta'}));
  L.push({id:'plan',name:'Plan',date:'2099-01-01',done:false,wps:[],track:[],samples:[],km:200,up:3000});
  await __t.storeNow(L);const X=__t.trState('rpe'),H=__t.trState('hr');
  const man7=[6,4,3,2,1,0].reduce((s,_,i)=>s+90*(i<2?6:8),0),c28=(()=>{let s=man7;for(let w=1;w<=3;w++)for(const dd of [1,3,5]){const da=w*7+dd;if(da<=27)s+=60*5}return s})();
  return {lvl:X.level,ac:[X.ac.acute,X.ac.chronic,X.ac.ratio&&+X.ac.ratio.toFixed(2)],esperado:[man7,c28/4],sig:X.sig.map(s=>s.t),recs:X.recs,streak:X.streak,hr:{lvl:H.level,ac:[H.ac.acute,H.ac.chronic],L:__t.trLoad(__t.load().find(r=>r.id==='r0'))}}},mkF);
console.log('1 amplio:',JSON.stringify(r,null,0));
// panel
await p.evaluate(()=>__t.trOpen());await p.waitForTimeout(800);
console.log('panel tiles:',await p.evaluate(()=>[...document.querySelectorAll('#trB .pk')].map(k=>k.querySelector('small').textContent+'='+k.querySelector('b').textContent+(k.querySelector('.pd')?' '+k.querySelector('.pd').textContent:'')).join(' | ')));
console.log('charts:',await p.evaluate(()=>['trD','trW','trM','trAC','trR'].map(i=>i+':'+document.querySelectorAll('#'+i+' path').length).join(' '))+' cal:'+await p.evaluate(()=>document.querySelectorAll('#trCal i').length));
await p.screenshot({path:OUT+'tr1.png'});await p.evaluate(()=>document.querySelector('#trAC').scrollIntoView({block:'start'}));await p.waitForTimeout(200);await p.screenshot({path:OUT+'tr2.png'});
await p.evaluate(()=>document.querySelector('#trCal').scrollIntoView({block:'start'}));await p.waitForTimeout(200);await p.screenshot({path:OUT+'tr3.png'});
for(const per of ['4w','26w','52w']){await p.click(`[data-trc="p:${per}"]`);await p.waitForTimeout(400);console.log(per,await p.evaluate(()=>[...document.querySelectorAll('#trB .pk')].slice(1,2).map(k=>k.textContent).join('')))}
await p.click('[data-trc="m:hr"]');await p.waitForTimeout(400);console.log('método pulso:',await p.evaluate(()=>document.querySelector('.trst h3').textContent+' | '+[...document.querySelectorAll('#trB .pk')].slice(0,3).map(k=>k.textContent).join(' / ')));
await p.click('[data-trc="m:rpe"]');await p.waitForTimeout(300);
// 3/4 sin pulso y sin RPE en el panel y 5 registro/edición
r=await p.evaluate(async(f)=>{const mk=eval(f);const L=__t.load();L.push(mk('sin',0,45,{name:'Sin RPE ni pulso'}));await __t.storeNow(L);const l=__t.trLoad(L[L.length-1]);return [l.rpe,l.hr]},mkF);console.log('3/4 sin datos carga:',JSON.stringify(r));
await p.evaluate(()=>__t.trOpen());await p.waitForTimeout(500);console.log('pendientes:',await p.evaluate(()=>document.querySelector('.trls')?.textContent.slice(0,120)));
const actBefore=await p.evaluate(()=>JSON.stringify(__t.load().find(r=>r.id==='sin').act));
await p.click('[data-esf="sin"]');await p.waitForTimeout(300);await p.click('[data-esv="rpe:6"]');await p.click('[data-esv="leg:3"]');await p.fill('#esN','Viento fuerte');await p.click('#esOk');await p.waitForTimeout(400);
let e1=await p.evaluate(()=>__t.load().find(r=>r.id==='sin'));console.log('5 registro:',JSON.stringify(e1.esf),'carga',await p.evaluate(()=>__t.trLoad(__t.load().find(r=>r.id==='sin')).rpe),'act igual:',JSON.stringify(e1.act)===actBefore);
await p.evaluate(()=>__t.esOpen('sin'));await p.waitForTimeout(200);await p.click('[data-esv="rpe:4"]');await p.click('#esOk');await p.waitForTimeout(300);console.log('5 edición:',await p.evaluate(()=>JSON.stringify(__t.load().find(r=>r.id==='sin').esf)));
await p.evaluate(()=>document.querySelector('.trls').scrollIntoView({block:'start'}));await p.screenshot({path:OUT+'tr4.png'});
// 10 respaldo y restauración
r=await p.evaluate(async()=>{const bk=JSON.parse(JSON.stringify(await __t.buildBackup()));const hasK=!!bk.data['salidas-bici-carga'];const L=__t.load().map(x=>{const y={...x};delete y.esf;return y});await __t.storeNow(L);const before=__t.load().filter(r=>r.esf).length;const n=await __t.importBackup(bk);await new Promise(r=>setTimeout(r,300));return {pref:hasK,sinEsf:before,restauradas:n,conEsf:__t.load().filter(r=>r.esf).length,total:__t.load().length,sin:JSON.stringify(__t.load().find(r=>r.id==='sin').esf)}});console.log('10 respaldo:',JSON.stringify(r));
// registro rápido al guardar
await p.evaluate(()=>{__t.lastSavedRide='h0';document.querySelector('#mDone').hidden=false});await p.click('[data-mdr="7"]');await p.waitForTimeout(300);console.log('rápido:',await p.textContent('#mdRl'),await p.evaluate(()=>__t.load().find(r=>r.id==='h0').esf.rpe));await p.screenshot({path:OUT+'tr5.png'});await p.click('#mdClose');await p.evaluate(()=>document.querySelector('#trw').hidden=true);
// Rendimiento y comparador
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(200);await p.click('#bPerf');await p.waitForTimeout(1200);console.log('rendimiento:',await p.evaluate(()=>document.querySelector('#pTr')?.closest('.card').textContent.slice(0,160)));
await p.click('.psec[data-psec=load] > summary');await p.click('#pTr');await p.waitForTimeout(400);console.log('abre desde rendimiento:',await p.evaluate(()=>!document.querySelector('#trw').hidden));await p.click('#trwBack');
console.log('comparador:',await p.evaluate(()=>{const m=__t.cmMetrics(__t.load().find(r=>r.id==='r5'));return m.lRpe+' / '+m.lHr}));
// menú
await p.click('.bnav [data-tab=mine]');await p.waitForTimeout(300);await p.click('#segH');await p.waitForTimeout(600);await p.click('.tlmore[data-menu="r5"]');await p.waitForTimeout(200);console.log('menú:',await p.$$eval('.tlpop button',x=>x.map(b=>b.textContent.trim()).filter(t=>/Esfuerzo/.test(t)).join()));
console.log('ERRORES',JSON.stringify(errs));await b.close()})();
