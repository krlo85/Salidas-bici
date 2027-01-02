/* Las pruebas no deben depender del servidor público de Overpass: cuando rechaza la consulta (sin cabecera CORS) el navegador lo anota
   como error de consola y fallan pruebas que no tienen que ver (PR #30, 2026-12-24). Aquí sus servidores «no existen», igual que sin
   señal; las respuestas simuladas con page.route siguen funcionando porque se atienden antes de salir a la red.
   Tampoco de Open-Meteo: si respondía, la altura real del terreno reemplazaba a la simulada y desaparecía la subida de rvinfo (PR #40, 2026-12-27).
   Lo cargan tests/lib/harness.js, tools/validate.js y tests/run.sh (node -r). */
const {chromium}=require('playwright');
const HOSTS=['overpass-api.de','overpass.kumi.systems','overpass.private.coffee','maps.mail.ru','api.open-meteo.com'];
if(!chromium.__sinOverpass){chromium.__sinOverpass=true;const real=chromium.launch.bind(chromium);
  /* detrás de un proxy el navegador no resuelve los nombres y la regla anterior no sirve (2027-01-02): se cortan también en cada contexto.
     Las respuestas simuladas con page.route tienen prioridad sobre estas */
  const cut=async c=>{await c.route(u=>HOSTS.includes(u.hostname),r=>r.abort());return c};
  chromium.launch=async(o={})=>{const b=await real({...o,args:[...(o.args||[]),'--host-resolver-rules='+HOSTS.map(h=>`MAP ${h} ~NOTFOUND`).join(',')]}),nc=b.newContext.bind(b),np=b.newPage.bind(b);
    b.newContext=async x=>cut(await nc(x));b.newPage=async x=>{const p=await np(x);await cut(p.context());return p};return b}}
