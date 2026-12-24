/* BiciCleteam · desacoplamiento cardíaco: cuánto más pulso cuesta el mismo rendimiento en la segunda mitad de una salida (módulo 3, 2026-12-24)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Eficiencia = rendimiento medio / pulso medio, ponderados por tiempo. Desacoplamiento = cuánto baja la eficiencia de la primera a la segunda
   mitad, en %. Positivo: el pulso subió para el mismo rendimiento. Con potenciómetro se usa la potencia; si no, la velocidad en plano.
   Solo cuentan tramos comparables: sin los primeros 10 min, sin pausas ni bajadas ni el minuto siguiente (el pulso aún sube), sin cortes del
   GPS y, con velocidad, solo casi plano. Si no alcanza, se dice por qué y no se muestra un número. No guarda datos. */
const DC_WARM=600,DC_MIN=2400,DC_HALF=480;
/* fórmula única (la usa también el modo brevet, brFatigue): x = [{o: rendimiento, h: pulso, w: segundos}] */
const dcMean=(X,k)=>{let s=0,n=0;X.forEach(x=>{s+=x[k]*x.w;n+=x.w});return n?s/n:null};
function dcDrift(X,Y){const a={o:dcMean(X,'o'),h:dcMean(X,'h')},b={o:dcMean(Y,'o'),h:dcMean(Y,'h')};if(!a.o||!a.h||b.o==null||!b.h)return null;const r=a.o/a.h;return {pct:(r-b.o/b.h)/r*100,a,b,r}}
/* S = serie de rideS. Devuelve {ok,by:'pw'|'v',pct,a,b,B,low,…} o {ok:false,why} */
function dcCalc(S){if(!S||S.length<30)return {why:'La salida no tiene recorrido suficiente.'};if(!S.some(p=>hrValid(p.hr)))return {why:'La salida no tiene pulso.'};
  let mov=0,slow=0,down=0,res=0;const M=[];
  for(let i=1;i<S.length;i++){const p=S[i],dt=p.t-S[i-1].t;if(dt<=0)continue;
    if(p.sg!==S[i-1].sg||dt>60||p.v==null||p.v<5){slow+=dt;if(slow>=30)res=mov;continue}
    slow=0;mov+=dt;const g=gradeAtS(S,i);if(g!=null&&g<-2.5){down+=dt;if(down>=30)res=mov}else down=0;
    if(hrValid(p.hr)&&mov>DC_WARM&&(res===0||mov-res>60))M.push({i,m:mov,w:dt,h:p.hr,g})}
  if(mov<DC_MIN)return {why:'Hacen falta al menos 40 minutos pedaleando.'};
  const mid=DC_WARM+(mov-DC_WARM)/2,sec=X=>X.reduce((t,x)=>t+x.w,0);
  const pick={pw:()=>M.filter(x=>{const w=S[x.i].pw;return typeof w==='number'&&w>=0&&w<=2500&&!(x.g<-2.5)}).map(x=>({...x,o:S[x.i].pw})),v:()=>M.filter(x=>x.g!=null&&Math.abs(x.g)<1.5&&S[x.i].v>8).map(x=>({...x,o:S[x.i].v}))};
  for(const by of ['pw','v']){const X=pick[by](),A=X.filter(x=>x.m<=mid),Z=X.filter(x=>x.m>mid),ta=sec(A),tz=sec(Z);if(ta<DC_HALF||tz<DC_HALF)continue;const D=dcDrift(A,Z);if(!D)continue;
    /* avisos que quitan confianza: con velocidad, el pulso no sube en proporción al ritmo y la pendiente pesa mucho */
    const low=[],dp=(D.b.o-D.a.o)/D.a.o*100,dh=(D.b.h-D.a.h)/D.a.h*100,gr=Q=>dcMean(Q.filter(x=>x.g!=null).map(x=>({o:x.g,w:x.w})),'o')||0;
    if(by==='v'&&Math.abs(gr(Z)-gr(A))>.5)low.push('una mitad fue más en subida que la otra');
    if(Math.abs(dp)>8&&Math.abs(dh)>8&&dp*dh>0)low.push('cambiaste de ritmo entre las dos mitades');
    if(ta<900||tz<900)low.push('hay pocos minutos comparables');
    const n=8,st=(mov-DC_WARM)/n,B=[...Array(n)].map((_,k)=>{const Q=X.filter(x=>x.m>DC_WARM+k*st&&x.m<=DC_WARM+(k+1)*st),m=DC_WARM+(k+.5)*st;return sec(Q)<90?{m,v:null}:{m,o:dcMean(Q,'o'),h:dcMean(Q,'h'),v:dcMean(Q,'o')/dcMean(Q,'h')/D.r*100}});
    return {ok:true,by,pct:D.pct,a:{...D.a,t:ta},b:{...D.b,t:tz},B,low}}
  return {why:S.some(p=>p.e!=null)||S.some(p=>p.pw>0)?'No hay suficientes minutos parejos en las dos mitades (muchas subidas, bajadas o detenciones).':'Sin altura ni potencia no se sabe qué tramos son planos.'}}
