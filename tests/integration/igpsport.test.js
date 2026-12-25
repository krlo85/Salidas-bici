/* iGPSPORT Ride · Integraciones y sincronización (js/integrations/igpsport.js, docs/IGPSPORT.md).
   Archivos FIT generados por la prueba (tests/lib/fit-make.js), nunca datos reales. La vía oficial se prueba contra un servidor SIMULADO
   (https://igw.test, rutas de Playwright) que imita el contrato del servidor propio (igpsport-worker): no prueba iGPSPORT real, que
   sigue pendiente de su aprobación y de una cuenta real. */
const {makeFit}=require('../lib/fit-make.js');
const base={start:1796000000,n:1201,step:6,dt:1,hr:i=>120+Math.floor(i/40),cad:85,pw:180,grade:2,sub:7,asc:240};
const W='https://igw.test';
const openCard=async p=>{if(!await p.isVisible('#rowDev summary')){await p.click('#bSet');await p.waitForTimeout(300)}if(!await p.evaluate(()=>document.querySelector('#rowDev').open))await p.click('#rowDev summary');await p.waitForTimeout(200)};
const pick=async(p,files)=>{await p.evaluate(()=>{document.querySelector('#toast').textContent=''});const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#igImp')]);await fc.setFiles(files);
  await p.waitForFunction(()=>document.querySelector('#toast').textContent&&!/Importando/.test(document.querySelector('#toast').textContent),null,{timeout:10000});return p.textContent('#toast')};
const F=(name,buf)=>({name,mimeType:'application/octet-stream',buffer:buf});
/* servidor simulado: actividades, fallos a pedido y registro de solicitudes (sin tokens reales) */
async function worker(p,S){S.req=[];S.acts=S.acts||[];S.fits=S.fits||{};
  await p.route(W+'/**',async r=>{const u=new URL(r.request().url()),h=r.request().headers(),body=r.request().postData();S.req.push({path:u.pathname,q:u.search,auth:h.authorization||'',body});
    const j=(o,st)=>r.fulfill({status:st||200,contentType:'application/json',body:JSON.stringify(o)});
    if(S.down)return r.abort('internetdisconnected');
    if(u.pathname==='/authorize')return r.fulfill({status:200,body:'ok'});
    if(u.pathname==='/token')return JSON.parse(body).code==='bueno'?j({access_token:'AT1',refresh_token:'RT1',expires_in:3600,scope:'activity:read'}):j({error:'invalid_grant'},400);
    if(u.pathname==='/refresh'){if(S.refreshDead)return j({error:'invalid_grant'},400);S.n=(S.n||1)+1;return j({access_token:'AT'+S.n,expires_in:3600})}
    if(u.pathname==='/revoke')return j({ok:true});
    if(S.rejectOnce&&h.authorization==='Bearer '+S.rejectOnce){S.rejectOnce=null;return j({error:'expired'},401)}
    if(u.pathname==='/activities')return j({items:S.acts});
    const m=u.pathname.match(/^\/activities\/([^/]+)\/fit$/);if(m){if(S.failFit&&S.failFit.includes(m[1]))return j({error:'boom'},503);return r.fulfill({status:200,contentType:'application/octet-stream',body:S.fits[m[1]]})}
    return j({error:'no'},404)})}
const cfg=p=>p.evaluate(()=>{__t.IG_CFG={client:'cliente-prueba',worker:'https://igw.test'};__t.igRender()});
/* vincula como lo haría el usuario: toca «Vincular cuenta» y vuelve de iGPSPORT con el código */
async function link(p,S,code){await cfg(p);await p.click('#igCon');await p.waitForTimeout(400);
  const a=S.req.find(x=>x.path==='/authorize'),q=new URLSearchParams(a.q);
  if(!/_test\.html$/.test(new URL(p.url()).pathname)){await p.goBack();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await p.waitForTimeout(300);await openCard(p)}
  return {q,ret:await p.evaluate(async([st,c])=>{__t.IG_CFG={client:'cliente-prueba',worker:'https://igw.test'};sessionStorage.setItem('ig-state',st);return __t.igReturn('?code='+c+'&state='+st)},[q.get('state'),code||'bueno'])}}
