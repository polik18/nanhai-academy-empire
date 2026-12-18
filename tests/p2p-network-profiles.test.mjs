import test from 'node:test'
import assert from 'node:assert/strict'
import { getP2PNetworkProfile, P2P_NETWORK_PROFILES } from './p2p-network-profiles.mjs'

test('cross-network impairment profiles are explicit and deterministic', () => {
  assert.deepEqual(getP2PNetworkProfile('normal'), { kind: 'normal' })
  assert.deepEqual(getP2PNetworkProfile('lossy'), { kind: 'netem', delayMs: 80, jitterMs: 20, lossPercent: 2 })
  assert.deepEqual(getP2PNetworkProfile('degraded'), { kind: 'netem', delayMs: 140, jitterMs: 40, lossPercent: 5 })
  assert.deepEqual(getP2PNetworkProfile('stress'), { kind: 'netem', delayMs: 180, jitterMs: 60, lossPercent: 8 })
  assert.deepEqual(getP2PNetworkProfile('udp-blocked'), { kind: 'udp-blocked' })
  assert.throws(() => getP2PNetworkProfile('unsupported'), /Unknown P2P network profile/)
  assert.deepEqual(Object.keys(P2P_NETWORK_PROFILES), ['normal', 'lossy', 'degraded', 'stress', 'udp-blocked'])
})
