/* «Sígueme en vivo» punta a punta (pedido del usuario, 2026-12-22: «al abrir el link compartido no muestra la ubicación»), con un
   servidor MQTT simulado (tests/lib/fake-mqtt.js): el ciclista navega → Más ▾ → Sígueme en vivo → Compartir; quien abre el link
   ve el marcador, la velocidad y «en vivo». Su teléfono tiene el reloj 10 min atrasado: antes decía «hace -10 min» o «sin señal».
   Si el servidor no responde, el link lo explica en vez de quedar en «Conectando…». La conexión usa keepalive de 120 s. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const fs=require('fs'),FAKE=fs.readFileSync(require('path').join(__dirname,'..','lib','fake-mqtt.js'),'utf8');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
try{const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net\/npm\/mqtt/,r=>r.fulfill({contentType:'application/javascript',body:FAKE}));
/* la app verifica la huella (SRI) del script del CDN; el simulado no la tiene: solo en esta prueba se ignora */
const noSri=()=>Object.defineProperty(HTMLScriptElement.prototype,'integrity',{set(){},get(){return ''},configurable:true});await ctx.addInitScript(noSri);
const A=await ctx.newPage();A.on('pageerror',e=>errs.push('ciclista: '+e.message));
await A.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=window.__off||0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro')});
await A.goto('http://localhost:8765/_test.html');await A.waitForTimeout(1200);
await A.click('[data-h="live"]');await A.waitForTimeout(200);ok(await A.isVisible('#mLive')&&await A.isVisible('#lvOn'),'Inicio → Accesos → «Compartir ubicación» abre la pantalla');
await A.click('#lvClose');await A.waitForTimeout(100);
await A.click('#bGo');await A.waitForTimeout(300);if(await A.isVisible('#goFree'))await A.click('#goFree');await A.waitForTimeout(800);
await A.click('#nMore');await A.waitForTimeout(200);await A.click('#nLive');await A.waitForTimeout(200);await A.click('#lvOn');await A.waitForFunction(()=>__t.live&&__t.live.c&&__t.live.c.connected,null,{timeout:10000}).catch(()=>{});await A.waitForTimeout(300);console.log('    aviso:',await A.textContent('#toast').catch(()=>''));
ok(/Conectado/.test(await A.textContent('#lvStat'))&&/esperando señal GPS/.test(await A.textContent('#lvStat')),'quien comparte ve el estado: «'+(await A.textContent('#lvStat')).split('.')[0]+'»');
ok(await A.evaluate(()=>__t.live.c&&true),'conexión creada');
await A.evaluate(()=>{for(let i=0;i<20;i++){window.__off+=1000;__t.onPos(-33.43+i*6/111320,-70.65,8,0,false,500)}});await A.waitForTimeout(400);
ok(/última ubicación enviada hace \d+ s/.test(await A.textContent('#lvStat')),'muestra cuándo envió la última ubicación');
/* «Enviar el link» deja elegir a quién (antes iba siempre al contacto de emergencia) y el texto no lleva código */
await A.evaluate(()=>{document.querySelector('#sosTel').value='+56 9 1234 5678';window.__shared=null;navigator.share=o=>{window.__shared=o;return Promise.resolve()};__t.liveUi()});
ok(/Nadie te ve/.test(await A.textContent('#lvWho')),'antes de enviar: «Nadie te ve todavía»');
await A.fill('#lvMe','Karlos');await A.dispatchEvent('#lvMe','change');
await A.fill('#lvName','Monse');await A.click('#lvShare');await A.waitForTimeout(300);const sh=await A.evaluate(()=>window.__shared);
ok(sh&&/^Te comparto mi ubicación en vivo: http\S+#live=/.test(sh.text)&&!/</.test(sh.text),'«Enviar link» abre el menú para elegir contacto, texto limpio: «'+(sh&&sh.text.slice(0,40))+'…»');
ok(/Monse/.test(await A.textContent('#lvWho'))&&/Aún no abre el link/.test(await A.textContent('#lvWho')),'«Quién te ve»: Monse, aún no abre el link');
await A.screenshot({path:OUT+'envivo-compartir.png'});
ok(await A.isVisible('#lvSos')&&/contacto de emergencia/.test(await A.textContent('#lvSos')),'«Enviar a mi contacto de emergencia» es un botón aparte');
const link=await A.evaluate(()=>__t.liveLink());const monseLink=link;ok(/#live=[\w-]+\.[\w-]+$/.test(link),'link: '+link.replace(/\.[\w-]+$/,'.…'));
/* quien mira: otro teléfono, con el reloj 10 min atrasado */
const B=await ctx.newPage();B.on('pageerror',e=>errs.push('quien mira: '+e.message));
await B.addInitScript(()=>{const real=Date.now.bind(Date);Date.now=()=>real()-600000});
await B.goto(link.replace(/^https?:\/\/[^#]+/,'http://localhost:8765/_test.html'));await B.waitForTimeout(1500);
let info=await B.textContent('#lvInfo');ok(/en vivo/.test(info)&&/actualizado hace \d+ s/.test(info)&&!/-/.test(info.match(/hace [^V]*/)[0]),'link abierto: «'+info.slice(0,60)+'»');
ok(!(await B.isVisible('#mRec')),'quien mira no ve «Grabación interrumpida» aunque haya una en ese teléfono');
ok(await B.evaluate(()=>!!document.querySelector('.lvcy svg'))&&await B.isVisible('#lvCenter'),'marcador del ciclista y botón «Ver al ciclista»');
ok(/Velocidad/.test(info)&&/Recorrido/.test(info),'velocidad y recorrido');
ok(/Karlos te comparte su ubicación/.test(await B.textContent('#lvTop'))&&/mientras dure su salida/.test(await B.textContent('#lvTop')),'arriba: «'+(await B.textContent('#lvTop'))+'»');
ok(await B.evaluate(()=>/^K/.test(document.querySelector('.lvcy').getAttribute('aria-label'))),'marcador con el nombre');
ok(await B.isVisible('#lvDir')&&await B.isVisible('#lvBoth'),'botones «Cómo llegar» y «Verme también»');
await A.waitForTimeout(500);ok(/Abrió tu link hace/.test(await A.textContent('#lvWho')),'quien comparte ve «Monse abrió tu link»');
/* sigue llegando en vivo */
await A.evaluate(()=>{for(let i=20;i<40;i++){window.__off+=1000;__t.onPos(-33.43+i*6/111320,-70.65+(i-19)*7/92900,8,0,false,500)}});await A.waitForTimeout(600);
info=await B.textContent('#lvInfo');ok(/en vivo/.test(info)&&/hace [0-9] s/.test(info),'nueva posición llega en vivo: '+info.match(/actualizado hace \d+ s/));
ok(await B.evaluate(()=>(h=>h>=40&&h<=60)(parseInt(document.querySelector('.lvcy i').style.transform.slice(7))))&&await B.isVisible('#lvTrail'),'ciclista girado hacia donde va y «Ver su recorrido»');
ok(await B.evaluate(()=>document.querySelectorAll('path.lvpath').length>=2),'recorrido dibujado en el mapa');
/* barra de progreso: sin ruta no aparece; navegando una ruta de 20 km, en el km 8,7 → 43 % (el aviso sale por el envío real) */
ok(!(await B.$('.lvpr')),'sin ruta no hay barra de progreso');
const ruta=d=>A.evaluate(async d=>{const n=__t.nav;n.free=false;n.cum=[0,20000];n.d=d;await __t.liveSend(true)},d);
await ruta(19990);await B.waitForTimeout(400);ok(/99 % de la ruta/.test(await B.textContent('#lvInfo')),'a 10 m del final dice 99 %, no 100 %');
await ruta(8700);await B.waitForTimeout(400);
const pr=await B.evaluate(()=>{const x=document.querySelector('.lvpr');if(!x)return null;const s=x.querySelector('span').getBoundingClientRect(),i=x.querySelector('i').getBoundingClientRect();return {t:x.textContent,now:x.getAttribute('aria-valuenow'),w:i.width/s.width,ancho:s.width}});
ok(pr&&/43 % de la ruta/.test(pr.t)&&pr.now==='43'&&Math.abs(pr.w-.43)<.01&&pr.ancho>120,'barra de progreso: '+JSON.stringify(pr));
await B.screenshot({path:OUT+'envivo-vista.png'});
/* tarjeta legible (captura del usuario: letras oscuras sobre fondo oscuro) */
const ct=await B.evaluate(()=>{const L=c=>{const m=c.match(/[\d.]+/g).map(Number).map(v=>/^color\(/.test(c)?v*255:v),f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
  /* fondo real de cada texto: el suyo (p. ej. el botón naranja) o el del contenedor más cercano */
  const bgOf=x=>{for(;x;x=x.parentElement){const c=getComputedStyle(x).backgroundColor;if(!/rgba\(0, 0, 0, 0\)|transparent/.test(c))return L(c)}return 1};
  return Math.min(...[...document.querySelectorAll('#lvInfo b,#lvInfo small,.lvg span,.lvg i,#lvCard button,#lvTop span,#lvTop small')].filter(x=>x.offsetParent).map(x=>{const a=L(getComputedStyle(x).color),bg=bgOf(x);return (Math.max(a,bg)+.05)/(Math.min(a,bg)+.05)}))});
ok(ct>=4.5,'tarjeta del link legible (contraste mínimo '+ct.toFixed(1)+')');
await A.evaluate(()=>{__t.nav.free=true;return __t.liveSend(true)});await B.waitForTimeout(400);ok(!(await B.$('.lvpr')),'al dejar la ruta, la barra desaparece');
ok(await A.evaluate(()=>/keepalive:120/.test(__t.mqttClient.toString())),'keepalive de 120 s (Android atrasa los relojes con la pantalla apagada)');
/* terminar: quien mira lo ve */
/* privacidad: sin velocidad ni batería → quien mira solo ve dónde está */
await A.click('#lvCfgB');await A.waitForTimeout(150);await A.screenshot({path:OUT+'envivo-privacidad.png'});await A.click('#lvCSpd');await A.click('#lvCBat');await A.click('#lvCfgClose');
await A.evaluate(()=>{for(let i=40;i<45;i++){window.__off+=1000;__t.onPos(-33.43+i*6/111320,-70.65,8,0,false,500)}});await A.waitForTimeout(600);
info=await B.textContent('#lvInfo');ok(!/Velocidad|Batería|Recorrido/.test(info)&&/en vivo/.test(info),'privacidad: sin velocidad, recorrido ni batería');
/* pausar */
await A.click('#lvPause');await A.waitForTimeout(500);info=await B.textContent('#lvInfo');ok(/en pausa/.test(info)&&/pausó su ubicación/.test(await B.textContent('#lvTop')),'pausa: «'+info.slice(0,40)+'»');
await A.click('#lvPause');await A.waitForTimeout(300);
/* otra persona y quitar a Monse: su link deja de funcionar, el de Papá sigue */
await A.fill('#lvName','Papá');await A.click('#lvShare');await A.waitForTimeout(300);const papa=await A.evaluate(()=>__t.liveLink());
A.once('dialog',d=>d.accept());await A.click('#lvWho [data-lvq]');await A.waitForTimeout(500);
ok(/dejó de compartir/.test(await B.textContent('#lvInfo')),'quitar a Monse: su link dice «dejó de compartir»');
const P2=await ctx.newPage();await P2.goto(papa.replace(/^https?:\/\/[^#]+/,'http://localhost:8765/_test.html'));await P2.waitForTimeout(1500);
ok(/en vivo|en pausa|sin moverse/.test(await P2.textContent('#lvInfo'))&&papa!==monseLink,'el link de Papá sigue funcionando: «'+(await P2.textContent('#lvInfo')).slice(0,30)+'»');
/* al terminar la salida («mientras dure la salida») se deja de compartir */
await A.evaluate(()=>__t.liveStop(true));await P2.waitForTimeout(500);ok(/terminó/.test(await P2.textContent('#lvInfo')),'al dejar de compartir: «terminó»');
/* «Por 2 horas» fuera de una salida: GPS propio */
await A.evaluate(()=>{__t.lvDurSel='2h'});await A.evaluate(()=>{navigator.geolocation.watchPosition=(ok)=>{window.__geo=ok;return 7}});
await A.evaluate(()=>__t.liveStart('2h'));await A.waitForFunction(()=>__t.live&&__t.live.c&&__t.live.c.connected,null,{timeout:5000}).catch(()=>{});
ok(await A.evaluate(()=>__t.live.dur==='2h'&&__t.live.until>Date.now()+7000e3),'«Por 2 horas»: termina sola en 2 h');
await A.evaluate(()=>localStorage.getItem('salidas-bici-envivo')).then(v=>ok(/"dur":"2h"/.test(v)&&/"on":true/.test(v),'queda guardado para seguir si la app se cierra'));
await A.evaluate(()=>__t.liveStop(true));
await ctx.close();
/* servidor caído: el link lo explica */
const ctx2=await b.newContext({viewport:{width:390,height:844}});await ctx2.route(/cdn\.jsdelivr\.net\/npm\/mqtt/,r=>r.fulfill({contentType:'application/javascript',body:FAKE}));await ctx2.addInitScript(noSri);
const C=await ctx2.newPage();await C.addInitScript(()=>{window.__mqttDown=true});await C.goto('http://localhost:8765/_test.html#live=abcdefghij.AAAAAAAAAAAAAAAAAAAAAA');await C.waitForTimeout(16500);
ok(/No se pudo conectar con el servicio en vivo|Sin conexión con el servicio en vivo/.test(await C.textContent('#lvInfo')),'servidor caído: «'+(await C.textContent('#lvInfo')).slice(0,50)+'»');
await ctx2.close();
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