const two=S=>{S.acts=[{id:'101',start:1796000000000,name:'Subida al cerro'},{id:'102',start:1796100000000,name:'Fondo'}];S.fits={'101':makeFit(base),'102':makeFit({...base,start:1796100000})}};
const settle=p=>p.waitForFunction(()=>!__t.igBusy,null,{timeout:15000});
module.exports=[
 {name:'Ajustes › iGPSPORT y archivos FIT: sin aprobación de iGPSPORT solo muestra lo que funciona, sin pedir contraseña ni conectarse',run:async(p,t)=>{const hosts=[];p.on('request',r=>{if(/igpsport/i.test(r.url()))hosts.push(r.url())});
   await openCard(p);t.ok(!(await p.$('#igCon'))&&!(await p.$('#igSyn')),'sin botones que no pueden funcionar');t.eq(await p.evaluate(()=>document.querySelectorAll('#igBox button:disabled,#igBox input[type=password]').length),0,0,'nada desactivado ni contraseña');
   t.ok(/Todavía no hay salidas/.test(await p.textContent('#igBox')),'estado vacío');
   await p.click('#bDev');await p.waitForTimeout(200);t.ok(await p.isVisible('#dvw [data-dv="on"]'),'«Abrir BSC200» abre la conexión con el BSC200');await p.click('#dvBack');
   await p.waitForTimeout(1500);t.eq(hosts,[],0,'ninguna solicitud a iGPSPORT')}},
 {name:'la tarjeta cuenta las salidas del iGPSPORT por cualquier vía y abre la última',run:async(p,t)=>{
   await p.evaluate(()=>{const mk=(id,name,date,act)=>({id,name,date,time:'09:00',km:30,up:300,sport:'ruta',done:true,track:[[-33.4,-70.6,600],[-33.41,-70.61,610]],act:{dist:30000,moving:5400,up:300,...act}});
     __t.store([mk('a','Por Cronología','2026-12-01',{dev:{man:115}}),mk('b','Por Bluetooth','2026-12-19',{via:'bsc200'}),mk('c','Grabada aquí','2026-12-20',{})])});
   await openCard(p);const x=await p.textContent('#igLast');t.ok(/Por Bluetooth/.test(x)&&/19 de diciembre/.test(x)&&/2 importadas/.test(x),'última y total: '+x);
   await p.click('#igLast');await p.waitForTimeout(500);t.ok(await p.isVisible('#rv')&&/Por Bluetooth/.test(await p.textContent('#rv')),'abre la salida')}},
 {name:'importar el FIT original desde la tarjeta: conserva vueltas, calorías, temperatura, potencia normalizada y el archivo íntegro',run:async(p,t)=>{await openCard(p);
   const buf=makeFit({...base,temp:21,sx:{kcal:512,np:205,tempAvg:22,cadMax:112},laps:3});
   const tx=await pick(p,[F('Ride_2026.fit',buf)]);t.ok(/Salida importada/.test(tx),'aviso: '+tx);
   const r=await p.evaluate(async()=>{const x=__t.load()[0],a=x.act,raw=await __t.impRawGet(x.id);return {via:a.via,kcal:a.kcal,np:a.np,t:[a.tempAvg,a.tempMax],cm:a.cadMax,laps:a.laps&&a.laps.map(l=>[l.dist,l.hrAvg,l.up]),hash:a.fitHash,
     raw:raw?Array.from(raw.slice(0,16)).join(','):null,rawLen:raw&&raw.length,rk:__t.rideKcal(a),dist:a.dist,hr:[a.hrAvg,a.hrMax],pw:a.pwAvg}});
   t.eq(r.via,'igpsport-archivo');t.eq([r.kcal,r.np,r.cm],[512,205,112],0,'calorías, potencia normalizada y cadencia máx. del equipo');t.eq(r.t,[22,21],0,'temperatura media (session) y máxima (puntos)');
   t.eq(r.laps,[[2400,130,10],[2400,131,20],[2400,132,30]],0,'vueltas con distancia, pulso y desnivel');t.eq(r.rk,512,0,'el análisis usa las calorías del equipo');
   t.eq(r.rawLen,buf.length,0,'archivo original guardado completo');t.eq(r.raw,Array.from(buf.subarray(0,16)).join(','),0,'mismos bytes');
   const h='sha256:'+require('crypto').createHash('sha256').update(buf).digest('hex');t.eq(r.hash,h,0,'huella SHA-256 del archivo original');
   t.eq(r.dist,7200,1);t.eq(r.hr,[135,150],1);t.eq(r.pw,180);
   const tx2=await p.evaluate(()=>document.querySelector('#igBox').textContent);t.ok(/1 importada en total/.test(tx2),'contador 1');t.ok(/archivo/.test(tx2)&&/Salida importada/.test(tx2),'queda en el historial')}},
 {name:'mismo archivo con otro nombre: no se duplica (huella del archivo)',run:async(p,t)=>{await openCard(p);const buf=makeFit(base);
   await pick(p,[F('a.fit',buf)]);await p.waitForTimeout(300);await p.click('#rvBack');await p.waitForTimeout(300);await openCard(p);
   const tx=await pick(p,[F('copia (1).fit',buf)]);t.ok(/Ya estaba/.test(tx),tx);t.eq(await p.evaluate(()=>__t.load().length),1)}},
 {name:'vinculación oficial (servidor simulado): Vincular → autorización → token guardado → sincroniza varias actividades',run:async(p,t)=>{const S={};two(S);await worker(p,S);await openCard(p);
   const {q,ret}=await link(p,S);t.ok(ret,'volvió de la autorización');t.eq(q.get('redirect_uri'),'http://localhost:8765/_test.html',0,'vuelve a la app');t.ok(/^ig.{16,}/.test(q.get('state')),'state aleatorio');
   t.ok(!/password|contrase/i.test(S.req.map(x=>x.q+(x.body||'')).join()),'nunca se envía una contraseña');
   await p.waitForTimeout(300);await settle(p);
   const r=await p.evaluate(()=>({tok:JSON.parse(localStorage.getItem('salidas-bici-igpsport-token')),rides:__t.load().map(x=>[x.act.igps,x.act.via]).sort(),txt:document.querySelector('#igBox').textContent}));
   t.eq(r.tok.access_token,'AT1');t.ok(r.tok.expires_at>Date.now()/1000,'vencimiento guardado');t.eq(r.rides,[['101','igpsport'],['102','igpsport']],0,'dos actividades importadas con su id de iGPSPORT');
   t.ok(/Conectado/.test(r.txt)&&/Actividades importadas\s*2/.test(r.txt),'tarjeta: Conectado y 2 importadas');
   t.ok(S.req.filter(x=>/\/fit$/.test(x.path)).every(x=>x.auth==='Bearer AT1'),'descarga con el token');
   t.eq(await p.evaluate(()=>__t.perfActs().acts.length),2,0,'entran al panel de rendimiento');
   const st=await p.evaluate(()=>localStorage.getItem('salidas-bici-igpsport'));t.ok(!/AT1|RT1/.test(st),'el historial y el estado no guardan tokens')}},
 {name:'código de autorización inválido o state ajeno: no vincula',run:async(p,t)=>{const S={};await worker(p,S);await openCard(p);
   await link(p,S,'malo');t.eq(await p.evaluate(()=>localStorage.getItem('salidas-bici-igpsport-token')),null,0,'código rechazado');
   const r=await p.evaluate(async()=>{sessionStorage.setItem('ig-state','igMIO');await __t.igReturn('?code=bueno&state=igOTRO');return localStorage.getItem('salidas-bici-igpsport-token')});t.eq(r,null,0,'state ajeno');
   t.ok(!S.req.some(x=>x.path==='/token'&&/bueno/.test(x.body||'')),'no se canjeó el código con state ajeno')}},
 {name:'la sesión sigue después de cerrar la app; manual + automática sin duplicados',run:async(p,t)=>{const S={};two(S);await worker(p,S);await openCard(p);await link(p,S);await p.waitForTimeout(300);await settle(p);
   await p.reload();await p.waitForFunction(()=>window.__t&&document.querySelector('.bnav'));await cfg(p);await openCard(p);
   t.ok(/Conectado/.test(await p.textContent('#igBox')),'conectado tras reabrir');
   S.acts.push({id:'103',start:1796000000000,name:'La misma con otro id'});S.fits['103']=makeFit(base);/* mismos bytes que la 101 */
   await p.click('#igSyn');await settle(p);await p.evaluate(()=>{__t.IG.next=0;return __t.igSync(false)});await settle(p);
   const r=await p.evaluate(()=>({n:__t.load().length,log:__t.IG.log.slice(0,2).map(l=>l.via)}));t.eq(r.n,2,0,'sigue con 2 salidas');t.eq(r.log,['automática','manual'],0,'historial registra ambas');
   t.ok(S.req.filter(x=>x.path==='/activities/101/fit').length===1,'la 101 no se vuelve a descargar')}},
 {name:'errores de red y del servidor: pendientes con reintento creciente y recuperación después',run:async(p,t)=>{const S={};two(S);S.failFit=['102'];await worker(p,S);await openCard(p);await link(p,S);await p.waitForTimeout(300);await settle(p);
   let r=await p.evaluate(()=>({n:__t.load().length,pend:Object.keys(__t.IG.pend),txt:document.querySelector('#igBox').textContent}));t.eq(r.n,1,0,'importó la que pudo');t.eq(r.pend,['102'],0,'la otra queda pendiente');
   t.ok(/Pendientes\s*1/.test(r.txt),'tarjeta muestra 1 pendiente');
   S.down=true;await p.evaluate(()=>__t.igSync(true));r=await p.evaluate(()=>({f:__t.IG.fail,w:__t.IG.next-Date.now(),msg:__t.IG.log[0].msg}));t.eq(r.f,1);t.ok(r.w>50e3&&r.w<=61e3,'espera 1 min ('+r.w+')');t.ok(/Sin conexión/.test(r.msg),r.msg);
   await p.evaluate(()=>__t.igSync(true));r=await p.evaluate(()=>__t.IG.next-Date.now());t.ok(r>110e3&&r<=121e3,'luego 2 min ('+r+')');
   t.ok(await p.evaluate(()=>__t.igSync(false))===null,'la automática respeta la espera');
   S.down=false;S.failFit=[];await p.evaluate(()=>__t.igSync(true));r=await p.evaluate(()=>({n:__t.load().length,pend:Object.keys(__t.IG.pend).length,f:__t.IG.fail}));t.eq(r,{n:2,pend:0,f:0},0,'recuperada')}},
 {name:'renovación de la autorización: token vencido o rechazado se renueva; si iGPSPORT la revoca, pide volver a vincular',run:async(p,t)=>{const S={};two(S);await worker(p,S);await openCard(p);await link(p,S);await p.waitForTimeout(300);await settle(p);
   await p.evaluate(()=>{const k='salidas-bici-igpsport-token',s=JSON.parse(localStorage.getItem(k));s.expires_at=Math.floor(Date.now()/1000)-10;localStorage.setItem(k,JSON.stringify(s))});
   await p.evaluate(()=>__t.igSync(true));t.ok(S.req.some(x=>x.path==='/refresh'&&/RT1/.test(x.body)),'renovó con el refresh_token');
   t.eq(await p.evaluate(()=>JSON.parse(localStorage.getItem('salidas-bici-igpsport-token')).access_token),'AT2');t.ok(S.req.filter(x=>x.path==='/activities').pop().auth==='Bearer AT2','usa el nuevo');
   S.rejectOnce='AT2';await p.evaluate(()=>__t.igSync(true));t.ok(S.req.filter(x=>x.path==='/activities').pop().auth==='Bearer AT3','rechazado (401): renueva una vez y reintenta');
   S.refreshDead=true;S.rejectOnce='AT3';await p.evaluate(()=>__t.igSync(true));
   const r=await p.evaluate(()=>({dead:JSON.parse(localStorage.getItem('salidas-bici-igpsport-token')).dead,txt:document.querySelector('#igBox').textContent}));
   t.ok(r.dead,'marcada vencida');t.ok(/Autorización vencida/.test(r.txt)&&/Volver a vincular/.test(r.txt)&&/venció o fue revocada/.test(r.txt),'mensaje claro y botón para volver a vincular')}},
 {name:'desconectar y volver a vincular: revoca, borra el token, conserva las salidas y no duplica',run:async(p,t)=>{const S={};two(S);await worker(p,S);await openCard(p);await link(p,S);await p.waitForTimeout(300);await settle(p);
   p.once('dialog',d=>d.accept());await p.click('#igOff');await p.waitForTimeout(400);
   let r=await p.evaluate(()=>({tok:localStorage.getItem('salidas-bici-igpsport-token'),n:__t.load().length,txt:document.querySelector('#igBox').textContent}));
   t.eq(r.tok,null,0,'token borrado');t.eq(r.n,2,0,'salidas conservadas');t.ok(/Desconectado/.test(r.txt)&&!/Desconectar\b/.test(r.txt.replace('Desconectado','')),'tarjeta desconectada');t.ok(S.req.some(x=>x.path==='/revoke'),'pidió revocar');
   await link(p,S);await p.waitForTimeout(300);await settle(p);r=await p.evaluate(()=>({n:__t.load().length,c:!!localStorage.getItem('salidas-bici-igpsport-token')}));t.eq(r,{n:2,c:true},0,'vinculada de nuevo, sin duplicar')}},
 {name:'segundo plano: al volver a la app sincroniza sola; el token nunca va al respaldo',run:async(p,t)=>{const S={};S.acts=[];await worker(p,S);await openCard(p);await link(p,S);await p.waitForTimeout(300);await settle(p);
   two(S);await p.evaluate(()=>{__t.IG.next=0;document.dispatchEvent(new Event('visibilitychange'))});await p.waitForTimeout(300);await settle(p);
   t.eq(await p.evaluate(()=>__t.load().length),2,0,'importadas al volver a la app');
   const bk=await p.evaluate(async()=>JSON.stringify((await __t.buildBackup()).data));t.ok(!/igpsport-token|AT1|RT1/.test(bk),'respaldo sin token');t.ok(/salidas-bici-igpsport"/.test(bk),'el historial sí va al respaldo')}}
];
