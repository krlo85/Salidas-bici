/* BiciCleteam · energía durante la navegación (docs/COPILOTO.md, etapa de batería)
   - Batería: en Android con el complemento nativo «BiciBattery» (el WebView no da navigator.getBattery); en la web, con getBattery si existe.
   - Consumo observado: %/h medido en esta salida (regresión sobre las lecturas sin cargar, desde 15 min y 1 % de baja). Nada inventado:
     sin datos suficientes dice «midiendo».
   - Avisos de batería al 30, 20 y 10 % (una vez cada uno por salida), por voz y en pantalla.
   - Modos: Normal (como siempre), Brevet (deja apagar la pantalla, mapa redibujado cada 3 s) y Autonomía máxima (pantalla apagada,
     mapa cada 10 s y solo si se ve, sin animaciones, voz solo para avisos importantes). El GPS y la grabación NO cambian en ningún modo.
   Solo lee y decide; no guarda nada en las salidas. */
const EN_K='salidas-bici-energia',EN_AL='salidas-bici-aviso-bat',EN_TH=[30,20,10];
const EN_MODES={normal:{n:'Normal',d:'Pantalla encendida, mapa al día y todos los avisos.'},
  brevet:{n:'Brevet',d:'Deja que la pantalla se apague; el mapa se redibuja cada 3 s. La voz y la grabación siguen igual.'},
  max:{n:'Autonomía máxima',d:'Pantalla apagada, mapa cada 10 s solo cuando lo miras, sin animaciones y voz solo para giros, fuera de ruta, comida, controles y batería.'}};
function enMode(){try{const m=localStorage.getItem(EN_K);return EN_MODES[m]?m:'normal'}catch(e){return 'normal'}}
function enAlOn(){try{return localStorage.getItem(EN_AL)!=='0'}catch(e){return true}}
let enSt={lv:null,chg:null,temp:null,src:null,at:0},enNav=null,enS=[],enAl={},enLastDraw=0,enT=null;
/* lectura de batería: {lv,chg,temp,src} o null si el sistema no la informa */
async function enRead(){try{
  if(CAP&&NP&&NP.BiciBattery){const r=await NP.BiciBattery.get();if(r&&r.level!=null)return {lv:+r.level,chg:!!r.charging,temp:r.temp!=null?+r.temp:null,src:'Android'}}
  if(navigator.getBattery){const b=await navigator.getBattery();if(b&&b.level!=null)return {lv:Math.round(b.level*100),chg:!!b.charging,temp:null,src:'navegador'}}
}catch(e){}return null}
/* consumo observado (%/h) con las lecturas sin cargar desde el último cambio de carga */
function enRate(S){const L=[];for(let i=S.length-1;i>=0;i--){if(S[i].chg)break;L.unshift(S[i])}
  if(L.length<3)return null;const dt=(L[L.length-1].t-L[0].t)/3600000;if(dt<.25||L[0].lv-L[L.length-1].lv<1)return null;
  const n=L.length,mt=L.reduce((a,p)=>a+p.t,0)/n,ml=L.reduce((a,p)=>a+p.lv,0)/n;let sxy=0,sxx=0;L.forEach(p=>{sxy+=(p.t-mt)*(p.lv-ml);sxx+=(p.t-mt)**2});
  const r=-sxy/(sxx||1)*3600000;return r>0?r:null}
