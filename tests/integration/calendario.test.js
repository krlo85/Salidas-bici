/* Agregar una ruta planificada a Google Calendar (G5, 2026-12-22): se revisa el link, no se abre Google */
const E=(p,fn,a)=>p.evaluate(fn,a);
const R=(x={})=>({id:'r1',name:'Farellones & café',date:'2026-12-27',time:'07:30',done:false,sport:'ruta',spd:20,km:40,up:0,notes:'Llevar agua',wps:[{lat:-33.35,lng:-70.5,name:'Plaza'},{lat:-33.3,lng:-70.4,name:'Fin'}],track:[[-33.35,-70.5,800],[-33.3,-70.4,900]],...x});
const setup=p=>p.addInitScript(()=>{window.__op=[];window.open=u=>{window.__op.push(u);return null}});
const ver=async(p,r)=>{await E(p,async r=>{await __t.storeNow([r]);await __t.calRide('r1')},r);const u=await E(p,()=>window.__op.pop());return u&&new URL(u)};
module.exports=[
 {name:'calendario: hora local, duración, partida, notas y link que abre la ruta',setup,run:async(p,t)=>{const u=await ver(p,R()),q=u.searchParams,d=q.get('details');
   t.eq(u.host+u.pathname,'calendar.google.com/calendar/render');t.eq(q.get('dates'),'20261227T073000/20261227T093000',0,'40 km a 20 km/h');t.eq(q.get('text'),'🚴 Farellones & café');t.eq(q.get('location'),'-33.35000,-70.50000');
   t.ok(/Llevar agua/.test(d)&&/40,0 km/.test(d),d);const o=JSON.parse(await E(p,s=>__t.unpackStr(s),d.match(/#r=(\S+)/)[1]));t.eq([o.n,o.d,o.h,o.w.length],['Farellones & café','2026-12-27','07:30',2],0,'link de la ruta')}},
 {name:'calendario: sin fecha pide elegirla y no abre nada',setup,run:async(p,t)=>{t.ok(!await ver(p,R({date:'',time:''})),'no abre');t.ok(await p.isVisible('#mProg'),'pide el día')}},
 {name:'calendario: ruta que termina al otro día y ruta enorme (sin link, pero con evento)',setup,run:async(p,t)=>{let u=await ver(p,R({time:'22:00',km:100}));t.eq(u.searchParams.get('dates'),'20261227T220000/20261228T030000');
   const W=Array.from({length:900},(_,i)=>({lat:-33+Math.sin(i*7.3)/3,lng:-70+Math.cos(i*3.1)/3,name:'Punto '+Math.round(Math.abs(Math.sin(i))*1e9)}));u=await ver(p,R({wps:W}));t.ok(u.href.length<7000&&!/#r=/.test(u.searchParams.get('details')),'largo '+u.href.length)}},
 {name:'calendario: está en el menú de la ruta planificada',setup,run:async(p,t)=>{await E(p,async r=>{await __t.storeNow([r]);__t.showTab('mine');__t.renderRides()},R());await p.waitForTimeout(300);const s=await p.$('#segP');if(s&&await s.isVisible())await s.click();
   await p.click('.pr .tlmore');await p.click('[role=menuitem]:has-text("Agregar al calendario")');await p.waitForTimeout(300);t.eq(await E(p,()=>window.__op.length),1)}},
 {name:'calendario: quien recibe la ruta por link también puede agendarla',setup,run:async(p,t)=>{const h=await E(p,async r=>(await __t.rideLink(r)).split('#')[1],R());await E(p,h=>{location.hash=h;return __t.readShared()},h);
   t.ok(await p.isVisible('#bnCal'),'botón');await E(p,()=>{__t.track=[[-33.35,-70.5,800],[-33.3,-70.4,900]];__t.samples=[{d:0,e:800,lat:-33.35,lng:-70.5},{d:10000,e:900,lat:-33.3,lng:-70.4}]});await p.click('#bnCal');
   const o=await E(p,()=>window.__op.pop()||document.body.innerText);t.ok(/calendar\.google|Espera a que la ruta/.test(o),'abre el calendario o pide esperar')}},
];
