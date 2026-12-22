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
await A.click('#bGo');await A.waitForTimeout(300);if(await A.isVisible('#goFree'))await A.click('#goFree');await A.waitForTimeout(800);
await A.click('#nMore');await A.waitForTimeout(200);await A.click('#nLive');await A.waitForTimeout(200);await A.click('#lvOn');await A.waitForFunction(()=>__t.live&&__t.live.c&&__t.live.c.connected,null,{timeout:10000}).catch(()=>{});await A.waitForTimeout(300);console.log('    aviso:',await A.textContent('#toast').catch(()=>''));
ok(/Conectado/.test(await A.textContent('#lvStat'))&&/esperando señal GPS/.test(await A.textContent('#lvStat')),'quien comparte ve el estado: «'+(await A.textContent('#lvStat')).split('.')[0]+'»');
ok(await A.evaluate(()=>__t.live.c&&true),'conexión creada');
await A.evaluate(()=>{for(let i=0;i<20;i++){window.__off+=1000;__t.onPos(-33.43+i*6/111320,-70.65,8,0,false,500)}});await A.waitForTimeout(400);
ok(/última ubicación enviada hace \d+ s/.test(await A.textContent('#lvStat')),'muestra cuándo envió la última ubicación');
/* «Enviar el link» deja elegir a quién (antes iba siempre al contacto de emergencia) y el texto no lleva código */
await A.evaluate(()=>{document.querySelector('#sosTel').value='+56 9 1234 5678';window.__shared=null;navigator.share=o=>{window.__shared=o;return Promise.resolve()};__t.liveUi()});
await A.click('#lvShare');await A.waitForTimeout(200);const sh=await A.evaluate(()=>window.__shared);
ok(sh&&/^Sígueme en vivo en mi salida en bici: http\S+#live=/.test(sh.text)&&!/</.test(sh.text),'«Enviar el link» abre el menú para elegir contacto, texto limpio: «'+(sh&&sh.text.slice(0,45))+'…»');
ok(await A.isVisible('#lvSos')&&/contacto de emergencia/.test(await A.textContent('#lvSos')),'«Enviar a mi contacto de emergencia» es un botón aparte');
const link=await A.evaluate(()=>__t.liveLink());ok(/#live=[\w-]+\.[\w-]+$/.test(link),'link: '+link.replace(/\.[\w-]+$/,'.…'));
/* quien mira: otro teléfono, con el reloj 10 min atrasado */
const B=await ctx.newPage();B.on('pageerror',e=>errs.push('quien mira: '+e.message));
await B.addInitScript(()=>{const real=Date.now.bind(Date);Date.now=()=>real()-600000});
await B.goto(link.replace(/^https?:\/\/[^#]+/,'http://localhost:8765/_test.html'));await B.waitForTimeout(1500);
let info=await B.textContent('#lvInfo');ok(/en vivo/.test(info)&&/actualizado hace \d+ s/.test(info)&&!/-/.test(info.match(/hace [^V]*/)[0]),'link abierto: «'+info.slice(0,60)+'»');
ok(!(await B.isVisible('#mRec')),'quien mira no ve «Grabación interrumpida» aunque haya una en ese teléfono');
ok(await B.evaluate(()=>!!document.querySelector('.lvme'))&&await B.isVisible('#lvCenter'),'marcador del ciclista y botón «Ver al ciclista»');
ok(/Velocidad/.test(info)&&/Recorrido/.test(info),'velocidad y recorrido');
/* sigue llegando en vivo */
await A.evaluate(()=>{for(let i=20;i<40;i++){window.__off+=1000;__t.onPos(-33.43+i*6/111320,-70.65,8,0,false,500)}});await A.waitForTimeout(600);
info=await B.textContent('#lvInfo');ok(/en vivo/.test(info)&&/hace [0-9] s/.test(info),'nueva posición llega en vivo: '+info.match(/actualizado hace \d+ s/));
await B.screenshot({path:OUT+'envivo-vista.png'});
/* tarjeta legible (captura del usuario: letras oscuras sobre fondo oscuro) */
const ct=await B.evaluate(()=>{const L=c=>{const m=c.match(/[\d.]+/g).map(Number).map(v=>/^color\(/.test(c)?v*255:v),f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
  const bg=L(getComputedStyle(document.querySelector('#lvCard')).backgroundColor);return Math.min(...[...document.querySelectorAll('#lvInfo b,#lvInfo small,.lvg span,.lvg i,#lvCard button')].filter(x=>x.offsetParent).map(x=>{const a=L(getComputedStyle(x).color);return (Math.max(a,bg)+.05)/(Math.min(a,bg)+.05)}))});
ok(ct>=4.5,'tarjeta del link legible (contraste mínimo '+ct.toFixed(1)+')');
ok(await A.evaluate(()=>/keepalive:120/.test(__t.mqttClient.toString())),'keepalive de 120 s (Android atrasa los relojes con la pantalla apagada)');
/* terminar: quien mira lo ve */
await A.evaluate(()=>__t.liveStop(true));await B.waitForTimeout(500);ok(/terminó/.test(await B.textContent('#lvInfo')),'al dejar de compartir: «La salida terminó»');
await ctx.close();
/* servidor caído: el link lo explica */
const ctx2=await b.newContext({viewport:{width:390,height:844}});await ctx2.route(/cdn\.jsdelivr\.net\/npm\/mqtt/,r=>r.fulfill({contentType:'application/javascript',body:FAKE}));await ctx2.addInitScript(noSri);
const C=await ctx2.newPage();await C.addInitScript(()=>{window.__mqttDown=true});await C.goto('http://localhost:8765/_test.html#live=abcdefghij.AAAAAAAAAAAAAAAAAAAAAA');await C.waitForTimeout(16500);
ok(/No se pudo conectar con el servicio en vivo|Sin conexión con el servicio en vivo/.test(await C.textContent('#lvInfo')),'servidor caído: «'+(await C.textContent('#lvInfo')).slice(0,50)+'»');
await ctx2.close();
}catch(e){console.log('Error',e.message)}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
