/* BiciCleteam · voz y avisos del copiloto (docs/COPILOTO.md, etapa de voz)
   - Volumen propio de la voz (0–100 %), anticipación de los giros (corta 100 m / normal 160 m / larga 350 m).
   - Categorías que se pueden silenciar: giros, subidas, comida y agua, avance de la ruta (quedan N km, parciales, % del desnivel), batería.
     «Fuera de ruta», «Llegaste», controles del brevet y los mensajes de inicio/pausa suenan siempre (seguridad).
   - Cantidad de avisos (freq): pocos (lo esencial), normal y todos (agrega «Continúa recto» y las bajadas cortas).
   - Bajadas: aviso 300 m antes con largo y pendiente media, sobre la altura suavizada de grade.js.
   - Avisos nuevos, una vez cada uno: «Quedan N kilómetros» cada 5/10/25 km de la ruta y el % del desnivel completado (25/50/75/90 %).
     Solo con datos de la ruta (sin desnivel fiable no se habla del desnivel).
   nav.js le consulta vzOk(texto) en say(), vzVol() al hablar, vzPre() para el aviso previo de giro y llama vzTick(d,D) en cada posición. */
const VZ_K='salidas-bici-voz';
const VZ_CAT={turn:'Giros',climb:'Subidas',down:'Bajadas',food:'Comida y agua',dist:'Avance de la ruta',bat:'Batería'};
const VZ_PRE={corta:100,normal:160,larga:350};
const VZ_FREQ={pocos:'Giros, curvas cerradas, comienzo de subidas y bajadas, fuera de ruta, comida y batería. Sin kilómetros restantes, parciales ni consejos.',
  normal:'Lo esencial, más kilómetros restantes, avance dentro de la subida y consejos del copiloto.',todos:'Todo lo de Normal, más «Continúa recto» en tramos de 2 km o más sin giros, y las bajadas cortas.'};
const VZ_DEF={vol:100,pre:'normal',freq:'normal',left:10,mute:{}};
function vzCfg(){try{const o=JSON.parse(localStorage.getItem(VZ_K)||'null');if(o&&typeof o==='object')return {...VZ_DEF,...o,mute:{...(o.mute||{})}}}catch(e){}return {...VZ_DEF,mute:{}}}
function vzSave(c){try{localStorage.setItem(VZ_K,JSON.stringify(c))}catch(e){}}
/* categoría de un aviso por su texto (los avisos existentes no cambian de redacción); null = siempre suena */
function vzCat(t){t=String(t||'');
  if(/fuera de la ruta|Vuelve a la ruta|Volviste a la ruta|Llegaste|Navegación iniciada|Grabando|Grabación|Simulación|control/i.test(t))return null;
  if(/batería/i.test(t))return 'bat';
  if(/^Quedan \d|^Kilómetro \d+\. Últimos|por ciento del desnivel|^Brevet: kilómetro|del plan/i.test(t))return 'dist';
  if(/comer|come algo|come unos|agua|sorbos|beber|bebe |carbohidrat|\bgel\b/i.test(t))return 'food';
  if(/^(En .* empieza|Comienza) una bajada/i.test(t))return 'down';
  if(/^En \d+ metros, |^(Gira|Mantente|Vuelta en U|Toma la|Curva|Continúa recto)/i.test(t))return 'turn';
  if(/subida|cima|Coronaste|pendiente|desnivel/i.test(t))return 'climb';
  return null}
/* con «pocos»: lo que se calla, además de las categorías silenciadas. La seguridad (categoría null) no se toca */
const VZ_EXTRA=/^(Próximos \d+ metros al|Faltan? \d+ kilómetros? para la cima|Últimos 400 metros de subida|En 1 kilómetro empieza|Kilómetro \d+\. |Consejo: )/i;
function vzOk(t){const c=vzCat(t),o=vzCfg();if(c&&o.mute[c])return false;return o.freq!=='pocos'||!(c==='dist'||VZ_EXTRA.test(String(t||'')))}
/* bajadas de la ruta [{s,e,len,drop,avg}]: puntos con pendiente (gradeAt) de −2 % o más; une las separadas por hasta 400 m sin repecho de más de
   10 m. Cuentan desde 500 m, 30 m de caída y 3 % de media; con «todos», también las cortas (desde 250 m y 15 m de caída) */
function vzDown(){if(samples.length<2||samples.some(p=>p.e==null))return [];const G=[];let c=null;
  samples.forEach(p=>{if(gradeAt(p.d)>-2){if(c)c.on=false;return}
    if(c&&(c.on||p.d-c.e<=400&&grAtD(p.d)-grAtD(c.e)<=10)){c.e=p.d;c.on=true}else G.push(c={s:p.d,e:p.d,on:true})});
  return G.map(({s,e})=>{const len=e-s,drop=grAtD(s)-grAtD(e);return {s,e,len,drop,avg:drop/Math.max(1,len)*100,corta:len<500||drop<30}}).filter(b=>b.len>=250&&b.drop>=15&&b.avg>=3)}
