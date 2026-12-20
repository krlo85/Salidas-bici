#!/usr/bin/env node
/* Arma la app publicable a partir de la plantilla index.html y de los módulos de css/ y js/.
   Uso: node tools/build.js <salida.html> [--test]
   · Cada <link rel="stylesheet" href="css/…"> se reemplaza por su <style> (mismo orden y posición).
   · Las etiquetas <script src="js/…"> consecutivas se unen en UN solo <script> envuelto en un bloque { … },
     igual que el script original: así no se ejecutan tareas pendientes entre un módulo y otro y el ámbito es el mismo.
   · --test agrega window.__t, un acceso de solo pruebas a los nombres internos (nunca en producción).
   Sin dependencias: solo Node. */
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),out=process.argv[2],test=process.argv.includes('--test');
if(!out){console.error('Uso: node tools/build.js <salida.html> [--test]');process.exit(1)}
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const read=f=>{const p=path.join(root,f);if(!fs.existsSync(p)){console.error('Falta '+f);process.exit(1)}return fs.readFileSync(p,'utf8')};
let nCss=0;
html=html.replace(/<link rel="stylesheet" href="(css\/[^"?]+)(?:\?[^"]*)?"(?: data-id="([^"]+)")?>/g,(m,f,id)=>{nCss++;return `<style${id?` id="${id}"`:''}>\n${read(f).replace(/\n$/,'')}\n</style>`});
const re=/(?:<script src="js\/[^"]+"><\/script>\n?)+/g,blocks=html.match(re)||[];
if(blocks.length!==1){console.error('Se esperaba un solo grupo de <script src="js/…">, hay '+blocks.length);process.exit(1)}
const files=[...blocks[0].matchAll(/<script src="(js\/[^"?]+)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
const js=files.map(f=>read(f).replace(/\n$/,'')).join('\n');
const hook=test?"\nwindow.__t=new Proxy({},{get:(_,k)=>eval(String(k)),set:(_,k,v)=>{window.__tv=v;eval(String(k)+'=window.__tv');return true}});":'';
/* clave pública de Mapbox (pk.): del secreto MAPBOX_PK (GitHub Actions) o del archivo local .mapbox-pk (no se sube);
   las pruebas usan una de mentira. Nunca una clave secreta sk. */
let pk=(process.env.MAPBOX_PK||'').trim();if(!pk){try{pk=fs.readFileSync(path.join(root,'.mapbox-pk'),'utf8').trim()}catch(e){}}
if(test)pk='pk.prueba';if(pk&&!/^pk\.[\w.-]+$/.test(pk)){console.error('MAPBOX_PK no es una clave pública pk.');process.exit(1)}
const js2=js.split('__MAPBOX_PK__').join(pk||'__MAPBOX_PK__');
html=html.replace(blocks[0],()=>`<script>\n{\n${js2}${hook}\n}\n</script>\n`);
fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,html);
console.log(`index armado: ${files.length} módulos JS, ${nCss} hojas CSS → ${out}${test?' (con acceso de pruebas)':''}`);
