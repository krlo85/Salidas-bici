# iGPSPORT Ride — integración y sincronización

Estado (2026-12-20): **vía alternativa (archivos FIT) implementada y probada en Chromium · vía oficial preparada, SIN HABILITAR**:
falta la aprobación de iGPSPORT. No probada con una cuenta real ni en el teléfono. **No está terminada.**

## 1. Lo que se investigó (y lo que no se pudo)
- `https://www.igpsport.com/support/app/openapi` **no se pudo abrir** desde el entorno de desarrollo (el dominio no está permitido en la red de
  la sesión). Lo que se sabe sale de buscadores que citan esa página:
  - iGPSPORT tiene una **plataforma abierta para la app iGPSPORT Ride con OAuth 2.0**.
  - El acceso se **solicita por correo**: se llena un perfil de desarrollador y se envía a iGPSPORT (`global@igpsport.com`, según la
    página citada; confirmarlo en la página oficial) para revisión.
  - **No hay documentación pública** de endpoints, permisos (scopes), duración de tokens, límites de solicitudes ni avisos (webhooks):
    se entregan con el acceso aprobado. Por eso **no se escribió ninguna URL de iGPSPORT** en el código.
- Existen clientes no oficiales (p. ej. «igpsport-sync», paquetes en Go y Python) que entran con **correo y contraseña** contra endpoints
  privados. **No se usan**: piden la contraseña del usuario y dependen de una API no publicada ni autorizada.
- Sin API oficial no hay forma legítima de automatizar la descarga: la alternativa real es exportar el FIT desde iGPSPORT Ride.

## 2. Arquitectura
```
App iGPSPORT Ride ──(exportar FIT)──► Ajustes › iGPSPORT y archivos FIT › «Importar archivos FIT» ─┐
                                                                                       ├─► importActs() ─► salida (misma forma que una grabada)
iGPSPORT Open Platform ◄─OAuth─ igpsport-worker ◄── IG_ADAPTER (list, fit) ─► igSync ──┘        + archivo original en IndexedDB raw:<id>
```
- **Un solo motor**: `importActs` (`js/integrations/act-import.js`), el mismo de Historial › Cronología › Importar. Lector FIT propio, mismas
  reglas de desnivel, tiempos y sensores; la salida entra a Rendimiento, zonas, carga, subidas, perfil y comparador igual que una grabada.
- **`js/integrations/igpsport.js`**: tarjeta, vinculación, sincronización, historial. Contrato del adaptador oficial:
  `IG_ADAPTER.list(since) → {items:[{id, start (ms), name}], next?}` y `IG_ADAPTER.fit(id) → bytes del FIT original`.
- **`igpsport-worker/`** (Cloudflare Worker, como el de Strava): guarda el secreto de la app; hace el OAuth 2.0 estándar (código de
  autorización, RFC 6749; revocación RFC 7009 si existe). Las URL de iGPSPORT van en variables de `wrangler.toml`. `/activities`,
  `/activities/:id/fit` y `/webhook` responden **501 (pendiente)** hasta tener la documentación oficial.

### Datos que se conservan
- En la salida (`act`): distancia, tiempo total y en movimiento, velocidad media y máxima, pulso medio y máximo, cadencia media y máxima,
  potencia media y máxima, **potencia normalizada** (`np`, si el equipo la trae), desnivel + y −, altitud, GPS, **temperatura** (`tempAvg`,
  `tempMax`), **calorías del equipo** (`kcal`; el Análisis y el Comparador las usan en vez de la estimación), **vueltas** (`laps`: inicio,
  tiempos, distancia, calorías, pulso, cadencia, potencia, desnivel), fecha y hora, equipo (`dev`), origen (`via`: `igpsport` o
  `igpsport-archivo`), id de iGPSPORT (`igps`) y huella del archivo (`fitHash`).
- **Archivo original completo** en IndexedDB `raw:<id de la salida>` (`impRaw`/`impRawGet`), sin reducir a 2.500 puntos: todas las series y
  sensores quedan disponibles para análisis futuros. Hasta 15 MB por archivo. **No va en el respaldo JSON** (pesaría demasiado): si se
  restaura un respaldo, la salida está completa pero sin el archivo original.

### Sin duplicados
En orden: id de iGPSPORT (`act.igps`) → huella SHA-256 del archivo (`act.fitHash`, FNV-1a si no hay `crypto.subtle`) → `srcId` del FIT
(número de serie + hora de creación) → misma salida por inicio ±2 min y distancia ±5 % (`rideDup`, también contra salidas grabadas con el
teléfono). La sincronización además no descarga lo que ya tiene (`igHas`).

