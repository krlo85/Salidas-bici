/* El encabezado de la app y los iconos de Android usan el mismo dibujo (tools/icons.js): al cambiar el icono, el de adentro había quedado con el anterior. */
const fs=require('fs'),path=require('path');
module.exports=[{name:'icono del encabezado: el mismo dibujo y colores que el icono de Android',run:async(page,t)=>{
  const x=fs.readFileSync(path.join(__dirname,'../../android/res/drawable/ic_cadencia.xml'),'utf8');
  const want=[...x.matchAll(/pathData="([^"]+)" android:strokeColor="([^"]+)"/g)].map(m=>m[1]+' '+m[2]);
  const got=await page.evaluate(()=>[...document.querySelectorAll('.top svg:first-child path[stroke]')].slice(0,8).map(p=>p.getAttribute('d')+' '+p.getAttribute('stroke')));
  t.eq(want.length,8,0,'radios en Android');t.ok(JSON.stringify(got)===JSON.stringify(want),'encabezado distinto del icono: '+got[0]);}}];
