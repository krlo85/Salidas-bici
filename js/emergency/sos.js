/* BiciCleteam · emergencia (SOS)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- emergencia ---------- */
const SOSK='salidas-bici-sos';
try{const c=JSON.parse(localStorage.getItem(SOSK)||'{}');$('#sosName').value=c.name||'';$('#sosTel').value=c.tel||''}catch(e){}
['#sosName','#sosTel'].forEach(s=>$(s).addEventListener('change',()=>{try{localStorage.setItem(SOSK,JSON.stringify({name:$('#sosName').value.trim(),tel:$('#sosTel').value.trim()}))}catch(e){}}));
function telDigits(){let d=$('#sosTel').value.replace(/\D/g,'');if(d.length===9&&d[0]==='9')d='56'+d;return d}
function showSos(P){
  const d=telDigits(),nm=$('#sosName').value.trim()||'tu contacto',t=new Date(),hm=pad(t.getHours())+':'+pad(t.getMinutes());
  const msg=P?`🆘 Necesito ayuda, estoy en bicicleta. Mi ubicación (${hm}): https://maps.google.com/?q=${P[0].toFixed(6)},${P[1].toFixed(6)}`:'🆘 Necesito ayuda, estoy en bicicleta. No pude obtener mi ubicación; llámame.';
  $('#sosTxt').textContent=(P?'Ubicación lista. ':'No se pudo obtener tu ubicación. ')+(d?`Elige cómo avisar a ${nm}. El mensaje se abre listo y tú lo envías.`:'No tienes un contacto configurado: agrégalo en Ajustes → Seguridad.');
  const enc=encodeURIComponent(msg);
  [['#sWa',`https://wa.me/${d}?text=${enc}`],['#sSms',`sms:+${d}?&body=${enc}`],['#sTel',`tel:+${d}`]].forEach(([s,h])=>{const a=$(s);a.href=h;a.hidden=!d});
  $('#sWa').textContent=`WhatsApp a ${nm}`;$('#sSms').textContent=`SMS a ${nm}`;$('#sTel').textContent=`Llamar a ${nm}`;
  $('#mSos').hidden=false;vib(200);
}
function openSos(){
  if(nav&&nav.last&&Date.now()-nav.last.t<60000)return showSos(nav.last.p);
  $('#sosTxt').textContent='Obteniendo tu ubicación…';['#sWa','#sSms','#sTel'].forEach(s=>$(s).hidden=true);$('#mSos').hidden=false;
  try{navigator.geolocation.getCurrentPosition(p=>showSos([p.coords.latitude,p.coords.longitude]),()=>showSos(nav&&nav.last?nav.last.p:null),{enableHighAccuracy:true,timeout:10000,maximumAge:30000})}catch(e){showSos(null)}
}
$('#nSos').onclick=openSos;
const saver=false;
/* tu posición se centra en la parte del mapa que no tapan los paneles (al lado en pantalla ancha, entre ellos en el teléfono) */
function freeOffset(){
  const M=$('.mapcol').getBoundingClientRect();let l=M.left,r=M.right,t=M.top,b=M.bottom;
  const T=($('#cPro').hidden?$('#navTop'):$('#cPro')).getBoundingClientRect(),B=$('#navBot').getBoundingClientRect();
  if(innerWidth>900)l=Math.max(l,T.right,B.right);else{t=Math.max(t,T.bottom);b=Math.min(b,B.top)}
  if(r-l<80||b-t<80)return L.point(0,0);
  const ox=(l+r-M.left-M.right)/2,oy=(t+b-M.top-M.bottom)/2;if(!rot.on)return L.point(ox,oy);
  /* con el mapa girado, el desplazamiento en pantalla se lleva a coordenadas del mapa */
  const a=-rot.ang*Math.PI/180;return L.point(ox*Math.cos(a)-oy*Math.sin(a),ox*Math.sin(a)+oy*Math.cos(a))}
