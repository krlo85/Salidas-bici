/* BiciCleteam · motor único de métricas de una salida (BUG-003)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   rideMetrics(r) → {dist, moving, elapsed, up, dn, upSrc, dnSrc} de una salida hecha; null si no es una salida hecha.
   Fuente única para la cabecera de la salida, Rendimiento, el Comparador y los totales del Análisis altimétrico (antes cada pantalla
   recalculaba distancia y desnivel con su propio filtro: 162,33/161,97 km y 1.359/1.158 m en la misma salida).
   Reglas (sin perder el origen de cada cifra):
   · distancia: act.dist (la del equipo o la de la grabación). La serie de puntos (rideS con la distancia total) se escala a ella;
   · tiempo en movimiento y total: act.moving y act.elapsed (los de la grabación o del equipo);
   · desnivel +: act.up, con su origen (upSrc): 'equipo' (FIT), 'barómetro' (umbral 0,4 m), 'gps' (gpsGain, grabación del teléfono),
     'calculado' (gpsGain, importación sin barómetro) o 'strava'. Los dos de GPS pasan a 'terreno' cuando ya se tiene la altura del
     modelo de terreno (elevation/terrain.js);
   · desnivel −: el del mismo origen guardado en act.dn (importaciones nuevas) o, para el GPS, gpsGain de la misma serie; si el origen no
     lo trae (Strava, importaciones anteriores), se deduce: subida − (altura final − altura inicial) y queda marcado dnSrc='derivado'.
   Nada de esto modifica la salida guardada: es cálculo con caché (MET_V en la clave). */
const MET_V=1,metC=new Map();
function rideMetrics(r){const A=r&&r.done&&r.act;if(!A)return null;const P=A.pts||[];
  const k=r.id+':'+P.length+':'+Math.round(A.dist||0)+':'+(A.up??'')+':'+(A.dn??'')+':'+(A.impV||0)+':'+MET_V;if(metC.has(k))return metC.get(k);
  let el=+A.elapsed||0;if(!el&&P.length>1&&P[0][3]&&P[P.length-1][3])el=P[P.length-1][3]-P[0][3];
  const S=P.length>1?rideS(P):null,dist=+A.dist>0?+A.dist:(S?S[S.length-1].d:0);
  const upSrc=A.upSrc||(A.src==='strava'?'strava':'gps');let up=A.up!=null?+A.up:null,dn=null,dnSrc=null;
  if(terrOf(P)){const g=gpsGain(P);if(g){const o={dist,moving:+A.moving||0,elapsed:Math.max(el,+A.moving||0),up:Math.round(g.up),dn:Math.round(g.dn),upSrc:'terreno',dnSrc:'terreno'};metC.set(k,o);return o}}
  if(A.dn!=null){dn=+A.dn;dnSrc=A.dnSrc||upSrc}
  else if(upSrc==='gps'||upSrc==='calculado'){const g=P.length>2?gpsGain(P):null;if(g){if(up==null)up=Math.round(g.up);dn=g.dn;dnSrc=upSrc}}
  if(up==null){const g=P.length>2?gpsGain(P):null;up=g?g.up:0}
  if(dn==null&&S){const es=S.map(p=>p.e).filter(v=>v!=null);if(es.length>1){dn=Math.max(0,up-(es[es.length-1]-es[0]));dnSrc='derivado'}}
  const o={dist,moving:+A.moving||0,elapsed:Math.max(el,+A.moving||0),up:Math.round(up||0),dn:dn==null?null:Math.round(dn),upSrc,dnSrc};
  metC.set(k,o);if(metC.size>400)metC.delete(metC.keys().next().value);return o}
