/* Etapa C de Performance 2027: «Volviste a la ruta», bajadas, «Continúa recto» y cuánto habla la voz */
/* ruta: 3 km llano, 1,5 km al 6 %, 200 m llano, 2 km al −5 %, 300 m llano, 300 m al −6 % (corta), 3 km llano, giro de 90° y 2,7 km llano */
const ruta=p=>p.evaluate(async()=>{const tr=[];let la=-33.5,ln=-70.6,e=500;const st=20,A=1/111320,B=1/(111320*Math.cos(la*Math.PI/180));
  const go=(L,g,dir)=>{for(let x=0;x<L;x+=st){if(dir==='N')la+=st*A;else ln+=st*B;e+=g/100*st;tr.push([+la.toFixed(6),+ln.toFixed(6),Math.round(e*10)/10])}};
  tr.push([la,ln,e]);go(3000,0,'N');go(1500,6,'N');go(200,0,'N');go(2000,-5,'N');go(300,0,'N');go(900,0,'N');go(300,-6,'N');go(3000,0,'N');go(2700,0,'E');
  let d=0;const sm=tr.map((q,i)=>{if(i)d+=__t.hav(tr[i-1],q);return {d,lat:q[0],lng:q[1],e:q[2]}});
  await __t.storeNow([{id:'r1',name:'Ruta',date:'',time:'',sport:'ruta',spd:25,done:false,km:d/1000,up:90,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:la,lng:ln,name:''}],imported:true,track:tr,seg:[],samples:sm}]);
  __t.openRide('r1')});
const anda=(p,freq,mute)=>p.evaluate(({freq,mute})=>{const T=window.__t;T.vzSave({...T.vzCfg(),freq,mute:mute||{}});const S=[];
  /* lo que realmente se diría en voz alta, con los filtros de la app */
  T.say=t=>{if(T.vzOk(t))S.push([Math.round(T.nav.d),t])};if(T.nav)T.stopNav();T.startNav();
  T.track.forEach((q,i)=>{if(i%2===0)T.onPos(q[0],q[1],7,null,true,q[2],5)});return S},{freq,mute});
const con=(S,r)=>S.filter(x=>r.test(x[1]));const L=S=>S.map(x=>x.join(' m: ')).join(' | ');
module.exports=[
 {name:'navegación: avisa la bajada una sola vez, después de la cima, con su largo y pendiente reales',run:async(p,t)=>{await ruta(p);await p.waitForTimeout(300);
   const S=await anda(p,'normal'),B=con(S,/empieza una bajada|Comienza una bajada/),top=con(S,/Cima|Coronaste/)[0];
   t.eq(B.length,1,0,'una bajada (la corta no): '+L(B));const m=B[0][1].match(/bajada: ([\d,]+) (kilómetros|metros) al ([\d,]+)/),km=+m[1].replace(',','.'),g=+m[3].replace(',','.');
   t.ok(km>=1.8&&km<=2.3&&g>=4.3&&g<=5.1,'≈ 2 km al 5 %: '+B[0][1]);t.ok(top&&B[0][0]>=top[0]+30&&await p.evaluate(x=>!__t.sayUrgent(x),B[0][1])&&B[0][0]<4900,'después de la cima: '+L([top,B[0]]));
   t.eq(con(S,/Continúa recto/).length,0,0,'en normal no dice «Continúa recto»');
   const M=await anda(p,'normal',{down:true});t.eq(con(M,/bajada/).length,0,0,'silenciar «Bajadas» la calla');t.ok(con(M,/subida/).length>0,'y no toca las subidas')}},
 {name:'navegación: «Todos» agrega «Continúa recto» y las bajadas cortas; «Pocos» deja solo lo esencial',run:async(p,t)=>{await ruta(p);await p.waitForTimeout(300);
   const N=await anda(p,'normal'),A=await anda(p,'todos'),F=await anda(p,'pocos'),R=con(A,/Continúa recto/);
   t.eq(R.length,2,0,'uno al partir y otro tras el giro: '+L(R));t.ok(/hasta tu destino/.test(R[1][1])&&R[1][0]>11200,'el último llega al destino');
   t.eq(con(A,/una bajada/).length,2,0,'también la corta');
   t.ok(F.length<N.length,`habla menos: ${F.length} de ${N.length}`);t.eq(con(F,/Quedan \d|para la cima|Próximos|Consejo/).length,0,0,'sin parciales: '+L(F));
   for(const r of [/empieza un puerto/,/una bajada/,/derecha|izquierda/i,/Llegaste/])t.ok(con(F,r).length>0,'«pocos» conserva '+r)}},
 {name:'navegación: «Volviste a la ruta» solo si avisó la salida, con 3 posiciones dentro y sin repetir en el borde',run:async(p,t)=>{await ruta(p);await p.waitForTimeout(300);
   const S=await p.evaluate(()=>{const T=window.__t,S=[];T.say=t=>{if(T.vzOk(t))S.push(t)};T.startNav();let i=10;const q=m=>{const a=T.track[i++];T.onPos(a[0],a[1]+m/92800,6,null,true,a[2],5)};
     const R=[],toma=()=>{R.push(S.filter(x=>/fuera de la ruta|Volviste/.test(x)));S.length=0};
     [0,0,90,90,0,0,0,0].forEach(q);toma();/* se aleja 2 lecturas: nada */
     [90,90,90,90,50,70,50,70,50,70].forEach(q);toma();/* sale y queda en el borde */
     [10,10,10,10,10,10].forEach(q);toma();return R});
   t.eq(S[0].length,0,0,'un desvío breve no habla');t.eq(S[1].join(),'Estás fuera de la ruta',0,'en el borde no repite');t.eq(S[2].join(),'Volviste a la ruta',0,'al volver avisa una vez')}},
 {name:'voz: «Cuánto habla» se elige en Ajustes, se explica y se guarda',run:async(p,t)=>{
   const R=await p.evaluate(()=>{const s=document.querySelector('#vzFreq'),x=document.querySelector('#vzFreqT'),a=[s.value,x.textContent];s.value='pocos';s.dispatchEvent(new Event('change'));return [...a,x.textContent,window.__t.vzCfg().freq,window.__t.vzOk('Estás fuera de la ruta')&&window.__t.vzOk('Atención: curva cerrada a la derecha en 200 metros')&&window.__t.vzOk('Hora de comer algo y tomar agua')]});
   t.eq(R[0],'normal',0,'parte en normal');t.ok(R[1]!==R[2],'cambia la explicación');t.eq(R[3],'pocos',0,'se guarda');t.ok(R[4],'seguridad y comida siguen')}},
];
