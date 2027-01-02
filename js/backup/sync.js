/* BiciCleteam · sincronizar salidas y rutas entre equipos (teléfono ↔ web) por la carpeta privada de Google Drive
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md y docs/DRIVE.md
   · Un archivo por salida: salida~<id>~<huella>~<0|1>.json (1 = borrada). Los datos van en el nombre: para saber qué cambió basta la lista,
     y solo se bajan o suben las salidas distintas.
   · SY_BASE (IndexedDB) = huella de cada salida la última vez que ambos lados quedaron iguales. Con eso se sabe QUIÉN cambió:
       cambió solo aquí → sube · cambió solo allá → baja · cambió en ambos → gana la hecha sobre la planificada y, si no, la de aquí; la otra
       versión se guarda en 'conflict:<id>:<huella>' (igual que al unir el almacenamiento, no se pierde).
   · Borrar solo se propaga si lo confirmó una persona (gdDel): una salida que falta sin ese registro se vuelve a bajar, nunca se borra allá.
   · No se sincronizan fotos ni ajustes: van en el respaldo. */
const SY_BASE='sync:base',SY_PRE='salida~';
const syOn=()=>gdOn()&&gdGet('-sync')!=='0';
const syDels=()=>{try{const a=JSON.parse(gdGet('-borrar')||'[]');return Array.isArray(a)?a:[]}catch(e){return []}};
/* borrados que llegaron de otro equipo y se aplicaron aquí sin preguntar en las últimas 24 h: [[id, cuándo]] (para el freno) */
const SY_DIA=864e5,syRec=()=>{try{const a=JSON.parse(gdGet('-llegaron')||'[]');return Array.isArray(a)?a.filter(x=>Array.isArray(x)&&Math.abs(Date.now()-x[1])<SY_DIA):[]}catch(e){return []}};
/* registro de un borrado confirmado */
function gdDel(id){if(!gdOn())return;const a=syDels();if(!a.includes(id)){a.push(id);gdSet('-borrar',JSON.stringify(a))}}
/* huella del contenido. Las listas largas (recorrido) no se modifican por dentro: basta su referencia para no recalcular cada vez */
const syC=new WeakMap();
function syHash(r){const big=[];const sig=JSON.stringify(r,(k,v)=>{if(Array.isArray(v)&&v.length>60){big.push(v);return '#'+v.length}return v});
  const c=syC.get(r);if(c&&c.sig===sig&&c.big.length===big.length&&c.big.every((x,i)=>x===big[i]))return c.h;
  const t=JSON.stringify(r),h=strHash(t)+t.length.toString(36);syC.set(r,{sig,big,h});return h}
async function syRemote(){const m=new Map(),dup=[];(await gdList("name contains '"+SY_PRE+"'")).sort((a,b)=>a.modifiedTime<b.modifiedTime?1:-1).forEach(f=>{const p=f.name.replace(/\.json$/,'').split('~');
    if(p[0]!=='salida'||p.length!==4)return;const id=decodeURIComponent(p[1]);if(m.has(id))dup.push(f.id);else m.set(id,{f:f.id,h:p[2],del:p[3]==='1'})});return {m,dup}}
const syName=(id,h,del)=>`${SY_PRE}${encodeURIComponent(id).replace(/~/g,'%7E')}~${h}~${del?1:0}.json`;
/* qué hacer con cada salida (sin tocar nada): L = huellas de aquí, R = lo de Drive, B = última igualdad, D = borradas aquí */
function syPlan(L,R,B,D){const P={up:[],down:[],delHere:[],delThere:[],both:[],same:[],drop:[]};
  for(const id of new Set([...L.keys(),...R.keys(),...Object.keys(B)])){const l=L.get(id),r=R.get(id),b=B[id];
    if(l==null){if(!r||r.del){P.drop.push(id)}else if(D.has(id)&&(b==null||r.h===b))P.delThere.push(id);else P.down.push(id)}
    else if(!r)P.up.push(id);
    else if(r.del)(b===l?P.delHere:P.up).push(id);
    else if(r.h===l)P.same.push(id);
    else if(b===l)P.down.push(id);else if(b===r.h)P.up.push(id);else P.both.push(id)}
  return P}
