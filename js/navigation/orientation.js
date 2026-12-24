/* BiciCleteam · orientación del mapa al navegar
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- orientación del mapa al navegar: norte arriba o dirección de avance (el mapa gira) ----
   Leaflet no gira el mapa: se agranda #map a la diagonal de la pantalla y se gira con CSS alrededor del centro. */
const ROTK='salidas-bici-orientacion';
let rot={on:false,ang:0};
const headUp=()=>{try{return localStorage.getItem(ROTK)==='avance'}catch(e){return false}};
function rotSetup(on){
  const el=$('#map'),col=$('.mapcol');
  if(on){const w=col.clientWidth,h=col.clientHeight,D=Math.ceil(Math.hypot(w,h));
    Object.assign(el.style,{left:((w-D)/2)+'px',top:((h-D)/2)+'px',width:D+'px',height:D+'px',right:'auto',bottom:'auto'});document.body.classList.add('rot')}
  else{['left','top','width','height','right','bottom','transform'].forEach(k=>el.style[k]='');el.style.removeProperty('--un');document.body.classList.remove('rot');rot.ang=0}
  rot.on=on;map.invalidateSize({pan:false});northUpd()}
/* gira el mapa para que la dirección de avance quede arriba (por el camino más corto, sin vueltas de 360°) */
function rotTo(hdg){
  if(!rot.on||hdg==null||isNaN(hdg))return;let t=-hdg;while(t-rot.ang>180)t-=360;while(t-rot.ang<-180)t+=360;
  if(Math.abs(t-rot.ang)<3)return;rot.ang=t;$('#map').style.transform=rotTf(t);$('#map').style.setProperty('--un',-t+'deg');/* los nombres del grupo quedan derechos */northUpd()}
const rotTf=t=>`rotate(${t}deg)`;
function northUpd(){const b=$('#nNorth');if(!b)return;b.querySelector('svg').style.transform=`rotate(${rot.on?rot.ang:0}deg)`;
  b.setAttribute('aria-label',rot.on?'Mapa en dirección de avance. Toca para poner el norte arriba':'Mapa con el norte arriba. Toca para girar según tu dirección');b.classList.toggle('on',rot.on)}
function placeNorth(){const b=$('#nNorth');if(!b||!nav)return;const col=$('.mapcol').getBoundingClientRect();
  let top=12;if(innerWidth<=900){const bt=['#navTop','#cPro'].map(s=>$(s)).filter(e=>e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0).map(e=>e.getBoundingClientRect().bottom);top=Math.max(12,(bt.length?Math.max(...bt):col.top)-col.top+10)}b.style.top=top+'px';$('#nOpt').style.top=top+'px';{const c=$('#nCcB');if(c)c.style.top=(top+66)+'px'}['#nGoHome','#nRm','#nCam','#nLay'].forEach((s,i)=>{const e=$(s);if(e)e.style.top=(top+62*(i+1))+'px'})}
$('#nNorth').onclick=()=>{if(!nav)return;const on=!rot.on;try{localStorage.setItem(ROTK,on?'avance':'norte')}catch(e){}rotSetup(on);if(on)rotTo(nav.hdg||0);
  toast(on?'El mapa gira según tu dirección de avance':'Norte arriba');if(nav.last&&nav.follow)setTimeout(()=>followTo(nav.last.p,true),60)};

function followTo(P,sim){
  const z=Math.max(map.getZoom(),15),off=freeOffset(),C=map.unproject(map.project(P,z).subtract(off),z);
  if(sim||map.getZoom()<15)return map.setView(C,z,{animate:false});
  const pt=map.latLngToContainerPoint(P),c=map.getSize().divideBy(2).add(off);
  if(pt.distanceTo(c)>40)map.panTo(C,{animate:true,duration:.5});
}$('#bSos').onclick=openSos;$('#sosClose').onclick=()=>$('#mSos').hidden=true;

