/* Arnés mínimo de pruebas (sin dependencias propias: usa Playwright ya instalado).
   Cada archivo de prueba exporta una lista de casos {name, run(page, t)} que se ejecutan en una página nueva y limpia
   (contexto aislado: IndexedDB y localStorage vacíos, nunca los datos reales del usuario).
   t.eq(real, esperado, tolerancia), t.ok(cond, msg), t.skip(motivo). */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const URL_='http://localhost:8765/_test.html';
class Fail extends Error{}class Skip extends Error{}
const mkT=()=>({checks:0,
  eq(a,b,tol,msg){this.checks++;const ok=typeof b==='number'&&typeof a==='number'?Math.abs(a-b)<=(tol||0):JSON.stringify(a)===JSON.stringify(b);if(!ok)throw new Fail(`${msg?msg+': ':''}esperado ${JSON.stringify(b)}${tol?' ±'+tol:''}, obtenido ${JSON.stringify(a)}`)},
  ok(c,msg){this.checks++;if(!c)throw new Fail(msg||'condición falsa')},
  skip(m){throw new Skip(m)}});
async function newPage(browser,setup){const ctx=await browser.newContext({viewport:{width:390,height:844}});const page=await ctx.newPage();const errs=[];
  page.on('pageerror',e=>errs.push(e.message+' @ '+String(e.stack||'').split('\n').slice(1,4).map(x=>x.trim().replace(/https?:\/\/[^ )]*\//,'')).join(' < ')));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::|ERR_/.test(m.text()))errs.push('console: '+m.text())});
  await page.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;localStorage.setItem('salidas-bici-tema','claro')});
  await page.coverage.startJSCoverage({resetOnNavigation:false});
  if(process.env.OFM_MOCK)await page.route('https://tiles.openfreemap.org/**',r=>{const u=r.request().url();if(/\/styles\//.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',sprite:'https://tiles.openfreemap.org/sprites/ofm',sources:{openmaptiles:{type:'vector',tiles:['https://tiles.openfreemap.org/planet/{z}/{x}/{y}.pbf'],maxzoom:14}},layers:[{id:'bg',type:'background',paint:{'background-color':'#eee'}},{id:'road',type:'line',source:'openmaptiles','source-layer':'transportation',paint:{'line-color':'#999'}},{id:'lbl',type:'symbol',source:'openmaptiles','source-layer':'place',layout:{'text-field':'{name}','text-font':['Noto Sans Regular']}}]})});return r.fulfill({status:404,body:''})});
  if(setup)await setup(page);
  await page.goto(URL_);await page.waitForFunction(()=>window.__t&&document.querySelector('.bnav'),null,{timeout:15000});await page.waitForTimeout(500);return {ctx,page,errs}}
/* bytes del script principal ejecutados (cobertura de bloques de V8) */
function covMark(entries,acc){for(const e of entries){if(!e.source||e.source.length<100000)continue;const n=e.source.length;let m=acc.get(e.source.length);if(!m){m=new Uint8Array(n);acc.set(n,m)}
  const cnt=new Int32Array(n).fill(-1);for(const f of e.functions)for(const r of f.ranges)cnt.fill(r.count,r.startOffset,Math.min(n,r.endOffset));for(let i=0;i<n;i++)if(cnt[i]>0)m[i]=1}}
async function runFiles(files,label){const browser=await chromium.launch(),res=[],acc=new Map();
  for(const f of files){const cases=require(path.resolve(f)),suite=path.relative(path.join(__dirname,'..'),f).replace(/\.js$/,'');
    for(const c of cases){const t0=Date.now();const {ctx,page,errs}=await newPage(browser,c.setup);const t=mkT();let st='ok',msg='';
      try{await c.run(page,t);if(errs.length){st='fallo';msg='errores de JavaScript: '+errs.join(' | ')}}catch(e){if(e instanceof Skip){st='pendiente';msg=e.message}else{st='fallo';msg=e.message.split('\n')[0]}}
      try{covMark(await page.coverage.stopJSCoverage(),acc)}catch(e){}await ctx.close();
      res.push({suite,name:c.name,status:st,msg,checks:t.checks,ms:Date.now()-t0});console.log(`${st==='ok'?'✓':st==='pendiente'?'○':'✗'} [${suite}] ${c.name}${msg?' — '+msg:''}`)}}
  await browser.close();let cov=null;for(const m of acc.values()){const c=m.reduce((a,b)=>a+b,0);cov={covered:c,total:m.length,pct:+(c/m.length*100).toFixed(1)}}
  return {label,results:res,coverage:cov}}
module.exports={runFiles};
if(require.main===module){const dirs=process.argv.slice(2).length?process.argv.slice(2):['unit','integration','gps'];
  const files=dirs.flatMap(d=>{const p=path.join(__dirname,'..',d);return fs.existsSync(p)?fs.readdirSync(p).filter(x=>x.endsWith('.test.js')).sort().map(x=>path.join(p,x)):[]});
  runFiles(files,dirs.join('+')).then(o=>{const out=path.join(__dirname,'..','out');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'results-funcionales.json'),JSON.stringify(o,null,1));
    const f=o.results.filter(r=>r.status==='fallo').length;console.log(`\n${o.results.length} casos · ${o.results.filter(r=>r.status==='ok').length} OK · ${f} fallidos · ${o.results.filter(r=>r.status==='pendiente').length} pendientes · cobertura ${o.coverage?o.coverage.pct+' %':'no calculada'}`);process.exit(f?1:0)})}
