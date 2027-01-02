/* Etapa D de Performance 2027: escala única de colores, tramo más duro, comparación en vivo con el récord y dónde bajó el ritmo */
/* 1 km llano, subida de 3 km (1 km al 4 %, 1 km al 10 %, 1 km al 5 %), 2 km al −5 %, 1 km llano */
const pista=()=>{const tr=[];let la=-33.5,e=500;const st=20,A=1/111195;tr.push([la,-70.6,e]);
  const go=(L,g)=>{for(let x=0;x<L;x+=st){la+=st*A;e+=g/100*st;tr.push([+la.toFixed(6),-70.6,Math.round(e*10)/10])}};go(1000,0);go(1000,4);go(1000,10);go(1000,5);go(2000,-5);go(1000,0);return tr};
const carga=p=>p.evaluate(async src=>{const tr=eval('('+src+')')();let d=0;const sm=tr.map((q,i)=>{if(i)d+=__t.hav(tr[i-1],q);return {d,lat:q[0],lng:q[1],e:q[2]}});
  /* salida hecha: 4 m/s, salvo el último km de la subida (del 3 al 4), a 2 m/s aunque es más suave que el anterior */
  let t=1.76e9;const pts=tr.map((q,i)=>{if(i)t+=20/(i>150&&i<=200?2:4);return [q[0],q[1],q[2],Math.round(t)]}),km=d/1000;
  await __t.storeNow([{id:'h1',name:'Hecha',date:'2026-12-01',time:'08:00',sport:'ruta',spd:20,done:true,via:'bsc200',km,up:190,wps:[],seg:[],samples:sm,track:tr,act:{pts,dist:d,moving:pts[pts.length-1][3]-pts[0][3],elapsed:pts[pts.length-1][3]-pts[0][3],up:190}},
    {id:'r1',name:'Ruta',date:'',time:'',sport:'ruta',spd:20,done:false,km,up:190,wps:[{lat:tr[0][0],lng:tr[0][1],name:''},{lat:tr[tr.length-1][0],lng:tr[tr.length-1][1],name:''}],imported:true,track:tr,seg:[],samples:sm}])},pista.toString());
