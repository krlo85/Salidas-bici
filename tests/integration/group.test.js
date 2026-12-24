/* Salidas grupales (2026-12-24): cada ciclista con su color, su nombre y girado hacia donde va */
const E=(p,fn,a)=>p.evaluate(fn,a),OUT=require('path').join(__dirname,'..','out')+'/';
const base=p=>E(p,()=>{__t.startNav(true);__t.onPos(-33.43,-70.65,5,0,false,500);__t.grp={id:'g',k:'k',name:'Karlos',pid:'m',color:'#1a73e8',members:{},al:{},last:0,me:[-33.43,-70.65],spd:0,status:'Conectado'};
  window._m=(pid,o)=>{const g=__t.grp,old=g.members[pid],now=Date.now();g.members[pid]={rx:now,lt:now,s:7,...o};__t.grpMember(g,pid,g.members[pid],old)}});
module.exports=[
 {name:'grupo: color, nombre y rumbo de cada ciclista; gris si lleva más de 5 min sin actualizar',run:async(p,t)=>{await base(p);
   const r=await E(p,()=>{_m('a',{n:'Monse',c:'#8e44ad',la:-33.4300,lo:-70.6530});_m('a',{n:'Monse',c:'#8e44ad',la:-33.4300,lo:-70.6520});_m('b',{n:'<i>Pedro</i>',c:'#2f9e5b',la:-33.4315,lo:-70.6485});_m('b',{n:'<i>Pedro</i>',c:'#2f9e5b',la:-33.4325,lo:-70.6485});
     _m('c',{n:'Ana',c:'#d7263d" onx="',la:-33.4285,lo:-70.649});_m('d',{n:'Luis',c:'#d9a400',la:-33.4283,lo:-70.6515,lt:Date.now()-6*60e3});__t.renderGrp();
     return [...document.querySelectorAll('.lvcy')].map(x=>[x.querySelector('u').textContent,x.style.getPropertyValue('--cy'),parseInt(x.querySelector('i').style.transform.slice(7)),x.classList.contains('off'),x.hasAttribute('onx')])});
   t.eq(r,[['Monse','#8e44ad',90,false,false],['<i>Pedro</i>','#2f9e5b',180,false,false],['Ana','',0,false,false],['Luis','#d9a400',0,true,false]]);
   const f=await E(p,()=>getComputedStyle(document.querySelector('.lvcy svg path[fill*=cy]')).fill);t.eq(f,'rgb(142, 68, 173)',0,'la polera toma el color');
   /* con el mapa girado, el nombre queda derecho */const a=await E(p,()=>{const g=()=>new DOMMatrix(getComputedStyle(document.querySelector('.lvcy u')).transform).b,o=[];__t.rotSetup(true);__t.rotTo(90);o.push(Math.round(g()));__t.rotSetup(false);o.push(Math.round(g()));return o});t.eq(a,[1,0]);
   const c=await E(p,()=>{const s=getComputedStyle(document.querySelector('#nGroup'));return [s.color,s.backgroundColor]});t.ok(c[0]==='rgb(255, 255, 255)'&&/^rgba?\(20, 23, 28/.test(c[1]),'distancias legibles: '+c);await p.waitForTimeout(3500);await p.screenshot({path:OUT+'grupo.png'})}},
 {name:'grupo: si dos tienen el mismo color cambia solo uno, a uno libre; detenido conserva el rumbo',run:async(p,t)=>{await base(p);
   const r=await E(p,()=>{const o=[];_m('z',{n:'Z',c:'#1a73e8'});o.push(__t.grp.color);_m('b',{n:'B',c:'#e8572a'});_m('a',{n:'A',c:'#1a73e8'});o.push(__t.grp.color);
     _m('b',{n:'B',c:'#e8572a',la:-33.43,lo:-70.65});_m('b',{n:'B',c:'#e8572a',la:-33.43,lo:-70.649});_m('b',{n:'B',c:'#e8572a',la:-33.43,lo:-70.64899});o.push(Math.round(__t.grp.members.b.h));return o});
   t.eq(r,['#1a73e8','#8e44ad',90],0,'con id menor no cambia; con id mayor toma uno libre')}},
];
