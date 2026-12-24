/* BiciCleteam · mis tramos: tus tiempos en cualquier tramo que elijas, no solo en subidas (N5, 2026-12-22)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Un tramo es un trazo {id,n,p:[[lat,lng]…],len,rid} sacado de una salida grabada (rid, puede faltar en los antiguos). Se guarda en localStorage (va en el respaldo).
   Un intento cuenta si la salida pasa por la partida y la llegada en ese sentido, con un largo parecido y por el mismo camino.
   El tiempo es el transcurrido, con las detenciones, igual para todos los intentos. */
const SG_K='salidas-bici-tramos',SG_R=40,SG_MIN=200;
let sgList=[],sgC=new Map(),sgMap=null,sgCur=null,sgNew=null,sgJob=0,sgAt=[];
function sgLoad(){try{sgList=(JSON.parse(localStorage.getItem(SG_K)||'[]')||[]).filter(s=>s&&s.id&&Array.isArray(s.p)&&s.p.length>1)}catch(e){sgList=[]}return sgList}
function sgSave(){try{localStorage.setItem(SG_K,JSON.stringify(sgList));return true}catch(e){toast('No se pudo guardar el tramo: falta espacio');return false}}
/* distancia de p al trazo A→B y en qué parte cae */
function sgLeg(p,A,B){const kx=111320*Math.cos(p[0]*Math.PI/180),ky=110540,ax=(A.lng-p[1])*kx,ay=(A.lat-p[0])*ky,dx=(B.lng-A.lng)*kx,dy=(B.lat-A.lat)*ky,q=dx*dx+dy*dy,f=q?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/q)):0;return {o:Math.hypot(ax+dx*f,ay+dy*f),f}}
/* pasadas por un punto: el lugar más cercano de cada vez que la salida entra a menos de SG_R m */
function sgPass(p,S){const out=[];let b=null;for(let i=1;i<S.length;i++){const A=S[i-1],B=S[i];if(A.sg!==B.sg){if(b){out.push(b);b=null}continue}const x=sgLeg(p,A,B);
    if(x.o<=SG_R){if(!b||x.o<b.o)b={o:x.o,i,d:A.d+(B.d-A.d)*x.f,t:A.t+(B.t-A.t)*x.f,sg:B.sg}}else if(b){out.push(b);b=null}}
  if(b)out.push(b);return out}
function sgFind(sg,S){const out=[],P=sg.p,a=sgPass(P[0],S),z=sgPass(P[P.length-1],S),tol=Math.max(60,sg.len*.08);let from=-1;
  for(const s of a){if(s.d<from)continue;const e=z.find(e=>e.sg===s.sg&&e.d>s.d&&Math.abs(e.d-s.d-sg.len)<=tol);if(!e||e.t<=s.t)continue;
    let ok=0,j=s.i;const w=sg.len*.05+60;P.forEach((p,k)=>{const d=s.d+(e.d-s.d)*k/(P.length-1);while(j<S.length-1&&S[j].d<d-w)j++;for(let i=j;i<S.length&&S[i-1].d<=d+w;i++)if(sgLeg(p,S[i-1],S[i]).o<=SG_R+5){ok++;break}});
    if(ok<P.length*.9)continue;const h=S.slice(s.i,e.i).filter(p=>hrValid(p.hr)),t=e.t-s.t;out.push({t,v:(e.d-s.d)/t*3.6,hr:h.length?Math.round(h.reduce((x,p)=>x+p.hr,0)/h.length):null,a:s.d,z:e.d});from=e.d-1}
  return out}
const sgRides=()=>load().filter(r=>r.done&&r.act&&r.act.pts&&r.act.pts.length>2&&(r.act.pts[1][3]||0)>0);
async function sgAll(sg,alive=()=>true){const out=[],P=sg.p,la=P.map(p=>p[0]),lo=P.map(p=>p[1]),m=.0006,z=P[P.length-1];let n=0;
  for(const r of sgRides()){const k=sg.id+'|'+r.id+'|'+r.act.pts.length;let L_=sgC.get(k);
    if(!L_){const near=q=>r.act.pts.some((p,i)=>i&&Math.abs(p[0]-q[0])<.02&&Math.abs(p[1]-q[1])<.02);L_=near(P[0])&&near(z)?sgFind(sg,rideS(r.act.pts,r.act.dist)):[];sgC.set(k,L_);if(++n%8===0){await new Promise(q=>setTimeout(q));if(!alive())return null}}
    L_.forEach(x=>out.push({...x,rid:r.id,name:r.name,date:r.date||'',time:r.time||''}))}
  return out.sort((x,y)=>(y.date+y.time).localeCompare(x.date+x.time))}
