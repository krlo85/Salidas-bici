/* BiciCleteam · ruta circular automática: pides km y subida y propone hasta 3 circuitos (N2, 2026-12-22)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Por cada rumbo arma un círculo que pasa por la partida, con 3 pasos intermedios, y lo calcula con BRouter (brouterTry).
   Los mejores se corrigen: se agranda o achica el círculo y, si un paso cayó en una calle sin salida, se mueve a la entrada. */
const LP_DIR=['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'];
let lpJob=0,lpRes=[],lpFrom=null;
const lpOff=(o,m,br)=>[o[0]+m*Math.cos(br*Math.PI/180)/110540,o[1]+m*Math.sin(br*Math.PI/180)/(111320*Math.cos(o[0]*Math.PI/180))];
/* 3 pasos sobre el círculo de largo km/1,3 (los caminos dan más vueltas que el círculo) */
function lpVias(o,km,br,k=1){const R=km*1000/1.3/(2*Math.PI)*k,c=lpOff(o,R,br);return [-90,0,90].map(a=>lpOff(c,R,br+a))}
const lpT=f=>f.geometry.coordinates.map(c=>[c[1],c[0],c[2]??null]);
/* parte del recorrido que se repite (0 a 1): puntos cada 60 m que caen donde ya se pasó antes */
function lpRepeat(T){const K=111320*Math.cos(T[0][0]*Math.PI/180),key=(p,x=0,y=0)=>(Math.round(p[0]*110540/50)+x)+','+(Math.round(p[1]*K/50)+y),P=[];for(let i=1,r=0;i<T.length;i++){const l=hav(T[i-1],T[i]);for(;r<l;r+=60){const f=r/l;P.push([T[i-1][0]+(T[i][0]-T[i-1][0])*f,T[i-1][1]+(T[i][1]-T[i-1][1])*f])}r-=l}
  const seen=new Map();let n=0;P.forEach((p,i)=>{let hit=false;for(let x=-1;x<2&&!hit;x++)for(let y=-1;y<2;y++){const j=seen.get(key(p,x,y));if(j!=null&&i-j>5){hit=true;break}}if(hit)n++;const k=key(p);if(!seen.has(k))seen.set(k,i)});return P.length?n/P.length:0}
/* un paso en una calle sin salida: el camino vuelve por donde entró; devuelve el punto donde empieza esa ida y vuelta */
function lpSpur(T,v){let k=0,b=1e9;T.forEach((p,i)=>{const d=hav(p,v);if(d<b){b=d;k=i}});let i=k,j=k,len=0;while(i>0&&j<T.length-1){let a=i-1,c=j+1;while(c<T.length-1&&hav(T[c],T[a])>25&&hav(T[c+1],T[a])<hav(T[c],T[a]))c++;if(hav(T[a],T[c])>25)break;len+=hav(T[i],T[a]);i=a;j=c}
  return len>120?[T[i][0],T[i][1]]:null}
/* ¿se puede hacer con esa bici? Mira las etiquetas de OpenStreetMap de cada parte. no: metros donde no se puede o no se debe pasar en bici;
   mal: metros poco aptos (veredas; tierra o sendero para una bici de ruta); asf: parte pavimentada. Sin etiquetas (o.k=false) no se puede asegurar */
const LP_MAX={ruta:.03,gravel:.12,mtb:.15},LP_DIRT={ruta:0,gravel:15,mtb:45};/* cuánto se prefiere la tierra */
function lpWay(tags,sp){const t={};String(tags||'').split(' ').forEach(p=>{const i=p.indexOf('=');if(i>0)t[p.slice(0,i)]=p.slice(i+1)});const h=t.highway||'',b=t.bicycle||'',okB=/^(yes|designated|permissive|official)$/.test(b),[s]=classify(tags),pav=s==='asf'||s==='ado',ms=parseInt(t['mtb:scale'])||0,sm=t.smoothness||'';
  if(h==='steps'||h==='motorway'||h==='construction'||/^(no|private|dismount)$/.test(b)||(/^(no|private)$/.test(t.access||'')&&!okB))return 'no';
  if(sm==='impassable'||(sp!=='mtb'&&/^(very_)?horrible$/.test(sm))||/demanding|alpine|difficult/.test(t.sac_scale||'')||ms>=(sp==='mtb'?3:sp==='gravel'?2:1))return 'no';
  if(/^(footway|pedestrian)$/.test(h)&&!okB)return 'mal';
  if(sp==='ruta')return (h==='path'||h==='track'||h==='bridleway')&&!(t.surface&&pav)||!(pav||s==='sd'&&/^(cycleway|service|residential|unclassified)$/.test(h))||/^(very_)?bad$/.test(sm)?'mal':'ok';
  if(sp==='gravel')return h==='path'&&!okB&&!/^(rip|asf|ado)$/.test(s)||/^very_bad$/.test(sm)||t.tracktype==='grade5'?'mal':'ok';
  return 'ok'}
