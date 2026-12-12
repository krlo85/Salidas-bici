# Ajustes del proyecto Android generado por Capacitor: permisos, voz, iconos y versión.
import os, re, shutil, sys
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
run=os.environ.get('GITHUB_RUN_NUMBER','1')
g=open('android/app/build.gradle').read()
g=re.sub(r'versionCode \d+',f'versionCode {run}',g);g=re.sub(r'versionName "[^"]*"',f'versionName "1.{run}"',g)
open('android/app/build.gradle','w').write(g)
print('Proyecto ajustado, versión 1.'+run)
