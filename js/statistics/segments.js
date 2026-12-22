/* BiciCleteam · mis tramos: tus tiempos en cualquier tramo que elijas, no solo en subidas (N5, 2026-12-22)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Un tramo es un trazo {id,n,p:[[lat,lng]…],len} sacado de una salida grabada. Se guarda en localStorage (va en el respaldo).
   Un intento cuenta si la salida pasa por la partida y la llegada en ese sentido, con un largo parecido y por el mismo camino.
   El tiempo es el transcurrido, con las detenciones, igual para todos los intentos. */
const SG_K='salidas-bici-tramos',SG_R=40,SG_MIN=200;
let sgList=[],sgC=new Map(),sgMap=null,sgCur=null,sgNew=null,sgJob=0;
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
    if(ok<P.length*.9)continue;const h=S.slice(s.i,e.i).filter(p=>hrValid(p.hr)),t=e.t-s.t;out.push({t,v:(e.d-s.d)/t*3.6,hr:h.length?Math.round(h.reduce((x,p)=>x+p.hr,0)/h.length):null});from=e.d-1}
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
async function sgSee(id){const s=sgList.find(x=>x.id===id);if(!s)return sgRender();sgCur=id;const job=++sgJob,B=$('#sgB');$('#sgT').textContent=s.n;B.innerHTML='<p class="note">Calculando…</p>';
  const A=await sgAll(s,()=>job===sgJob);if(!A||job!==sgJob)return;const b=sgBest(A),l=A[0],c=A.slice().reverse();
  B.innerHTML=`<div id="sgM" class="sgm"></div>${b?`<div class="hkp sgk"><div><small>Tu mejor tiempo</small><b>${mmssH(b.t)}</b></div><div><small>Último intento</small><b>${mmssH(l.t)}</b></div><div><small>Veces</small><b>${A.length}</b></div><div><small>Distancia</small><b>${nf(s.len/1000,2)} <i>km</i></b></div></div>
    ${A.length>1?`<div class="card pch"><div class="pchh"><h3>Evolución</h3><small>menos es mejor</small></div><div class="pfig" id="sgE"></div></div>`:''}
    <ul class="pkl">${A.map(x=>`<li><button data-sg="ride:${esc(x.rid)}"><span><b>${sgDate(x.date)}${x===b?' · mejor':''}</b><small>${esc(x.name||'Salida')} · ${nf(x.v,1)} km/h${x.hr?' · '+x.hr+' ppm':''}</small></span><em>${mmssH(x.t)}${x===b?'':`<small> +${mmssH(x.t-b.t)}</small>`}</em></button></li>`).join('')}</ul>`:'<p class="note">Ninguna de tus salidas pasa completa por este tramo.</p>'}
    <div class="row" style="margin-top:12px"><button data-sg="name">Cambiar nombre</button><button data-sg="del">Borrar tramo</button></div>`;
  sgLine(s.p,'sgM');if(A.length>1)perfLine($('#sgE'),c.map(x=>({l:x.date.slice(8)+'/'+x.date.slice(5,7),v:x.t/60,tip:sgDate(x.date)+': '+mmssH(x.t)})),'min',Math.max(1,Math.round(c.length/6)))}
/* crear: se elige la salida y se mueven la partida y la llegada */
function sgCreate(rid){const R=sgRides().sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||'')));if(!R.length)return toast('Necesitas al menos una salida grabada con GPS');
  const r=R.find(x=>x.id===rid)||R[0],S=rideS(r.act.pts,r.act.dist),D=S[S.length-1].d;sgCur=null;sgJob++;sgNew={r,S,D};$('#sgw').hidden=false;$('#sgw').scrollTop=0;$('#sgT').textContent='Crear un tramo';
  $('#sgB').innerHTML=`<label class="sgf">Salida<select id="sgR">${R.slice(0,200).map(x=>`<option value="${esc(x.id)}"${x===r?' selected':''}>${esc(sgDate(x.date||''))} · ${esc(x.name||'Salida')}</option>`).join('')}</select></label><div id="sgM" class="sgm"></div><p id="sgI" style="margin:8px 0"></p>
    <label class="sgf">Partida<input type="range" id="sgA" min="0" max="1000" value="250"></label><label class="sgf">Llegada<input type="range" id="sgZ" min="0" max="1000" value="500"></label>
    <label class="sgf">Nombre<input id="sgN" maxlength="60" placeholder="Ej.: Costanera hasta el puente"></label><div class="row" style="margin-top:12px"><button class="pri" data-sg="save">Guardar tramo</button><button data-sg="list">Cancelar</button></div>`;
  if(sgMap){try{sgMap.remove()}catch(_){}}sgMap=L.map('sgM',{zoomControl:false});sgMap.attributionControl.setPrefix(false);const ly=layers[baseName];tileLayer(ly._url,{...ly.options}).addTo(sgMap);const all=L.polyline(S.map(p=>[p.lat,p.lng]),{color:'#6b7684',weight:4,opacity:.8}).addTo(sgMap);sgMap.fitBounds(all.getBounds(),{padding:[20,20],animate:false});
  sgNew.l=L.polyline([],{color:'#ef7d1a',weight:6}).addTo(sgMap);sgNew.m=['#2f9e5b','#d7263d'].map(c=>L.circleMarker([S[0].lat,S[0].lng],{radius:8,color:'#fff',weight:2,fillColor:c,fillOpacity:1}).addTo(sgMap));
  $('#sgR').onchange=e=>sgCreate(e.target.value);$('#sgA').oninput=()=>sgPick('a');$('#sgZ').oninput=()=>sgPick('z');sgPick()}
