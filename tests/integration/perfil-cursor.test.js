/* Arrastrar el dedo sobre el perfil (pantalla completa) mueve el punto en el mapa; toque simulado con CDP */
const open=async p=>{await p.evaluate(async()=>{const tr=[];for(let i=0;i<300;i++){const f=i/299;tr.push([-33.44+f*0.1,-70.65+f*0.25,500+Math.sin(f*Math.PI)*1300])}const sm=tr.map((q,i)=>({d:i*84000/299,e:q[2],lat:q[0],lng:q[1]}));
  await __t.storeNow([{id:'r1',name:'Farellones',date:'',time:'',sport:'ruta',done:false,km:84,up:1410,wps:[],track:tr,seg:[],samples:sm}]);__t.viewRide('r1')});await p.waitForTimeout(1200);await p.click('#rvFull');await p.waitForTimeout(600)};
const dot=p=>p.evaluate(()=>{let v=null;__t.rvMap.eachLayer(l=>{if(l.getLatLng&&l.options&&l.options.radius&&l.options.color!=='#fff'&&!l.options.interactive===false)v=l.getLatLng().lat});const c=[];__t.rvMap.eachLayer(l=>{if(l.getLatLng&&l.options&&l.options.radius)c.push(+l.getLatLng().lat.toFixed(4))});return c});
module.exports=[
 {name:'gráfico de la ficha: un toque o deslizar no abre el detalle; el doble toque sí (pedido 2026-12-20)',run:async(p,t)=>{
   await p.evaluate(async()=>{const tr=[];for(let i=0;i<300;i++){const f=i/299;tr.push([-33.44+f*0.1,-70.65+f*0.25,500+Math.sin(f*Math.PI)*1300])}const sm=tr.map((q,i)=>({d:i*84000/299,e:q[2],lat:q[0],lng:q[1]}));
     await __t.storeNow([{id:'r1',name:'Farellones',date:'',time:'',sport:'ruta',done:false,km:84,up:1410,wps:[],track:tr,seg:[],samples:sm}]);__t.viewRide('r1')});await p.waitForTimeout(1200);
   const el=await p.$('#rvBody svg[data-k]');t.ok(!!el,'gráfico en la ficha');await el.scrollIntoViewIfNeeded();const bb=await el.boundingBox();
   const full=()=>p.evaluate(()=>document.querySelector('#rv').classList.contains('full'));
   const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
   const tap=async(x,y)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
   const x=bb.x+bb.width/2,y=bb.y+bb.height/2;
   await tap(x,y);await p.waitForTimeout(600);t.eq(await full(),false,0,'un toque no abre el detalle');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*12}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await p.waitForTimeout(100);await tap(x,y);await p.waitForTimeout(500);t.eq(await full(),false,0,'deslizar y luego un toque no lo abre');
   await p.waitForTimeout(500);await tap(x,y);await p.waitForTimeout(120);await tap(x,y);await p.waitForTimeout(500);t.eq(await full(),true,0,'doble toque abre el detalle')}},
 {name:'perfil a pantalla completa: arrastre con el dedo (con desvío vertical) mueve el punto y queda al soltar',run:async(p,t)=>{await open(p);
   const bb=await (await p.$('#rvChart')).boundingBox();t.ok(bb&&bb.width>100,'gráfico visible');const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
   const base=(await dot(p)).length,y=bb.y+bb.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bb.x+bb.width*0.1,y}]});
   for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bb.x+bb.width*(0.1+i*0.03),y:y+i*2}]});await p.waitForTimeout(25)}
   const mid=await dot(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(200);const after=await dot(p);
   t.eq(mid.length,base+1,0,'aparece el punto al arrastrar');t.ok(mid[mid.length-1]>-33.44&&mid[mid.length-1]<-33.38,'punto cerca del 40 %: '+mid[mid.length-1]);t.eq(after.length,base+1,0,'el punto queda al soltar');
   t.eq(await p.evaluate(()=>String(getSelection())),'',0,'sin texto seleccionado')}},
 {name:'ruta planificada: tras ver la ficha de una subida (y pasar a otra), el perfil sigue moviendo el punto en el mapa de la ruta',run:async(p,t)=>{
   await p.evaluate(async()=>{const tr=[];for(let i=0;i<600;i++){const f=i/599;tr.push([-33.44+f*0.1,-70.65+f*0.25,500+(i<200?0:i<300?(i-200)*4:i<400?(400-i)*4:i<500?(i-400)*4:400)])}const sm=tr.map((q,i)=>({d:i*30000/599,e:q[2],lat:q[0],lng:q[1]}));
     await __t.storeNow([{id:'r1',name:'Dos subidas',date:'',time:'',sport:'ruta',done:false,km:30,up:800,wps:[],track:tr,seg:[],samples:sm}]);__t.viewRide('r1')});await p.waitForTimeout(1000);await p.click('#rvFull');await p.waitForTimeout(500);
   /* desliza el perfil hasta f del ancho; devuelve el km leído y el que corresponde al punto del mapa */
   const at=async f=>{const b=await (await p.$('#rvChart')).boundingBox();await p.mouse.move(b.x+40+(b.width-48)*f,b.y+b.height/2);await p.waitForTimeout(80);return p.evaluate(()=>{const S=__t.rvMap._cm.getLatLng(),on=__t.rvMap.hasLayer(__t.rvMap._cm);return [on,+((S.lat+33.44)/0.1*30).toFixed(1),document.querySelector('#rvChart').closest('.ch').querySelector('small').textContent]})};
   const ok=(r,km,m)=>t.ok(r[0]&&Math.abs(r[1]-km)<.4,m+': '+r);
   ok(await at(.45),13.5,'antes');await p.click('#rvPan [data-clpop]');await p.waitForSelector('#clMap .leaflet-pane',{state:'attached'});await p.waitForTimeout(400);
   await p.click('#clNext');await p.waitForTimeout(400);
   /* el punto de la ficha se mueve en el mapa de la ficha */
   const c=await (await p.$('#clPr')).boundingBox();await p.mouse.move(c.x+c.width/2,c.y+c.height/2);await p.waitForTimeout(80);t.eq(await p.evaluate(()=>{let n=0;__t.clMap.eachLayer(l=>{if(l.options&&l.options.fillColor==='#3fb6ff')n++});return n}),1,0,'punto en el mapa de la subida');
   await p.click('#clBack');await p.waitForTimeout(200);ok(await at(.2),6,'después, al 20 %');ok(await at(.8),24,'después, al 80 %')}},
];