function lpFit(f,sp){const m=(f.properties&&f.properties.messages)||[],h=m[0]||[],iD=h.indexOf('Distance'),iW=h.indexOf('WayTags'),o={no:0,mal:0,T:0,asf:0,k:false};if(iD<0||iW<0||m.length<2)return o;
  m.slice(1).forEach(r=>{const d=+r[iD]||0,w=lpWay(r[iW],sp);o.T+=d;if(w!=='ok')o[w]+=d;if(/^(asf|ado)$/.test(classify(r[iW])[0]))o.asf+=d});o.k=o.T>0;return o}
/* apto: hasta 150 m en total de paso no permitido (cruces, un puente) y poco terreno que no es para esa bici */
const lpApt=(x,sp)=>!x.fit.k||(x.fit.no<=150&&x.fit.mal/x.fit.T<=LP_MAX[sp]);
/* menos es mejor: diferencia de km, de subida y lo que se repite */
const lpScore=(x,km,up)=>Math.abs(x.km-km)/km*100+(up==null?0:Math.abs(x.up-up)/Math.max(300,up)*45)+x.rep*110+(x.fit&&x.fit.k?(x.fit.no*4+x.fit.mal)/x.fit.T*150+x.fit.asf/x.fit.T*LP_DIRT[sport]:0);
async function lpTry(o,V,p){const ll=[o,...V,o].map(q=>q[1].toFixed(6)+','+q[0].toFixed(6)).join('|'),r=await brouterTry(ll,p);if(!r)return null;const T=lpT(r.f);return T.length<10?null:{...r,T,V,rep:lpRepeat(T),fit:lpFit(r.f,sport)}}
/* de a 3 consultas a la vez, para no recargar el servicio gratuito */
async function lpPool(L_,fn){const out=[];let i=0;await Promise.all([0,1,2].map(async()=>{while(i<L_.length){const k=i++;out[k]=await fn(L_[k])}}));return out.filter(Boolean)}
async function lpFind(o,km,up,dir,alive=()=>true,onP=()=>{}){
  const p=okProf[sport+(lowTr&&sport==='ruta'?'-low':'')]||rmProfiles('best')[0],B=dir===''?[0,45,90,135,180,225,270,315]:[-40,-20,0,20,40].map(a=>+dir+a);let n=0;const tick=()=>onP(++n);
  let R=await lpPool(B,async br=>{if(!alive())return null;let x=await lpTry(o,lpVias(o,km,br),p);tick();
    /* en la ciudad el perfil MTB usa muchas veredas: si no es apto, se prueba con el de gravel */if(x&&sport==='mtb'&&!lpApt(x,sport)&&alive()){const y=await lpTry(o,lpVias(o,km,br),'gravel');tick();if(y&&(lpApt(y,sport)||y.fit.no+y.fit.mal<x.fit.no+x.fit.mal))x=y}return x&&{...x,br,k:1}});if(!alive())return null;
  /* corrige los 4 con menos repetición: tamaño y calles sin salida */
  R.sort((a,b)=>lpScore({...a,km},km,up)-lpScore({...b,km},km,up));
  R.sort((a,b)=>(lpApt(b,sport)?1:0)-(lpApt(a,sport)?1:0));/* primero los aptos (el orden por puntaje se mantiene) */
  const F=await lpPool(R.slice(0,4),async x=>{let best=x;for(let t=0;t<2;t++){if(!alive())return null;const k=Math.max(.35,Math.min(2.2,best.k*km/best.km)),V=(Math.abs(best.km-km)/km>.08?lpVias(o,km,best.br,k):best.V).map(v=>v);let ch=V!==best.V&&Math.abs(best.km-km)/km>.08;
      if(!ch)V.forEach((v,i)=>{const s=lpSpur(best.T,v);if(s){V[i]=s;ch=true}});if(!ch)break;const y=await lpTry(o,V,x.p);tick();if(!y)break;const z={...y,br:x.br,k:Math.abs(best.km-km)/km>.08?k:best.k};if((lpApt(z,sport)||!lpApt(best,sport))&&lpScore(z,km,up)<lpScore(best,km,up))best=z;else break}return best});
  return alive()?F.filter(x=>lpApt(x,sport)).sort((a,b)=>lpScore(a,km,up)-lpScore(b,km,up)).slice(0,3):null}