const sgBest=A=>A.reduce((b,x)=>!b||x.t<b.t?x:b,null),sgDate=d=>d.split('-').reverse().join('/');
const sgLine=(P,el)=>{if(sgMap){try{sgMap.remove()}catch(_){}}sgMap=L.map(el,{zoomControl:false,attributionControl:true});sgMap.attributionControl.setPrefix(false);const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(sgMap);
  L.polyline(P,{color:'#fff',weight:9,opacity:.7}).addTo(sgMap);const l=L.polyline(P,{color:'#ef7d1a',weight:5}).addTo(sgMap);[[P[0],'#2f9e5b'],[P[P.length-1],'#d7263d']].forEach(([p,c])=>L.circleMarker(p,{radius:7,color:'#fff',weight:2,fillColor:c,fillOpacity:1}).addTo(sgMap));sgMap.fitBounds(l.getBounds(),{padding:[24,24],animate:false})};
function sgOpen(){sgLoad();$('#sgw').hidden=false;$('#sgw').scrollTop=0;sgRender()}
async function sgRender(){sgCur=sgNew=null;const job=++sgJob,B=$('#sgB');$('#sgT').textContent='Mis tramos';
  B.innerHTML=`<p class="note">Elige una parte de cualquier salida y compara tus tiempos cada vez que pases por ahí.</p><button class="pri" data-sg="new" style="width:100%;margin-bottom:12px">Crear un tramo</button>${sgList.length?`<ul class="pkl">${sgList.map(s=>`<li><button data-sg="see:${esc(s.id)}"><span><b>${esc(s.n)}</b><small>${nf(s.len/1000,2)} km<i id="sgi-${esc(s.id)}" style="font-style:normal"> · calculando…</i></small></span><em id="sgt-${esc(s.id)}"></em></button></li>`).join('')}</ul>`:''}`;
  for(const s of sgList.slice()){const A=await sgAll(s,()=>job===sgJob);if(!A||job!==sgJob)return;const b=sgBest(A),i=document.getElementById('sgi-'+s.id),t=document.getElementById('sgt-'+s.id);if(i)i.textContent=A.length?` · ${A.length} ${A.length===1?'vez':'veces'} · última ${sgDate(A[0].date)}`:' · sin intentos';if(t&&b)t.textContent=mmssH(b.t)}}
const mmssH=s=>{s=Math.round(s);return s>=3600?Math.floor(s/3600)+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60):mmss(s)};
async function sgSee(id){const s=sgList.find(x=>x.id===id);if(!s)return sgRender();sgCur=id;sgNew=null;sgAt=[];const job=++sgJob,B=$('#sgB');$('#sgT').textContent=s.n;B.innerHTML='<p class="note">Calculando…</p>';
  const A=await sgAll(s,()=>job===sgJob);if(!A||job!==sgJob)return;sgAt=A;const b=sgBest(A),l=A[0],c=A.slice().reverse();
  B.innerHTML=`<div id="sgM" class="sgm"></div>${b?`<div class="hkp sgk"><div><small>Tu mejor tiempo</small><b>${mmssH(b.t)}</b></div><div><small>Último intento</small><b>${mmssH(l.t)}</b></div><div><small>Veces</small><b>${A.length}</b></div><div><small>Distancia</small><b>${nf(s.len/1000,2)} <i>km</i></b></div></div>
    ${A.length>1?`<div class="card pch"><div class="pchh"><h3>Evolución</h3><small>menos es mejor</small></div><div class="pfig" id="sgE"></div></div>`:''}
    <ul class="pkl">${A.map(x=>`<li><button data-sg="ride:${esc(x.rid)}"><span><b>${sgDate(x.date)}${x===b?' · mejor':''}</b><small>${esc(x.name||'Salida')} · ${nf(x.v,1)} km/h${x.hr?' · '+x.hr+' ppm':''}</small></span><em>${mmssH(x.t)}${x===b?'':`<small> +${mmssH(x.t-b.t)}</small>`}</em></button></li>`).join('')}</ul>`:'<p class="note">Ninguna de tus salidas pasa completa por este tramo.</p>'}
    <div class="row" style="margin-top:12px">${A.length?'<button data-sg="edit">Editar tramo</button>':'<button data-sg="name">Cambiar nombre</button>'}<button data-sg="del">Borrar tramo</button></div>`;
  sgLine(s.p,'sgM');if(A.length>1)perfLine($('#sgE'),c.map(x=>({l:x.date.slice(8)+'/'+x.date.slice(5,7),v:x.t/60,tip:sgDate(x.date)+': '+mmssH(x.t)})),'min',Math.max(1,Math.round(c.length/6)))}
