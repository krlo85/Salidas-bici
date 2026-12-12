/* BiciCleteam · metas y logros
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ================= metas y logros ================= */
const GOK='salidas-bici-metas';let goals=[];try{goals=JSON.parse(localStorage.getItem(GOK)||'[]');if(!Array.isArray(goals))goals=[]}catch(e){}
const saveGoals=()=>{try{localStorage.setItem(GOK,JSON.stringify(goals))}catch(e){}};
const GT={km:['km','Kilómetros'],h:['h','Horas de pedaleo'],up:['m','Desnivel'],rides:['salidas','Salidas'],cols:['puertos','Puertos conquistados'],long:['km','Salida más larga']};
const GP={week:'esta semana',month:'este mes',quarter:'este trimestre',year:'este año'};
function periodRange(p){const n=new Date(),y=n.getFullYear(),m=n.getMonth();let a,b;
  if(p==='week'){a=new Date(n);a.setDate(n.getDate()-(n.getDay()+6)%7);a.setHours(0,0,0,0);b=new Date(a);b.setDate(a.getDate()+7)}
  else if(p==='month'){a=new Date(y,m,1);b=new Date(y,m+1,1)}else if(p==='quarter'){const q=Math.floor(m/3)*3;a=new Date(y,q,1);b=new Date(y,q+3,1)}else{a=new Date(y,0,1);b=new Date(y+1,0,1)}
  return [ymd(a),ymd(b)]}
const rkm=r=>r.act?r.act.dist/1000:+r.km||0,rup=r=>r.act?r.act.up:+r.up||0;
function goalProgress(g){const [a,b]=periodRange(g.p),R=load().filter(r=>r.done&&r.date>=a&&r.date<b);
  if(g.t==='km')return R.reduce((s,r)=>s+rkm(r),0);if(g.t==='h')return R.reduce((s,r)=>s+(r.act&&r.act.moving||0),0)/3600;if(g.t==='up')return R.reduce((s,r)=>s+rup(r),0);if(g.t==='rides')return R.length;
  if(g.t==='long')return Math.max(0,...R.map(rkm));return Object.values(colDone).reduce((s,o)=>s+o.asc.filter(x=>x.date>=a&&x.date<b).length,0)}
function checkGoals(){let ch=false;goals.forEach(g=>{const k=periodRange(g.p)[0];if(goalProgress(g)>=g.v&&g.hit!==k){g.hit=k;ch=true;setTimeout(()=>toast(`¡Meta cumplida: ${GT[g.t][1].toLowerCase()} ${GP[g.p]}!`),2500)}});if(ch)saveGoals()}
function goalsHtml(){
  const fmtG=(g,v)=>g.t==='km'||g.t==='long'||g.t==='h'?nf(v,v<10?1:0):Math.round(v).toLocaleString('es-CL');
  return `<div class="card"><h3>Metas</h3><ul class="goals">${goals.length?goals.map((g,i)=>{const v=goalProgress(g),pc=Math.min(100,v/g.v*100);
      const [ga,gb]=periodRange(g.p),gt=(Date.now()-parseYmd(ga).getTime())/(parseYmd(gb).getTime()-parseYmd(ga).getTime()),exp=Math.min(100,Math.max(0,gt*100));
      return `<li><div class="gl"><b>${GT[g.t][1]} ${GP[g.p]}</b><span>${fmtG(g,v)} / ${fmtG(g,g.v)} ${GT[g.t][0]}</span><button data-gd="${i}" aria-label="Borrar meta"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div><div class="gbar"><i style="width:${pc}%;background:${pc>=100?'var(--ok)':'linear-gradient(90deg,#ff8a2a,#ff5a00)'}"></i><s style="left:${exp}%" title="Lo esperado a esta altura"></s></div>${pc>=100?'<small class="ok">¡Cumplida!</small>':g.t==='long'?'':`<small class="gexp">${Math.round(pc)} % hecho · ${pc>=exp?'vas al día':'deberías ir en '+Math.round(exp)+' %'}</small>`}</li>`}).join(''):'<li class="none">Aún no tienes metas. Agrega una abajo.</li>'}</ul>
    <div class="row" style="margin-top:8px"><select id="gT" class="sel" style="flex:1 1 140px"><option value="km">Kilómetros</option><option value="h">Horas de pedaleo</option><option value="up">Desnivel (m)</option><option value="rides">Salidas</option><option value="long">Salida más larga (km)</option></select>
      <input id="gV" type="number" inputmode="numeric" placeholder="Cantidad" style="flex:1 1 90px"><select id="gP" class="sel" style="flex:1 1 120px"><option value="week">Semana</option><option value="month" selected>Mes</option><option value="quarter">Trimestre</option><option value="year">Año</option></select>
      <button class="pri" id="gAdd" style="flex:0 0 auto">Agregar</button></div></div>`;
}
$('#formBox').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='gAdd'){const v=+$('#gV').value;if(!(v>0))return toast('Escribe la cantidad de la meta');goals.push({t:$('#gT').value,v,p:$('#gP').value});saveGoals();checkGoals();renderPerf()}
  if(b.dataset.gd!=null){goals.splice(+b.dataset.gd,1);saveGoals();renderPerf()}});

const tripLayer=L.layerGroup().addTo(map);

