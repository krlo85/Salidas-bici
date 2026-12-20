/* Tiempo estimado según la pendiente (modelo físico, idea tomada del planificador Fogline): phyV / paceV en js/activities/pace.js.
   Sin salidas grabadas no hay ritmo aprendido, así que paceV usa el modelo físico. */
const E=(page,fn,arg)=>page.evaluate(fn,arg);
const kmh=(p,g,o)=>E(p,([g,o])=>{if(o){if(o.sport)__t.sport=o.sport;if(o.spd)document.querySelector('#fSpd').value=o.spd;if(o.kg!=null)__t.prof.kg=o.kg}return __t.phyV(g)*3.6},[g,o||null]);
module.exports=[
 {name:'ritmo: en plano da la velocidad en plano elegida (ruta, gravel y MTB)',run:async(p,t)=>{
   t.eq(await kmh(p,0,{sport:'ruta',spd:25}),25,0.3,'ruta a 25 km/h');
   t.eq(await kmh(p,0,{sport:'gravel',spd:18}),18,0.3,'gravel a 18 km/h');
   t.eq(await kmh(p,0,{sport:'mtb',spd:13}),13,0.3,'MTB a 13 km/h')}},
 {name:'ritmo: más lento cuanto más empinado; en subida coherente con lo que hace un ciclista',run:async(p,t)=>{
   const v=await E(p,()=>{__t.sport='ruta';document.querySelector('#fSpd').value=25;__t.prof.kg=75;return [0,2,5,8,12].map(g=>__t.phyV(g)*3.6)});
   for(let i=1;i<v.length;i++)t.ok(v[i]<v[i-1],`más lento a mayor pendiente: ${v.map(x=>x.toFixed(1)).join(' > ')}`);
   t.eq(v[2],10.5,2.5,'ruta al 5 %');t.eq(v[4],5.5,2,'ruta al 12 %')}},
 {name:'ritmo: en bajada más rápido que en plano, con tope por curvas (≤ 40 km/h en ruta) — antes daba como máximo 28 km/h',run:async(p,t)=>{
   const v=await E(p,()=>{__t.sport='ruta';document.querySelector('#fSpd').value=25;__t.prof.kg=75;__t.paceOn=false;return [-2,-5,-10].map(g=>__t.paceV(g)*3.6)});
   t.ok(v[1]>32,'bajada del 5 % sobre 32 km/h: '+v[1].toFixed(1));t.ok(v.every(x=>x<=40.1),'tope de 40 km/h: '+v.map(x=>x.toFixed(1)).join(', '));
   t.ok(v[2]<=v[1],'bajada del 10 % no más rápida que la del 5 % (más curvas y freno)');
   const m=await kmh(p,-8,{sport:'mtb',spd:13});t.ok(m<28,'MTB en bajada del 8 % más prudente: '+m.toFixed(1))}},
 {name:'ritmo: el peso del Perfil cuenta en subida (más peso, más lento)',run:async(p,t)=>{
   const a=await kmh(p,7,{sport:'ruta',spd:25,kg:60}),b=await kmh(p,7,{sport:'ruta',spd:25,kg:95});t.ok(b<a,`95 kg (${b.toFixed(1)}) más lento que 60 kg (${a.toFixed(1)}) al 7 %`)}},
 {name:'ritmo: la duración de la ruta (planHours) usa el modelo; ruta plana = distancia / velocidad en plano',run:async(p,t)=>{
   const h=await E(p,()=>{__t.sport='ruta';document.querySelector('#fSpd').value=25;const s=[];for(let i=0;i<=1000;i++)s.push({d:i*25,lat:-33.4,lng:-70.6,e:500});__t.samples=s;return __t.planHours()});
   t.eq(h,1,0.02,'25 km planos a 25 km/h = 1 h');
   const h2=await E(p,()=>{const s=[];for(let i=0;i<=1000;i++)s.push({d:i*25,lat:-33.4,lng:-70.6,e:500+Math.min(i,500)*25*.05-Math.max(0,i-500)*25*.05});__t.samples=s;return __t.planHours()});
   t.ok(h2>1.3&&h2<1.9,'12,5 km al 5 % de subida y 12,5 km de bajada: '+h2.toFixed(2)+' h')}},
];
