/* BiciCleteam · genera el icono «Cadencia» (radios que crecen de azul a rojo) desde un solo dibujo.
   Uso: node tools/icons.js   → icon-*.png (web), el icono del encabezado (index.html), android/res/mipmap-* (Android antiguo) y los vectores del icono adaptable, el de un solo tono y la pantalla de inicio.
   Solo hace falta volver a correrlo si cambia el dibujo; los archivos generados van en el repositorio. */
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const R=path.join(__dirname,'..'),BG='#0B0D10',HUB='#FFFFFF';
const COL=['#2585E8','#2585E8','#269B69','#269B69','#E99528','#E99528','#E53945','#E53945'];/* colores de velocidad, altitud, potencia y pulso */
const CX=45.5,CY=52,W=7.8,HR=6.8,n=v=>+v.toFixed(2);/* lienzo de 100×100, centrado a la vista */
const pt=(a,r)=>`${n(CX+r*Math.sin(a*Math.PI/180))},${n(CY-r*Math.cos(a*Math.PI/180))}`;
const RAY=COL.map((c,i)=>({c,d:`M${pt(-150+i*40,16)}L${pt(-150+i*40,20+i*2.8)}`}));
const HUBD=`M${n(CX-HR)},${CY}a${HR},${HR} 0 1,0 ${2*HR},0a${HR},${HR} 0 1,0 ${-2*HR},0Z`;
const svg=(s,{r=0,k=1,bg=BG}={})=>`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 100 100"><rect width="100" height="100" rx="${r}" fill="${bg}"/><g transform="translate(${50-50*k} ${50-50*k}) scale(${k})" stroke-width="${W}" stroke-linecap="round">${RAY.map(p=>`<path d="${p.d}" stroke="${p.c}"/>`).join('')}<path d="${HUBD}" fill="${HUB}"/></g></svg>`;
/* vector de Android: lienzo «dp»; el dibujo de 100 ocupa «span» dp al centro */
const vec=(dp,span,one)=>`<?xml version="1.0" encoding="utf-8"?>
<!-- Generado por tools/icons.js -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="${dp}" android:viewportHeight="${dp}">
    <group android:translateX="${(dp-span)/2}" android:translateY="${(dp-span)/2}" android:scaleX="${span/100}" android:scaleY="${span/100}">
${RAY.map(p=>`        <path android:pathData="${p.d}" android:strokeColor="${one||p.c}" android:strokeWidth="${W}" android:strokeLineCap="round"/>`).join('\n')}
        <path android:pathData="${HUBD}" android:fillColor="${one||HUB}"/>
    </group>
</vector>
`;
const put=(f,s)=>{const p=path.join(R,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s)};
put('android/res/drawable/ic_cadencia.xml',vec(108,72));
put('android/res/drawable/ic_cadencia_mono.xml',vec(108,72,'#FFFFFF'));
put('android/res/drawable/splash_cadencia.xml',vec(288,192));/* Android 12+: 288 dp con lo visible en un círculo de 192 dp */
const ad=`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_cadencia"/>
    <monochrome android:drawable="@drawable/ic_cadencia_mono"/>
</adaptive-icon>
`;
put('android/res/mipmap-anydpi-v26/ic_launcher.xml',ad);put('android/res/mipmap-anydpi-v26/ic_launcher_round.xml',ad);
/* encabezado de la app: el mismo dibujo dentro de index.html */
{const f='index.html',t=fs.readFileSync(path.join(R,f),'utf8'),re=/(<div class="top">\s*)<svg[\s\S]*?<\/svg>/;
  if(!re.test(t))throw new Error('No se encontró el icono del encabezado en index.html');
  put(f,t.replace(re,(m,a)=>a+svg(40,{r:24,bg:'#1A1D23'}).replace('<svg xmlns="http://www.w3.org/2000/svg"','<svg id="appLogo" aria-hidden="true"')))}
(async()=>{const b=await chromium.launch(),p=await b.newPage();
  const png=async(f,s,o,tr)=>{await p.setViewportSize({width:s,height:s});await p.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(s,o)}`);await p.screenshot({path:path.join(R,f),omitBackground:!!tr})};
  for(const s of [180,192,512])await png(`icon-${s}.png`,s,{});
  await png('icon-512-maskable.png',512,{k:.86});
  for(const [d,s] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){await png(`android/res/mipmap-${d}/ic_launcher.png`,s,{r:20},1);await png(`android/res/mipmap-${d}/ic_launcher_round.png`,s,{r:50,k:.92},1)}
  await b.close();console.log('Iconos generados')})();
