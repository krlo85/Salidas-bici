/* «Integración y copiloto» (docs/COPILOTO.md, etapa D/G), por el camino real en claro y oscuro:
   Ajustes → «Integración y copiloto»: estado de GPS, voz, audífonos (dice que el teléfono no lo informa), sensores, BSC200,
   sincronización, energía y último error; «Copiar diagnóstico» copia un texto sin ubicación; «Abrir Conectividad de dispositivos»
   abre la pantalla del BSC200; durante una salida el GPS muestra la señal real. */
const OUT=require('path').join(__dirname,'..','out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)errs.push('paso: '+m)};
for(const theme of ['claro','oscuro']){console.log('Tema',theme);
try{const ctx=await b.newContext({viewport:{width:390,height:844}});await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'http://localhost:8765'});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(t=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema',t)},theme);
await p.goto('http://localhost:8765/_test.html');await p.waitForTimeout(1200);
const rows=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#icStat .icrow')].map(r=>[r.dataset.ic,{v:r.querySelector('span').textContent,s:r.querySelector('small').textContent,bad:r.classList.contains('bad')}])));
await p.click('.bnav [data-tab=mine]');await p.click('#bSet');await p.waitForTimeout(300);
await p.click('#rowIc summary');await p.waitForTimeout(500);
let R=await rows();ok(Object.keys(R).join(',')==='gps,voz,aud,sens,bsc,sync,en,err','8 filas: '+Object.keys(R).join(', '));
ok(/En reposo/.test(R.gps.v)&&/se enciende al navegar/.test(R.gps.s),'GPS en reposo fuera de una salida');
ok(/Lista/.test(R.voz.v)&&/volumen 100 %, giros a 160 m/.test(R.voz.s),'voz lista con su configuración: '+R.voz.s);
ok(/no lo informa/.test(R.aud.v),'audífonos: no se inventa el estado');
ok(/Ninguno conectado|No disponible/.test(R.sens.v),'sensores: '+R.sens.v);
ok(/Sin conexión/.test(R.bsc.v)&&/nunca conectado/.test(R.bsc.s)&&/graba por su cuenta/.test(R.bsc.s),'BSC200: '+R.bsc.v+' · '+R.bsc.s);
ok(/Normal/.test(R.en.v),'energía: '+R.en.v);ok(R.err.v==='Ninguno'&&!R.err.bad,'sin errores');
ok(/GPS|En reposo/.test(await p.textContent('#ssIc')),'resumen en la fila: '+await p.textContent('#ssIc'));
/* contraste de las filas */
const ctr=await p.evaluate(()=>{const L=c=>{const m=c.match(/[\d.]+/g).map(Number).map(v=>/^color\(/.test(c)?v*255:v),f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
  const bg=L(getComputedStyle(document.querySelector('#icStat .icrow')).backgroundColor);return Math.min(...[...document.querySelectorAll('#icStat .icrow small,#icStat .icrow span')].map(x=>{const a=L(getComputedStyle(x).color);return (Math.max(a,bg)+.05)/(Math.min(a,bg)+.05)}))});
ok(ctr>=4.5,'texto legible (contraste mínimo '+ctr.toFixed(1)+')');
await p.locator('#icStat').scrollIntoViewIfNeeded();await p.screenshot({path:OUT+`integ-${theme}.png`});
/* un error de conexión reciente se marca */
await p.evaluate(()=>{__t.DV.lastErr={t:Date.now()-60000,msg:'El BSC200 no respondió'}});await p.click('#icRef');await p.waitForTimeout(300);
R=await rows();ok(R.err.bad&&/no respondió/.test(R.err.s),'último error marcado: '+R.err.s);
{const ctr2=await p.evaluate(()=>{const L=c=>{const m=c.match(/[\d.]+/g).map(Number).map(v=>/^color\(/.test(c)?v*255:v),f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};const r=document.querySelector('.icrow.bad'),a=L(getComputedStyle(r.querySelector('span')).color),c=L(getComputedStyle(r).backgroundColor);return (Math.max(a,c)+.05)/(Math.min(a,c)+.05)});ok(ctr2>=4.5,'error en rojo legible ('+ctr2.toFixed(1)+')')}
/* copiar diagnóstico */
await p.click('#icCopy');await p.waitForTimeout(400);const clip=await p.evaluate(()=>navigator.clipboard.readText());
ok(/diagnóstico del copiloto/.test(clip)&&/Ciclocomputador BSC200: Sin conexión/.test(clip)&&/Último error/.test(clip)&&!/-33\.|-70\./.test(clip)&&!/<[a-z]/.test(clip),'«Copiar diagnóstico»: texto sin ubicación ni etiquetas ('+clip.split('\n').length+' líneas)');
/* abrir Conectividad de dispositivos */
await p.click('#icDev');await p.waitForTimeout(300);ok(await p.isVisible('#dvw'),'abre Conectividad de dispositivos');await p.evaluate(()=>{document.querySelector('#dvw').hidden=true});
/* durante una salida, el GPS real */
if(theme==='claro'){await p.evaluate(()=>{__t.startNav(true)});await p.waitForTimeout(600);
  await p.evaluate(()=>{for(let i=0;i<5;i++){window.__off+=1000;__t.onPos(-33.43+i*6/111320,-70.65,8,0,false,500)}});
  const R2=await p.evaluate(async()=>{const D=await __t.icData();return D.find(x=>x.k==='gps')});ok(R2.v==='Con señal'&&/última posición hace 0 s/.test(R2.s),'en la salida: '+R2.v+' · '+R2.s);
  await p.evaluate(()=>{window.__off+=30000});const R3=await p.evaluate(async()=>(await __t.icData()).find(x=>x.k==='gps').v);ok(R3==='Sin señal','30 s sin posición: '+R3);
  await p.evaluate(()=>__t.stopNav&&__t.stopNav())}
await ctx.close()}catch(e){console.log('Error',e.message)}}
console.log(errs.length?'ERRORES '+JSON.stringify(errs):'errores []');await b.close()})();
