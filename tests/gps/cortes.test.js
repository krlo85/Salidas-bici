/* Grabación con cortes (pantalla apagada, app en segundo plano o sin señal): el tramo sin puntos cuenta distancia Y tiempo si su velocidad
   es de ciclismo y duró hasta 15 min; si no, ninguno de los dos. Antes contaba la distancia pero no el tiempo (126,7 km/h de promedio). */
const start=async p=>{await p.click('.bnav #bGo');await p.waitForTimeout(400);const go=await p.$('#goFree');if(go&&await go.isVisible()){await go.click();await p.waitForTimeout(300)}
  await p.waitForFunction(()=>__t.nav&&__t.nav.rec,null,{timeout:5000})};
const feed=(p,n,step,o={})=>p.evaluate(([n,step,o])=>{for(let i=0;i<n;i++){window.__off+=1000*(o.dt||1);window.__lat=(window.__lat??-33.43)+step/111195;__t.onPos(window.__lat,-70.65,o.spd??step/(o.dt||1),0,false,500)}},[n,step,o]);
const rec=p=>p.evaluate(()=>{const r=__t.nav.rec;return {dist:r.dist,mov:r.moving,v:r.moving?r.dist/r.moving*3.6:0}});
module.exports=[
 {name:'cortes de 1 y 5 min pedaleando a 21,6 km/h: suman distancia y tiempo; la velocidad media sigue en 21,6 km/h',run:async(p,t)=>{await start(p);await feed(p,61,6);
   const a=await rec(p);await feed(p,1,360,{dt:60,spd:6});const b=await rec(p);t.eq(b.dist-a.dist,360,5,'corte de 1 min: distancia');t.eq(b.mov-a.mov,60,0.5,'corte de 1 min: tiempo');
   await feed(p,30,6);await feed(p,1,1800,{dt:300,spd:6});await feed(p,30,6);const c=await rec(p);t.eq(c.v,21.6,0.3,'velocidad media: '+c.v.toFixed(1)+' km/h');
   t.eq(await p.evaluate(()=>__t.nav.rec.gaps),2,0,'2 cortes incorporados')}},
 {name:'corte de 20 min o con velocidad imposible: no suma distancia ni tiempo (no infla la velocidad media)',run:async(p,t)=>{await start(p);await feed(p,61,6);
   const a=await rec(p);await feed(p,1,7200,{dt:1200,spd:6});const b=await rec(p);t.eq(b.dist,a.dist,0.01,'20 min: sin distancia');t.eq(b.mov,a.mov,0.01,'20 min: sin tiempo');
   await feed(p,1,6000,{dt:60,spd:6});const c=await rec(p);t.eq(c.dist,b.dist,0.01,'6 km en 1 min (360 km/h): descartado');
   await feed(p,61,6);const d=await rec(p);t.eq(d.v,21.6,0.3,'velocidad media: '+d.v.toFixed(1)+' km/h');t.eq(await p.evaluate(()=>__t.nav.rec.gapsOut),2,0,'2 cortes descartados')}},
 {name:'el caso informado (3,3 km con la pantalla apagada a ratos) ya no da una velocidad imposible y se guarda bien',run:async(p,t)=>{await start(p);
   /* pedaleo a 5 m/s con 4 cortes de 2–4 min, como el teléfono que deja de grabar con la pantalla apagada */
   await feed(p,20,5);for(const s of [150,240,180,120]){await feed(p,1,5*s,{dt:s,spd:5});await feed(p,20,5)}
   const r=await rec(p);t.ok(r.v>15&&r.v<21,'velocidad media razonable: '+r.v.toFixed(1)+' km/h');
   await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(300);await p.click('#mSave');await p.waitForTimeout(700);
   const s=await p.evaluate(()=>{const a=__t.load()[0].act;return {v:a.dist/a.moving*3.6,M:__t.rideMetrics(__t.load()[0])}});t.ok(s.v>15&&s.v<21,'guardada: '+s.v.toFixed(1)+' km/h');t.eq(s.M.moving*1,s.M.moving,0,'motor')}},
 {name:'aviso de batería: se abre desde Ajustes y lleva a los ajustes de la app',run:async(p,t)=>{await p.evaluate(()=>__t.showTab('set'));await p.click('#cNavS .foldh');await p.waitForTimeout(200);
   await p.click('#batTipB');t.ok(await p.isVisible('#mBat'),'aviso visible');t.ok(/Sin restricciones/.test(await p.textContent('#mBat')),'indica batería sin restricciones');await p.click('#batOk');t.ok(!(await p.isVisible('#mBat')),'se cierra')}},
 {name:'Android: el aviso de batería aparece al grabar por primera vez y no las siguientes; «Abrir ajustes» abre los ajustes de la app',
  setup:p=>p.addInitScript(()=>{const noop=new Proxy({},{get:()=>async()=>({})});window.__opened=0;
    window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{},openSettings:async()=>{window.__opened++}}},{get:(t,k)=>t[k]||noop})}}),
  run:async(p,t)=>{await start(p);t.ok(await p.isVisible('#mBat'),'primera grabación: aviso visible');await p.click('#batOpen');t.eq(await p.evaluate(()=>window.__opened),1,0,'abre los ajustes de la app');
   await p.evaluate(()=>__t.stopNav());await p.waitForTimeout(300);await start(p);t.ok(!(await p.isVisible('#mBat')),'segunda grabación: sin aviso')}},
];
