# Salida grupal y ubicación compartida — Fase 1: auditoría y plan (2026-12-22)

Pedido del usuario: «PROMPT MAESTRO – EVOLUCIÓN DEL MÓDULO DE UBICACIÓN COMPARTIDA Y NAVEGACIÓN EN GRUPO». Este documento es la
**fase 1 (auditoría)**. No se cambió código de la app.

## 1. Arquitectura actual

- App web estática (GitHub Pages) + Android con Capacitor 8. JavaScript sin framework, módulos clásicos en `js/` unidos por
  `tools/build.js`. Mapa Leaflet (Mapbox Outdoors / OpenStreetMap). **No hay servidor propio, cuentas de usuario ni base de datos
  en la nube**: todo vive en el teléfono (`localStorage`, `js/database/rides-store.js`).
- GPS: `js/navigation/nav.js`. En Android usa `BackgroundGeolocation` (servicio en primer plano con notificación, sigue con la
  pantalla apagada); en la web, `navigator.geolocation`. Graba la salida (`nav.rec`) y llama a `grpSelf()` en cada posición.
- Motor de rutas: BRouter (`brouter.de`), el mismo del planificador.
- Sensores Bluetooth (`js/sensors/ble.js`) y BSC200 (`js/devices/`) van aparte y no tocan el grupo.

## 2. Lo que ya existe (`js/live/live.js`, `js/share/share.js`)

| Función | Estado |
|---|---|
| **Grupo en vivo**: unirse con el link de «Compartir ruta» (incluye la ruta, un id y una clave) | Funciona |
| Transporte: MQTT sobre WebSocket a un servidor público gratuito (`broker.hivemq.com`) | Funciona, sin garantía de servicio |
| Cifrado de extremo a extremo AES-GCM con la clave del link: el servidor no ve posiciones ni nombres | Funciona |
| Cada integrante publica su posición cada 10 s como máximo; la última queda 30 min en el servidor | Funciona |
| Lista y marcadores de integrantes, «X adelante / atrás» sobre la ruta, velocidad, antigüedad | Funciona |
| Aviso si alguien queda más atrás o adelante que 500 m / 1 km / 2 km | Funciona, sin tiempo de persistencia |
| Chip del grupo en la pantalla de navegación | Funciona |
| **Sígueme en vivo**: link para que alguien vea dónde vas (solo mira) | Funciona |
| SOS (`js/emergency/sos.js`): WhatsApp/SMS al contacto de emergencia con la ubicación | Funciona, no avisa al grupo |

## 3. Incompleto o con errores

- **Sin roles ni administración**: quien tiene el link entra; no hay aprobación, expulsión, guía ni salida «creada» con nombre,
  hora, punto de encuentro o descripción. No hay «mis grupos», próximas salidas ni historial grupal.
- **Suplantación posible**: cualquiera con el link puede publicar con el nombre de otro (no hay firma por integrante).
- **Fuera de la navegación** la posición del grupo usa `navigator.geolocation`, que Android detiene con la pantalla apagada.
- Sin orden por marca de tiempo: una posición vieja que llega tarde puede pisar una nueva. Sin filtro de saltos GPS.
- Envío fijo cada 10 s aunque estés detenido (gasta datos y batería), y no hay cola mientras falta Internet.
- Estados de los integrantes: solo «hace N min»; no distingue detenido, sin GPS, sin conexión, pausado.
- Avisos de separación sin persistencia (un salto GPS puede disparar una falsa alarma); no hay aviso de detenido.
- Sin mensajes rápidos, sin SOS al grupo, sin informe grupal.
- La ruta del grupo es la del link: el guía no puede cambiarla para todos.

## 4. Límites técnicos (no se ocultan)

- **Sin servidor propio** no puede haber cuentas, contactos dentro de la app ni notificaciones push con la app cerrada.
  La invitación será por link, código o QR (WhatsApp u otra app). La «aprobación del administrador» y la «expulsión» se pueden
  hacer con criptografía entre los teléfonos (ver §6), sin servidor.
- El servidor MQTT público es gratuito y sin garantía: puede estar caído o limitar el tráfico. La app debe seguir navegando sin él
  y reintentar sola. El servidor ve metadatos (que un id publica y cuándo), no el contenido.
- Foto de perfil: la app no tiene fotos de usuario; se usará la inicial con color.
- Ruta de reincorporación: se puede pedir a BRouter cuando hay Internet; sin Internet solo la ruta ya cargada (no se inventan giros).
- La prueba con 3 teléfonos reales solo la puede hacer el usuario. Aquí se probará con 3 navegadores y un servidor MQTT simulado,
  y se documentará como simulado.

