/* Clima de rutas planificadas: Open-Meteo se reemplaza por un pronóstico sintético (sin red) */
const fc=async page=>{await page.route('https://api.open-meteo.com/**',r=>{const t=[],T=[],P=[],W=[],D=[],U=[];const d0=new Date();d0.setHours(0,0,0,0);
  for(let h=0;h<16*24;h++){const d=new Date(d0.getTime()+h*36e5);t.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+':00');T.push(18);P.push(10);W.push(8);D.push(180);U.push(5)}
  r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({hourly:{time:t,temperature_2m:T,precipitation_probability:P,wind_speed_10m:W,wind_direction_10m:D,uv_index:U}})})});
  await page.route('https://air-quality-api.open-meteo.com/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}))};
const route=(p,days)=>p.evaluate(async days=>{const d=new Date(Date.now()+days*864e5),ymd=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const tr=[];for(let i=0;i<40;i++)tr.push([-33.4+i*0.001,-70.6,500+i]);
  await __t.storeNow([{id:'w1',name:'Con fecha',date:ymd,time:'08:00',sport:'ruta',done:false,km:30,up:300,wps:[],track:tr,seg:[],samples:[]}]);__t.viewRide('w1')},days);
module.exports=[
 {name:'ruta planificada con fecha muestra la sección Clima',setup:fc,run:async(p,t)=>{await route(p,2);await p.waitForTimeout(1500);
   const r=await p.evaluate(()=>({tab:!!document.querySelector('#rvTabs [data-sec="wx"]'),txt:(document.querySelector('#rvWx')||{}).textContent||''}));
   t.ok(r.tab,'pestaña Clima');t.ok(/18°/.test(r.txt)&&/^\s*9\d/.test(r.txt),'resumen con puntaje y temperatura: '+r.txt.slice(0,80))}},
 {name:'fecha a más de 16 días: aviso en vez de pronóstico',setup:fc,run:async(p,t)=>{await route(p,25);await p.waitForTimeout(800);t.ok(/hasta 16 días/.test(await p.textContent('#rvWx')))}},
 {name:'«Programar salida» sigue mostrando el clima',setup:fc,run:async(p,t)=>{await route(p,2);await p.waitForTimeout(500);await p.click('#rvWxP');await p.waitForTimeout(1500);
   t.ok(/18°/.test(await p.textContent('#pgWx')),'clima en la ventana de programar')}},
];
