// BiciCleteam · intermediario mínimo para la API de Strava (Cloudflare Workers, plan gratuito).
// Guarda el secreto de la app de Strava (que no puede ir en la web) y deja pasar solo lo necesario:
//   POST /token    {code}           → canjea el código de autorización por tokens
//   POST /refresh  {refresh_token}  → renueva el token de acceso
//   POST /upload   (multipart)      → sube un GPX a Strava con el token del usuario
//   GET  /upload/:id                → estado de la subida
// Variables: STRAVA_CLIENT_ID (texto), STRAVA_CLIENT_SECRET (secreto), ALLOWED_ORIGIN (p. ej. https://krlo85.github.io)

const API = 'https://www.strava.com';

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

const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

// Solo se devuelven los campos que la app usa (nunca el secreto)
const pickTokens = j => ({
  access_token: j.access_token,
  refresh_token: j.refresh_token,
  expires_at: j.expires_at,
  athlete: j.athlete ? { firstname: j.athlete.firstname || '' } : undefined,
});

async function oauth(env, params) {
  const body = new URLSearchParams({
    client_id: env.STRAVA_CLIENT_ID,
    client_secret: env.STRAVA_CLIENT_SECRET,
    ...params,
  });
  const r = await fetch(`${API}/oauth/token`, { method: 'POST', body });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim());
    if (!allowed.includes(origin)) return json({ error: 'origen no permitido' }, 403, h);

    const url = new URL(req.url);
    try {
      if (req.method === 'POST' && url.pathname === '/token') {
        const { code } = await req.json();
        if (!code) return json({ error: 'falta code' }, 400, h);
        const r = await oauth(env, { code, grant_type: 'authorization_code' });
        return r.ok ? json(pickTokens(r.j), 200, h) : json({ error: r.j.message || 'strava' }, r.status, h);
      }
      if (req.method === 'POST' && url.pathname === '/refresh') {
        const { refresh_token } = await req.json();
        if (!refresh_token) return json({ error: 'falta refresh_token' }, 400, h);
        const r = await oauth(env, { refresh_token, grant_type: 'refresh_token' });
        return r.ok ? json(pickTokens(r.j), 200, h) : json({ error: r.j.message || 'strava' }, r.status, h);
      }
      const auth = req.headers.get('Authorization') || '';
      if (!/^Bearer [\w.-]+$/.test(auth)) return json({ error: 'falta token' }, 401, h);
      if (req.method === 'POST' && url.pathname === '/upload') {
        const r = await fetch(`${API}/api/v3/uploads`, { method: 'POST', headers: { Authorization: auth }, body: await req.formData() });
        return json(await r.json().catch(() => ({})), r.status, h);
      }
      const m = url.pathname.match(/^\/upload\/(\d+)$/);
      if (req.method === 'GET' && m) {
        const r = await fetch(`${API}/api/v3/uploads/${m[1]}`, { headers: { Authorization: auth } });
        return json(await r.json().catch(() => ({})), r.status, h);
      }
      return json({ error: 'no encontrado' }, 404, h);
    } catch (e) {
      return json({ error: 'error interno' }, 500, h);
    }
  },
};
