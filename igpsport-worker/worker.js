// BiciCleteam · servidor propio para iGPSPORT Open Platform (Cloudflare Workers, plan gratuito). Ver docs/IGPSPORT.md
// Guarda el secreto de la app (que no puede ir en la web ni en la APK) y expone a BiciCleteam un contrato propio y estable:
//   GET  /authorize?redirect_uri&state   → redirige a la página de autorización de iGPSPORT (OAuth 2.0, código de autorización)
//   POST /token    {code, redirect_uri}  → canjea el código por tokens (RFC 6749 §4.1.3)
//   POST /refresh  {refresh_token}       → renueva el token de acceso (RFC 6749 §6)
//   POST /revoke   {token}               → revoca el acceso (RFC 7009), si iGPSPORT publica un endpoint de revocación
//   GET  /activities?since=<ms>          → {items:[{id, start (ms), name}], next?}       ┐ PENDIENTE: responden 501 hasta
//   GET  /activities/:id/fit             → archivo FIT original (bytes)                   │ conocer los endpoints oficiales
//   POST /webhook                        → aviso de actividad nueva, si iGPSPORT lo ofrece ┘ (documentación con acceso aprobado)
// Las URL de iGPSPORT NO están escritas aquí: van en variables (wrangler.toml) cuando iGPSPORT entregue la documentación.
// No se inventan endpoints: mientras falten, la ruta responde 501 y la app muestra «iGPSPORT aún no habilita esta función».
// Nunca se registran tokens ni códigos en los logs.
// Variables: IGPS_CLIENT_ID, IGPS_AUTH_URL, IGPS_TOKEN_URL, IGPS_REVOKE_URL (opcional), IGPS_SCOPE (opcional),
//            ALLOWED_ORIGIN (p. ej. https://krlo85.github.io), ALLOWED_REDIRECT (URL de retorno permitidas, separadas por coma)
// Secreto:   IGPS_CLIENT_SECRET  (npx wrangler secret put IGPS_CLIENT_SECRET)

function cors(env, req) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] || '',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
const pending = h => json({ error: 'pendiente: falta la documentación oficial de iGPSPORT para esta función' }, 501, h);
// solo los campos que la app usa (nunca el secreto)
const pickTokens = j => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_in: j.expires_in, expires_at: j.expires_at, scope: j.scope });
const okRedirect = (env, u) => (env.ALLOWED_REDIRECT || '').split(',').map(s => s.trim()).filter(Boolean).includes(u);

// canje estándar OAuth 2.0 (application/x-www-form-urlencoded, credenciales del cliente en el cuerpo)
async function tokenCall(env, params) {
  const r = await fetch(env.IGPS_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ ...params, client_id: env.IGPS_CLIENT_ID, client_secret: env.IGPS_CLIENT_SECRET }) });
  const j = await r.json().catch(() => ({}));
  return { r, j };
}

export default {
  async fetch(req, env) {
    const h = cors(env, req), url = new URL(req.url), p = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (!env.IGPS_CLIENT_ID || !env.IGPS_CLIENT_SECRET || !env.IGPS_AUTH_URL || !env.IGPS_TOKEN_URL) return json({ error: 'servidor sin configurar' }, 501, h);
    try {
      if (p === '/authorize' && req.method === 'GET') {
        const ru = url.searchParams.get('redirect_uri') || '', st = url.searchParams.get('state') || '';
        if (!okRedirect(env, ru) || !/^ig[\w-]{16,}$/.test(st)) return json({ error: 'retorno no permitido' }, 400, h);
        const a = new URL(env.IGPS_AUTH_URL);
        a.search = new URLSearchParams({ client_id: env.IGPS_CLIENT_ID, redirect_uri: ru, response_type: 'code', state: st, ...(env.IGPS_SCOPE ? { scope: env.IGPS_SCOPE } : {}) }).toString();
        return Response.redirect(a.toString(), 302);
      }
      if (p === '/token' && req.method === 'POST') {
        const b = await req.json().catch(() => ({}));
        if (!b.code || !okRedirect(env, b.redirect_uri || '')) return json({ error: 'solicitud no válida' }, 400, h);
        const { r, j } = await tokenCall(env, { grant_type: 'authorization_code', code: b.code, redirect_uri: b.redirect_uri });
        return r.ok && j.access_token ? json(pickTokens(j), 200, h) : json({ error: 'autorización rechazada' }, r.status === 401 ? 401 : 400, h);
      }
      if (p === '/refresh' && req.method === 'POST') {
        const b = await req.json().catch(() => ({}));
        if (!b.refresh_token) return json({ error: 'falta refresh_token' }, 400, h);
        const { r, j } = await tokenCall(env, { grant_type: 'refresh_token', refresh_token: b.refresh_token });
        return r.ok && j.access_token ? json(pickTokens(j), 200, h) : json({ error: 'renovación rechazada' }, 400, h);
      }
      if (p === '/revoke' && req.method === 'POST') {
        if (!env.IGPS_REVOKE_URL) return json({ ok: true, note: 'iGPSPORT no publicó revocación: se borró el token en el teléfono' }, 200, h);
        const b = await req.json().catch(() => ({}));
        await fetch(env.IGPS_REVOKE_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ token: b.token || '', client_id: env.IGPS_CLIENT_ID, client_secret: env.IGPS_CLIENT_SECRET }) });
        return json({ ok: true }, 200, h);
      }
      if (p === '/activities' || /^\/activities\/[^/]+\/fit$/.test(p) || p === '/webhook') return pending(h);
      return json({ error: 'ruta no permitida' }, 404, h);
    } catch (e) {
      return json({ error: 'iGPSPORT no responde' }, 502, h);
    }
  },
};