/* de a 4 a la vez. Si una falla no se empiezan más y se espera a las que van en camino antes de avisar: si no, seguían subiendo con la
   sincronización ya terminada y la siguiente creaba el archivo otra vez (repetidos en Drive, 2026-12-24) */
async function syPool(list,fn){let i=0,err=null;const w=async()=>{while(!err&&i<list.length){const x=list[i++];try{await fn(x)}catch(e){err=err||e}}};await Promise.all([w(),w(),w(),w()]);if(err)throw err}
let syLast=null;/* resumen de la última sincronización: {up, down, del, conf} */
/* sincroniza; el token ya está listo (gdBackup). Lanza si falla la conexión: lo ya hecho queda anotado y se sigue la próxima vez */
async function syRun(manual){if(!syOn()||!useIDB||storeDeg)return null;
  /* salidas y borrados se leen en el mismo instante, antes de cualquier espera: si se borraba una entremedio, quedaba «igual en ambos
     lados», se olvidaba el borrado y la salida volvía a aparecer (2026-12-27) */
  const D=new Set(syDels()),L=new Map(),my=new Map();for(const r of load()){my.set(r.id,r);L.set(r.id,syHash(r))}
  const B={...(await IDB.get(SY_BASE)||{})},{m:R,dup}=await syRemote(),P=syPlan(L,R,B,D),S={up:0,down:0,del:0,conf:0};
  /* una ruta abierta para editar no se cambia por debajo */
  const free=id=>id!==editId;P.down=P.down.filter(free);P.delHere=P.delHere.filter(free);P.both=P.both.filter(free);
  /* freno: muchos borrados que llegan de otro equipo se confirman. Se suman los de las últimas 24 h: si llegaban en dos tandas, ninguna
     pasaba el límite y se borraban sin preguntar (2027-01-02). Las que volvieron no cuentan; al confirmar, la cuenta parte de cero */
  const rec=syRec().filter(([id])=>!L.has(id)),nd=P.delHere.length,nt=nd+rec.length;let okDel=false;
  if(nd&&nt>5&&nt>(L.size+rec.length)*.3){okDel=!!manual&&confirm(`En otro equipo se ${nd===1?'borró 1':'borraron '+nd} de tus ${L.size} salidas${rec.length?` (en las últimas 24 horas ya se ${rec.length===1?'había borrado 1':'habían borrado '+rec.length}`+')':''}.\n\n¿${nd===1?'Borrarla':'Borrarlas'} también aquí?`);
    if(!okDel){S.hold=nd;P.delHere=[]}}
  const total=P.up.length+P.down.length+P.both.length;let n=0;const tick=()=>{n++;if(total>8&&n%5===0)gdInfo(`Sincronizando ${n} de ${total}…`)};
  const get=async id=>{const o=await (await gdFetch(`https://www.googleapis.com/drive/v3/files/${R.get(id).f}?alt=media`)).json();if(!o||!o.r||o.r.id!==id)throw new Error('una salida de Drive está dañada');return o.r};
  const put=async id=>{const r=my.get(id),h=L.get(id);await gdPut(R.has(id)?R.get(id).f:null,syName(id,h,false),JSON.stringify({v:1,r}));B[id]=h;S.up++};
  try{
    const got=new Map(),conf=[];
    await syPool(P.down,async id=>{try{got.set(id,await get(id))}catch(e){if(!/dañada|JSON/.test(e.message)&&!(e instanceof SyntaxError))throw e;console.warn('sincronizar',id,e)}tick()});
    await syPool(P.both,async id=>{let r;try{r=await get(id)}catch(e){if(!/dañada/.test(e.message)&&!(e instanceof SyntaxError))throw e;P.up.push(id);return}const l=my.get(id);tick();
      if(JSON.stringify(r)===JSON.stringify(l)){B[id]=L.get(id);return}
      const gana=r.done&&!l.done;conf.push([id,gana?l:r]);if(gana)got.set(id,r);else P.up.push(id)});
    /* lo que llega se aplica de una vez y solo sobre lo que no cambió mientras se bajaba */
    if(conf.length)await IDB.setMany(conf.map(([id,r])=>['conflict:'+id+':'+strHash(JSON.stringify(r)),{id,at:Date.now(),from:'sync',ride:r}]));
    const cur=load(),out=[],seen=new Set(),del=new Set(P.delHere),done=[],gone=[];
    for(const r of cur){seen.add(r.id);const igual=syHash(r)===L.get(r.id)&&free(r.id);
      if(del.has(r.id)&&igual){gone.push(r.id);continue}
      if(got.has(r.id)&&igual){out.push(got.get(r.id));done.push(r.id);continue}out.push(r)}
    for(const [id,r] of got)if(!seen.has(id)&&!L.has(id)&&!syDels().some(x=>x===id&&!D.has(x))){out.push(r);done.push(id)}
    /* se anota antes de guardar: si algo se corta después, el freno queda más estricto, nunca más suelto */
    if(gone.length){const x=okDel?[]:[...rec,...gone.map(id=>[id,Date.now()])];gdSet('-llegaron',x.length?JSON.stringify(x):null)}
    if(done.length||gone.length){gd.quiet=true;let ok;try{ok=await storeNow(out)}finally{gd.quiet=false}if(!ok)throw new Error('no se pudo guardar en este equipo');
      done.forEach(id=>{B[id]=R.get(id).h;S.down++});gone.forEach(id=>{delete B[id];S.del++});
      gone.forEach(()=>gdSet('-borradas',String((+gdGet('-borradas')||0)+1)));
      try{[...done,...gone].forEach(id=>{if(CLC&&CLC[id])delete CLC[id]})}catch(e){}syPaint()}
    P.same.forEach(id=>B[id]=L.get(id));P.drop.forEach(id=>delete B[id]);
    await syPool(P.up,async id=>{await put(id);tick()});
    await syPool(P.delThere,async id=>{await gdPut(R.get(id).f,syName(id,'x',true),'{}');delete B[id];S.del++});
    for(const f of dup)await gdDelFile(f);
    /* borrados ya resueltos (o que volvieron): se olvidan, salvo los anotados mientras tanto */
    const resto=syDels().filter(id=>!D.has(id));gdSet('-borrar',resto.length?JSON.stringify(resto):null);
    S.conf=conf.length;gdSet('-sync-ultimo',new Date().toISOString());syLast=S;return S}
  finally{await IDB.set(SY_BASE,B).catch(e=>console.warn('sincronizar',e))}}
/* pantallas que muestran salidas */
function syPaint(){try{renderRides()}catch(e){}try{buildPace();renderPace();checkGoals()}catch(e){}try{if(curTab==='home')renderHome();if(curTab==='mine'&&document.body.dataset.seg==='prog')renderPerf()}catch(e){}}
function syMsg(S){if(!S)return '';const p=[];const k=(n,a,b)=>n+' '+(n===1?a:b);if(S.down)p.push(k(S.down,'recibida','recibidas'));if(S.up)p.push(k(S.up,'enviada','enviadas'));if(S.del)p.push(k(S.del,'borrada','borradas'));
  return (p.length?'Sincronizado: '+p.join(', '):'Todo sincronizado')+(S.conf?` · ${k(S.conf,'salida había cambiado','salidas habían cambiado')} en dos equipos (se guardó la otra versión aparte)`:'')+(S.hold?` · ${k(S.hold,'borrado','borrados')} en espera: toca «Sincronizar ahora»`:'')}
/* al volver a la app se revisa si hay algo nuevo (como mucho cada 5 min) */
let sySeen=0;
function syCheck(){if(!syOn()||!gdCan()||nav||Date.now()-sySeen<300000||navigator.onLine===false||(!CAP&&!gdOk()))return;sySeen=Date.now();gdBackup(false,true)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(syCheck,1500)});
setTimeout(syCheck,6000);
