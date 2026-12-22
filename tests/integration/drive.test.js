/* Respaldo en Google Drive desde la app Android e historial de copias (G2, 2026-12-22), con Google simulado (tests/lib/drive-sim.js).
   Lo principal: nunca se pierde una copia que tiene salidas que este equipo no tiene. No se prueba contra Google real. */
const sim=require('../lib/drive-sim.js');
const E=(p,fn,a)=>p.evaluate(fn,a),wait=(p,ms)=>p.waitForTimeout(ms);
const ride=(id,km=20)=>({id,name:'Salida '+id,date:'2026-12-10',time:'08:00',done:true,km,up:100});
const setup=async p=>{p.__d=sim.cloud();sim.dialogs(p);await sim.android(p);await sim.route(p,p.__d)};
const open=async p=>{await E(p,()=>__t.showTab('set'));await p.click('#rowBk summary');await wait(p,200)};
const con=async p=>{await open(p);await p.click('#gdCon');await wait(p,1500)};
const put=(p,L)=>E(p,r=>__t.storeNow(r),L.map(x=>ride(x)));
const cps=p=>p.__d.files.filter(f=>/^(respaldo~|bicicleteam-respaldo)/.test(f.name));
const ids=f=>JSON.parse(JSON.parse(f.body).data['salidas-bici-v1']).map(r=>r.id).sort();
/* copia hecha por «otro teléfono» con dos salidas, en el formato antiguo */
const ajeno=async p=>{const b=await E(p,async rs=>{await __t.storeNow(rs);const s=JSON.stringify(await __t.buildBackup());await __t.storeNow([]);return s},[ride('v1'),ride('v2')]);
  return sim.add(p.__d,'bicicleteam-respaldo.json',b,{appProperties:{n:'2',dev:'otro'}})};
module.exports=[
 {name:'drive: conectar pide el permiso, sube la copia de hoy y la actualiza el mismo día',setup,run:async(p,t)=>{
   await put(p,['a']);await con(p);t.eq(cps(p).map(ids),[['a']],0,'una copia');t.ok(/Último respaldo/.test(await p.textContent('#gdInfo')),'estado: '+await p.textContent('#gdInfo'));
   await put(p,['a','b']);await E(p,()=>__t.gdBackup(false));t.eq(cps(p).map(ids),[['a','b']],0,'el mismo día se actualiza la misma')}},
 {name:'drive: historial · guarda 5 días y además la copia con más salidas; no toca las de otro equipo',setup,run:async(p,t)=>{
   await put(p,['a']);await con(p);const dev=await E(p,()=>__t.gdDev()),D=p.__d;D.files=[];
   sim.add(D,'respaldo~otro~tel~2026-11-01~9.json','{}');sim.add(D,`respaldo~${dev}~tel~2026-12-01~30.json`,'{}');for(let i=2;i<=7;i++)sim.add(D,`respaldo~${dev}~tel~2026-12-0${i}~${i}.json`,'{}');
   await put(p,['a','b']);await E(p,()=>__t.gdBackup(false));const L=cps(p).map(f=>f.name.split('~'));
   t.eq(L.filter(x=>x[1]==='otro').length,1,0,'la de otro equipo sigue');const m=L.filter(x=>x[1]===dev).map(x=>x[3]).sort();
   t.eq(m.length,6,0,'5 últimas + la más completa');t.ok(m.includes('2026-12-01'),'sigue la de 30 salidas');t.ok(!m.includes('2026-12-02')&&!m.includes('2026-12-03'),'se fueron las antiguas: '+m)}},
 {name:'drive: elegir una copia de la lista recupera lo borrado',setup,run:async(p,t)=>{
   await E(p,()=>__t.gdSet('-sync','0'));await put(p,['a','b']);await con(p);p.__d.files[0].name=p.__d.files[0].name.replace(/~\d{4}-\d\d-\d\d~/,'~2026-12-20~');
   await put(p,['a']);await E(p,()=>{__t.bkDeleted();return __t.gdBackup(false)});t.eq(cps(p).length,2,0,'copia nueva y la anterior');
   await p.click('#gdGet');await wait(p,500);t.eq(await p.locator('#gdHist .gdc').count(),2,0,'dos para elegir');t.ok(/2 salidas · este equipo/.test(await p.textContent('#gdHist')),await p.textContent('#gdHist'));
   await E(p,()=>__t.gdBackup(false));t.eq(await p.locator('#gdHist .gdc').count(),2,0,'la lista sigue tras una sincronización automática');
   await p.click('#gdHist .gdc:nth-of-type(2)');await wait(p,900);t.eq(await E(p,()=>__t.load().map(r=>r.id).sort()),['a','b'],0,'volvió la borrada')}},
 {name:'drive: teléfono nuevo recupera la copia anterior (formato antiguo) y la deja intacta',setup,run:async(p,t)=>{
   const f=await ajeno(p);await con(p);await wait(p,600);t.eq(await E(p,()=>__t.load().map(r=>r.id).sort()),['v1','v2'],0,'recuperadas');
   t.ok(p.__d.files.some(x=>x.id===f.id&&x.name==='bicicleteam-respaldo.json'),'la antigua sigue');t.eq(cps(p).length,2,0,'más la propia')}},
 {name:'drive: si no quieres recuperar, la copia anterior queda intacta',setup,run:async(p,t)=>{
   const f=await ajeno(p);p.__no=true;await con(p);await put(p,['n1']);await E(p,()=>__t.gdBackup(false));t.eq(ids(p.__d.files.find(x=>x.id===f.id)),['v1','v2'])}},
 {name:'drive: con menos salidas que la copia de hoy (sin borrados) crea otra y no pisa la buena',setup,run:async(p,t)=>{
   await E(p,()=>__t.gdSet('-sync','0'));await put(p,['a','b']);await con(p);await put(p,['a']);await E(p,()=>__t.gdBackup(false));t.eq(cps(p).map(ids).sort((a,b)=>b.length-a.length),[['a','b'],['a']],0,'quedan las dos');
   }},
 {name:'drive: token vencido y límite de Google se superan solos; sin cambios no sube; el automático nunca abre ventanas',setup,run:async(p,t)=>{
   await put(p,['a']);await con(p);await put(p,['a','c']);p.__d.status401=1;await E(p,()=>__t.gdBackup(false));t.eq(ids(cps(p)[0]),['a','c'],0,'subió tras renovar');t.eq(await E(p,()=>window.__drv.clear),['tk1'],0,'olvidó el vencido');
   const n=p.__d.puts;await E(p,()=>__t.gdBackup(false));t.eq(p.__d.puts,n,0,'sin cambios no sube');
   await put(p,['a','c','d']);p.__d.status429=1;await E(p,()=>__t.gdBackup(false));t.eq(ids(cps(p)[0]),['a','c','d'],0,'reintenta tras el límite');
   await E(p,async()=>{window.__perm=false;__t.gd.token=null;window.__drv.token=[];await __t.gdBackup(false)});t.eq(await E(p,()=>window.__drv.token),[false],0,'sin interacción')}},
 {name:'drive: si falta registrar la app en Google lo dice claro y no queda «conectado»',setup,run:async(p,t)=>{
   await E(p,()=>{window.__cfg=true});await con(p);t.ok(/falta registrar la app en Google/.test(await p.textContent('body')),'mensaje claro');t.ok(await p.isVisible('#gdCon')&&!await E(p,()=>__t.gdOn()),'sigue sin conectar')}},
];
