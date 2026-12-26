# Ajustes del proyecto Android generado por Capacitor: permisos, voz, iconos, complementos USB y batería y versión.
import json, os, re, shutil, sys
A='android/app/src/main'
m=open(f'{A}/AndroidManifest.xml').read()
perms=['ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION','CAMERA','FOREGROUND_SERVICE','FOREGROUND_SERVICE_LOCATION','POST_NOTIFICATIONS','VIBRATE','WAKE_LOCK']
add=''.join(f'    <uses-permission android:name="android.permission.{p}" />\n' for p in perms if p not in m)
add+='    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
add+='    <queries>\n        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>\n    </queries>\n'
m=m.replace('</manifest>',add+'</manifest>')
m=m.replace('android:name=".MainActivity"','android:name=".MainActivity"\n            android:screenOrientation="portrait"',1)
open(f'{A}/AndroidManifest.xml','w').write(m)
s=open(f'{A}/res/values/strings.xml').read()
if 'capacitor_background_geolocation_notification_channel_name' not in s:
    s=s.replace('</resources>','    <string name="capacitor_background_geolocation_notification_channel_name">BiciCleteam · navegación</string>\n</resources>')
open(f'{A}/res/values/strings.xml','w').write(s)
bg=f'{A}/res/values/ic_launcher_background.xml'
if os.path.exists(bg):
    open(bg,'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B0D10</color>\n</resources>\n')
for d in os.listdir('res'):
    for f in os.listdir(f'res/{d}'):
        os.makedirs(f'{A}/res/{d}',exist_ok=True);shutil.copy(f'res/{d}/{f}',f'{A}/res/{d}/{f}')
# pantalla de inicio: el icono de la app sobre su fondo oscuro (antes salía la imagen de fábrica de Capacitor)
st=f'{A}/res/values/styles.xml';x=open(st).read();old='<item name="android:background">@drawable/splash</item>'
if x.count(old)!=1:sys.exit('styles.xml cambió: revisa patch.py antes de poner la pantalla de inicio')
open(st,'w').write(x.replace(old,'<item name="windowSplashScreenBackground">@color/ic_launcher_background</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/splash_cadencia</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'))
# complemento nativo propio «BiciUsb» (USB OTG del ciclocomputador, docs/BSC200.md): se copia al paquete de la app y se registra
pkg=json.load(open('capacitor.config.json'))['appId'];jd=f'{A}/java/'+pkg.replace('.','/')
# y «BiciBattery» (nivel de batería para el monitor de energía, docs/COPILOTO.md): solo lectura, sin permisos nuevos
# y «BiciDrive» (permiso de Google Drive para el respaldo, docs/DRIVE.md): usa Google Play Services
for pl in ('BiciUsbPlugin','BiciBatteryPlugin','BiciDrivePlugin'):shutil.copy(f'native/{pl}.java',f'{jd}/{pl}.java')
ma=open(f'{jd}/MainActivity.java').read()
if 'BiciUsbPlugin' not in ma:
    if not re.search(r'class MainActivity extends BridgeActivity\s*\{\s*\}',ma):sys.exit('MainActivity.java cambió: revisa patch.py antes de registrar BiciUsb')
    ma=re.sub(r'class MainActivity extends BridgeActivity\s*\{\s*\}','class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(BiciUsbPlugin.class);\n        registerPlugin(BiciBatteryPlugin.class);\n        registerPlugin(BiciDrivePlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}',ma)
    open(f'{jd}/MainActivity.java','w').write(ma)
run=os.environ.get('GITHUB_RUN_NUMBER','1')
# android/BETA: número de la beta (1 → «1.124-beta1»); sin ese archivo la versión queda como antes («1.124»)
beta=open('BETA').read().strip() if os.path.exists('BETA') else ''
ver=f'1.{run}'+(f'-beta{beta}' if beta else '')
g=open('android/app/build.gradle').read()
g=re.sub(r'versionCode \d+',f'versionCode {run}',g);g=re.sub(r'versionName "[^"]*"',f'versionName "{ver}"',g)
dep='com.google.android.gms:play-services-auth:22.0.0'
if dep not in g:
    g,k=re.subn(r'\ndependencies \{\n',f'\ndependencies {{\n    implementation "{dep}"\n',g,count=1)
    if not k:sys.exit('build.gradle cambió: no se pudo agregar play-services-auth')
open('android/app/build.gradle','w').write(g)
print('Proyecto ajustado, versión '+ver)