/* crear o editar: la partida y la llegada se ponen tocando el mapa o arrastrando los puntos (siempre quedan sobre el recorrido), con botones
   de ajuste fino; los deslizadores quedan como alternativa (pedido del usuario, 2026-12-24). sgNew={r,S,D,a,z,act,ed}: a y z son metros
   desde el inicio de la salida; act es el punto que se mueve; ed, el tramo que se edita */
function sgCreate(rid,ed){const by=(a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||'')),old=sgNew;
  /* al editar, solo las salidas que pasan por el tramo: en ellas se sabe dónde están la partida y la llegada */
  const R=sgRides().filter(r=>!ed||sgAt.some(x=>x.rid===r.id)).sort(by);if(!R.length)return toast(ed?'Ninguna salida pasa por este tramo: no se puede mover':'Necesitas al menos una salida grabada con GPS');
  const r=R.find(x=>x.id===rid)||(ed&&R.find(x=>x.id===ed.rid))||R[0],S=rideS(r.act.pts,r.act.dist),D=S[S.length-1].d,at=ed&&sgAt.find(x=>x.rid===r.id),nm=old&&$('#sgN')?$('#sgN').value:ed?ed.n:'';
  sgJob++;sgNew={r,S,D,ed:ed||null,act:'a',a:at?at.a:D*.25,z:at?at.z:D*.5,mv:false};if(!ed)sgCur=null;$('#sgw').hidden=false;$('#sgw').scrollTop=0;$('#sgT').textContent=ed?'Editar tramo':'Crear un tramo';
  $('#sgB').innerHTML=`<label class="sgf">Salida<select id="sgR">${R.slice(0,200).map(x=>`<option value="${esc(x.id)}"${x===r?' selected':''}>${esc(sgDate(x.date||''))} · ${esc(x.name||'Salida')}</option>`).join('')}</select></label>
    <div class="sgab" role="group" aria-label="Punto que vas a mover"><button data-sgact="a"><i style="background:#1f7a45">P</i> Partida</button><button data-sgact="z"><i style="background:#c01f35">L</i> Llegada</button></div>
    <p class="note" id="sgH" style="margin:0"></p><div id="sgM" class="sgm"></div>
    <div class="sgnu" role="group" aria-label="Ajuste fino">${[-50,-10,10,50].map(m=>`<button data-sgnu="${m}" aria-label="${m<0?'Retroceder':'Avanzar'} ${Math.abs(m)} metros">${m<0?'−':'+'}${Math.abs(m)} m</button>`).join('')}</div><p id="sgI" style="margin:8px 0"></p>
    <label class="sgf">Nombre<input id="sgN" maxlength="60" placeholder="Ej.: Costanera hasta el puente"></label>
    <details class="sgsl"><summary>Mover con deslizadores</summary><label class="sgf">Partida<input type="range" id="sgA" min="0" max="1000" step="0.1"></label><label class="sgf">Llegada<input type="range" id="sgZ" min="0" max="1000" step="0.1"></label></details>
    <div class="row" style="margin-top:12px"><button class="pri" data-sg="save">${ed?'Guardar cambios':'Guardar tramo'}</button><button data-sg="${ed?'back':'list'}">Cancelar</button></div>`;$('#sgN').value=nm;
  if(sgMap){try{sgMap.remove()}catch(_){}}sgMap=L.map('sgM');sgMap.attributionControl.setPrefix(false);const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(sgMap);const all=L.polyline(S.map(p=>[p.lat,p.lng]),{color:'#6b7684',weight:5,opacity:.8,interactive:false}).addTo(sgMap);
  sgNew.l=L.polyline([],{color:'#ef7d1a',weight:6,interactive:false}).addTo(sgMap);
  const tap=ll=>{const k=sgNew.act;if(sgPut(k,ll)&&k==='a')sgAct('z')};
  sgNew.m={};[['a','P','#1f7a45','Partida'],['z','L','#c01f35','Llegada']].forEach(([k,t,c,n])=>{const m=sgNew.m[k]=L.marker([S[0].lat,S[0].lng],{draggable:true,autoPan:true,title:n,icon:L.divIcon({className:'sgmk',html:`<i style="background:${c}">${t}</i>`,iconSize:[44,44],iconAnchor:[22,22]})}).addTo(sgMap);
    m.on('dragstart',()=>sgAct(k));m.on('drag',()=>sgPut(k,m.getLatLng(),true));/* el área para arrastrar (44 px) es mayor que el círculo: tocar el círculo del otro punto lo elige; lo demás vale como tocar el mapa */
    m.on('click',e=>{const q=sgMap.mouseEventToLatLng(e.originalEvent);if(sgNew.act!==k&&sgMap.latLngToContainerPoint(q).distanceTo(sgMap.latLngToContainerPoint(m.getLatLng()))<=16)sgAct(k);else tap(q)})});
  sgMap.on('click',e=>tap(e.latlng));
  sgAct('a');sgDraw();sgMap.fitBounds(ed?sgNew.l.getBounds():all.getBounds(),{padding:[30,30],animate:false});
  $('#sgR').onchange=e=>sgCreate(e.target.value,sgNew.ed);$('#sgA').oninput=e=>sgSet('a',e.target.value/1000*sgNew.D);$('#sgZ').oninput=e=>sgSet('z',e.target.value/1000*sgNew.D)}