const dcC=new WeakMap();/* por la lista de puntos: si la salida cambia, se calcula de nuevo */
function dcRide(r,S){const A=r&&r.act,P=A&&A.pts;if(!P||!P.length)return {why:'La salida no tiene recorrido.'};let x=dcC.get(P);if(!x){try{x=dcCalc(S||rideS(P,A.dist))}catch(e){console.error('desacoplamiento',e);x={why:'No se pudo analizar esta salida.'}}dcC.set(P,x)}return x}
/* 5 % es la referencia habitual en entrenamiento de fondo; es una guía deportiva, no médica */
const dcLv=p=>p>10?'Alto':p>5?'Moderado':p<-5?'Pulso más bajo al final':'Estable';
const dcP=p=>{const s=nf(Math.abs(p),1);return (s==='0,0'?'':p<0?'−':'+')+s+' %'};
const dcO=(x,v)=>x.by==='pw'?Math.round(v)+' W':nf(v,1)+' km/h',dcBy=x=>x.by==='pw'?'potencia':'velocidad en plano';
const dcTxt=p=>p>10?'El pulso subió bastante para el mismo rendimiento. Suele pasar con el cansancio, el calor, poca agua o comida, o un comienzo fuerte.':p>5?'El pulso subió algo para el mismo rendimiento en la segunda mitad.':p<-5?'En la segunda mitad rendiste más con menos pulso. Puede ser viento a favor o un comienzo más exigente.':'Mantuviste el rendimiento sin que subiera el pulso: buena resistencia a este ritmo.';
/* botón de la ficha de la salida (sección Frecuencia cardíaca) */
function dcBtn(r,S){const x=dcRide(r,S);return x.ok?`<button class="rvadd" data-dc="${esc(r.id)}">Desacoplamiento cardíaco: ${dcP(x.pct)} · ${x.low.length?'poco fiable':dcLv(x.pct)}</button>`:`<p class="note">Desacoplamiento cardíaco: ${x.why}</p>`}
/* analiza de a una para no trabar la pantalla; ok() dice si aún interesa el resultado */
async function dcAll(L,ok,tick){const all=load(),out=[];for(let i=0;i<L.length;i++){const r=all.find(q=>q.id===L[i].id);if(!r)continue;const hit=r.act&&r.act.pts&&dcC.has(r.act.pts),x=dcRide(r);if(x.ok)out.push({...x,id:r.id,name:r.name,d:L[i].date});if(!hit){if(tick)tick(i+1);await new Promise(s=>setTimeout(s,0));if(!ok())return null}}return out}
const dcRow=x=>`<li><button data-dc="${esc(x.id)}"><span><b>${esc(x.name)}</b><small>${x.d.split('-').reverse().join('/')}${x.low.length?' · poco fiable':''}</small></span><em>${dcP(x.pct)}<small>${x.low.length?'':dcLv(x.pct)}</small></em></button></li>`;
/* tarjeta de Performance → Pulso y potencia: evolución en el período. Potencia y velocidad no se mezclan */
let dcJob=0,dcDetJob=0;
async function dcFill(acts){const box=$('#pDC');if(!box||!box.offsetParent)return;const job=++dcJob,L=acts.filter(a=>a.hrAvg&&a.mov>=DC_MIN),live=()=>job===dcJob&&document.contains(box);
  const X=await dcAll(L,live,i=>{box.innerHTML=`<p class="note">Analizando ${i} de ${L.length}…</p>`});if(!X||!live())return;
  if(!X.length){box.innerHTML='<p class="note" style="margin:0">Ninguna salida del período se puede analizar: hacen falta 40 minutos con pulso y tramos parejos.</p>';return}
  X.sort((a,b)=>a.d.localeCompare(b.d));box.innerHTML=['pw','v'].map(by=>{const G=X.filter(x=>x.by===by),F=G.filter(x=>!x.low.length);if(!G.length)return '';
    return `<h4 class="sub">${by==='pw'?'Con potencia':'Con velocidad en plano'}</h4>${F.length?`<p class="note" style="margin:0">Promedio: <b>${dcP(F.reduce((t,x)=>t+x.pct,0)/F.length)}</b> en ${F.length} ${F.length===1?'salida':'salidas'}. Más cerca de 0 es mejor.</p>`:''}${F.length>1?`<div class="pfig" id="dcG${by}"></div>`:''}<ul class="pkl">${G.slice().reverse().slice(0,8).map(dcRow).join('')}</ul>`}).join('')+(X.some(x=>x.low.length)?'<p class="note">Las marcadas «poco fiable» no entran en el promedio ni en el gráfico.</p>':'');
  ['pw','v'].forEach(by=>{const F=X.filter(x=>x.by===by&&!x.low.length);if(F.length>1)perfLine($('#dcG'+by),F.map(x=>({l:x.d.slice(8)+'/'+x.d.slice(5,7),v:x.pct,tip:`${x.name}: ${dcP(x.pct)}`})),'%',Math.max(1,Math.round(F.length/6)))})}
