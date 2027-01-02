/* BiciCleteam · Smart Copilot: recomendaciones durante la navegación (docs/SMART_COPILOT_AUDITORIA.md)
   Reglas: solo escucha navBus y lee datos que ya existen (c.avg, c.len, c.max, c.segs/climbSegs, cv.ang). No recalcula pendiente,
   subidas ni curvas, no cambia umbrales ni los avisos existentes. Habla solo con say() (misma cola) y nunca repite el aviso: solo
   agrega el consejo. Se ve en la tarjeta «Copiloto» (#nCop) del panel de navegación; se apaga en «Más ▾ → Copiloto». */
const COPK='salidas-bici-copiloto';
const copOn=()=>{try{return localStorage.getItem(COPK)!=='0'}catch(e){return true}};
const COP_MS=25000;let copT=null;
function copShow(txt,kind,voz){if(!nav||!copOn()||!txt)return;const el=$('#nCop');if(!el)return;
  el.hidden=false;el.className='gchip cop'+(kind?' '+kind:'');el.innerHTML=`<b>Copiloto</b> ${esc(txt)}`;nav.cop={txt,kind,at:Date.now()};
  clearTimeout(copT);copT=setTimeout(copHide,COP_MS);if(voz)say(voz)}
function copHide(){clearTimeout(copT);copT=null;const el=$('#nCop');if(el)el.hidden=true;if(nav)nav.cop=null}
/* el tramo más duro de la subida, con los tramos de 500 m que ya usa ClimbPro */
function copHard(c){try{const sg=c.segs||(c.segs=climbSegs(c));let h=null;sg.forEach((s,k)=>{if(!h||s.g>h.g)h={...s,k}});return h}catch(e){return null}}
const copPct=g=>Math.round(g)+' %';
const COP={
  climbSoon(x){const c=x.c;if(!c||x.to<=300&&nav.copSoon===x.i)return;nav.copSoon=x.i;
    if(c.max>=10||c.avg>=7)copShow(`Subida dura (máx. ${copPct(c.max)}): baja cambios antes de empezar y entra suave.`,'warn','Consejo: baja cambios antes de empezar y entra suave.');
    else if(c.len>=3000)copShow(`Subida larga (${fmtKm(c.len)}): guarda energía, ritmo parejo desde el inicio.`,'','Consejo: es larga, guarda energía.');
    else copShow('Subida corta: entra con cadencia alta y mantén el ritmo.','')},
  climbStart(x){const c=x.c,h=c&&copHard(c);if(!c)return;
    if(h&&h.k>0&&c.len>1000&&h.g>=c.avg+2)copShow(`Lo más duro: km ${nf((h.a-c.s)/1000,1)} al ${copPct(h.g)}. Dosifica hasta ahí.`,'warn',`Consejo: lo más duro viene más adelante, al ${Math.round(h.g)} por ciento. Dosifica.`);
    else copShow(`Ritmo constante: ${fmtKm(c.len)} al ${nf(c.avg,1)} %. Respira profundo.`,'')},
  climbSeg(x){if(x.g1>=8)copShow(`Tramo al ${copPct(x.g1)}: cambio liviano, sentado y sin forzar.`,'warn');
    else if(x.g1<=x.g0-2)copShow(`Se suaviza al ${copPct(x.g1)}: aprovecha de recuperar.`,'ok')},
  climbKm(x){if(x.g>=8)copShow(`Pendiente fuerte (${copPct(x.g)}): cadencia suave, no te pases de ritmo.`,'warn');
    else copShow(`Quedan ${x.km} km de subida: mantén el ritmo.`,'')},
  climbLast(){copShow('Últimos 400 m: si te queda energía, sube el ritmo.','ok')},
  climbTop(){copShow('Cima: abrígate para bajar y toma agua.','ok','Consejo: abrígate para bajar y toma agua.')},
  curve(x){const cv=x.cv;if(!cv)return;
    if(x.fase==='pre')copShow(`Curva ${cv.ang>=110?'muy cerrada':'cerrada'} a la ${cv.side}: frena antes de entrar, no dentro.`,'bad','Frena antes de entrar.');
    else copShow('Mira la salida de la curva y no frenes fuerte.','bad')},
  offRoute(){copShow('Revisa el mapa y vuelve a la línea de la ruta.','bad')},
  backRoute(){copShow('De vuelta en la ruta.','ok')},
  arrive(){copShow('¡Buena salida! Estira y recupera con agua y comida.','ok')},
  tick(){if(nav&&nav.cop&&Date.now()-nav.cop.at>COP_MS)copHide()}
};
Object.keys(COP).forEach(k=>navBus.on(k,x=>COP[k](x)));
function copBtn(){const b=$('#nCopB');if(b)b.textContent=copOn()?'Copiloto: sí':'Copiloto: no'}
$('#nCopB').onclick=()=>{const on=!copOn();try{localStorage.setItem(COPK,on?'1':'0')}catch(e){}copBtn();if(!on)copHide();else toast('Copiloto activado: verás consejos en la subida y las curvas')};
copBtn();
