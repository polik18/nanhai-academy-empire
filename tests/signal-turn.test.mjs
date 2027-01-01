import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { turnCredentials } from '../server/signal-worker/src/turn.mjs'

const origin = 'https://polik18.github.io'
const makeRequest = (method = 'GET', requestOrigin = origin) => new Request('https://signal.example/turn-credentials', { method, headers: requestOrigin ? { origin: requestOrigin } : {} })

test('V2 browser client does not read static TURN credentials from VITE_ICE_SERVERS', async () => {
  const source = await readFile(new URL('../src/v2/network.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /import\.meta\.env\.VITE_ICE_SERVERS/, 'V2 must not bundle static TURN credentials')
})

test('TURN relay stays disabled even when legacy provider secrets are present', async () => {
  const response = await turnCredentials(makeRequest(), {
    ALLOWED_ORIGIN: origin,
    TURN_KEY_ID: 'legacy-key',
    TURN_KEY_API_TOKEN: 'legacy-token'
  })
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { error: 'TURN relay is disabled by the zero-paid-services policy' })
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
})

test('TURN disabled endpoint still validates origin, method, and preflight', async () => {
  const env = { ALLOWED_ORIGIN: origin, TURN_KEY_ID: 'legacy-key', TURN_KEY_API_TOKEN: 'legacy-token' }
  const forbidden = await turnCredentials(makeRequest('GET', 'https://attacker.example'), env)
  assert.equal(forbidden.status, 403)
  const method = await turnCredentials(makeRequest('POST'), env)
  assert.equal(method.status, 405)
  const preflight = await turnCredentials(makeRequest('OPTIONS'), env)
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
})

test('TURN endpoint contains no provider API path or credential forwarding', async () => {
  const source = await readFile(new URL('../server/signal-worker/src/turn.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /rtc\.live\.cloudflare\.com|TURN_KEY_ID|TURN_KEY_API_TOKEN|fetch\(/)
})
