/**
 * TURN relay is disabled by the project's zero-paid-services policy.
 * Keep this response for older clients that still query the endpoint; never
 * contact a TURN provider, even if legacy secrets remain configured.
 */
export async function turnCredentials(request, env) {
  const origin = request.headers.get('Origin') || ''
  const allowedOrigin = env.ALLOWED_ORIGIN || 'https://polik18.github.io'
  const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  const allowed = origin === allowedOrigin || localOrigin
  const headers = {
    'access-control-allow-origin': allowed ? origin : allowedOrigin,
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'cache-control': 'no-store',
    vary: 'Origin'
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers })
  if (!allowed) return Response.json({ error: 'Origin is not allowed' }, { status: 403, headers })
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers })
  return Response.json({ error: 'TURN relay is disabled by the zero-paid-services policy' }, { status: 503, headers })
}
