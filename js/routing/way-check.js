/* BiciCleteam · aviso de caminos que no sirven para tu bici, en cualquier ruta de Planificar (pedido del usuario, 2026-12-22)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* Usa la misma revisión que la ruta circular (lpWay). Una ruta guardada no conserva las etiquetas completas: ahí se revisa solo con el tipo de
   superficie y de camino (seg). Un GPX importado o el ruteo alternativo no traen datos: no hay aviso, y no se da por buena la ruta. */
const WC_LY=L.layerGroup().addTo(map);let wcKey='',wcRes=null,wcBusy=0;
function wcSeg(s,sp){if(!s)return 'ok';const [sk,wk]=s,dirt=sk==='rip'||sk==='tie',pav=sk==='asf'||sk==='ado';if(sp==='ruta')return dirt||((wk==='sen'||wk==='hue')&&!pav)?'mal':'ok';if(sp==='gravel')return wk==='sen'&&!pav&&sk!=='rip'?'mal':'ok';return 'ok'}
function wcWhy(g,s){if(!g)return s&&s[1]==='sen'?'sendero':'tierra o ripio';const has=k=>g.split(' ').includes(k),h=(g.match(/(?:^| )highway=(\S+)/)||[])[1]||'';
  if(h==='steps')return 'escaleras';if(h==='motorway')return 'autopista';if(has('bicycle=no'))return 'prohibido para bicicletas';if(has('bicycle=dismount'))return 'hay que bajarse de la bici';if(/(^| )access=(no|private)/.test(g))return 'acceso privado o cerrado';if(h==='construction')return 'camino en construcción';
  if(/sac_scale=\S*(demanding|alpine|difficult)|mtb:scale=[2-6]/.test(g))return 'sendero técnico';if(/smoothness=(very_)?(horrible|bad)|smoothness=impassable/.test(g))return 'camino en muy mal estado';if(/^(footway|pedestrian)$/.test(h))return 'vereda o paso peatonal';if(h==='path'||h==='bridleway')return 'sendero';return 'tierra o ripio'}
/* partes seguidas del mismo problema; se unen si las separan menos de 60 m */
function wcCheck(T,SG,RW,sp){const n=T.length-1,raw=RW.length===n&&n>0,ok=raw||SG.length===n&&n>0;if(!ok)return null;const R=[];let d=0,no=0,mal=0;
  for(let k=0;k<n;k++){const l=hav(T[k],T[k+1]),w=raw?lpWay(RW[k],sp):wcSeg(SG[k],sp);if(w!=='ok'){if(w==='no')no+=l;else mal+=l;const why=wcWhy(raw?RW[k]:'',SG[k]),q=R[R.length-1];if(q&&q.w===w&&q.why===why&&d-q.b<60){q.b=d+l;q.j=k+1;q.len+=l}else R.push({w,why,a:d,b:d+l,i:k,j:k+1,len:l})}d+=l}
  return {no,mal,D:d,R:R.filter(r=>r.len>=(r.w==='no'?20:80)),warn:no>50||mal>300}}
const wcKm=m=>m<1000?Math.round(m/10)*10+' m':nf(m/1000,1)+' km';
function wcPaint(){const B=$('#wcBox');if(!B)return;const X=nav||track.length<2?null:wcCheck(track,seg,segRaw,sport);wcRes=X;WC_LY.clearLayers();
  /* ruteo de reserva o línea recta: no hay datos del camino; se dice, en vez de callar */
  if(!X&&!nav&&track.length>1&&!imported&&(src==='osrm'||src==='recta')){B.hidden=false;B.innerHTML='<b>No pude revisar el tipo de camino</b><small>El servicio principal no respondió, así que esta ruta podría pasar por senderos o lugares no aptos para tu bici.</small><button id="wcRe">Calcular de nuevo</button>';$('#wcRe').onclick=()=>recompute();return}
  if(!X||!X.warn){B.hidden=true;B.innerHTML='';return}
  const G={};X.R.forEach(r=>{const g=G[r.why]||(G[r.why]={w:r.w,len:0,at:[]});g.len+=r.len;g.at.push(r.a)});const L_=Object.entries(G).sort((a,b)=>(b[1].w==='no')-(a[1].w==='no')||b[1].len-a[1].len);
  X.R.forEach(r=>L.polyline(track.slice(r.i,r.j+1).map(p=>[p[0],p[1]]),{color:r.w==='no'?'#d7263d':'#f2b134',weight:7,dashArray:'2 10',opacity:.95}).bindPopup(`${esc(r.why[0].toUpperCase()+r.why.slice(1))} · ${wcKm(r.len)}`).addTo(WC_LY));
  B.hidden=false;B.innerHTML=`<b>Ojo: ${X.no>50?'hay partes donde no se puede pasar en bici':'hay partes poco aptas para tu bici ('+SPORTS[sport].n+')'}</b><ul>${L_.slice(0,4).map(([w,g])=>`<li>${esc(w)}: ${wcKm(g.len)}, desde el km ${g.at.slice(0,3).map(a=>nf(a/1000,1)).join(', ')}${g.at.length>3?' y otros':''}</li>`).join('')}</ul><small>Están marcadas con puntos en el mapa.</small>${imported||wps.length<2?'':'<button id="wcFix">Buscar una ruta más apta</button>'}`;
  const f=$('#wcFix');if(f)f.onclick=wcFix}
/* prueba otras rutas por las mismas paradas y se queda con la que tenga menos partes malas */
async function wcFix(){const job=++wcBusy,b=$('#wcFix'),my=run,cur=wcRes;if(!cur)return;if(b){b.disabled=true;b.textContent='Buscando… puede tardar unos segundos'}
  const C={ruta:[['fastbike',1],['fastbike',2],['fastbike-lowtraffic',0],['safety',0],['trekking',0],['fastbike',3]],gravel:[['gravel',1],['gravel',2],['quaelnix-gravel',0],['trekking',0],['safety',0]],mtb:[['mtb',1],['mtb',2],['gravel',0],['trekking',0],['safety',0]]}[sport];
  const ll=wps.map(w=>w.lng.toFixed(6)+','+w.lat.toFixed(6)).join('|'),bad=x=>x.no*4+x.mal,R=await lpPool(C,async([p,a])=>{if(job!==wcBusy||my!==run)return null;const r=await brouterTry(ll,p,a);if(!r)return null;const q=parseBrouter(r.f),x=wcCheck(q.t,q.s,q.g,sport);return x&&{...r,x}});
  if(job!==wcBusy||my!==run)return;const best=R.filter(r=>r.km*1000<=Math.max(cur.D*1.6,cur.D+3000)).sort((p,q)=>bad(p.x)-bad(q.x)||p.km-q.km)[0];
  if(!best||bad(best.x)>bad(cur)*.7){if(b){b.disabled=false;b.textContent='Buscar una ruta más apta'}toast(R.length?'No encontré una mejor por las mismas paradas. Prueba moviendo el punto más cercano a lo marcado':'No se pudo consultar otras rutas. Revisa tu conexión');return}
  const dk=best.km-cur.D/1000;rmKeepOrig();rmApply=best;rmCurUpd();recompute();toast(`${best.x.warn?'Mejoró, pero aún quedan partes marcadas':'Ruta apta para tu bici'}: ${nf(best.km,1)} km (${dk>=0?'+':'−'}${nf(Math.abs(dk),1)})`)}
