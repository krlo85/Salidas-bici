/* BiciCleteam · núcleo: utilidades, estado compartido y referencias del DOM
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
const ic=n=>'<svg class="ic" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseYmd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
/* doble toque: abre algo solo con dos toques rápidos en el mismo lugar; un toque o deslizar (scroll) no hace nada */
function dblTap(el,fn,hint){let t0=0,x0=0,y0=0,dx=0,dy=0,sx=0,sy=0;
  el.addEventListener('pointerdown',e=>{sx=e.clientX;sy=e.clientY});
  el.addEventListener('pointerup',e=>{if(Math.hypot(e.clientX-sx,e.clientY-sy)>10)return;const n=Date.now();
    if(n-t0<400&&Math.hypot(e.clientX-x0,e.clientY-y0)<40){t0=0;fn(e);return}t0=n;x0=e.clientX;y0=e.clientY;if(hint)setTimeout(()=>{if(t0===n)toast(hint)},420)});
  el.addEventListener('dblclick',e=>e.preventDefault())}
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2300);if(!t._tap){t._tap=1;t.addEventListener('click',()=>{clearTimeout(toastT);t.classList.remove('on')})}};
const LS='salidas-bici-v1',LSD='salidas-bici-borrador';
/* App Android (Capacitor): usa funciones nativas cuando están disponibles */
const CAP=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()),NP=CAP?window.Capacitor.Plugins:null;
if(CAP)document.documentElement.classList.add('native');
/* dirección pública de la app: los links compartidos desde la app Android deben abrir la web, no https://localhost */
const WEB_URL='https://krlo85.github.io/Salidas-bici/';
const ROUTE='#e8572a';
/* Colores oficiales por métrica (identidad BiciCleteam Performance, 2026-12): fuente única para gráficos JS.
   Deben coincidir con --m-* de css/base/base.css (lo verifica una prueba). Velocidad azul, FC roja, altitud verde,
   cadencia violeta, potencia naranja, desnivel/pendiente turquesa, distancia gris azulado, tiempo gris. */
const MC={spd:'#2585E8',hr:'#E53945',alt:'#269B69',cad:'#9B6AD6',pw:'#E99528',grade:'#16A6A0',dist:'#64748B',time:'#A1A1AA'};
/* clave de serie de rideS → color: e elevación, v velocidad, hr pulso, cad cadencia, pw potencia, g pendiente */
const MCK={e:MC.alt,v:MC.spd,hr:MC.hr,cad:MC.cad,pw:MC.pw,g:MC.grade};
const BIKE='<svg viewBox="0 0 30 20" aria-hidden="true"><circle cx="7" cy="13" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="23" cy="13" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 13l5-8h7l4 8M12 5l5 8h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const SPORTS={
 ruta:{n:'Ruta',v:25,m:1,cl:800,p:['fastbike']},
 gravel:{n:'Gravel',v:18,m:1.4,cl:650,p:['gravel','quaelnix-gravel','trekking']},
 mtb:{n:'MTB',v:13,m:2,cl:500,p:['mtb','trekking']}};
const SURF={asf:{n:'Asfalto',c:'#4a5561'},ado:{n:'Adoquín',c:'#9c7a63'},rip:{n:'Ripio / grava',c:'#d1a85a'},tie:{n:'Tierra',c:'#8b5a2b'},sd:{n:'Sin dato',c:'#bcc3c9'}};
const WAY={cic:{n:'Ciclovía',c:'#2f9e5b'},calle:{n:'Calle',c:'#7b8a99'},ppal:{n:'Calle principal',c:'#e0a100'},carr:{n:'Carretera',c:'#d7263d'},hue:{n:'Camino rural',c:'#a87b3f'},sen:{n:'Sendero',c:'#5d8a3a'},otro:{n:'Otro',c:'#bcc3c9'}};
/* ESCALA ÚNICA de colores de pendiente para toda la app (colores aprobados por el usuario, 2027-01-02): [nombre, rango, color]. Nadie más
   define cortes ni colores de pendiente. Entre −0,5 % y 0 % cuenta como suave: es el margen de error de la altura */
const GR_CL=[['Bajada','< 0 %','#3f8fd6'],['Suave','0–3 %','#2f9e5b'],['Moderada','3–6 %','#d9a400'],['Exigente','6–9 %','#ef7d1a'],['Dura','9–12 %','#d7263d'],['Muy exigente','> 12 %','#8e2bb8']];
const grK=g=>g<-.5?0:g<3?1:g<6?2:g<9?3:g<=12?4:5,GC=g=>GR_CL[grK(g)][2];
/* para cifras sobre fondo oscuro: el rojo y el morado se aclaran para que se lean al sol */
const GCt=g=>['','','','','#ff5d6c','#cf8cf2'][grK(g)]||GC(g);

