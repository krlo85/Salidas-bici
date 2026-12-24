/* Las pruebas no deben depender del servidor público de Overpass: cuando rechaza la consulta (sin cabecera CORS) el navegador lo anota
   como error de consola y fallan pruebas que no tienen que ver (PR #30, 2026-12-24). Aquí sus servidores «no existen», igual que sin
   señal; las respuestas simuladas con page.route siguen funcionando porque se atienden antes de salir a la red.
   Lo cargan tests/lib/harness.js, tools/validate.js y tests/run.sh (node -r). */
const {chromium}=require('playwright');
const HOSTS=['overpass-api.de','overpass.kumi.systems','overpass.private.coffee','maps.mail.ru'];
if(!chromium.__sinOverpass){chromium.__sinOverpass=true;const real=chromium.launch.bind(chromium);
  chromium.launch=(o={})=>real({...o,args:[...(o.args||[]),'--host-resolver-rules='+HOSTS.map(h=>`MAP ${h} ~NOTFOUND`).join(',')]})}
