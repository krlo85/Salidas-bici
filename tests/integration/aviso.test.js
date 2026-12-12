/* El aviso (toast) se lee en modo claro y oscuro y no tapa la barra inferior */
const chk=async(p,t,tema)=>{await p.evaluate(tema=>{localStorage.setItem('salidas-bici-tema',tema)},tema);await p.reload();await p.waitForFunction(()=>window.__t&&__t.toast,null,{timeout:15000});
  await p.evaluate(()=>{__t.showTab('plan');__t.toast('La ruta ya termina en tu casa')});await p.waitForTimeout(400);
  const r=await p.evaluate(()=>{const el=document.querySelector('.toast'),cs=getComputedStyle(el),lum=c=>{const v=c.match(/\d+(\.\d+)?/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
    const a=lum(cs.color),b=lum(cs.backgroundColor),cr=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),tb=el.getBoundingClientRect(),nb=document.querySelector('.bnav').getBoundingClientRect();return {cr:+cr.toFixed(1),sobre:tb.bottom<=nb.top+1,txt:el.textContent}});
  t.ok(r.cr>=7,`contraste ${tema}: ${r.cr}:1`);t.ok(r.sobre,`no tapa la barra (${tema})`);t.eq(r.txt,'La ruta ya termina en tu casa')};
module.exports=[
 {name:'aviso legible y sobre la barra en modo claro',run:async(p,t)=>chk(p,t,'claro')},
 {name:'aviso legible y sobre la barra en modo oscuro',run:async(p,t)=>chk(p,t,'oscuro')},
];
