/* BiciCleteam · video del vuelo 3D (archivo MP4 H.264)
   Script clásico: comparte el ámbito global con los demás archivos de js/ (orden en index.html). Ver docs/MODULES.md
   El video se arma cuadro a cuadro (WebCodecs) y no grabando la pantalla: cada cuadro espera su mapa y dura lo mismo, así no se salta aunque el
   teléfono vaya lento. Antes se usaba MediaRecorder: según el teléfono salía WebM o un MP4 por trozos, que la galería y WhatsApp no abren. */
const FV_RATE=7e6,FV_COD=['avc1.42E01F','avc1.4D401F','avc1.64001F','avc1.640028'];
let fvOut=null;/* último video: {blob, fn, text, url} */
const fvCfg=codec=>({codec,width:FLY_W,height:FLY_H,bitrate:FV_RATE,framerate:FLY_FPS,avc:{format:'avc'}});
async function fvCodecs(){const o=[];if(window.VideoEncoder&&window.VideoFrame)for(const c of FV_COD)try{if((await VideoEncoder.isConfigSupported(fvCfg(c))).supported)o.push(c)}catch(e){}return o}
const fvWait=ms=>new Promise(r=>setTimeout(r,ms));
/* arma el video con un códec; devuelve el archivo, o null si se canceló */
async function fvMake(codec,job){
  const tg=new Mp4Muxer.ArrayBufferTarget(),mux=new Mp4Muxer.Muxer({target:tg,video:{codec:'avc',width:FLY_W,height:FLY_H,frameRate:FLY_FPS},fastStart:'in-memory'});let err=null;
  const enc=new VideoEncoder({output:(c,m)=>{try{mux.addVideoChunk(c,m)}catch(e){err=err||e}},error:e=>{err=err||e}});
  try{enc.configure(fvCfg(codec));const N=Math.ceil(fly.len*FLY_FPS),us=1e6/FLY_FPS;let slow=0,y=performance.now();
    for(let i=0;i<=N;i++){if(job.stop)return null;if(err)throw err;
      flyDraw(i/FLY_FPS);
      /* si falta mapa en este cuadro se espera, hasta 1,5 s; sin internet no se queda pegado */
      if(slow<8&&!fly.map.areTilesLoaded()){const t=performance.now();while(!job.stop&&performance.now()-t<1500&&!fly.map.areTilesLoaded())await fvWait(25);if(job.stop)return null;if(!fly.map.areTilesLoaded())slow++;flyDraw(i/FLY_FPS)}
      const f=new VideoFrame(fly.comp,{timestamp:Math.round(i*us),duration:Math.round(us)});try{enc.encode(f,{keyFrame:i%(FLY_FPS*2)===0})}finally{f.close()}
      while(enc.encodeQueueSize>6&&!err&&!job.stop)await fvWait(4);
      if(performance.now()-y>90){$('#flyRec').textContent=`Creando video… ${Math.round(i/N*100)} %`;await fvWait(0);y=performance.now()}}
    await enc.flush();if(err)throw err;mux.finalize();return job.stop?null:new Blob([tg.buffer],{type:'video/mp4'})}
  finally{if(enc.state!=='closed')enc.close()}}
async function flyRecord(){if(!fly||fly.job)return;const me=fly,job=me.job={stop:false},B=$('#flyRec');cancelAnimationFrame(me.raf);me.playing=false;
  B.disabled=true;B.textContent='Creando video…';$('#fly').classList.add('rec');fvAwake(true);let blob=null,why='';
  try{const C=await fvCodecs();if(!C.length)why='Este teléfono o navegador no puede crear videos MP4. Actualiza Chrome y Android System WebView en Play Store.';
    else{await loadScript('vendor/mp4-muxer/mp4-muxer.js');
      for(const c of C){if(job.stop)break;try{blob=await fvMake(c,job);break}catch(e){console.warn('video',c,e);why='No se pudo crear el video. Cierra otras apps e inténtalo de nuevo.'}}}}
  catch(e){console.warn('video',e);why='No se pudo crear el video. Revisa tu conexión e inténtalo de nuevo.'}
  fvAwake(false);me.job=null;$('#fly').classList.remove('rec');B.disabled=!fly;B.innerHTML=ic('rec')+' Crear video';
  if(job.stop||fly!==me)return;if(!blob)return toast(why);
  fvShow(blob,fileName(me.name)+'-3d.mp4',(!me.src.ride&&share&&share.text)||('🚴 '+me.name+' · '+me.src.end.map(x=>x[1]).join(' · ')+' · hecho con BiciCleteam'))}