function lpStart(){const w=wps[0],h=homeGet();return w?{p:[w.lat,w.lng],n:w.name||'el inicio que marcaste'}:h?{p:[h.lat,h.lng],n:'tu casa'}:null}
function lpOpen(){if(nav)return toast('Termina la navegación para crear otra ruta');lpFrom=lpStart();$('#mLoop').hidden=false;$('#lpL').innerHTML='';$('#lpBk').innerHTML=Object.entries(SPORTS).map(([k,s])=>`<button data-bk="${k}" aria-pressed="${k===sport}">${s.n}</button>`).join('');$('#lpS').textContent=lpFrom?'Parte y termina en '+lpFrom.n+'.':'Parte desde tu ubicación actual.'}
const lpGps=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok([p.coords.latitude,p.coords.longitude]),no,{enableHighAccuracy:true,timeout:15000,maximumAge:60000}):no());
async function lpGo(){const km=+$('#lpKm').value,uv=$('#lpUp').value.trim(),up=uv===''?null:+uv;if(!(km>=5&&km<=200))return toast('Elige entre 5 y 200 km');if(up!=null&&!(up>=0&&up<=6000))return toast('Revisa los metros de subida');
  const job=++lpJob,B=$('#lpGo'),al=()=>job===lpJob;B.disabled=true;$('#lpL').innerHTML='';try{
    if(!lpFrom){$('#lpS').textContent='Buscando tu ubicación…';try{lpFrom={p:await lpGps(),n:'tu ubicación'}}catch(e){if(al())$('#lpS').textContent='No pude obtener tu ubicación. Marca un inicio en el mapa e inténtalo de nuevo.';return}}
    if(!al())return;$('#lpS').textContent='Buscando circuitos… puede tardar medio minuto';const R=await lpFind(lpFrom.p,km,up,$('#lpDir').value,al,n=>{if(al())$('#lpS').textContent=`Buscando circuitos… ${n} probados`});if(!R||!al())return;lpRes=R;
    if(!R.length){$('#lpS').textContent=navigator.onLine===false?'Sin conexión: el circuito necesita internet.':`No encontré un circuito apto para tu bici (${SPORTS[sport].n}) desde ahí. Prueba con otros km u otra dirección.`;return}
    const far=Math.abs(R[0].km-km)/km>.15||(up!=null&&Math.abs(R[0].up-up)>Math.max(150,up*.35));$('#lpS').textContent=far?'No hay un circuito exacto desde ahí; estos son los más parecidos:':'Toca uno para verlo en el mapa:';
    $('#lpL').innerHTML=R.map((x,i)=>`<button class="rmo lpo" data-lp="${i}">${trackSvg(x.T,56,56,null,'')}<span><b>Hacia el ${LP_DIR[Math.round((x.br+360)%360/45)%8]}</b><small>${x.fit.k?Math.round(x.fit.asf/x.fit.T*100)+' % pavimentado · ':'sin datos del tipo de camino · '}${x.fit.mal+x.fit.no>=300?nf((x.fit.mal+x.fit.no)/1000,1)+' km '+(sport==='ruta'?'de vereda o tierra':'de vereda o sendero difícil')+' · ':''}${x.rep>=.08?'repite '+Math.round(x.rep*100)+' % del camino':'casi sin repetir camino'}</small></span><em><b>${nf(x.km,1)} km</b> ↑${Math.round(x.up)} m</em></button>`).join('')
  }finally{if(al())B.disabled=false}}
function lpUse(i){const x=lpRes[i];if(!x)return;const o={lat:lpFrom.p[0],lng:lpFrom.p[1],name:wps[0]&&wps[0].lat===lpFrom.p[0]?wps[0].name:lpFrom.n==='tu casa'?'Mi casa':'Inicio'};$('#mLoop').hidden=true;origRoute=null;routeMode='best';rmApply=x;
  setWps([o,...x.V.map((v,k)=>({lat:v[0],lng:v[1],name:'Paso '+(k+1)})),{...o}]);rmCurUpd();try{map.fitBounds(L.latLngBounds(x.T.map(p=>[p[0],p[1]])),{padding:[30,30]})}catch(e){}toast(`Circuito de ${nf(x.km,1)} km · ↑${Math.round(x.up)} m. Puedes mover los pasos en el mapa`)}
$('#lpBk').addEventListener('click',e=>{const b=e.target.closest('[data-bk]');if(!b||b.dataset.bk===sport)return;const s=$(`#sports [data-s="${b.dataset.bk}"]`);if(s)s.click();lpJob++;$('#lpGo').disabled=false;lpOpen()});
$('#bLoopA').onclick=lpOpen;$('#lpGo').onclick=lpGo;$('#lpClose').onclick=()=>{$('#mLoop').hidden=true;lpJob++;$('#lpGo').disabled=false};
$('#lpL').addEventListener('click',e=>{const b=e.target.closest('[data-lp]');if(b)lpUse(+b.dataset.lp)});
