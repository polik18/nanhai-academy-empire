const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

function hasTurnServer(value) {
  return Array.isArray(value) && value.some(server => {
    const urls = typeof server?.urls === 'string' ? [server.urls] : server?.urls
    return Array.isArray(urls) && urls.some(url => typeof url === 'string' && /^turns?:/i.test(url)) &&
      typeof server.username === 'string' && server.username.length > 0 &&
      typeof server.credential === 'string' && server.credential.length > 0
  })
}

export async function consumeTurnRateLimit(storage, key, now = Date.now(), maximum = 20) {
  let allowed = false
  await storage.transaction(async transaction => {
    let bucket = await transaction.get(key)
    if (!bucket || now - bucket.startedAt >= 60 * 60 * 1000) bucket = { startedAt: now, count: 0 }
    if (bucket.count < maximum) {
      bucket.count++
      allowed = true
      await transaction.put(key, bucket, { expirationTtl: 3600 })
    }
  })
  return allowed
}

export async function turnCredentials(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin') || ''
  const allowedOrigin = env.ALLOWED_ORIGIN || 'https://polik18.github.io'
  const allowed = origin === allowedOrigin || LOCAL_ORIGIN.test(origin)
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
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
    return Response.json({ error: 'TURN relay is not configured' }, { status: 503, headers })
  }

  try {
    const response = await fetchImpl(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({ ttl: 86_400, customIdentifier: 'nanhai-v2-p2p' })
    })
    if (!response.ok) {
      return Response.json({ error: 'TURN relay credentials are temporarily unavailable' }, { status: 502, headers })
    }
    const result = await response.json()
    if (!hasTurnServer(result?.iceServers)) {
      return Response.json({ error: 'TURN relay returned an invalid configuration' }, { status: 502, headers })
    }
    return Response.json({ iceServers: result.iceServers }, { status: 200, headers })
  } catch {
    return Response.json({ error: 'TURN relay credentials are temporarily unavailable' }, { status: 502, headers })
  }
}