/* pantalla encendida mientras se arma (salvo que la navegación ya la maneje) */
let fvLock=null;
async function fvAwake(on){if(nav)return;try{if(CAP)await NP.KeepAwake[on?'keepAwake':'allowSleep']();else if(on&&navigator.wakeLock)fvLock=await navigator.wakeLock.request('screen');else if(fvLock){fvLock.release();fvLock=null}}catch(e){}}
/* el video terminado se ve en la misma pantalla antes de compartirlo */
function fvShow(blob,fn,text){fvClose();fvOut={blob,fn,text,url:URL.createObjectURL(blob)};const v=$('#fvVid');v.src=fvOut.url;$('#fvOut').hidden=false;$('#fvInfo').textContent=`Video MP4 · ${nf(blob.size/1048576,1)} MB`;v.play().catch(()=>{})}
function fvClose(){const v=$('#fvVid');$('#fvOut').hidden=true;if(!fvOut)return;v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(fvOut.url);fvOut=null}
/* escribe un archivo grande por partes: un video entero de una vez podía quedar sin memoria */
async function fvWrite(blob,path,directory,FS=NP.Filesystem){const K=3*262144;let uri='';
  for(let i=0;i<blob.size||i===0;i+=K){const b=new Uint8Array(await blob.slice(i,i+K).arrayBuffer());let s='';for(let j=0;j<b.length;j+=8192)s+=String.fromCharCode.apply(null,b.subarray(j,j+8192));
    const o={path,directory,data:btoa(s)};if(i===0)uri=(await FS.writeFile({...o,recursive:true})).uri;else await FS.appendFile(o)}
  return uri}
async function fvSave(){if(!fvOut)return;const {blob,fn}=fvOut,b=$('#fvSave');b.disabled=true;
  try{if(CAP){let ok='';for(const [dir,w] of [['DOCUMENTS','Documentos/BiciCleteam'],['EXTERNAL','la carpeta de la app']])try{await fvWrite(blob,'BiciCleteam/'+fn,dir);ok=w;break}catch(e){console.warn('video en '+dir,e)}
      toast(ok?'Video guardado en '+ok:'No se pudo guardar. Usa «Compartir».')}
    else{const a=document.createElement('a');a.href=fvOut.url;a.download=fn;document.body.append(a);a.click();a.remove();toast('Video descargado')}}
  finally{b.disabled=false}}
$('#fvSave').onclick=fvSave;$('#fvBack').onclick=fvClose;$('#fvShare').onclick=async e=>{if(!fvOut)return;const b=e.currentTarget;b.disabled=true;try{await shareFile(fvOut.blob,fvOut.fn,'video/mp4',fvOut.text)}finally{b.disabled=false}};
/* comparte un archivo (imagen o video) con su texto; si no se puede, lo descarga y copia el texto */
async function shareFile(blob,fn,mime,text){
  if(CAP){try{const uri=await fvWrite(blob,fn,'CACHE');await NP.Share.share({title:'Ruta BiciCleteam',text,files:[uri],dialogTitle:'Compartir la ruta'})}
    catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('No se pudo compartir el archivo')}return}
  try{const f=new File([blob],fn,{type:mime});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text});return}}
  catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.append(a);a.click();a.remove();
  if(text)try{await navigator.clipboard.writeText(text);toast('Archivo descargado · el link quedó copiado');return}catch(e){}toast('Archivo descargado')}