## 5. Riesgos de seguridad

- Link = acceso. Hoy un link reenviado da acceso para siempre a ese grupo. → Aprobación del administrador y rotación de clave.
- Suplantación dentro del grupo. → Firma ECDSA por integrante (la clave privada no sale del teléfono).
- Retención: el servidor guarda la última posición 30 min. → Se mantiene la expiración y al terminar o salir se borra.
- Compartir fuera de una salida activa. → Solo con la salida iniciada y con consentimiento explícito; botón Pausar siempre visible.

## 6. Decisión técnica propuesta: seguir con MQTT público + cifrado de extremo a extremo

| Opción | A favor | En contra |
|---|---|---|
| **MQTT público + cifrado (actual, mejorado)** | Gratis, sin cuentas ni claves en la app, ya funciona, el servidor no ve nada | Sin garantía de servicio; la seguridad depende de la criptografía en los teléfonos |
| Firebase / Firestore | Confiable, reglas de acceso | Requiere proyecto y cuenta de Google del usuario, configuración en la app, límites de la capa gratis, cuentas de usuario |
| Supabase Realtime | Similar a Firebase, código abierto | Proyecto propio, se pausa si no se usa, cuentas, configuración |
| Servidor propio | Control total | Hay que alojarlo y pagarlo; contradice «gratuita» |

Diseño propuesto (protocolo v2, compatible con el link actual):
- **Salida grupal** con id único, nombre, encuentro, hora, ruta, distancia, velocidad objetivo, descripción y privacidad.
- **Identidad por teléfono**: par de claves ECDSA (firma) y ECDH (recibir claves) creado en el teléfono. Cada mensaje va firmado.
- **Unirse**: el link o el código (p. ej. `BCT-7K3Q-92XF`) abre una «sala de espera» cifrada; el administrador ve la solicitud y
  aprueba o rechaza. Al aprobar, le envía la clave del grupo cifrada solo para ese teléfono. Grupo «abierto»: entra sin aprobación.
- **Roles**: administrador (aprueba, expulsa, cede rol), guía (cambia la ruta y el punto de encuentro), participante. Cada
  teléfono verifica la firma y el rol antes de aceptar un cambio.
- **Expulsar**: el administrador crea una clave nueva y la envía a los que quedan; el expulsado deja de poder leer.
- **Posiciones**: GPS de BiciCleteam (el mismo de la grabación; sin segundo registro). Envío adaptativo: cada 5 s en movimiento
  rápido, 15 s lento, 60 s detenido, nada si no cambió; marca de tiempo y número de secuencia (una vieja no pisa una nueva);
  filtro de saltos imposibles; cola local si no hay Internet (se envía solo la última posición, no el historial).
- **Estados**: en movimiento, detenido, GPS sin señal, sin conexión, ubicación vieja, compartición pausada.
- **Mensajes rápidos y SOS al grupo**: firmados, con confirmación para el SOS.

## 7. Plan por etapas (cada una se prueba, se publica con autorización y se valida en el teléfono)

1. **Núcleo y salidas**: protocolo v2 (identidad, firma, salida grupal, roles), pantalla Grupo (Crear salida, Unirse con link o
   código, Mis salidas, Próximas, Historial), aprobación, expulsión, abandonar, pausar y consentimiento. Envío adaptativo, orden
   por marca de tiempo, filtro de saltos, cola sin Internet, reconexión.
2. **Mapa grupal**: marcadores con dirección y estado, tarjeta del integrante, distancias, avisos de separación con persistencia
   (100 m / 250 m / 500 m / 1 km / personalizada) y de detención prolongada; aviso al administrador por desconexión larga.
3. **Navegación compartida y reencuentro**: el guía cambia la ruta o el punto de encuentro y llega a todos; progreso de cada uno;
   desvío con tolerancia; punto de reencuentro sobre la ruta; ruta de reincorporación con BRouter si hay Internet; subgrupos.
4. **Comunicación y seguridad**: mensajes rápidos, SOS al grupo (y al contacto de emergencia como hoy).
5. **Informes**: individual (la salida grabada de siempre) e informe grupal (participantes, horarios, quién terminó, incidencias,
   separaciones, puntos de encuentro), guardado en el historial grupal.

Pruebas: unitarias del protocolo y de los cálculos; de integración con 3 navegadores y un servidor MQTT simulado (separación,
detención, pérdida y vuelta de Internet, cambio de ruta, desvío, mensajes, SOS, expulsión, usuario externo sin acceso);
regresión completa. Pendiente siempre: prueba con 3 teléfonos reales, batería y datos medidos en una salida real.