function sgPick(w){const N=sgNew,A=$('#sgA'),Z=$('#sgZ');if(+Z.value<=+A.value){if(w==='a')Z.value=Math.min(1000,+A.value+1);else A.value=Math.max(0,+Z.value-1)}
  const da=+A.value/1000*N.D,dz=+Z.value/1000*N.D,G=N.S.filter(p=>p.d>=da&&p.d<=dz);N.g=G;if(G.length<2){N.len=0;$('#sgI').textContent='Tramo muy corto';return}
  N.len=G[G.length-1].d-G[0].d;N.l.setLatLngs(G.map(p=>[p.lat,p.lng]));N.m[0].setLatLng([G[0].lat,G[0].lng]);N.m[1].setLatLng([G[G.length-1].lat,G[G.length-1].lng]);
  $('#sgI').innerHTML=`Del km ${nf(G[0].d/1000,1)} al ${nf(G[G.length-1].d/1000,1)} · <b>${nf(N.len/1000,2)} km</b> · ${mmssH(G[G.length-1].t-G[0].t)} ese día`}
function sgStore(){const N=sgNew,G=N&&N.g;if(!G||N.len<SG_MIN)return toast('El tramo debe medir al menos 200 m');if(G.some(p=>p.sg!==G[0].sg))return toast('Ahí se cortó el GPS: elige una parte con el recorrido completo');
  /* puntos parejos por distancia, para que la comparación no dependa de dónde ibas lento */
  const n=Math.min(80,Math.max(8,Math.round(N.len/50))),p=[];let j=1;for(let k=0;k<n;k++){const d=G[0].d+N.len*k/(n-1);while(j<G.length-1&&G[j].d<d)j++;const a=G[j-1],b=G[j],f=Math.max(0,Math.min(1,(d-a.d)/((b.d-a.d)||1)));p.push([+(a.lat+(b.lat-a.lat)*f).toFixed(6),+(a.lng+(b.lng-a.lng)*f).toFixed(6)])}
  const s={id:'t'+Date.now().toString(36),n:$('#sgN').value.trim()||'Tramo de '+nf(N.len/1000,1)+' km',p,len:Math.round(N.len)};sgList.push(s);if(sgSave())sgSee(s.id);else sgList.pop()}
$('#sgwBack').onclick=()=>{if(sgCur||sgNew)sgRender();else{$('#sgw').hidden=true;sgJob++}};
$('#sgw').addEventListener('click',e=>{const b=e.target.closest('[data-sg]');if(!b)return;const [k,id]=b.dataset.sg.split(/:(.*)/),s=sgList.find(x=>x.id===sgCur);
  if(k==='new')sgCreate();else if(k==='see')sgSee(id);else if(k==='list')sgRender();else if(k==='save')sgStore();else if(k==='ride'){$('#sgw').hidden=true;viewRide(id)}
  else if(k==='name'&&s){const n=prompt('Nombre del tramo',s.n);if(n&&n.trim()){s.n=n.trim().slice(0,60);sgSave();sgSee(s.id)}}
  else if(k==='del'&&s&&confirm(`¿Borrar el tramo «${s.n}»? Tus salidas no cambian.`)){sgList=sgList.filter(x=>x!==s);sgSave();sgRender()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sgnew]');if(b){sgLoad();sgCreate(b.dataset.sgnew)}});
sgLoad();
