/* BiciCleteam · carga antigua rideLoad (sin uso en pantallas; se conserva)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---- carga de entrenamiento ---- */
function rideLoad(r){
  const A=r.act,sp=SPORTS[r.sport]?r.sport:'ruta',K={ruta:55,gravel:60,mtb:65,paseo:35}[sp];
  if(A){
    if(A.pwAvg&&prof.ftp){const IF=A.pwAvg/prof.ftp;return {v:Math.round(A.moving/3600*IF*IF*100),src:'potencia'}}
    const P=A.pts||[],m=prof.hrMax,rs=prof.hrRest||60;
    if(m&&P.some(p=>p[4])){let t=0;for(let i=1;i<P.length;i++){const dt=(P[i][3]||0)-(P[i-1][3]||0),hr=P[i][4];if(!hr||dt<=0||dt>15)continue;const x=Math.max(0,Math.min(1,(hr-rs)/(m-rs)));t+=dt/60*x*0.64*Math.exp(1.92*x)}return {v:Math.round(t),src:'pulso'}}
    return {v:Math.round(A.moving/3600*K+(A.up||0)/100*6),src:'estimada'}}
  const h=hours((+r.km||0)*1000,+r.up||0,sp,r.spd);return {v:Math.round(h*K+(+r.up||0)/100*6),src:'estimada'}
}
let showForm=false;