function enAuto(){const r=enRate(enS);return r&&enSt.lv!=null&&!enSt.chg?enSt.lv/r:null}
/* para la voz: «5 horas», «2 horas y 10 minutos», «40 minutos» */
const enV=h=>{const m=Math.round(h*60),H=Math.floor(m/60),M=m%60;return H?`${H} ${H===1?'hora':'horas'}${M?' y '+M+' minutos':''}`:M+' minutos'};
const enH=h=>h==null?'–':h>=1?Math.floor(h)+' h '+String(Math.round(h%1*60)).padStart(2,'0')+' min':Math.round(h*60)+' min';
/* una lectura: actualiza el indicador «Batería» de las pantallas de datos, la serie de la salida y los avisos */
async function enTick(){const r=await enRead();if(!r){enSt.src=null;return}enSt={...r,at:Date.now()};batLv=r.lv;
  if(nav&&!nav.sim){if(enNav!==nav){enNav=nav;enS=[];enAl={}}enS.push({t:Date.now(),lv:r.lv,chg:r.chg});if(enS.length>2000)enS=enS.slice(-2000);
    if(!r.chg&&enAlOn()){const th=EN_TH.find(x=>r.lv<=x&&!enAl[x]);if(th!=null){EN_TH.filter(x=>x>=th).forEach(x=>enAl[x]=1);const a=enAuto();
      const t=`Atención: batería al ${r.lv} por ciento${a!=null?'. Quedan unas '+enV(a)+' de uso':''}.`;
      toast(`Batería ${r.lv} %${a!=null?' · autonomía ~'+enH(a):''}${enMode()==='normal'&&th<=20?' · prueba el modo Autonomía máxima':''}`);if(typeof say==='function')say(t);navBus.emit('battery',{lv:r.lv,th})}}}
  enMonUi()}
function enLoop(){clearInterval(enT);enT=setInterval(()=>{if(nav||!$('#enMon').closest('[hidden]'))enTick()},60000);enTick()}
/* decisiones que consulta nav.js */
function enKeepScreen(){return enMode()==='normal'}
function enDrawOk(){const m=enMode(),now=Date.now();if(m==='normal')return true;if(document.hidden)return false;
  const gap=m==='brevet'?3000:10000;if(now-enLastDraw<gap)return false;enLastDraw=now;return true}
const EN_IMP=/^(Gira|En \d|Mantente|Atención|Curva|Fuera|Vuelve|Volviste|Toma la|Come|Bebe|Control|Llegaste|Estás fuera)/i;
function enSayOk(t){return enMode()!=='max'||EN_IMP.test(t)||/control|comer|beber|batería/i.test(t)}
function enApply(){document.body.classList.toggle('eco',enMode()==='max');if(nav)wake()}
/* ajustes: modo y monitor */
function enMonUi(){const el=$('#enMon');if(!el)return;const r=enRate(enS),a=enAuto();
  el.innerHTML=enSt.src?`<div><small>Batería</small><b>${enSt.lv} %</b><em>${enSt.chg?'cargando':'sin cargar'}</em></div>`
    +`<div><small>Consumo observado</small><b>${r!=null?nf(r,1)+' %/h':'midiendo'}</b><em>${nav&&!nav.sim?'en esta salida':'se mide al navegar'}</em></div>`
    +`<div><small>Autonomía estimada</small><b>${a!=null?enH(a):'–'}</b><em>${a!=null?'según el consumo medido':'falta medir 15 min'}</em></div>`
    +`<div><small>Temperatura</small><b>${enSt.temp!=null?nf(enSt.temp,1)+' °C':'–'}</b><em>${esc(enSt.src)}</em></div>`
    :'<p class="note" style="margin:0">Este teléfono o navegador no informa la batería.</p>';
  const b=$('#nEnB');if(b)b.textContent='Energía: '+EN_MODES[enMode()].n}
function enSetUi(){const s=$('#enMode');if(!s)return;s.value=enMode();$('#enDesc').textContent=EN_MODES[enMode()].d;$('#enAl').checked=enAlOn();enMonUi()}
$('#enMode').onchange=()=>{try{localStorage.setItem(EN_K,$('#enMode').value)}catch(e){}enSetUi();enApply();toast('Modo de energía: '+EN_MODES[enMode()].n)};
$('#enAl').onchange=()=>{try{localStorage.setItem(EN_AL,$('#enAl').checked?'1':'0')}catch(e){}};
$('#enRef').onclick=()=>enTick();
/* en la navegación: «Más ▾ → Energía» pasa al modo siguiente */
$('#nEnB').onclick=()=>{const k=Object.keys(EN_MODES),m=k[(k.indexOf(enMode())+1)%k.length];try{localStorage.setItem(EN_K,m)}catch(e){}enSetUi();enApply();toast('Energía: '+EN_MODES[m].n+'. '+EN_MODES[m].d)};
enSetUi();enApply();enLoop();