/* detalle de una salida: misma hoja que los récords (#pkw) */
function dcOpen(id){const r=load().find(q=>q.id===id);if(!r)return;const x=dcRide(r);if(!x.ok)return toast(x.why);rcCur=null;const job=++dcDetJob;
  $('#pkT').textContent='Desacoplamiento cardíaco';$('#pkS').textContent=`${r.name} · ${(r.date||'').split('-').reverse().join('/')}`;
  const row=(n,f)=>`<tr><td>${n}</td><td>${f(x.a)}</td><td>${f(x.b)}</td></tr>`;
  $('#pkB').innerHTML=`<div class="hkp"><div><small>Desacoplamiento</small><b>${dcP(x.pct)}</b></div><div><small>${x.low.length?'Confianza':'Resultado'}</small><b class="dcl">${x.low.length?'Poco fiable':dcLv(x.pct)}</b></div></div>
    ${x.low.length?`<p class="note hzwarn">Tómalo con cuidado: ${x.low.join(' y ')}.</p>`:`<p>${dcTxt(x.pct)}</p>`}
    <div class="scroll"><table class="tb"><thead><tr><th></th><th>1.ª mitad</th><th>2.ª mitad</th></tr></thead><tbody>${row('Pulso medio',q=>Math.round(q.h)+' ppm')}${row(x.by==='pw'?'Potencia media':'Velocidad en plano',q=>dcO(x,q.o))}${row('Tiempo comparado',q=>fmtDur(q.t))}</tbody></table></div>
    <div class="card pch"><div class="pchh"><h3>Rendimiento por latido</h3><small>100 % = promedio de la 1.ª mitad</small></div><div class="pfig" id="dcB"></div></div>
    <h4 class="sub">Frente a tus otras salidas</h4><div id="dcH"><p class="note">Buscando…</p></div>
    <button class="pri" data-tl="${esc(r.id)}" style="width:100%;margin:12px 0">Ver la salida</button>
    <details class="dcx"><summary>Cómo se calcula</summary><p class="note">Compara ${dcBy(x)} y pulso entre las dos mitades del tiempo pedaleado. No cuentan los primeros 10 minutos, las detenciones ni las bajadas (ni el minuto que les sigue), ni los cortes del GPS${x.by==='v'?', y solo se usan tramos casi planos (menos de 1,5 %)':''}. Hasta 5 % se considera estable en salidas de fondo.</p></details>
    <p class="note">${x.by==='v'?'Sin potenciómetro se usa la velocidad: el viento, el pavimento y andar en grupo cambian el resultado. ':''}Es una estimación deportiva, no una medición médica.</p>`;
  $('#pkw').hidden=false;$('#pkw').scrollTop=0;const hm=m=>Math.floor(m/3600)+':'+pad(Math.floor(m%3600/60));
  perfLine($('#dcB'),x.B.map(b=>({l:hm(b.m),v:b.v,tip:b.v==null?`${hm(b.m)}: sin tramos comparables`:`${hm(b.m)}: ${dcO(x,b.o)} a ${Math.round(b.h)} ppm`})),'%',2);
  const live=()=>job===dcDetJob&&!$('#pkw').hidden&&!!$('#dcH');setTimeout(async()=>{if(!live())return;const L=perfActs().acts.filter(a=>a.hrAvg&&a.mov>=DC_MIN&&a.id!==id).reverse().slice(0,20),X=await dcAll(L,live);if(!X||!live())return;
    const G=X.filter(q=>q.by===x.by),F=G.filter(q=>!q.low.length),m=F.length?F.reduce((t,q)=>t+q.pct,0)/F.length:null;
    $('#dcH').innerHTML=G.length?`${m!=null?`<p class="note" style="margin:0">Tu promedio en ${F.length===1?'la otra salida comparable':`las últimas ${F.length} comparables`}: <b>${dcP(m)}</b>.</p>`:''}<ul class="pkl">${G.slice(0,6).map(dcRow).join('')}</ul>`:`<p class="note" style="margin:0">Aún no hay otra salida comparable con ${dcBy(x)}.</p>`},0)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-dc]');if(b)dcOpen(b.dataset.dc)});