module.exports=[
 {name:'pendientes: una sola escala de colores en toda la app, con sus bordes',run:async(p,t)=>{
   const R=await p.evaluate(()=>{const T=__t,G=[-8,-.6,-.4,0,2.9,3,5.9,6,8.9,9,12,12.1,20];return {k:G.map(g=>T.GC(g)),al:G.map(g=>T.AL_CL[T.alK(g)][1]),cl:T.GR_CL,rg:T.AL_RG,leg:[...document.querySelectorAll('.legend span')].map(s=>s.style.getPropertyValue('--c'))}});
   const [b,s,m,e,d,x]=R.cl.map(c=>c[2]);t.eq(R.cl.map(c=>c[2]),['#3f8fd6','#2f9e5b','#d9a400','#ef7d1a','#d7263d','#8e2bb8'],0,'colores aprobados');
   t.eq(R.k,[b,b,s,s,s,m,m,e,e,d,d,x,x],0,'bordes 0–3–6–9–12');t.eq(R.al,R.k,0,'el análisis altimétrico usa la misma');t.eq(R.leg.slice(0,6),R.cl.map(c=>c[2]),0,'y la leyenda de Planificar')}},
 {name:'pendientes: la bajada se pinta azul, no como subida, en el perfil de la salida',run:async(p,t)=>{await carga(p);
   const F=await p.evaluate(()=>{const r=__t.load().find(x=>x.id==='h1'),d=document.createElement('div');d.className='ch';d.innerHTML='<small></small><svg style="width:340px;height:150px"></svg>';document.body.append(d);__t.anlChart(d.querySelector('svg'),__t.clSeries(r).S,'e','#fff','m',0,{grade:true});const o=[...d.querySelectorAll('path[opacity=".4"]')].map(x=>x.getAttribute('fill'));d.remove();return o});
   t.ok(F.includes('#3f8fd6')&&F.includes('#d7263d'),'hay azul y rojo: '+F);t.eq(F.filter(c=>c==='#d9a400').length<=2,true,0,'la bajada al −5 % no sale amarilla: '+F)}},
 {name:'subida: ficha con el tramo más duro y dónde bajó el ritmo',run:async(p,t)=>{await carga(p);
   const R=await p.evaluate(async()=>{const r=__t.load().find(x=>x.id==='h1'),c=__t.clForRide(r)[0],S=__t.clSeg({...c,rid:'h1'});__t.clOpen('h1',0);await new Promise(o=>setTimeout(o,400));
     return {h:__t.clHard(S,c.avg),P:__t.clPace(S),s:c.s,txt:document.querySelector('#clB').innerText,mk:document.querySelectorAll('#clPr .hard').length,low:document.querySelectorAll('.clpc .low').length}});
   t.ok(R.h&&R.h.g>9&&R.h.g<=10.3&&R.h.s+R.s>1950&&R.h.e+R.s<3080,'los 500 m más duros están en el km al 10 %: '+JSON.stringify(R.h));
   t.ok(/más duro/i.test(R.txt)&&R.mk===1,'se ve en las cifras y marcado en el perfil');
   const L=R.P.filter(x=>x.low);t.ok(L.length>0&&L.every(x=>x.s+R.s>2900),'solo baja el ritmo en el último km: '+JSON.stringify(L.map(x=>[Math.round(x.s+R.s),Math.round(x.v*10)/10])));
   t.eq(R.low,L.length,0,'y la lista lo muestra');t.ok(/Donde más aflojaste/.test(R.txt),'con su frase')}},
 {name:'subida: sin tiempos medidos o con huecos no se inventa el ritmo; ritmo parejo no acusa bajones',run:async(p,t)=>{await carga(p);
   const R=await p.evaluate(()=>{const mk=(v,hole)=>{const S=[];let t=0;for(let d=0;d<=3000;d+=20){if(hole&&d>1000&&d<1800)continue;S.push({d,e:500+d*.06,lat:-33.5+d/111195,lng:-70.6,t:t=d/v,sg:0,g:6})}return S};
     __t.clOpen('r1',0);return [__t.clPace(mk(4)).filter(x=>x.low).length,__t.clPace(mk(4,true)),__t.clPace(mk(4).map(q=>({...q,t:0}))),__t.clHard(mk(4),6),document.querySelectorAll('.clpc').length]});
   t.eq(R,[0,null,null,null,0],0,'parejo, con hueco, sin tiempo, pendiente pareja, ruta planificada')}},
 {name:'navegación: en la subida dice cuánto vas adelante o atrás de tu récord',run:async(p,t)=>{await carga(p);
   const R=await p.evaluate(async()=>{const T=__t,N=Date.now;let now=N();Date.now=()=>now;const see=()=>{const e=document.querySelector('#cpNx .cpgap');return e?[e.className.replace('cpgap','').trim(),e.textContent]:null};
     T.openRide('r1');const go=v=>{T.startNav();const o={};T.track.forEach((q,i)=>{now+=20/v*1000;T.onPos(q[0],q[1],5,null,true,q[2],v);const d=Math.round(T.nav.d/100)*100;if(!(d in o))o[d]=[see(),document.querySelectorAll('#cpSvg .hard').length,document.querySelector('#cpNx').textContent]});T.stopNav();return o};
     const r={c:T.climbs[0]&&[T.climbs[0].s,T.climbs[0].e],rc:T.climbRec(T.climbs[0]).best,lento:go(2),rapido:go(5)};
     /* entrar a media subida: no se compara */
     T.startNav();for(let i=100;i<130;i++){now+=5000;const q=T.track[i];T.onPos(q[0],q[1],5,null,true,q[2],4)}r.medio=see();T.stopNav();Date.now=N;return r});
   t.ok(R.rc>850&&R.rc<1100,'récord de la salida anterior: '+R.rc);
   const a=R.lento[2500],b=R.rapido[2500];t.ok(a[0]&&a[0][0]==='bad'&&/atrás de tu récord/.test(a[0][1]),'a 2 m/s va atrás: '+a);t.ok(b[0]&&b[0][0]==='ok'&&/adelante de tu récord/.test(b[0][1]),'a 5 m/s va adelante: '+b);
   const s=+a[0][1].split(':')[0]*60+ +a[0][1].split(':')[1].slice(0,2);t.eq(s,375,45,'≈ 1.500 m: 750 s contra 375 s');
   t.eq(a[1],1,0,'tramo más duro marcado');t.ok(Object.values(R.rapido).some(x=>/más duro en/.test(x[2])),'y anunciado antes de llegar');t.eq(R.medio,null,0,'entrando a media subida no compara')}},
];
