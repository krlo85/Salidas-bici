/* BiciCleteam · voz y avisos del copiloto (docs/COPILOTO.md, etapa de voz)
   - Volumen propio de la voz (0–100 %), anticipación de los giros (corta 100 m / normal 160 m / larga 350 m).
   - Categorías que se pueden silenciar: giros, subidas, comida y agua, avance de la ruta (quedan N km, parciales, % del desnivel), batería.
     «Fuera de ruta», «Llegaste», controles del brevet y los mensajes de inicio/pausa suenan siempre (seguridad).
   - Avisos nuevos, una vez cada uno: «Quedan N kilómetros» cada 5/10/25 km de la ruta y el % del desnivel completado (25/50/75/90 %).
     Solo con datos de la ruta (sin desnivel fiable no se habla del desnivel).
   nav.js le consulta vzOk(texto) en say(), vzVol() al hablar, vzPre() para el aviso previo de giro y llama vzTick(d,D) en cada posición. */
const VZ_K='salidas-bici-voz';
const VZ_CAT={turn:'Giros',climb:'Subidas',food:'Comida y agua',dist:'Avance de la ruta',bat:'Batería'};
const VZ_PRE={corta:100,normal:160,larga:350};
const VZ_DEF={vol:100,pre:'normal',left:10,mute:{}};
function vzCfg(){try{const o=JSON.parse(localStorage.getItem(VZ_K)||'null');if(o&&typeof o==='object')return {...VZ_DEF,...o,mute:{...(o.mute||{})}}}catch(e){}return {...VZ_DEF,mute:{}}}
function vzSave(c){try{localStorage.setItem(VZ_K,JSON.stringify(c))}catch(e){}}
/* categoría de un aviso por su texto (los avisos existentes no cambian de redacción); null = siempre suena */
function vzCat(t){t=String(t||'');
  if(/fuera de la ruta|Vuelve a la ruta|Llegaste|Navegación iniciada|Grabando|Grabación|Simulación|control/i.test(t))return null;
  if(/batería/i.test(t))return 'bat';
  if(/^Quedan \d|^Kilómetro \d+\. Últimos|por ciento del desnivel|^Brevet: kilómetro|del plan/i.test(t))return 'dist';
  if(/comer|come algo|come unos|agua|sorbos|beber|bebe |carbohidrat|\bgel\b/i.test(t))return 'food';
  if(/^En \d+ metros, |^(Gira|Mantente|Vuelta en U|Toma la|Curva)/i.test(t))return 'turn';
  if(/subida|cima|Coronaste|pendiente|desnivel/i.test(t))return 'climb';
  return null}
function vzOk(t){const c=vzCat(t);return !c||!vzCfg().mute[c]}
function vzVol(){const v=+vzCfg().vol;return isFinite(v)?Math.max(0,Math.min(1,v/100)):1}
function vzPre(){return VZ_PRE[vzCfg().pre]||160}
/* avisos nuevos durante una ruta planificada */
let vzNav=null,vzF={};
function vzTick(d,D){if(!nav||nav.free||!D)return;if(vzNav!==nav){vzNav=nav;vzF={left:null,up:{}}}const c=vzCfg();
  /* «Quedan N kilómetros»: al cruzar cada múltiplo del intervalo, sin el último kilómetro (ya avisa la llegada) */
  const step=+c.left;if(step>0&&D>step*1000*1.2){const rem=D-d,k=Math.ceil(rem/(step*1000))*step;/* se anuncia «Quedan k» al bajar de k km, no antes */
    if(vzF.left==null)vzF.left=k;else if(k<vzF.left&&k>=step&&rem>1000){vzF.left=k;say(`Quedan ${k} kilómetros para terminar la ruta.`)}}
  /* % del desnivel completado: solo si la ruta tiene alturas en todos los puntos y al menos 200 m de subida */
  try{const U=typeof upCum==='function'?upCum():null;if(U&&U.length===samples.length){const tot=U[U.length-1];if(tot>=200){let lo=0,hi=samples.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(samples[m].d<=d)lo=m;else hi=m}
    const done=U[lo],pc=done/tot*100,ths=[25,50,75,90];
    /* al empezar a mitad de ruta no se anuncia lo ya hecho; si se cruzan varios umbrales de una vez, se dice solo el último */
    if(!vzF.up0){vzF.up0=1;ths.filter(x=>pc>=x).forEach(x=>vzF.up[x]=1)}
    const th=ths.filter(x=>pc>=x&&!vzF.up[x]).pop();if(th){ths.filter(x=>x<=th).forEach(x=>vzF.up[x]=1);say(`Has completado el ${th} por ciento del desnivel: faltan ${Math.round((tot-done)/10)*10} metros de subida.`)}}}}catch(e){}}
/* ajustes */
function vzUi(){const c=vzCfg();if(!$('#vzVol'))return;$('#vzVol').value=c.vol;$('#vzVolT').textContent=c.vol+' %';$('#vzPre').value=c.pre;$('#vzLeft').value=String(c.left);
  document.querySelectorAll('[data-vzc]').forEach(x=>x.checked=!c.mute[x.dataset.vzc])}
$('#vzVol').oninput=()=>{$('#vzVolT').textContent=$('#vzVol').value+' %'};
$('#vzVol').onchange=()=>{const c=vzCfg();c.vol=+$('#vzVol').value;vzSave(c);vzUi()};
$('#vzPre').onchange=()=>{const c=vzCfg();c.pre=$('#vzPre').value;vzSave(c)};
$('#vzLeft').onchange=()=>{const c=vzCfg();c.left=+$('#vzLeft').value;vzSave(c)};
$('#vzCats').addEventListener('change',e=>{const x=e.target.closest('[data-vzc]');if(!x)return;const c=vzCfg();if(x.checked)delete c.mute[x.dataset.vzc];else c.mute[x.dataset.vzc]=true;vzSave(c)});
/* «Probar la voz»: habla con el volumen elegido aunque no se esté navegando */
$('#vzTest').onclick=()=>{const t=`En ${vzPre()} metros, gira a la derecha. Volumen ${vzCfg().vol} por ciento.`;try{audioOn&&audioOn()}catch(e){}
  try{if(CAP){capLang().then(lang=>NP.TextToSpeech.speak({text:t,lang,rate:1.0,volume:vzVol()})).catch(()=>toast('La voz del teléfono no respondió'))}
    else if('speechSynthesis' in window){const u=new SpeechSynthesisUtterance(t);u.lang='es-CL';u.volume=vzVol();speechSynthesis.speak(u)}else toast('Este navegador no tiene voz')}catch(e){toast('No se pudo usar la voz')}};
vzUi();
