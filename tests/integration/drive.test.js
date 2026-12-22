/* Respaldo en Google Drive desde la app Android (2026-12-22): permiso con el complemento nativo BiciDrive (simulado) y Drive simulado.
   Lo principal: nunca se pisa un respaldo que tiene salidas que este teléfono no tiene. No se prueba contra Google real. */
const E=(p,fn,a)=>p.evaluate(fn,a),wait=(p,ms)=>p.waitForTimeout(ms);
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'Location'};
const ride=(id,km=20)=>({id,name:'Salida '+id,date:'2026-12-10',time:'08:00',done:true,km,up:100});
const setup=(st={})=>async p=>{
  const D=p.__d=Object.assign({file:null,puts:0,status401:0,tokens:[]},st);p.on('dialog',d=>{(p.__dlg=p.__dlg||[]).push(d.message());p.__no?d.dismiss():d.accept()});
  await p.addInitScript(()=>{const noop=new Proxy({},{get:()=>async()=>({})});window.__drv={token:[],clear:[]};let n=0;
    const BiciDrive={async token(o){window.__drv.token.push(o.interactive);if(!window.__perm&&!o.interactive)return {need:true};if(window.__cfg){const e=new Error('[28444] Developer console is not set up correctly.');e.code='10';throw e}window.__perm=true;return {token:'tk'+(++n)}},async clear(o){window.__drv.clear.push(o.token)}};
    window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({BiciDrive,BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})}});
  await p.route(/www\.googleapis\.com/,async r=>{const q=r.request(),u=q.url(),m=q.method();if(m==='OPTIONS')return r.fulfill({status:204,headers:H});
    D.tokens.push(q.headers().authorization);if(D.status401>0){D.status401--;return r.fulfill({status:401,headers:H,body:'{}'})}
    if(/uploadType=resumable/.test(u)){D.meta=JSON.parse(q.postData());D.how=m;return r.fulfill({status:200,headers:{...H,Location:'https://www.googleapis.com/upload/sesion1'}})}
    if(/upload\/sesion1/.test(u)){D.puts++;D.file={id:'f1',modifiedTime:'2026-12-22T1'+(D.puts%10)+':00:00Z',appProperties:D.meta.appProperties,body:q.postData()};return r.fulfill({status:200,headers:H,body:'{}'})}
    if(/alt=media/.test(u))return r.fulfill({status:200,headers:H,body:D.file.body});
    const {body,...f}=D.file||{};return r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify({files:D.file?[f]:[]})})})};
const open=async p=>{await E(p,()=>__t.showTab('set'));await p.click('#rowBk summary');await wait(p,200)};
const ids=o=>JSON.parse(JSON.parse(o).data['salidas-bici-v1']).map(r=>r.id).sort();
/* respaldo íntegro hecho por «otro teléfono» con dos salidas */
const ajeno=async p=>{const b=await E(p,async rs=>{await __t.storeNow(rs);const s=JSON.stringify(await __t.buildBackup());await __t.storeNow([]);return s},[ride('v1'),ride('v2')]);
  p.__d.file={id:'f0',modifiedTime:'2026-12-01T10:00:00Z',appProperties:{n:'2',dev:'otro'},body:b}};
module.exports=[
 {name:'drive: conectar pide el permiso, sube el respaldo y lo muestra',setup:setup(),run:async(p,t)=>{
   await E(p,r=>__t.storeNow(r),[ride('a')]);await open(p);await p.click('#gdCon');await wait(p,1500);const D=p.__d;
   t.eq(D.puts,1,0,'una subida');t.eq(ids(D.file.body),['a'],0,'con la salida');t.eq([D.how,D.meta.parents,D.meta.appProperties.n],['POST',['appDataFolder'],'1'],0,'archivo nuevo en la carpeta privada');
   t.ok(/Último respaldo/.test(await p.textContent('#gdInfo')),'estado: '+await p.textContent('#gdInfo'));
   await p.click('#gdNow');await wait(p,1200);t.eq([D.how,D.puts],['PATCH',2],0,'la segunda vez actualiza el mismo archivo')}},
 {name:'drive: teléfono nuevo (vacío) no pisa el respaldo anterior: lo recupera y recién entonces sube',setup:setup(),run:async(p,t)=>{
   await ajeno(p);await open(p);await p.click('#gdCon');await wait(p,2000);
   t.eq(await E(p,()=>__t.load().map(r=>r.id).sort()),['v1','v2'],0,'salidas recuperadas');t.eq(ids(p.__d.file.body),['v1','v2'],0,'Drive sigue completo')}},
 {name:'drive: si no quieres recuperar, el respaldo de Drive queda intacto',setup:setup(),run:async(p,t)=>{
   await ajeno(p);p.__no=true;await open(p);await p.click('#gdCon');await wait(p,1500);t.eq(p.__d.puts,0,0,'sin subidas');
   await E(p,r=>__t.storeNow(r),[ride('n1')]);await E(p,()=>__t.gdBackup(false));t.eq(p.__d.puts,0,0,'el automático tampoco lo pisa');t.eq(ids(p.__d.file.body),['v1','v2'],0,'intacto');
   await p.click('#gdNow');await wait(p,800);t.eq(p.__d.puts,0,0,'el manual pregunta y respeta el «no»')}},
 {name:'drive: el automático no reemplaza por uno con menos salidas, salvo las que borraste',setup:setup(),run:async(p,t)=>{
   await E(p,r=>__t.storeNow(r),[ride('a'),ride('b')]);await open(p);await p.click('#gdCon');await wait(p,1500);
   await E(p,r=>__t.storeNow(r),[ride('a')]);await E(p,()=>__t.gdBackup(false));t.eq(p.__d.puts,1,0,'no sube con una salida perdida');
   await E(p,()=>{__t.bkDeleted();return __t.gdBackup(false)});t.eq([p.__d.puts,ids(p.__d.file.body)],[2,['a']],0,'con el borrado confirmado sí')}},
 {name:'drive: token vencido se renueva solo; sin cambios no vuelve a subir; el automático nunca abre ventanas',setup:setup(),run:async(p,t)=>{
   await E(p,r=>__t.storeNow(r),[ride('a')]);await open(p);await p.click('#gdCon');await wait(p,1500);
   await E(p,r=>__t.storeNow(r),[ride('a'),ride('c')]);p.__d.status401=1;await E(p,()=>__t.gdBackup(false));t.eq(p.__d.puts,2,0,'subió tras renovar');t.eq(await E(p,()=>window.__drv.clear),['tk1'],0,'olvidó el vencido');
   await E(p,()=>__t.gdBackup(false));t.eq(p.__d.puts,2,0,'sin cambios no sube');
   await E(p,async()=>{window.__perm=false;__t.gd.token=null;window.__drv.token=[];await __t.gdBackup(false)});t.eq(await E(p,()=>window.__drv.token),[false],0,'sin interacción')}},
 {name:'drive: si falta registrar la app en Google lo dice claro y no queda «conectado»',setup:setup(),run:async(p,t)=>{
   await E(p,()=>{window.__cfg=true});await open(p);await p.click('#gdCon');await wait(p,600);
   t.ok(/falta registrar la app en Google/.test(await p.textContent('body')),'mensaje claro');t.ok(await p.isVisible('#gdCon')&&!await E(p,()=>__t.gdOn()),'sigue sin conectar')}},
];
