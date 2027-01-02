/* Video del vuelo 3D: MP4 H.264 que abre cualquier teléfono, armado cuadro a cuadro, y cámara sin sacudidas (2027-01-02) */
const E=(p,fn,a)=>p.evaluate(fn,a);
/* satélite y relieve de prueba: gris, y altura 0 en formato terrarium */
const tile=(p,rgb)=>E(p,rgb=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle=rgb;x.fillRect(0,0,256,256);return c.toDataURL('image/png').split(',')[1]},rgb);
const abrir=async(p,ruido=4e-5)=>{
  for(const [u,c] of [['**/server.arcgisonline.com/**','#667755'],['**/s3.amazonaws.com/elevation-tiles-prod/**','rgb(128,0,0)']]){const b=Buffer.from(await tile(p,c),'base64');await p.route(u,r=>r.fulfill({body:b,contentType:'image/png',headers:{'access-control-allow-origin':'*'}}))}
  await E(p,async ruido=>{const pts=[],t0=Date.parse('2026-12-20T12:00:00Z')/1000;let la=-33.36,lo=-70.48,s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647-.5;
    /* curvas cerradas y ruido del GPS */
    for(let i=0;i<1200;i++){const a=Math.sin(i/90)*1.3+Math.sin(i/23)*.8;la+=Math.cos(a)*7e-5+rnd()*ruido;lo+=Math.sin(a)*9e-5+rnd()*ruido;pts.push([la,lo,900+i*.3,t0+i*2,130])}
    const D=pts.reduce((s,q,i)=>i?s+__t.hav(pts[i-1],q):0,0);
    await __t.storeNow([{id:'v',name:'Vuelo',date:'2026-12-20',time:'09:00',done:true,sport:'ruta',km:D/1000,wps:[],track:[],seg:[],samples:[],act:{dist:D,moving:2400,elapsed:2400,up:360,start:t0*1000,max:40,pts}}]);__t.flyFit();__t.openFly('v')},ruido);
  await p.waitForFunction(()=>!document.querySelector('#flyPlay').disabled,null,{timeout:90000});await E(p,()=>{cancelAnimationFrame(__t.fly.raf);__t.fly.playing=false})};
module.exports=[
 {name:'video 3D: la cámara avanza pareja, sin sacudidas por las curvas ni el ruido del GPS, y termina mostrando toda la ruta',run:async(p,t)=>{
   await abrir(p);const r=await E(p,()=>{const F=__t.fly,P=F.plan,C=[];for(let i=0;i<P.n;i++)C.push(__t.flyCam(i/30));let giro=0,av=0,z=0;const v=F.F.D/(F.T-5-2.5);
     for(let i=1;i<C.length;i++){giro=Math.max(giro,Math.abs(__t.angD(C[i-1].bearing,C[i].bearing))*30);av=Math.max(av,(C[i].d-C[i-1].d)*30/v);z=Math.max(z,Math.abs(C[i].zoom-C[i-1].zoom)*30)}
     return {giro,av,z,d:[C[0].d,C[C.length-1].d/F.F.D],atras:C.some((c,i)=>i&&c.d<C[i-1].d-1e-6),fin:C[C.length-1].zoom<F.zoom,T:F.T}});
   t.ok(r.giro<45,'giro máximo °/s: '+r.giro);t.ok(r.av<1.05,'velocidad constante: '+r.av);t.ok(r.z<3,'acercamiento suave: '+r.z);t.eq(r.d,[0,1],1e-6,'recorre la ruta completa');t.ok(!r.atras,'nunca retrocede');t.ok(r.fin,'vista final de toda la ruta')}},
 {name:'video 3D: crea un MP4 H.264 normal, con todos sus cuadros, lo muestra en la app y se guarda entero por partes',run:async(p,t)=>{
   await abrir(p);await E(p,()=>{__t.fly.len=1});await p.click('#flyRec');await p.waitForFunction(()=>!document.querySelector('#fvOut').hidden,null,{timeout:90000});
   const r=await E(p,async()=>{const b=new Uint8Array(await __t.fvOut.blob.arrayBuffer()),L=[],dv=new DataView(b.buffer);for(let i=0;i<b.length;){const n=dv.getUint32(i);L.push(String.fromCharCode(...b.subarray(i+4,i+8)));if(!n)break;i+=n}
     const s=new TextDecoder('latin1').decode(b),k=s.indexOf('stsz'),v=document.querySelector('#fvVid');if(v.readyState<1)await new Promise(r=>v.onloadedmetadata=r);
     /* guardado en el teléfono: se vuelve a unir y debe ser idéntico */
     const un=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));let tot=[];const FS={writeFile:async o=>{tot=[un(o.data)];return {uri:'file:///x'}},appendFile:async o=>{tot.push(un(o.data))}};
     const big=new Blob([b,new Uint8Array(1.7e6).map((_,i)=>i%251)]);const uri=await __t.fvWrite(big,'x.mp4','CACHE',FS),q=new Uint8Array(await new Blob(tot).arrayBuffer()),w=new Uint8Array(await big.arrayBuffer());
     return {L,avc:s.includes('avc1'),n:dv.getUint32(k+12),w:v.videoWidth,h:v.videoHeight,d:v.duration,mime:__t.fvOut.blob.type,fn:__t.fvOut.fn,uri,partes:tot.length,igual:q.length===w.length&&q.every((x,i)=>x===w[i])}});
   t.eq(r.L.slice(0,2),['ftyp','moov'],0,'índice al comienzo: '+r.L);t.ok(!r.L.includes('moof'),'sin trozos');t.ok(r.avc,'H.264');t.eq(r.n,31,0,'cuadros');t.eq([r.w,r.h],[720,1280]);t.eq(r.d,31/30,.05,'duración');t.eq([r.mime,r.fn.slice(-4)],['video/mp4','.mp4']);
   t.eq(r.uri,'file:///x');t.ok(r.partes>=2&&r.igual,'archivo entero en '+r.partes+' partes');
   await p.click('#fvBack');t.ok(!await p.isVisible('#fvOut'));await p.click('#flyX');t.ok(!await p.isVisible('#fly'),'cierra')}},
 {name:'video 3D: se puede cancelar, y si el teléfono no crea MP4 lo dice en vez de entregar un archivo que no abre',run:async(p,t)=>{
   await abrir(p);await p.click('#flyRec');await p.waitForFunction(()=>/\d %/.test(document.querySelector('#flyRec').textContent),null,{timeout:60000});await p.click('#flyX');await p.waitForTimeout(1500);
   t.eq(await E(p,()=>[__t.fly===null,document.querySelector('#fvOut').hidden]),[true,true],0,'cancelado');
   await E(p,()=>{window.VideoEncoder=undefined});await abrir(p);await p.click('#flyRec');await p.waitForFunction(()=>/no puede crear videos MP4/.test(document.body.innerText),null,{timeout:20000});t.ok(!await p.isVisible('#fvOut'))}},
];