function sgAct(k,go){const N=sgNew;N.act=k;document.querySelectorAll('[data-sgact]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sgact===k));N.m[k].setZIndexOffset(1000);N.m[k==='a'?'z':'a'].setZIndexOffset(0);
  $('#sgH').textContent=`Toca el mapa donde ${k==='a'?'parte':'termina'} el tramo, o arrastra el punto ${k==='a'?'P':'L'}.`;if(go)sgMap.setView(N.m[k].getLatLng(),Math.max(16,sgMap.getZoom()),{animate:false})}
/* punto exacto a d metros del inicio, entre dos lecturas del GPS */
function sgAtD(S,d){let lo=1,hi=S.length-1;while(lo<hi){const m=(lo+hi)>>1;if(S[m].d<d)lo=m+1;else hi=m}const A=S[lo-1],B=S[lo],f=A.sg!==B.sg?1:Math.max(0,Math.min(1,(d-A.d)/((B.d-A.d)||1)));return {lat:A.lat+(B.lat-A.lat)*f,lng:A.lng+(B.lng-A.lng)*f,d:A.d+(B.d-A.d)*f,t:A.t+(B.t-A.t)*f,sg:B.sg}}
/* lugares del recorrido más cercanos a un punto del mapa: uno por cada vez que la salida pasa por ahí */
function sgNear(ll,S){const p=[ll.lat,ll.lng],X=[];let min=1/0;for(let i=1;i<S.length;i++){if(S[i].sg!==S[i-1].sg)continue;const x=sgLeg(p,S[i-1],S[i]);X.push({o:x.o,d:S[i-1].d+(S[i].d-S[i-1].d)*x.f,i});if(x.o<min)min=x.o}
  const out=[];let b=null,last=-9;for(const x of X){if(x.o>min+25)continue;if(b&&x.i-last<=1){if(x.o<b.o)out[out.length-1]=b=x}else out.push(b=x);last=x.i}return {o:min,L:out.map(x=>x.d)}}
/* pone la partida o la llegada en un punto del mapa. Si la calle se recorrió más de una vez: al arrastrar sigue por la misma pasada; al tocar,
   la llegada es la primera pasada después de la partida, y la partida, la última antes de la llegada */
function sgPut(k,ll,drag){const N=sgNew,q=sgNear(ll,N.S);if(!q.L.length)return false;
  if(!drag&&q.o>40){const A=sgMap.latLngToContainerPoint(ll),c=sgAtD(N.S,q.L[0]);if(A.distanceTo(sgMap.latLngToContainerPoint([c.lat,c.lng]))>44){toast('Toca sobre el recorrido (línea gris)');return false}}
  let d;if(drag)d=q.L.reduce((b,x)=>Math.abs(x-N[k])<Math.abs(b-N[k])?x:b);
  else if(k==='z')d=q.L.find(x=>x>N.a+20)??q.L[q.L.length-1];else d=q.L.filter(x=>x<N.z-20).pop()??q.L[0];
  sgSet(k,d);return true}
/* si un punto pasa al otro, el otro se corre para mantener la partida antes de la llegada */
function sgSet(k,d){const N=sgNew,G=Math.min(SG_MIN,N.D/2);N.mv=true;d=Math.max(0,Math.min(N.D,d));if(k==='a'){N.a=Math.min(d,N.D-G);if(N.z<=N.a)N.z=N.a+G}else{N.z=Math.max(d,G);if(N.a>=N.z)N.a=N.z-G}sgDraw()}
function sgDraw(){const N=sgNew,A=sgAtD(N.S,N.a),Z=sgAtD(N.S,N.z),G=N.g=[A,...N.S.filter(p=>p.d>N.a&&p.d<N.z),Z];N.len=Z.d-A.d;
  N.l.setLatLngs(G.map(p=>[p.lat,p.lng]));N.m.a.setLatLng([A.lat,A.lng]);N.m.z.setLatLng([Z.lat,Z.lng]);$('#sgA').value=N.a/N.D*1000;$('#sgZ').value=N.z/N.D*1000;
  $('#sgI').innerHTML=`Del km ${nf(A.d/1000,2)} al ${nf(Z.d/1000,2)} · <b>${nf(N.len/1000,2)} km</b> · ${mmssH(Z.t-A.t)} ese día${N.len<SG_MIN?' · <b>muy corto: mínimo 200 m</b>':''}`}
function sgStore(){const N=sgNew,G=N&&N.g,ed=N&&N.ed,name=$('#sgN').value.trim();if(!G)return;
  /* solo cambió el nombre: el trazado queda idéntico y los tiempos también */
  if(ed&&!N.mv){const o=ed.n;ed.n=name||ed.n;if(sgSave())sgSee(ed.id);else ed.n=o;return}
  if(N.len<SG_MIN-.5)return toast('El tramo debe medir al menos 200 m');if(G.some(p=>p.sg!==G[0].sg))return toast('Ahí se cortó el GPS: elige una parte con el recorrido completo');
  /* puntos parejos por distancia, para que la comparación no dependa de dónde ibas lento */
  const n=Math.min(80,Math.max(8,Math.round(N.len/50))),p=[];let j=1;for(let k=0;k<n;k++){const d=G[0].d+N.len*k/(n-1);while(j<G.length-1&&G[j].d<d)j++;const a=G[j-1],b=G[j],f=Math.max(0,Math.min(1,(d-a.d)/((b.d-a.d)||1)));p.push([+(a.lat+(b.lat-a.lat)*f).toFixed(6),+(a.lng+(b.lng-a.lng)*f).toFixed(6)])}
  const v={n:name||(ed?ed.n:'Tramo de '+nf(N.len/1000,1)+' km'),p,len:Math.round(N.len),rid:N.r.id};
  if(ed){const o={...ed};Object.assign(ed,v);if(!sgSave()){Object.assign(ed,o);return}[...sgC.keys()].forEach(k=>{if(k.startsWith(ed.id+'|'))sgC.delete(k)});toast('Tramo actualizado: tus tiempos se calcularon de nuevo');return sgSee(ed.id)}
  const s={id:'t'+Date.now().toString(36),...v};sgList.push(s);if(sgSave())sgSee(s.id);else sgList.pop()}
$('#sgwBack').onclick=()=>{if(sgNew&&sgNew.ed)sgSee(sgNew.ed.id);else if(sgCur||sgNew)sgRender();else{$('#sgw').hidden=true;sgJob++}};
$('#sgw').addEventListener('click',e=>{const m=e.target.closest('[data-sgact],[data-sgnu]');if(m&&sgNew){const N=sgNew;if(m.dataset.sgact)return sgAct(m.dataset.sgact,true);
    sgSet(N.act,N[N.act]+ +m.dataset.sgnu);const q=N.m[N.act].getLatLng();if(!sgMap.getBounds().contains(q))sgMap.panTo(q);return}
  const b=e.target.closest('[data-sg]');if(!b)return;const [k,id]=b.dataset.sg.split(/:(.*)/),s=sgList.find(x=>x.id===sgCur);
  if(k==='new')sgCreate();else if(k==='see')sgSee(id);else if(k==='list')sgRender();else if(k==='save')sgStore();else if(k==='back')sgSee(sgNew.ed.id);else if(k==='edit'&&s)sgCreate(null,s);else if(k==='ride'){$('#sgw').hidden=true;viewRide(id)}
  else if(k==='name'&&s){const n=prompt('Nombre del tramo',s.n);if(n&&n.trim()){s.n=n.trim().slice(0,60);sgSave();sgSee(s.id)}}
  else if(k==='del'&&s&&confirm(`¿Borrar el tramo «${s.n}»? Tus salidas no cambian.`)){sgList=sgList.filter(x=>x!==s);sgSave();sgRender()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sgnew]');if(b){sgLoad();sgCreate(b.dataset.sgnew)}});
sgLoad();
