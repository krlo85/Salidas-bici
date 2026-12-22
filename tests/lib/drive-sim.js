/* Google Drive simulado (carpeta privada) para las pruebas de respaldo y sincronización. D.files es «la nube»; se puede compartir entre páginas */
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'Location'};
let seq=0;const now=D=>new Date(Date.UTC(2026,11,22,12,0,0)+(++D.clock)*1000).toISOString();
exports.cloud=(o={})=>Object.assign({files:[],clock:0,puts:0,status401:0,status429:0,down:0,sess:{}},o);
exports.add=(D,name,body,x={})=>{const f={id:'f'+(++seq),name,modifiedTime:now(D),body,...x};D.files.push(f);return f};
exports.route=(p,D)=>p.route(/www\.googleapis\.com/,async r=>{const q=r.request(),u=new URL(q.url()),m=q.method(),js=(o,s=200)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(o)});
  if(m==='OPTIONS')return r.fulfill({status:204,headers:H});
  if(D.failAfter!=null&&D.failAfter--<=0)return r.abort();
  if(D.status401>0){D.status401--;return js({},401)}if(D.status429>0){D.status429--;return js({},429)}
  if(u.searchParams.get('uploadType')==='resumable'){const id=u.pathname.split('/files/')[1]||null,s='s'+(++seq);D.sess[s]={id,meta:JSON.parse(q.postData())};
    if(!id&&(D.sess[s].meta.parents||[])[0]!=='appDataFolder')return js({},400);return r.fulfill({status:200,headers:{...H,Location:'https://www.googleapis.com/upload/'+s}})}
  if(m==='PUT'){const s=D.sess[u.pathname.split('/').pop()];D.puts++;let f=D.files.find(x=>x.id===s.id);if(!f){f={id:'f'+(++seq)};D.files.push(f)}Object.assign(f,{name:s.meta.name,body:q.postData(),modifiedTime:now(D)});return js({id:f.id})}
  const id=u.pathname.split('/files/')[1];
  if(id&&m==='DELETE'){D.files=D.files.filter(x=>x.id!==id);return r.fulfill({status:204,headers:H})}
  if(id){D.down++;const f=D.files.find(x=>x.id===id);return f?r.fulfill({status:200,headers:H,body:f.body}):js({},404)}
  /* consulta: name contains 'x' / name = 'x', unidas con or */
  const c=[...(u.searchParams.get('q')||'').matchAll(/name (contains|=) '([^']*)'/g)];
  const L=D.files.filter(f=>c.some(([,op,v])=>op==='='?f.name===v:f.name.startsWith(v))).sort((a,b)=>a.modifiedTime<b.modifiedTime?1:-1).map(({body,...f})=>f);
  const pg=+(u.searchParams.get('pageToken')||0),N=D.page||1000;return js({files:L.slice(pg,pg+N),...(pg+N<L.length?{nextPageToken:String(pg+N)}:{})})});
/* app Android con el complemento BiciDrive simulado */
exports.android=p=>p.addInitScript(()=>{const noop=new Proxy({},{get:()=>async()=>({})});window.__drv={token:[],clear:[]};let n=0;
  const BiciDrive={async token(o){window.__drv.token.push(o.interactive);if(!window.__perm&&!o.interactive)return {need:true};if(window.__cfg){const e=new Error('[28444] Developer console is not set up correctly.');e.code='10';throw e}window.__perm=true;return {token:'tk'+(++n)}},async clear(o){window.__drv.clear.push(o.token)}};
  window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({BiciDrive,BackgroundGeolocation:{addWatcher:async()=>'w',removeWatcher:async()=>{}}},{get:(t,k)=>t[k]||noop})}});
/* web: ventana de Google simulada */
exports.web=p=>p.route('https://accounts.google.com/**',r=>r.fulfill({contentType:'text/javascript',body:"window.google={accounts:{oauth2:{revoke(){},initTokenClient(){const c={requestAccessToken(){setTimeout(()=>c.callback({access_token:'web1',expires_in:3600}),10)}};return c}}}}"}));
exports.dialogs=p=>p.on('dialog',d=>{(p.__dlg=p.__dlg||[]).push(d.message());p.__no?d.dismiss():d.accept()});