### Sincronización
- Manual: «Sincronizar ahora». Automática: al abrir la app, al volver a ella y al recuperar la conexión, como mínimo cada 3 h.
- Error general (red, servidor, límite): espera creciente 1, 2, 4, 8 min … hasta 6 h (`igWait`). Error de una actividad: queda en
  **Pendientes** y se reintenta en la siguiente sincronización aunque ya no venga en la lista.
- Lo que no es bicicleta se omite en la automática (sin preguntar) y queda en el historial.
- Historial: últimas 100 operaciones (fecha, vía, resultado, mensaje), sin datos sensibles; se ven las últimas 30.

### Seguridad
- Nunca se pide ni se guarda la contraseña de iGPSPORT. El secreto de la app vive solo en el Worker.
- `state` aleatorio por vinculación (protege de vincular una cuenta ajena); el Worker solo acepta URL de retorno de una lista (`ALLOWED_REDIRECT`).
- Token en `salidas-bici-igpsport-token`, **fuera del respaldo** (`BK_SKIP`); nunca en mensajes, historial ni consola. «Desconectar» pide
  revocar y borra el token; las salidas importadas se quedan.
- **Pendiente**: en Android, guardar el token en almacenamiento cifrado (Keystore) con un plugin nativo; hoy queda en el almacenamiento de
  la app (igual que Strava), que solo esa app puede leer.

## 3. Lo que falta y por qué
| Pendiente | Bloqueo |
|---|---|
| Endpoints de actividades, FIT y avisos en el Worker | Documentación oficial de iGPSPORT (llega con el acceso aprobado) |
| `IG_CFG` (client id y URL del Worker) en `js/integrations/igpsport.js` | Aprobación de iGPSPORT + publicar el Worker |
| Vincular desde la APK | Enlace de retorno nativo (App Links o esquema propio + `@capacitor/app`), según lo que iGPSPORT acepte como `redirect_uri`. Hoy se vincula en la web |
| Sincronización con la app cerrada (Android WorkManager) | Plugin nativo (p. ej. `@capacitor/background-runner`); sin API oficial no hay nada que consultar. Hoy: al abrir/volver a la app |
| Recibir el FIT con «Compartir → BiciCleteam» desde iGPSPORT Ride | Código nativo (intent-filter `ACTION_SEND` + plugin para pasar el archivo a la web); no se agregó sin poder probarlo en un teléfono |
| TCX | El lector aún no lo soporta (FIT y GPX sí) |
| Prueba con cuenta real y en el teléfono | Todo lo anterior |

## 4. Cómo habilitar la sincronización oficial (cuando iGPSPORT apruebe)
1. Solicitar el acceso en la página Open API de iGPSPORT (perfil de desarrollador por correo). Datos a indicar: app BiciCleteam, uso
   (leer actividades y descargar el FIT del propio usuario), URL de retorno `https://krlo85.github.io/Salidas-bici/`, gratuita y sin publicidad.
2. Con la documentación: completar en `igpsport-worker/wrangler.toml` `IGPS_CLIENT_ID`, `IGPS_AUTH_URL`, `IGPS_TOKEN_URL`
   (y `IGPS_REVOKE_URL`, `IGPS_SCOPE` si existen); `npx wrangler secret put IGPS_CLIENT_SECRET`; programar en `worker.js` `/activities`
   y `/activities/:id/fit` (y `/webhook` si iGPSPORT avisa) con el formato común del §2, respetando sus límites.
3. Publicar el Worker (`npx wrangler deploy`) y poner `IG_CFG={client:'…',worker:'https://…workers.dev'}` en `js/integrations/igpsport.js`
   (el client id no es secreto).
4. Probar con la cuenta real: vincular, sincronizar 1 y varias actividades, cerrar y abrir la app, desconectar y volver a vincular.
5. Para la APK: enlace de retorno nativo y, si se quiere sincronizar con la app cerrada, WorkManager.

## 5. Pruebas
`tests/integration/igpsport.test.js` (10 casos, Chromium; la vía oficial contra un servidor **simulado** que imita el contrato del Worker, no
contra iGPSPORT): tarjeta sin aprobación (sin solicitudes a iGPSPORT ni campo de contraseña), importar FIT conservando vueltas, calorías,
temperatura, potencia normalizada y el archivo íntegro (mismos bytes y SHA-256), mismo archivo con otro nombre, vinculación → token →
varias actividades → Rendimiento, código inválido y `state` ajeno, sesión tras reabrir + manual y automática sin duplicados, red caída y
servidor con error (pendientes, espera 1 → 2 min, recuperación), renovación por vencimiento y por rechazo 401 y revocación, desconectar y
volver a vincular, sincronización al volver a la app y token fuera del respaldo.
