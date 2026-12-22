/* N1 (2026-12-22): mejor día y hora con el viento según el rumbo de la ruta. Pronóstico sintético: todo parejo salvo el viento */
const E=(p,fn,a)=>p.evaluate(fn,a);
/* día +3: viento norte 20 km/h hasta las 11 y sur desde las 12; el resto de los días llueve */
const fc=async p=>{const H={'access-control-allow-origin':'*'};await p.route('https://api.open-meteo.com/**',r=>{const o={time:[],temperature_2m:[],precipitation_probability:[],wind_speed_10m:[],wind_direction_10m:[],uv_index:[]},z=n=>String(n).padStart(2,'0'),d0=new Date();d0.setHours(0,0,0,0);
  for(let h=0;h<384;h++){const d=new Date(d0);d.setHours(h);const b=Math.floor(h/24)===3;o.time.push(`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T${z(d.getHours())}:00`);o.temperature_2m.push(18);o.precipitation_probability.push(b?0:80);o.wind_speed_10m.push(20);o.wind_direction_10m.push(h%24<12?0:180);o.uv_index.push(5)}
  r.fulfill({status:200,contentType:'application/json',headers:H,body:JSON.stringify({hourly:o})})});await p.route('https://air-quality-api.open-meteo.com/**',r=>r.fulfill({status:200,contentType:'application/json',headers:H,body:'{}'}))};
const N=[...Array(40).keys()].map(i=>[-33.4+i*.004,-70.6,500]);/* recta hacia el norte */
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const ride=x=>({id:'m1',name:'Al norte',date:'',time:'',sport:'ruta',done:false,km:17,up:0,wps:[],track:N,seg:[],samples:[],...x});
module.exports=[
 {name:'mejor hora: el viento cuenta según el rumbo y la hora de paso',setup:fc,run:async(p,t)=>{const r=await E(p,async r=>{const F=await __t.pgForecast(r),i=72+8,g=(T,i)=>__t.pgWind(T,F,i,1),V=[...r.track,...r.track.slice(0,-1).reverse()];return {ida:g(r.track,i),rev:g([...r.track].reverse(),i),iv:g(V,i),top:__t.pgTop(r,F,1)[0]}},ride());
   t.eq(Math.round(r.ida.head),20,0,'norte contra norte');t.eq(r.ida.pct,100);t.eq(Math.round(r.rev.head),-20,0,'al revés, a favor');t.eq([Math.round(r.iv.head),Math.round(r.iv.back)].map(x=>x+0),[0,-20],0,'ida y vuelta');
   t.eq(r.top.day,day(3),0,'el día sin lluvia');t.ok(r.top.hh>=12,'con el viento a favor: '+r.top.hh)}},
 {name:'mejor hora: Planificar propone fechas y tocarla la deja puesta',setup:fc,run:async(p,t)=>{await E(p,async r=>{__t.showTab('plan');__t.track=r.track;__t.samples=r.track.map((x,i)=>({d:i*444.8,e:500,lat:x[0],lng:x[1]}));document.querySelector('#wxBest').click()},ride());
   await p.waitForFunction(()=>document.querySelector('#wxBestL button[data-d]'));t.eq(await E(p,()=>document.querySelector('#wxBestL button').dataset.d),day(3));await E(p,()=>document.querySelector('#wxBestL button').click());t.eq(await p.inputValue('#fDate'),day(3));t.ok(+(await p.inputValue('#fTime')).slice(0,2)>=12,'hora')}},
 {name:'mejor hora: Inicio avisa si ese día conviene otra hora, y sugiere fecha si no hay',setup:fc,run:async(p,t)=>{const see=async(r,re)=>{await E(p,async r=>{await __t.storeNow([r]);__t.showTab('home');__t.renderHome()},r);await p.waitForTimeout(900);const s=await E(p,()=>(document.querySelector('[data-wx]')||{}).innerText||'');t.ok(re.test(s),s)};
   await see(ride({date:day(3),time:'08:00'}),/conviene más a las 1\d:00/);await see(ride(),/Mejor momento: .*1\d:00/);await p.click('.hnext');t.ok(await p.isVisible('#mProg'),'abre programar')}},
];
