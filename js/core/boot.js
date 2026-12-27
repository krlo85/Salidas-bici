/* BiciCleteam · arranque: se ejecuta al final, cuando todos los módulos ya están cargados
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md */
/* ---------- inicio ---------- */
(async()=>{
/* al volver IndexedDB durante la sesión (BUG-002): recargar fotos, subidas, lista y revisar la grabación interrumpida */
onStoreRecover.push(()=>photosLoad(),async()=>{clLoaded=false;await clLoad()},()=>{renderRides();buildPace();renderPace();checkGoals()},()=>recCheck());
$('#stRetry').onclick=async()=>{const b=$('#stRetry');b.disabled=true;try{if(!await idbRetryNow())toast('El almacenamiento sigue sin responder: se reintentará solo')}finally{b.disabled=false}};
await initDB();await terrLoad();upMigrate();clLoad();photosLoad();
$('#fDate').value=ymd(new Date(Date.now()+864e5));wxWhenTx();
renderSports();drawMarkers();paint();renderRides();
try{const d=JSON.parse(localStorage.getItem(LSD));
  if(d&&SPORTS[d.sport]){sport=d.sport;$('#fSpd').value=SPORTS[sport].v;renderSports()}
  if(d&&d.name)$('#fName').value=d.name;if(d&&d.edit&&load().some(r=>r.id===d.edit)){editId=d.edit;$('#planT').textContent='Editando: '+(d.name||'ruta')}updEditUI();
  if(d&&d.wps&&d.wps.length){wps=d.wps.map(normW);drawMarkers();recompute();map.fitBounds(L.latLngBounds(wps.map(w=>[w.lat,w.lng])),{padding:[40,40],maxZoom:15});wps.forEach(nameWp)}
}catch(e){}
buildPace();renderPace();checkGoals();
try{await recCheck()}catch(e){console.warn('recuperar grabación',e)}
readShared();
try{const g=JSON.parse(localStorage.getItem(GK));if(g&&g.id)joinGroup(g.id,g.k,g.name,g.pid,g.color)}catch(e){}
})();
