import test from 'node:test'
import assert from 'node:assert/strict'
import { consumeTurnRateLimit, turnCredentials } from '../server/signal-worker/src/turn.mjs'

const origin = 'https://polik18.github.io'
const makeRequest = (method = 'GET', requestOrigin = origin) => new Request('https://signal.example/turn-credentials', { method, headers: requestOrigin ? { origin: requestOrigin } : {} })

test('TURN credential endpoint stays disabled and secret-free until configured', async () => {
  let calls = 0
  const response = await turnCredentials(makeRequest(), { ALLOWED_ORIGIN: origin }, async () => { calls++; throw new Error('must not call upstream') })
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { error: 'TURN relay is not configured' })
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
  assert.equal(calls, 0)
})

test('TURN credential endpoint validates origin, method, and preflight', async () => {
  let calls = 0
  const env = { ALLOWED_ORIGIN: origin, TURN_KEY_ID: 'test-id', TURN_KEY_API_TOKEN: 'test-secret' }
  const forbidden = await turnCredentials(makeRequest('GET', 'https://attacker.example'), env, async () => { calls++; throw new Error('must not call upstream') })
  assert.equal(forbidden.status, 403)
  const method = await turnCredentials(makeRequest('POST'), env, async () => { calls++; throw new Error('must not call upstream') })
  assert.equal(method.status, 405)
  const preflight = await turnCredentials(makeRequest('OPTIONS'), env, async () => { calls++; throw new Error('must not call upstream') })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
  assert.equal(calls, 0)
})

test('TURN credentials use fixed short-lived server-held credentials and forward only validated ICE servers', async () => {
  let captured
  const iceServers = [
    { urls: ['stun:stun.cloudflare.com:3478'] },
    { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'ephemeral-user', credential: 'ephemeral-password' }
  ]
  const response = await turnCredentials(makeRequest(), { ALLOWED_ORIGIN: origin, TURN_KEY_ID: 'turn-key', TURN_KEY_API_TOKEN: 'secret-value' }, async (url, init) => {
    captured = { url, init }
    return Response.json({ iceServers }, { status: 201 })
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { iceServers })
  assert.equal(captured.url, 'https://rtc.live.cloudflare.com/v1/turn/keys/turn-key/credentials/generate-ice-servers')
  assert.equal(captured.init.headers.authorization, 'Bearer secret-value')
  assert.deepEqual(JSON.parse(captured.init.body), { ttl: 86_400, customIdentifier: 'nanhai-v2-p2p' })
})

test('TURN upstream failures do not leak provider responses or credentials', async () => {
  const env = { ALLOWED_ORIGIN: origin, TURN_KEY_ID: 'test-id', TURN_KEY_API_TOKEN: 'test-secret' }
  const upstreamFailure = await turnCredentials(makeRequest(), env, async () => new Response('secret provider detail', { status: 500 }))
  assert.equal(upstreamFailure.status, 502)
  assert.deepEqual(await upstreamFailure.json(), { error: 'TURN relay credentials are temporarily unavailable' })
  const invalidConfig = await turnCredentials(makeRequest(), env, async () => Response.json({ iceServers: [{ urls: 'turn:turn.example' }] }))
  assert.equal(invalidConfig.status, 502)
  assert.deepEqual(await invalidConfig.json(), { error: 'TURN relay returned an invalid configuration' })
})

test('TURN credential requests are capped per hashed source and the fixed window expires', async () => {
  const records = new Map()
  const storage = {
    transaction: callback => callback({
      get: async key => records.get(key),
      put: async (key, value) => { records.set(key, value) }
    })
  }
  for (let i = 0; i < 3; i++) assert.equal(await consumeTurnRateLimit(storage, 'turn-credentials-rate:hashed-ip', 1000, 3), true)
  assert.equal(await consumeTurnRateLimit(storage, 'turn-credentials-rate:hashed-ip', 1000, 3), false)
  assert.equal(await consumeTurnRateLimit(storage, 'turn-credentials-rate:other-ip', 1000, 3), true)
  assert.equal(await consumeTurnRateLimit(storage, 'turn-credentials-rate:hashed-ip', 3_601_000, 3), true)
})
