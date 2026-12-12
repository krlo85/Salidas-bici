#!/usr/bin/env node
/* Validación previa a publicar (docs/RELEASE_CHECKLIST.md). Sin dependencias propias: Node + Playwright/Chromium.
   Uso: node tools/validate.js [--rapido]   (--rapido omite la regresión de pantallas, la parte más lenta)
   Escribe tests/out/quality.json, quality.md y quality.html. Termina con código 1 si algo falla. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'tests','out'),rapido=process.argv.includes('--rapido');fs.mkdirSync(out,{recursive:true});
const R={fecha:new Date().toISOString(),commit:'',rama:'',pasos:[],funcionales:null,regresion:[],cobertura:null,android:'no ejecutada en esta validación (la compila GitHub Actions: workflow «App Android»)',web:''};
const sh=c=>cp.execSync(c,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
try{R.commit=sh('git rev-parse --short HEAD');R.rama=sh('git rev-parse --abbrev-ref HEAD');const d=sh('git status --porcelain');if(d)R.commit+=' (+ cambios sin guardar)'}catch(e){R.commit='desconocido'}
const paso=(n,ok,det)=>{R.pasos.push({paso:n,ok,det:det||''});console.log(`${ok?'✓':'✗'} ${n}${det?' — '+det:''}`)};
// 1. integridad: archivos referenciados existen y no hay módulos huérfanos
{const html=fs.readFileSync(path.join(root,'index.html'),'utf8');const refs=[...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)/g)].map(m=>m[1]);
 const falta=refs.filter(f=>!fs.existsSync(path.join(root,f)));const walk=d=>fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
 const huerf=[...walk('js'),...walk('css')].filter(f=>!refs.includes(f));paso('Integridad del proyecto',!falta.length&&!huerf.length,falta.length?'faltan: '+falta.join(', '):huerf.length?'sin referenciar: '+huerf.join(', '):`${refs.length} archivos referenciados`)}
// 2. sintaxis de cada módulo y del armado
{let bad=[];for(const f of fs.readdirSync(path.join(root,'js'),{recursive:true}).filter(f=>f.endsWith('.js'))){try{sh(`node --check "js/${f}"`)}catch(e){bad.push(f)}}
 try{sh('node tools/build.js _prod.html');sh('node tools/build.js _test.html --test');const h=fs.readFileSync(path.join(root,'_prod.html'),'utf8');const m=h.match(/<script>\n\{[\s\S]*?\n\}\n<\/script>/);new Function(m[0].slice(8,-9))}catch(e){bad.push('armado: '+e.message.split('\n')[0])}
 paso('Sintaxis JavaScript',!bad.length,bad.length?bad.join(', '):fs.readdirSync(path.join(root,'js'),{recursive:true}).filter(f=>f.endsWith('.js')).length+' módulos y el armado');R.web=bad.length?'falló':'armado correcto (_prod.html)'}
// 3. dependencias: Playwright disponible
{let ok=true;try{require.resolve('playwright')}catch(e){ok=false}paso('Dependencias de prueba',ok,ok?'Playwright '+require('playwright/package.json').version:'falta Playwright: npm i playwright && npx playwright install chromium')
 if(!ok){fin();process.exit(1)}}
// 4-7. pruebas
const srv=cp.spawn('python3',['-m','http.server','8765'],{cwd:root,stdio:'ignore'});
(async()=>{await new Promise(r=>setTimeout(r,1000));
 try{const {runFiles}=require(path.join(root,'tests','lib','harness.js'));const files=['unit','integration','gps'].flatMap(d=>{const p=path.join(root,'tests',d);return fs.existsSync(p)?fs.readdirSync(p).filter(x=>x.endsWith('.test.js')).sort().map(x=>path.join(p,x)):[]});
   const o=await runFiles(files,'funcionales');R.funcionales=o.results;R.cobertura=o.coverage;const f=o.results.filter(r=>r.status==='fallo');paso('Pruebas unitarias, de integración y de GPS',!f.length,`${o.results.filter(r=>r.status==='ok').length} OK, ${f.length} fallidas, ${o.results.filter(r=>r.status==='pendiente').length} pendientes`)}
 catch(e){paso('Pruebas unitarias, de integración y de GPS',false,e.message)}
 if(!rapido){const L=fs.readdirSync(path.join(root,'tests','e2e')).filter(x=>x.endsWith('.js')).map(x=>x.replace(/\.js$/,'')).sort();
   for(const t of L){let o='';try{o=cp.execSync(`timeout 300 node tests/e2e/${t}.js`,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']})}catch(e){o=(e.stdout||'')+(e.stderr||'')+' Error'}
     const fail=/Error|ERRORES \["|errores \["/.test(o);R.regresion.push({prueba:t,ok:!fail,det:fail?(o.split('\n').find(l=>/Error|ERRORES|errores/.test(l))||'').slice(0,200):''});console.log(`${fail?'✗':'✓'} regresión ${t}`);if(fail)console.log(o.split('\n').filter(l=>/Error|ERRORES|errores|at /.test(l)).slice(0,8).join('\n'))}
   const f=R.regresion.filter(r=>!r.ok);paso('Regresión de pantallas y flujos (e2e)',!f.length,`${R.regresion.length-f.length} de ${R.regresion.length}`)}
 else paso('Regresión de pantallas y flujos (e2e)',true,'omitida (--rapido)');
 srv.kill();fin();process.exit(R.pasos.every(p=>p.ok)?0:1)})();
function fin(){const F=R.funcionales||[],cnt=s=>F.filter(r=>r.status===s).length,ok=R.pasos.every(p=>p.ok);
 const tot=F.length+R.regresion.length,apr=cnt('ok')+R.regresion.filter(r=>r.ok).length,fal=cnt('fallo')+R.regresion.filter(r=>!r.ok).length;
 R.resumen={resultado:ok?'APROBADA (validación automática)':'CON FALLAS',total:tot,aprobadas:apr,fallidas:fal,pendientes:cnt('pendiente')};
 fs.writeFileSync(path.join(out,'quality.json'),JSON.stringify(R,null,1));
 const md=`# Informe de calidad BiciCleteam\n\n- Fecha: ${R.fecha}\n- Código: \`${R.commit}\` (rama ${R.rama})\n- Resultado: **${R.resumen.resultado}**\n- Pruebas: ${tot} ejecutadas · ${apr} aprobadas · ${fal} fallidas · ${R.resumen.pendientes} pendientes\n- Cobertura (bytes del script principal ejecutados por las pruebas funcionales): ${R.cobertura?R.cobertura.pct+' %':'no calculada'}\n- Compilación web: ${R.web}\n- Compilación Android: ${R.android}\n- Validación en dispositivo real: **pendiente** (manual)\n\n## Pasos\n${R.pasos.map(p=>`- ${p.ok?'✓':'✗'} ${p.paso}${p.det?' — '+p.det:''}`).join('\n')}\n\n## Pruebas funcionales\n| Estado | Suite | Caso | Detalle |\n|---|---|---|---|\n${F.map(r=>`| ${r.status==='ok'?'✓':r.status==='pendiente'?'○ pendiente':'✗ falla'} | ${r.suite} | ${r.name} | ${(r.msg||'').replace(/\|/g,'/')} |`).join('\n')}\n\n## Regresión e2e\n${R.regresion.length?R.regresion.map(r=>`- ${r.ok?'✓':'✗'} ${r.prueba}${r.det?' — '+r.det:''}`).join('\n'):'- no ejecutada'}\n`;
 fs.writeFileSync(path.join(out,'quality.md'),md);
 const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 fs.writeFileSync(path.join(out,'quality.html'),`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Calidad BiciCleteam</title><style>body{font:15px system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#15181d}h1{font-size:22px}.k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.k div{border:1px solid #e1e4e9;border-radius:12px;padding:10px}.k b{display:block;font-size:24px}.ok{color:#1f8f4e}.bad{color:#c62828}.pend{color:#b7791f}table{border-collapse:collapse;width:100%;font-size:13.5px}td,th{border-bottom:1px solid #e1e4e9;padding:6px;text-align:left;vertical-align:top}</style>
<h1>Estado de calidad · <span class="${ok?'ok':'bad'}">${esc(R.resumen.resultado)}</span></h1><p>${esc(R.fecha)} · código <code>${esc(R.commit)}</code> · rama ${esc(R.rama)}</p>
<div class="k"><div>Ejecutadas<b>${tot}</b></div><div>Aprobadas<b class="ok">${apr}</b></div><div>Fallidas<b class="${fal?'bad':''}">${fal}</b></div><div>Pendientes<b class="pend">${R.resumen.pendientes}</b></div><div>Cobertura<b>${R.cobertura?R.cobertura.pct+' %':'—'}</b></div></div>
<h2>Pasos</h2><ul>${R.pasos.map(p=>`<li class="${p.ok?'ok':'bad'}">${p.ok?'✓':'✗'} ${esc(p.paso)} <small>${esc(p.det)}</small></li>`).join('')}<li>Compilación Android: ${esc(R.android)}</li><li class="pend">Validación en dispositivo real: pendiente (manual)</li></ul>
<h2>Pruebas funcionales</h2><table><tr><th>Estado</th><th>Suite</th><th>Caso</th><th>Detalle</th></tr>${F.map(r=>`<tr><td class="${r.status==='ok'?'ok':r.status==='pendiente'?'pend':'bad'}">${r.status}</td><td>${esc(r.suite)}</td><td>${esc(r.name)}</td><td>${esc(r.msg)}</td></tr>`).join('')}</table>
<h2>Regresión</h2><ul>${R.regresion.map(r=>`<li class="${r.ok?'ok':'bad'}">${r.ok?'✓':'✗'} ${esc(r.prueba)} ${esc(r.det)}</li>`).join('')||'<li>no ejecutada</li>'}</ul>`);
 console.log(`\nInforme: tests/out/quality.md · quality.html · quality.json — ${R.resumen.resultado}`)}
