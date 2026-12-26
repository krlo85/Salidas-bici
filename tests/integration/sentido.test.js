/* Sentido de circulación en el mapa de la ficha: flechas que siguen el orden del recorrido y rótulos legibles en rutas circulares. */
const open=(p,rev,gap)=>p.evaluate(async([rev,gap])=>{let tr=[];for(let i=0;i<=400;i++){const a=i/400*(2*Math.PI-gap);tr.push([-33.40+0.08*Math.cos(a),-70.62+0.095*Math.sin(a),600+80*Math.sin(a)])}if(rev)tr.reverse();
  await __t.storeNow([{id:'c1',name:'Circular',date:'',time:'',sport:'ruta',done:false,km:57,up:300,wps:[],track:tr,seg:[],samples:[]}]);__t.viewRide('c1')},[rev,gap]);
/* cada flecha: ángulo dibujado contra la tangente del círculo en ese punto (sentido horario visto en el mapa) */
const arrows=p=>p.evaluate(()=>{const c=__t.rvMap.latLngToContainerPoint([-33.40,-70.62]),box=document.querySelector('#rvMap').getBoundingClientRect();
  return [...document.querySelectorAll('#rvMap .rarr')].map(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2-box.left-c.x,y=r.top+r.height/2-box.top-c.y,hor=(Math.atan2(x,-y)*180/Math.PI+90+360)%360,g=(+e.style.transform.match(/-?[\d.]+/)[0]+360)%360;return Math.round(((g-hor+540)%360)-180)})});
const pins=p=>p.$$eval('#rvMap .rvpin b',x=>x.map(e=>e.textContent));
module.exports=[
 {name:'ficha de una ruta circular: flechas en el sentido del recorrido y un solo rótulo INICIO · FIN',run:async(p,t)=>{await open(p,false,0.01);await p.waitForTimeout(1200);
   const a=await arrows(p);t.ok(a.length>=5,'flechas: '+a.length);t.ok(a.every(d=>Math.abs(d)<25),'siguen el recorrido: '+a.join());t.eq(await pins(p),['INICIO · FIN'],0,'rótulo único');
   await p.evaluate(()=>__t.rvMap.setView([-33.32,-70.62],17,{animate:false}));await p.waitForTimeout(400);t.eq((await pins(p)).sort(),['FIN','INICIO'],0,'al acercar se separan')}},
 {name:'la misma ruta al revés: las flechas apuntan al otro lado',run:async(p,t)=>{await open(p,true,0.01);await p.waitForTimeout(1200);const a=await arrows(p);t.ok(a.length>=5&&a.every(d=>Math.abs(d)>155),'al revés: '+a.join())}},
 {name:'ruta de ida: INICIO y FIN separados',run:async(p,t)=>{await open(p,false,Math.PI);await p.waitForTimeout(1200);t.eq(await pins(p),['INICIO','FIN'],0,'rótulos')}},
];