/* «En 300 metros empieza una bajada…»: una vez por bajada; si se viene subiendo, espera 40 m tras la cima para no tapar «Cima alcanzada» y tu tiempo */
function vzDownTick(d,all){const up=climbs.some(c=>d>=c.s&&d<c.e+40);vzF.dn.forEach((b,i)=>{const to=b.s-d;if(vzF.ds[i]||to>300)return;
    if(d>b.s+Math.min(300,b.len/2)){vzF.ds[i]=1;return}/* ya va bajando hace rato: tarde para avisar */
    if(up)return;vzF.ds[i]=1;if(b.corta&&!all)return;
    say(`${to>50?`En ${kmV(to)} empieza`:'Comienza'} una bajada: ${kmV(b.len)} al ${pcV(b.avg)} por ciento`);navBus.emit('descent',{b,i,to})})}
/* «Continúa recto N kilómetros»: 60 m después del último giro, si el próximo (o el destino) está a 2 km o más; una vez por tramo */
function vzStraight(d,D){let a=0,b=D;for(const t of turns){if(t.d<=d)a=t.d;else{b=t.d;break}}if(vzF.st===b||d<a+60)return;vzF.st=b;
  if(b-d>=2000&&d<a+500)say(`Continúa recto ${kmV(b-d)}${b===D?' hasta tu destino':''}`)}
function vzVol(){const v=+vzCfg().vol;return isFinite(v)?Math.max(0,Math.min(1,v/100)):1}
function vzPre(){return VZ_PRE[vzCfg().pre]||160}
/* avisos nuevos durante una ruta planificada */
let vzNav=null,vzF={};
function vzTick(d,D){if(!nav||nav.free||!D)return;if(vzNav!==nav){vzNav=nav;vzF={left:null,up:{}}}const c=vzCfg();
  if(vzF.tk!==track||vzF.sm!==samples){vzF.tk=track;vzF.sm=samples;vzF.dn=vzDown();vzF.ds={};vzF.st=null}/* ruta nueva o recalculada */
  if(nav.off<3){vzDownTick(d,c.freq==='todos');if(c.freq==='todos')vzStraight(d,D)}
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
function vzUi(){const c=vzCfg();if(!$('#vzVol'))return;$('#vzVol').value=c.vol;$('#vzVolT').textContent=c.vol+' %';$('#vzPre').value=c.pre;$('#vzLeft').value=String(c.left);$('#vzFreq').value=VZ_FREQ[c.freq]?c.freq:'normal';$('#vzFreqT').textContent=VZ_FREQ[$('#vzFreq').value];
  document.querySelectorAll('[data-vzc]').forEach(x=>x.checked=!c.mute[x.dataset.vzc])}
$('#vzVol').oninput=()=>{$('#vzVolT').textContent=$('#vzVol').value+' %'};
$('#vzVol').onchange=()=>{const c=vzCfg();c.vol=+$('#vzVol').value;vzSave(c);vzUi()};
$('#vzPre').onchange=()=>{const c=vzCfg();c.pre=$('#vzPre').value;vzSave(c)};
$('#vzFreq').onchange=()=>{const c=vzCfg();c.freq=$('#vzFreq').value;vzSave(c);vzUi()};
$('#vzLeft').onchange=()=>{const c=vzCfg();c.left=+$('#vzLeft').value;vzSave(c)};
$('#vzCats').addEventListener('change',e=>{const x=e.target.closest('[data-vzc]');if(!x)return;const c=vzCfg();if(x.checked)delete c.mute[x.dataset.vzc];else c.mute[x.dataset.vzc]=true;vzSave(c)});
/* «Probar la voz»: habla con el volumen elegido aunque no se esté navegando */
$('#vzTest').onclick=()=>{const t=`En ${vzPre()} metros, gira a la derecha. Volumen ${vzCfg().vol} por ciento.`;try{audioOn&&audioOn()}catch(e){}
  try{if(CAP){capLang().then(lang=>NP.TextToSpeech.speak({text:t,lang,rate:1.0,volume:vzVol()})).catch(()=>toast('La voz del teléfono no respondió'))}
    else if('speechSynthesis' in window){const u=new SpeechSynthesisUtterance(t);u.lang='es-CL';u.volume=vzVol();speechSynthesis.speak(u)}else toast('Este navegador no tiene voz')}catch(e){toast('No se pudo usar la voz')}};
vzUi();
